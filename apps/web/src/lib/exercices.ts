import { TYPES_EXERCICE } from '@lms/shared';

export { TYPES_EXERCICE };

export interface ExerciceRow {
  id: string;
  titre: string;
  type: string;
  difficulte: string;
  tags: string[];
  statut: 'BROUILLON' | 'PUBLIE' | 'ARCHIVE';
  entrainement: boolean;
  auteurId: string;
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
