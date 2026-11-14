# CLAUDE.md — LMS Intelligent

Source de vérité fonctionnelle : `docs/CAHIER_DES_CHARGES.md` (extrait du PDF). Ce fichier décrit l'état réel du dépôt à la fin de l'**étape 1 (socle)**. Les étapes suivantes (contenus, IA, hors ligne) sont décrites dans `prompts_claude_code_LMS.md`.

## Étape 2 (en cours) — sous-phases B1, B2 et A livrées

Exercices et traces d'apprentissage (pas de contenu d'exemple : le seed est inchangé, les écrans resteront vides jusqu'à saisie par les enseignants).

- **Schémas partagés** : `packages/shared/src/exercices.ts` (10 types : QCM unique/multiple, vrai-faux, texte à trous `[[id]]`, association, glisser-déposer, classement, réponse courte, ouverte, maths ; contenu = avec bonnes réponses, **jamais envoyé à l'élève**).
- **Correction** : `apps/api/src/exercices/correction.ts`, fonction pure `corriger(contenu, reponse)`. Crédit partiel (QCM multiple : bonnes − mauvaises ; trous, paires, éléments au prorata). Ouverte → `EN_ATTENTE` (correction manuelle puis IA, étape 3). Maths : `math-expr.ts`, évaluateur sans `eval`, équivalence **numérique** (points d'échantillonnage fixes), pas symbolique.
- **Modèles** (migration additive) : `Exercice` (métadonnées, tags GIN, soft-delete), `ExerciceVersion` (contenu figé, une modification = nouvelle version), `ExerciceCompetence`, `TraceApprentissage`.
- **Traces** : `TracesService.enregistrer`. Clé primaire = `reponseId` généré par le client (idempotence, y compris sous concurrence) ; résultat et n° de tentative **recalculés par le serveur** ; même `reponseId` pour un autre élève → 409. Table **en ajout seul** : trigger SQL refuse UPDATE/DELETE ligne à ligne (exception assumée à la règle `deletedAt`/`version` : pas de `updatedAt`, `deletedAt`, `version` sur cette table). Une correction manuelle/IA ajoutera une table d'évaluation, elle ne réécrit pas la trace.
- **B2 — écrans web** : `/exercices` (banque, recherche, publier/archiver), `/exercices/nouveau` (éditeur par type : `components/exercice-editor.tsx`), `/exercices/[id]/jouer?devoirId=` (`components/exercice-player.tsx`, élève), `/devoirs`, `/devoirs/nouveau`, `/devoirs/[id]` (élève : exercices + sa note ; enseignant : résultats, réponses à corriger, export CSV). Liens d'accès dans le tableau de bord. Textes i18n `exercices.*` et `devoirs.*` en fr/en/ar. Le lecteur génère **un `reponseId` par tentative** (un renvoi après coupure reste idempotent) et remplace le glisser-déposer par des listes déroulantes (alternative clavier WCAG 2.5.7 ; la couche visuelle de glisser-déposer reste à faire). Aucune donnée d'exemple n'est ajoutée au seed.
- **Limites connues de B2** (à reprendre) : pas d'écran de _modification_ d'un exercice (l'API `PUT /exercices/:id` existe), pas de liste d'exercices « entraînement libre » côté élève (accessible seulement par lien), pas de saisie de formule WYSIWYG (syntaxe texte `2*(x+1)`), pas de rapports par compétence (étape 3).
- **A — cours** (`apps/api/src/cours/`, `components/{cours-manager,lecon-editor,lecon-staff,lecon-reader,cours-eleve,rich-content}.tsx`) :
  - Modèles : `Cours` (matière, niveau, `statut` BROUILLON/PUBLIE/ARCHIVE, `publieLe`) > `Module` > `Chapitre` > `Lecon` (`brouillon` = copie de travail, `version` = **révision du brouillon** pour le contrôle de conflit, `versionPublieeId`). `LeconVersion` = instantanés **immuables** (trigger SQL). Jointures : `CoursPartage` (LECTURE/EDITION), `CoursClasse` (classes destinataires), `LeconCompetence`, `LeconExercice` (exercices incrustés dans la version publiée), `ProgressionLecture` (une ligne par élève et leçon, mise à jour sur place, sans `deletedAt`). `TraceApprentissage.leconId` ajouté.
  - **Droits** (`CoursService.acces`) : auteur/administrateur = gérer (publier, partager, supprimer) ; EDITION = structure et contenu ; LECTURE et responsable pédagogique = lecture ; tout le reste = **404** (un cours inaccessible n'existe pas). Création/publication : l'enseignant doit être affecté à la matière (et aux classes ciblées).
  - **Contenu riche** : document TipTap/ProseMirror JSON validé par une **liste blanche** (`validerContenu`, `packages/shared/src/cours.ts`) : paragraphes, titres 2-4, listes, citation, code, tableaux, `math` (LaTeX/KaTeX), `exercice` (incrustation), marques gras/italique/souligné/code/lien (http, https, mailto). Le rendu part du JSON (aucun HTML brut, sauf la sortie de KaTeX `trust:false`). Images/médias : **étape C** (CSP `img-src 'self' data:`). Corps JSON limité à 1 Mo.
  - **Brouillon et versions** : `PUT /lecons/:id/contenu {contenu, revision}` (auto-enregistrement ~1,5 s ; 409 si révision périmée) ; instantané automatique au plus toutes les 10 min, manuel via `POST /lecons/:id/versions`, restauration (sauvegarde d'abord le brouillon actuel). Publier fige un instantané par leçon : les élèves ne voient **que la version publiée** ; modifier le brouillon n'a d'effet qu'après republication. Publication planifiée = `publieLe` futur, évaluée à la lecture (pas de tâche de fond).
  - **Élève** : `GET /cours`, `/cours/:id/lecture` (plan + progression + `reprise`), `/lecons/:id/lire`, `PUT /lecons/:id/progression` (position 0-1, `termine` irréversible, temps cumulé). Règle de visibilité unique : `cours/visibilite.ts`. Un exercice incrusté se joue avec `?leconId=` (accès via `LeconExercice`, trace avec `leconId`).
  - **Partage / duplication** : `PUT /cours/:id/partages`, `POST /cours/:id/dupliquer` (copie en brouillon au nom de l'appelant : structure, brouillons, compétences).
  - Pièges rencontrés : CORS devait autoriser `PUT` ; dans TipTap, insérer un bloc atomique le laisse sélectionné (l'insertion suivante le remplace) → on insère le bloc suivi d'un paragraphe.
- **Limites connues de A** : pas d'images ni de médias dans les leçons (C) ; pas d'import Word/PowerPoint/PDF (D) ; édition d'une formule existante = supprimer et réinsérer ; pas de co-édition en temps réel (conflit détecté, pas fusionné) ; renommer/réordonner par boutons (pas de glisser-déposer) ; pas de suppression de cours dans l'interface (l'API existe) ; l'historique n'affiche pas de différences entre versions.
- **B2 — API** (`apps/api/src/exercices/`, une seule `ExercicesController`) :
  - Banque : `GET/POST /exercices`, `GET/PUT/DELETE /exercices/:id`, `POST …/publier` (`entrainement` = jouable hors devoir), `…/archiver`. Rôles : écriture ENSEIGNANT (matière affectée) + ADMINISTRATEUR ; lecture + RESPONSABLE_PEDAGOGIQUE. Un brouillon est invisible (404) pour les autres enseignants. Modifier = nouvelle `ExerciceVersion` (le type ne change pas). Recherche : `q`, `tags` (tous requis), `matiereId`, `niveauId`, `competenceId`, `type`, `difficulte`, `statut`, `mine`.
  - Validation de cohérence (`validation.ts`) : bonnes réponses ∈ options, marqueurs `[[id]]` ↔ trous, zones existantes, expression maths lisible.
  - Variantes (`variantes.ts`) : paramètres `{a}` dans énoncé/contenu/indices ; valeurs tirées d'un PRNG graine = `eleveId:versionId:tentative` (reproductibles, **rederivées par le serveur à la correction**). Pour une réponse calculée, utiliser `MATHS` mode `VALEUR` avec `attendue: "{a}+{b}"`.
  - Élève : `GET /exercices/:id/jouer?devoirId=` (contenu sans réponses, options mélangées de façon reproductible), `GET …/indices/:n`, `POST /traces`. Accès = devoir ouvert de sa classe (version épinglée) **ou** exercice publié avec `entrainement`. La fenêtre du devoir se juge à l'heure **serveur** (la date de l'appareil est falsifiable ; la synchro hors ligne tardive est à traiter à l'étape 4). Durée > `dureeMaxSec` (+2 s) = incorrect ; `tentativesMax` imposé côté serveur.
  - Devoirs : `Devoir` + `DevoirExercice` (barème en points, version épinglée à la création, exercices publiés uniquement). Barème et ouverture figés une fois le devoir ouvert. `GET /devoirs[/:id]` (élève : seulement les siens et ouverts, avec `mesResultats`), `…/resultats`, `…/a-corriger`, `…/notes.csv` (`;`, BOM UTF-8, neutralisation des formules `= + - @`). Un devoir d'un collègue est invisible (404).
  - Notes : dernière tentative de chaque exercice ; `EvaluationManuelle` (`POST /traces/:id/evaluation`, ajout seul + trigger, la plus récente fait foi, ≤ points de l'exercice) prime sur le score automatique ; sans évaluation une question ouverte vaut `null` (« en attente »), comptée 0 dans le total avec `enAttente: true`.
  - RGPD : l'export inclut `tracesApprentissage`.

## Périmètre livré (étape 1)

Authentification (e-mail + mot de passe argon2id, JWT d'accès + refresh à rotation, TOTP obligatoire enseignant/administrateur, réinitialisation, verrouillage), rôles et isolation multi-établissement, structure scolaire (établissement, niveaux, classes, groupes, matières, inscriptions, affectations, référentiel de compétences hiérarchique), import CSV avec rapport ligne par ligne, passage d'année, consentement parental, export/effacement RGPD, journal d'audit, OpenAPI, interface web (design system accessible, i18n fr/en/ar avec RTL, console d'administration), service IA vide avec `/health`.

**Hors périmètre de l'étape 1** (rien n'est codé, ne pas supposer l'existence) : cours, exercices, livre PDF, médias, IA générative, conversation orale, tableaux de bord réels, synchronisation hors ligne, applications Capacitor/Tauri, SSO.

## Architecture

```
apps/web   Next.js 15 (App Router) + TypeScript + Tailwind 3 + next-intl   :3000
apps/api   NestJS 10 + Prisma 6 (PostgreSQL) + Swagger                      :4000  (docs : /docs, hors production)
apps/ai    FastAPI (Python 3.11) — seulement GET /health                    :8000
packages/shared   constantes, schémas Zod (utilisés par l'API ET le web)
docker-compose.yml  PostgreSQL 16 (:5433), Redis 7 (:6379), MinIO (:9000/:9001), Mailpit (:1025 / UI :8025)
```

- Redis et MinIO sont démarrés mais **pas encore utilisés par le code** (réservés aux étapes 2-4).
- Le web parle à l'API en cross-origin (`NEXT_PUBLIC_API_URL`) avec `credentials: 'include'`.
- Le jeton d'accès vit **en mémoire** côté web ; le refresh est un cookie `HttpOnly; SameSite=Strict; path=/auth`.

### Backend (apps/api/src)

| Dossier            | Rôle                                                                                                                                                               |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `config/env.ts`    | validation Zod des variables d'environnement ; échoue au démarrage si invalides                                                                                    |
| `prisma/tenant.ts` | **extension Prisma de cloisonnement** : injecte `etablissementId` dans tous les filtres/créations des modèles métier et masque les lignes supprimées (`deletedAt`) |
| `common/`          | `JwtAuthGuard` (global, `@Public()` pour exclure), `RolesGuard` (`@Roles(...)`), `ZodPipe`, middleware CSRF, intercepteur de logs                                  |
| `auth/`            | login, refresh (rotation + détection de réutilisation), TOTP, mot de passe oublié/réinitialisation                                                                 |
| `structure/`       | CRUD niveaux/matières/classes/groupes/inscriptions/affectations/compétences/utilisateurs, consentements, passage d'année                                           |
| `imports/`         | import CSV élèves, enseignants, compétences                                                                                                                        |
| `rgpd/`            | export JSON et anonymisation d'un utilisateur                                                                                                                      |
| `audit/`           | `AuditService.log()` + `GET /audit`                                                                                                                                |

### Frontend (apps/web/src)

`app/[locale]/…` (pages), `components/ui.tsx` (Button, Input, Select, Table, Modal natif `<dialog>`, Alert, Toast), `components/app-shell.tsx` (en-têtes, `RequireAuth`), `lib/api.ts` (client + refresh automatique), `lib/auth-context.tsx`, `messages/{fr,en,ar}.json`. Tokens du design system dans `app/globals.css` (variables CSS, contrastes vérifiés AA).

## Commandes

Prérequis : Node ≥ 20, pnpm 9, Docker, Python 3.11. Première installation :

```bash
cp .env.example .env            # puis remplacer les valeurs (ne jamais committer .env)
pnpm install
python -m venv apps/ai/.venv && apps/ai/.venv/Scripts/python -m pip install -r apps/ai/requirements.txt   # (bin/ sous Linux/macOS)
docker compose up -d
pnpm migrate && pnpm seed
pnpm dev                        # shared (watch) + api + web + ai
```

| Commande                                                | Effet                                                                                |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `pnpm dev`                                              | construit `shared` puis lance api, web, ai en parallèle                              |
| `pnpm build` / `pnpm lint` / `pnpm test`                | sur tous les paquets (`pnpm test` utilise la base `lms_test`, créée automatiquement) |
| `pnpm e2e`                                              | tests Playwright (démarre api+web si absents ; nécessite `migrate` + `seed`)         |
| `pnpm format` / `pnpm format:check`                     | Prettier                                                                             |
| `pnpm migrate` / `pnpm seed`                            | `prisma migrate deploy` / jeu de démonstration (idempotent, refusé en production)    |
| `pnpm --filter @lms/api prisma:migrate:dev -- --name x` | créer une migration                                                                  |

Sous Windows, Docker Desktop doit être lancé ; ajouter `C:\Program Files\Docker\Docker\resources\bin` au PATH si `docker` est introuvable.

## Comptes de démonstration (seed — développement uniquement)

Mot de passe commun : `Demo-Passw0rd-2025`. Secret TOTP du personnel : `JBSWY3DPEHPK3PXP` (à ajouter dans une application d'authentification).

| Rôle                    | E-mail                                | 2FA |
| ----------------------- | ------------------------------------- | --- |
| Administrateur          | `admin@demo.lms.test`                 | oui |
| Responsable pédagogique | `pedagogie@demo.lms.test`             | oui |
| Enseignants (6)         | `prof1@…` à `prof6@demo.lms.test`     | oui |
| Élèves (40)             | `eleve01@…` à `eleve40@demo.lms.test` | non |
| Parent (lié à eleve01)  | `parent1@demo.lms.test`               | non |

## Conventions de code

- TypeScript `strict` + `noUncheckedIndexedAccess`. `any` interdit (règle ESLint en erreur), `console` interdit (utiliser `Logger` Nest). Pas de code mort ni de TODO sans ticket (voir « Tickets » ci-dessous).
- Domaine nommé en français (`Utilisateur`, `Classe`, `Affectation`…), identifiants de code en anglais seulement pour la plomberie technique.
- Toute entrée HTTP est validée par un schéma Zod (`ZodPipe`) ; les schémas partagés sont dans `packages/shared`.
- **Toute requête sur une donnée métier passe par `prisma.tenant(user.etablissementId)`**, jamais par `prisma.<modèle>` directement, sauf pour l'authentification (recherche par e-mail global) et les tables sans `etablissementId` (jetons, `GroupeMembre`, `LienParentEleve`). Les références croisées reçues du client (`niveauId`, `classeId`…) sont vérifiées explicitement avant écriture : les clés étrangères SQL ne connaissent pas l'établissement.
- Nouvelle route : elle est protégée par défaut (garde globale). N'ajouter `@Public()` que pour login/refresh/mot de passe oublié. Restreindre par `@Roles(...)`.
- Tout modèle métier a `createdAt`, `updatedAt`, `deletedAt`, `deviceId`, `version` (synchronisation future). Suppression = `deletedAt`, jamais `DELETE`, sauf jetons expirés et anonymisation RGPD.
- UI : tous les textes passent par `messages/*.json` (les trois langues à jour) ; utiliser les propriétés logiques Tailwind (`ps-`, `me-`, `start`, `end`) pour le RTL ; chaque champ a un `<label>`, chaque tableau un `<caption>`.
- Commits : un par sous-phase, message clair.

## Règles de sécurité

- Secrets uniquement par variables d'environnement (`.env` ignoré par Git). `.env.example` ne contient que des valeurs factices. Les valeurs du `.env` local et de la CI sont des valeurs de développement.
- Aucun mot de passe, jeton, e-mail ou corps de requête dans les logs ni dans `JournalAudit.details`. `LoggingInterceptor` ne journalise que méthode, chemin, statut, durée.
- Mots de passe : argon2id, ≥ 12 caractères avec minuscule, majuscule, chiffre. Verrouillage 15 min après 5 échecs. Réponse d'échec générique (pas d'énumération de comptes, hachage factice si l'e-mail est inconnu).
- Jetons de refresh stockés **hachés** (SHA-256) ; rotation à chaque usage ; la réutilisation d'un ancien jeton révoque toute la famille. Secret TOTP chiffré AES-256-GCM au repos.
- Un compte enseignant/administrateur sans 2FA n'obtient qu'une session `totp-setup` qui n'ouvre que `/auth/totp/*`.
- CSRF : Origin vérifiée sur les requêtes mutantes ; double soumission (`csrf` cookie ↔ `X-CSRF-Token`) dès qu'un cookie de refresh est présent ; les autres routes utilisent un Bearer.
- En-têtes : Helmet côté API (CSP `default-src 'none'`), CSP/`X-Frame-Options`/`Referrer-Policy`/`Permissions-Policy` côté Next. Limitation de débit globale (300/min) et stricte sur login (10/min), mot de passe oublié (5/min).
- Isolation multi-établissement : voir `prisma/tenant.ts` et les tests `apps/api/test/access.e2e-spec.ts`. Un test de mutation manuel (désactiver le filtre) doit faire échouer ces tests.
- RGPD : minimisation (pas de date de naissance, seulement `mineur`), `ConsentementParental` historisé, export JSON (`GET /rgpd/utilisateurs/:id/export`), effacement par anonymisation irréversible (`DELETE …`) en conservant le journal d'audit.

## Décisions prises (à valider)

1. **Rôle = enum** `Role` sur `Utilisateur` (pas de table `Role` ni de RBAC dynamique). Suffisant pour 5 rôles fixes ; à revoir si des permissions fines par établissement sont demandées.
2. **Multi-tenant en base unique**, colonne `etablissementId`, cloisonnement central via extension Prisma (pas de schéma par établissement, pas de Row-Level Security PostgreSQL — voir tickets).
3. **E-mail unique globalement** (pas par établissement) pour permettre un login sans sélection d'établissement.
4. **Identifiants UUID v7** (triables par date, adaptés à la création hors ligne).
5. **Prisma 6 / otplib 12 / Tailwind 3 / Next 15** (versions stables et connues). Prisma 8 et otplib 13 non adoptés.
6. **MinIO via `bitnamilegacy/minio`** : MinIO n'a plus d'images officielles sur Docker Hub/quay. Image figée à remplacer avant la production (ticket T-3).
7. **Import CSV** : lignes traitées une à une (les lignes valides sont créées même si d'autres échouent) ; mot de passe initial aléatoire inutilisable + e-mail d'invitation (lien de réinitialisation). Max 5000 lignes / 2 Mo.
8. **E-mail** : Nodemailer vers SMTP (Mailpit en dev). Un échec d'envoi est journalisé sans destinataire et n'interrompt pas la requête.
9. **Effacement RGPD = anonymisation** (pas de suppression physique) pour préserver l'intégrité référentielle et l'audit.
10. **Le parent n'a qu'un tableau de bord vide** ; le lien parent↔élève et le consentement existent côté API (`/liens-parents`, `/consentements`) mais n'ont pas d'écran dédié.
11. **Jeu de seed** : niveaux 6ème/5ème/4ème, matières mathématiques et français, 6 classes (A/B par niveau), 1 enseignant par classe. Un responsable pédagogique et un parent sont ajoutés pour pouvoir tester tous les rôles.
12. **Responsable pédagogique** : lecture de la structure, gestion du référentiel de compétences uniquement.

## Tickets ouverts (aucun TODO dans le code)

- **T-1** Rate limiting distribué : le limiteur est en mémoire (une instance). Passer sur Redis avant tout déploiement multi-instance.
- **T-2** Défense en profondeur : ajouter le Row-Level Security PostgreSQL en plus du filtrage applicatif.
- **T-3** Remplacer l'image MinIO figée par une image maintenue / un service S3 managé UE.
- **T-4** Écrans de gestion du lien parent↔élève et du consentement parental (API prête).
- **T-5** Écrans de gestion des affectations, inscriptions individuelles et groupes (API prête ; seuls niveaux, matières, classes, utilisateurs, compétences, passage d'année, audit ont un écran).
- **T-6** SSO (Google/Microsoft/ENT) prévu par le cahier des charges §3.1, non fait.
- **T-7** Purge automatique des données selon durées de conservation (cahier §7.1), non faite.
- **T-8** Dark mode et tests de lecteur d'écran réels (NVDA/VoiceOver) : seuls les contrôles automatisés axe sont en place.
- **T-9** Politique de mot de passe : vérifier contre une liste de mots de passe compromis.

## Tests

- `apps/api/test/*.e2e-spec.ts` + `src/**/*.spec.ts` : 106 tests (33 de l'étape 1, 73 pour exercices/traces/devoirs/correction/cours) d'intégration sur une vraie base PostgreSQL (`lms_test`) — authentification (2FA, verrouillage, rotation de refresh, CSRF, réinitialisation, 429), rôles, isolation entre établissements, import CSV, RGPD, consentement, passage d'année.
- `apps/ai/tests` : test de `/health`.
- `apps/web/e2e/cours.spec.ts` : 2 tests Playwright (l'enseignant écrit et publie un cours avec formule et exercice incrusté, l'élève le lit, fait l'exercice, termine ; axe WCAG sur l'éditeur et le lecteur ; élève d'une autre classe sans accès).
- `apps/web/e2e/exercices.spec.ts` : 2 tests Playwright (parcours enseignant → élève → note, avec axe WCAG sur l'éditeur et le lecteur ; élève sans accès à la banque).
- `apps/web/e2e/login.spec.ts` : 12 tests Playwright (connexion par rôle, TOTP, accès console, import CSV dans le navigateur, RTL arabe, clavier, axe WCAG A/AA sur login, mot de passe oublié, tableau de bord, console).
- CI : `.github/workflows/ci.yml` (format, lint, tests, build, migrate+seed, e2e).
