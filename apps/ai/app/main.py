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
from .activites import EntreeActivite, generer_activite
from .exercices import EntreeExercice, generer_exercice
from .moteur import ErreurIA, MoteurIA
from .parcours import (
    EntreeClasser,
    EntreeParcours,
    EntreePrerequis,
    classer_exercice,
    deduire_prerequis,
    remedier_parcours,
)
from .taches import (
    EntreeChoixJeu,
    EntreeCorrection,
    EntreeExplication,
    EntreeGeneration,
    EntreeJeu,
    EntreeLecon,
    EntreeOral,
    EntreePlan,
    EntreeRemediation,
    EntreeRemarques,
    choisir_jeu,
    corriger,
    donnees_jeu,
    expliquer,
    generer,
    oral,
    planifier,
    rediger_lecon,
    remedier,
    remarquer,
)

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
        "fournisseur": r.fournisseur,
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


@app.post("/v1/corriger", dependencies=[Depends(verifier_secret)])
def route_corriger(e: EntreeCorrection) -> dict[str, object]:
    """Correction d'une reponse ouverte : note, appreciation, points forts, conseil."""
    c, usage = corriger(moteur, e)
    return {"resultat": c.model_dump(), "usage": usage}


@app.post("/v1/generer", dependencies=[Depends(verifier_secret)])
def route_generer(e: EntreeGeneration) -> dict[str, object]:
    """Generation de QCM sur un sujet, verifies (4 options, une bonne reponse)."""
    q, usage = generer(moteur, e)
    return {"resultat": q.model_dump(), "usage": usage}


@app.post("/v1/exercices", dependencies=[Depends(verifier_secret)])
def route_exercice(e: EntreeExercice) -> dict[str, object]:
    resultat, usage = generer_exercice(moteur, e)
    return {"resultat": resultat, "usage": usage}


@app.post("/v1/activites", dependencies=[Depends(verifier_secret)])
def route_activite(e: EntreeActivite) -> dict[str, object]:
    """Données (JSON) d'un modèle de jeu : l'IA n'écrit jamais de code."""
    resultat, usage = generer_activite(moteur, e)
    return {"resultat": resultat, "usage": usage}


@app.post("/v1/remarques", dependencies=[Depends(verifier_secret)])
def route_remarques(e: EntreeRemarques) -> dict[str, object]:
    """Remarques sur les resultats d'un eleve a un devoir (sans identite de l'eleve)."""
    r, usage = remarquer(moteur, e)
    return {"resultat": r.model_dump(), "usage": usage}


@app.post("/v1/lecon", dependencies=[Depends(verifier_secret)])
def route_lecon(e: EntreeLecon) -> dict[str, object]:
    """Rédaction d'une leçon structurée (introduction, sections, à retenir, questions)."""
    l, usage = rediger_lecon(moteur, e)
    return {"resultat": l.model_dump(), "usage": usage}


@app.post("/v1/remediation", dependencies=[Depends(verifier_secret)])
def route_remediation(e: EntreeRemediation) -> dict[str, object]:
    """Remédiation ciblée sur une notion : explication, astuce, 3 QCM (sans identité d'élève)."""
    r, usage = remedier(moteur, e)
    return {"resultat": r.model_dump(), "usage": usage}


@app.post("/v1/parcours/remediation", dependencies=[Depends(verifier_secret)])
def route_parcours_remediation(e: EntreeParcours) -> dict[str, object]:
    """Ressources complémentaires d'une compétence : explication, exercices, évaluation (sans identité)."""
    r, usage = remedier_parcours(moteur, e)
    return {"resultat": r.model_dump(), "usage": usage}


@app.post("/v1/parcours/classer", dependencies=[Depends(verifier_secret)])
def route_parcours_classer(e: EntreeClasser) -> dict[str, object]:
    """Rattache un exercice aux compétences de sa matière (numéros de la liste fournie)."""
    c, usage = classer_exercice(moteur, e)
    return {"resultat": c.model_dump(), "usage": usage}


@app.post("/v1/parcours/prerequis", dependencies=[Depends(verifier_secret)])
def route_parcours_prerequis(e: EntreePrerequis) -> dict[str, object]:
    """Déduit les prérequis entre compétences de niveaux différents (niveau strictement inférieur)."""
    g, usage = deduire_prerequis(moteur, e)
    return {"resultat": g.model_dump(), "usage": usage}


@app.post("/v1/expliquer", dependencies=[Depends(verifier_secret)])
def route_expliquer(e: EntreeExplication) -> dict[str, object]:
    """Explication d'UNE réponse, adressée à l'élève (pourquoi, astuce, encouragement)."""
    x, usage = expliquer(moteur, e)
    return {"resultat": x.model_dump(), "usage": usage}


@app.post("/v1/cours/plan", dependencies=[Depends(verifier_secret)])
def route_plan(e: EntreePlan) -> dict[str, object]:
    """Plan d'un cours complet : titre, description, sections et notions (objectifs)."""
    p, usage = planifier(moteur, e)
    return {"resultat": p.model_dump(), "usage": usage}


@app.post("/v1/jeu", dependencies=[Depends(verifier_secret)])
def route_jeu(e: EntreeJeu) -> dict[str, object]:
    """Données d'un jeu (quiz, paires ou suites), vérifiées, pour un gabarit de la plateforme."""
    d, usage = donnees_jeu(moteur, e)
    return {"resultat": d, "usage": usage}


@app.post("/v1/jeu/choix", dependencies=[Depends(verifier_secret)])
def route_choix_jeu(e: EntreeChoixJeu) -> dict[str, object]:
    """Type de jeu le mieux adapté au contenu (quiz, paires ou suites) et la raison."""
    c, usage = choisir_jeu(moteur, e)
    return {"resultat": c.model_dump(), "usage": usage}


@app.post("/v1/oral", dependencies=[Depends(verifier_secret)])
def route_oral(e: EntreeOral) -> dict[str, object]:
    """Entraînement oral : l'élève parle (audio joint), le tuteur répond (texte lu par le navigateur)."""
    o, usage = oral(moteur, e)
    return {"resultat": o.model_dump(), "usage": usage}
