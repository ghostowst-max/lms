"""Securite et configuration du service IA (sans appel reel au modele)."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app import config
from app.config import cout_micro_usd
from app.main import app

SECRET = "s" * 40


@pytest.fixture(autouse=True)
def env_ia(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("IA_SECRET_INTERNE", SECRET)
    monkeypatch.setenv("IA_ACTIVE", "false")
    monkeypatch.setenv("IA_FOURNISSEUR", "claude")
    monkeypatch.setenv("IA_MODELE", "claude-opus-5-5")
    monkeypatch.setenv("IA_EFFORT", "medium")
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    monkeypatch.delenv("ANTHROPIC_AUTH_TOKEN", raising=False)
    config.reglages.cache_clear()
    yield
    config.reglages.cache_clear()


def test_secret_obligatoire() -> None:
    c = TestClient(app)
    assert c.get("/v1/etat").status_code == 401
    assert c.get("/v1/etat", headers={"X-IA-Secret": "mauvais"}).status_code == 401
    r = c.get("/v1/etat", headers={"X-IA-Secret": SECRET})
    assert r.status_code == 200
    assert r.json() == {
        "active": False,
        "fournisseur": "claude",
        "cle": False,
        "operationnelle": False,
        "modele": "claude-opus-5-5",
        "effort": "medium",
    }


def test_ia_coupee_aucun_appel() -> None:
    r = TestClient(app).post("/v1/diagnostic", headers={"X-IA-Secret": SECRET})
    assert r.status_code == 503
    assert r.json()["code"] == "IA_INACTIVE"


def test_secret_trop_court_refuse(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("IA_SECRET_INTERNE", "court")
    config.reglages.cache_clear()
    assert TestClient(app).get("/v1/etat", headers={"X-IA-Secret": "court"}).status_code == 401


def test_cout() -> None:
    # 1 000 000 tokens d'entree Opus 5.5 = 4 $ = 4 000 000 micro-dollars.
    assert cout_micro_usd("claude-opus-5-5", 1_000_000, 0, 0, 0) == 4_000_000
    # 1 500 entree + 400 sortie = 0,006 + 0,008 = 0,014 $.
    assert cout_micro_usd("claude-opus-5-5", 1500, 400, 0, 0) == 14_000
