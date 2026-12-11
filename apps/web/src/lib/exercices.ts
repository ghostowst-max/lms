import type { AlerteLacune } from '@lms/shared';
import type { ContenuExercice, ModeleExercice, PaletteId, ParametreVariante } from '@lms/shared';
import { TYPES_EXERCICE } from '@lms/shared';

export { TYPES_EXERCICE };

export interface ExerciceRow {
  id: string;
  titre: string;
  type: string;
  modele?: ModeleExercice;
  difficulte: string;
  tags: string[];
  statut: 'BROUILLON' | 'PUBLIE' | 'ARCHIVE';
  entrainement: boolean;
  auteurId: string;
  matiere: { nom: string; code: string };
  niveau: { nom: string };
  updatedAt: string;
}

export interface ExerciceDetail extends ExerciceRow {
  matiereId: string;
  niveauId: string;
  createdAt: string;
  competences: { id: string; code: string; libelle: string }[];
  emplacements: EmplacementExercice[];
  version: {
    id: string;
    numero: number;
    enonce: string;
    contenu: ContenuExercice;
    indices: string[];
    parametres: ParametreVariante[];
    explication: string | null;
    tentativesMax: number | null;
    dureeMaxSec: number | null;
  };
}

export interface EmplacementExercice {
  cours: { id: string; titre: string };
  section: { id: string; titre: string };
  sousSection: { id: string; titre: string };
  unite: { id: string; titre: string };
}

/** Bornes ISO : le dernier jour choisi est inclus, même lors d'un changement d'heure. */
export function bornesDates(params: URLSearchParams) {
  for (const [cle, inclure] of [
    ['depuis', false],
    ['jusqua', true],
  ] as const) {
    const valeur = params.get(cle);
    params.delete(cle);
    if (!valeur || !/^\d{4}-\d{2}-\d{2}$/.test(valeur)) continue;
    const date = new Date(`${valeur}T00:00:00`);
    if (!Number.isFinite(date.getTime())) continue;
    if (inclure) date.setDate(date.getDate() + 1);
    params.set(inclure ? 'avant' : 'depuis', date.toISOString());
  }
}

export interface Ref {
  id: string;
  nom: string;
}

/** Contenu envoye a l'eleve (sans bonnes reponses), selon le type. */
export interface Jeu {
  exerciceId: string;
  exerciceVersionId: string;
  devoirId: string | null;
  leconId?: string | null;
  titre: string;
  type: string;
  enonce: string;
  modele?: ModeleExercice;
  palette?: PaletteId;
  contenu: Record<string, unknown>;
  nbIndices: number;
  tentative: number;
  tentativesMax: number | null;
  dureeMaxSec: number | null;
}

export interface ResultatTrace {
  reponseId: string;
  doublon: boolean;
  resultat: { statut: 'CORRECT' | 'PARTIEL' | 'INCORRECT' | 'EN_ATTENTE'; score: number };
  tentative: number;
  explication: string | null;
  alerteLacune?: AlerteLacune | null;
}

/** Texte avec marqueurs [[id]] -> segments alternant texte et identifiants de trous. */
export function segmenterTrous(texte: string): { texte?: string; trou?: string }[] {
  const out: { texte?: string; trou?: string }[] = [];
  let reste = texte;
  for (;;) {
    const m = /\[\[([^\]]+)\]\]/.exec(reste);
    if (!m) break;
    if (m.index > 0) out.push({ texte: reste.slice(0, m.index) });
    out.push({ trou: m[1] });
    reste = reste.slice(m.index + m[0].length);
  }
  if (reste) out.push({ texte: reste });
  return out;
}

export const lignes = (s: string): string[] =>
  s
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
