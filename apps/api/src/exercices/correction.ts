import type { ContenuExercice, ReponseExercice, ResultatCorrection } from '@lms/shared';
import { closeEnough, equivalent, ExpressionError, valueOf } from './math-expr';

/** Minuscules, sans accents, espaces compactés : « Été  » == « ete ». */
export function normaliser(s: string, sensibleCasse = false): string {
  const base = s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
  return sensibleCasse ? base : base.toLowerCase();
}

const INCORRECT: ResultatCorrection = { statut: 'INCORRECT', score: 0 };

function depuisScore(score: number, details?: Record<string, boolean>): ResultatCorrection {
  const s = Math.max(0, Math.min(1, score));
  const statut = s >= 1 ? 'CORRECT' : s > 0 ? 'PARTIEL' : 'INCORRECT';
  return details ? { statut, score: s, details } : { statut, score: s };
}

/** Parse un nombre saisi par l'élève : « 3,14 », « -2 », « 1 000 ». Renvoie null si invalide. */
function nombre(saisie: string): number | null {
  const t = saisie.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
}

/** Marqueurs `[[id]]` présents dans un texte à trous (utile pour valider la création). */
export function idsTrous(texte: string): string[] {
  return [...texte.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1] as string);
}

/**
 * Correction déterministe d'une réponse. Fonction pure : aucun accès base, aucun hasard.
 * Une réponse dont le type ne correspond pas à l'exercice est incorrecte (jamais d'exception).
 * Les questions ouvertes ne sont pas corrigées ici : statut EN_ATTENTE (correction manuelle,
 * puis IA à l'étape 3).
 */
export function corriger(contenu: ContenuExercice, reponse: ReponseExercice): ResultatCorrection {
  if (contenu.type !== reponse.type) return INCORRECT;

  switch (contenu.type) {
    case 'QCM_UNIQUE': {
      const r = reponse as Extract<ReponseExercice, { type: 'QCM_UNIQUE' }>;
      return r.choix === contenu.bonne ? { statut: 'CORRECT', score: 1 } : INCORRECT;
    }

    case 'QCM_MULTIPLE': {
      const r = reponse as Extract<ReponseExercice, { type: 'QCM_MULTIPLE' }>;
      const choisis = new Set(r.choix);
      const bonnes = new Set(contenu.bonnes);
      const details: Record<string, boolean> = {};
      let justes = 0;
      let faux = 0;
      for (const o of contenu.options) {
        const ok = choisis.has(o.id) === bonnes.has(o.id);
        details[o.id] = ok;
        if (choisis.has(o.id)) {
          if (bonnes.has(o.id)) justes++;
          else faux++;
        }
      }
      // Crédit partiel : chaque mauvaise case annule une bonne ; jamais négatif.
      return depuisScore((justes - faux) / contenu.bonnes.length, details);
    }

    case 'VRAI_FAUX': {
      const r = reponse as Extract<ReponseExercice, { type: 'VRAI_FAUX' }>;
      return r.valeur === contenu.reponse ? { statut: 'CORRECT', score: 1 } : INCORRECT;
    }

    case 'TEXTE_A_TROUS': {
      const r = reponse as Extract<ReponseExercice, { type: 'TEXTE_A_TROUS' }>;
      const details: Record<string, boolean> = {};
      let justes = 0;
      for (const trou of contenu.trous) {
        const saisie = r.trous[trou.id];
        const ok =
          saisie !== undefined &&
          trou.acceptees.some(
            (a) => normaliser(a, trou.sensibleCasse) === normaliser(saisie, trou.sensibleCasse),
          );
        details[trou.id] = ok;
        if (ok) justes++;
      }
      return depuisScore(justes / contenu.trous.length, details);
    }

    case 'ASSOCIATION': {
      const r = reponse as Extract<ReponseExercice, { type: 'ASSOCIATION' }>;
      const details: Record<string, boolean> = {};
      let justes = 0;
      for (const p of contenu.paires) {
        const ok = r.liens[p.id] === p.id;
        details[p.id] = ok;
        if (ok) justes++;
      }
      return depuisScore(justes / contenu.paires.length, details);
    }

    case 'GLISSER_DEPOSER': {
      const r = reponse as Extract<ReponseExercice, { type: 'GLISSER_DEPOSER' }>;
      const details: Record<string, boolean> = {};
      let justes = 0;
      for (const e of contenu.elements) {
        const ok = r.placements[e.id] === e.zoneId;
        details[e.id] = ok;
        if (ok) justes++;
      }
      return depuisScore(justes / contenu.elements.length, details);
    }

    case 'CLASSEMENT': {
      const r = reponse as Extract<ReponseExercice, { type: 'CLASSEMENT' }>;
      const details: Record<string, boolean> = {};
      let justes = 0;
      contenu.elements.forEach((e, i) => {
        const ok = r.ordre[i] === e.id;
        details[e.id] = ok;
        if (ok) justes++;
      });
      // Un doublon ou une longueur différente ne peut pas être un classement correct.
      const valide =
        r.ordre.length === contenu.elements.length && new Set(r.ordre).size === r.ordre.length;
      return valide ? depuisScore(justes / contenu.elements.length, details) : INCORRECT;
    }

    case 'REPONSE_COURTE': {
      const r = reponse as Extract<ReponseExercice, { type: 'REPONSE_COURTE' }>;
      if (contenu.numerique) {
        const v = nombre(r.texte);
        const ok =
          v !== null && closeEnough(v, contenu.numerique.valeur, contenu.numerique.tolerance);
        return ok ? { statut: 'CORRECT', score: 1 } : INCORRECT;
      }
      const saisie = normaliser(r.texte, contenu.sensibleCasse);
      const ok =
        saisie !== '' &&
        contenu.acceptees.some((a) => normaliser(a, contenu.sensibleCasse) === saisie);
      return ok ? { statut: 'CORRECT', score: 1 } : INCORRECT;
    }

    case 'OUVERTE':
      return { statut: 'EN_ATTENTE', score: 0 };

    case 'MATHS': {
      const r = reponse as Extract<ReponseExercice, { type: 'MATHS' }>;
      try {
        const ok =
          contenu.mode === 'VALEUR'
            ? closeEnough(valueOf(r.formule), valueOf(contenu.attendue), contenu.tolerance)
            : equivalent(r.formule, contenu.attendue, contenu.variables, contenu.tolerance);
        return ok ? { statut: 'CORRECT', score: 1 } : INCORRECT;
      } catch (e) {
        if (e instanceof ExpressionError) return INCORRECT; // saisie illisible = fausse
        throw e;
      }
    }
  }
}
