"""Service IA (FastAPI). Appele UNIQUEMENT par l'API NestJS, jamais par le navigateur.

- `GET /health` : public, sans information sensible (supervision).
- `/v1/*` : en-tete `X-IA-Secret` obligatoire (secret partage avec l'API, comparaison a temps constant).
"""

from __future__ import annotations

import hmac

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from .config import reglages
from .moteur import ErreurIA, MoteurIA

app = FastAPI(title="LMS AI service", version="0.2.0", docs_url=None, redoc_url=None)
moteur = MoteurIA()


def verifier_secret(x_ia_secret: str | None = Header(default=None)) -> None:
    attendu = reglages().secret_interne
    if len(attendu) < 32 or not x_ia_secret or not hmac.compare_digest(x_ia_secret, attendu):
        raise HTTPException(status_code=401, detail="Non autorise")


@app.exception_handler(ErreurIA)
async def _erreur_ia(_req: Request, e: ErreurIA) -> JSONResponse:
    return JSONResponse(status_code=e.statut_http, content={"code": e.code, "message": e.message})


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/v1/etat", dependencies=[Depends(verifier_secret)])
def etat() -> dict[str, object]:
    r = reglages()
    return {
        "active": r.active,
        "cle": r.cle_presente,
        "operationnelle": r.operationnelle,
        "modele": r.modele,
        "effort": r.effort,
    }


class Ping(BaseModel):
    """Sortie du diagnostic : verifie la cle, le modele et la sortie structuree."""

    ok: bool
    langue: str = Field(description="Code de la langue de la reponse, ex. fr")
    message: str = Field(description="Une phrase courte de confirmation en francais")


@app.post("/v1/diagnostic", dependencies=[Depends(verifier_secret)])
def diagnostic() -> dict[str, object]:
    """Tres petit appel reel (quelques dizaines de tokens) pour verifier la configuration."""
    res = moteur.structure(
        systeme="Tu verifies la configuration d'une plateforme educative. Reponds en francais.",
        contenu="Confirme en une phrase courte que le service fonctionne.",
        schema=Ping,
        max_tokens=2000,
        effort="low",
    )
    return {"resultat": res.sortie.model_dump(), "usage": res.usage.en_dict()}
