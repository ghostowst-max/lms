import { z } from 'zod';
import { jeuCoursIaSchema } from './ia';

/**
 * Activités composées par l'enseignant : données d'un jeu « glisser-déposer »
 * (`apps/api/prisma/jeux-glisser/moteur.html`). Les limites correspondent à la place disponible
 * à l'écran ; les contrôles garantissent que chaque manche a une solution sans ambiguïté.
 */
export const SCENES_ACTIVITE = [
  'rainette',
  'marmottes',
  'peche',
  'poissons',
  'chenille',
  'train',
  'potion',
  'tours',
] as const;
export type SceneActivite = (typeof SCENES_ACTIVITE)[number];

const texte = (max: number) => z.string().trim().min(1).max(max);
const distincts = (t: string[]) => new Set(t).size === t.length;
const consigne = texte(120);

const question = (leurres: z.ZodArray<z.ZodString>) =>
  z
    .object({ q: texte(90), bonne: texte(16), leurres })
    .refine((x) => distincts([x.bonne, ...x.leurres]), 'Les réponses doivent différer');

const mancheRainette = z.object({
  consigne,
  questions: z.array(question(z.array(texte(16)).length(2))).min(1).max(8),
});
const manchePoissons = z.object({
  consigne,
  questions: z.array(question(z.array(texte(16)).min(1).max(3))).min(1).max(8),
});
const mancheMarmottes = z
  .object({
    consigne,
    paires: z
      .array(z.object({ a: texte(22), b: texte(14) }))
      .min(2)
      .max(4),
    intrus: z.array(texte(14)).max(1).default([]),
  })
  .refine(
    (m) => distincts([...m.paires.map((p) => p.b), ...m.intrus]),
    'Chaque réponse doit être différente',
  );
const manchePeche = z
  .object({
    consigne,
    seaux: z.array(texte(16)).min(2).max(3),
    poissons: z
      .array(z.object({ t: texte(12), seau: z.number().int().min(0).max(2) }))
      .min(2)
      .max(8),
  })
  .refine(
    (m) => distincts(m.seaux) && m.poissons.every((p) => p.seau < m.seaux.length),
    'Seaux invalides',
  );
const mancheChenille = z
  .object({
    consigne,
    bons: z.array(texte(10)).min(1).max(4),
    mauvais: z.array(texte(10)).max(3),
  })
  .refine((m) => distincts([...m.bons, ...m.mauvais]), 'Chaque fruit doit être différent');
const mancheTrain = z.object({
  consigne,
  wagons: z.array(texte(12)).min(3).max(5).refine(distincts, 'Chaque wagon doit être différent'),
});

/** Vrai si une partie des quantités fait exactement le total. */
export function sommePossible(but: number, valeurs: number[]): boolean {
  let sommes = new Set([0]);
  for (const v of valeurs) sommes = new Set([...sommes, ...[...sommes].map((s) => s + v)]);
  return sommes.has(but);
}
const quantite = z.number().int().min(1).max(1_000_000);
const manchePotion = z
  .object({
    consigne,
    but: quantite,
    fioles: z
      .array(z.object({ t: texte(10), v: quantite }))
      .min(2)
      .max(6),
  })
  .refine((m) => {
    const valeurs = m.fioles.map((f) => f.v);
    return sommePossible(m.but, valeurs);
  }, 'Aucun mélange de fioles ne donne la quantité demandée');
const mancheTours = z.object({
  consigne,
  colonnes: z
    .array(z.object({ nom: texte(12), n: z.number().int().min(0).max(10) }))
    .min(2)
    .max(4),
});

const entete = { titre: texte(80), accueil: texte(160) };
const manches = <T extends z.ZodTypeAny>(m: T) => z.array(m).min(1).max(5);
export const donneesActiviteSchema = z.discriminatedUnion('scene', [
  z.object({ ...entete, scene: z.literal('rainette'), manches: manches(mancheRainette) }),
  z.object({ ...entete, scene: z.literal('marmottes'), manches: manches(mancheMarmottes) }),
  z.object({ ...entete, scene: z.literal('peche'), manches: manches(manchePeche) }),
  z.object({ ...entete, scene: z.literal('poissons'), manches: manches(manchePoissons) }),
  z.object({ ...entete, scene: z.literal('chenille'), manches: manches(mancheChenille) }),
  z.object({ ...entete, scene: z.literal('train'), manches: manches(mancheTrain) }),
  z.object({ ...entete, scene: z.literal('potion'), manches: manches(manchePotion) }),
  z.object({ ...entete, scene: z.literal('tours'), manches: manches(mancheTours) }),
]);
export type DonneesActivite = z.infer<typeof donneesActiviteSchema>;

const consigneLien = z.string().trim().max(300).optional();

/** Composer une activité et la donner à une classe. */
export const composerActiviteSchema = z.object({
  classeId: z.string().uuid(),
  matiereId: z.string().uuid(),
  consigne: consigneLien,
  donnees: donneesActiviteSchema,
});
export type ComposerActivite = z.infer<typeof composerActiviteSchema>;

/** Donner à une classe une activité ou un jeu déjà présent dans un cours. */
export const lierActiviteSchema = z.object({
  jeuId: z.string().uuid(),
  classeId: z.string().uuid(),
  consigne: consigneLien,
});
export type LierActivite = z.infer<typeof lierActiviteSchema>;

/** Modèles de jeux « Let's play » (apps/api/prisma/jeux/<fichier>.html) donnables tels quels à une classe. */
export const MODELES_JEUX = [
  { fichier: 'chenille-gourmande', titre: 'La Chenille Gourmande', matiere: 'FR' },
  {
    fichier: 'moustache-le-pecheur',
    titre: 'Moustache, le chat pêcheur de mots',
    matiere: 'FR',
  },
  {
    fichier: 'rainette-la-grenouille',
    titre: 'Rainette et la Mare aux Nombres',
    matiere: 'MATH',
  },
  { fichier: 'zap-la-fusee', titre: 'Zap et la Fusée des Calculs', matiere: 'MATH' },
  {
    fichier: 'marmottes-et-horloges',
    titre: 'Coucou les Marmottes !',
    matiere: 'MATH',
  },
  {
    fichier: 'hibou-magicien',
    titre: 'Les Cartes du Hibou Magicien',
    matiere: 'MATH',
  },
] as const;
export type FichierModeleJeu = (typeof MODELES_JEUX)[number]['fichier'];
export const FICHIERS_MODELES_JEUX = MODELES_JEUX.map((m) => m.fichier) as [
  FichierModeleJeu,
  ...FichierModeleJeu[],
];

/** Donner à une classe un modèle de jeu du dossier « jeux ». */
export const lierModeleSchema = z.object({
  modele: z.enum(FICHIERS_MODELES_JEUX),
  classeId: z.string().uuid(),
  matiereId: z.string().uuid(),
  consigne: consigneLien,
});
export type LierModele = z.infer<typeof lierModeleSchema>;

/** Activité créée par l'IA (gabarits du dossier jeux-ia, l'IA ne fournit que des données) puis donnée à une classe. */
export const activiteIaSchema = z.object({
  classeId: z.string().uuid(),
  matiereId: z.string().uuid(),
  sujet: z.string().trim().min(3).max(300),
  notions: z.array(z.string().trim().min(1).max(120)).max(6).default([]),
  gabarit: jeuCoursIaSchema.shape.gabarit.default('auto'),
  consigne: consigneLien,
});
export type ActiviteIa = z.infer<typeof activiteIaSchema>;

export const envoyerLienSchema = z.object({
  message: z.string().trim().max(500).optional(),
});
export type EnvoyerLien = z.infer<typeof envoyerLienSchema>;

export const CODE_ACTIVITE = /^[A-HJ-NP-Z2-9]{8}$/;

export interface LienActiviteResume {
  id: string;
  code: string;
  jeuId: string;
  coursId: string;
  titre: string;
  consigne: string | null;
  classe: { id: string; nom: string };
  niveau: { id: string; nom: string };
  matiere: { id: string; nom: string; code: string };
  envoyeLe: string | null;
  createdAt: string;
  updatedAt: string;
}
