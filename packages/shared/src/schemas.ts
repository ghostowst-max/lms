import { z } from 'zod';
import { PASSWORD_MIN_LENGTH, ROLES } from './constants';

export const roleSchema = z.enum(ROLES);

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Au moins ${PASSWORD_MIN_LENGTH} caractères`)
  .max(128)
  .regex(/[a-z]/, 'Une minuscule requise')
  .regex(/[A-Z]/, 'Une majuscule requise')
  .regex(/[0-9]/, 'Un chiffre requis');

export const loginSchema = z.object({
  email: z
    .string()
    .email()
    .max(254)
    .transform((v) => v.toLowerCase()),
  password: z.string().min(1).max(128),
  totpCode: z
    .string()
    .regex(/^\d{6}$/)
    .optional(),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .email()
    .max(254)
    .transform((v) => v.toLowerCase()),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(20).max(256),
  password: passwordSchema,
});

export const totpVerifySchema = z.object({ code: z.string().regex(/^\d{6}$/) });

export const createLevelSchema = z.object({
  nom: z.string().trim().min(1).max(80),
  ordre: z.number().int().min(0).max(100),
});

export const createClassSchema = z.object({
  nom: z.string().trim().min(1).max(80),
  niveauId: z.string().uuid(),
  anneeScolaire: z.string().regex(/^\d{4}-\d{4}$/),
});

export const createGroupSchema = z.object({
  nom: z.string().trim().min(1).max(80),
  classeId: z.string().uuid(),
});

export const createSubjectSchema = z.object({
  nom: z.string().trim().min(1).max(80),
  code: z
    .string()
    .trim()
    .min(1)
    .max(20)
    .regex(/^[A-Z0-9_]+$/),
});

export const createCompetenceSchema = z.object({
  code: z.string().trim().min(1).max(40),
  libelle: z.string().trim().min(1).max(300),
  matiereId: z.string().uuid(),
  niveauId: z.string().uuid(),
  parentId: z.string().uuid().nullable().optional(),
});

export const createInscriptionSchema = z.object({
  eleveId: z.string().uuid(),
  classeId: z.string().uuid(),
});

export const createAffectationSchema = z.object({
  enseignantId: z.string().uuid(),
  classeId: z.string().uuid(),
  matiereId: z.string().uuid(),
});

export const consentementSchema = z.object({
  eleveId: z.string().uuid(),
  parentId: z.string().uuid(),
  finalite: z.string().trim().min(1).max(200),
  accorde: z.boolean(),
});

export const yearRolloverSchema = z.object({
  anneeSource: z.string().regex(/^\d{4}-\d{4}$/),
  anneeCible: z.string().regex(/^\d{4}-\d{4}$/),
  /** classe source -> classe cible ; absence = archivage sans réaffectation */
  correspondances: z.array(
    z.object({ classeSourceId: z.string().uuid(), classeCibleId: z.string().uuid() }),
  ),
});

export const csvImportKindSchema = z.enum(['eleves', 'enseignants']);

/** Genre facultatif d'un utilisateur : sert uniquement au personnage dessiné de l'avatar. */
export const GENRES = ['F', 'M'] as const;
export type Genre = (typeof GENRES)[number];
export const genreSchema = z.enum(GENRES);
