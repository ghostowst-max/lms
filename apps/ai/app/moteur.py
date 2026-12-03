"""Appel du modele de langage (Claude, SDK officiel Anthropic) avec sortie structuree.

Chaque appel renvoie la sortie validee par un schema Pydantic + l'usage (tokens, cout, duree) pour
le suivi du budget cote API. Les erreurs sont traduites en `ErreurIA` avec un code stable.
"""

from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Generic, TypeVar

import anthropic
from pydantic import BaseModel

from .config import TARIFS, cout_micro_usd, reglages

T = TypeVar("T", bound=BaseModel)

# Repli automatique cote serveur si le modele decline une requete (categorie de refus).
BETA_REPLI = "server-side-fallback-2026-07-01"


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


class MoteurIA:
    def __init__(self, client: anthropic.Anthropic | None = None) -> None:
        self._client = client

    def _c(self) -> anthropic.Anthropic:
        if self._client is None:
            # Identifiants lus dans l'environnement (ANTHROPIC_API_KEY) : jamais dans le code.
            self._client = anthropic.Anthropic(timeout=120.0, max_retries=2)
        return self._client

    def structure(
        self,
        *,
        systeme: str,
        contenu: str,
        schema: type[T],
        max_tokens: int = 8000,
        effort: str | None = None,
    ) -> Resultat[T]:
        """Un appel : consigne systeme stable (mise en cache) + contenu variable -> objet `schema`."""
        r = reglages()
        if not r.operationnelle:
            raise ErreurIA("IA_INACTIVE", "L'IA est desactivee sur cette plateforme.", 503)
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
                output_config={"effort": effort or r.effort},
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

