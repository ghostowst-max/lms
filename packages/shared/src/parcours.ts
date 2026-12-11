import { z } from 'zod';

const uuid = z.string().uuid();

/** Réglages du parcours adaptatif d'un établissement (seuil, délais de révision, minimum de réponses). */
export const reglagesParcoursSchema = z
  .object({
    seuilMaitrise: z.number().min(0.5).max(0.95),
    delaisRevisionJours: z.array(z.number().int().min(1).max(365)).min(1).max(8),
    reponsesMin: z.number().int().min(1).max(10),
  })
  .refine((v) => v.delaisRevisionJours.every((d, i, t) => i === 0 || d > (t[i - 1] ?? 0)), {
    message: 'Les délais de révision doivent être croissants',
    path: ['delaisRevisionJours'],
  });
export type ReglagesParcoursInput = z.infer<typeof reglagesParcoursSchema>;

export const creerCompetenceParcoursSchema = z.object({
  matiereId: uuid,
  niveauId: uuid,
  code: z.string().trim().min(1).max(40),
  libelle: z.string().trim().min(1).max(200),
});

export const prerequisSchema = z.object({ prerequisIds: z.array(uuid).max(30) });

export const competencesCoursSchema = z.object({
  competences: z.array(z.object({ competenceId: uuid, indispensable: z.boolean() })).max(40),
});

export const ressourcesCompetenceSchema = z.object({
  leconIds: z.array(uuid).max(100),
  exerciceIds: z.array(uuid).max(200),
});

export const justificationSchema = z.object({
  justification: z.string().trim().min(10, 'Justification trop courte').max(500),
});

export const demarrerRemediationSchema = z.object({ competenceId: uuid });

/**
 * Alerte renvoyée avec la réponse d'un exercice quand l'élève accumule trop d'erreurs sur une
 * compétence : la lacune, l'ancien cours concerné (s'il existe) et l'éventuelle ressource de
 * révision déjà générée. L'élève décide : créer un cours de révision, voir ses lacunes, ou continuer.
 */
export interface AlerteLacune {
  competenceId: string;
  competence: string;
  matiere: string;
  niveau: string;
  /** Réussite récente sur la compétence, entre 0 et 1. */
  taux: number;
  ancienCours: { coursId: string; titre: string; niveau: string } | null;
  /** Ressource de révision déjà générée pour cet élève (à ouvrir plutôt que d'en recréer une). */
  ressourceId: string | null;
}
