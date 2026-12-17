import { SceneActivite } from '@lms/shared';

/** Saisie d'une manche : champs simples et, pour les jeux « en tableau », des rangées de cases. */
export interface Manche {
  consigne: string;
  saisie: Record<string, string>;
  rangees: string[][];
}

export interface Champ {
  nom: string;
  lignes: boolean;
}

export interface Tableau {
  /** Nom de la liste dans les données du jeu. */
  liste: 'questions' | 'paires' | 'fioles' | 'colonnes';
  colonnes: { nom: string; max?: number }[];
  min: number;
  max: number;
}

export const TABLEAUX: Partial<Record<SceneActivite, Tableau>> = {
  rainette: {
    liste: 'questions',
    colonnes: [
      { nom: 'q', max: 90 },
      { nom: 'bonne', max: 16 },
      { nom: 'fausse1', max: 16 },
      { nom: 'fausse2', max: 16 },
    ],
    min: 1,
    max: 8,
  },
  poissons: {
    liste: 'questions',
    colonnes: [
      { nom: 'q', max: 90 },
      { nom: 'bonne', max: 16 },
      { nom: 'fausse1', max: 16 },
      { nom: 'fausse2Option', max: 16 },
      { nom: 'fausse3Option', max: 16 },
    ],
    min: 1,
    max: 8,
  },
  marmottes: {
    liste: 'paires',
    colonnes: [
      { nom: 'a', max: 22 },
      { nom: 'b', max: 14 },
    ],
    min: 2,
    max: 4,
  },
  potion: { liste: 'fioles', colonnes: [{ nom: 't', max: 10 }, { nom: 'v' }], min: 2, max: 6 },
  tours: { liste: 'colonnes', colonnes: [{ nom: 'nom', max: 12 }, { nom: 'n' }], min: 2, max: 4 },
};

/** Champs hors tableau (listes : une réponse par ligne). La pêche a sa propre mise en page. */
export const CHAMPS: Record<SceneActivite, Champ[]> = {
  rainette: [],
  marmottes: [{ nom: 'intrus', lignes: false }],
  peche: [],
  poissons: [],
  chenille: [
    { nom: 'bons', lignes: true },
    { nom: 'mauvais', lignes: true },
  ],
  train: [{ nom: 'wagons', lignes: true }],
  potion: [{ nom: 'but', lignes: false }],
  tours: [],
};

export const rangeeVide = (scene: SceneActivite): string[] =>
  TABLEAUX[scene]?.colonnes.map(() => '') ?? [];

export const mancheVide = (scene: SceneActivite): Manche => ({
  consigne: '',
  saisie: {},
  rangees: Array.from({ length: TABLEAUX[scene]?.min ?? 0 }, () => rangeeVide(scene)),
});

const lignes = (s = ''): string[] =>
  s
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

const nombre = (s: string): number => (s.trim() ? Number(s.replace(/\s/g, '')) : NaN);

/** Retire les rangées vides à la fin (les numéros des autres ne changent pas). */
function remplies(rangees: string[][]): string[][] {
  const r = rangees.map((x) => x.map((v) => v.trim()));
  while (r.length && r[r.length - 1]?.every((v) => !v)) r.pop();
  return r;
}

/** Transforme la saisie en données du jeu ; la validation est faite par le schéma partagé. */
export function versManche(scene: SceneActivite, consigne: string, m: Manche): object {
  const s = m.saisie;
  const rangees = remplies(m.rangees);
  switch (scene) {
    case 'rainette':
    case 'poissons':
      return {
        consigne,
        questions: rangees.map(([q = '', bonne = '', f1 = '', f2 = '', f3 = '']) => ({
          q,
          bonne,
          leurres: scene === 'poissons' ? [f1, ...[f2, f3].filter(Boolean)] : [f1, f2],
        })),
      };
    case 'marmottes':
      return {
        consigne,
        paires: rangees.map(([a = '', b = '']) => ({ a, b })),
        intrus: lignes(s['intrus']),
      };
    case 'peche': {
      const seaux = [1, 2, 3]
        .map((i) => ({ nom: (s[`seau${i}`] ?? '').trim(), liste: lignes(s[`liste${i}`]) }))
        .filter((x) => x.nom);
      return {
        consigne,
        seaux: seaux.map((x) => x.nom),
        poissons: seaux.flatMap((x, seau) => x.liste.map((t) => ({ t, seau }))),
      };
    }
    case 'chenille':
      return { consigne, bons: lignes(s['bons']), mauvais: lignes(s['mauvais']) };
    case 'train':
      return { consigne, wagons: lignes(s['wagons']) };
    case 'potion':
      return {
        consigne,
        but: nombre(s['but'] ?? ''),
        // Sans texte, la fiole affiche simplement sa valeur.
        fioles: rangees.map(([t = '', v = '']) => ({ t: t || v, v: nombre(v) })),
      };
    case 'tours':
      return { consigne, colonnes: rangees.map(([nom = '', n = '']) => ({ nom, n: nombre(n) })) };
  }
}

export interface Probleme {
  manche: number;
  ligne: number | null;
  champ: string;
  raison: 'empty' | 'long' | 'few' | 'many' | 'number' | 'custom';
  valeur: number;
  message: string;
}

interface Anomalie {
  code: string;
  path: (string | number)[];
  message: string;
  minimum?: number | bigint;
  maximum?: number | bigint;
  type?: string;
}

/** Traduit la première anomalie du schéma en « quelle manche, quelle ligne, quelle case ». */
export function expliquer(a: Anomalie): Probleme {
  const [, manche, liste, ...reste] = a.path;
  const ligne = typeof reste[0] === 'number' ? reste[0] + 1 : null;
  const cle = ligne === null ? reste[0] : reste[1];
  let champ = String(cle ?? liste ?? '');
  if (champ === 'leurres') champ = `fausse${Number(reste[2] ?? 0) + 1}`;
  // « bons », « wagons »… : l'indice désigne une ligne de la zone de texte.
  if (cle === undefined) champ = String(liste ?? '');
  const base = {
    manche: typeof manche === 'number' ? manche + 1 : 1,
    ligne,
    champ,
    message: a.message,
  };
  if (a.code === 'custom') return { ...base, raison: 'custom', valeur: 0 };
  if (a.code === 'too_small') {
    const min = Number(a.minimum ?? 0);
    if (a.type === 'string') return { ...base, raison: 'empty', valeur: min };
    if (a.type === 'array') return { ...base, raison: 'few', valeur: min };
    return { ...base, raison: 'number', valeur: min };
  }
  if (a.code === 'too_big') {
    const max = Number(a.maximum ?? 0);
    if (a.type === 'string') return { ...base, raison: 'long', valeur: max };
    if (a.type === 'array') return { ...base, raison: 'many', valeur: max };
    return { ...base, raison: 'number', valeur: max };
  }
  return { ...base, raison: 'number', valeur: 0 };
}
