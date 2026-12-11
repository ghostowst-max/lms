/**
 * Activités interactives de « Français 6e — Unité 3 : Inventions et découvertes », construites sur
 * les modèles de `prisma/modeles-activites/` et sur le contenu des leçons (mêmes mots, mêmes
 * exemples). Les textes utilisent l'apostrophe typographique (’).
 */
import type { ActiviteModele } from '../activites-modeles';

const MATIERE = 'Français';
const NIVEAU = '6e';

// ----------------------------------------------------------------------------- aides d'écriture

type Q = Record<string, unknown>;
const unique = (
  question: string,
  choix: string[],
  bonne: number,
  explication: string,
  competence: string,
): Q => ({
  type: 'unique',
  question,
  choix,
  bonne,
  explication,
  competence,
});
const multiple = (
  question: string,
  choix: string[],
  bonnes: number[],
  explication: string,
  competence: string,
): Q => ({
  type: 'multiple',
  question,
  choix,
  bonnes,
  explication,
  competence,
});
const vf = (question: string, reponse: boolean, explication: string, competence: string): Q => ({
  type: 'vrai_faux',
  question,
  reponse,
  explication,
  competence,
});
const paires = (...p: [string, string][]) => p.map(([a, b]) => ({ a, b }));

const base = (titre: string, sousTitre: string) => ({
  titre,
  sousTitre,
  matiere: MATIERE,
  niveau: NIVEAU,
});

// ----------------------------------------------------------------------------- les activités

export const ACTIVITES_U3: Record<string, ActiviteModele> = {
  // ===== Section 1 ===========================================================================
  'negation-relier': {
    modele: 'relier.html',
    titre: 'Activité — Relie la négation',
    description:
      'Relie chaque phrase affirmative à sa phrase négative, puis chaque négation à son sens.',
    integre: true,
    contenu: {
      ...base('Dire non', 'Trace une flèche, ou touche un mot puis celui qui va avec.'),
      essais: 2,
      manches: [
        {
          consigne: 'Relie chaque phrase affirmative à sa phrase négative.',
          paires: paires(
            ['La lampe fonctionne.', 'La lampe ne fonctionne pas.'],
            ['Ali utilise toujours sa tablette.', 'Ali n’utilise jamais sa tablette.'],
            ['Il reste de l’énergie.', 'Il ne reste plus d’énergie.'],
            ['Sara voit quelque chose.', 'Sara ne voit rien.'],
            ['Quelqu’un a vu le robot.', 'Personne n’a vu le robot.'],
          ),
          explication:
            'La négation entoure le verbe conjugué : ne … pas, ne … jamais, ne … plus, ne … rien, personne ne …',
          competence: 'Former la négation',
        },
        {
          consigne: 'Relie chaque négation à son sens.',
          paires: paires(
            ['ne … pas', 'la négation la plus simple'],
            ['ne … jamais', 'à aucun moment'],
            ['ne … plus', 'ce n’est plus le cas'],
            ['ne … rien', 'aucune chose'],
            ['personne ne …', 'aucune personne'],
          ),
          explication:
            'Chaque mot de négation apporte un sens précis : le temps, la quantité, la personne.',
          competence: 'Choisir le bon mot de négation',
        },
      ],
    },
  },
  'negation-qcm': {
    modele: 'qcm.html',
    titre: 'Activité — QCM : la négation',
    description: 'Cinq questions pour vérifier que tu sais former la phrase négative.',
    integre: true,
    contenu: {
      ...base('La négation en questions', 'Coche la ou les bonnes réponses, puis vérifie.'),
      essais: 2,
      melanger: true,
      questions: [
        unique(
          'Quelle phrase est à la forme négative ?',
          ['Le robot avance.', 'Le robot n’avance pas.', 'Le robot avance vite.'],
          1,
          'La négation entoure le verbe : n’ … pas.',
          'Former la négation',
        ),
        unique(
          'Devant une voyelle, « ne » devient…',
          ['n’', 'ni', 'no'],
          0,
          'On écrit n’ devant une voyelle ou un h muet : Il n’invente pas.',
          'Former la négation',
        ),
        unique(
          'Au passé composé, la négation entoure…',
          ['l’auxiliaire', 'le participe passé', 'le sujet'],
          0,
          'On écrit : Edison n’a pas abandonné. La négation entoure l’auxiliaire.',
          'Former la négation',
        ),
        multiple(
          'Quelles phrases sont à la forme négative ?',
          [
            'Il ne reste plus d’énergie.',
            'Sara voit quelque chose.',
            'Personne n’a vu le robot.',
            'Ali utilise toujours sa tablette.',
          ],
          [0, 2],
          'Les phrases négatives contiennent ne … plus et personne n’ … . Les deux autres sont affirmatives.',
          'Reconnaître une phrase négative',
        ),
        vf(
          'Dans « Il n’invente pas », le mot « pas » est le deuxième mot de la négation.',
          true,
          'La négation a deux mots : n’ … pas.',
          'Former la négation',
        ),
      ],
    },
  },
  'imperatif-glisser': {
    modele: 'glisser.html',
    titre: 'Activité — Glisse les ordres',
    description: 'Remets le mode d’emploi dans l’ordre, puis distingue l’impératif du présent.',
    integre: true,
    contenu: {
      ...base('Le mode d’emploi', 'Glisse chaque étiquette, ou touche-la puis touche sa place.'),
      essais: 2,
      manches: [
        {
          type: 'ordonner',
          consigne: 'Remets le mode d’emploi de la lampe dans l’ordre.',
          elements: [
            'Branche la lampe sur la prise.',
            'Appuie sur le bouton.',
            'Règle la lumière.',
            'Éteins la lampe avant de partir.',
          ],
          explication:
            'Un mode d’emploi donne des ordres, dans l’ordre des gestes à faire : c’est l’impératif.',
          competence: 'Reconnaître l’impératif',
        },
        {
          type: 'classer',
          consigne: 'Range chaque phrase : est-ce un ordre (impératif) ou un constat (présent) ?',
          classement: {
            'Ordre (impératif)': ['Range ta trousse !', 'Écoute bien.', 'Ferme la porte !'],
            'Constat (présent)': [
              'Tu ranges ta trousse.',
              'Tu écoutes bien.',
              'Elle ferme la porte.',
            ],
          },
          explication:
            'L’impératif n’a pas de sujet et donne un ordre ou un conseil. Au présent, il y a un sujet (tu, elle…).',
          competence: 'Reconnaître l’impératif',
        },
      ],
    },
  },
  'imperatif-fusee': {
    modele: 'fusee-conjugaison.html',
    titre: 'Activité — La fusée de l’impératif',
    description: 'Choisis la bonne terminaison de l’impératif. Attention au piège du « s » !',
    integre: true,
    contenu: {
      titre: 'La fusée de l’impératif',
      consigne:
        'Choisis la bonne terminaison : chaque bonne réponse fait monter la fusée vers sa planète.',
      matiere: MATIERE,
      niveau: NIVEAU,
      essais: 2,
      verbes: [
        {
          verbe: 'brancher',
          temps: 'impératif présent',
          formes: { tu: 'branch|e', nous: 'branch|ons', vous: 'branch|ez' },
          pieges: ['es'],
          explication:
            'Au 1er groupe, la 2e personne du singulier ne prend pas de s : Branche la lampe !',
        },
        {
          verbe: 'allumer',
          temps: 'impératif présent',
          formes: { tu: 'allum|e', nous: 'allum|ons', vous: 'allum|ez' },
          pieges: ['es'],
          explication:
            'Les terminaisons sont : e, ons, ez. Pas de s à la 2e personne du singulier.',
        },
        {
          verbe: 'inventer',
          temps: 'impératif présent',
          formes: { tu: 'invent|e', nous: 'invent|ons', vous: 'invent|ez' },
          pieges: ['es'],
          explication: 'Invente ! Inventons ! Inventez ! L’impératif n’a que trois personnes.',
        },
        {
          verbe: 'chercher',
          temps: 'impératif présent',
          formes: { tu: 'cherch|e', nous: 'cherch|ons', vous: 'cherch|ez' },
          pieges: ['es'],
          explication: 'Cherche la solution ! Cherchons ensemble ! Cherchez bien !',
        },
      ],
    },
  },
  'orthographe-qcm': {
    modele: 'qcm.html',
    titre: 'Activité — QCM : -il ou -ille ?',
    description: 'Choisis la bonne orthographe des mots en -eil, -euil, -ail, -ouil.',
    integre: true,
    contenu: {
      ...base('Les mots en -il et -ille', 'Coche la ou les bonnes réponses, puis vérifie.'),
      essais: 2,
      melanger: true,
      questions: [
        unique(
          'Quel mot est bien écrit ?',
          ['la bataille', 'la batail', 'la bataile'],
          0,
          'Bataille est un nom féminin : il se termine par -ille.',
          'Écrire -il / -ille',
        ),
        unique(
          'Quel mot est bien écrit ?',
          ['le soleil', 'le soleille', 'le solei'],
          0,
          'Soleil est un nom masculin : il se termine par -il.',
          'Écrire -il / -ille',
        ),
        unique(
          'Après c ou g, on écrit -ueil. Quel mot est correct ?',
          ['un accueil', 'un acceuil', 'un accuil'],
          0,
          'Après c et g : -ueil, comme dans accueil, orgueil, recueil.',
          'Écrire -il / -ille',
        ),
        multiple(
          'Quels mots sont bien écrits ?',
          ['une feuille', 'un fauteuille', 'le travail', 'une grenouil'],
          [0, 2],
          'Feuille (féminin) prend -ille ; travail (masculin) prend -il. Fauteuil et grenouille s’écrivent autrement.',
          'Écrire -il / -ille',
        ),
        vf(
          'Les noms féminins comme « abeille » se terminent par -ille.',
          true,
          'Féminin : -ille (abeille, bataille, feuille). Masculin : -il (réveil, travail).',
          'Écrire -il / -ille',
        ),
      ],
    },
  },
  'orthographe-glisser': {
    modele: 'glisser.html',
    titre: 'Activité — Range les mots en -il / -ille',
    description: 'Range chaque mot dans la bonne boîte : masculin en -il, féminin en -ille.',
    integre: true,
    contenu: {
      ...base('-il ou -ille ?', 'Glisse chaque étiquette, ou touche-la puis touche sa place.'),
      essais: 2,
      manches: [
        {
          type: 'classer',
          consigne: 'Range chaque mot dans la bonne boîte.',
          classement: {
            'Masculin en -il': ['le réveil', 'le soleil', 'le travail', 'le fauteuil'],
            'Féminin en -ille': ['une abeille', 'une feuille', 'une bataille', 'une grenouille'],
          },
          explication: 'Les noms masculins se terminent par -il, les noms féminins par -ille.',
          competence: 'Écrire -il / -ille',
        },
      ],
    },
  },
  'antonymes-relier': {
    modele: 'relier.html',
    titre: 'Activité — Relie les contraires',
    description: 'Relie chaque mot à son antonyme, puis forme des antonymes avec un préfixe.',
    integre: true,
    contenu: {
      ...base('Les mots contraires', 'Trace une flèche, ou touche un mot puis celui qui va avec.'),
      essais: 2,
      manches: [
        {
          consigne: 'Relie chaque mot à son antonyme.',
          paires: paires(
            ['ancien', 'moderne'],
            ['rapide', 'lent'],
            ['réussir', 'échouer'],
            ['allumer', 'éteindre'],
            ['monter', 'descendre'],
          ),
          explication: 'Deux antonymes ont des sens contraires.',
          competence: 'Trouver un antonyme',
        },
        {
          consigne: 'Relie chaque mot à son antonyme formé avec un préfixe.',
          paires: paires(
            ['possible', 'impossible'],
            ['connu', 'inconnu'],
            ['brancher', 'débrancher'],
            ['efficace', 'inefficace'],
            ['lisible', 'illisible'],
          ),
          explication:
            'On forme souvent un antonyme avec un préfixe : in-, im-, il-, ir-, dé-, mal-.',
          competence: 'Former un antonyme avec un préfixe',
        },
      ],
    },
  },
  'antonymes-vf': {
    modele: 'vrai-faux-glisser.html',
    titre: 'Activité — Vrai ou faux : les antonymes',
    description: 'Glisse chaque carte à droite si c’est vrai, à gauche si c’est faux.',
    integre: true,
    contenu: {
      ...base(
        'Vrai ou faux : les antonymes',
        'Fais glisser la carte à droite si c’est vrai, à gauche si c’est faux.',
      ),
      melanger: true,
      questions: [
        {
          question: 'L’antonyme de « utile » est « inutile ».',
          reponse: true,
          explication: 'On ajoute le préfixe in- : utile → inutile.',
          competence: 'Former un antonyme avec un préfixe',
        },
        {
          question: '« Débrancher » est un antonyme de « brancher ».',
          reponse: true,
          explication: 'Le préfixe dé- donne le sens contraire.',
          competence: 'Former un antonyme avec un préfixe',
        },
        {
          question: 'Devant un r, on utilise le préfixe « il- ».',
          reponse: false,
          explication:
            'Devant r, on utilise ir- : réel → irréel. Il- se met devant l : lisible → illisible.',
          competence: 'Former un antonyme avec un préfixe',
        },
        {
          question: 'Devant b, m et p, le préfixe in- devient im-.',
          reponse: true,
          explication: 'possible → impossible.',
          competence: 'Former un antonyme avec un préfixe',
        },
        {
          question: '« Rapide » et « lent » sont des antonymes.',
          reponse: true,
          explication: 'Ce sont deux mots de sens contraires.',
          competence: 'Trouver un antonyme',
        },
        {
          question: '« Réussir » et « échouer » ont le même sens.',
          reponse: false,
          explication: 'Ils ont des sens contraires : ce sont des antonymes.',
          competence: 'Trouver un antonyme',
        },
      ],
    },
  },
  'informatif-glisser': {
    modele: 'glisser.html',
    titre: 'Activité — Construis ton texte informatif',
    description:
      'Remets la structure du texte dans l’ordre, puis distingue information et opinion.',
    integre: true,
    contenu: {
      ...base('Le texte informatif', 'Glisse chaque étiquette, ou touche-la puis touche sa place.'),
      essais: 2,
      manches: [
        {
          type: 'ordonner',
          consigne: 'Remets les parties du texte informatif dans l’ordre.',
          elements: [
            'Un titre qui annonce le sujet',
            'Une introduction',
            'Des paragraphes d’informations',
            'Une conclusion',
          ],
          explication:
            'On annonce le sujet (titre), on présente l’invention (introduction), on informe (paragraphes), puis on conclut.',
          competence: 'Structurer un texte informatif',
        },
        {
          type: 'classer',
          consigne: 'Range chaque phrase : information ou opinion ?',
          classement: {
            'Information (vraie et précise)': [
              'En 1879, Edison met au point une ampoule électrique.',
              'Avant l’ampoule, on s’éclairait avec des bougies.',
              'L’ampoule éclaire pendant de longues heures.',
            ],
            'Opinion (à éviter)': [
              'L’ampoule est la plus belle invention.',
              'Je trouve Edison fantastique.',
              'Les bougies, c’était nul.',
            ],
          },
          explication:
            'Un texte informatif donne des informations exactes (dates, noms, chiffres). Il n’exprime pas ton avis.',
          competence: 'Écrire un texte informatif',
        },
      ],
    },
  },
  'informatif-oral': {
    modele: 'oral.html',
    titre: 'Activité — Présente une invention à voix haute',
    description: 'Lis un texte informatif à voix haute, puis présente une invention.',
    integre: true,
    contenu: {
      titre: 'À voix haute : l’invention',
      sousTitre: 'Écoute, parle, puis réécoute-toi.',
      matiere: MATIERE,
      niveau: NIVEAU,
      langue: 'fr-FR',
      activites: [
        {
          type: 'lire',
          consigne: 'Lis ce texte informatif à voix haute, avec une voix claire.',
          texte:
            'En 1879, l’Américain Thomas Edison met au point une ampoule électrique qui éclaire pendant de longues heures. Avant elle, on s’éclairait avec des bougies et des lampes à huile.',
          duree: 40,
          criteres: [
            'Je me suis arrêté aux points.',
            'J’ai bien prononcé les dates et les noms.',
            'J’ai lu assez fort.',
          ],
        },
        {
          type: 'parler',
          consigne:
            'Présente une invention que tu connais : qui l’a inventée, quand, et à quoi elle sert.',
          aides: [
            'L’invention dont je parle est…',
            'Elle a été inventée par…',
            'Elle sert à…',
            'Aujourd’hui, elle est importante parce que…',
          ],
          duree: 60,
          criteres: [
            'J’ai fait des phrases complètes.',
            'J’ai donné des informations vraies.',
            'Je n’ai pas donné mon avis.',
          ],
        },
      ],
    },
  },

  // ===== Section 2 ===========================================================================
  'cause-glisser': {
    modele: 'glisser.html',
    titre: 'Activité — Cause ou conséquence ?',
    description: 'Range les mots de liaison, puis remets le cycle de l’eau dans l’ordre.',
    integre: true,
    contenu: {
      ...base(
        'Cause et conséquence',
        'Glisse chaque étiquette, ou touche-la puis touche sa place.',
      ),
      essais: 2,
      manches: [
        {
          type: 'classer',
          consigne: 'Range chaque mot de liaison dans la bonne boîte.',
          classement: {
            Cause: ['parce que', 'car', 'grâce à', 'à cause de'],
            Conséquence: ['donc', 'alors', 'c’est pourquoi', 'par conséquent'],
          },
          explication: 'La cause répond à « Pourquoi ? ». La conséquence est le résultat.',
          competence: 'Distinguer cause et conséquence',
        },
        {
          type: 'ordonner',
          consigne: 'Remets les étapes du cycle de l’eau dans l’ordre.',
          elements: [
            'Le soleil chauffe l’eau des mers.',
            'L’eau s’évapore.',
            'La vapeur forme des nuages.',
            'La pluie tombe.',
          ],
          explication:
            'Chaque étape est la conséquence de la précédente : on peut les relier par donc, alors, c’est pourquoi.',
          competence: 'Enchaîner causes et conséquences',
        },
      ],
    },
  },
  'cause-qcm': {
    modele: 'qcm.html',
    titre: 'Activité — QCM : cause et conséquence',
    description: 'Cinq questions sur la cause, la conséquence et les mots de liaison.',
    integre: true,
    contenu: {
      ...base('Pourquoi ? Donc…', 'Coche la ou les bonnes réponses, puis vérifie.'),
      essais: 2,
      melanger: true,
      questions: [
        unique(
          '« L’eau s’évapore car le soleil la chauffe. » Quelle est la cause ?',
          ['Le soleil la chauffe.', 'L’eau s’évapore.', 'L’eau est froide.'],
          0,
          'Pour trouver la cause, pose la question « Pourquoi ? » : l’eau s’évapore parce que le soleil la chauffe.',
          'Trouver la cause',
        ),
        unique(
          'La batterie est vide, … le robot s’arrête.',
          ['donc', 'car', 'parce que'],
          0,
          'Le robot s’arrête : c’est la conséquence. On utilise donc.',
          'Utiliser les mots de liaison',
        ),
        unique(
          '« … la panne, l’usine s’arrête. »',
          ['À cause de', 'Grâce à'],
          0,
          'À cause de introduit une cause négative ; grâce à une cause positive.',
          'Grâce à ou à cause de ?',
        ),
        unique(
          '« … l’ampoule, on peut lire le soir. »',
          ['Grâce à', 'À cause de'],
          0,
          'Lire le soir est positif : on écrit grâce à.',
          'Grâce à ou à cause de ?',
        ),
        multiple(
          'Quels mots expriment la cause ?',
          ['parce que', 'donc', 'car', 'comme'],
          [0, 2, 3],
          'Parce que, car et comme expriment la cause. Donc exprime la conséquence.',
          'Utiliser les mots de liaison',
        ),
      ],
    },
  },
  'conditionnel-fusee': {
    modele: 'fusee-conjugaison.html',
    titre: 'Activité — La fusée du conditionnel',
    description: 'Choisis la bonne terminaison du conditionnel présent.',
    integre: true,
    contenu: {
      titre: 'La fusée du conditionnel',
      consigne:
        'Choisis la bonne terminaison : chaque bonne réponse fait monter la fusée vers sa planète.',
      matiere: MATIERE,
      niveau: NIVEAU,
      essais: 2,
      verbes: [
        {
          verbe: 'inventer',
          temps: 'conditionnel présent',
          formes: {
            je: 'inventer|ais',
            tu: 'inventer|ais',
            il: 'inventer|ait',
            nous: 'inventer|ions',
            vous: 'inventer|iez',
            elles: 'inventer|aient',
          },
          pieges: ['ai'],
          explication:
            'Conditionnel présent : radical du futur (inventer) + terminaisons de l’imparfait : ais, ais, ait, ions, iez, aient.',
        },
        {
          verbe: 'créer',
          temps: 'conditionnel présent',
          formes: {
            je: 'créer|ais',
            tu: 'créer|ais',
            elle: 'créer|ait',
            nous: 'créer|ions',
            vous: 'créer|iez',
            ils: 'créer|aient',
          },
          pieges: ['ai'],
          explication:
            'On garde le r de l’infinitif : je créerais. Sans le s, ce serait le futur : je créerai.',
        },
        {
          verbe: 'réfléchir',
          temps: 'conditionnel présent',
          formes: {
            je: 'réfléchir|ais',
            tu: 'réfléchir|ais',
            il: 'réfléchir|ait',
            nous: 'réfléchir|ions',
            vous: 'réfléchir|iez',
            elles: 'réfléchir|aient',
          },
          pieges: ['ai'],
          explication: 'Au 2e groupe aussi : infinitif + ais, ais, ait, ions, iez, aient.',
        },
      ],
    },
  },
  'conditionnel-qcm': {
    modele: 'qcm.html',
    titre: 'Activité — QCM : le conditionnel présent',
    description: 'Cinq questions pour distinguer le conditionnel du futur.',
    integre: true,
    contenu: {
      ...base('Si j’étais inventeur…', 'Coche la ou les bonnes réponses, puis vérifie.'),
      essais: 2,
      melanger: true,
      questions: [
        unique(
          'Si j’étais inventeur, je … un robot jardinier. (créer)',
          ['créerais', 'créerai', 'créais'],
          0,
          'Conditionnel : radical du futur (créer) + terminaison de l’imparfait (-ais).',
          'Conjuguer au conditionnel',
        ),
        unique(
          'Nous … plus vite si nous avions un moteur. (aller)',
          ['irions', 'irons', 'allions'],
          0,
          'Le radical du futur de aller est ir- ; on ajoute -ions : nous irions.',
          'Conjuguer au conditionnel',
        ),
        unique(
          '« Je jouerai » est au…',
          ['futur', 'conditionnel présent', 'imparfait'],
          0,
          'Je jouerai (-ai) est au futur. Je jouerais (-ais) est au conditionnel.',
          'Distinguer futur et conditionnel',
        ),
        unique(
          'Quelles sont les terminaisons du conditionnel présent ?',
          [
            '-ais, -ais, -ait, -ions, -iez, -aient',
            '-ai, -as, -a, -ons, -ez, -ont',
            '-e, -es, -e, -ons, -ez, -ent',
          ],
          0,
          'Ce sont les terminaisons de l’imparfait, après le radical du futur.',
          'Conjuguer au conditionnel',
        ),
        vf(
          'Le conditionnel présent peut exprimer un souhait ou une demande polie.',
          true,
          'Exemple : Pourriez-vous m’aider ? J’aimerais inventer un robot.',
          'Utiliser le conditionnel',
        ),
      ],
    },
  },
  'tout-qcm': {
    modele: 'qcm.html',
    titre: 'Activité — QCM : tout, toute, tous, toutes',
    description: 'Accorde « tout » avec le nom qui suit.',
    integre: true,
    contenu: {
      ...base('Tout, toute, tous, toutes', 'Coche la bonne réponse, puis vérifie.'),
      essais: 2,
      melanger: true,
      questions: [
        unique(
          '… les inventeurs sont curieux.',
          ['Tous', 'Tout', 'Toutes'],
          0,
          'Inventeurs est masculin pluriel : tous.',
          'Accorder tout',
        ),
        unique(
          'Edison a travaillé … la nuit.',
          ['toute', 'tout', 'toutes'],
          0,
          'Nuit est féminin singulier : toute.',
          'Accorder tout',
        ),
        unique(
          '… les machines sont arrêtées.',
          ['Toutes', 'Tous', 'Toute'],
          0,
          'Machines est féminin pluriel : toutes.',
          'Accorder tout',
        ),
        unique(
          'Il a lu … le livre.',
          ['tout', 'toute', 'tous'],
          0,
          'Livre est masculin singulier : tout.',
          'Accorder tout',
        ),
        unique(
          '… les élèves présentent leur projet.',
          ['Tous', 'Tout', 'Tout les'],
          0,
          'Au masculin pluriel on écrit tous, avec un s à la fin.',
          'Accorder tout',
        ),
      ],
    },
  },
  'tout-vf': {
    modele: 'vrai-faux-glisser.html',
    titre: 'Activité — Vrai ou faux : tout, toute, tous',
    description: 'Glisse chaque carte à droite si c’est vrai, à gauche si c’est faux.',
    integre: true,
    contenu: {
      ...base(
        'Vrai ou faux : tout et ses accords',
        'Fais glisser la carte à droite si c’est vrai, à gauche si c’est faux.',
      ),
      melanger: true,
      questions: [
        {
          question: 'On écrit « toute la classe ».',
          reponse: true,
          explication: 'Classe est féminin singulier : toute.',
          competence: 'Accorder tout',
        },
        {
          question: 'On écrit « tout les inventeurs ».',
          reponse: false,
          explication: 'Inventeurs est masculin pluriel : on écrit tous les inventeurs.',
          competence: 'Accorder tout',
        },
        {
          question: 'On écrit « toutes les inventions ».',
          reponse: true,
          explication: 'Inventions est féminin pluriel : toutes.',
          competence: 'Accorder tout',
        },
        {
          question: 'On écrit « tous » sans t au masculin pluriel.',
          reponse: true,
          explication: 'Tous (sans t final) : tous les élèves.',
          competence: 'Accorder tout',
        },
        {
          question: 'On écrit « tout le circuit ».',
          reponse: true,
          explication: 'Circuit est masculin singulier : tout.',
          competence: 'Accorder tout',
        },
        {
          question: '« Tout » ne s’accorde jamais.',
          reponse: false,
          explication:
            'Devant un nom, tout est un déterminant : il s’accorde en genre et en nombre.',
          competence: 'Accorder tout',
        },
      ],
    },
  },
  'lexique-relier': {
    modele: 'relier.html',
    titre: 'Activité — Relie les mots de l’inventeur',
    description: 'Relie chaque mot du lexique de l’invention à son sens.',
    integre: true,
    contenu: {
      ...base(
        'Les mots de l’inventeur',
        'Trace une flèche, ou touche un mot puis celui qui va avec.',
      ),
      essais: 2,
      manches: [
        {
          consigne: 'Relie chaque mot à son sens.',
          paires: paires(
            ['un inventeur', 'personne qui crée quelque chose de nouveau'],
            ['un prototype', 'premier modèle d’une invention, que l’on teste'],
            ['un brevet', 'document qui protège une invention'],
            ['une expérience', 'essai pour vérifier une idée'],
            ['perfectionner', 'rendre meilleur'],
            ['une découverte', 'ce qui existait déjà et que l’on fait connaître'],
          ),
          explication:
            'Ce sont les mots de l’inventeur : on invente, on teste un prototype, on protège avec un brevet.',
          competence: 'Connaître le lexique de l’invention',
        },
      ],
    },
  },
  'lexique-vf': {
    modele: 'vrai-faux-glisser.html',
    titre: 'Activité — Vrai ou faux : inventer ou découvrir ?',
    description: 'Glisse chaque carte à droite si c’est vrai, à gauche si c’est faux.',
    integre: true,
    contenu: {
      ...base(
        'Inventer ou découvrir ?',
        'Fais glisser la carte à droite si c’est vrai, à gauche si c’est faux.',
      ),
      melanger: true,
      questions: [
        {
          question: 'On invente ce qui n’existait pas avant.',
          reponse: true,
          explication: 'On invente l’ampoule ; on découvre l’électricité.',
          competence: 'Inventer ou découvrir',
        },
        {
          question: 'L’électricité est une découverte.',
          reponse: true,
          explication: 'Elle existait déjà : on l’a découverte.',
          competence: 'Inventer ou découvrir',
        },
        {
          question: 'Un brevet est le premier modèle d’une invention.',
          reponse: false,
          explication:
            'Le premier modèle est le prototype. Le brevet est un document qui protège l’invention.',
          competence: 'Connaître le lexique de l’invention',
        },
        {
          question: 'Au XIIIe siècle, al-Jazari a décrit des horloges à eau et des automates.',
          reponse: true,
          explication: 'Ces automates sont les ancêtres de nos robots.',
          competence: 'Connaître le lexique de l’invention',
        },
        {
          question: 'Perfectionner une invention, c’est la rendre meilleure.',
          reponse: true,
          explication: 'Perfectionner = rendre meilleur.',
          competence: 'Connaître le lexique de l’invention',
        },
        {
          question: 'Une expérience est un document qui protège une idée.',
          reponse: false,
          explication: 'Une expérience est un essai pour vérifier une idée.',
          competence: 'Connaître le lexique de l’invention',
        },
      ],
    },
  },
  'explicatif-glisser': {
    modele: 'glisser.html',
    titre: 'Activité — Explique le cycle de l’eau',
    description: 'Remets les étapes dans l’ordre et range les mots utiles pour expliquer.',
    integre: true,
    contenu: {
      ...base('Le texte explicatif', 'Glisse chaque étiquette, ou touche-la puis touche sa place.'),
      essais: 2,
      manches: [
        {
          type: 'ordonner',
          consigne: 'Remets les étapes du cycle de l’eau dans l’ordre.',
          elements: [
            'Le soleil chauffe l’eau des mers : elle s’évapore.',
            'La vapeur monte et se refroidit : elle forme des nuages.',
            'Les gouttes deviennent lourdes : elles tombent.',
            'L’eau rejoint les rivières et la mer : le cycle recommence.',
          ],
          explication:
            'Un texte explicatif présente les étapes dans l’ordre, en les reliant par des mots de cause et de conséquence.',
          competence: 'Écrire un texte explicatif',
        },
        {
          type: 'classer',
          consigne: 'Range chaque mot dans la bonne boîte.',
          classement: {
            'Ordre des étapes': ['d’abord', 'ensuite', 'puis', 'enfin'],
            Cause: ['car', 'parce que'],
            Conséquence: ['donc', 'c’est pourquoi', 'alors'],
          },
          explication:
            'Pour bien expliquer, on utilise des mots d’ordre et des mots de cause et de conséquence.',
          competence: 'Écrire un texte explicatif',
        },
      ],
    },
  },
  'explicatif-oral': {
    modele: 'oral.html',
    titre: 'Activité — Explique à voix haute',
    description: 'Répète des phrases du cycle de l’eau, puis explique-le avec tes mots.',
    integre: true,
    contenu: {
      titre: 'À voix haute : j’explique',
      sousTitre: 'Écoute, parle, puis réécoute-toi.',
      matiere: MATIERE,
      niveau: NIVEAU,
      langue: 'fr-FR',
      activites: [
        {
          type: 'repeter',
          consigne: 'Répète la phrase, en marquant bien les mots de liaison.',
          texte: 'Le soleil chauffe l’eau des mers, donc elle s’évapore.',
          duree: 20,
          criteres: ['J’ai dit tous les mots.', 'J’ai bien prononcé « donc ».'],
        },
        {
          type: 'parler',
          consigne: 'Explique le cycle de l’eau, étape par étape.',
          aides: [
            'D’abord, le soleil chauffe…',
            'Ensuite, la vapeur…',
            'C’est pourquoi…',
            'Enfin, l’eau…',
          ],
          duree: 60,
          criteres: [
            'J’ai expliqué dans l’ordre.',
            'J’ai utilisé deux mots de cause ou de conséquence.',
            'J’ai parlé assez fort.',
          ],
        },
      ],
    },
  },

  // ===== Section 3 : les jeux ==================================================================
  'jeu-plateau': {
    modele: 'plateau.html',
    titre: 'La course aux inventions',
    description:
      'Lance le dé et réponds juste pour avancer : grammaire, conjugaison, orthographe et vocabulaire de l’unité 3.',
    integre: false,
    contenu: {
      titre: 'La course aux inventions',
      consigne: 'Lance le dé et réponds juste pour avancer. Arrive au trésor avant le hibou !',
      matiere: MATIERE,
      niveau: NIVEAU,
      melanger: true,
      adversaire: 'Hibou',
      questions: [
        unique(
          'Quelle phrase est à la forme négative ?',
          ['Le robot avance.', 'Le robot n’avance pas.', 'Le robot avance vite.'],
          1,
          'La négation entoure le verbe : n’ … pas.',
          'Former la négation',
        ),
        unique(
          'Impératif : « … ta trousse ! » (ranger, tu)',
          ['Range', 'Ranges', 'Rangez'],
          0,
          'Au 1er groupe, pas de s à la 2e personne du singulier.',
          'Conjuguer à l’impératif',
        ),
        unique(
          'Quel mot est bien écrit ?',
          ['un écureuil', 'un écureuille', 'un écureul'],
          0,
          'Écureuil est masculin : il se termine par -il.',
          'Écrire -il / -ille',
        ),
        unique(
          'Quel est l’antonyme de « possible » ?',
          ['impossible', 'dépossible', 'malpossible'],
          0,
          'Devant p, le préfixe in- devient im- : impossible.',
          'Former un antonyme avec un préfixe',
        ),
        unique(
          '« L’eau s’évapore car le soleil la chauffe. » Quelle est la cause ?',
          ['Le soleil la chauffe.', 'L’eau s’évapore.', 'Car.'],
          0,
          'On trouve la cause avec « Pourquoi ? ».',
          'Trouver la cause',
        ),
        unique(
          'Si j’étais inventeur, je … un robot. (créer)',
          ['créerais', 'créerai', 'créais'],
          0,
          'Conditionnel : radical du futur + -ais.',
          'Conjuguer au conditionnel',
        ),
        unique(
          '… les inventeurs présentent leur projet.',
          ['Tous', 'Tout', 'Toutes'],
          0,
          'Inventeurs est masculin pluriel : tous.',
          'Accorder tout',
        ),
        unique(
          'Que signifie « un prototype » ?',
          [
            'Le premier modèle d’une invention',
            'Un document qui protège une invention',
            'Une personne qui invente',
          ],
          0,
          'On teste le prototype avant de perfectionner l’invention.',
          'Connaître le lexique de l’invention',
        ),
        vf(
          'On invente ce qui existait déjà.',
          false,
          'On découvre ce qui existait déjà ; on invente ce qui n’existait pas.',
          'Inventer ou découvrir',
        ),
        unique(
          'Quel mot de liaison exprime la conséquence ?',
          ['donc', 'parce que', 'car'],
          0,
          'Donc, alors, c’est pourquoi expriment la conséquence.',
          'Utiliser les mots de liaison',
        ),
        unique(
          'Au passé composé, la négation entoure…',
          ['l’auxiliaire', 'le participe passé', 'le sujet'],
          0,
          'Edison n’a pas abandonné.',
          'Former la négation',
        ),
        unique(
          'Quel mot est un antonyme de « ancien » ?',
          ['moderne', 'vieux', 'antique'],
          0,
          'Ancien et moderne ont des sens contraires.',
          'Trouver un antonyme',
        ),
      ],
    },
  },
  'jeu-quiz': {
    modele: 'quiz-chrono.html',
    titre: 'Le grand quiz des inventeurs',
    description: 'Réponds vite et bien : chaque bonne réponse à la suite fait grandir ta série !',
    integre: false,
    contenu: {
      titre: 'Le grand quiz des inventeurs',
      consigne: 'Réponds vite et bien : chaque bonne réponse à la suite fait grandir ta série !',
      matiere: MATIERE,
      niveau: NIVEAU,
      temps: 25,
      melanger: true,
      questions: [
        unique(
          'En quelle année Thomas Edison met-il au point une ampoule électrique qui éclaire longtemps ?',
          ['1879', '1789', '1979'],
          0,
          'C’est en 1879 qu’Edison met au point son ampoule électrique.',
          'Connaître les inventeurs',
        ),
        unique(
          'Avant l’ampoule électrique, comment s’éclairait-on ?',
          ['Avec des bougies et des lampes à huile', 'Avec des lampes à LED', 'Avec des néons'],
          0,
          'On utilisait des bougies et des lampes à huile.',
          'Connaître les inventeurs',
        ),
        unique(
          'Qui a décrit des horloges à eau et des automates au XIIIe siècle ?',
          ['Al-Jazari', 'Thomas Edison', 'Alexander Graham Bell'],
          0,
          'L’ingénieur al-Jazari décrit des horloges à eau et des automates.',
          'Connaître les inventeurs',
        ),
        unique(
          'Les automates d’al-Jazari sont les ancêtres de…',
          ['nos robots', 'nos stylos', 'nos livres'],
          0,
          'Les automates sont des ancêtres de nos robots.',
          'Connaître les inventeurs',
        ),
        vf(
          'L’électricité est une découverte.',
          true,
          'Elle existait déjà avant que l’on apprenne à l’utiliser.',
          'Inventer ou découvrir',
        ),
        vf(
          'Un brevet protège une invention.',
          true,
          'Le brevet est un document qui protège une invention.',
          'Connaître le lexique de l’invention',
        ),
        unique(
          'Que se passe-t-il quand le soleil chauffe l’eau des mers ?',
          ['Elle s’évapore', 'Elle gèle', 'Elle disparaît pour toujours'],
          0,
          'L’eau s’évapore : c’est la première étape du cycle de l’eau.',
          'Expliquer un phénomène',
        ),
        unique(
          'Comment appelle-t-on les gouttes qui tombent des nuages ?',
          ['Les précipitations', 'Les évaporations', 'Les prototypes'],
          0,
          'Les gouttes qui tombent sont les précipitations.',
          'Expliquer un phénomène',
        ),
        unique(
          'Une expérience sert à…',
          ['vérifier une idée', 'protéger une invention', 'rendre meilleur'],
          0,
          'Une expérience est un essai pour vérifier une idée.',
          'Connaître le lexique de l’invention',
        ),
        vf(
          'On découvre ce qui n’existait pas avant.',
          false,
          'On invente ce qui n’existait pas ; on découvre ce qui existait déjà.',
          'Inventer ou découvrir',
        ),
        unique(
          'Perfectionner une invention, c’est…',
          ['la rendre meilleure', 'la copier', 'la cacher'],
          0,
          'Perfectionner veut dire rendre meilleur.',
          'Connaître le lexique de l’invention',
        ),
        unique(
          'Un texte informatif doit contenir…',
          ['des informations vraies et précises', 'ton avis personnel', 'seulement des questions'],
          0,
          'On donne des dates, des noms et des chiffres exacts.',
          'Écrire un texte informatif',
        ),
      ],
    },
  },
  'jeu-vrai-faux': {
    modele: 'vrai-faux-glisser.html',
    titre: 'Vrai ou faux : la langue des inventeurs',
    description:
      'Glisse chaque carte à droite si c’est vrai, à gauche si c’est faux : toute l’unité 3 en un jeu.',
    integre: false,
    contenu: {
      ...base(
        'Vrai ou faux : la langue des inventeurs',
        'Fais glisser la carte à droite si c’est vrai, à gauche si c’est faux.',
      ),
      melanger: true,
      questions: [
        {
          question: 'Dans « Il n’invente pas », la négation entoure le verbe.',
          reponse: true,
          explication: 'Ne … pas entoure le verbe conjugué.',
          competence: 'Former la négation',
        },
        {
          question: 'Devant une voyelle, « ne » devient « n’ ».',
          reponse: true,
          explication: 'Il n’invente pas.',
          competence: 'Former la négation',
        },
        {
          question: 'À l’impératif, « ranger » s’écrit « ranges » à la 2e personne.',
          reponse: false,
          explication: 'Au 1er groupe, pas de s : range.',
          competence: 'Conjuguer à l’impératif',
        },
        {
          question: 'On écrit « Penses-y ! » avec un s.',
          reponse: true,
          explication: 'Exception : on ajoute un s devant en et y.',
          competence: 'Conjuguer à l’impératif',
        },
        {
          question: '« Abeille » est un nom féminin qui se termine par -ille.',
          reponse: true,
          explication: 'Les noms féminins se terminent par -ille.',
          competence: 'Écrire -il / -ille',
        },
        {
          question: 'L’antonyme de « lisible » est « illisible ».',
          reponse: true,
          explication: 'Devant l, le préfixe est il-.',
          competence: 'Former un antonyme avec un préfixe',
        },
        {
          question: '« Car » exprime la conséquence.',
          reponse: false,
          explication: 'Car exprime la cause. Donc exprime la conséquence.',
          competence: 'Utiliser les mots de liaison',
        },
        {
          question: '« Grâce à » introduit une cause négative.',
          reponse: false,
          explication: 'Grâce à introduit une cause positive ; à cause de, une cause négative.',
          competence: 'Grâce à ou à cause de ?',
        },
        {
          question: 'On écrit « toutes les machines ».',
          reponse: true,
          explication: 'Machines est féminin pluriel : toutes.',
          competence: 'Accorder tout',
        },
        {
          question: '« Je jouerais » est au futur.',
          reponse: false,
          explication: 'Je jouerais est au conditionnel ; je jouerai est au futur.',
          competence: 'Distinguer futur et conditionnel',
        },
        {
          question: 'Un texte informatif donne l’avis personnel de l’auteur.',
          reponse: false,
          explication: 'Il donne des informations vraies et précises, sans avis.',
          competence: 'Écrire un texte informatif',
        },
        {
          question:
            'Le conditionnel présent se forme avec le radical du futur et les terminaisons de l’imparfait.',
          reponse: true,
          explication: 'Exemple : inventer + -ais = inventerais.',
          competence: 'Conjuguer au conditionnel',
        },
      ],
    },
  },
  'jeu-fusee-verbes': {
    modele: 'fusee-conjugaison.html',
    titre: 'La fusée des verbes : impératif et conditionnel',
    description:
      'Choisis la bonne terminaison : impératif et conditionnel présent, verbes de l’unité 3.',
    integre: false,
    contenu: {
      titre: 'La fusée des verbes',
      consigne:
        'Choisis la bonne terminaison : chaque bonne réponse fait monter la fusée vers sa planète.',
      matiere: MATIERE,
      niveau: NIVEAU,
      essais: 2,
      verbes: [
        {
          verbe: 'brancher',
          temps: 'impératif présent',
          formes: { tu: 'branch|e', nous: 'branch|ons', vous: 'branch|ez' },
          pieges: ['es'],
          explication:
            'À l’impératif, les verbes du 1er groupe n’ont pas de s à la 2e personne du singulier.',
        },
        {
          verbe: 'inventer',
          temps: 'conditionnel présent',
          formes: {
            je: 'inventer|ais',
            tu: 'inventer|ais',
            il: 'inventer|ait',
            nous: 'inventer|ions',
            vous: 'inventer|iez',
            elles: 'inventer|aient',
          },
          pieges: ['ai'],
          explication: 'Radical du futur + terminaisons de l’imparfait.',
        },
        {
          verbe: 'allumer',
          temps: 'impératif présent',
          formes: { tu: 'allum|e', nous: 'allum|ons', vous: 'allum|ez' },
          pieges: ['es'],
          explication: 'Allume ! Allumons ! Allumez !',
        },
        {
          verbe: 'réfléchir',
          temps: 'conditionnel présent',
          formes: {
            je: 'réfléchir|ais',
            tu: 'réfléchir|ais',
            elle: 'réfléchir|ait',
            nous: 'réfléchir|ions',
            vous: 'réfléchir|iez',
            ils: 'réfléchir|aient',
          },
          pieges: ['ai'],
          explication: 'Au 2e groupe : infinitif + ais, ais, ait, ions, iez, aient.',
        },
      ],
    },
  },
};

/** Activités incrustées dans chaque leçon (début du titre de la leçon → clés d'activités). */
export const ACTIVITES_PAR_LECON: Record<string, string[]> = {
  'Grammaire – La négation': ['negation-relier', 'negation-qcm'],
  'Conjugaison – L’impératif': ['imperatif-glisser', 'imperatif-fusee'],
  'Orthographe – Les mots en': ['orthographe-qcm', 'orthographe-glisser'],
  'Vocabulaire – Les antonymes': ['antonymes-relier', 'antonymes-vf'],
  'Écrire – Le texte informatif': ['informatif-glisser', 'informatif-oral'],
  'Grammaire – La cause': ['cause-glisser', 'cause-qcm'],
  'Conjugaison – Le conditionnel': ['conditionnel-fusee', 'conditionnel-qcm'],
  'Orthographe – tout': ['tout-qcm', 'tout-vf'],
  'Vocabulaire – Le lexique': ['lexique-relier', 'lexique-vf'],
  'Écrire – Le texte explicatif': ['explicatif-glisser', 'explicatif-oral'],
};

/** Jeux autonomes de la section 3 : une unité « Jeu – … » par jeu. */
export const JEUX_U3: { titreUnite: string; cle: string; intro: string }[] = [
  {
    titreUnite: 'Jeu – La course aux inventions',
    cle: 'jeu-plateau',
    intro:
      'Lance le dé et réponds juste pour avancer sur le plateau. Les questions reprennent toute l’unité : négation, impératif, orthographe, antonymes, cause, conditionnel, tout et lexique.',
  },
  {
    titreUnite: 'Jeu – Le grand quiz des inventeurs',
    cle: 'jeu-quiz',
    intro:
      'Réponds le plus vite possible : une bonne réponse à la suite fait grandir ta série. Inventeurs, cycle de l’eau et vocabulaire de l’invention.',
  },
  {
    titreUnite: 'Jeu – Vrai ou faux : la langue des inventeurs',
    cle: 'jeu-vrai-faux',
    intro:
      'Glisse chaque carte à droite si c’est vrai, à gauche si c’est faux. Douze affirmations sur la grammaire, l’orthographe et le vocabulaire de l’unité.',
  },
  {
    titreUnite: 'Jeu – La fusée des verbes',
    cle: 'jeu-fusee-verbes',
    intro:
      'Choisis la bonne terminaison : impératif et conditionnel présent. Chaque bonne réponse fait monter la fusée vers sa planète.',
  },
];
