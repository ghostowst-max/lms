"""Appel du modele de langage avec sortie structuree : Claude (SDK officiel Anthropic) ou Gemini
(SDK officiel Google `google-genai`), selon `IA_FOURNISSEUR`.

Chaque appel renvoie la sortie validee par un schema Pydantic + l'usage (tokens, cout, duree) pour
le suivi du budget cote API. Les erreurs des deux fournisseurs sont traduites en `ErreurIA` avec les
MEMES codes stables : l'API NestJS et l'interface ne savent pas quel fournisseur repond.
"""

from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Any, Generic, TypeVar

import anthropic
import httpx
from pydantic import BaseModel, ValidationError

from .config import TARIFS, cle_gemini, cout_micro_usd, reglages

T = TypeVar("T", bound=BaseModel)

# Repli automatique cote serveur si le modele Claude decline une requete (categorie de refus).
BETA_REPLI = "server-side-fallback-2026-07-01"

# Niveaux de reflexion acceptes par chaque modele Gemini (guide « latest model », dec. 2026).
NIVEAUX_GEMINI: dict[str, tuple[str, ...]] = {
    "gemini-4-hydrogen": ("low", "medium", "high", "xhigh"),
    "gemini-4-neon": ("low", "medium", "high", "xhigh"),
    "gemini-4-carbon": ("low", "medium", "high"),
    "gemini-3.5-flash-lite": ("minimal", "low", "medium", "high"),
}
# Gemini : fins de generation qui signifient un blocage de contenu.
FINS_BLOQUEES = {"SAFETY", "RECITATION", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII", "MODEL_ARMOR"}


class ErreurIA(Exception):
    """Erreur metier du service IA. `code` est stable (expose a l'API), `message` est lisible."""

    def __init__(self, code: str, message: str, statut_http: int = 502) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.statut_http = statut_http


@dataclass(frozen=True)
class Usage:
    modele: str
    tokens_entree: int
    tokens_sortie: int
    tokens_cache_lus: int
    tokens_cache_ecrits: int
    cout_micro_usd: int
    duree_ms: int
    request_id: str | None

    def en_dict(self) -> dict[str, object]:
        return {
            "modele": self.modele,
            "tokensEntree": self.tokens_entree,
            "tokensSortie": self.tokens_sortie,
            "tokensCacheLus": self.tokens_cache_lus,
            "tokensCacheEcrits": self.tokens_cache_ecrits,
            "coutMicroUsd": self.cout_micro_usd,
            "dureeMs": self.duree_ms,
            "requestId": self.request_id,
        }


@dataclass(frozen=True)
class Resultat(Generic[T]):
    sortie: T
    usage: Usage


def niveau_gemini(modele: str, effort: str) -> str:
    """Effort commun (low…max) -> niveau de reflexion accepte par le modele Gemini."""
    permis = NIVEAUX_GEMINI.get(modele, ("low", "medium", "high"))
    voulu = "xhigh" if effort == "max" else effort
    if voulu in permis:
        return voulu
    ordre = ["minimal", "low", "medium", "high", "xhigh"]
    # le plus proche vers le bas, sinon le plus bas permis
    for n in reversed(ordre[: ordre.index(voulu) + 1]):
        if n in permis:
            return n
    return permis[0]


class MoteurIA:
    def __init__(self, client: anthropic.Anthropic | None = None, client_gemini: Any = None) -> None:
        self._client = client
        self._gemini = client_gemini

    def _c(self) -> anthropic.Anthropic:
        if self._client is None:
            # Identifiants lus dans l'environnement (ANTHROPIC_API_KEY) : jamais dans le code.
            self._client = anthropic.Anthropic(timeout=120.0, max_retries=2)
        return self._client

    def _g(self) -> Any:
        if self._gemini is None:
            from google import genai  # import paresseux : inutile si le fournisseur est Claude
            from google.genai import types

            self._gemini = genai.Client(
                api_key=cle_gemini(),
                http_options=types.HttpOptions(
                    timeout=120_000,
                    # Surcharges passageres de Google (503 « high demand ») : 3 essais espaces.
                    retry_options=types.HttpRetryOptions(
                        attempts=3, initial_delay=2.0, max_delay=15.0, http_status_codes=[429, 500, 503]
                    ),
                ),
            )
        return self._gemini

    def structure(
        self,
        *,
        systeme: str,
        contenu: str,
        schema: type[T],
        max_tokens: int = 8000,
        effort: str | None = None,
        audio: tuple[bytes, str] | None = None,
    ) -> Resultat[T]:
        """Un appel : consigne systeme stable (mise en cache) + contenu variable -> objet `schema`.

        `audio` = (octets, type MIME) : enregistrement joint au contenu (Gemini seulement).
        """
        r = reglages()
        if not r.operationnelle:
            raise ErreurIA("IA_INACTIVE", "L'IA est desactivee sur cette plateforme.", 503)
        if r.fournisseur == "gemini":
            return self._structure_gemini(
                systeme, contenu, schema, max_tokens, effort or r.effort, audio
            )
        if audio is not None:
            raise ErreurIA(
                "AUDIO_NON_SUPPORTE",
                "Le fournisseur configure ne comprend pas l'audio (choisir IA_FOURNISSEUR=gemini).",
                501,
            )
        return self._structure_claude(systeme, contenu, schema, max_tokens, effort or r.effort)

    # ------------------------------------------------------------------ Claude
    def _structure_claude(
        self, systeme: str, contenu: str, schema: type[T], max_tokens: int, effort: str
    ) -> Resultat[T]:
        r = reglages()
        debut = time.monotonic()
        try:
            rep = self._c().beta.messages.parse(
                model=r.modele,
                max_tokens=max_tokens,
                betas=[BETA_REPLI],
                fallbacks="default",
                cache_control={"type": "ephemeral"},
                system=systeme,
                messages=[{"role": "user", "content": contenu}],
                output_config={"effort": effort},
                output_format=schema,
            )
        except anthropic.AuthenticationError as e:
            raise ErreurIA("CLE_INVALIDE", "Cle d'API refusee par le fournisseur.", 502) from e
        except anthropic.PermissionDeniedError as e:
            raise ErreurIA("ACCES_REFUSE", "Acces au modele refuse pour cette cle.", 502) from e
        except anthropic.RateLimitError as e:
            raise ErreurIA("LIMITE", "Trop de demandes, reessayer dans un instant.", 429) from e
        except anthropic.BadRequestError as e:
            raise ErreurIA("REQUETE_INVALIDE", "Requete refusee par le modele.", 502) from e
        except anthropic.APIStatusError as e:
            raise ErreurIA("INDISPONIBLE", "Service du modele indisponible.", 503) from e
        except anthropic.APIConnectionError as e:
            raise ErreurIA("INDISPONIBLE", "Service du modele injoignable.", 503) from e

        u = rep.usage
        cache_lu = u.cache_read_input_tokens or 0
        cache_ecrit = u.cache_creation_input_tokens or 0
        modele = rep.model if rep.model in TARIFS else r.modele
        usage = Usage(
            modele=modele,
            tokens_entree=u.input_tokens,
            tokens_sortie=u.output_tokens,
            tokens_cache_lus=cache_lu,
            tokens_cache_ecrits=cache_ecrit,
            cout_micro_usd=cout_micro_usd(modele, u.input_tokens, u.output_tokens, cache_lu, cache_ecrit),
            duree_ms=round((time.monotonic() - debut) * 1000),
            request_id=getattr(rep, "_request_id", None),
        )
        if rep.stop_reason == "refusal":
            raise ErreurIA("REFUS", "Le modele a refuse de traiter ce contenu.", 422)
        if rep.stop_reason == "max_tokens":
            raise ErreurIA("TRONQUE", "Reponse du modele trop longue (tronquee).", 502)
        sortie = rep.parsed_output
        if sortie is None:
            raise ErreurIA("REPONSE_INVALIDE", "Reponse du modele illisible.", 502)
        return Resultat(sortie=sortie, usage=usage)

    # ------------------------------------------------------------------ Gemini
    def _structure_gemini(
        self,
        systeme: str,
        contenu: str,
        schema: type[T],
        max_tokens: int,
        effort: str,
        audio: tuple[bytes, str] | None = None,
    ) -> Resultat[T]:
        from google.genai import errors, types

        r = reglages()
        debut = time.monotonic()
        config = types.GenerateContentConfig(
            system_instruction=systeme,
            max_output_tokens=max_tokens,
            response_mime_type="application/json",
            response_json_schema=schema.model_json_schema(),
            thinking_config=types.ThinkingConfig(
                thinking_level=types.ThinkingLevel(niveau_gemini(r.modele, effort).upper())
            ),
        )
        contents: Any = contenu
        if audio is not None:
            contents = [types.Part.from_bytes(data=audio[0], mime_type=audio[1]), contenu]
        try:
            rep = self._g().models.generate_content(model=r.modele, contents=contents, config=config)
        except errors.ClientError as e:
            texte = f"{e.status or ''} {e.message or ''}".lower()
            if e.code in (401, 403) and "permission" in texte and "key" not in texte:
                raise ErreurIA("ACCES_REFUSE", "Acces au modele refuse pour cette cle.", 502) from e
            if e.code in (401, 403) or "api key" in texte or "api_key" in texte:
                raise ErreurIA("CLE_INVALIDE", "Cle d'API refusee par le fournisseur.", 502) from e
            if e.code == 429:
                raise ErreurIA("LIMITE", "Trop de demandes ou quota atteint, reessayer plus tard.", 429) from e
            if e.code == 404:
                raise ErreurIA("REQUETE_INVALIDE", f"Modele {r.modele} introuvable chez Google.", 502) from e
            raise ErreurIA("REQUETE_INVALIDE", "Requete refusee par le modele.", 502) from e
        except errors.ServerError as e:
            raise ErreurIA("INDISPONIBLE", "Service du modele indisponible.", 503) from e
        except (httpx.TransportError, ConnectionError, TimeoutError) as e:
            raise ErreurIA("INDISPONIBLE", "Service du modele injoignable.", 503) from e

        u = rep.usage_metadata
        invite = (u.prompt_token_count or 0) if u else 0
        cache_lu = (u.cached_content_token_count or 0) if u else 0
        # La reflexion est facturee au tarif de sortie.
        sortie_tokens = ((u.candidates_token_count or 0) + (u.thoughts_token_count or 0)) if u else 0
        entree = max(0, invite - cache_lu)  # prompt_token_count inclut les tokens lus en cache
        usage = Usage(
            modele=r.modele,
            tokens_entree=entree,
            tokens_sortie=sortie_tokens,
            tokens_cache_lus=cache_lu,
            tokens_cache_ecrits=0,
            cout_micro_usd=cout_micro_usd(r.modele, entree, sortie_tokens, cache_lu, 0),
            duree_ms=round((time.monotonic() - debut) * 1000),
            request_id=rep.response_id,
        )

        if rep.prompt_feedback is not None and rep.prompt_feedback.block_reason is not None:
            raise ErreurIA("REFUS", "Le modele a refuse de traiter ce contenu.", 422)
        candidat = rep.candidates[0] if rep.candidates else None
        fin = candidat.finish_reason.name if candidat and candidat.finish_reason else None
        if fin in FINS_BLOQUEES:
            raise ErreurIA("REFUS", "Le modele a refuse de traiter ce contenu.", 422)
        if fin == "MAX_TOKENS":
            raise ErreurIA("TRONQUE", "Reponse du modele trop longue (tronquee).", 502)
        texte = rep.text
        if not texte:
            raise ErreurIA("REPONSE_INVALIDE", "Reponse du modele vide.", 502)
        try:
            sortie = schema.model_validate_json(texte)
        except ValidationError as e:
            raise ErreurIA("REPONSE_INVALIDE", "Reponse du modele illisible.", 502) from e
        return Resultat(sortie=sortie, usage=usage)
