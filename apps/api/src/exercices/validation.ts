import { TYPE_PAR_MODELE, type ContenuExercice, type ParametreVariante } from '@lms/shared';
import { idsTrous } from './correction';
import { parse, ExpressionError } from './math-expr';
import { genererValeurs, substituer } from './variantes';

const doublons = (ids: string[]): boolean => new Set(ids).size !== ids.length;

/**
 * Cohérence interne d'un contenu (que le schéma Zod ne peut pas exprimer). Renvoie la liste
 * des problèmes, vide si le contenu est publiable.
 */
export function verifierContenu(c: ContenuExercice, parametres: ParametreVariante[]): string[] {
  const e: string[] = [];
  if ('modele' in c && c.modele && TYPE_PAR_MODELE[c.modele] !== c.type)
    e.push('Le modèle ne correspond pas au type de l’exercice');
  switch (c.type) {
    case 'QCM_UNIQUE': {
      const ids = c.options.map((o) => o.id);
      if (doublons(ids)) e.push('Identifiants d’options en double');
      if (!ids.includes(c.bonne)) e.push('La bonne réponse n’est pas une option');
      break;
    }
    case 'QCM_MULTIPLE': {
      const ids = c.options.map((o) => o.id);
      if (doublons(ids)) e.push('Identifiants d’options en double');
      if (doublons(c.bonnes) || c.bonnes.some((b) => !ids.includes(b)))
        e.push('Les bonnes réponses doivent être des options distinctes');
      break;
    }
    case 'TEXTE_A_TROUS': {
      const marques = idsTrous(c.texte);
      const ids = c.trous.map((t) => t.id);
      if (doublons(ids)) e.push('Identifiants de trous en double');
      if (
        doublons(marques) ||
        marques.length !== ids.length ||
        marques.some((m) => !ids.includes(m))
      )
        e.push('Les marqueurs [[id]] du texte doivent correspondre exactement aux trous');
      break;
    }
    case 'ASSOCIATION':
      if (doublons(c.paires.map((p) => p.id))) e.push('Identifiants de paires en double');
      break;
    case 'GLISSER_DEPOSER': {
      const zones = c.zones.map((z) => z.id);
      if (doublons(zones) || doublons(c.elements.map((x) => x.id)))
        e.push('Identifiants en double');
      if (c.elements.some((x) => !zones.includes(x.zoneId)))
        e.push('Un élément référence une zone inexistante');
      break;
    }
    case 'CLASSEMENT':
      if (doublons(c.elements.map((x) => x.id))) e.push('Identifiants d’éléments en double');
      break;
    case 'REPONSE_COURTE':
      if (!c.numerique && c.acceptees.length === 0)
        e.push('Indiquez au moins une réponse acceptée ou une valeur numérique');
      break;
    case 'MATHS':
      try {
        // Essai avec une variante réelle : l'expression doit être lisible une fois les
        // paramètres remplacés.
        const att = substituer(c.attendue, genererValeurs(parametres, 'validation'));
        parse(att);
      } catch (err) {
        if (err instanceof ExpressionError) e.push(`Expression attendue invalide : ${err.message}`);
        else throw err;
      }
      break;
    case 'OUVERTE':
      break;
  }
  if (doublons(parametres.map((p) => p.nom))) e.push('Noms de paramètres en double');
  return e;
}

/** Projection « élève » : aucune bonne réponse, éléments mélangés de façon reproductible. */
export function contenuPublic(c: ContenuExercice, melange: <T>(l: readonly T[]) => T[]): unknown {
  switch (c.type) {
    case 'QCM_UNIQUE':
      return { type: c.type, options: melange(c.options) };
    case 'QCM_MULTIPLE':
      return { type: c.type, options: melange(c.options) };
    case 'VRAI_FAUX':
      return { type: c.type };
    case 'TEXTE_A_TROUS':
      return { type: c.type, texte: c.texte, trous: c.trous.map((t) => t.id) };
    case 'ASSOCIATION':
      return {
        type: c.type,
        gauche: c.paires.map((p) => ({ id: p.id, texte: p.gauche })),
        droite: melange(c.paires.map((p) => ({ id: p.id, texte: p.droite }))),
      };
    case 'GLISSER_DEPOSER':
      return {
        type: c.type,
        zones: c.zones,
        elements: melange(c.elements.map((x) => ({ id: x.id, texte: x.texte }))),
      };
    case 'CLASSEMENT':
      return { type: c.type, elements: melange(c.elements) };
    case 'REPONSE_COURTE':
      return { type: c.type, numerique: c.numerique !== undefined };
    case 'OUVERTE':
      return { type: c.type };
    case 'MATHS':
      return { type: c.type, variables: c.variables };
  }
}
