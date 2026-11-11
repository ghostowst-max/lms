Cahier des charges — LMS Intelligent

Plateforme d'apprentissage personnalisé assistée par l'IA Version 1.0 — Document de référence pour la conception
et la réalisation

Table des matières

   1. Contexte et objectifs
   2. Parties prenantes et utilisateurs cibles
   3. Périmètre fonctionnel détaillé
   4. Personnalisation de l'apprentissage (cœur du projet)
   5. Architecture et exigences techniques
   6. Intégration de l'IA
   7. Données, sécurité et conformité
   8. Exigences non fonctionnelles
   9. Parcours utilisateurs et cas d'usage
 10. Planification détaillée sur 6 mois
 11. Équipe projet et rôles
 12. Gestion des risques
 13. Indicateurs de réussite (KPI)
 14. Livrables
 15. Budget indicatif et points à valider

1. Contexte et objectifs

1.1 Contexte

Les établissements scolaires cherchent à individualiser l'enseignement, mais les enseignants manquent de temps pour
analyser finement les réponses de chaque élève et adapter leurs exercices. Un LMS (Learning Management System)
classique permet de distribuer des contenus, mais il reste peu adaptatif. Ce projet vise à construire un LMS intelligent qui
exploite l'IA pour personnaliser les parcours, corriger et analyser les réponses, et assister la création de contenus.

1.2 Objectifs généraux

# Objectif                                                                  Résultat attendu
O1 Proposer des cours et exercices interactifs par classe et par niveau
                                                                            Catalogue structuré et navigable
        scolaire
O2 Analyser la progression de chaque élève à partir de ses réponses         Profil de compétences mis à jour en continu
O3 Personnaliser l'apprentissage grâce à la donnée et à l'IA                Parcours adaptatifs par élève
O4 Générer des cours et exercices via des modèles d'IA existants            Gain de temps pour les enseignants, avec
                                                                            validation humaine
O5 Donner aux enseignants une vision claire de leur classe                  Tableaux de bord et alertes
O6 Proposer chaque cours au format PDF et le consulter comme un vrai livre  Lecteur « livre » avec exercices, annotations et
                                                                            suivi intégrés
        interactif                                                          Applications installables avec mode hors ligne et
O7 Permettre d'apprendre sans connexion grâce à des applications desktop    synchronisation automatique
                                                                            Bibliothèque multimédia, lecteur interactif,
        et mobile                                                           exercices d'écoute
O8 Enrichir les cours avec des vidéos et des audios interactifs             Module de conversation orale avec évaluation et
                                                                            retours personnalisés
O9 Faire progresser la communication et la compréhension orale grâce à des
        conversations avec l'IA sur des sujets précis
1.3 Objectifs mesurables

        Réduire de 50 % le temps de préparation d'exercices pour les enseignants pilotes.
        Corriger automatiquement au moins 90 % des réponses (QCM, courtes, ouvertes simples).
        Détecter les élèves en difficulté au moins deux semaines plus tôt qu'avec un suivi classique.
        Atteindre un taux d'utilisation hebdomadaire d'au moins 70 % chez les élèves du groupe pilote.

1.4 Hors périmètre (version 1)

        Visioconférence native (intégration externe possible).
        Avatar animé ou conversation vidéo en temps réel avec l'IA (la V1 se limite à la conversation vocale et écrite).
        Gestion administrative complète de l'établissement (emplois du temps, notes officielles).
        Fonctionnalités nécessitant par nature une connexion dans les applications hors ligne (génération de contenu par IA,
        messagerie en temps réel, tableaux de bord de classe complets) : elles restent réservées au mode connecté.
        Publication sur tous les magasins d'applications et sur toutes les plateformes dès la V1 (voir périmètre des
        plateformes en 3.10).

2. Parties prenantes et utilisateurs cibles

2.1 Profils utilisateurs   Besoins principaux
                           Parcours clair, exercices motivants, retours immédiats, visibilité sur sa progression
 Profil                    Création rapide de contenus, suivi de classe, alertes, contrôle sur l'IA
  Élève                    Gestion des comptes, classes, niveaux, supervision, statistiques globales
  Enseignant               Consultation de la progression de son enfant, notifications
  Administrateur           Pilotage par niveau, cohérence des programmes
  Parent (optionnel)
  Responsable pédagogique

2.2 Niveaux scolaires couverts

À préciser au cadrage. Proposition de structuration : primaire, collège, lycée, avec une hiérarchie Établissement → Niveau
→ Classe → Groupe → Élève. Les contenus sont rattachés à une matière, un niveau et des compétences.

3. Périmètre fonctionnel détaillé

3.1 Gestion des utilisateurs et des accès

        Création de comptes par import (CSV) ou saisie manuelle.
        Authentification par e-mail et mot de passe, avec option SSO (Google, Microsoft, ENT) selon le contexte.
        Double authentification (2FA) obligatoire pour enseignants et administrateurs.
        Gestion fine des rôles et permissions (RBAC).
        Rattachement d'un élève à une ou plusieurs classes, et à un niveau.
        Gestion du consentement parental pour les mineurs.
        Réinitialisation de mot de passe, désactivation et archivage de comptes.

3.2 Gestion des classes, niveaux et matières

        Création et organisation de niveaux, classes et groupes de besoin.
        Association enseignants ↔ classes ↔ matières.
        Passage d'année : archivage et réaffectation des élèves.
        Référentiel de compétences par matière et par niveau (modifiable).

3.3 Création et gestion des cours
        Éditeur de cours riche : texte, images, vidéos, formules mathématiques, code, liens, fichiers.
        Structure en modules, chapitres et leçons.
        Association de chaque leçon à des compétences du référentiel.
        Gestion des versions et des brouillons ; publication planifiée.
        Duplication et partage de cours entre enseignants.
        Import de contenus existants (PDF, Word, PowerPoint, vidéos).

3.4 Cours au format PDF et lecteur « livre interactif »

Chaque cours peut exister sous deux formes complémentaires : un cours web classique et un livre (PDF) consultable dans
un lecteur immersif.

Création et import du livre PDF

        Export automatique de tout cours en PDF paginé (couverture, table des matières, chapitres, numérotation, en-têtes et
        pieds de page), avec la charte graphique de l'établissement.
        Import d'un PDF existant (manuel, polycopié, support de cours) pour le transformer en livre interactif.
        Génération du livre par IA : à partir d'un plan ou de documents sources, l'IA produit un livre structuré en chapitres, à
        relire et valider par l'enseignant avant publication.
        Extraction automatique du texte (OCR si le PDF est scanné) pour permettre la recherche, la lecture à voix haute et
        l'analyse par l'IA.
        Détection de la structure (chapitres, titres, sections) pour construire la navigation et l'association aux compétences.
        Versionnage du livre et possibilité de télécharger le PDF (autorisation réglable par l'enseignant : lecture seule,
        impression, téléchargement).

Lecteur en mode livre

        Affichage en double page avec effet de tourné de page (flipbook), bascule vers un affichage simple page sur mobile et
        tablette.
        Navigation : table des matières cliquable, vignettes des pages, signets, saut direct à une page, reprise automatique là
        où l'élève s'est arrêté.
        Zoom, plein écran, mode nuit, taille de texte et contraste réglables, accessibilité clavier et lecteur d'écran.
        Recherche plein texte dans le livre.
        Fonctionnement hors ligne (lecture d'un livre déjà ouvert sans connexion), avec synchronisation de la progression au
        retour du réseau.

Éléments interactifs intégrés aux pages

        Exercices incrustés directement dans la page (QCM, textes à trous, glisser-déposer, réponses courtes) avec correction
        immédiate et retour de l'IA.
        Médias déclenchés depuis la page : vidéos, audios, schémas animés, simulations, liens vers d'autres leçons.
        Zones cliquables (« hotspots ») sur images et schémas pour afficher des explications.
        Annotations de l'élève : surlignage, notes personnelles, dessin à main levée, marque-pages, avec export de ses notes.
        Annotations de l'enseignant visibles par la classe ou par un élève précis (consigne, rappel, correction).
        Assistant IA contextuel : l'élève sélectionne un passage et demande une reformulation, un exemple, un résumé ou un
        mini-quiz ; l'assistant se limite au contenu du livre.
        Glossaire : les termes clés sont cliquables et affichent leur définition.

Suivi et personnalisation

        Collecte de la progression de lecture (pages vues, temps passé par page, passages relus, annotations).
        Ces données alimentent le profil de compétences : un passage relu plusieurs fois ou une page où l'élève échoue aux
        exercices déclenche une recommandation (rappel, exercice de remédiation).
        Parcours de lecture adaptatif : l'enseignant ou l'IA peut proposer un sous-ensemble de chapitres selon le niveau de
        l'élève.
        Indicateurs pour l'enseignant : pages les plus relues, passages sources d'erreurs, taux de lecture par classe.

Exigences techniques propres au module

        Rendu des pages PDF côté navigateur (bibliothèque de type PDF.js) et surcouche interactive en HTML posée sur
        chaque page.
        Chargement progressif page par page pour les gros documents (plus de 300 pages), temps d'affichage d'une page
        inférieur à 1 seconde.
        Protection des contenus : filigrane au nom de l'élève, restriction du téléchargement et de l'impression selon les droits.
        Compatibilité PDF/UA pour l'accessibilité des documents exportés.

3.5 Exercices interactifs

Types d'exercices pris en charge :

        QCM (réponse unique et multiple)
        Vrai / Faux
        Texte à trous
        Association et appariement
        Glisser-déposer et classement
        Questions à réponse courte
        Questions ouvertes (correction assistée par IA)
        Exercices mathématiques avec saisie de formules
        Exercices de code (selon matières, option)

Fonctionnalités communes :

        Niveaux de difficulté (facile, moyen, difficile) et étiquettes de compétences.
        Indices progressifs et explications détaillées après la réponse.
        Nombre de tentatives paramétrable et chronométrage optionnel.
        Banque d'exercices réutilisables avec recherche par tags.
        Génération aléatoire de variantes (valeurs numériques, énoncés).

3.6 Évaluations et devoirs

        Création de devoirs et de quiz notés, avec dates d'ouverture et de clôture.
        Correction automatique et correction manuelle assistée.
        Barèmes personnalisables et commentaires de l'enseignant.
        Export des notes.

3.7 Analyse et suivi de la progression

Élève :

        Progression par matière et par compétence.
        Points forts, points à travailler, historique des résultats.
        Objectifs personnels et prochaines étapes recommandées.

Enseignant :

        Vue d'ensemble de la classe : moyennes, taux de réussite par compétence.
        Carte de chaleur des compétences (élèves × compétences).
        Alertes automatiques : élève en baisse, décrochage, inactivité.
        Analyse des questions : taux d'échec, erreurs fréquentes, distracteurs les plus choisis.

Administrateur :

        Statistiques par établissement, niveau, matière.
        Taux d'usage, coûts IA, activité par période.

Rapports : génération de rapports individuels et collectifs, exportables en PDF et CSV.

3.8 Engagement et communication

        Notifications (in-app et e-mail) : nouveaux devoirs, résultats, rappels.
        Messagerie élèves ↔ enseignants et forum de questions-réponses par cours.
        Gamification optionnelle : points, badges, séries de jours, objectifs.
        Assistant pédagogique conversationnel pour l'élève (aide guidée, sans donner directement la réponse).
3.9 Administration et supervision

        Console d'administration : comptes, classes, paramètres globaux.
        Supervision de l'IA : quotas, coûts, journaux des requêtes, filtres de contenu.
        Gestion des modèles d'IA utilisés et des paramètres associés.
        Journal d'audit des actions sensibles.

3.10 Applications desktop et mobile (mode hors ligne)

En complément de l'application web, la plateforme propose des applications installables (ordinateur et mobile)
permettant d'étudier sans connexion Internet, puis de tout resynchroniser dès que le réseau revient.

Plateformes visées

Plateforme       Cible                                    Approche technique proposée
Mobile Android   Smartphones et tablettes                 Application cross-platform partageant le code de l'application web
                                                          (Capacitor, React Native ou Flutter)
Mobile iOS       iPhone et iPad                           Même base de code que Android
Desktop          Ordinateurs de salle informatique,       Application encapsulée (Tauri ou Electron)
Windows          élèves et enseignants
Desktop macOS    Selon besoins de l'établissement         Même base de code que Windows
et Linux
Web installable  Solution de repli, sans passage par les  Service workers, stockage local du navigateur
(PWA)            magasins

Priorité proposée pour la V1 : PWA, Android et Windows ; iOS, macOS et Linux ensuite selon les besoins du pilote.

Fonctionnalités disponibles hors ligne

        Consultation des cours et des livres interactifs téléchargés (texte, images, vidéos et audios inclus dans le
        téléchargement).
        Réalisation des exercices interactifs : QCM, vrai/faux, textes à trous, associations, glisser-déposer, réponses courtes.
        Correction immédiate des questions fermées directement sur l'appareil, avec les explications et indices prévus.
        Parcours personnalisé du jour : l'appareil embarque un moteur d'adaptation léger qui choisit le prochain exercice
        parmi ceux téléchargés, selon le profil de compétences de l'élève.
        Évaluations en mode examen hors ligne (devoirs téléchargés à l'avance, réponses stockées et transmises à la
        reconnexion), avec horodatage et contrôle d'intégrité.
        Annotations, surlignages, notes, signets et reprise de lecture.
        Lecture des vidéos et audios téléchargés, exercices d'écoute, entraînement oral par répétition de phrases avec
        enregistrement local évalué à la reconnexion.
        Consultation de la progression personnelle (dernier état synchronisé).
        Pour l'enseignant : consultation de la liste de classe et des derniers résultats synchronisés, saisie de commentaires et
        d'observations.

Réponses aux exercices hors ligne et synchronisation automatique (exigence clé)

L'élève doit pouvoir répondre à tous les exercices téléchargés comme s'il était connecté, sans jamais perdre une réponse,
et voir ses résultats se synchroniser automatiquement dès le retour de la connexion, sans aucune action de sa part.

Pendant le travail hors ligne

        Chaque réponse est enregistrée sur l'appareil à l'instant où l'élève la valide (et pas seulement à la fin de
        l'exercice), avec : identifiant de l'exercice, réponse, date et heure, temps passé, nombre de tentatives, indices utilisés,
        identifiant de l'appareil.
        Sauvegarde automatique de l'état en cours : si l'application se ferme, que la batterie s'épuise ou que l'appareil
        redémarre, l'élève reprend exactement où il s'était arrêté.
        Les questions fermées (QCM, vrai/faux, textes à trous, associations, glisser-déposer, réponses courtes à solution
        définie) sont corrigées immédiatement sur l'appareil, avec explications et indices.
        Les questions ouvertes sont enregistrées et passent au statut « en attente de correction » ; l'élève peut continuer son
        parcours sans attendre.
        Le moteur d'adaptation embarqué ajuste la difficulté et choisit l'exercice suivant selon les réponses saisies hors ligne.
        Pour les évaluations notées, les règles de l'enseignant s'appliquent localement : durée, nombre de tentatives,
        verrouillage des corrections jusqu'à la remise, horodatage contrôlé.
        Un bandeau visible indique en permanence l'état : « hors ligne — vos réponses sont enregistrées », « synchronisation
        en cours », « tout est synchronisé ».

Dès le retour de la connexion

        Détection automatique du retour du réseau (et reprise périodique si la connexion est instable) : la synchronisation
        démarre sans intervention, en arrière-plan, y compris si l'application est fermée lorsque le système le permet.
        Envoi par lots des réponses en attente, dans l'ordre chronologique, avec reprise automatique en cas de coupure en
        cours d'envoi.
        Chaque réponse porte un identifiant unique : un renvoi accidentel ne crée jamais de doublon (envoi « idempotent »).
        Le serveur confirme la réception de chaque lot ; une réponse n'est supprimée de la file locale qu'après confirmation.
        Le serveur recalcule et fiabilise les résultats officiels (correction définitive, contrôle de cohérence, détection des
        anomalies) et met à jour le profil de compétences.
        L'appareil reçoit en retour : les corrections IA des réponses ouvertes, les scores définitifs, les nouveaux conseils et les
        recommandations mises à jour ; l'élève est notifié (« 3 réponses corrigées »).
        Les enseignants voient les résultats apparaître dans leur tableau de bord dès la fin de la synchronisation, avec la
        mention « réalisé hors ligne le … ».

Cas particuliers à traiter

        Un exercice modifié ou retiré par l'enseignant pendant que l'élève était hors ligne : la réponse est conservée,
        rattachée à la version de l'exercice réellement vue par l'élève, et signalée à l'enseignant.
        Un devoir dont la date limite est passée pendant la période hors ligne : la remise est acceptée si l'horodatage local
        prouve qu'elle a eu lieu avant l'échéance (règle paramétrable par l'enseignant).
        Une horloge d'appareil modifiée : détection par comparaison avec l'heure du serveur à la reconnexion et signalement
        à l'enseignant.
        Une synchronisation en échec répété : alerte claire à l'élève, journal des erreurs, possibilité d'exporter ses réponses
        ou de relancer manuellement l'envoi.
        Un même exercice réalisé sur deux appareils : les deux tentatives sont conservées comme tentatives distinctes et la
        règle de l'enseignant (meilleure, dernière ou moyenne) décide du score retenu.
        Un compte désactivé ou un appareil retiré : les réponses non synchronisées sont mises en quarantaine et signalées à
        l'administrateur.
        Mémoire de l'appareil saturée : avertissement avant que l'espace manque ; les réponses non synchronisées ne sont
        jamais supprimées automatiquement.

Critères d'acceptation

        Aucune réponse perdue lors de tests de coupures brutales (fermeture forcée, batterie, passage en mode avion en
        plein envoi), objectif zéro perte.
        Synchronisation lancée en moins de 10 secondes après le retour du réseau.
        Synchronisation d'une journée de travail (environ 200 réponses) terminée en moins de 1 minute en connexion
        normale.
        Zéro doublon constaté après des synchronisations interrompues et relancées.
        Résultats visibles chez l'enseignant dans la minute suivant la fin de la synchronisation.
        Fonctionnement vérifié sur appareils d'entrée de gamme et après plusieurs jours hors ligne (au moins 30 jours de
        réponses stockées).

Fonctionnalités nécessitant la connexion (affichage grisé hors ligne, avec message explicatif)

        Génération de contenus et assistant pédagogique par IA (sauf éventuel petit modèle embarqué en option V2).
        Conversations orales en temps réel avec l'IA, génération audio par IA, transcription automatique des nouveaux
        médias.
        Correction sémantique des réponses ouvertes par l'IA : les réponses sont mises en file d'attente et corrigées à la
        reconnexion ; l'élève voit « correction en attente ».
        Messagerie, forum, notifications en temps réel.
        Tableaux de bord de classe et rapports complets.
        Création et publication de nouveaux cours.
Téléchargement et gestion du contenu hors ligne

        Choix par l'élève ou l'enseignant des cours, chapitres ou livres à télécharger, avec indication de la taille.
        Téléchargement automatique recommandé : l'application prépare à l'avance le parcours des prochains jours en Wi-Fi.
        Gestion de l'espace de stockage : suppression, mise à jour, nettoyage automatique des contenus anciens.
        Mises à jour incrémentales : seuls les contenus modifiés sont retéléchargés.

Synchronisation

        Base de données locale sur l'appareil (SQLite) alimentée par un journal de modifications, envoyé au serveur dès que la
        connexion est disponible, avec reprise automatique en cas de coupure.
        Synchronisation en arrière-plan, avec indicateur d'état visible (« à jour », « en attente de synchronisation », « hors
        ligne »).
        Résolution de conflits : les réponses et traces d'apprentissage sont ajoutées sans écrasement ; pour les annotations
        modifiées sur plusieurs appareils, la modification la plus récente est conservée avec historique.
        Mise à jour du profil de compétences côté serveur après synchronisation, puis renvoi vers l'appareil des nouvelles
        recommandations.
        Synchronisation entre plusieurs appareils d'un même utilisateur (ordinateur à la maison, tablette en classe).

Sécurité et confidentialité en mode hors ligne

        Chiffrement de la base locale et des contenus téléchargés, clés protégées par le système (trousseau Android/iOS,
        coffre Windows/macOS).
        Authentification hors ligne limitée dans le temps : après une première connexion, un jeton local permet l'accès
        pendant une durée définie par l'établissement (par exemple 7 à 30 jours), puis une reconnexion est exigée.
        Verrouillage de l'application par code ou biométrie (option).
        Effacement à distance des données locales (compte désactivé, appareil perdu) à la prochaine connexion.
        Protection des contenus sous droits d'auteur : chiffrement, filigrane au nom de l'élève, restrictions d'export.
        Collecte minimale : les traces d'apprentissage stockées localement ne sont conservées que le temps nécessaire à leur
        envoi.

Exigences propres aux applications

        Démarrage de l'application en moins de 3 secondes, utilisation fluide sur appareils d'entrée de gamme (2 Go de RAM).
        Consommation raisonnable de batterie et de données mobiles (synchronisation en Wi-Fi par défaut, réglable).
        Interface identique dans l'esprit à la version web, avec adaptations tactiles (gestes, grands boutons) et clavier/souris
        pour desktop.
        Distribution : magasins officiels (Google Play, App Store, Microsoft Store) et, pour les établissements, déploiement en
        masse via solutions de gestion de parc (MDM) ou installateur dédié.
        Accessibilité : prise en charge des lecteurs d'écran du système, agrandissement du texte, contrastes.
        Mises à jour automatiques de l'application avec compatibilité ascendante du format de synchronisation.

3.11 Vidéos et audios

Ajout de médias par l'enseignant

        Téléversement de fichiers vidéo (MP4, WebM, MOV) et audio (MP3, M4A, WAV, OGG), avec indication de progression et
        reprise en cas de coupure.
        Enregistrement directement dans la plateforme (webcam, micro, partage d'écran) pour créer rapidement une
        explication ou une dictée.
        Ajout par lien externe (YouTube, Vimeo, autres plateformes) avec intégration respectant leurs conditions d'utilisation.
        Génération audio par IA (synthèse vocale) à partir d'un texte : choix de la langue, de l'accent, de la voix, de la vitesse
        ; utile pour créer des dialogues, des dictées et des textes lus.
        Bibliothèque multimédia organisée par matière, niveau, compétence et tags, avec recherche et réutilisation dans
        plusieurs cours.
        Quotas de stockage par enseignant et par établissement, contrôle de la taille et des formats.

Traitement automatique

        Conversion automatique en plusieurs qualités (diffusion adaptative selon le débit, de type HLS) pour une lecture fluide
        sur mobile et connexions lentes.
        Transcription automatique (texte aligné sur le son), relue et corrigeable par l'enseignant.
        Sous-titres générés automatiquement, avec traduction dans d'autres langues.
        Découpage automatique en chapitres et résumé du média généré par l'IA (à valider).
        Détection de contenus inappropriés dans les médias téléversés (modération).

Lecteur interactif

        Contrôles : vitesse de lecture, retour de 10 secondes, boucle sur un passage (répétition A-B), plein écran, qualité
        réglable.
        Sous-titres activables, transcription cliquable (un clic sur une phrase ramène à l'instant correspondant), recherche
        dans la transcription.
        Notes et signets horodatés par l'élève.
        Questions incrustées à des moments précis (pause automatique, QCM, texte à trous, réponse courte) avec correction
        immédiate.
        Exercices de compréhension orale : écoute puis QCM, dictée avec correction automatique, texte à trous sur un audio,
        remise en ordre d'un dialogue, repérage d'informations.
        Mode « écoute seule » pour les audios (écran verrouillé sur mobile).
        Intégration dans les cours et dans le livre interactif : un média peut être placé dans une page et déclenché par un clic.

Suivi et personnalisation

        Collecte des temps de visionnage et d'écoute, passages revus, abandons, réponses aux questions incrustées.
        Alimentation du profil de compétences, notamment en compréhension orale, et recommandations (réécouter un
        passage, exercice d'écoute plus simple, version avec sous-titres).
        Indicateurs pour l'enseignant : taux de visionnage, passages les plus revus, questions les plus échouées.

Hors ligne, accessibilité et droits

        Téléchargement des vidéos et audios pour une lecture hors ligne, avec choix de la qualité et de l'espace occupé ;
        exercices d'écoute réalisables hors ligne et synchronisés ensuite.
        Sous-titres et transcription obligatoires pour les médias du parcours (option de blocage de publication sans
        transcription), audiodescription possible.
        Protection : liens signés à durée limitée, filigrane au nom de l'élève, téléchargement et partage selon les droits définis
        ; case de confirmation des droits d'auteur à l'import.

3.12 Conversation orale avec l'IA (communication et compréhension orale)

Objectif : permettre à l'élève de s'entraîner à parler et à comprendre à l'oral, à son rythme, avec un interlocuteur IA patient
et disponible, sur des sujets précis définis par l'enseignant ou proposés selon son niveau.

Scénarios de conversation

        Jeux de rôle (commander au restaurant, entretien d'embauche, interview, appel téléphonique, résolution d'un
        problème).
        Discussion guidée sur un sujet du programme (un texte lu, une leçon d'histoire, un sujet scientifique), avec questions
        de compréhension et de réflexion.
        Présentation orale : l'élève expose un sujet, l'IA pose des questions de relance comme un jury.
        Débat simple : l'IA défend une position et l'élève argumente.
        Dialogue de révision : l'IA interroge l'élève oralement sur un chapitre.
        Entraînement à la compréhension orale : l'IA raconte ou lit un texte, puis pose des questions sur ce qui a été entendu.

Création d'un scénario par l'enseignant

        Sujet, matière, niveau, langue, durée, objectifs pédagogiques, vocabulaire et structures à utiliser, compétences
        visées.
        Personnage et ton de l'IA (professeur, camarade, client, journaliste…), consignes de comportement et limites (« rester
        sur le sujet », « ne pas donner la réponse »).
        Critères d'évaluation (grille) : prononciation, fluidité, vocabulaire, grammaire, pertinence, cohérence, compréhension.
        Aide de l'IA pour générer un scénario complet à partir d'un simple thème, à relire et valider avant publication ;
        bibliothèque de scénarios réutilisables.
        Affectation à une classe, un groupe ou un élève, avec nombre d'essais et dates.

Pendant la conversation
        Modes : voix, texte, ou voix avec transcription affichée en direct ; bouton pour réécouter une phrase de l'IA, la ralentir
        ou l'afficher en texte.
        L'IA adapte son niveau de langue, sa vitesse et son vocabulaire à l'élève ; elle reformule, relance, encourage, et peut
        passer au niveau supérieur ou inférieur au fil de l'échange.
        Corrections douces : par défaut l'IA ne coupe pas l'élève, elle reformule correctement ce qu'il a dit et réserve les
        corrections détaillées pour la fin ; l'enseignant peut régler ce comportement (corrections immédiates ou différées).
        Aides à la demande : indice, vocabulaire utile, phrase modèle, traduction d'un mot.
        Respect du sujet : l'IA ramène poliment l'élève au thème si la conversation s'en écarte.

Évaluation et retours

        Analyse de la prononciation (sons difficiles, mots mal prononcés), du débit et des hésitations, du vocabulaire employé,
        de la grammaire et de la cohérence du discours.
        Rapport de fin de conversation : transcription annotée, points forts, erreurs récurrentes, mots et expressions à
        retravailler, score par critère, objectifs pour la prochaine séance.
        Possibilité de réécouter son propre enregistrement à côté d'une version modèle (si l'enregistrement est autorisé).
        Exercices de remédiation générés automatiquement à partir des erreurs de l'élève (répétition de phrases,
        prononciation de mots difficiles, mini-quiz de vocabulaire).
        Suivi de progression dans le temps (courbes par critère, niveau estimé, référentiel de compétences orales adapté à la
        matière ; cadre CECRL pour les langues).
        Les résultats alimentent le profil de compétences et les recommandations.

Pour l'enseignant

        Tableau de bord : nombre de conversations et minutes par élève, scores par critère, erreurs fréquentes de la classe,
        élèves qui n'osent pas parler ou n'ont pas pratiqué.
        Consultation des transcriptions et rapports selon la politique de l'établissement (accès aux enregistrements audio
        restreint et tracé).
        Correction ou ajustement de l'évaluation de l'IA, commentaires personnalisés.
        Alertes sur les conversations signalées (contenu inapproprié, détresse apparente de l'élève).

Protection des élèves, des données et des usages

        Filtrage des contenus inappropriés en entrée et en sortie, restriction stricte au cadre pédagogique, l'IA ne demande
        jamais d'informations personnelles.
        Consentement explicite (parental pour les mineurs) pour l'enregistrement de la voix ; option « transcription seule »
        sans conservation de l'audio.
        Durée de conservation courte et paramétrable pour les enregistrements, suppression à la demande, aucune utilisation
        des voix pour entraîner des modèles.
        Information claire que l'interlocuteur est une IA, présence d'un bouton de signalement, mécanisme d'orientation vers
        un adulte référent si l'élève exprime une détresse.
        Limites d'usage : durée maximale par conversation, quotas de minutes par élève et par établissement pour maîtriser
        les coûts.
        Surveillance des biais : bonne prise en charge des accents, dialectes, voix d'enfants et élèves en difficulté d'élocution,
        sans pénalisation injuste.

Langues et accessibilité

        Français en priorité, puis anglais et autres langues selon les besoins (arabe, espagnol…), avec possibilité de
        conversation dans la langue étudiée.
        Alternative texte pour les élèves qui ne peuvent pas utiliser la voix, sous-titres en direct, réglage de la vitesse de
        parole.

Exigences techniques propres au module

        Chaîne de traitement : reconnaissance vocale (ASR), modèle de langage, synthèse vocale (TTS), ou modèle voix-à-voix
        ; compatibilité avec plusieurs fournisseurs via la couche d'abstraction IA.
        Latence ressentie inférieure à 1,5 seconde entre la fin de la phrase de l'élève et le début de la réponse de l'IA ; gestion
        des interruptions et des silences.
        Réduction de bruit et détection de l'activité vocale pour les salles de classe bruyantes ; prise en charge des casques et
        micros d'appareils d'entrée de gamme.
        Mode dégradé : si la connexion est mauvaise, bascule automatique vers le mode texte ou une version moins
        exigeante.
        Conversation en temps réel disponible uniquement en ligne ; entraînement hors ligne possible par répétition de
        phrases et dialogues préenregistrés (écoute puis enregistrement de sa voix), l'évaluation par l'IA étant effectuée à la
        reconnexion.

Critères d'acceptation

        Taux de reconnaissance vocale suffisant sur un échantillon représentatif d'élèves (accents, voix d'enfants) selon un
        seuil fixé au cadrage.
        Latence inférieure à 1,5 seconde dans au moins 90 % des tours de parole en connexion normale.
        Accord entre l'évaluation de l'IA et celle d'un enseignant sur au moins 80 % des échantillons annotés.
        Aucun contenu inapproprié non filtré lors des tests de sécurité (tests d'attaques et de détournements inclus).
        Au moins 80 % des élèves du pilote déclarent que la conversation les aide à progresser et à oser parler.

4. Personnalisation de l'apprentissage (cœur du projet)

4.1 Principe

Chaque élève reçoit un parcours adapté à son niveau réel, à son rythme et à ses lacunes, construit à partir de la
donnée collectée sur la plateforme et de l'analyse par l'IA. L'enseignant garde la main : il peut valider, modifier ou
désactiver toute recommandation.

4.2 Sources de données

Catégorie               Exemples
Résultats               Réponses justes/fausses, scores, nombre de tentatives, indices utilisés
Temps                   Durée par question, par exercice, régularité de travail
Erreurs                 Type d'erreur (calcul, compréhension, méthode), erreurs récurrentes
Comportement            Assiduité, abandons, horaires de connexion, contenus consultés
Déclaratif              Préférences (format vidéo, texte, exercices), objectifs, rythme souhaité
Données déjà partagées  Résultats antérieurs importés (année précédente, évaluations diagnostiques), avec consentement

4.3 Profil de compétences de l'élève

        Un score de maîtrise (0 à 100 %) par compétence, mis à jour après chaque réponse.
        Modèle de suivi des connaissances (de type Bayesian Knowledge Tracing ou équivalent) estimant la probabilité de
        maîtrise.
        Prise en compte de l'oubli : décroissance de la maîtrise dans le temps et révisions espacées.
        Indicateurs de confiance : le système distingue une maîtrise stable d'une réussite ponctuelle.

4.4 Évaluation diagnostique initiale

        Test d'entrée adaptatif à l'inscription ou en début d'année.
        Positionnement initial par compétence, utilisé pour construire le premier parcours.

4.5 Moteur d'adaptation

   1. Sélection du prochain exercice : choix de l'exercice le plus utile selon le profil (zone proximale de développement :
        ni trop facile, ni trop difficile).

   2. Ajustement de la difficulté en temps réel selon les réponses.
   3. Remédiation ciblée : si une lacune est détectée, proposition de rappels de cours et d'exercices de prérequis.
   4. Approfondissement : si la maîtrise est atteinte, exercices plus avancés ou passage à la compétence suivante.
   5. Révision espacée : réintroduction planifiée des compétences déjà vues.
   6. Variation des formats selon les préférences et l'efficacité observée.

4.6 Retours personnalisés par l'IA
        Feedback explicatif après chaque réponse : pourquoi c'est juste ou faux.
        Analyse des erreurs : identification du raisonnement erroné probable.
        Messages de motivation adaptés au profil (sans comparaison négative avec les autres élèves).

4.7 Contrôle de l'enseignant

        Visualisation de la logique de recommandation (« recommandé car… »).
        Possibilité d'imposer, de bloquer ou de remplacer un exercice pour un élève ou un groupe.
        Création de groupes de besoin automatiques proposés par l'IA et validés par l'enseignant.

4.8 Boucle d'amélioration continue

        Les réponses nourrissent le profil individuel en continu.
        Agrégation anonymisée pour mesurer la qualité des exercices (difficulté réelle, pouvoir discriminant) et améliorer les
        recommandations.
        Évaluation régulière de l'impact pédagogique : comparaison des progrès avec et sans personnalisation (groupes
        pilotes).

5. Architecture et exigences techniques

5.1 Vue d'ensemble

[Navigateur élève / enseignant / admin]                                                          d'adaptation]
                         │

              [Frontend web]
                         │ API REST / GraphQL

              [Backend applicatif]
     ┌──────────┼──────────────┬─────────────┐
[Base SQL] [Base documents] [Stockage fichiers] [Service IA]

                                                                                              │
                                               [API modèles de langage] + [Moteur

5.2 Composants

Composant        Rôle                                                                            Pistes technologiques
                 Interface web responsive                                                        React / Next.js ou Vue, TypeScript
Frontend         Logique métier, API                                                             Node.js (NestJS) ou Python (FastAPI / Django)
                 Utilisateurs, classes, résultats                                                PostgreSQL
Backend
                 Contenus, journaux d'interaction, sessions                                      MongoDB ou JSONB, Redis
Base
relationnelle    Médias, imports, PDF des livres                                                 Stockage objet (S3 compatible)

Base             Génération PDF, OCR, rendu flipbook, surcouche                                  Génération : WeasyPrint / Puppeteer ; OCR : Tesseract ;
documents /      interactive                                                                     lecteur : PDF.js + couche HTML/JS
cache            Accès hors ligne, stockage local chiffré, moteur                                Capacitor / React Native / Flutter (mobile), Tauri /
                 d'adaptation embarqué                                                           Electron (desktop), SQLite chiffré
Stockage
fichiers         Réception du journal des modifications, résolution de                           API de synchronisation dédiée, files de messages, jetons
                 conflits, distribution des contenus à télécharger                               de reprise
Moteur de livre  Téléversement, conversion vidéo/audio, sous-titres,                             FFmpeg, stockage objet + CDN, diffusion HLS, liens
PDF              transcription, diffusion adaptative                                             signés, reconnaissance vocale (ASR)
                 Dialogue vocal temps réel, évaluation de la                                     WebRTC/WebSocket, ASR + LLM + synthèse vocale
Applications     prononciation et de la fluidité                                                 (TTS) ou modèle voix-à-voix, analyse de prononciation
desktop et
mobile

Service de
synchronisation

Service
multimédia

Service de
conversation
orale
Service IA      Génération, correction, recommandations          Microservice Python, appels API LLM
Moteur          Suivi des connaissances, recommandation          Python (scikit-learn, PyTorch selon besoin)
d'adaptation
File de tâches  Traitements asynchrones (corrections, rapports)  Celery / RabbitMQ / BullMQ
Observabilité   Logs, métriques, alertes                         Prometheus, Grafana, outil de logs centralisé

5.3 Standards d'interopérabilité

        Compatibilité LTI 1.3 pour s'intégrer à d'autres LMS ou ENT.
        Export/import SCORM / xAPI pour les contenus et traces d'apprentissage.
        API publique documentée (OpenAPI).
        Import des listes d'élèves au format CSV.

5.4 Environnements

Développement, test/recette, préproduction, production. Déploiement automatisé (CI/CD), conteneurisation (Docker),
orchestration (Kubernetes ou service managé).

6. Intégration de l'IA

6.1 Génération de contenus pédagogiques

        Génération de cours, résumés, fiches de révision, exercices et corrigés à partir d'un sujet, d'un niveau, d'une
        compétence et d'un ton.
        Génération à partir de documents sources fournis par l'enseignant (approche RAG : le modèle s'appuie sur les
        documents fournis pour limiter les erreurs).
        Génération de variantes d'exercices et de niveaux de difficulté multiples.
        Workflow de validation obligatoire : tout contenu généré est marqué « brouillon IA » et doit être relu et validé par
        un enseignant avant publication.
        Modèles de prompts pédagogiques prédéfinis et personnalisables, par matière et par niveau.

6.2 Choix des modèles d'IA

        Architecture agnostique du fournisseur : une couche d'abstraction permet de changer de modèle (modèles
        propriétaires via API ou modèles open source auto-hébergés).
        Possibilité de configurer un modèle par usage (génération, correction, assistant élève) selon coût et qualité.
        Évaluation comparative des modèles sur un jeu de tests pédagogiques avant le choix définitif.

6.3 Correction et analyse des réponses

        Correction automatique déterministe pour les questions fermées.
        Correction sémantique par IA pour les réponses courtes et ouvertes, avec grille de critères fournie par l'enseignant.
        Score de confiance : en cas de faible confiance, la réponse est soumise à l'enseignant.
        Explications des erreurs et classification automatique (erreur de calcul, de compréhension, hors-sujet…).

6.4 Assistant pédagogique pour l'élève

        Aide guidée par questions (méthode socratique) plutôt que réponse directe.
        Limitation au contexte du cours ; refus des demandes hors cadre scolaire.
        Historique des échanges consultable par l'enseignant selon la politique de l'établissement.

6.5 Garde-fous et qualité

        Filtrage des contenus inappropriés en entrée et en sortie.
        Vérification de cohérence des contenus générés (contrôle automatique + relecture humaine).
        Mesure du taux d'erreurs/hallucinations sur un échantillon régulier.
        Contrôle des coûts : quotas par établissement, par enseignant, par jour.
        Journalisation des requêtes IA (sans données personnelles inutiles).

6.6 IA vocale et conversation

        Choix des modèles de reconnaissance vocale, de synthèse vocale et de dialogue évalués sur un jeu de tests d'élèves
        réels (accents, voix d'enfants, bruit de classe) avant la décision finale.
        Consignes (prompts) de conversation pédagogiques encadrées : rôle, niveau, limites du sujet, interdiction de donner
        directement les réponses, refus des sujets hors cadre scolaire.
        Évaluation de la prononciation et de la fluidité par des mesures objectives (alignement avec le texte attendu, débit,
        pauses) complétées par l'analyse du modèle de langage, avec score de confiance ; en cas de doute, l'évaluation n'est
        pas imposée à l'élève et peut être relue par l'enseignant.
        Mesure régulière de la qualité : erreurs de transcription, justesse des corrections, équité entre profils d'élèves.
        Contrôle des coûts : quotas de minutes, coupure automatique après inactivité, choix du modèle selon la tâche (modèle
        léger pour l'entraînement simple).

7. Données, sécurité et conformité

7.1 Protection des données (RGPD)

        Hébergement des données dans l'Union européenne.
        Minimisation : seules les données nécessaires sont collectées.
        Consentement parental explicite pour les mineurs, avec traçabilité.
        Droits des personnes : accès, rectification, export, suppression (droit à l'oubli).
        Durées de conservation définies et purge automatique.
        Analyse d'impact (AIPD) à réaliser en raison de l'usage de données d'élèves et d'algorithmes de profilage.
        Registre des traitements et désignation d'un DPO ou référent.

7.2 Utilisation des données par l'IA

        Pas d'envoi de données directement identifiantes (nom, e-mail) aux fournisseurs d'IA : pseudonymisation avant appel.
        Contrats de traitement des données avec les fournisseurs, avec clause d'exclusion de l'entraînement sur les données
        de la plateforme.
        Transparence : information claire des élèves, parents et enseignants sur l'usage de l'IA.
        Décision humaine : aucune décision à enjeu (notes officielles, orientation) n'est prise uniquement par l'IA.
        Voix des élèves : la voix est une donnée personnelle sensible à protéger ; consentement explicite, conservation
        courte, chiffrement, pas de réutilisation pour entraîner des modèles, option « transcription seule », et accord des
        fournisseurs de reconnaissance vocale sur ces règles.

7.3 Sécurité

        Chiffrement en transit (TLS 1.2+) et au repos.
        Hachage sécurisé des mots de passe, 2FA pour les rôles sensibles.
        Contrôle d'accès par rôle et principe du moindre privilège.
        Protection contre les vulnérabilités courantes (OWASP Top 10) : injections, XSS, CSRF.
        Sauvegardes chiffrées quotidiennes, test de restauration régulier.
        Journalisation et détection d'activités suspectes.
        Tests d'intrusion avant la mise en production, y compris sur les applications (stockage local, interception du trafic,
        contournement de l'authentification hors ligne).

7.4 Équité et biais

        Surveillance des écarts de recommandations ou de scores entre groupes d'élèves.
        Revue régulière des algorithmes d'adaptation pour éviter d'enfermer un élève dans un niveau bas.
        Possibilité pour l'élève de demander un exercice plus difficile.

8. Exigences non fonctionnelles
Domaine         Exigence
Performance
Disponibilité   Chargement d'un exercice en moins de 2 secondes ; réponse IA en moins de 8 secondes pour le feedback
Scalabilité     99,5 % minimum, hors maintenance planifiée
Accessibilité   Plusieurs milliers d'utilisateurs simultanés, montée en charge automatique
Compatibilité   Conformité WCAG 2.1 niveau AA : navigation clavier, contrastes, lecteurs d'écran
Langues         Dernières versions de Chrome, Firefox, Safari, Edge ; mobile et tablette
Maintenabilité  Français en priorité, architecture prête pour l'internationalisation (arabe, anglais…)
Résilience      Code testé (couverture visée supérieure à 70 %), documentation à jour
Ergonomie       Reprise après incident en moins de 4 heures, perte de données maximale de 24 heures
Médias          Interface adaptée à l'âge des élèves, tests utilisateurs réguliers
                Démarrage d'une vidéo en moins de 3 secondes, lecture fluide dès 1 Mbit/s grâce à la diffusion adaptative,
Conversation    traitement d'une vidéo de 10 minutes en moins de 10 minutes
orale           Latence ressentie inférieure à 1,5 seconde, disponibilité alignée sur le reste de la plateforme, bascule en mode
Hors ligne      texte si la connexion est insuffisante
                Au moins 90 % des activités d'une séance d'étude disponibles sans connexion ; enregistrement local de chaque
                réponse dès sa validation ; synchronisation automatique lancée en moins de 10 secondes après le retour du
                réseau et terminée en moins de 1 minute pour une journée de travail ; aucune perte ni doublon de réponse

9. Parcours utilisateurs et cas d'usage

9.1 Élève — séance de travail

   1. Il se connecte et voit son parcours du jour (3 à 5 activités).
   2. Il lit une courte leçon, puis réalise des exercices interactifs.
   3. Chaque réponse reçoit un retour immédiat ; en cas d'erreur, un indice ou un rappel de cours est proposé.
   4. La difficulté s'ajuste selon ses résultats.
   5. En fin de séance, il consulte son bilan : compétences acquises, à retravailler, prochain objectif.

9.2 Élève — lecture d'un livre interactif

   1. Il ouvre le livre du cours : il retrouve la page où il s'était arrêté, présentée en double page avec tourné de page.
   2. Il surligne un passage, ajoute une note, puis demande à l'assistant de reformuler une définition.
   3. Il réalise un exercice incrusté dans la page ; la correction et l'explication apparaissent immédiatement.
   4. Sa lecture et ses réponses mettent à jour son profil ; le livre lui suggère de revoir un chapitre précédent.

9.3 Élève — étude sans connexion

   1. Le soir, en Wi-Fi, l'application télécharge automatiquement le parcours des prochains jours.
   2. Dans les transports, sans réseau, il lit un chapitre, réalise des exercices et obtient la correction immédiate.
   3. Ses réponses sont stockées sur l'appareil ; une réponse ouverte est marquée « correction en attente ».
   4. À la reconnexion, tout est synchronisé ; l'IA corrige la réponse ouverte, son profil est mis à jour et de nouvelles

        recommandations arrivent sur l'appareil.

9.4 Élève — conversation orale avec l'IA

   1. L'enseignant a affecté à la classe le scénario « Présenter ma ville à un visiteur ». L'élève l'ouvre et voit l'objectif et le
        vocabulaire utile.

   2. Il écoute d'abord un court dialogue audio puis répond à des questions de compréhension.
   3. Il lance la conversation vocale : l'IA joue le visiteur, relance, reformule et adapte sa vitesse ; l'élève peut réécouter

        une phrase ou demander un indice.
   4. À la fin, il reçoit son rapport : transcription annotée, mots mal prononcés, vocabulaire à retravailler, score par critère.
   5. Il fait les exercices de remédiation proposés ; son profil oral est mis à jour et l'enseignant voit les résultats de la

        classe.
9.5 Enseignant — préparation et suivi

   1. Il choisit une compétence et un niveau, puis demande à l'IA de générer un cours et 10 exercices.
   2. Il relit, modifie et valide les contenus, puis les publie pour sa classe.
   3. Il consulte le tableau de bord : taux de réussite, erreurs fréquentes, élèves en alerte.
   4. Il crée un groupe de remédiation proposé par l'IA et lui assigne des exercices ciblés.

9.6 Administrateur — pilotage

   1. Il importe les élèves et crée classes et niveaux.
   2. Il paramètre les quotas IA et les politiques de données.
   3. Il suit les statistiques d'usage et les coûts.

9.7 Parent — consultation

   1. Il reçoit un résumé hebdomadaire de la progression de son enfant.
   2. Il consulte les points forts, les difficultés et les activités réalisées.

10. Planification détaillée sur 6 mois

Hypothèse : démarrage au jour J, équipe de 8 à 10 personnes (dont un à deux développeurs mobile/desktop), groupe
pilote de 3 à 5 classes. Les durées sont indicatives et à ajuster selon les ressources. Pour tenir les 6 mois avec les
applications hors ligne, la V1 des applications se limite à la PWA, Android et Windows ; iOS, macOS et Linux sont
planifiés juste après le lancement. De même, la conversation orale de la V1 se limite à une ou deux langues et à une
dizaine de scénarios pilotes ; les autres langues et l'évaluation avancée de la prononciation viennent en V2.

Vue synthétique

Mois  Phase                          Jalon de fin de mois
1     Cadrage et conception          Conception validée, maquettes approuvées
2     Socle technique                Gestion des utilisateurs et classes opérationnelle
3     Contenus et exercices          Premiers cours et exercices utilisables, génération IA en test
4     Moteur IA et personnalisation  Correction automatique et recommandations fonctionnelles
5     Tableaux de bord et pilote     Tests avec élèves et enseignants réels
6     Finalisation et déploiement    Mise en production, formation, suivi post-lancement

Mois 1 — Cadrage et conception

Semaine 1 : lancement

        Réunion de lancement, désignation du chef de projet et du référent pédagogique.
        Collecte des besoins auprès des enseignants, de la direction et, si possible, des élèves.
        Définition des niveaux et matières prioritaires pour la V1 (par exemple 2 matières, 2 niveaux).

Semaine 2 : spécifications

        Rédaction et validation du cahier des charges final.
        Priorisation des fonctionnalités (méthode MoSCoW : indispensable, important, souhaitable, hors V1).
        Choix du référentiel de compétences de départ.

Semaine 3 : architecture et choix techniques

        Choix de la pile technologique et de l'hébergement.
        Comparaison et présélection des modèles d'IA sur un jeu de tests pédagogiques.
        Conception de l'architecture, des API et du modèle de données.
Semaine 4 : design et conformité

        Wireframes puis maquettes des écrans élève, enseignant, administrateur.
        Tests de maquettes auprès de quelques utilisateurs.
        Lancement de l'analyse d'impact RGPD (AIPD) et définition de la politique de données.

Livrables : cahier des charges validé, architecture, maquettes, plan de test, registre des risques.

Mois 2 — Socle technique

Semaine 5

        Mise en place de l'infrastructure, des environnements et du CI/CD.
        Initialisation des dépôts de code, conventions et revue de code.

Semaine 6

        Module d'authentification, rôles, permissions, 2FA.
        Gestion des comptes et import CSV.

Semaine 7

        Gestion des établissements, niveaux, classes, groupes et matières.
        Référentiel de compétences (saisie et import).

Semaine 8

        Premier squelette de l'interface (navigation, tableaux de bord vides).
        Couche d'abstraction IA et première connexion à un modèle en environnement de test.
        Choix du socle des applications (cross-platform mobile et desktop) et preuve de concept d'une application hors ligne
        simple avec base locale.
        Revue de sprint et démonstration interne.

Livrables : plateforme avec connexion, comptes et classes ; environnements prêts.

Mois 3 — Contenus et exercices interactifs

Semaine 9

        Éditeur de cours (texte, médias, formules) et structure modules/leçons.
        Association des leçons aux compétences.

Semaine 10

        Moteur d'exercices : QCM, vrai/faux, textes à trous, associations.
        Correction automatique des questions fermées.

Semaine 11

        Exercices à réponse courte et ouverte ; banque d'exercices avec tags.
        Début de la génération de contenus par IA (cours, exercices) avec workflow de validation.
        Service multimédia : téléversement, conversion, lecture adaptative, sous-titres et transcription automatiques,
        bibliothèque multimédia.

Semaine 12

        Export des cours en PDF paginé (couverture, sommaire, charte graphique) et import de PDF existants avec extraction
        du texte (OCR).
        Création des premiers contenus pilotes avec les enseignants référents.
        Tests internes, corrections, démonstration aux enseignants pilotes.

Livrables : création et consultation de cours, exercices interactifs, génération IA validable, export et import PDF.

Mois 4 — Moteur d'IA et personnalisation

Semaine 13
        Collecte structurée des traces d'apprentissage (réponses, temps, tentatives, erreurs).
        Correction sémantique des réponses ouvertes avec score de confiance.

Semaine 14

        Modèle de profil de compétences et suivi des connaissances.
        Test diagnostique initial adaptatif.

Semaine 15

        Moteur de recommandation : choix du prochain exercice, ajustement de la difficulté, remédiation.
        Révision espacée.

Semaine 16

        Feedback personnalisé par IA et assistant pédagogique pour l'élève avec garde-fous.
        Simulation de parcours avec données synthétiques pour valider la logique d'adaptation.
        Conception du service de synchronisation (journal des modifications, conflits) et du moteur d'adaptation léger
        embarqué.
        Lecteur vidéo/audio interactif (questions incrustées, exercices d'écoute) ; comparaison des modèles de
        reconnaissance et de synthèse vocales sur des voix d'élèves.
        Prototype de conversation orale : chaîne voix-IA-voix, premier scénario de test, première grille d'évaluation.
        Évaluation de la qualité des corrections IA sur un échantillon annoté par des enseignants.

Livrables : correction automatique, profil de compétences, recommandations fonctionnelles, rapport d'évaluation de l'IA.

Mois 5 — Tableaux de bord et phase pilote

Semaine 17

        Tableau de bord élève (progression, objectifs, bilan de séance).
        Notifications et gamification légère.
        Lecteur de livre interactif : affichage double page, navigation, recherche, signets, reprise de lecture.
        Applications : stockage local chiffré, téléchargement des cours et livres, exercices et correction hors ligne.
        Exercices incrustés, annotations élève et enseignant, assistant IA contextuel, collecte de la progression de lecture.

Semaine 18

        Tableau de bord enseignant : carte de chaleur, alertes, analyse des questions, groupes de besoin.
        Rapports exportables (PDF, CSV).

Semaine 19

        Tableau de bord administrateur et supervision de l'IA (coûts, quotas, journaux).
        Synchronisation complète des réponses aux exercices (enregistrement à chaque réponse, envoi automatique au
        retour du réseau, reprise après coupure, envoi sans doublon, retour des corrections), gestion des cas particuliers,
        authentification hors ligne limitée dans le temps, effacement à distance.
        Campagne de tests de coupures réseau et de reprise sur le parcours « répondre hors ligne puis synchroniser ».
        Premières versions des applications Android et Windows en test interne, PWA utilisable par le pilote.
        Démarrage du pilote : 3 à 5 classes, formation express des enseignants.
        Module de conversation orale complet : création de scénarios par l'enseignant, rapports de fin de conversation,
        tableau de bord oral, garde-fous et consentement vocal ; entraînement oral hors ligne.

Semaine 20

        Suivi du pilote : collecte de retours (questionnaires, entretiens), analyse des données d'usage.
        Évaluation de la conversation orale : accord IA/enseignant sur un échantillon, latence, taux de reconnaissance, tests
        de sécurité et de détournement.
        Corrections prioritaires des anomalies et ajustements d'ergonomie.
        Réglage des recommandations selon les retours.

Livrables : tableaux de bord complets, rapport du pilote avec liste d'améliorations.

Mois 6 — Finalisation et déploiement
Semaine 21

        Audit de sécurité et test d'intrusion, applications comprises ; correction des failles.
        Finalisation de la conformité RGPD (AIPD, information des familles, registre).

Semaine 22

        Tests de charge et optimisation des performances.
        Tests hors ligne sur appareils d'entrée de gamme : coupures réseau, batterie, stockage plein, synchronisation de
        plusieurs appareils.
        Audit d'accessibilité (WCAG) et corrections.

Semaine 23

        Rédaction de la documentation utilisateur et technique, tutoriels vidéo.
        Formation des enseignants et administrateurs.
        Préparation de la migration vers la production et du plan de retour arrière.
        Soumission des applications aux magasins (Google Play, Microsoft Store) et préparation du déploiement en masse
        pour les établissements.

Semaine 24

        Mise en production progressive (par classes ou par niveaux).
        Support renforcé pendant le lancement, suivi quotidien des indicateurs.
        Bilan de projet, plan d'évolution (V2) et passage en maintenance.

Livrables : plateforme en production, applications PWA, Android et Windows publiées, documentation, formation réalisée,
bilan et feuille de route V2 (iOS, macOS, Linux, IA embarquée).

11. Équipe projet et rôles                  Responsabilités                                                   Charge
                                                                                                              indicative
 Rôle                                       Pilotage, planning, risques, communication                        100 %
  Chef de projet                            Contenus, référentiels, validation pédagogique                    40–50 %
  Référent pédagogique                      Architecture, qualité technique                                   100 %
  Architecte / lead développeur             Frontend, backend, API                                            100 %
  Développeurs full-stack (2)               Modèles, recommandation, évaluation IA                            100 %
  Ingénieur IA / data scientist             Maquettes, design system, tests utilisateurs                      50–70 %
  Designer UX/UI                            Plans de test, automatisation, recette                            50–100 %
  Testeur / QA                              Applications, stockage local, synchronisation, publication sur    100 % à partir du
  Développeur(s) mobile et desktop (1 à 2)  les magasins                                                      mois 2
                                            Reconnaissance et synthèse vocales, conversation temps réel,      100 % à partir du
  Ingénieur IA vocale / multimédia          traitement vidéo/audio                                            mois 3
                                            Scénarios, grilles d'évaluation orale, validation des retours de  30–40 %
  Enseignant(e) de langues / expert(e) en   l'IA
  communication orale                       Infrastructure, CI/CD, monitoring (dont chaîne de build des       30–50 %
  DevOps                                    applications)
                                            Conformité RGPD, contrats fournisseurs                            Ponctuel
  DPO / juriste (ponctuel)

12. Gestion des risques                     Probabilité Impact Mesure de réduction

 Risque
Contenus générés par l'IA erronés                          Élevée    Élevé  Validation humaine obligatoire, RAG sur sources
                                                                     Très   fiables, échantillonnage qualité
Non-conformité RGPD (données de mineurs)                   Moyenne   élevé
                                                                     Moyen  AIPD précoce, pseudonymisation, hébergement
Dérive des coûts d'API IA                                  Moyenne   Élevé  UE, DPO
                                                                     Moyen
Faible adoption par les enseignants                        Moyenne   Moyen  Quotas, cache des réponses, modèles adaptés
                                                                     Moyen  par usage
Recommandations inadaptées (profil mal estimé)             Moyenne   Très
                                                                     élevé  Co-conception, formation, interface simple,
Dépendance à un fournisseur d'IA                           Moyenne   Moyen  pilote avec enseignants volontaires
                                                                     Moyen
Retard de planning                                         Élevée           Contrôle enseignant, test diagnostique, mesures
                                                                     Moyen  de qualité continues
Failles de sécurité                                        Faible à
                                                           moyenne   Élevé  Couche d'abstraction, plan de bascule vers un
Cohabitation difficile avec les outils existants           Moyenne          autre modèle
PDF importés mal structurés ou scannés de mauvaise         Élevée    Élevé
qualité (extraction du texte et des chapitres                               Priorisation MoSCoW, livraisons itératives, marge
approximative)                                             Moyenne   Élevé  dans les sprints
Lecteur livre lent ou peu utilisable sur mobile et petits            Moyen
écrans                                                               Moyen  Audit, tests d'intrusion, revue de code, mises à
                                                                     Moyen  jour
Droits d'auteur sur les PDF importés (manuels,             Moyenne   Élevé
documents protégés)                                                         Standards LTI/SCORM/xAPI, import CSV
                                                                     Élevé
Conflits et pertes de données lors de la                   Moyenne   Moyen  OCR avec contrôle qualité, correction manuelle
synchronisation hors ligne                                           Moyen  de la structure par l'enseignant, repli vers
                                                                            l'affichage page à page simple
Données d'élèves exposées sur un appareil perdu ou         Moyenne   Très
partagé                                                    Moyenne   élevé  Chargement page par page, affichage simple
                                                           Moyenne   Moyen  page sur mobile, tests de performance sur
Retards liés aux magasins d'applications (validation                        appareils modestes
Apple/Google/Microsoft)
                                                                            Case de confirmation des droits à l'import,
Maintenance multipliée par le nombre de plateformes                         filigrane, restriction du téléchargement, charte
                                                                            d'usage
Appareils d'élèves anciens ou à faible stockage            Moyenne
                                                                            Journal d'événements en ajout seul, tests de
Mauvaise reconnaissance vocale (accents, voix              Élevée           coupure réseau, reprise automatique,
d'enfants, bruit de classe)                                                 sauvegarde côté serveur

Conversation de l'IA qui dérape (hors sujet, contenu       Moyenne          Chiffrement local, verrouillage, expiration du
inapproprié, réponses fausses)                             Moyenne          jeton hors ligne, effacement à distance

Évaluation de la prononciation injuste ou biaisée                           Soumission anticipée, PWA et déploiement direct
                                                                            comme solutions de repli
Coûts élevés de la voix et de la vidéo                     Élevée
(reconnaissance, synthèse, stockage, diffusion)                             Base de code partagée, tests automatisés,
                                                                            plateformes ajoutées progressivement
Données vocales et enregistrements d'élèves mal            Moyenne
protégés                                                   Moyenne          Téléchargements sélectifs, versions allégées des
                                                                            médias, tests sur appareils d'entrée de gamme
Élèves gênés de parler à voix haute en classe
                                                                            Tests sur voix réelles avant le choix, réduction
                                                                            de bruit, mode texte, correction par l'enseignant,
                                                                            amélioration continue

                                                                            Consignes strictes, filtres, tests d'attaque,
                                                                            signalement, supervision par l'enseignant

                                                                            Score de confiance, relecture enseignant,
                                                                            mesure de l'équité entre profils

                                                                            Quotas de minutes, compression, choix de
                                                                            modèles adaptés, mise en cache, suivi des coûts
                                                                            par élève

                                                                            Consentement, conservation courte, chiffrement,
                                                                            option sans enregistrement, AIPD ciblée

                                                                            Mode texte, usage au casque, entraînement à
                                                                            domicile, scénarios progressifs
13. Indicateurs de réussite (KPI)

Pédagogiques

        Progression moyenne des compétences travaillées (gain de maîtrise sur 8 semaines).
        Taux de réussite aux évaluations comparé à une période ou un groupe de référence.
        Réduction des écarts entre élèves du même niveau.

Usage

        Taux d'utilisation hebdomadaire (élèves et enseignants).
        Nombre moyen d'exercices réalisés par élève et par semaine.
        Taux de complétion des parcours.
        Part des cours consultés via le livre interactif et taux de lecture moyen par livre.
        Nombre moyen d'annotations et d'exercices incrustés réalisés par élève.
        Temps de visionnage/écoute moyen et taux de réussite aux exercices d'écoute.
        Nombre moyen de conversations orales et de minutes de pratique par élève et par semaine.
        Progression des scores de communication orale entre la première et la dernière conversation.
        Part des séances réalisées en mode hors ligne et nombre d'applications installées par plateforme.
        Taux de synchronisations réussies du premier coup, délai moyen entre le retour du réseau et la fin de la
        synchronisation, et nombre de pertes ou de doublons de réponses (objectif : zéro).

IA

        Précision de la correction automatique par rapport à une correction d'enseignant (objectif supérieur à 90 %).
        Part des contenus générés validés sans modification majeure.
        Taux d'acceptation des recommandations par les enseignants.
        Accord entre l'évaluation orale de l'IA et celle d'un enseignant (objectif supérieur à 80 %).
        Taux de transcription correcte sur voix d'élèves et latence moyenne de la conversation.

Techniques

        Disponibilité, temps de réponse, taux d'erreurs.
        Coût IA par élève et par mois.

Satisfaction

        Score de satisfaction élèves et enseignants (enquêtes trimestrielles).

14. Livrables

   1. Plateforme web fonctionnelle en production.
   2. Console d'administration.
   3. Module livre interactif : export/import PDF, lecteur double page, exercices incrustés et annotations.
   4. Applications installables (PWA, Android, Windows) avec mode hors ligne, service de synchronisation et guide de

        déploiement pour les établissements.
   5. Module multimédia : bibliothèque, lecteur vidéo/audio interactif, sous-titres et transcriptions, exercices d'écoute.
   6. Module de conversation orale avec l'IA : scénarios, conversation vocale et écrite, évaluation, rapports et tableau de

        bord, bibliothèque de scénarios pilotes.
   7. Code source versionné, documentation technique et API (OpenAPI).
   8. Documentation utilisateur (élève, enseignant, administrateur) et tutoriels.
   9. Dossier de conformité RGPD (AIPD, registre, politique de confidentialité).
 10. Rapport d'audit de sécurité et d'accessibilité.
 11. Rapport d'évaluation des modèles d'IA et du pilote.
 12. Plan de maintenance, support et feuille de route V2.

15. Budget indicatif et points à valider
15.1 Postes de coût à chiffrer

        Ressources humaines (développement, IA, design, gestion de projet, QA).
        Hébergement cloud et stockage.
        Développement et maintenance des applications mobile et desktop, comptes développeur des magasins (Google Play,
        Apple, Microsoft).
        Coûts d'API des modèles d'IA (selon volume d'élèves et d'usages), dont reconnaissance et synthèse vocales (facturées
        à la minute) et conversation en temps réel.
        Stockage et diffusion des vidéos et audios (stockage, CDN, conversion).
        Licences et outils (CI/CD, monitoring, design, tests).
        Audit de sécurité, accessibilité et conseil juridique RGPD.
        Formation et accompagnement au changement.
        Maintenance après lancement (généralement 15 à 20 % du coût de développement par an).

15.2 Points à valider avant démarrage

        Niveaux scolaires et matières couverts en V1
        Pays et cadre réglementaire applicable (RGPD ou autre)
        Langue(s) de la plateforme
        Nombre d'élèves et d'enseignants visés (pilote et déploiement)
        Choix du ou des modèles d'IA et politique de données associée
        Budget et taille de l'équipe
        Établissement(s) pilote(s) et enseignants référents
        Besoins d'intégration avec des outils existants (ENT, SSO, autre LMS)
        Livre interactif : import de PDF existants (manuels) ou uniquement livres créés sur la plateforme ?
        Livre interactif : téléchargement et impression autorisés pour les élèves ?
        Livre interactif : lecture hors ligne indispensable en V1 ?
        Applications : quelles plateformes en priorité (Android, iOS, Windows, macOS, Linux) ?
        Applications : parc d'appareils des élèves (personnels, fournis par l'établissement, partagés) et capacité de stockage ?
        Applications : durée maximale d'utilisation hors ligne avant reconnexion obligatoire ?
        Applications : une IA embarquée (petit modèle sur l'appareil) est-elle souhaitée dès la V1 ou en V2 ?
        Applications : déploiement via les magasins publics ou via la gestion de parc de l'établissement ?
        Médias : volume prévu de vidéos et d'audios, durée moyenne, héberger soi-même ou utiliser des plateformes externes
        ?
        Médias : sous-titres et transcription obligatoires pour tout média publié ?
        Conversation orale : langues et matières prioritaires (langues vivantes, expression orale en français, autres) ?
        Conversation orale : enregistrement audio conservé ou transcription seule ? Durée de conservation ?
        Conversation orale : l'enseignant peut-il consulter les conversations des élèves, et dans quelles conditions ?
        Conversation orale : budget et quota de minutes par élève et par mois ?
        Modèle économique (usage interne, abonnement, licence)

Fin du document.
