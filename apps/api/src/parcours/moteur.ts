/**
 * Moteur pédagogique du parcours adaptatif : fonctions PURES (aucun accès base, aucune IA).
 * Toutes les décisions (maîtrise d'un cours, verrouillage, construction d'une remédiation,
 * planification des révisions) sont calculées ici, côté serveur, à partir de métadonnées
 * pédagogiques enregistrées par les enseignants.
 */

export const REGLES_PARCOURS = {
  seuilMaitrise: 0.7,
  delaisRevisionJours: [2, 7, 15, 30],
  reponsesMin: 3,
  /** Profondeur maximale de remontée dans le graphe des prérequis. */
  profondeurPrerequis: 3,
  /** Étapes d'entraînement de la compétence visée, par difficulté. */
  exercicesParDifficulte: { FACILE: 2, MOYEN: 2, DIFFICILE: 1 },
  /** Un seul exercice facile par compétence prérequise. */
  exercicesParPrerequis: 1,
  leconsParCompetence: 2,
  exercicesEvaluation: 3,
} as const;

export interface Reglages {
  seuil: number;
  delais: number[];
  reponsesMin: number;
}

export const reglagesParDefaut = (): Reglages => ({
  seuil: REGLES_PARCOURS.seuilMaitrise,
  delais: [...REGLES_PARCOURS.delaisRevisionJours],
  reponsesMin: REGLES_PARCOURS.reponsesMin,
});

// ------------------------------------------------------------------ maîtrise et verrouillage

export type StatutCours = 'VERROUILLE' | 'EN_COURS' | 'MAITRISE';

export type Raison =
  | { code: 'SCORE_INSUFFISANT'; score: number; seuil: number }
  | {
      code: 'COMPETENCE_NON_MAITRISEE';
      competenceId: string;
      libelle: string;
      taux: number | null;
      seuil: number;
    }
  | { code: 'NON_EVALUE' }
  | { code: 'LECONS_NON_TERMINEES'; restantes: number }
  | { code: 'PREREQUIS_NON_MAITRISE'; coursId: string; titre: string; details: Raison[] };

export interface CompetenceCours {
  id: string;
  libelle: string;
  /** Maîtrise 0-1, null = jamais évaluée. */
  taux: number | null;
  reponses: number;
}

export interface EntreeMaitriseCours {
  /** Moyenne 0-1 des exercices du cours (non faits = 0), null = le cours n'a aucun exercice noté. */
  score: number | null;
  lecons: { total: number; terminees: number };
  /** Compétences INDISPENSABLES du cours. */
  competences: CompetenceCours[];
  seuil: number;
  reponsesMin: number;
}

/**
 * Un cours est maîtrisé quand son score atteint le seuil ET que chaque compétence
 * indispensable est maîtrisée. Sans exercice, toutes les leçons doivent être terminées.
 */
export function evaluerMaitriseCours(e: EntreeMaitriseCours): {
  maitrise: boolean;
  raisons: Raison[];
} {
  const raisons: Raison[] = [];
  if (e.score !== null) {
    if (e.score < e.seuil)
      raisons.push({ code: 'SCORE_INSUFFISANT', score: e.score, seuil: e.seuil });
  } else if (e.competences.length === 0) {
    if (e.lecons.total === 0) raisons.push({ code: 'NON_EVALUE' });
    else if (e.lecons.terminees < e.lecons.total)
      raisons.push({
        code: 'LECONS_NON_TERMINEES',
        restantes: e.lecons.total - e.lecons.terminees,
      });
  }
  for (const c of e.competences) {
    if (c.taux === null || c.reponses < e.reponsesMin || c.taux < e.seuil)
      raisons.push({
        code: 'COMPETENCE_NON_MAITRISEE',
        competenceId: c.id,
        libelle: c.libelle,
        taux: c.taux,
        seuil: e.seuil,
      });
  }
  return { maitrise: raisons.length === 0, raisons };
}

export interface PrerequisEvalue {
  coursId: string;
  titre: string;
  maitrise: boolean;
  raisons: Raison[];
}

/**
 * Statut d'un cours pour un élève. Verrouillé UNIQUEMENT si un prérequis déclaré n'est pas
 * maîtrisé et qu'aucun déblocage manuel n'est en vigueur : jamais d'arbitraire.
 */
export function decisionCours(e: {
  prerequis: PrerequisEvalue[];
  deblocageManuel: boolean;
  maitrise: boolean;
}): { statut: StatutCours; raisons: Raison[] } {
  const manquants = e.prerequis.filter((p) => !p.maitrise);
  if (manquants.length > 0 && !e.deblocageManuel)
    return {
      statut: 'VERROUILLE',
      raisons: manquants.map((p) => ({
        code: 'PREREQUIS_NON_MAITRISE' as const,
        coursId: p.coursId,
        titre: p.titre,
        details: p.raisons,
      })),
    };
  return { statut: e.maitrise ? 'MAITRISE' : 'EN_COURS', raisons: [] };
}

// ------------------------------------------------------------------ remédiation

export type Difficulte = 'FACILE' | 'MOYEN' | 'DIFFICILE';
const ORDRE_DIFFICULTE: Difficulte[] = ['FACILE', 'MOYEN', 'DIFFICILE'];

export interface CompetenceGraphe {
  id: string;
  libelle: string;
  code: string;
  matiereId: string;
  /** Rang du niveau scolaire (croissant avec les années). */
  niveauOrdre: number;
  niveauNom: string;
}

export interface LeconRessource {
  id: string;
  titre: string;
  coursTitre: string;
  niveauOrdre: number;
  competenceIds: string[];
}
export interface ExerciceRessource {
  id: string;
  titre: string;
  difficulte: Difficulte;
  competenceIds: string[];
}

export interface CompetenceLiee {
  competenceId: string;
  /** 0 = la lacune elle-même ; 1+ = prérequis (distance dans le graphe) ou ancien niveau. */
  distance: number;
  lien: 'LACUNE' | 'PREREQUIS' | 'ANCIEN_NIVEAU';
  /** Compétence dont celle-ci est le prérequis (pour l'explication affichée à l'élève). */
  via: string | null;
}

/**
 * Compétences à retravailler pour combler une lacune : la lacune, ses prérequis explicites
 * (graphe, jusqu'à `profondeur`) et, pour chacune, la même compétence (même code, même matière)
 * aux niveaux antérieurs. Rien d'autre : une ressource n'est jamais recommandée « parce qu'elle
 * existe ». Les prérequis déjà maîtrisés sont écartés.
 */
export function competencesLiees(
  lacuneId: string,
  competences: Map<string, CompetenceGraphe>,
  prerequis: Map<string, string[]>,
  maitrise: Map<string, { taux: number; reponses: number }>,
  reglages: Reglages,
  profondeur: number = REGLES_PARCOURS.profondeurPrerequis,
): CompetenceLiee[] {
  const lacune = competences.get(lacuneId);
  if (!lacune) return [];
  const res = new Map<string, CompetenceLiee>([
    [lacuneId, { competenceId: lacuneId, distance: 0, lien: 'LACUNE', via: null }],
  ]);
  const maitrisee = (id: string) => {
    const m = maitrise.get(id);
    return !!m && m.reponses >= reglages.reponsesMin && m.taux >= reglages.seuil;
  };
  let front = [lacuneId];
  for (let d = 1; d <= profondeur && front.length > 0; d++) {
    const suivant: string[] = [];
    for (const id of front)
      for (const p of prerequis.get(id) ?? []) {
        if (res.has(p) || !competences.has(p) || maitrisee(p)) continue;
        res.set(p, { competenceId: p, distance: d, lien: 'PREREQUIS', via: id });
        suivant.push(p);
      }
    front = suivant;
  }
  // Même compétence aux niveaux antérieurs (référentiel : un code identique = même savoir-faire).
  for (const base of [...res.values()]) {
    const c = competences.get(base.competenceId);
    if (!c) continue;
    for (const autre of competences.values()) {
      if (res.has(autre.id) || maitrisee(autre.id)) continue;
      if (
        autre.matiereId === c.matiereId &&
        autre.code === c.code &&
        autre.niveauOrdre < c.niveauOrdre
      )
        res.set(autre.id, {
          competenceId: autre.id,
          distance: base.distance + 1,
          lien: 'ANCIEN_NIVEAU',
          via: base.competenceId,
        });
    }
  }
  return [...res.values()];
}

/** Pertinence 0-1 : décroît avec la distance à la lacune (1 pour la lacune elle-même). */
export const pertinence = (distance: number): number =>
  Math.round((1 / (1 + distance)) * 100) / 100;

export interface EtapePlanifiee {
  type: 'COURS' | 'EXERCICE' | 'EVALUATION';
  leconId?: string;
  exerciceId?: string;
  competenceId: string;
  difficulte?: Difficulte;
  pertinence: number;
  raison: string;
}

export interface EntreeParcours {
  lacuneId: string;
  competences: Map<string, CompetenceGraphe>;
  liees: CompetenceLiee[];
  lecons: LeconRessource[];
  exercices: ExerciceRessource[];
  /** Exercices à éviter si possible (déjà faits dans un parcours précédent, déjà tentés). */
  evites: Set<string>;
}

/**
 * Parcours : 1) anciens cours (du plus fondamental au plus proche), 2) exercices faciles puis
 * intermédiaires puis difficiles, 3) évaluation finale. Les exercices déjà vus sont écartés
 * tant qu'il en reste d'autres ; l'ordre est stable (tri par identifiant) donc reproductible.
 */
export function construireParcours(e: EntreeParcours): EtapePlanifiee[] {
  const R = REGLES_PARCOURS;
  const nom = (id: string) => e.competences.get(id)?.libelle ?? '';
  const raisonDe = (l: CompetenceLiee, ressource: string): string => {
    if (l.lien === 'LACUNE')
      return `${ressource} sur « ${nom(l.competenceId)} », la compétence à renforcer.`;
    const cible = l.via ? nom(l.via) : '';
    const niveau = e.competences.get(l.competenceId)?.niveauNom ?? '';
    return l.lien === 'PREREQUIS'
      ? `${ressource} sur « ${nom(l.competenceId)} » (${niveau}) : prérequis de « ${cible} ».`
      : `${ressource} sur « ${nom(l.competenceId)} » (${niveau}) : même compétence vue plus tôt que « ${cible} ».`;
  };
  const fondamentalesDabord = [...e.liees].sort(
    (a, b) => b.distance - a.distance || a.competenceId.localeCompare(b.competenceId),
  );
  const etapes: EtapePlanifiee[] = [];
  const prises = new Set<string>();

  // 1) Anciens cours : leçons liées explicitement à chaque compétence concernée.
  for (const l of fondamentalesDabord) {
    const candidates = e.lecons
      .filter((x) => x.competenceIds.includes(l.competenceId) && !prises.has(x.id))
      .sort((a, b) => b.niveauOrdre - a.niveauOrdre || a.id.localeCompare(b.id))
      .slice(0, R.leconsParCompetence);
    for (const x of candidates) {
      prises.add(x.id);
      etapes.push({
        type: 'COURS',
        leconId: x.id,
        competenceId: l.competenceId,
        pertinence: pertinence(l.distance),
        raison: raisonDe(l, `Revoir la leçon « ${x.titre} » (${x.coursTitre})`),
      });
    }
  }

  const choisir = (competenceId: string, difficulte: Difficulte, n: number, deja: Set<string>) => {
    const tous = e.exercices
      .filter(
        (x) =>
          x.difficulte === difficulte && x.competenceIds.includes(competenceId) && !deja.has(x.id),
      )
      .sort((a, b) => a.id.localeCompare(b.id));
    const neufs = tous.filter((x) => !e.evites.has(x.id));
    const reste = tous.filter((x) => e.evites.has(x.id));
    return [...neufs, ...reste].slice(0, n);
  };
  // Évaluation finale choisie EN PREMIER : elle prend les exercices neufs, de difficultés variées
  // (un contrôle ne doit pas réutiliser des exercices déjà vus tant qu'il en reste d'autres).
  const evaluation: ExerciceRessource[] = [];
  {
    const pool = e.exercices
      .filter((x) => x.competenceIds.includes(e.lacuneId))
      .sort(
        (a, b) =>
          Number(e.evites.has(a.id)) - Number(e.evites.has(b.id)) || a.id.localeCompare(b.id),
      );
    for (const diff of ['MOYEN', 'FACILE', 'DIFFICILE'] as Difficulte[]) {
      const x = pool.find((y) => y.difficulte === diff && !evaluation.includes(y));
      if (x && evaluation.length < R.exercicesEvaluation) evaluation.push(x);
    }
    for (const x of pool)
      if (evaluation.length < R.exercicesEvaluation && !evaluation.includes(x)) evaluation.push(x);
  }
  const utilises = new Set<string>(evaluation.map((x) => x.id));

  // 2) Entraînement : prérequis (un exercice facile chacun), puis la lacune par difficulté.
  for (const l of fondamentalesDabord.filter((x) => x.distance > 0)) {
    for (const x of choisir(l.competenceId, 'FACILE', R.exercicesParPrerequis, utilises)) {
      utilises.add(x.id);
      etapes.push({
        type: 'EXERCICE',
        exerciceId: x.id,
        competenceId: l.competenceId,
        difficulte: x.difficulte,
        pertinence: pertinence(l.distance),
        raison: raisonDe(l, `Exercice « ${x.titre} »`),
      });
    }
  }
  const lacune = e.liees.find((x) => x.lien === 'LACUNE');
  if (lacune)
    for (const diff of ORDRE_DIFFICULTE)
      for (const x of choisir(
        lacune.competenceId,
        diff,
        R.exercicesParDifficulte[diff],
        utilises,
      )) {
        utilises.add(x.id);
        etapes.push({
          type: 'EXERCICE',
          exerciceId: x.id,
          competenceId: lacune.competenceId,
          difficulte: diff,
          pertinence: 1,
          raison: raisonDe(lacune, `Exercice ${diff.toLowerCase()} « ${x.titre} »`),
        });
      }

  for (const x of evaluation)
    etapes.push({
      type: 'EVALUATION',
      exerciceId: x.id,
      competenceId: e.lacuneId,
      difficulte: x.difficulte,
      pertinence: 1,
      raison: `Évaluation finale sur « ${nom(e.lacuneId)} » : « ${x.titre} ».`,
    });
  return etapes;
}

/** Un parcours n'a de sens que s'il permet d'apprendre ET d'être évalué. */
export const parcoursUtilisable = (etapes: EtapePlanifiee[]): boolean =>
  etapes.some((x) => x.type === 'EVALUATION');

// ------------------------------------------------------------------ révision espacée

const JOUR = 86_400_000;

/** Date de la révision de rang `rang`, calculée depuis la date de maîtrise. */
export function dateRevision(base: Date, rang: number, delais: number[]): Date | null {
  const d = delais[rang];
  return d === undefined ? null : new Date(base.getTime() + d * JOUR);
}

/**
 * Révision suivante après une réussite : l'écart se mesure depuis la révision réussie, pour que
 * les rappels tombent à J+2, J+7, J+15, J+30 de la date de maîtrise initiale.
 */
export function revisionSuivante(
  faitLe: Date,
  rangFait: number,
  delais: number[],
): { rang: number; delaiJours: number; dueLe: Date } | null {
  const rang = rangFait + 1;
  const prec = delais[rangFait];
  const suiv = delais[rang];
  if (prec === undefined || suiv === undefined) return null;
  const delaiJours = suiv - prec;
  return { rang, delaiJours, dueLe: new Date(faitLe.getTime() + delaiJours * JOUR) };
}

/** Évaluation finale : moyenne des scores, réussie si elle atteint le seuil. */
export function resultatEvaluation(
  scores: number[],
  seuil: number,
): { moyenne: number; reussie: boolean } {
  if (scores.length === 0) return { moyenne: 0, reussie: false };
  const moyenne = scores.reduce((a, b) => a + b, 0) / scores.length;
  return { moyenne: Math.round(moyenne * 100) / 100, reussie: moyenne >= seuil };
}

/** Détecte un cycle si l'on ajoute les arêtes `cible -> prerequis` au graphe existant. */
export function creeUnCycle(
  cible: string,
  nouveaux: string[],
  graphe: Map<string, string[]>,
): boolean {
  const vus = new Set<string>();
  const pile = [...nouveaux];
  while (pile.length) {
    const id = pile.pop()!;
    if (id === cible) return true;
    if (vus.has(id)) continue;
    vus.add(id);
    for (const p of graphe.get(id) ?? []) pile.push(p);
  }
  return false;
}
