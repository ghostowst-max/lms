from unittest.mock import Mock

import pytest

from app.exercices import FORMATS, EntreeExercice, generer_exercice
from app.moteur import ErreurIA


@pytest.mark.parametrize(
    ("modele", "donnees", "type_exercice"),
    [
        ("choix-unique", {"options": ["Un", "Deux", "Trois"], "bonne": 2}, "QCM_UNIQUE"),
        ("choix-multiple", {"options": ["Un", "Deux", "Trois", "Quatre"], "bonnes": [1, 3]}, "QCM_MULTIPLE"),
        ("relier-fleches", {"paires": [{"gauche": str(i), "droite": mot} for i, mot in enumerate(("Un", "Deux", "Trois"), 1)]}, "ASSOCIATION"),
        ("de-cartes", {"paires": [{"gauche": str(i), "droite": mot} for i, mot in enumerate(("Un", "Deux", "Trois"), 1)]}, "ASSOCIATION"),
        ("glisser-deposer", {"zones": ["Pairs", "Impairs"], "elements": [{"texte": "2", "zone": 1}, {"texte": "4", "zone": 1}, {"texte": "3", "zone": 2}]}, "GLISSER_DEPOSER"),
        ("reformuler-phrases", {"ordre": ["Les élèves", "lisent", "des livres."]}, "CLASSEMENT"),
        ("expression-ecrite", {"criteres": ["Expliquer sa méthode", "Donner un exemple"]}, "OUVERTE"),
    ],
)
def test_transforme_le_modele_en_exercice(modele, donnees, type_exercice):
    entree = EntreeExercice(
        modele=modele, sujet="Réviser", matiere="Français", niveau="CM1", difficulte="MOYEN", langue="fr"
    )
    moteur = Mock()
    moteur.structure.return_value.sortie = FORMATS[modele][0](
        titre="Révision", enonce="Lis puis réponds.", indices=[], explication="Voici la méthode.", **donnees
    )
    moteur.structure.return_value.usage.en_dict.return_value = {}
    resultat, _ = generer_exercice(moteur, entree)
    assert resultat["contenu"]["type"] == type_exercice
    assert moteur.structure.call_args.kwargs["schema"] == FORMATS[modele][0]


def test_refuse_un_corrige_hors_des_options():
    entree = EntreeExercice(
        modele="choix-unique", sujet="Les nombres", matiere="Mathématiques", niveau="CE1",
        difficulte="FACILE", langue="fr",
    )
    moteur = Mock()
    moteur.structure.return_value.sortie = FORMATS[entree.modele][0](
        titre="Nombres", enonce="Choisis la bonne réponse.", indices=[], explication="",
        options=["Deux", "Quatre", "Six"], bonne=4,
    )
    with pytest.raises(ErreurIA) as erreur:
        generer_exercice(moteur, entree)
    assert erreur.value.code == "REPONSE_INVALIDE"
