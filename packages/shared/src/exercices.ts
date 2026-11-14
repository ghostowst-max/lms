import { z } from 'zod';

export const TYPES_EXERCICE = [
  'QCM_UNIQUE',
  'QCM_MULTIPLE',
  'VRAI_FAUX',
  'TEXTE_A_TROUS',
  'ASSOCIATION',
  'GLISSER_DEPOSER',
  'CLASSEMENT',
  'REPONSE_COURTE',
  'OUVERTE',
  'MATHS',
] as const;
export const typeExerciceSchema = z.enum(TYPES_EXERCICE);
export type TypeExercice = z.infer<typeof typeExerciceSchema>;

export const DIFFICULTES = ['FACILE', 'MOYEN', 'DIFFICILE'] as const;
export const difficulteSchema = z.enum(DIFFICULTES);

const id = z.string().min(1).max(64);
const texte = z.string().min(1).max(2000);

/**
 * Contenu d'un exercice, y compris les bonnes réponses. Ne doit JAMAIS être renvoyé tel quel
 * à un élève (voir la projection « élève » côté API).
 */
export const contenuExerciceSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('QCM_UNIQUE'),
    options: z.array(z.object({ id, texte })).min(2).max(12),
    bonne: id,
  }),
  z.object({
    type: z.literal('QCM_MULTIPLE'),
    options: z.array(z.object({ id, texte })).min(2).max(12),
    bonnes: z.array(id).min(1),
  }),
  z.object({ type: z.literal('VRAI_FAUX'), reponse: z.boolean() }),
  z.object({
    type: z.literal('TEXTE_A_TROUS'),
    /** Texte avec des marqueurs `[[idTrou]]`. */
    texte: z.string().min(1).max(5000),
    trous: z
      .array(
        z.object({
          id,
          acceptees: z.array(z.string().min(1).max(200)).min(1).max(20),
          sensibleCasse: z.boolean().default(false),
        }),
      )
      .min(1)
      .max(30),
  }),
  z.object({
    type: z.literal('ASSOCIATION'),
    paires: z
      .array(z.object({ id, gauche: texte, droite: texte }))
      .min(2)
      .max(20),
  }),
  z.object({
    type: z.literal('GLISSER_DEPOSER'),
    zones: z.array(z.object({ id, texte })).min(2).max(12),
    elements: z
      .array(z.object({ id, texte, zoneId: id }))
      .min(1)
      .max(30),
  }),
  z.object({
    type: z.literal('CLASSEMENT'),
    /** Liste dans le bon ordre. */
    elements: z.array(z.object({ id, texte })).min(2).max(20),
  }),
  z.object({
    type: z.literal('REPONSE_COURTE'),
    acceptees: z.array(z.string().min(1).max(200)).max(20).default([]),
    sensibleCasse: z.boolean().default(false),
    /** Réponse numérique : prioritaire sur `acceptees` si présente. */
    numerique: z.object({ valeur: z.number(), tolerance: z.number().min(0).default(0) }).optional(),
  }),
  z.object({
    type: z.literal('OUVERTE'),
    criteres: z.array(z.string().min(1).max(500)).max(20).default([]),
  }),
  z.object({
    type: z.literal('MATHS'),
    /** Expression attendue, ex. « 2*(x+1) ». */
    attendue: z.string().min(1).max(200),
    /** EQUIVALENT : même fonction des variables ; VALEUR : même nombre (sans variable). */
    mode: z.enum(['EQUIVALENT', 'VALEUR']).default('EQUIVALENT'),
    variables: z
      .array(z.string().regex(/^[a-z]$/))
      .max(4)
      .default(['x']),
    tolerance: z.number().min(0).default(1e-9),
  }),
]);
export type ContenuExercice = z.infer<typeof contenuExerciceSchema>;

/** Réponse d'un élève, selon le type. */
export const reponseExerciceSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('QCM_UNIQUE'), choix: id }),
  z.object({ type: z.literal('QCM_MULTIPLE'), choix: z.array(id).max(12) }),
  z.object({ type: z.literal('VRAI_FAUX'), valeur: z.boolean() }),
  z.object({
    type: z.literal('TEXTE_A_TROUS'),
    trous: z.record(id, z.string().max(200)),
  }),
  /** Pour chaque paire (par id de la ligne de gauche), id de la paire dont la droite est choisie. */
  z.object({ type: z.literal('ASSOCIATION'), liens: z.record(id, id) }),
  /** Pour chaque élément, id de la zone choisie. */
  z.object({ type: z.literal('GLISSER_DEPOSER'), placements: z.record(id, id) }),
  z.object({ type: z.literal('CLASSEMENT'), ordre: z.array(id).max(20) }),
  z.object({ type: z.literal('REPONSE_COURTE'), texte: z.string().max(500) }),
  z.object({ type: z.literal('OUVERTE'), texte: z.string().max(20000) }),
  z.object({ type: z.literal('MATHS'), formule: z.string().max(200) }),
]);
export type ReponseExercice = z.infer<typeof reponseExerciceSchema>;

export const RESULTATS_TRACE = ['CORRECT', 'PARTIEL', 'INCORRECT', 'EN_ATTENTE'] as const;
export type ResultatTrace = (typeof RESULTATS_TRACE)[number];

export interface ResultatCorrection {
  statut: ResultatTrace;
  /** Entre 0 et 1. 0 tant que la correction est en attente. */
  score: number;
  /** Détail par élément (trou, paire, option…), pour l'explication après réponse. */
  details?: Record<string, boolean>;
}

/** Envoi d'une réponse d'élève. Le résultat est TOUJOURS recalculé par le serveur. */
export const enregistrerTraceSchema = z.object({
  /** Identifiant de réponse généré par le client : sert de clé d'idempotence. */
  reponseId: z.string().uuid(),
  exerciceId: z.string().uuid(),
  /** Version affichée à l'élève (important pour une réponse donnée hors ligne). */
  exerciceVersionId: z.string().uuid(),
  reponse: reponseExerciceSchema,
  dureeMs: z
    .number()
    .int()
    .min(0)
    .max(24 * 3600 * 1000),
  indicesUtilises: z.number().int().min(0).max(50).default(0),
  /** Horodatage côté appareil. */
  repondueLe: z.string().datetime(),
  deviceId: z.string().max(100).optional(),
});
export type EnregistrerTraceInput = z.infer<typeof enregistrerTraceSchema>;
