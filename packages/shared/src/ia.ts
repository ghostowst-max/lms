import { z } from 'zod';

/**
 * Atelier IA (personnel) : correction d'une réponse ouverte et génération de QCM.
 * Mêmes bornes que le service Python (`apps/ai/app/taches.py`), revérifiées là-bas.
 */
export const correctionIaSchema = z.object({
  consigne: z.string().trim().min(3).max(2000),
  attendu: z.string().trim().max(2000).optional(),
  reponse: z.string().max(4000),
  bareme: z.number().int().min(1).max(20).default(10),
  niveau: z.string().trim().max(40).optional(),
});
export type CorrectionIaEntree = z.input<typeof correctionIaSchema>;

export const generationIaSchema = z.object({
  sujet: z.string().trim().min(3).max(300),
  niveau: z.string().trim().min(1).max(40).default('6e'),
  nombre: z.number().int().min(1).max(10).default(5),
});
export type GenerationIaEntree = z.input<typeof generationIaSchema>;

export interface CorrectionIa {
  note: number;
  appreciation: string;
  points_forts: string[];
  a_ameliorer: string[];
  conseil: string;
}
export interface QuestionQcmIa {
  notion?: string;
  enonce: string;
  options: string[];
  bonne: number;
  explication: string;
}

/** QCM produit par l'IA (et éventuellement relu par l'enseignant) transformé en devoir. */
export const devoirQcmIaSchema = z.object({
  titre: z.string().trim().min(1).max(200),
  consigne: z.string().trim().max(5000).optional(),
  classeId: z.string().uuid(),
  matiereId: z.string().uuid(),
  fermeLe: z.string().datetime(),
  questions: z
    .array(
      z.object({
        notion: z.string().trim().max(120).optional(),
        enonce: z.string().trim().min(1).max(2000),
        options: z.array(z.string().trim().min(1).max(500)).length(4),
        bonne: z.number().int().min(0).max(3),
        explication: z.string().trim().max(2000).default(''),
      }),
    )
    .min(1)
    .max(20),
});
export type DevoirQcmIaEntree = z.input<typeof devoirQcmIaSchema>;

export interface RemarquesIa {
  bilan: string;
  points_forts: string[];
  a_travailler: string[];
  conseils: string[];
  par_question: { numero: number; remarque: string }[];
}

/** Rédaction d'une leçon par l'IA (insérée dans l'éditeur, en brouillon, à relire). */
export const DUREES_LECON_IA = ['courte', 'moyenne', 'longue'] as const;
export const leconIaSchema = z.object({
  sujet: z.string().trim().min(3).max(300),
  niveau: z.string().trim().min(1).max(40),
  matiere: z.string().trim().max(100).optional(),
  duree: z.enum(DUREES_LECON_IA).default('moyenne'),
  consignes: z.string().trim().max(1000).optional(),
});
export type LeconIaEntree = z.input<typeof leconIaSchema>;

// ---------------------------------------------------------------------------
// Moteur d'adaptation
// ---------------------------------------------------------------------------

export const NIVEAUX_MAITRISE = ['A_REVOIR', 'EN_COURS', 'MAITRISE'] as const;
export type NiveauMaitrise = (typeof NIVEAUX_MAITRISE)[number];

/** Maîtrise d'une notion par un élève (calculée à partir de ses réponses). */
export interface MaitriseNotion {
  notion: string;
  matiere: string;
  /** 0 à 1, réponses récentes plus lourdes. */
  maitrise: number;
  niveau: NiveauMaitrise;
  reponses: number;
  derniere: string;
}

export const remediationSchema = z.object({ notion: z.string().trim().min(2).max(120) });

export interface RemediationIa {
  explication: string;
  astuce: string;
  questions: QuestionQcmIa[];
}

/** Contenu existant de la plateforme recommandé pour retravailler une notion. */
export interface RecommandationContenu {
  type: 'LECON' | 'EXERCICE' | 'ACTIVITE';
  id: string;
  titre: string;
  /** Titre du cours (ou null pour un exercice d'entraînement libre). */
  contexte: string | null;
  coursId?: string;
  leconId?: string | null;
  exerciceId?: string;
  jeuId?: string;
  /** 0-1 : 1 = étiquette `notion:` identique, sinon ressemblance des titres. */
  pertinence: number;
  /** Leçon déjà terminée ou exercice déjà réussi à la dernière tentative. */
  deja: boolean;
  /** Exercice : résultat de la dernière tentative (null = jamais fait). */
  dernier?: string | null;
}

export interface RecommandationsNotion {
  notion: string;
  matiere: string;
  contenus: RecommandationContenu[];
}

/** Entraînement oral : modes et langues proposés. */
export const MODES_ORAL = ['CONVERSATION', 'LECTURE'] as const;
export const LANGUES_ORAL = ['fr', 'en', 'ar'] as const;
export type ModeOral = (typeof MODES_ORAL)[number];
export type LangueOral = (typeof LANGUES_ORAL)[number];
/** Durée maximale d'un enregistrement (le navigateur coupe au-delà). */
export const ORAL_DUREE_MAX_S = 60;

/**
 * Un tour de parole de l'élève : audio en base64 (≈ 1 Mo au plus une fois décodé) + contexte. Le
 * corps JSON reste sous la limite de 1 Mo de l'API pour une minute d'Opus à 64 kbit/s environ.
 */
export const oralSchema = z
  .object({
    mode: z.enum(MODES_ORAL),
    langue: z.enum(LANGUES_ORAL),
    audio: z
      .string()
      .min(10)
      .max(1_000_000)
      .regex(/^[A-Za-z0-9+/]+={0,2}$/),
    mime: z
      .string()
      .max(60)
      .regex(/^audio\/[a-z0-9.+-]+(;\s*codecs=[a-z0-9.,"-]+)?$/i),
    sujet: z.string().trim().max(200).optional(),
    texte: z.string().trim().max(2000).optional(),
    historique: z
      .array(z.object({ role: z.enum(['eleve', 'ia']), texte: z.string().max(1000) }))
      .max(12)
      .default([]),
  })
  .refine((o) => o.mode !== 'LECTURE' || !!o.texte, {
    message: 'Texte à lire obligatoire',
    path: ['texte'],
  });

export interface OralIa {
  transcription: string;
  comprise: boolean;
  reponse: string;
  remarque_langue: string;
  score_lecture: number | null;
  passages_oublies: string[];
  mots_a_travailler: string[];
  conseil_lecture: string;
}

// ---------------------------------------------------------------------------
// Création d'un cours complet par l'IA (formulaire de l'enseignant)
// ---------------------------------------------------------------------------

/** Types de données d'un jeu IA (ce que l'IA écrit). */
export const TYPES_JEU_IA = ['quiz', 'paires', 'suites'] as const;
export type TypeJeuIa = (typeof TYPES_JEU_IA)[number];

/** Gabarits de jeux (prisma/jeux-ia), chacun pour un type de données. */
export const GABARITS_JEU_IA = {
  fusee: 'quiz',
  peche: 'quiz',
  marmottes: 'quiz',
  cartes: 'paires',
  mare: 'suites',
  chenille: 'suites',
} as const satisfies Record<string, TypeJeuIa>;
export type GabaritJeuIa = keyof typeof GABARITS_JEU_IA;
export const LISTE_GABARITS_JEU_IA = Object.keys(GABARITS_JEU_IA) as GabaritJeuIa[];
const gabaritOuAuto = z.enum([
  ...(LISTE_GABARITS_JEU_IA as [GabaritJeuIa, ...GabaritJeuIa[]]),
  'auto',
]);
export type ChoixJeuIa = z.infer<typeof gabaritOuAuto>;

const texteCourt = (max: number) => z.string().trim().min(1).max(max);

export const planCoursIaSchema = z.object({
  sujet: z.string().trim().min(3).max(300),
  matiereId: z.string().uuid(),
  niveauId: z.string().uuid(),
  sections: z.number().int().min(1).max(4).default(2),
  notions: z.number().int().min(1).max(4).default(2),
  consignes: z.string().trim().max(1000).optional(),
});
export type PlanCoursIaEntree = z.input<typeof planCoursIaSchema>;

export const planCoursSchema = z.object({
  titre: texteCourt(200),
  description: z.string().trim().max(500).default(''),
  sections: z
    .array(
      z.object({
        titre: texteCourt(200),
        notions: z
          .array(
            z.object({ titre: texteCourt(120), objectif: z.string().trim().max(300).default('') }),
          )
          .min(1)
          .max(6),
      }),
    )
    .min(1)
    .max(6),
});
export type PlanCoursIa = z.infer<typeof planCoursSchema>;

export const creerCoursIaSchema = z.object({
  plan: planCoursSchema,
  matiereId: z.string().uuid(),
  niveauId: z.string().uuid(),
  /** Gabarit choisi, « auto » (l'IA choisit d'après le contenu) ou null (pas de jeu). */
  jeu: gabaritOuAuto.nullable().default('auto'),
});

/** Modèles d'exercice de la leçon « Exercices » : banque d'exercices ou activité sur modèle. */
export const MODELES_EXERCICE_IA = ['banque', 'qcm', 'quiz-chrono', 'relier', 'glisser'] as const;
export type ModeleExerciceIa = (typeof MODELES_EXERCICE_IA)[number];

export const exercicesLeconIaSchema = z.object({
  /** `banque` = QCM publiés dans la banque d'exercices ; sinon activité interactive sur modèle. */
  modele: z.enum(MODELES_EXERCICE_IA).default('banque'),
  notion: texteCourt(120),
  objectif: z.string().trim().max(300).default(''),
  niveau: texteCourt(40),
  nombre: z.number().int().min(2).max(8).default(4),
});

export const jeuCoursIaSchema = z.object({
  gabarit: gabaritOuAuto,
  sujet: texteCourt(300),
  niveau: texteCourt(40),
  notions: z.array(texteCourt(120)).max(12).default([]),
  /** Leçon où insérer le jeu (activité) ; sinon il est seulement ajouté au cours. */
  leconId: z.string().uuid().optional(),
});

export const redigerLeconIaSchema = z.object({
  sujet: texteCourt(300),
  niveau: texteCourt(40),
  matiere: z.string().trim().max(100).optional(),
  duree: z.enum(['courte', 'moyenne', 'longue']).default('moyenne'),
});

/** Étape de génération renvoyée après la création de la structure du cours. */
export interface EtapeCoursIa {
  type: 'lecon' | 'exercices' | 'jeu';
  leconId: string;
  titre: string;
  notion?: string;
  objectif?: string;
}
