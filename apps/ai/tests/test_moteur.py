"""Moteur IA avec un faux client (aucun appel reseau)."""

from __future__ import annotations

from types import SimpleNamespace
from typing import Any

import pytest
from pydantic import BaseModel

from app import config
from app.moteur import ErreurIA, MoteurIA


class Sortie(BaseModel):
    ok: bool


class FauxMessages:
    def __init__(self, reponse: Any) -> None:
        self.reponse = reponse
        self.appels: list[dict[str, Any]] = []

    def parse(self, **kw: Any) -> Any:
        self.appels.append(kw)
        return self.reponse


def faux_client(stop: str = "end_turn", sortie: Any = Sortie(ok=True)) -> tuple[Any, FauxMessages]:
    rep = SimpleNamespace(
        model="claude-opus-5-5",
        stop_reason=stop,
        parsed_output=sortie,
        _request_id="req_test",
        usage=SimpleNamespace(
            input_tokens=1500,
            output_tokens=400,
            cache_read_input_tokens=0,
            cache_creation_input_tokens=0,
        ),
    )
    msgs = FauxMessages(rep)
    return SimpleNamespace(beta=SimpleNamespace(messages=msgs)), msgs


@pytest.fixture(autouse=True)
def env_actif(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("IA_SECRET_INTERNE", "s" * 40)
    monkeypatch.setenv("IA_ACTIVE", "true")
    monkeypatch.setenv("IA_FOURNISSEUR", "claude")
    monkeypatch.setenv("ANTHROPIC_API_KEY", "cle-factice-pour-test")
    monkeypatch.setenv("IA_MODELE", "claude-opus-5-5")
    monkeypatch.setenv("IA_EFFORT", "medium")
    config.reglages.cache_clear()
    yield
    config.reglages.cache_clear()


def test_succes_usage_et_parametres() -> None:
    client, msgs = faux_client()
    res = MoteurIA(client).structure(systeme="S", contenu="C", schema=Sortie)
    assert res.sortie.ok is True
    assert res.usage.cout_micro_usd == 14_000
    assert res.usage.request_id == "req_test"
    appel = msgs.appels[0]
    assert appel["model"] == "claude-opus-5-5"
    assert appel["fallbacks"] == "default"
    assert appel["cache_control"] == {"type": "ephemeral"}
    assert appel["output_config"] == {"effort": "medium"}
    assert appel["output_format"] is Sortie
    # aucun parametre de reflexion interdit sur ce modele
    assert "thinking" not in appel and "temperature" not in appel


def test_refus() -> None:
    client, _ = faux_client(stop="refusal", sortie=None)
    with pytest.raises(ErreurIA) as e:
        MoteurIA(client).structure(systeme="S", contenu="C", schema=Sortie)
    assert e.value.code == "REFUS"


def test_tronque() -> None:
    client, _ = faux_client(stop="max_tokens", sortie=None)
    with pytest.raises(ErreurIA) as e:
        MoteurIA(client).structure(systeme="S", contenu="C", schema=Sortie)
    assert e.value.code == "TRONQUE"
