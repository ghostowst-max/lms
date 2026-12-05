import type { Tentative } from '@lms/shared';
import { estCorrecte, QuestionLivre } from '../cours/zones-livre';

export type ResultatActivite = 'CORRECT' | 'INCORRECT' | 'EN_ATTENTE';

/** Une réponse d'activité, de livre ou de jeu, lisible par l'IA (texte seulement). */
export interface QuestionActivite {
  enonce: string;
  bonne: string | null;
  rep: string | null;
  resultat: ResultatActivite;
}

/** Réponse notée (pour la maîtrise) : 1 juste, 0 faux. */
export interface PointActivite {
  score: number;
  date: Date;
}

const res = (ok: boolean | null): ResultatActivite =>
  ok === null ? 'EN_ATTENTE' : ok ? 'CORRECT' : 'INCORRECT';

/**
 * Réponses d'une activité :
 * - zones « texte » d'un livre interactif (libellé de la fiche réponses s'il existe, réponse
 *   attendue, réponse de l'élève) ; les choix d'un livre ne sont que des identifiants de zones,
 *   inutiles pour le modèle : ils comptent seulement dans la maîtrise ;
 * - journal des tentatives (question, réponse, juste/faux) des activités et des jeux.
 * Erreurs d'abord, puis réponses libres, puis réussites ; doublons retirés ; 40 au plus.
 */
export function questionsActivite(
  questions: QuestionLivre[] | null,
  etat: Record<string, string>,
  tentatives: Tentative[],
): QuestionActivite[] {
  const liste: QuestionActivite[] = [];
  for (const q of questions ?? []) {
    const v = etat[q.cle];
    if (!v || q.type !== 'texte') continue;
    liste.push({
      enonce: q.libelle ? `${q.libelle} (page ${q.page})` : `Zone à compléter, page ${q.page}`,
      bonne: q.attendu[0] ?? null,
      rep: v.slice(0, 500),
      resultat: res(estCorrecte(q, v)),
    });
  }
  for (const t of [...tentatives].reverse().slice(0, 80)) {
    liste.push({
      enonce: t.q?.trim() || 'Question de l’activité',
      bonne: null,
      rep: t.r?.slice(0, 300) ?? null,
      resultat: res(t.ok),
    });
  }
  const ordre: Record<ResultatActivite, number> = { INCORRECT: 0, EN_ATTENTE: 1, CORRECT: 2 };
  const vus = new Set<string>();
  return liste
    .sort((a, b) => ordre[a.resultat] - ordre[b.resultat])
    .filter((x) => {
      const cle = `${x.enonce}\u0000${x.rep ?? ''}`;
      if (vus.has(cle)) return false;
      vus.add(cle);
      return true;
    })
    .slice(0, 40);
}

/** Points de maîtrise d'une activité : zones corrigeables d'un livre + tentatives notées. */
export function pointsActivite(
  questions: QuestionLivre[] | null,
  etat: Record<string, string>,
  tentatives: Tentative[],
  majLe: Date,
): PointActivite[] {
  const points: PointActivite[] = [];
  // Livre : toutes les zones ont la même date (état enregistré) -> un seul point = part de justes.
  let bonnes = 0;
  let corrigees = 0;
  for (const q of questions ?? []) {
    const ok = estCorrecte(q, etat[q.cle]);
    if (ok === null) continue;
    corrigees++;
    if (ok) bonnes++;
  }
  if (corrigees) points.push({ score: bonnes / corrigees, date: majLe });
  for (const t of tentatives)
    if (t.ok !== null) points.push({ score: t.ok ? 1 : 0, date: new Date(t.t) });
  return points;
}
