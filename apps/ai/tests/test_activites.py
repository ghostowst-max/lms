from unittest.mock import Mock

from app.activites import FORMATS, EntreeActivite, PecheOuJungle, QuestionAA, generer_activite


def _entree(modele):
    return EntreeActivite(
        modele=modele, sujet="a ou à", matiere="Français", niveau="CE1", difficulte="FACILE", langue="fr"
    )


def test_peche_ajoute_le_titre_du_jeu_et_garde_les_donnees():
    moteur = Mock()
    moteur.structure.return_value.sortie = PecheOuJungle(
        sousTitre="a ou à ?", choix=["a", "à"], astuce="Essaie avec « avait » !",
        questions=[QuestionAA(phrase="Le chat ___ faim.", reponse="a")] * 8,
    )
    moteur.structure.return_value.usage.en_dict.return_value = {}
    resultat, _ = generer_activite(moteur, _entree("peche-aux-mots"))
    assert resultat["donnees"]["titre"] == ["La pêche", "aux mots"]
    assert len(resultat["donnees"]["questions"]) == 8
    assert moteur.structure.call_args.kwargs["schema"] is FORMATS["peche-aux-mots"][0]


def test_chaque_modele_a_un_format():
    for m in ("quiz", "classer", "ordre", "associer", "trous", "peche-aux-mots", "course-jungle",
              "combat-dinos", "morpion-galactique", "evasion-manoir"):
        assert m in FORMATS
