"""Configuration du service IA, lue une seule fois depuis l'environnement (fichier .env racine).

L'IA est COUPEE par defaut : sans `IA_ACTIVE=true` et sans cle, aucun appel au modele n'est fait.
Deux fournisseurs : `IA_FOURNISSEUR=claude` (defaut, cle ANTHROPIC_API_KEY) ou `gemini`
(cle GEMINI_API_KEY ou GOOGLE_API_KEY).
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache

# Prix en dollars par million de tokens (tarifs publics, niveau payant « Standard », a mettre a jour
# avec les grilles des fournisseurs). Claude : cache_ecriture = 1,25 x entree (cache 5 min).
# Gemini : cache implicite (pas de frais d'ecriture) ; la reflexion est facturee comme la sortie.
TARIFS: dict[str, dict[str, float]] = {
    "claude-opus-5-5": {"entree": 4.0, "sortie": 20.0, "cache_lecture": 0.20, "cache_ecriture": 5.0},
    "claude-sonnet-5-5": {"entree": 2.0, "sortie": 10.0, "cache_lecture": 0.10, "cache_ecriture": 2.5},
    "claude-haiku-5-5": {"entree": 0.10, "sortie": 0.50, "cache_lecture": 0.01, "cache_ecriture": 0.125},
    # Gemini (grille de decembre 2026)
    "gemini-4-hydrogen": {"entree": 1.50, "sortie": 7.50, "cache_lecture": 0.075, "cache_ecriture": 0.0},
    "gemini-4-neon": {"entree": 3.0, "sortie": 15.0, "cache_lecture": 0.15, "cache_ecriture": 0.0},
    "gemini-4-carbon": {"entree": 4.0, "sortie": 20.0, "cache_lecture": 0.20, "cache_ecriture": 0.0},
    "gemini-3.8-flash": {"entree": 0.75, "sortie": 3.75, "cache_lecture": 0.075, "cache_ecriture": 0.0},
    "gemini-3.5-flash-lite": {"entree": 0.30, "sortie": 2.50, "cache_lecture": 0.03, "cache_ecriture": 0.0},
}
FOURNISSEURS = ("claude", "gemini")
MODELE_PAR_DEFAUT = {"claude": "claude-opus-5-5", "gemini": "gemini-4-hydrogen"}
EFFORTS = ("low", "medium", "high", "xhigh", "max")


def fournisseur_du_modele(modele: str) -> str:
    return "gemini" if modele.startswith("gemini-") else "claude"


@dataclass(frozen=True)
class Reglages:
    active: bool
    fournisseur: str
    modele: str
    effort: str
    secret_interne: str
    cle_presente: bool

    @property
    def operationnelle(self) -> bool:
        """Vrai si un appel au modele est possible (interrupteur + cle + secret)."""
        return self.active and self.cle_presente and len(self.secret_interne) >= 32


def _lire_dotenv() -> None:
    """Charge le .env de la racine du depot sans ecraser les variables deja definies."""
    racine = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
    chemin = os.path.join(racine, ".env")
    if not os.path.exists(chemin):
        return
    with open(chemin, encoding="utf-8") as f:
        for ligne in f:
            ligne = ligne.strip()
            if not ligne or ligne.startswith("#") or "=" not in ligne:
                continue
            cle, valeur = ligne.split("=", 1)
            os.environ.setdefault(cle.strip(), valeur.strip().strip('"').strip("'"))


def cle_gemini() -> str | None:
    return os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY") or None


@lru_cache(maxsize=1)
def reglages() -> Reglages:
    _lire_dotenv()
    fournisseur = os.environ.get("IA_FOURNISSEUR", "claude").strip().lower() or "claude"
    if fournisseur not in FOURNISSEURS:
        raise RuntimeError(f"IA_FOURNISSEUR inconnu : {fournisseur} (attendu : claude ou gemini)")
    modele = os.environ.get("IA_MODELE", "").strip() or MODELE_PAR_DEFAUT[fournisseur]
    if modele not in TARIFS:
        raise RuntimeError(f"IA_MODELE inconnu : {modele} (attendu : {', '.join(TARIFS)})")
    if fournisseur_du_modele(modele) != fournisseur:
        raise RuntimeError(f"IA_MODELE {modele} ne correspond pas a IA_FOURNISSEUR={fournisseur}")
    effort = os.environ.get("IA_EFFORT", "medium").strip()
    if effort not in EFFORTS:
        raise RuntimeError(f"IA_EFFORT invalide : {effort}")
    if fournisseur == "gemini":
        cle = bool(cle_gemini())
    else:
        cle = bool(os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN"))
    return Reglages(
        active=os.environ.get("IA_ACTIVE", "false").strip().lower() == "true",
        fournisseur=fournisseur,
        modele=modele,
        effort=effort,
        secret_interne=os.environ.get("IA_SECRET_INTERNE", ""),
        cle_presente=cle,
    )


def cout_micro_usd(modele: str, entree: int, sortie: int, cache_lu: int, cache_ecrit: int) -> int:
    """Cout d'un appel en millioniemes de dollar (entier, pour cumuler sans erreur d'arrondi)."""
    t = TARIFS[modele]
    dollars_par_million = (
        entree * t["entree"]
        + sortie * t["sortie"]
        + cache_lu * t["cache_lecture"]
        + cache_ecrit * t["cache_ecriture"]
    )
    # tokens x ($ / 1e6 tokens) = $ ; x 1e6 => micro-dollars : les deux facteurs s'annulent.
    return round(dollars_par_million)
