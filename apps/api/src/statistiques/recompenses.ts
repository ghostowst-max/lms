import { CleMedaille, Medaille, MEDAILLES, Recompenses } from '@lms/shared';

/**
 * Médailles et niveau d'un élève, à partir de ses totaux depuis le début (jamais d'une période) :
 * les valeurs ne font que croître, une médaille gagnée n'est donc pas retirée.
 */
export type TotauxEleve = Record<CleMedaille, number>;

export const REGLES_RECOMPENSES = {
  /** Seuils bronze, argent, or. */
  paliers: {
    lecons: [1, 5, 15],
    videos: [1, 5, 15],
    exercices: [5, 20, 50],
    activites: [10, 50, 150],
    devoirs: [1, 5, 10],
    /** Plus longue série de jours d'affilée. */
    serie: [3, 7, 14],
    /** Heures d'apprentissage. */
    temps: [1, 5, 20],
  } satisfies Record<CleMedaille, readonly [number, number, number]>,
  /** Points gagnés par unité (temps : par heure). La série ne donne pas de points. */
  points: {
    lecons: 20,
    videos: 10,
    exercices: 10,
    activites: 2,
    devoirs: 30,
    serie: 0,
    temps: 60,
  } satisfies Record<CleMedaille, number>,
  /** Points nécessaires pour les niveaux 1, 2, 3… */
  niveaux: [0, 100, 250, 500, 900, 1500, 2400],
} as const;

export function calculerRecompenses(totaux: TotauxEleve): Recompenses {
  const R = REGLES_RECOMPENSES;
  const medailles: Medaille[] = MEDAILLES.map((cle) => {
    const valeur = totaux[cle];
    const seuils: readonly number[] = R.paliers[cle];
    const palier = seuils.filter((s) => valeur >= s).length as Medaille['palier'];
    return { cle, palier, valeur: Math.floor(valeur * 10) / 10, prochain: seuils[palier] ?? null };
  });
  const points = Math.round(MEDAILLES.reduce((s, cle) => s + totaux[cle] * R.points[cle], 0));
  const niveau = R.niveaux.filter((s) => points >= s).length;
  return {
    points,
    niveau,
    seuilNiveau: R.niveaux[niveau - 1] ?? 0,
    seuilSuivant: R.niveaux[niveau] ?? null,
    medailles,
  };
}

/** Plus longue suite de jours consécutifs (dates AAAA-MM-JJ) et suite en cours. */
export function seriesDeJours(jours: Iterable<string>, aujourdHui: string) {
  const numeros = [...new Set(jours)]
    .map((j) => Math.round(Date.parse(`${j}T00:00:00Z`) / 86_400_000))
    .sort((a, b) => a - b);
  let record = 0;
  let courante = 0;
  numeros.forEach((n, i) => {
    courante = i > 0 && n - numeros[i - 1]! === 1 ? courante + 1 : 1;
    record = Math.max(record, courante);
  });
  // La suite reste « en cours » si le dernier jour actif est aujourd'hui ou hier.
  const dernier = numeros[numeros.length - 1];
  const jour = Math.round(Date.parse(`${aujourdHui}T00:00:00Z`) / 86_400_000);
  return { actuelle: dernier !== undefined && jour - dernier <= 1 ? courante : 0, record };
}
