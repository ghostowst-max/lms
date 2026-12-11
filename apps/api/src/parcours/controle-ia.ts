import { z } from 'zod';
import { closeEnough, valueOf } from '../exercices/math-expr';

/**
 * Contrôle qualité des ressources générées par l'IA (fonctions pures, testées).
 * Rien n'est publié sans avoir passé ces contrôles ; l'IA ne décide d'aucun accès.
 */

const texte = (max: number) => z.string().trim().min(1).max(max);

export const questionIaSchema = z.object({
  enonce: texte(1500),
  options: z.array(texte(400)).length(4),
  bonne: z.number().int().min(0).max(3),
  explication: texte(1500),
  difficulte: z.enum(['FACILE', 'MOYEN', 'DIFFICILE']),
  notions: z.array(texte(120)).max(6).default([]),
  calcul: z.string().trim().max(200).nullish(),
  resultat_calcul: z.number().finite().nullish(),
});
export type QuestionIa = z.infer<typeof questionIaSchema>;

export const explicationIaSchema = z.object({
  definition: texte(1500),
  explication_simple: texte(3000),
  methode: z.array(texte(500)).max(10),
  exemples: z.array(z.object({ enonce: texte(1000), solution: texte(1500) })).max(4),
  erreurs_frequentes: z.array(texte(500)).max(8),
  resume: texte(600),
});
export type ExplicationIa = z.infer<typeof explicationIaSchema>;

export const sortieParcoursSchema = z.object({
  explication: explicationIaSchema,
  exercices: z.array(questionIaSchema).max(12),
  evaluation: z.array(questionIaSchema).max(6),
  prerequis_a_reviser: z.array(texte(200)).max(15).default([]),
  hors_programme: z.boolean().default(false),
  incertitudes: z.array(texte(500)).max(10).default([]),
});
export type SortieParcours = z.infer<typeof sortieParcoursSchema>;

// ------------------------------------------------------------------------------ programme

export type Cycle = 'PRIMAIRE' | 'COLLEGE' | 'PRIMAIRE_COLLEGE' | 'TRONC_COMMUN_1BAC' | 'INCONNU';

const sansAccent = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Cycle déduit du nom du niveau (nommage libre : « 6eme », « 1BAC SE », « CM2 »…). */
export function cycleDe(niveau: string): Cycle {
  const n = sansAccent(niveau);
  if (/\b(1|2)\s*(ere|eme|e)?\s*bac|bac|tronc/.test(n)) return 'TRONC_COMMUN_1BAC';
  if (/\b(cp|ce1|ce2|cm1|cm2)\b|primaire|\b[1-6]\s*(ap|aep)\b/.test(n)) return 'PRIMAIRE';
  if (/\b[345]\s*(ere|eme|e)\b|college|\b[123]\s*(ac|aco)\b/.test(n)) return 'COLLEGE';
  if (/\b6\s*(ere|eme|e)?\b/.test(n)) return 'PRIMAIRE_COLLEGE';
  return 'INCONNU';
}

/** Notions interdites par cycle : une liste volontairement prudente (faux positifs possibles → rejet). */
const HORS_PROGRAMME: Record<Cycle, string[]> = {
  PRIMAIRE: [
    'derivee',
    'integrale',
    'logarithme',
    'matrice',
    'nombres complexes',
    'trigonometri',
    'vecteur',
    'discriminant',
    'second degre',
    'exponentielle',
    'recurrence',
    'limite de',
    'equation differentielle',
  ],
  PRIMAIRE_COLLEGE: [
    'derivee',
    'integrale',
    'logarithme',
    'matrice',
    'nombres complexes',
    'discriminant',
    'exponentielle',
    'recurrence',
    'limite de',
    'equation differentielle',
  ],
  COLLEGE: [
    'derivee',
    'integrale',
    'logarithme',
    'matrice',
    'nombres complexes',
    'discriminant',
    'exponentielle',
    'recurrence',
    'limite de',
    'equation differentielle',
  ],
  TRONC_COMMUN_1BAC: [
    'integrale',
    'logarithme neperien',
    'nombres complexes',
    'equation differentielle',
    'exponentielle',
    'matrice',
  ],
  INCONNU: [],
};

export function notionsHorsProgramme(cycle: Cycle, textes: string[]): string[] {
  const corps = sansAccent(textes.join(' \n '));
  return HORS_PROGRAMME[cycle].filter((m) => corps.includes(m));
}

// ------------------------------------------------------------------------------ calculs

const nombres = (s: string): number[] =>
  (
    s
      .replace(/\s/g, '')
      .replace(/,/g, '.')
      .match(/-?\d+(?:\.\d+)?/g) ?? []
  ).map(Number);

/**
 * Vérification déterministe d'un calcul annoncé par l'IA : l'expression est évaluée par
 * `math-expr` (sans `eval`), comparée au résultat annoncé, puis à la bonne proposition ;
 * aucune autre proposition ne doit donner le même nombre. Renvoie un motif de rejet ou null.
 */
export function verifierCalcul(q: QuestionIa): string | null {
  if (!q.calcul) return null;
  let v: number;
  try {
    v = valueOf(q.calcul.replace(/,/g, '.'));
  } catch {
    return 'calcul non évaluable';
  }
  if (!Number.isFinite(v)) return 'calcul non fini';
  if (q.resultat_calcul != null && !closeEnough(v, q.resultat_calcul, 1e-6))
    return 'résultat annoncé différent du calcul';
  const egal = (opt: string) => nombres(opt).some((x) => closeEnough(x, v, 1e-6));
  const bonne = q.options[q.bonne] ?? '';
  if (nombres(bonne).length > 0 && !egal(bonne))
    return 'la bonne proposition ne vaut pas le résultat';
  if (q.options.some((o, i) => i !== q.bonne && egal(o))) return 'plusieurs propositions justes';
  return null;
}

// ------------------------------------------------------------------------------ contrôle global

export interface ControleParcours {
  explication: ExplicationIa;
  exercices: QuestionIa[];
  evaluation: QuestionIa[];
  incertitudes: string[];
  rapport: {
    programme: 'VERIFIE' | 'NON_VERIFIE';
    cycle: Cycle;
    calculsVerifies: number;
    rejets: string[];
    avertissements: string[];
  };
}

const norme = (s: string) =>
  sansAccent(s)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export class ContenuRefuse extends Error {
  constructor(
    readonly code: 'HORS_PROGRAMME' | 'REPONSE_INVALIDE',
    message: string,
  ) {
    super(message);
  }
}

/**
 * Applique les contrôles : programme, calculs, doublons, minima. Lève `ContenuRefuse` si le
 * contenu ne peut pas être publié (même comme ressource complémentaire).
 */
export function controlerParcours(
  sortie: SortieParcours,
  ctx: { niveauEleve: string; prerequis: string[]; dejaTraites: string[] },
): ControleParcours {
  const cycle = cycleDe(ctx.niveauEleve);
  const rejets: string[] = [];
  const avertissements: string[] = [];

  if (sortie.hors_programme)
    throw new ContenuRefuse('HORS_PROGRAMME', 'Le modèle signale un contenu hors programme.');

  const e = sortie.explication;
  const txtExplication = [
    e.definition,
    e.explication_simple,
    ...e.methode,
    ...e.exemples.flatMap((x) => [x.enonce, x.solution]),
    ...e.erreurs_frequentes,
    e.resume,
  ];
  const horsE = notionsHorsProgramme(cycle, txtExplication);
  if (horsE.length)
    throw new ContenuRefuse(
      'HORS_PROGRAMME',
      `Notion hors programme dans l'explication : ${horsE[0]}`,
    );

  const vus = new Set(ctx.dejaTraites.map(norme));
  let calculs = 0;
  const filtrer = (qs: QuestionIa[], nom: string): QuestionIa[] =>
    qs.filter((q, i) => {
      const etiquette = `${nom} ${i + 1}`;
      if (new Set(q.options.map(norme)).size !== 4) {
        rejets.push(`${etiquette} : propositions identiques`);
        return false;
      }
      if (vus.has(norme(q.enonce))) {
        rejets.push(`${etiquette} : énoncé déjà traité`);
        return false;
      }
      const hors = notionsHorsProgramme(cycle, [
        q.enonce,
        ...q.options,
        q.explication,
        ...q.notions,
      ]);
      if (hors.length) {
        rejets.push(`${etiquette} : hors programme (${hors[0]})`);
        return false;
      }
      const motif = verifierCalcul(q);
      if (motif) {
        rejets.push(`${etiquette} : ${motif}`);
        return false;
      }
      if (q.calcul) calculs++;
      vus.add(norme(q.enonce));
      return true;
    });

  const exercices = filtrer(sortie.exercices, 'Exercice');
  const evaluation = filtrer(sortie.evaluation, 'Évaluation');
  if (exercices.length < 3 || evaluation.length < 2)
    throw new ContenuRefuse(
      'REPONSE_INVALIDE',
      'Trop de questions rejetées par le contrôle qualité : contenu non publié.',
    );
  if (new Set(exercices.map((q) => q.difficulte)).size < 2)
    avertissements.push('Les exercices ne couvrent qu’un seul niveau de difficulté.');

  const connus = new Set(ctx.prerequis.map(norme));
  const inconnus = sortie.prerequis_a_reviser.filter((p) => !connus.has(norme(p)));
  if (inconnus.length)
    avertissements.push(
      `Prérequis cités par le modèle mais absents du programme : ${inconnus.join(', ')}`,
    );
  if (cycle === 'INCONNU')
    avertissements.push(
      'Niveau non reconnu : la vérification du programme par mots-clés est inactive.',
    );

  return {
    explication: e,
    exercices,
    evaluation,
    incertitudes: sortie.incertitudes,
    rapport: {
      programme: cycle === 'INCONNU' ? 'NON_VERIFIE' : 'VERIFIE',
      cycle,
      calculsVerifies: calculs,
      rejets,
      avertissements,
    },
  };
}
