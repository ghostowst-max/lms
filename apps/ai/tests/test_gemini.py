"""Moteur IA, fournisseur Gemini, avec un faux client (aucun appel reseau)."""

from __future__ import annotations

from types import SimpleNamespace
from typing import Any

import pytest
from google.genai import errors, types
from pydantic import BaseModel

from app import config
from app.moteur import ErreurIA, MoteurIA, niveau_gemini


class Sortie(BaseModel):
    ok: bool
    message: str


class FauxModeles:
    def __init__(self, reponse: Any = None, exc: Exception | None = None) -> None:
        self.reponse = reponse
        self.exc = exc
        self.appels: list[dict[str, Any]] = []

    def generate_content(self, **kw: Any) -> Any:
        self.appels.append(kw)
        if self.exc:
            raise self.exc
        return self.reponse


def reponse(
    texte: str | None = '{"ok": true, "message": "Bonjour"}',
    fin: types.FinishReason = types.FinishReason.STOP,
    bloque: bool = False,
) -> types.GenerateContentResponse:
    return types.GenerateContentResponse(
        response_id="rep_test",
        candidates=[
            types.Candidate(
                content=types.Content(role="model", parts=[types.Part(text=texte)] if texte else []),
                finish_reason=fin,
            )
        ],
        prompt_feedback=types.GenerateContentResponsePromptFeedback(
            block_reason=types.BlockedReason.SAFETY
        )
        if bloque
        else None,
        usage_metadata=types.GenerateContentResponseUsageMetadata(
            prompt_token_count=1500,
            cached_content_token_count=500,
            candidates_token_count=300,
            thoughts_token_count=100,
        ),
    )


def client(rep: Any = None, exc: Exception | None = None) -> tuple[Any, FauxModeles]:
    m = FauxModeles(rep, exc)
    return SimpleNamespace(models=m), m


@pytest.fixture(autouse=True)
def env_gemini(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("IA_SECRET_INTERNE", "s" * 40)
    monkeypatch.setenv("IA_ACTIVE", "true")
    monkeypatch.setenv("IA_FOURNISSEUR", "gemini")
    monkeypatch.setenv("IA_MODELE", "gemini-4-hydrogen")
    monkeypatch.setenv("IA_EFFORT", "medium")
    monkeypatch.setenv("GEMINI_API_KEY", "cle-factice-pour-test")
    config.reglages.cache_clear()
    yield
    config.reglages.cache_clear()


def test_succes_usage_et_parametres() -> None:
    c, m = client(reponse())
    res = MoteurIA(client_gemini=c).structure(systeme="S", contenu="C", schema=Sortie)
    assert res.sortie == Sortie(ok=True, message="Bonjour")
    u = res.usage
    assert (u.tokens_entree, u.tokens_cache_lus, u.tokens_sortie) == (1000, 500, 400)
    # 1000 x 1,50 + 500 x 0,075 + 400 x 7,50 = 4537,5 -> 4538 micro-dollars
    assert u.cout_micro_usd == 4538
    assert u.request_id == "rep_test" and u.modele == "gemini-4-hydrogen"
    appel = m.appels[0]
    assert appel["model"] == "gemini-4-hydrogen"
    cfg: types.GenerateContentConfig = appel["config"]
    assert cfg.system_instruction == "S"
    assert cfg.response_mime_type == "application/json"
    assert cfg.response_json_schema == Sortie.model_json_schema()
    assert cfg.thinking_config.thinking_level == types.ThinkingLevel.MEDIUM


def test_cle_absente_ia_inactive(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("GOOGLE_API_KEY", "")
    config.reglages.cache_clear()
    with pytest.raises(ErreurIA) as e:
        MoteurIA(client_gemini=client(reponse())[0]).structure(systeme="S", contenu="C", schema=Sortie)
    assert e.value.code == "IA_INACTIVE"


@pytest.mark.parametrize(
    ("rep", "code"),
    [
        (reponse(texte=None, fin=types.FinishReason.MAX_TOKENS), "TRONQUE"),
        (reponse(texte=None, fin=types.FinishReason.SAFETY), "REFUS"),
        (reponse(bloque=True), "REFUS"),
        (reponse(texte='{"ok": "pas un booleen"}'), "REPONSE_INVALIDE"),
    ],
)
def test_fins_anormales(rep: Any, code: str) -> None:
    with pytest.raises(ErreurIA) as e:
        MoteurIA(client_gemini=client(rep)[0]).structure(systeme="S", contenu="C", schema=Sortie)
    assert e.value.code == code


@pytest.mark.parametrize(
    ("statut", "json", "code"),
    [
        (400, {"error": {"code": 400, "message": "API key not valid.", "status": "INVALID_ARGUMENT"}}, "CLE_INVALIDE"),
        (429, {"error": {"code": 429, "message": "Quota exceeded", "status": "RESOURCE_EXHAUSTED"}}, "LIMITE"),
        (404, {"error": {"code": 404, "message": "model not found", "status": "NOT_FOUND"}}, "REQUETE_INVALIDE"),
    ],
)
def test_erreurs_client(statut: int, json: dict[str, Any], code: str) -> None:
    c, _ = client(exc=errors.ClientError(statut, json))
    with pytest.raises(ErreurIA) as e:
        MoteurIA(client_gemini=c).structure(systeme="S", contenu="C", schema=Sortie)
    assert e.value.code == code


def test_erreur_serveur() -> None:
    c, _ = client(exc=errors.ServerError(503, {"error": {"code": 503, "message": "x", "status": "UNAVAILABLE"}}))
    with pytest.raises(ErreurIA) as e:
        MoteurIA(client_gemini=c).structure(systeme="S", contenu="C", schema=Sortie)
    assert e.value.code == "INDISPONIBLE"


def test_niveaux_de_reflexion() -> None:
    assert niveau_gemini("gemini-4-hydrogen", "max") == "xhigh"
    assert niveau_gemini("gemini-4-carbon", "xhigh") == "high"
    assert niveau_gemini("gemini-3.5-flash-lite", "low") == "low"


def test_modele_incoherent(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("IA_MODELE", "claude-opus-5-5")
    config.reglages.cache_clear()
    with pytest.raises(RuntimeError):
        config.reglages()
