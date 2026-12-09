import { z } from 'zod';
import { paletteSchema } from './palettes';

/**
 * Modèles de jeux (dossier `jeux/` du dépôt) : le HTML ne change jamais, seules les DONNÉES
 * (JSON) sont remplies par l'enseignant ou l'IA. Chaque famille de modèles a son public :
 *  - CP – CE1 : les 7 modèles d'exercices (dossier `exercices/`), très colorés ;
 *  - CE2 – CM1 : les jeux thématiques (moins de couleurs) ;
 *  - CM2 – 6e : les modèles du hibou (quiz, classer, ordre, associer, trous) et l'évasion du manoir.
 */
export const GROUPES_NIVEAU = ['CP-CE1', 'CE2-CM1', 'CM2-6E'] as const;
export type GroupeNiveau = (typeof GROUPES_NIVEAU)[number];

const normaliser = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

/** CP et CE1, CE2 et CM1, CM2 et 6e vont ensemble. Nom de niveau inconnu : null. */
export function groupeNiveau(nomNiveau: string): GroupeNiveau | null {
  const n = normaliser(nomNiveau);
  if (/^(cp|ce1)/.test(n)) return 'CP-CE1';
  if (/^(ce2|cm1)/.test(n)) return 'CE2-CM1';
  if (/^(cm2|6|sixieme)/.test(n)) return 'CM2-6E';
  return null;
}

export const MODELES_JEU = [
  'quiz',
  'classer',
  'ordre',
  'associer',
  'trous',
  'peche-aux-mots',
  'course-jungle',
  'combat-dinos',
  'morpion-galactique',
  'evasion-manoir',
] as const;
export const modeleJeuSchema = z.enum(MODELES_JEU);
export type ModeleJeu = z.infer<typeof modeleJeuSchema>;

export interface DefinitionModeleJeu {
  fichier: string;
  /** json : bloc `contenu-json` ; js : littéral `const EXERCICES = {…};` */
  mode: 'json' | 'js';
  /** null = tous les niveaux */
  niveaux: readonly GroupeNiveau[] | null;
}

export const DEFINITIONS_MODELES_JEU: Record<ModeleJeu, DefinitionModeleJeu> = {
  quiz: { fichier: 'modele-quiz.html', mode: 'json', niveaux: ['CM2-6E'] },
  classer: { fichier: 'modele-classer.html', mode: 'json', niveaux: ['CM2-6E'] },
  ordre: { fichier: 'modele-remettre-en-ordre.html', mode: 'json', niveaux: ['CM2-6E'] },
  associer: { fichier: 'modele-associer.html', mode: 'json', niveaux: ['CM2-6E'] },
  trous: { fichier: 'modele-texte-a-trous.html', mode: 'json', niveaux: ['CM2-6E'] },
  'peche-aux-mots': { fichier: 'jeu-la-peche-aux-mots.html', mode: 'js', niveaux: ['CE2-CM1'] },
  'course-jungle': { fichier: 'jeu-course-dans-la-jungle.html', mode: 'js', niveaux: ['CE2-CM1'] },
  'combat-dinos': { fichier: 'jeu-combat-des-dinos.html', mode: 'js', niveaux: ['CE2-CM1'] },
  'morpion-galactique': {
    fichier: 'jeu-morpion-galactique-ce2-cm1.html',
    mode: 'js',
    niveaux: ['CE2-CM1'],
  },
  'evasion-manoir': {
    fichier: 'jeu-evasion-manoir-cm2-6eme.html',
    mode: 'js',
    niveaux: ['CM2-6E'],
  },
};

/** Niveaux des 7 modèles d'exercices du dossier `exercices/` (très colorés). */
export const NIVEAUX_MODELES_EXERCICE: readonly GroupeNiveau[] = ['CP-CE1'];

/** Modèles d'exercices proposés pour un groupe (null = tous). */
export function modelesExercicePourGroupe<T>(
  modeles: readonly T[],
  groupe: GroupeNiveau | null,
): T[] {
  return modeles.filter((_m) => !groupe || NIVEAUX_MODELES_EXERCICE.includes(groupe));
}

/** Modèles proposés pour un groupe de niveaux (null = aucun filtre : tous les modèles). */
export function modelesJeuPourGroupe(groupe: GroupeNiveau | null): ModeleJeu[] {
  return MODELES_JEU.filter((m) => {
    const n = DEFINITIONS_MODELES_JEU[m].niveaux;
    return !groupe || n === null || n.includes(groupe);
  });
}

// ---------------------------------------------------------------------------
// Données de chaque modèle (validées côté serveur avant injection)
// ---------------------------------------------------------------------------

const txt = (max: number) => z.string().trim().min(1).max(max);
const commun = {
  titre: txt(90),
  sousTitre: txt(120).optional(),
  matiere: txt(40).optional(),
  niveau: txt(20).optional(),
  objectif: txt(260).optional(),
  essais: z.number().int().min(1).max(3).optional(),
  melanger: z.boolean().optional(),
};
const aide = {
  consigne: txt(300).optional(),
  explication: txt(400).optional(),
  indice: txt(200).optional(),
  competence: txt(80).optional(),
};

const questionQuiz = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('unique'),
    question: txt(300),
    choix: z.array(txt(120)).min(2).max(6),
    bonne: z.number().int().min(0).max(5),
    ...aide,
  }),
  z.object({
    type: z.literal('multiple'),
    question: txt(300),
    choix: z.array(txt(120)).min(3).max(6),
    bonnes: z.array(z.number().int().min(0).max(5)).min(1).max(5),
    ...aide,
  }),
  z.object({
    type: z.literal('vrai_faux'),
    question: txt(300),
    reponse: z.boolean(),
    ...aide,
  }),
]);

const manche = z.object({
  consigne: txt(300).optional(),
  explication: txt(400).optional(),
  competence: txt(80).optional(),
});

export const donneesQuizSchema = z
  .object({ ...commun, questions: z.array(questionQuiz).min(1).max(20) })
  .superRefine((d, ctx) => {
    d.questions.forEach((q, i) => {
      if (q.type === 'unique' && q.bonne >= q.choix.length)
        ctx.addIssue({ code: 'custom', message: `Question ${i + 1} : bonne réponse hors liste` });
      if (q.type === 'multiple' && q.bonnes.some((b) => b >= q.choix.length))
        ctx.addIssue({ code: 'custom', message: `Question ${i + 1} : bonnes réponses hors liste` });
    });
  });

export const donneesClasserSchema = z
  .object({
    ...commun,
    manches: z
      .array(
        manche.extend({
          categories: z.array(txt(40)).min(2).max(4),
          elements: z
            .array(z.object({ texte: txt(60), categorie: txt(40) }))
            .min(3)
            .max(14),
        }),
      )
      .min(1)
      .max(6),
  })
  .superRefine((d, ctx) => {
    d.manches.forEach((m, i) => {
      if (m.elements.some((e) => !m.categories.includes(e.categorie)))
        ctx.addIssue({ code: 'custom', message: `Manche ${i + 1} : catégorie inconnue` });
    });
  });

export const donneesOrdreSchema = z.object({
  ...commun,
  series: z
    .array(
      z.object({
        consigne: txt(300).optional(),
        explication: txt(400).optional(),
        competence: txt(80).optional(),
        elements: z.array(txt(80)).min(3).max(8),
        etiquettes: z.array(txt(40)).max(8).optional(),
      }),
    )
    .min(1)
    .max(8),
});

export const donneesAssocierSchema = z
  .object({
    ...commun,
    manches: z
      .array(
        manche.extend({
          mode: z.enum(['relier', 'memory']),
          paires: z
            .array(z.object({ a: txt(80), b: txt(80) }))
            .min(3)
            .max(8),
        }),
      )
      .min(1)
      .max(6),
  })
  .superRefine((d, ctx) => {
    d.manches.forEach((m, i) => {
      if (m.mode === 'relier' && m.paires.length > 6)
        ctx.addIssue({ code: 'custom', message: `Manche ${i + 1} : 6 paires au plus pour relier` });
    });
  });

export const donneesTrousSchema = z.object({
  ...commun,
  exercices: z
    .array(
      z.object({
        mode: z.enum(['banque', 'saisie']),
        texte: txt(500).refine((t) => {
          const n = (t.match(/\{\{[^{}]+\}\}/g) ?? []).length;
          return n >= 1 && n <= 8;
        }, 'Entre 1 et 8 mots à trouver entre {{ }}'),
        distracteurs: z.array(txt(30)).max(6).optional(),
        strict: z.boolean().optional(),
        consigne: txt(300).optional(),
        explication: txt(400).optional(),
        competence: txt(80).optional(),
      }),
    )
    .min(1)
    .max(8),
});

const titre2 = z.tuple([txt(30), txt(30)]);
const AVEC_TROU = (p: string) => (p.match(/___/g) ?? []).length;

export const donneesPecheSchema = z
  .object({
    titre: titre2,
    sousTitre: txt(60),
    consigne: txt(120).optional(),
    choix: z.tuple([txt(12), txt(12)]),
    astuce: txt(160),
    questions: z
      .array(
        z.object({
          phrase: txt(120).refine((p) => AVEC_TROU(p) === 1, 'Un seul « ___ »'),
          reponse: txt(12),
        }),
      )
      .min(6)
      .max(14),
  })
  .superRefine((d, ctx) => {
    if (d.choix[0].toLowerCase() === d.choix[1].toLowerCase())
      ctx.addIssue({ code: 'custom', message: 'Les deux choix doivent différer' });
    if (d.questions.some((q) => !d.choix.includes(q.reponse)))
      ctx.addIssue({ code: 'custom', message: 'Une réponse n’est pas dans les choix' });
  });
export const donneesJungleSchema = donneesPecheSchema;

export const donneesMorpionSchema = z.object({
  titre: titre2,
  sousTitre: txt(60),
  regle: txt(220),
  questions: z
    .array(
      z.object({
        phrase: txt(120).refine((p) => AVEC_TROU(p) === 2, 'Deux « ___ » exactement'),
        reponses: z.tuple([z.enum(['a', 'à']), z.enum(['a', 'à'])]),
      }),
    )
    .min(9)
    .max(16),
});

export const donneesDinosSchema = z.object({
  titre: titre2,
  sousTitre: txt(60),
  tables: z.array(z.number().int().min(2).max(12)).min(1).max(11),
  viesJoueur: z.number().int().min(1).max(10),
  viesAdversaire: z.number().int().min(3).max(15),
});

const OBJETS_MANOIR = [
  'ardoise',
  'bougie',
  'coffre',
  'engrenage',
  'etagere',
  'fioles',
  'globe',
  'grimoire',
  'horloge',
  'malle',
  'tableau',
  'vase',
] as const;
const enigme = z
  .object({
    objet: z.enum(OBJETS_MANOIR),
    nom: txt(40),
    competence: txt(80),
    question: txt(300),
    choix: z.array(txt(120)).min(2).max(6).optional(),
    bonne: txt(120).optional(),
    accepte: z.array(txt(40)).min(1).max(4).optional(),
    indice: txt(200),
    explication: txt(400),
  })
  .superRefine((e, ctx) => {
    const aChoix = !!e.choix;
    if (aChoix === !!e.accepte)
      ctx.addIssue({ code: 'custom', message: 'Énigme : « choix + bonne » OU « accepte »' });
    if (aChoix && (!e.bonne || !e.choix?.includes(e.bonne)))
      ctx.addIssue({
        code: 'custom',
        message: 'Énigme : la bonne réponse doit être dans les choix',
      });
  });
export const donneesManoirSchema = z.object({
  titre: titre2,
  sousTitre: txt(60),
  histoire: txt(300),
  tempsDefi: z.number().int().min(20).max(180),
  salles: z.array(z.object({ nom: txt(40), enigmes: z.array(enigme).min(3).max(5) })).length(3),
});

export const SCHEMAS_DONNEES_JEU = {
  quiz: donneesQuizSchema,
  classer: donneesClasserSchema,
  ordre: donneesOrdreSchema,
  associer: donneesAssocierSchema,
  trous: donneesTrousSchema,
  'peche-aux-mots': donneesPecheSchema,
  'course-jungle': donneesJungleSchema,
  'combat-dinos': donneesDinosSchema,
  'morpion-galactique': donneesMorpionSchema,
  'evasion-manoir': donneesManoirSchema,
} as const satisfies Record<ModeleJeu, z.ZodTypeAny>;

/** Valide les données d'un modèle ; renvoie les données nettoyées ou la liste des problèmes. */
export function validerDonneesJeu(
  modele: ModeleJeu,
  donnees: unknown,
): { ok: true; donnees: Record<string, unknown> } | { ok: false; problemes: string[] } {
  const r = SCHEMAS_DONNEES_JEU[modele].safeParse(donnees);
  if (r.success) return { ok: true, donnees: r.data as Record<string, unknown> };
  return {
    ok: false,
    problemes: r.error.issues.map((i) => `${i.path.join('.') || 'données'} : ${i.message}`),
  };
}

const SEPARATEURS = [String.fromCharCode(0x2028), String.fromCharCode(0x2029)];

/** JSON sûr dans un <script> : `<` et séparateurs Unicode échappés (les données ne deviennent jamais du code). */
function jsonSur(donnees: unknown): string {
  let s = JSON.stringify(donnees).replace(/</g, '\\u003c');
  for (const sep of SEPARATEURS) s = s.split(sep).join(`\\u${sep.charCodeAt(0).toString(16)}`);
  return s;
}

const MOTIF_JSON = /(<script type="application\/json" id="contenu-json">)([\s\S]*?)(<\/script>)/;

/** Place les données dans le modèle HTML (le HTML lui-même n'est jamais modifié ailleurs). */
export function injecterDonneesModele(
  html: string,
  mode: 'json' | 'js',
  donnees: Record<string, unknown>,
): string {
  const json = jsonSur(donnees);
  if (mode === 'json') {
    if (!MOTIF_JSON.test(html)) throw new Error('Bloc contenu-json introuvable dans le modèle');
    return html.replace(MOTIF_JSON, (_m, a: string, _b: string, c: string) => a + json + c);
  }
  const debut = html.indexOf('const EXERCICES = {');
  const fin = debut < 0 ? -1 : html.indexOf('\n};', debut);
  if (debut < 0 || fin < 0) throw new Error('Bloc EXERCICES introuvable dans le modèle');
  return `${html.slice(0, debut)}const EXERCICES = ${json};${html.slice(fin + 3)}`;
}

export const genererActiviteModeleSchema = z.object({
  modele: modeleJeuSchema,
  sujet: z.string().trim().min(3).max(300),
  matiereId: z.string().uuid(),
  niveauId: z.string().uuid(),
  leconId: z.string().uuid().optional(),
  difficulte: z.enum(['FACILE', 'MOYEN', 'DIFFICILE']),
  langue: z.enum(['fr', 'en', 'ar']),
  consignes: z.string().trim().max(1000).optional(),
});

export const creerActiviteModeleSchema = z.object({
  modele: modeleJeuSchema,
  donnees: z.record(z.string(), z.unknown()),
  leconId: z.string().uuid(),
  titre: z.string().trim().min(1).max(200).optional(),
  palette: paletteSchema.optional(),
});
