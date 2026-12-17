import type { NoeudDoc } from '@lms/shared';

/**
 * Cours « Les angles » en leçon « cahier » : chaque page est séparée par un saut de page, l'élève
 * tourne les pages au lieu de faire défiler. Une page tient en une quinzaine de lignes.
 * Syntaxe des textes : **gras**, //italique//.
 */

type Marque = { type: 'bold' | 'italic' };

function inline(texte: string): NoeudDoc[] {
  const noeuds: NoeudDoc[] = [];
  const re = /\*\*(.+?)\*\*|\/\/(.+?)\/\//g;
  let dernier = 0;
  for (let m = re.exec(texte); m; m = re.exec(texte)) {
    if (m.index > dernier) noeuds.push({ type: 'text', text: texte.slice(dernier, m.index) });
    const marque: Marque = m[1] ? { type: 'bold' } : { type: 'italic' };
    noeuds.push({ type: 'text', text: (m[1] ?? m[2]) as string, marks: [marque] });
    dernier = m.index + m[0].length;
  }
  if (dernier < texte.length) noeuds.push({ type: 'text', text: texte.slice(dernier) });
  return noeuds;
}

const p = (t: string): NoeudDoc => ({ type: 'paragraph', content: inline(t) });
const h2 = (t: string): NoeudDoc => ({
  type: 'heading',
  attrs: { level: 2 },
  content: inline(t),
});
const h3 = (t: string): NoeudDoc => ({
  type: 'heading',
  attrs: { level: 3 },
  content: inline(t),
});
const item = (t: string): NoeudDoc => ({ type: 'listItem', content: [p(t)] });
const puces = (...t: string[]): NoeudDoc => ({ type: 'bulletList', content: t.map(item) });
const numeros = (...t: string[]): NoeudDoc => ({ type: 'orderedList', content: t.map(item) });
const note = (t: string): NoeudDoc => ({ type: 'blockquote', content: [p(t)] });
const formule = (latex: string): NoeudDoc => ({ type: 'math', attrs: { latex, display: true } });
const saut: NoeudDoc = { type: 'saut' };
const cellule = (type: 'tableHeader' | 'tableCell', t: string): NoeudDoc => ({
  type,
  content: [p(t)],
});
const ligne = (type: 'tableHeader' | 'tableCell', ...t: string[]): NoeudDoc => ({
  type: 'tableRow',
  content: t.map((x) => cellule(type, x)),
});

export const TITRE_CAHIER_ANGLES = 'Les angles — mon cahier';
export const TITRE_LECON_CAHIER_ANGLES = 'Les angles';
export const ETIQUETTE_EXERCICES_CAHIER = 'cahier-angles';

/** Exercices de la banque, faits directement sur les pages du cahier. */
export interface ExerciceCahier {
  cle: 'qcm' | 'trous' | 'courte' | 'relier' | 'depot';
  titre: string;
  type: 'QCM_UNIQUE' | 'TEXTE_A_TROUS' | 'REPONSE_COURTE' | 'ASSOCIATION' | 'GLISSER_DEPOSER';
  enonce: string;
  contenu: Record<string, unknown>;
  indices: string[];
  explication: string;
}

export const EXERCICES_CAHIER_ANGLES: ExerciceCahier[] = [
  {
    cle: 'qcm',
    titre: 'Angles : aigu, droit ou obtus ?',
    type: 'QCM_UNIQUE',
    enonce: 'Un angle mesure 72°. De quel type est-il ?',
    contenu: {
      type: 'QCM_UNIQUE',
      options: [
        { id: 'a', texte: 'Un angle aigu' },
        { id: 'b', texte: 'Un angle droit' },
        { id: 'c', texte: 'Un angle obtus' },
        { id: 'd', texte: 'Un angle plat' },
      ],
      bonne: 'a',
    },
    indices: ['Compare 72° à 90°.'],
    explication: '72° est plus petit que 90° : c’est un angle aigu.',
  },
  {
    cle: 'trous',
    titre: 'Angles : je complète',
    type: 'TEXTE_A_TROUS',
    enonce: 'Complète les phrases avec les bons mots ou le bon nombre.',
    contenu: {
      type: 'TEXTE_A_TROUS',
      texte:
        'Un angle [[a]] mesure exactement 90°. Un angle [[b]] mesure moins de 90°. Un angle obtus mesure plus de [[c]]°.',
      trous: [
        { id: 'a', acceptees: ['droit'], sensibleCasse: false },
        { id: 'b', acceptees: ['aigu'], sensibleCasse: false },
        { id: 'c', acceptees: ['90'], sensibleCasse: false },
      ],
    },
    indices: ['Les mots à trouver : droit, aigu. Le nombre est celui de l’angle droit.'],
    explication: 'Droit = 90°, aigu = moins de 90°, obtus = plus de 90°.',
  },
  {
    cle: 'courte',
    titre: 'Angles : j’additionne',
    type: 'REPONSE_COURTE',
    enonce:
      'Les angles AOB et BOC se suivent. AOB mesure 35° et BOC mesure 55°.\nCombien mesure l’angle AOC ? (écris seulement le nombre de degrés)',
    contenu: {
      type: 'REPONSE_COURTE',
      acceptees: ['90'],
      sensibleCasse: false,
      numerique: { valeur: 90, tolerance: 0 },
    },
    indices: ['Additionne les deux mesures.'],
    explication: '35° + 55° = 90° : l’angle AOC est un angle droit.',
  },
  {
    cle: 'relier',
    titre: 'Angles : je relie',
    type: 'ASSOCIATION',
    enonce: 'Relie chaque mesure au type d’angle qui lui correspond.',
    contenu: {
      type: 'ASSOCIATION',
      modele: 'relier-fleches',
      paires: [
        { id: 'p1', gauche: '30°', droite: 'aigu' },
        { id: 'p2', gauche: '90°', droite: 'droit' },
        { id: 'p3', gauche: '120°', droite: 'obtus' },
        { id: 'p4', gauche: '180°', droite: 'plat' },
      ],
    },
    indices: ['Moins de 90° : aigu. Entre 90° et 180° : obtus.'],
    explication: '30° est aigu, 90° est droit, 120° est obtus et 180° est plat.',
  },
  {
    cle: 'depot',
    titre: 'Angles : je range',
    type: 'GLISSER_DEPOSER',
    enonce: 'Glisse chaque mesure dans la bonne boîte.',
    contenu: {
      type: 'GLISSER_DEPOSER',
      modele: 'glisser-deposer',
      zones: [
        { id: 'z1', texte: 'Angle aigu' },
        { id: 'z2', texte: 'Angle droit' },
        { id: 'z3', texte: 'Angle obtus' },
      ],
      elements: [
        { id: 'e1', texte: '25°', zoneId: 'z1' },
        { id: 'e2', texte: '89°', zoneId: 'z1' },
        { id: 'e3', texte: '90°', zoneId: 'z2' },
        { id: 'e4', texte: '120°', zoneId: 'z3' },
        { id: 'e5', texte: '175°', zoneId: 'z3' },
      ],
    },
    indices: ['Compare chaque mesure à 90°.'],
    explication: 'Aigu : moins de 90°. Droit : 90°. Obtus : entre 90° et 180°.',
  },
];

/** Jeux (moteur glisser-déposer) joués sur les pages du cahier. */
export interface JeuCahier {
  cle: 'peche' | 'train';
  titre: string;
  donnees: Record<string, unknown>;
}
const poissons = (...seaux: string[][]) =>
  seaux.flatMap((textes, seau) => textes.map((t) => ({ t, seau })));

export const JEUX_CAHIER_ANGLES: JeuCahier[] = [
  {
    cle: 'peche',
    titre: 'Moustache trie les angles',
    donnees: {
      scene: 'peche',
      titre: 'Moustache trie les angles',
      accueil: 'Fais glisser chaque poisson dans le bon seau !',
      manches: [
        {
          consigne: 'Aigu, droit ou obtus ?',
          seaux: ['Aigu', 'Droit', 'Obtus'],
          poissons: poissons(['25°', '47°', '89°'], ['90°'], ['91°', '120°', '175°']),
        },
        {
          consigne: 'Compare à 90°',
          seaux: ['Moins de 90°', 'Plus de 90°'],
          poissons: poissons(['10°', '60°', '85°'], ['95°', '135°', '170°']),
        },
        {
          consigne: 'Le bon nom pour chaque mesure',
          seaux: ['Aigu', 'Obtus', 'Plat'],
          poissons: poissons(['5°', '33°'], ['100°', '150°'], ['180°']),
        },
      ],
    },
  },
  {
    cle: 'train',
    titre: 'Le train des angles',
    donnees: {
      scene: 'train',
      titre: 'Le train des angles',
      accueil: 'Accroche les wagons du plus petit angle au plus grand !',
      manches: [
        { consigne: 'Du plus petit au plus grand', wagons: ['15°', '48°', '90°', '133°'] },
        { consigne: 'Du plus petit au plus grand', wagons: ['30°', '75°', '100°', '150°', '180°'] },
        { consigne: 'Du plus petit au plus grand', wagons: ['8°', '45°', '89°', '91°', '135°'] },
      ],
    },
  },
];

type Ref = { id: string; titre: string };
const exercice = (r: Ref): NoeudDoc => ({
  type: 'exercice',
  attrs: { exerciceId: r.id, titre: r.titre },
});
const activite = (r: Ref): NoeudDoc => ({
  type: 'activite',
  attrs: { jeuId: r.id, titre: r.titre },
});

/** Document du cahier, une fois les exercices et les jeux créés (leurs identifiants sont connus). */
export function construireCahierAngles(
  ex: Record<ExerciceCahier['cle'], Ref>,
  jeux: Record<JeuCahier['cle'], Ref>,
): NoeudDoc {
  return {
    type: 'doc',
    content: [
      // 1 — page de titre
      h2('Les angles'),
      p('Mon cahier de géométrie'),
      p('Reconnaître, nommer, mesurer et additionner des angles.'),
      saut,
      // 2
      h2('Qu’est-ce qu’un angle ?'),
      p('Deux **demi-droites** qui partent du même point forment un **angle**.'),
      puces(
        'Le point de départ s’appelle le **sommet**.',
        'Les deux demi-droites sont les **côtés** de l’angle.',
      ),
      p('Plus les côtés sont écartés, plus l’angle est **grand**.'),
      note('La longueur des côtés ne change rien à la taille d’un angle.'),
      saut,
      // 3
      h2('Nommer un angle'),
      p('On nomme un angle avec **trois lettres**, avec le sommet au milieu.'),
      formule('\\widehat{ABC}'),
      p('Ici, le sommet est le point **B**. On lit : « angle A B C ».'),
      note('Le sommet s’écrit toujours au milieu !'),
      saut,
      // 4
      h2('Les angles particuliers'),
      puces(
        'L’angle **nul** mesure 0°.',
        'L’angle **aigu** mesure moins de 90°.',
        'L’angle **droit** mesure exactement 90°.',
        'L’angle **obtus** mesure entre 90° et 180°.',
        'L’angle **plat** mesure exactement 180°.',
      ),
      p('Un angle droit se marque avec un petit carré dans le dessin.'),
      saut,
      // 5
      h2('Je compare'),
      {
        type: 'table',
        content: [
          ligne('tableHeader', 'Angle', 'Mesure', 'Exemple'),
          ligne('tableCell', 'Aigu', 'moins de 90°', 'pointe d’un crayon'),
          ligne('tableCell', 'Droit', '90°', 'coin de cette page'),
          ligne('tableCell', 'Obtus', 'de 90° à 180°', 'porte très ouverte'),
          ligne('tableCell', 'Plat', '180°', 'une ligne droite'),
        ],
      },
      p(' '),
      p('Astuce : un angle droit est **ni aigu, ni obtus**.'),
      saut,
      // 6 — exercice 1 (choix)
      h2('Exercice 1'),
      p('Coche la bonne réponse.'),
      exercice(ex.qcm),
      saut,
      // 7
      h2('Le rapporteur'),
      p('Le **rapporteur** sert à mesurer un angle en **degrés**.'),
      numeros(
        'Pose le centre sur le **sommet**.',
        'Aligne le **zéro** avec un côté.',
        'Lis le nombre où passe l’autre côté.',
        'Vérifie : un angle aigu mesure moins de 90°.',
      ),
      saut,
      // 8
      h3('Exemple : mesurer ABC'),
      p('Je pose le rapporteur sur le sommet B et j’aligne le zéro avec [BA).'),
      p('L’autre côté [BC) passe sur la graduation **50**.'),
      formule('\\widehat{ABC} = 50^\\circ'),
      p('50° est plus petit que 90° : c’est un angle **aigu**.'),
      saut,
      // 9 — exercice 2 (texte à trous)
      h2('Exercice 2'),
      p('Écris les mots qui manquent.'),
      exercice(ex.trous),
      saut,
      // 10 — jeu 1
      h2('Jeu : trie les angles'),
      activite(jeux.peche),
      saut,
      // 11
      h2('Additionner des angles'),
      p('Deux angles qui se suivent, avec le même sommet, s’additionnent.'),
      formule('\\widehat{AOB} + \\widehat{BOC} = \\widehat{AOC}'),
      p('Si l’angle AOB mesure 35° et l’angle BOC mesure 55° :'),
      formule('35^\\circ + 55^\\circ = 90^\\circ'),
      p('L’angle AOC est un angle **droit**.'),
      saut,
      // 12 — exercice 3 (réponse courte)
      h2('Exercice 3'),
      p('Calcule, puis écris ta réponse.'),
      exercice(ex.courte),
      saut,
      // 13 — exercice 4 (association)
      h2('Exercice 4'),
      p('Relie chaque mesure à son type d’angle avec une flèche.'),
      exercice(ex.relier),
      saut,
      // 14 — jeu 2
      h2('Jeu : le train'),
      activite(jeux.train),
      saut,
      // 15 — exercice 5 (glisser-déposer)
      h2('Exercice 5'),
      p('Glisse chaque mesure dans la bonne boîte.'),
      exercice(ex.depot),
      saut,
      // 16
      h2('Les pièges à éviter'),
      puces(
        'Lire la **mauvaise échelle** du rapporteur.',
        'Oublier de poser le centre sur le **sommet**.',
        'Mesurer avec les côtés trop **courts** : prolonge-les au crayon.',
        'Écrire le sommet au **début** du nom de l’angle.',
      ),
      note('Avant de répondre, demande-toi : aigu ou obtus ?'),
      saut,
      // 17
      h2('Je retiens'),
      puces(
        'Un angle a **un sommet** et **deux côtés**.',
        'On le mesure en **degrés** avec un rapporteur.',
        'Aigu < 90° ; droit = 90° ; obtus > 90° ; plat = 180°.',
        'Deux angles qui se suivent **s’additionnent**.',
      ),
      p('Bravo, tu connais les angles !'),
    ],
  };
}
