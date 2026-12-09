import { z } from 'zod';
import { paletteSchema } from './palettes';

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

export const MODELES_EXERCICE = [
  'choix-unique',
  'choix-multiple',
  'relier-fleches',
  'glisser-deposer',
  'de-cartes',
  'reformuler-phrases',
  'expression-ecrite',
] as const;
export const modeleExerciceSchema = z.enum(MODELES_EXERCICE);
export type ModeleExercice = z.infer<typeof modeleExerciceSchema>;
export const TYPE_PAR_MODELE = {
  'choix-unique': 'QCM_UNIQUE',
  'choix-multiple': 'QCM_MULTIPLE',
  'relier-fleches': 'ASSOCIATION',
  'glisser-deposer': 'GLISSER_DEPOSER',
  'de-cartes': 'ASSOCIATION',
  'reformuler-phrases': 'CLASSEMENT',
  'expression-ecrite': 'OUVERTE',
} as const satisfies Record<ModeleExercice, TypeExercice>;

const modele = modeleExerciceSchema.optional();
const palette = paletteSchema.optional();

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
    modele,
    palette,
    options: z.array(z.object({ id, texte })).min(2).max(12),
    bonne: id,
  }),
  z.object({
    type: z.literal('QCM_MULTIPLE'),
    modele,
    palette,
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
    modele,
    palette,
    paires: z
      .array(z.object({ id, gauche: texte, droite: texte }))
      .min(2)
      .max(20),
  }),
  z.object({
    type: z.literal('GLISSER_DEPOSER'),
    modele,
    palette,
    zones: z.array(z.object({ id, texte })).min(2).max(12),
    elements: z
      .array(z.object({ id, texte, zoneId: id }))
      .min(1)
      .max(30),
  }),
  z.object({
    type: z.literal('CLASSEMENT'),
    modele,
    palette,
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
    modele,
    palette,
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
  /** Devoir dans lequel l'exercice est réalisé ; absent = entraînement libre. */
  devoirId: z.string().uuid().optional(),
  /** Leçon publiée dans laquelle l'exercice est incrusté (alternative au devoir). */
  leconId: z.string().uuid().optional(),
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

export const correctionStudioSchema = enregistrerTraceSchema.pick({
  exerciceVersionId: true,
  reponse: true,
  dureeMs: true,
});

// ---------------------------------------------------------------------------
// Exercices : création, recherche
// ---------------------------------------------------------------------------

/** Paramètre numérique d'une variante : `{nom}` est remplacé dans les textes de l'exercice. */
export const parametreVarianteSchema = z
  .object({
    nom: z.string().regex(/^[a-z][a-z0-9]{0,9}$/),
    min: z.number().finite(),
    max: z.number().finite(),
    entier: z.boolean().default(true),
  })
  .refine((p) => p.min <= p.max, { message: 'min doit être inférieur ou égal à max' });
export type ParametreVariante = z.infer<typeof parametreVarianteSchema>;

const tagSchema = z.string().trim().min(1).max(40);

export const exerciceBaseSchema = z.object({
  titre: z.string().trim().min(1).max(200),
  matiereId: z.string().uuid(),
  niveauId: z.string().uuid(),
  difficulte: difficulteSchema.default('MOYEN'),
  tags: z.array(tagSchema).max(20).default([]),
  competenceIds: z.array(z.string().uuid()).max(20).default([]),
  enonce: z.string().min(1).max(10000),
  contenu: contenuExerciceSchema,
  /** Indices progressifs, du plus discret au plus explicite. */
  indices: z.array(z.string().min(1).max(1000)).max(10).default([]),
  explication: z.string().max(5000).optional(),
  tentativesMax: z.number().int().min(1).max(100).nullable().default(null),
  dureeMaxSec: z
    .number()
    .int()
    .min(5)
    .max(4 * 3600)
    .nullable()
    .default(null),
  parametres: z.array(parametreVarianteSchema).max(8).default([]),
});
export const creerExerciceSchema = exerciceBaseSchema.extend({
  leconId: z.string().uuid().optional(),
});
export type CreerExerciceInput = z.infer<typeof creerExerciceSchema>;

export const generationExerciceIaSchema = z.object({
  modele: modeleExerciceSchema,
  sujet: z.string().trim().min(3).max(300),
  matiereId: z.string().uuid(),
  niveauId: z.string().uuid(),
  leconId: z.string().uuid().optional(),
  difficulte: difficulteSchema,
  langue: z.enum(['fr', 'en', 'ar']),
  consignes: z.string().trim().max(1000).optional(),
});

export const brouillonExerciceIaSchema = creerExerciceSchema.pick({
  titre: true,
  enonce: true,
  contenu: true,
  indices: true,
  explication: true,
});
export type BrouillonExerciceIa = z.infer<typeof brouillonExerciceIaSchema>;
/** Modifier = publier une nouvelle version (le type d'exercice ne change pas). */
export const modifierExerciceSchema = exerciceBaseSchema;

export const publierExerciceSchema = z.object({ entrainement: z.boolean().default(false) });

export const rechercheExercicesSchema = z.object({
  q: z.string().trim().max(100).optional(),
  tags: z
    .string()
    .max(400)
    .optional()
    .transform((v) =>
      v
        ? v
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        : [],
    ),
  matiereId: z.string().uuid().optional(),
  niveauId: z.string().uuid().optional(),
  competenceId: z.string().uuid().optional(),
  leconId: z.string().uuid().optional(),
  type: typeExerciceSchema.optional(),
  difficulte: difficulteSchema.optional(),
  statut: z.enum(['BROUILLON', 'PUBLIE', 'ARCHIVE']).optional(),
  entrainement: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  depuis: z.string().datetime().optional(),
  avant: z.string().datetime().optional(),
  tri: z.enum(['recent', 'ancien', 'titre']).default('recent'),
  mine: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const RESULTATS_HISTORIQUE = [...RESULTATS_TRACE, 'EVALUE'] as const;
export type ResultatHistorique = (typeof RESULTATS_HISTORIQUE)[number];

export const historiqueExerciceSchema = z.object({
  q: z.string().trim().max(100).optional(),
  resultat: z.enum([...RESULTATS_HISTORIQUE, 'ERREURS']).optional(),
  contexte: z.enum(['DEVOIR', 'LECON', 'ENTRAINEMENT']).optional(),
  depuis: z.string().datetime().optional(),
  avant: z.string().datetime().optional(),
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const historiqueDevoirSchema = historiqueExerciceSchema.omit({ contexte: true }).extend({
  exerciceId: z.string().uuid().optional(),
});

export interface TentativeExercice {
  id: string;
  exercice?: { id: string; titre: string };
  eleve: { prenom: string; nom: string } | null;
  resultat: ResultatHistorique;
  score: number | null;
  reponse: ReponseExercice | null;
  correction: Record<string, boolean> | null;
  sujet: { numero: number; enonce: string; contenu: ContenuExercice | null };
  tentative: number;
  dureeMs: number;
  indicesUtilises: number;
  repondueLe: string;
  horsDelai: boolean;
  evaluation: { points: number; sur: number | null; commentaire: string | null } | null;
  devoir: { id: string; titre: string; classe: string } | null;
  lecon: { id: string; titre: string; coursId: string } | null;
}

export interface HistoriqueExercice {
  items: TentativeExercice[];
  total: number;
  bilan: Record<ResultatHistorique, number>;
}

// ---------------------------------------------------------------------------
// Devoirs
// ---------------------------------------------------------------------------

export const creerDevoirSchema = z
  .object({
    titre: z.string().trim().min(1).max(200),
    consigne: z.string().max(5000).optional(),
    classeId: z.string().uuid(),
    matiereId: z.string().uuid(),
    ouvreLe: z.string().datetime(),
    fermeLe: z.string().datetime(),
    items: z
      .array(
        z.object({
          exerciceId: z.string().uuid(),
          points: z.number().positive().max(1000),
        }),
      )
      .min(1)
      .max(100)
      .refine((l) => new Set(l.map((i) => i.exerciceId)).size === l.length, {
        message: 'Un exercice ne peut apparaître qu’une fois',
      }),
  })
  .refine((d) => new Date(d.fermeLe) > new Date(d.ouvreLe), {
    message: 'La clôture doit suivre l’ouverture',
    path: ['fermeLe'],
  });
export type CreerDevoirInput = z.infer<typeof creerDevoirSchema>;

/** Après ouverture seuls le titre, la consigne et la clôture changent (le barème est figé). */
export const modifierDevoirSchema = z.object({
  titre: z.string().trim().min(1).max(200).optional(),
  consigne: z.string().max(5000).nullable().optional(),
  ouvreLe: z.string().datetime().optional(),
  fermeLe: z.string().datetime().optional(),
  items: creerDevoirSchema.innerType().shape.items.optional(),
});

export const evaluationManuelleSchema = z.object({
  points: z.number().min(0).max(1000),
  commentaire: z.string().trim().max(2000).optional(),
});
