"""Tâches pédagogiques avec un moteur factice (aucun appel réseau) : bornes et filtres."""

from __future__ import annotations

from typing import Any

import pytest

from app.moteur import ErreurIA, Resultat, Usage
from app.taches import (
    EntreeJeu,
    JeuPaires,
    JeuQuiz,
    JeuSuites,
    donnees_jeu,
    Correction,
    EntreeCorrection,
    EntreeRemediation,
    QuestionQcm,
    Remediation,
    corriger,
    remedier,
)

USAGE = Usage("gemini-3.5-flash-lite", 10, 10, 0, 0, 1, 5, None)


class FauxMoteur:
    def __init__(self, sortie: Any) -> None:
        self.sortie = sortie
        self.appels: list[dict[str, Any]] = []

    def structure(self, **kw: Any) -> Resultat[Any]:
        self.appels.append(kw)
        return Resultat(sortie=self.sortie, usage=USAGE)


def q(bonne: int = 1, options: list[str] | None = None) -> QuestionQcm:
    return QuestionQcm(
        notion="Identifier le verbe",
        enonce="Quel est le verbe ?",
        options=options or ["chat", "dort", "tapis", "le"],
        bonne=bonne,
        explication="Le verbe indique l'action.",
    )


def test_correction_note_bornee_et_arrondie() -> None:
    m = FauxMoteur(
        Correction(note=3.3, appreciation="Bien", points_forts=["a", " "], a_ameliorer=[], conseil="x")
    )
    c, _ = corriger(m, EntreeCorrection(consigne="Question ?", reponse="r", bareme=2.5))  # type: ignore[arg-type]
    assert c.note == 2.5  # bornée au barème (2,5 points)
    assert c.points_forts == ["a"]
    m2 = FauxMoteur(Correction(note=1.26, appreciation="", points_forts=[], a_ameliorer=[], conseil=""))
    c2, _ = corriger(m2, EntreeCorrection(consigne="Question ?", reponse="r", bareme=4))  # type: ignore[arg-type]
    assert c2.note == 1.5  # pas de 0,5


def test_remediation_filtre_questions_invalides() -> None:
    sortie = Remediation(
        explication="Le **verbe** indique l'action.",
        astuce="Cherche ce que fait le sujet.",
        questions=[q(), q(bonne=7), q(options=["a", "a", "b", "c"]), q(), q()],
    )
    m = FauxMoteur(sortie)
    r, _ = remedier(m, EntreeRemediation(notion="Identifier le verbe", erreurs=[]))
    assert len(r.questions) == 3
    assert all(0 <= x.bonne < 4 for x in r.questions)
    assert "Identifier le verbe" in m.appels[0]["contenu"]


def test_remediation_vide_refusee() -> None:
    m = FauxMoteur(Remediation(explication=" ", astuce="", questions=[q()]))
    with pytest.raises(ErreurIA) as e:
        remedier(m, EntreeRemediation(notion="Notion", erreurs=[]))
    assert e.value.code == "REPONSE_INVALIDE"


def test_jeu_quiz_filtre_doublons_et_niveaux_trop_courts() -> None:
    bonnes = [{"q": f"Question {i} ?", "bonne": f"r{i}", "leurres": [f"x{i}", f"y{i}"]} for i in range(4)]
    doublon = {"q": "Piège ?", "bonne": "même", "leurres": ["même", "autre"]}
    sortie = JeuQuiz.model_validate({
        "titre": "Quiz", "consigne": "Joue !",
        "niveaux": [
            {"titre": "N1", "court": "1", "questions": [*bonnes, doublon]},
            {"titre": "N2", "court": "2", "questions": bonnes[:2]},  # trop court : retiré
        ],
    })
    d, _ = donnees_jeu(FauxMoteur(sortie), EntreeJeu(type="quiz", sujet="Sujet", niveau="CM1"))
    assert len(d["niveaux"]) == 1
    assert len(d["niveaux"][0]["questions"]) == 4  # type: ignore[index]


def test_jeu_paires_unicite() -> None:
    paires = [{"a": f"a{i}", "b": f"b{i}"} for i in range(5)] + [{"a": "a0", "b": "zz"}]
    sortie = JeuPaires.model_validate({
        "titre": "Paires", "consigne": "Associe !",
        "niveaux": [{"titre": "N1", "court": "1", "consigne": "c", "paires": paires}],
    })
    d, _ = donnees_jeu(FauxMoteur(sortie), EntreeJeu(type="paires", sujet="Sujet", niveau="CM1"))
    assert len(d["niveaux"][0]["paires"]) == 5  # type: ignore[index]


def test_jeu_suites_sans_niveau_valide_refuse() -> None:
    sortie = JeuSuites.model_validate({
        "titre": "Suites", "consigne": "Range !",
        "niveaux": [{"titre": "N1", "court": "1", "suites": [
            {"consigne": "Ordre", "elements": ["a", "b"], "intrus": []},  # trop courte
        ]}],
    })
    with pytest.raises(ErreurIA):
        donnees_jeu(FauxMoteur(sortie), EntreeJeu(type="suites", sujet="Sujet", niveau="CM1"))


# ----------------------------------------------------------------------------- oral

import base64  # noqa: E402

from app.taches import (  # noqa: E402
    Conversation,
    Dictee,
    EntreeOral,
    RetourLecture,
    comparer_lecture,
    oral,
)

AUDIO = base64.b64encode(b"\x1aE\xdf\xa3" + b"\x00" * 400).decode()
TEXTE = "Le matin, Léa se lève tôt. Elle prend son cartable. Sur le chemin, ils regardent les oiseaux."


class MoteurSuite(FauxMoteur):
    """Renvoie une sortie différente à chaque appel (lecture = dictée puis retour)."""

    def __init__(self, *sorties: Any) -> None:
        super().__init__(None)
        self.sorties = list(sorties)

    def structure(self, **kw: Any) -> Resultat[Any]:
        self.appels.append(kw)
        return Resultat(sortie=self.sorties.pop(0), usage=USAGE)


def test_comparer_lecture_oubli_et_mot_change() -> None:
    score, oublis, mots = comparer_lecture(TEXTE, "le matin lea se leve tot elle prend son cartouche")
    assert oublis == ["Sur le chemin, ils regardent les oiseaux."]
    assert mots == ["cartable."]
    assert score == round(100 * 9 / 17)
    assert comparer_lecture(TEXTE, TEXTE)[0] == 100


def test_comparer_lecture_arabe_sans_voyelles() -> None:
    assert comparer_lecture("ذَهَبَ سامي إلى المدرسة", "ذهب سامي الى المدرسه")[0] == 100


def test_lecture_transcription_a_l_aveugle_puis_retour() -> None:
    m = MoteurSuite(
        Dictee(transcription="Le matin, Léa se lève tôt. Elle prend son cartable.", comprise=True),
        RetourLecture(reponse="Bien lu !", conseil_lecture="Lis jusqu'au bout."),
    )
    o, usage = oral(m, EntreeOral(mode="LECTURE", langue="fr", audio_b64=AUDIO,  # type: ignore[arg-type]
                                   mime="audio/webm;codecs=opus", texte_lecture=TEXTE))
    assert "Sur le chemin" not in m.appels[0]["contenu"]  # la dictée ne voit pas le texte
    assert m.appels[0]["audio"][1] == "audio/webm"  # paramètres codecs retirés
    assert "audio" not in m.appels[1]
    assert o.passages_oublies == ["Sur le chemin, ils regardent les oiseaux."]
    assert o.score_lecture == round(100 * 10 / 17)
    assert usage["tokensEntree"] == 20  # deux appels additionnés


def test_lecture_inaudible_sans_second_appel() -> None:
    m = MoteurSuite(Dictee(transcription="", comprise=False))
    o, _ = oral(m, EntreeOral(mode="LECTURE", langue="en", audio_b64=AUDIO, mime="audio/ogg",  # type: ignore[arg-type]
                               texte_lecture=TEXTE))
    assert not o.comprise and o.score_lecture is None and len(m.appels) == 1


def test_conversation() -> None:
    m = FauxMoteur(Conversation(transcription="I like cats", comprise=True, reponse="Nice! Why?",
                                remarque_langue=""))
    o, _ = oral(m, EntreeOral(mode="CONVERSATION", langue="en", audio_b64=AUDIO, mime="audio/ogg"))  # type: ignore[arg-type]
    assert o.reponse == "Nice! Why?" and o.score_lecture is None


@pytest.mark.parametrize(
    ("kw", "code"),
    [
        ({"mime": "video/mp4"}, "AUDIO_INVALIDE"),
        ({"audio_b64": "pas du base64 !!"}, "AUDIO_INVALIDE"),
        ({"audio_b64": base64.b64encode(b"x" * 50).decode()}, "AUDIO_VIDE"),
        ({"mode": "LECTURE"}, "TEXTE_MANQUANT"),
    ],
)
def test_oral_entrees_refusees(kw: dict[str, str], code: str) -> None:
    base = {"mode": "CONVERSATION", "langue": "fr", "audio_b64": AUDIO, "mime": "audio/webm"}
    with pytest.raises(ErreurIA) as x:
        oral(FauxMoteur(None), EntreeOral(**{**base, **kw}))  # type: ignore[arg-type]
    assert x.value.code == code