import type { RecommandationsNotion, RecommandationContenu } from '@lms/shared';
import { PREFIXE_NOTION } from './maitrise';

/** Réglages des recommandations (modifiables sans toucher au reste). */
export const REGLES_RECO = {
  /** Pertinence minimale (0-1) pour proposer un contenu. */
  seuil: 0.5,
  lecons: 2,
  exercices: 3,
  activites: 1,
} as const;

/** Leçon publiée que l'élève peut lire. `notions` = étiquettes `notion:` de ses exercices incrustés. */
export interface CandidatLecon {
  id: string;
  coursId: string;
  coursTitre: string;
  titre: string;
  chapitre: string;
  matiere: string;
  notions: string[];
  terminee: boolean;
}

/** Exercice jouable par l'élève : en entraînement libre, ou incrusté dans une leçon visible. */
export interface CandidatExercice {
  id: string;
  titre: string;
  tags: string[];
  matiere: string;
  /** Leçon par laquelle le jouer s'il n'est pas en entraînement libre. */
  leconId: string | null;
  coursTitre: string | null;
  /** Résultat de la dernière tentative de l'élève (null = jamais fait). */
  dernier: string | null;
}

/** Activité ou jeu « Let's play » visible par l'élève. */
export interface CandidatActivite {
  id: string;
  coursId: string;
  coursTitre: string;
  titre: string;
  matiere: string;
}

const MOTS_VIDES = new Set(
  (
    'les des une un le la de du et en au aux a l d se sa son ses par pour sur dans avec ou que qui ' +
    'est the of and to in on for an ce cet cette mon ma mes ton ta tes leur leurs ' +
    // mots de structure des titres : ne disent rien de la notion (« Cours », « Exercices »…)
    'cours exercice exercices lecon lecons jeu jeux activite activites livre section unite ' +
    'chapitre qcm correction essai revision revisions'
  ).split(' '),
);

/** Forme de comparaison : minuscules, sans accents, ponctuation → espaces. */
export function forme(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function mots(s: string): Set<string> {
  // « nombres » ~ « nombre » : un s/x final ne distingue pas deux notions
  return new Set(
    forme(s)
      .split(' ')
      .filter((m) => m.length > 2 && !MOTS_VIDES.has(m))
      .map((m) => m.replace(/(?<=\p{L}{3})[sx]$/u, '')),
  );
}

/**
 * Pertinence 0-1 d'un contenu pour une notion : étiquette `notion:` identique = 1, titre identique
 * = 0,9, l'un contient l'autre = 0,8, sinon part des mots de la notion retrouvés (≥ 50 % et au
 * moins deux mots, mots de structure comme « Cours » ou « Exercices » ignorés).
 */
export function pertinence(notion: string, titres: string[], notions: string[] = []): number {
  const n = forme(notion);
  if (!n) return 0;
  if (notions.some((x) => forme(x) === n)) return 1;
  let meilleur = 0;
  const mn = mots(notion);
  for (const t of titres) {
    const f = forme(t);
    if (!f) continue;
    if (f === n) return 0.9;
    // l'un contient l'autre, à condition que le plus court porte au moins deux mots de sens
    const inclus = (court: string, long: string) =>
      mots(court).size >= 2 && ` ${long} `.includes(` ${court} `);
    if (inclus(f, n) || inclus(n, f)) {
      meilleur = Math.max(meilleur, 0.8);
      continue;
    }
    if (!mn.size) continue;
    const mt = mots(t);
    const communs = [...mn].filter((m) => mt.has(m)).length;
    const part = communs / mn.size;
    // un seul mot commun ne suffit pas (« le sujet et le verbe » ≠ « l'impératif des verbes »)
    if (part >= 0.5 && (communs >= 2 || mn.size === 1))
      meilleur = Math.max(meilleur, 0.45 + 0.3 * part);
  }
  return Math.round(meilleur * 100) / 100;
}

const notionsDe = (tags: string[]) =>
  tags.filter((t) => t.startsWith(PREFIXE_NOTION)).map((t) => t.slice(PREFIXE_NOTION.length));

const sansNumero = (titre: string) => titre.replace(/\s+—\s+Q\d+$/, '');

/** Ordre des résultats : déjà réussi en dernier, jamais fait d'abord, puis raté. */
const RANG_RESULTAT: Record<string, number> = {
  INCORRECT: 1,
  PARTIEL: 1,
  EN_ATTENTE: 2,
  CORRECT: 3,
};

/**
 * Leçons, exercices et activités à proposer pour UNE notion, dans la matière de la notion.
 * Fonction pure (testée) : les candidats sont déjà filtrés sur ce que l'élève a le droit de voir.
 */
export function recommander(
  notion: { notion: string; matiere: string },
  lecons: CandidatLecon[],
  exercices: CandidatExercice[],
  activites: CandidatActivite[],
): RecommandationsNotion {
  const meme = (m: string) => forme(m) === forme(notion.matiere);

  // Une seule leçon par chapitre : le chapitre d'un cours IA a une unité « Cours » et une unité
  // « Exercices » ; la pertinence est celle du meilleur des deux, mais on propose de REVOIR le cours.
  const parChapitre = new Map<string, { p: number; lecons: CandidatLecon[] }>();
  for (const l of lecons.filter((x) => meme(x.matiere))) {
    const p = pertinence(
      notion.notion,
      [l.titre, l.chapitre, `${l.chapitre} ${l.titre}`],
      l.notions,
    );
    if (p < REGLES_RECO.seuil) continue;
    const cle = `${l.coursId}/${l.chapitre}`;
    const g = parChapitre.get(cle) ?? { p: 0, lecons: [] };
    g.p = Math.max(g.p, p);
    g.lecons.push(l);
    parChapitre.set(cle, g);
  }
  const lec = [...parChapitre.values()]
    .map((g) => ({ p: g.p, l: g.lecons.find((l) => !/exercice/i.test(l.titre)) ?? g.lecons[0]! }))
    .sort((a, b) => b.p - a.p || Number(a.l.terminee) - Number(b.l.terminee));
  const leconsRetenues: RecommandationContenu[] = [];
  for (const { l, p } of lec) {
    leconsRetenues.push({
      type: 'LECON',
      id: l.id,
      titre: /^(cours|lecon|leçon|exercices?)$/i.test(l.titre.trim()) ? l.chapitre : l.titre,
      contexte: l.coursTitre,
      coursId: l.coursId,
      leconId: l.id,
      pertinence: p,
      deja: l.terminee,
    });
    if (leconsRetenues.length >= REGLES_RECO.lecons) break;
  }

  // un même exercice peut venir de l'entraînement libre ET d'une leçon : on garde le premier
  const uniques = [...new Map(exercices.map((e) => [e.id, e] as const)).values()];
  const ex = uniques
    .filter((e) => meme(e.matiere))
    .map((e) => ({
      e,
      p: pertinence(notion.notion, [sansNumero(e.titre)], notionsDe(e.tags)),
    }))
    .filter((x) => x.p >= REGLES_RECO.seuil)
    .sort(
      (a, b) =>
        (RANG_RESULTAT[a.e.dernier ?? ''] ?? 0) - (RANG_RESULTAT[b.e.dernier ?? ''] ?? 0) ||
        b.p - a.p,
    )
    .slice(0, REGLES_RECO.exercices)
    .map(({ e, p }): RecommandationContenu => ({
      type: 'EXERCICE',
      id: e.id,
      titre: e.titre,
      contexte: e.coursTitre,
      exerciceId: e.id,
      leconId: e.leconId,
      pertinence: p,
      deja: e.dernier === 'CORRECT',
      dernier: e.dernier,
    }));

  const act = activites
    .filter((a) => meme(a.matiere))
    .map((a) => ({ a, p: pertinence(notion.notion, [a.titre]) }))
    .filter((x) => x.p >= REGLES_RECO.seuil)
    .sort((a, b) => b.p - a.p)
    .slice(0, REGLES_RECO.activites)
    .map(({ a, p }): RecommandationContenu => ({
      type: 'ACTIVITE',
      id: a.id,
      titre: a.titre,
      contexte: a.coursTitre,
      coursId: a.coursId,
      jeuId: a.id,
      pertinence: p,
      deja: false,
    }));

  return {
    notion: notion.notion,
    matiere: notion.matiere,
    contenus: [...leconsRetenues, ...ex, ...act],
  };
}
