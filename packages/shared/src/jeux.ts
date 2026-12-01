import { z } from 'zod';

/**
 * « Let's play » : jeu éducatif autonome (un fichier HTML avec son CSS et son JavaScript)
 * rattaché à un cours. Le navigateur l'exécute uniquement dans un iframe `sandbox="allow-scripts"`
 * (origine opaque : aucun accès à la session, aux cookies ni à l'API de l'application).
 */
export const JEU_HTML_MAX = 900_000; // caractères (le corps JSON de l'API est limité à 1 Mo)

export const creerJeuSchema = z.object({
  titre: z.string().trim().min(1).max(200),
  description: z.string().trim().max(500).optional(),
  html: z
    .string()
    .min(1)
    .max(JEU_HTML_MAX)
    .refine((h) => /<html[\s>]/i.test(h) || /<!doctype html>/i.test(h), {
      message: 'Le fichier doit être une page HTML complète',
    }),
});

export type CreerJeu = z.infer<typeof creerJeuSchema>;

// ---------------------------------------------------------------------------
// Réponses d'un élève à une activité (livre interactif, page d'exercices)
// ---------------------------------------------------------------------------

/** Nombre maximal de zones mémorisées par activité et de tentatives conservées. */
export const ACTIVITE_MAX_ZONES = 2000;
export const ACTIVITE_MAX_TENTATIVES = 500;

/** Une réponse à une question (pages d'exercices) : `ok` = null si la page ne corrige pas. */
export const tentativeSchema = z.object({
  q: z.string().trim().max(500),
  r: z.string().max(300),
  ok: z.boolean().nullable(),
});
export type Tentative = z.infer<typeof tentativeSchema> & { t: string };

/**
 * Envoi de l'élève : `etat` remplace l'état des zones (clé -> valeur) ; `tentatives` est
 * ajouté au journal (le serveur horodate et borne). Les deux sont facultatifs.
 */
export const reponseActiviteSchema = z.object({
  etat: z
    .record(z.string().min(1).max(100), z.string().max(500))
    .refine((o) => Object.keys(o).length <= ACTIVITE_MAX_ZONES, { message: 'Trop de zones' })
    .optional(),
  tentatives: z.array(tentativeSchema).max(50).optional(),
});
export type ReponseActiviteDto = z.infer<typeof reponseActiviteSchema>;
