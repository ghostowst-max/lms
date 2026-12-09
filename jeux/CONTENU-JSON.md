# Modèles éducatifs : guide pour générer le contenu avec l'IA

Cinq modèles HTML **génériques** (toutes matières, tous niveaux). Le HTML ne change jamais :
l'IA ne produit que le **JSON** du contenu.

| Fichier | Activité | Champ principal |
|---|---|---|
| `modele-quiz.html` | QCU, QCM, vrai/faux | `questions` |
| `modele-classer.html` | Classer en 2 à 4 catégories | `manches` |
| `modele-remettre-en-ordre.html` | Frise, étapes, phrase, nombres | `series` |
| `modele-associer.html` | Relier (lignes colorées) ou memory | `manches` |
| `modele-texte-a-trous.html` | Mots à placer ou à écrire | `exercices` |

Exemples complets : dossier `exemples/` (un JSON par modèle).

## 1. Publier un exercice

**Méthode A, un fichier prêt pour le LMS** (recommandée) :

```
python injecter_contenu.py modele-quiz.html contenu.json exercice-sciences.html
```

En Python (par exemple dans ton serveur d'API) :

```python
from injecter_contenu import injecter
html = injecter(open("modele-quiz.html", encoding="utf-8").read(), json_de_l_ia)  # str ou dict
```

Le fichier obtenu est autonome (aucune dépendance). Colle-le en Raw HTML dans Open edX, ou en iframe.

**Méthode B, sans fabriquer de fichier** : charger le contenu dans la page déjà publiée.
- `?contenu=exercice.json` dans l'URL (JSON du même site uniquement)
- `iframe.contentWindow.postMessage({type:"edu-contenu", contenu:{...}}, "*")`
- `document.querySelector('div[id^=jeu-]').chargerContenu(objet_ou_texte_json)`

Si le JSON est invalide, la page affiche la liste des erreurs (utile pour corriger le prompt).

## 2. Récupérer le résultat de l'élève (LMS)

À la fin de chaque parcours le jeu envoie, **sans aucune donnée personnelle** :

```json
{"type":"edu-resultat","jeu":"jeu-edu-quiz","titre":"Les états de l'eau","matiere":"Sciences",
 "score":4.5,"total":6,"pourcentage":75,"rejeu":false,
 "competences":[{"nom":"Changements d'état","pourcentage":67,"questions":3}]}
```

- vers la page parente : `window.addEventListener("message", e => { if (e.data.type === "edu-resultat") … })`
- ou événement DOM `edu-resultat` (`event.detail`) sur l'élément `div[id^=jeu-]`.

Barème : réussi au 1er essai = 1 point (0,75 avec indice), au 2e essai = 0,5, sinon 0 (quart de point proportionnel pour les classements partiellement justes).
Étoiles : 3 si ≥ 85 %, 2 si ≥ 60 %.

## 3. Champs communs (tous les modèles)

```json
{
  "titre": "Titre court (90 car. max)",
  "sousTitre": "facultatif",
  "matiere": "Français | Mathématiques | Sciences | Histoire-géographie | autre",
  "niveau": "CE2",
  "objectif": "Je sais … (1 phrase, 260 car. max)",
  "essais": 2,
  "melanger": true,
  "lecture_auto": false
}
```

- `matiere` choisit les couleurs et les motifs du décor (français bleu, maths orange, sciences vert, histoire-géo violet, autre rose).
- Chaque question/manche accepte aussi : `consigne`, `explication` (affichée après la réponse), `indice`, `competence` (sert au bilan par compétence).
- Tout est du **texte brut** (le HTML est ignoré). Les images sont facultatives : URL `https://…`, chemin relatif ou `data:image/…`.

## 4. Schémas par modèle

### Quiz : `questions` (1 à 20)

```json
{ "type": "unique",   "question": "…", "choix": ["A","B","C","D"], "bonne": 0,        "explication": "…", "indice": "…", "competence": "…" }
{ "type": "multiple", "question": "…", "choix": ["A","B","C","D","E"], "bonnes": [0,2] }
{ "type": "vrai_faux","question": "…", "reponse": true }
```
2 à 6 choix. `bonne`/`bonnes` : **indices à partir de 0** ou textes exacts des choix. Option : `"image"`, `"image_alt"`, et un choix peut être `{"texte":"…","image":"…"}`.

### Classer : `manches`

```json
{ "consigne": "…", "categories": ["Noms","Verbes"], "elements": [ {"texte":"chat","categorie":"Noms"}, … ] }
{ "consigne": "…", "classement": { "Masculin": ["le soleil"], "Féminin": ["la lune"] } }
```
2 à 4 catégories, 3 à 14 éléments (textes courts, 60 car. max). Les deux écritures sont acceptées.

### Remettre dans l'ordre : `series`

```json
{ "consigne": "…", "elements": ["premier","deuxième","troisième"], "etiquettes": ["date 1","date 2","date 3"] }
```
3 à 8 éléments **donnés dans le bon ordre** (le jeu les mélange). `etiquettes` (dates, nombres…) est facultatif et s'affiche à la correction.

### Associer : `manches`

```json
{ "mode": "relier", "consigne": "…", "paires": [ {"a":"1/2","b":"0,5"}, … ] }
{ "mode": "memory", "paires": [ {"a":"3 × 4","b":"12"}, … ] }
```
`relier` : 3 à 6 paires. `memory` : 3 à 8 paires. Images possibles : `image_a`, `image_b`.

### Texte à trous : `exercices`

```json
{ "mode": "banque", "texte": "Les enfants {{ont}} fini. Ils {{sont}} contents.", "distracteurs": ["on","est"] }
{ "mode": "saisie", "texte": "Nous {{chantons}} et vous {{chantez}}.", "strict": false }
```
Mots à trouver entre `{{ }}` (1 à 8). Plusieurs réponses acceptées : `{{3|3,0}}`. En `saisie`, majuscules, accents et virgule/point décimal sont tolérés (sauf `"strict": true`).

## 5. Prompt à donner à l'IA

> Tu es un enseignant de primaire (niveau : {NIVEAU}, matière : {MATIÈRE}). Génère un exercice sur « {NOTION} » au format JSON du modèle **{MODÈLE}** décrit ci-dessous.
> Règles : réponds par un objet JSON valide **uniquement**, sans texte autour ni balises Markdown. Texte brut, pas de HTML. Français correct, vocabulaire adapté au niveau, consignes de 1 à 2 phrases.
> Pour chaque question/manche : une `explication` courte qui énonce la règle (pas seulement la réponse), un `indice` qui aide sans donner la réponse, et une `competence` (3 compétences différentes au total).
> Les mauvaises réponses (distracteurs) doivent correspondre à de vraies erreurs d'élèves. Les faits doivent être exacts et conformes aux programmes français.
> Nombre d'éléments : {N}. Schéma : {coller le schéma du modèle choisi, section 4}.

Conseils : demander 3 à 8 questions par exercice ; vérifier les faits côté enseignant avant publication.
