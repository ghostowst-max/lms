"""Fabrique un exercice prêt à publier : modèle HTML + contenu JSON (produit par l'IA) -> fichier HTML.

Usage :
    python injecter_contenu.py modele-quiz.html contenu.json exercice-sciences.html

Le contenu est vérifié (JSON valide) puis placé dans le bloc <script id="contenu-json">.
Dans un programme Python, utilisez la fonction injecter(modele_html, contenu_json) -> html.
"""
import io, json, re, sys

MOTIF = re.compile(r'(<script type="application/json" id="contenu-json">)(.*?)(</script>)', re.S)


def injecter(modele_html, contenu):
    donnees = json.loads(contenu) if isinstance(contenu, (str, bytes)) else contenu
    if not isinstance(donnees, dict):
        raise ValueError("Le contenu doit être un objet JSON { ... }")
    texte = json.dumps(donnees, ensure_ascii=False, indent=2).replace("<", "\\u003c")  # empêche de fermer la balise script
    if not MOTIF.search(modele_html):
        raise ValueError("Bloc contenu-json introuvable dans le modèle")
    return MOTIF.sub(lambda m: m.group(1) + texte + m.group(3), modele_html, count=1)


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    modele, contenu, sortie = sys.argv[1:]
    html = injecter(io.open(modele, encoding="utf-8").read(), io.open(contenu, encoding="utf-8").read())
    io.open(sortie, "w", encoding="utf-8", newline="\n").write(html)
    print("OK :", sortie)
