/** Médailles et niveau d'apprentissage de l'élève (calculés par l'API, affichés par le web). */

export const MEDAILLES = [
  'lecons',
  'videos',
  'exercices',
  'activites',
  'devoirs',
  'serie',
  'temps',
] as const;
export type CleMedaille = (typeof MEDAILLES)[number];

export interface Medaille {
  cle: CleMedaille;
  /** 0 = pas encore gagnée, 1 = bronze, 2 = argent, 3 = or. */
  palier: 0 | 1 | 2 | 3;
  valeur: number;
  /** Seuil du palier suivant ; null quand l'or est atteint. */
  prochain: number | null;
}

export interface Recompenses {
  points: number;
  /** Niveau d'apprentissage, à partir de 1. */
  niveau: number;
  /** Points au début du niveau actuel. */
  seuilNiveau: number;
  /** Points du niveau suivant ; null au dernier niveau. */
  seuilSuivant: number | null;
  medailles: Medaille[];
}
