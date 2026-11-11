# Les 4 prompts Claude Code pour construire le LMS intelligent

Ces quatre prompts sont conçus pour être lancés **dans l'ordre**, chacun dans une session Claude Code propre, sur le même dépôt. Chaque étape produit un résultat qui tourne et qui est testé avant de passer à la suivante.

## Avant de commencer (5 minutes)

1. Crée un dossier de projet et initialise Git : `mkdir lms-intelligent && cd lms-intelligent && git init`.
2. Copie le cahier des charges dans `docs/CAHIER_DES_CHARGES.md` (le fichier `.md` déjà généré).
3. Installe : Node 20+, pnpm, Docker, Python 3.11+.
4. Lance Claude Code dans ce dossier et colle le prompt 1.

Pile technique proposée (modifiable, mais garde la même pour les 4 étapes) :

| Couche | Choix |
|--------|-------|
| Monorepo | pnpm workspaces |
| Web | Next.js (App Router) + TypeScript + Tailwind |
| API | NestJS + TypeScript + Prisma |
| Base de données | PostgreSQL, Redis |
| Fichiers et médias | MinIO (compatible S3) en local |
| Service IA | Python + FastAPI |
| Applications | PWA, puis Capacitor (Android) et Tauri (Windows) |
| Environnement local | Docker Compose |

Conseils d'utilisation :
- Après chaque prompt, relis le plan que Claude propose et réponds à ses questions avant de le laisser coder.
- Entre deux étapes, démarre une nouvelle session : le fichier `CLAUDE.md` créé à l'étape 1 conserve la mémoire du projet.
- Si une étape est trop longue pour une seule session, dis simplement : « Continue avec la sous-phase suivante de ton plan ».
- Fais un commit Git à la fin de chaque sous-phase.

---

## PROMPT 1 — Fondations et socle technique

```text
Tu es l'architecte et le développeur principal d'un LMS intelligent (plateforme
d'apprentissage personnalisé assistée par l'IA) destiné aux écoles : cours et exercices
interactifs par classe et par niveau, suivi de la progression de chaque élève, génération
de contenu par IA, applications hors ligne.

CONTEXTE
Le cahier des charges complet est dans docs/CAHIER_DES_CHARGES.md. Lis-le EN ENTIER avant
toute chose. C'est la source de vérité. Cette première étape ne construit que le socle ;
les étapes suivantes ajouteront les contenus, l'IA, puis le hors ligne.

ÉTAPE 1 — OBJECTIF
Mettre en place un monorepo propre et déployable en local, avec l'authentification, les
rôles et la structure scolaire, prêt à accueillir les modules suivants sans refonte.

PILE IMPOSÉE
- Monorepo pnpm : apps/web (Next.js App Router, TypeScript, Tailwind), apps/api (NestJS,
  TypeScript, Prisma), apps/ai (Python, FastAPI, vide pour l'instant mais avec un
  endpoint /health), packages/shared (types, schémas de validation Zod, constantes).
- PostgreSQL, Redis, MinIO (stockage de fichiers compatible S3), le tout lancé par
  docker-compose.yml.
- Interface en français, avec un système d'internationalisation dès le départ (français
  par défaut, structure prête pour l'anglais et l'arabe, y compris l'écriture de droite
  à gauche).

À LIVRER
1. Structure du dépôt, scripts (dev, build, test, lint, format, migrate, seed),
   configuration d'environnement (.env.example), et CI GitHub Actions (lint, tests, build).
2. Fichier CLAUDE.md à la racine : architecture, conventions de code, commandes, règles
   de sécurité, décisions prises. Mets-le à jour à la fin de l'étape.
3. Modèle de données Prisma couvrant : Établissement, Utilisateur, Rôle, Niveau, Classe,
   Groupe, Matière, Compétence (référentiel hiérarchique par matière et niveau),
   Inscription (élève-classe), Affectation (enseignant-classe-matière), ConsentementParental,
   JournalAudit. Prévois dès maintenant les champs d'horodatage, de suppression douce et
   d'identifiant d'appareil pour la synchronisation future.
4. Authentification : e-mail et mot de passe (hachage argon2), jetons d'accès et de
   rafraîchissement, double authentification (TOTP) obligatoire pour enseignant et
   administrateur, réinitialisation de mot de passe, verrouillage après échecs répétés.
5. Autorisation : contrôle d'accès par rôle (élève, enseignant, administrateur,
   parent, responsable pédagogique) appliqué côté API par des gardes réutilisables, avec
   isolation stricte entre établissements (multi-tenant) : un utilisateur ne voit jamais
   les données d'un autre établissement.
6. Fonctionnalités : gestion des établissements, niveaux, classes, groupes, matières ;
   import CSV des élèves et enseignants avec rapport d'erreurs ligne par ligne ; passage
   d'année (archivage et réaffectation) ; gestion du référentiel de compétences (saisie
   et import) ; journal d'audit des actions sensibles.
7. Interface web : design system minimal (tokens, composants de base accessibles :
   boutons, champs, tableaux, modales, notifications), mise en page responsive, écrans de
   connexion, tableau de bord vide par rôle, console d'administration pour les points 6.
8. Documentation OpenAPI générée automatiquement pour l'API.
9. Jeu de données de démonstration (seed) : 1 établissement, 3 niveaux, 6 classes,
   40 élèves, 6 enseignants, 1 administrateur, un référentiel de compétences en
   mathématiques et en français.

CONTRAINTES NON NÉGOCIABLES
- Sécurité : aucune donnée sensible dans les logs, validation de toutes les entrées côté
  serveur, protection contre injections, XSS et CSRF, en-têtes de sécurité, limitation de
  débit, secrets uniquement par variables d'environnement.
- RGPD : minimisation des données, consentement parental traçable pour les mineurs,
  fonctions d'export et de suppression des données d'un utilisateur dès cette étape.
- Accessibilité : WCAG 2.1 AA (navigation clavier, contrastes, libellés, lecteurs d'écran).
- Qualité : TypeScript strict, aucun `any` injustifié, pas de code mort, pas de TODO
  laissé sans ticket dans CLAUDE.md, pas de données factices dans le code de production.
- Tests : tests unitaires et d'intégration de l'API (au moins l'authentification, les
  rôles, l'isolation entre établissements et l'import CSV) ; tests de bout en bout du
  parcours de connexion avec Playwright.

MÉTHODE DE TRAVAIL
1. Commence par poser des questions si une ambiguïté bloque (une seule série de
   questions, courtes). Sinon, passe directement au plan.
2. Propose un plan détaillé en sous-phases (infrastructure, base de données,
   authentification, structure scolaire, interface, tests) et attends mon accord.
3. Travaille sous-phase par sous-phase. À la fin de chacune : lance les tests, le lint et
   le build, corrige, puis fais un commit Git avec un message clair.
4. Ne simule jamais un résultat : si une commande échoue, montre l'erreur et corrige-la.

CRITÈRES D'ACCEPTATION (tu dois les vérifier toi-même et me les montrer)
- `docker compose up` puis `pnpm dev` démarrent l'ensemble sans erreur.
- Je peux me connecter avec les comptes du seed pour chaque rôle, et chaque rôle ne voit
  que ce qu'il doit voir.
- Un enseignant d'un établissement A ne peut pas lire les données de l'établissement B
  (test automatisé à l'appui).
- Tous les tests, le lint et le build passent en CI.
- Le fichier CLAUDE.md décrit fidèlement l'état du projet.

À la fin, donne-moi un bilan court : ce qui est fait, ce qui reste, les décisions que
tu as prises et celles que je dois valider.
```

---

## PROMPT 2 — Cours, exercices interactifs, médias et livre PDF

```text
Nous continuons la construction du LMS intelligent. Les fondations (étape 1) sont en
place : lis d'abord CLAUDE.md, puis docs/CAHIER_DES_CHARGES.md (sections 3.3 à 3.6, 3.11,
5, 6.1) et parcours le code existant pour respecter ses conventions.

ÉTAPE 2 — OBJECTIF
Construire le cœur pédagogique : création et lecture de cours, exercices interactifs avec
correction automatique, bibliothèque multimédia, livre interactif exportable en PDF, et
génération de contenu par IA avec validation par l'enseignant.

À LIVRER

A. Cours
- Modèle et API : Cours > Module > Chapitre > Leçon, rattachés à une matière, un niveau et
  des compétences ; états brouillon / publié ; versions ; publication planifiée ;
  duplication et partage entre enseignants.
- Éditeur riche pour l'enseignant (texte, titres, listes, images, formules mathématiques,
  code, tableaux, médias), avec enregistrement automatique et historique des versions.
- Vue de lecture élève, propre et accessible, avec progression de lecture et reprise là
  où l'élève s'est arrêté.

B. Exercices interactifs
- Types : QCM (réponse unique et multiple), vrai/faux, texte à trous, association,
  glisser-déposer et classement, réponse courte, question ouverte, exercice de
  mathématiques avec saisie de formule.
- Chaque exercice : niveau de difficulté, compétences associées, indices progressifs,
  explication après réponse, nombre de tentatives et chronométrage paramétrables, variantes
  générées aléatoirement (valeurs numériques).
- Moteur de correction : déterministe et testé pour tous les types fermés ; les questions
  ouvertes sont enregistrées avec le statut « en attente de correction » (la correction
  par IA arrive à l'étape 3, prévois l'interface de service pour la brancher).
- Banque d'exercices réutilisables avec recherche par tags, matière, niveau, compétence.
- Devoirs et évaluations : dates d'ouverture et de clôture, barèmes, correction manuelle
  assistée, commentaires, export des notes.
- Chaque réponse d'élève est enregistrée comme une « trace d'apprentissage » immuable
  (identifiant unique de la réponse, exercice et version, réponse, résultat, durée,
  tentatives, indices, horodatage, appareil). Cette table est la base de tout ce qui suit :
  conçois-la avec soin, en ajout seul, idempotente sur l'identifiant de la réponse.

C. Médias (section 3.11)
- Téléversement vidéo et audio vers MinIO avec reprise en cas de coupure, bibliothèque
  multimédia avec tags, quotas.
- Traitement asynchrone (file de tâches) : conversion en plusieurs qualités avec diffusion
  adaptative (HLS), transcription et sous-titres via une couche d'abstraction (fournisseur
  interchangeable, avec un fournisseur de démonstration).
- Lecteur interactif : vitesse, boucle sur un passage, sous-titres, transcription
  cliquable, notes horodatées, questions incrustées à un moment précis, exercices de
  compréhension orale (dictée, QCM sur audio, texte à trous sur audio).
- Liens signés à durée limitée pour la diffusion et filigrane au nom de l'élève.

D. Livre interactif et PDF (section 3.4)
- Export de tout cours en PDF paginé (couverture, sommaire, pagination, charte de
  l'établissement).
- Import d'un PDF existant avec extraction du texte (OCR si scanné) et détection des
  chapitres, correction manuelle de la structure.
- Lecteur « livre » : double page avec effet de tourné de page, simple page sur mobile,
  sommaire, vignettes, signets, recherche plein texte, zoom, mode nuit.
- Surcouche interactive posée sur les pages : exercices incrustés, médias déclenchés,
  zones cliquables, surlignage, notes de l'élève, annotations de l'enseignant.

E. Génération de contenu par IA (sections 3.3, 6.1, 6.2)
- Service apps/ai (FastAPI) avec une couche d'abstraction des fournisseurs de modèles
  (configuration par variable d'environnement ; Claude par défaut ; un fournisseur
  « factice » déterministe pour les tests).
- Génération de cours, résumés, fiches de révision, exercices et corrigés à partir d'un
  sujet, d'un niveau, d'une compétence ; génération à partir de documents sources fournis
  par l'enseignant (le modèle s'appuie sur ces documents).
- Tout contenu généré est marqué « brouillon IA » et ne peut être publié qu'après relecture
  et validation explicite par un enseignant.
- Quotas et journalisation des coûts par établissement et par enseignant ; aucune donnée
  personnelle d'élève envoyée au modèle.

CONTRAINTES NON NÉGOCIABLES
- Ne casse rien de l'étape 1 : toutes les migrations sont additives, les tests existants
  continuent de passer.
- Les contenus générés par IA sont toujours soumis à validation humaine : impossible de
  contourner ce contrôle par l'API.
- Respect de l'isolation entre établissements et des rôles sur chaque nouvelle route.
- Accessibilité WCAG 2.1 AA pour les exercices, le lecteur de médias et le livre.
- Aucun contenu protégé par droits d'auteur n'est importé sans case de confirmation des
  droits.
- Tests : correction de chaque type d'exercice (cas normaux et limites), idempotence des
  traces d'apprentissage, droits d'accès aux cours et médias, workflow de validation IA,
  parcours Playwright « l'enseignant crée un exercice, l'élève le réalise, la trace est
  enregistrée ».

MÉTHODE DE TRAVAIL
1. Propose un plan en sous-phases (A, B, C, D, E ci-dessus, éventuellement découpées) et
   attends mon accord. Commence par la sous-phase B, puis A, car les traces
   d'apprentissage conditionnent la suite.
2. Après chaque sous-phase : tests, lint, build, commit, et une démonstration sous forme
   de scénario que je peux rejouer.
3. Mets à jour CLAUDE.md (modèle de données, API, décisions).
4. Si un point du cahier des charges est trop vague, pose la question plutôt que d'inventer.

CRITÈRES D'ACCEPTATION
- Un enseignant crée un cours avec trois types d'exercices, ajoute une vidéo avec
  question incrustée, génère des exercices par IA, les valide et publie le tout.
- Un élève lit le cours, répond aux exercices, reçoit la correction immédiate, et chaque
  réponse est présente dans la table des traces d'apprentissage sans doublon même si elle
  est envoyée deux fois.
- Le cours s'exporte en PDF lisible et s'ouvre dans le lecteur livre avec un exercice
  incrusté fonctionnel.
- Tests, lint et build passent en CI.

Termine par un bilan court : réalisé, reporté, points à valider.
```

---

## PROMPT 3 — IA, personnalisation, conversation orale et tableaux de bord

```text
Nous continuons la construction du LMS intelligent. Les étapes 1 (fondations) et 2
(contenus, exercices, médias, livre PDF, génération IA) sont terminées. Lis CLAUDE.md,
puis docs/CAHIER_DES_CHARGES.md (sections 3.7, 3.12, 4, 6, 7.2, 7.4, 9, 12, 13) et le
code existant, en particulier la table des traces d'apprentissage.

ÉTAPE 3 — OBJECTIF
Transformer les données d'apprentissage en personnalisation réelle : profil de
compétences, parcours adaptatif, correction par IA, assistant pédagogique, conversation
orale avec l'IA, et tableaux de bord pour élèves, enseignants et administrateurs.

À LIVRER

A. Profil de compétences et suivi des connaissances
- À partir des traces d'apprentissage, calcule pour chaque élève et chaque compétence un
  score de maîtrise (0 à 100 %) et un niveau de confiance. Implémente un modèle de suivi
  des connaissances (Bayesian Knowledge Tracing ou équivalent, documenté) avec prise en
  compte de l'oubli dans le temps.
- Mise à jour incrémentale et asynchrone après chaque réponse ; recalcul complet possible.
- Évaluation diagnostique initiale adaptative (test d'entrée) qui positionne l'élève.
- Toute la logique de calcul vit dans un module pur, sans dépendance au framework, avec
  des tests unitaires nombreux (cas limites, élève qui réussit par hasard, élève qui
  progresse, élève qui oublie).

B. Moteur d'adaptation et recommandations
- Choix du prochain exercice selon le profil : zone proximale de développement, ni trop
  facile ni trop difficile ; ajustement de la difficulté en temps réel ; remédiation
  ciblée sur les prérequis ; approfondissement ; révision espacée ; variation des formats.
- Chaque recommandation est EXPLICABLE : stocke et affiche « recommandé car… ».
- L'enseignant peut imposer, bloquer ou remplacer une recommandation pour un élève ou un
  groupe ; groupes de besoin proposés par l'IA et validés par l'enseignant.
- Le moteur doit pouvoir s'exécuter hors du serveur principal : écris-le comme un module
  autonome et déterministe, réutilisable plus tard dans les applications hors ligne
  (étape 4). Fournis une version simple et rapide avec des règles claires.
- Parcours du jour de l'élève (3 à 5 activités) construit par ce moteur.

C. Correction et retours par IA (section 6.3)
- Correction sémantique des réponses courtes et ouvertes avec grille de critères fournie
  par l'enseignant, score de confiance ; en dessous d'un seuil, la correction est soumise
  à l'enseignant et non imposée à l'élève.
- Feedback explicatif après chaque réponse, classification des erreurs (calcul,
  compréhension, méthode, hors sujet).
- File de traitement asynchrone : les réponses ouvertes passent de « en attente de
  correction » à « corrigée » et notifient l'élève.

D. Assistant pédagogique pour l'élève (section 6.4)
- Aide guidée par questions (méthode socratique) : ne donne jamais directement la réponse
  à un exercice en cours. Reste dans le contexte du cours, refuse poliment les demandes
  hors cadre scolaire. Historique consultable selon la politique de l'établissement.
- Filtrage des contenus inappropriés en entrée et en sortie, journalisation sans donnée
  personnelle inutile, quotas.

E. Conversation orale avec l'IA (section 3.12 et 6.6)
- Scénarios créés par l'enseignant : sujet, niveau, langue, objectifs, vocabulaire cible,
  personnage et ton de l'IA, grille d'évaluation (prononciation, fluidité, vocabulaire,
  grammaire, pertinence, cohérence, compréhension) ; génération assistée d'un scénario à
  partir d'un thème, à valider avant publication ; affectation à une classe ou un élève.
- Conversation en temps réel en voix et en texte : chaîne reconnaissance vocale, modèle de
  langage, synthèse vocale, derrière des interfaces interchangeables (fournisseur
  factice pour les tests). Latence visée : moins de 1,5 seconde entre la fin de la phrase
  de l'élève et le début de la réponse. Interruptions, silences, bouton pour réécouter
  ou ralentir, bascule automatique vers le texte si la connexion est faible.
- L'IA adapte son niveau, corrige doucement (corrections détaillées à la fin par défaut,
  réglable), reste sur le sujet.
- Rapport de fin de conversation : transcription annotée, points forts, erreurs
  récurrentes, mots à retravailler, score par critère, exercices de remédiation générés.
  Les scores alimentent le profil de compétences.
- Protection des élèves : consentement explicite (parental pour les mineurs) pour
  l'enregistrement de la voix, option « transcription seule », conservation courte et
  paramétrable, suppression à la demande, jamais d'entraînement de modèle sur ces
  données, mention claire que l'interlocuteur est une IA, bouton de signalement, alerte à
  l'enseignant en cas de contenu inapproprié ou de détresse apparente de l'élève, limites
  de durée et quotas de minutes.
- Première version limitée à une ou deux langues et à une dizaine de scénarios pilotes.

F. Tableaux de bord et rapports (section 3.7)
- Élève : progression par matière et compétence, points forts et à travailler, objectifs,
  bilan de séance.
- Enseignant : vue de classe, carte de chaleur élèves × compétences, alertes (baisse,
  décrochage, inactivité), analyse des questions (taux d'échec, erreurs fréquentes,
  distracteurs les plus choisis), suivi de la conversation orale, groupes de besoin.
- Administrateur : usage, coûts de l'IA (par établissement, enseignant, fonctionnalité),
  quotas, journaux, supervision des modèles.
- Rapports individuels et collectifs exportables en PDF et CSV.
- Parent (consultation) : résumé hebdomadaire de la progression.
- Les graphiques sont dessinés avec de vraies données, lisibles en clair et en sombre, et
  accessibles (alternative textuelle ou tableau).

CONTRAINTES NON NÉGOCIABLES
- Aucune décision à enjeu (note officielle, orientation) n'est prise uniquement par l'IA.
- Pseudonymisation avant tout appel à un fournisseur d'IA : jamais de nom, d'e-mail ou
  d'identifiant direct dans les requêtes.
- Équité : mesure des écarts de recommandations et de scores entre groupes d'élèves,
  l'élève peut demander un exercice plus difficile, aucun élève n'est enfermé dans un
  niveau bas.
- Tests : modèle de suivi des connaissances, moteur d'adaptation (déterminisme et
  explicabilité), refus de l'assistant de donner la réponse, filtres de sécurité y compris
  tentatives de contournement, isolation entre établissements sur chaque tableau de bord.
- Évaluation de l'IA : crée un jeu d'évaluation (au moins 30 réponses annotées) et un
  script qui mesure l'accord entre la correction de l'IA et la correction attendue ;
  objectif au-dessus de 90 % sur les questions courtes. Affiche le résultat dans le bilan.
- Ne casse rien des étapes 1 et 2 ; migrations additives uniquement.

MÉTHODE DE TRAVAIL
1. Propose un plan en sous-phases dans l'ordre A, B, C, D, F, puis E (la conversation
   orale est la plus lourde et la plus risquée, elle vient en dernier), et attends mon
   accord. Signale les décisions de conception importantes (choix du modèle de suivi des
   connaissances, seuils, stockage) pour que je les valide.
2. Après chaque sous-phase : tests, lint, build, commit, démonstration rejouable.
3. Utilise des données de simulation (50 élèves, 3 mois d'historique) pour vérifier que
   les profils, les recommandations et les tableaux de bord sont cohérents, et montre-moi
   quelques cas concrets.
4. Mets à jour CLAUDE.md.

CRITÈRES D'ACCEPTATION
- Un élève simulé en difficulté sur une compétence se voit proposer des exercices de
  remédiation sur ses prérequis, avec l'explication « recommandé car… » ; un élève qui
  maîtrise reçoit des exercices plus avancés.
- L'enseignant voit la carte de chaleur de sa classe et les alertes, et peut remplacer
  une recommandation.
- Une réponse ouverte est corrigée par l'IA avec un score de confiance, ou renvoyée à
  l'enseignant si la confiance est faible.
- Une conversation orale de test se déroule de bout en bout (fournisseur factice
  accepté), produit un rapport et met à jour le profil.
- Rapport d'évaluation de l'IA fourni avec ses chiffres réels.
- Tests, lint et build passent en CI.

Termine par un bilan court : réalisé, reporté, risques, points à valider.
```

---

## PROMPT 4 — Hors ligne, applications, sécurité, conformité et mise en production

```text
Nous terminons la construction du LMS intelligent. Les étapes 1 à 3 sont terminées
(fondations, contenus et exercices, personnalisation et IA). Lis CLAUDE.md, puis
docs/CAHIER_DES_CHARGES.md (sections 3.10, 5, 7, 8, 10, 12, 13, 14) et le code existant,
notamment la table des traces d'apprentissage, le moteur d'adaptation autonome et le
lecteur de médias.

ÉTAPE 4 — OBJECTIF
Permettre aux élèves d'étudier SANS CONNEXION dans des applications installables, de
répondre aux exercices hors ligne et de tout synchroniser automatiquement au retour du
réseau, puis rendre l'ensemble sûr, conforme, performant et déployable.

À LIVRER

A. Socle hors ligne (PWA d'abord)
- Transforme l'application web en PWA installable : service worker, mise en cache des
  ressources, stockage local structuré (IndexedDB ou SQLite selon la plateforme) derrière
  une interface unique de stockage, pour pouvoir réutiliser la logique dans les
  applications natives.
- Téléchargement hors ligne : l'élève ou l'enseignant choisit les cours, chapitres, livres,
  vidéos et audios à télécharger (taille affichée, qualité réglable) ; téléchargement
  automatique du parcours des prochains jours en Wi-Fi ; gestion de l'espace (suppression,
  mises à jour incrémentales, nettoyage des anciens contenus SANS jamais supprimer des
  réponses non synchronisées).
- Contenus téléchargés chiffrés sur l'appareil.

B. Répondre aux exercices hors ligne (exigence clé)
- Chaque réponse est enregistrée sur l'appareil à l'instant où l'élève la valide, avec les
  mêmes champs que la trace d'apprentissage du serveur, plus l'identifiant de l'appareil.
  Sauvegarde automatique de l'état en cours : après une fermeture brutale, une batterie
  vide ou un redémarrage, l'élève reprend exactement où il s'était arrêté.
- Correction locale immédiate des questions fermées avec explications et indices. Les
  questions ouvertes passent « en attente de correction ». Le moteur d'adaptation
  autonome (étape 3) choisit l'exercice suivant sur l'appareil.
- Évaluations notées hors ligne : durée, tentatives, verrouillage des corrections,
  horodatage contrôlé.
- Bandeau d'état permanent : « hors ligne, vos réponses sont enregistrées »,
  « synchronisation en cours », « tout est synchronisé ».

C. Synchronisation automatique
- Détection du retour du réseau et reprise périodique si la connexion est instable ;
  synchronisation en arrière-plan sans action de l'élève.
- Envoi par lots dans l'ordre chronologique, reprise automatique après coupure, identifiant
  unique par réponse (envoi idempotent : jamais de doublon), suppression de la file locale
  seulement après confirmation du serveur.
- Le serveur recalcule les résultats officiels, met à jour le profil de compétences et
  renvoie : corrections IA des réponses ouvertes, scores définitifs, recommandations.
  L'élève est notifié ; l'enseignant voit les résultats avec la mention « réalisé hors
  ligne le … ».
- Cas particuliers à traiter et à tester : exercice modifié ou retiré pendant l'absence
  (la réponse est rattachée à la version réellement vue), échéance dépassée pendant la
  période hors ligne (acceptée si l'horodatage prouve que la remise était à temps, règle
  réglable), horloge de l'appareil modifiée (comparaison avec l'heure du serveur),
  synchronisation en échec répété (alerte, journal, export des réponses, relance
  manuelle), même exercice sur deux appareils, compte désactivé (réponses en
  quarantaine), mémoire saturée.
- Authentification hors ligne limitée dans le temps (durée fixée par l'établissement),
  verrouillage par code ou biométrie en option, effacement à distance des données locales,
  filigrane et chiffrement des contenus protégés.

D. Applications installables
- Android avec Capacitor et Windows avec Tauri, en réutilisant la base web et la même
  couche de stockage et de synchronisation. Publie des scripts de build reproductibles et
  la documentation de signature et de publication (Google Play, Microsoft Store,
  déploiement en masse pour les établissements).
- iOS, macOS et Linux sont hors de cette étape : prépare seulement l'architecture pour
  les ajouter, et note-le dans CLAUDE.md.
- Fonctions réservées au mode connecté clairement grisées avec un message explicatif :
  génération par IA, conversation orale en temps réel, messagerie, tableaux de bord
  complets. Entraînement oral hors ligne par répétition de phrases avec enregistrement
  local évalué à la reconnexion.

E. Sécurité, RGPD, accessibilité, performance
- Audit de sécurité du code et correction : OWASP Top 10, dépendances vulnérables,
  secrets, en-têtes, limitation de débit, contrôle d'accès sur CHAQUE route (écris un
  test qui parcourt toutes les routes et vérifie qu'aucune n'est ouverte par erreur),
  stockage local des applications, interception du trafic, contournement de
  l'authentification hors ligne.
- RGPD : registre des traitements, brouillon d'analyse d'impact (AIPD) pour les données
  d'élèves et la voix, politique de confidentialité, durées de conservation avec purge
  automatique, export et suppression des données, consentements parentaux.
- Accessibilité : audit WCAG 2.1 AA automatisé (axe) et manuel sur les écrans principaux,
  correction des écarts.
- Performance : tests de charge (k6 ou équivalent) sur la connexion, le chargement d'un
  exercice, l'envoi de réponses et la synchronisation ; objectifs : exercice chargé en
  moins de 2 secondes, une journée de travail (environ 200 réponses) synchronisée en moins
  de 1 minute, démarrage des applications en moins de 3 secondes.
- Observabilité : journaux structurés, métriques, alertes, sauvegardes chiffrées et test
  de restauration.

F. Mise en production
- Dockerfiles optimisés, configuration de déploiement (Kubernetes ou service managé, au
  choix justifié), environnements développement / recette / production, CI/CD complète
  avec déploiement progressif et retour arrière, hébergement dans l'Union européenne.
- Documentation : guide d'installation, guide d'exploitation, guide de déploiement des
  applications, documentation de l'API, guides utilisateur (élève, enseignant,
  administrateur), plan de maintenance et feuille de route V2 (iOS, macOS, Linux, IA
  embarquée, autres langues).

CONTRAINTES NON NÉGOCIABLES
- AUCUNE réponse d'élève ne doit être perdue ni dupliquée, quelles que soient les
  coupures. C'est le critère de qualité numéro un de cette étape.
- Ne casse rien des étapes 1 à 3 ; migrations additives uniquement ; le mode connecté
  continue de fonctionner exactement comme avant.
- Aucune simulation : les tests de coupure doivent réellement interrompre les
  synchronisations (fermeture forcée, mode avion en plein envoi, serveur qui répond
  lentement ou renvoie des erreurs).

MÉTHODE DE TRAVAIL
1. Propose un plan en sous-phases dans l'ordre A, B, C (avec ses tests de coupure), D, E,
   F, et attends mon accord. Commence par un prototype de bout en bout très simple
   (répondre hors ligne, resynchroniser) avant d'enrichir.
2. Écris les tests de la synchronisation AVANT l'implémentation complète : file de
   réponses, envoi par lots, idempotence, reprise, conflits.
3. Après chaque sous-phase : tests, lint, build, commit, démonstration rejouable.
4. Mets à jour CLAUDE.md.

CRITÈRES D'ACCEPTATION
- Scénario de bout en bout automatisé : un élève télécharge un cours, passe hors ligne,
  répond à 30 exercices (dont 5 ouverts), l'application est tuée en plein milieu puis
  relancée, le réseau revient, et la synchronisation démarre seule en moins de 10
  secondes : 30 réponses présentes sur le serveur, zéro perte, zéro doublon, corrections
  IA des 5 réponses ouvertes reçues, profil mis à jour, enseignant informé.
- Scénarios de cas particuliers (exercice modifié, horloge changée, deux appareils,
  compte désactivé) passés avec succès.
- Applications Android et Windows construites et installables ; la PWA fonctionne sans
  réseau.
- Rapports de sécurité, d'accessibilité et de charge fournis avec leurs chiffres réels.
- Toute la CI passe et le déploiement de recette fonctionne avec retour arrière testé.

Termine par un bilan final : état du projet par rapport au cahier des charges (section
par section : fait, partiel, reporté), risques restants, et liste claire de ce que je
dois faire pour passer en production (comptes de magasins, clés de fournisseurs d'IA,
nom de domaine, hébergement, validation juridique RGPD).
```

---

## Si Claude Code s'écarte du plan

Quelques phrases de recadrage utiles pendant le travail :

- « Arrête-toi. Relis la section X du cahier des charges et dis-moi en quoi ton travail s'en écarte. »
- « Ne continue pas : montre-moi d'abord les tests qui prouvent que cette sous-phase fonctionne. »
- « Tu as ajouté des fonctionnalités que je n'ai pas demandées. Retire-les ou range-les dans la feuille de route V2. »
- « Résume l'état du projet dans CLAUDE.md, je vais démarrer une nouvelle session. »
