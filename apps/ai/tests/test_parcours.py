"""Remédiation de parcours avec un moteur factice (aucun appel réseau)."""

from __future__ import annotations

from typing import Any

import pytest

from app.moteur import ErreurIA, Resultat, Usage
from app.parcours import (
    EntreeParcours,
    ExplicationParcours,
    QuestionParcours,
    RemediationParcours,
    remedier_parcours,
)

USAGE = Usage("gemini-3.5-flash-lite", 10, 10, 0, 0, 1, 5, None)


class FauxMoteur:
    def __init__(self, sortie: Any) -> None:
        self.sortie = sortie
        self.appels: list[dict[str, Any]] = []

    def structure(self, **kw: Any) -> Resultat[Any]:
        self.appels.append(kw)
        return Resultat(sortie=self.sortie, usage=USAGE)


def q(difficulte: str = "FACILE", options: list[str] | None = None, bonne: int = 0) -> QuestionParcours:
    return QuestionParcours(
        enonce="Calcule 2 + 3.",
        options=options or ["5", "4", "6", "7"],
        bonne=bonne,
        explication="2 + 3 = 5.",
        difficulte=difficulte,  # type: ignore[arg-type]
    )


def sortie(exercices: list[QuestionParcours], evaluation: list[QuestionParcours]) -> RemediationParcours:
    return RemediationParcours(
        explication=ExplicationParcours(
            definition="d", explication_simple="Une explication.", methode=["a"], exemples=[],
            erreurs_frequentes=[], resume="r",
        ),
        exercices=exercices,
        evaluation=evaluation,
    )


ENTREE = EntreeParcours(matiere="Mathématiques", niveau_eleve="1BAC", competence="Calcul algébrique")


def test_filtre_les_questions_invalides_et_garde_les_bonnes() -> None:
    mauvaise = q(options=["5", "5", "6", "7"])
    m = FauxMoteur(sortie([q(), q(), q(), mauvaise], [q("MOYEN"), q("MOYEN"), q("MOYEN"), q("MOYEN")]))
    r, usage = remedier_parcours(m, ENTREE)  # type: ignore[arg-type]
    assert len(r.exercices) == 3
    assert len(r.evaluation) == 3
    assert usage["modele"] == "gemini-3.5-flash-lite"
    # Le contexte envoyé ne contient que des données pédagogiques, jamais d'identité.
    assert "Calcul algébrique" in m.appels[0]["contenu"]


def test_refuse_une_sortie_trop_pauvre() -> None:
    m = FauxMoteur(sortie([q()], [q("MOYEN")]))
    with pytest.raises(ErreurIA) as e:
        remedier_parcours(m, ENTREE)  # type: ignore[arg-type]
    assert e.value.code == "REPONSE_INVALIDE"


def test_classement_ne_garde_que_des_numeros_connus() -> None:
    from app.parcours import Classement, CompetenceListee, EntreeClasser, classer_exercice

    m = FauxMoteur(Classement(numeros=[2, 2, 9, 1], confiance=1.7))
    e = EntreeClasser(
        matiere="Maths", titre="t", enonce="e",
        competences=[CompetenceListee(i=1, libelle="a"), CompetenceListee(i=2, libelle="b")],
    )
    c, _ = classer_exercice(m, e)  # type: ignore[arg-type]
    assert c.numeros == [2, 1]
    assert c.confiance == 1.0


def test_prerequis_ecarte_les_liens_vers_un_niveau_superieur_ou_egal() -> None:
    from app.parcours import CompetenceNiveau, EntreePrerequis, GraphePrerequis, LienPrerequis, deduire_prerequis

    comps = [CompetenceNiveau(i=1, libelle="a", rang=1), CompetenceNiveau(i=2, libelle="b", rang=2),
             CompetenceNiveau(i=3, libelle="c", rang=2)]
    m = FauxMoteur(GraphePrerequis(liens=[
        LienPrerequis(competence=2, prerequis=1),   # ok
        LienPrerequis(competence=1, prerequis=2),   # niveau supérieur : rejeté
        LienPrerequis(competence=3, prerequis=2),   # même niveau : rejeté
        LienPrerequis(competence=2, prerequis=99),  # inconnu : rejeté
    ]))
    g, _ = deduire_prerequis(m, EntreePrerequis(matiere="Maths", competences=comps))  # type: ignore[arg-type]
    assert [(l.competence, l.prerequis) for l in g.liens] == [(2, 1)]
