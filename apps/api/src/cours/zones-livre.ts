/**
 * Zones de réponse d'un livre interactif (« La magie des mots ») : le HTML déclare
 * `var EXO = [...]` (zones `in` = champ texte, `ch` = choix dans un groupe `g`, `ok` = bon choix)
 * et `var FROM = n, TO = m` (pages affichées par ce livre). On les relit côté serveur pour montrer
 * à l'enseignant la réponse attendue et corriger avec la même normalisation que le livre.
 */

interface ZoneBrute {
  k?: unknown;
  id?: unknown;
  p?: unknown;
  a?: unknown;
  g?: unknown;
  ok?: unknown;
  t?: unknown;
}

export interface QuestionLivre {
  /** Clé dans l'état enregistré : id de la zone, ou `g:<groupe>` pour un choix. */
  cle: string;
  page: number;
  type: 'texte' | 'choix';
  /** Réponses acceptées (texte) ou id du bon choix ; vide = réponse libre, non corrigée. */
  attendu: string[];
  /** Pour un choix : ids des options du groupe, dans l'ordre du livre. */
  options?: string[];
  /** Question de la fiche réponses (sans place sur la page) : son libellé, ex. « Ex. 2 b ». */
  libelle?: string;
}

/** Même normalisation que le livre : casse, accents, espaces et points finaux ignorés. */
export function normaliser(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[.\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^\s+/, '');
}

export function questionsDuLivre(html: string): QuestionLivre[] | null {
  const m = /var EXO = (\[[\s\S]*?\]);\s*\n/.exec(html);
  if (!m?.[1]) return null;
  let zones: ZoneBrute[];
  try {
    const v: unknown = JSON.parse(m[1]);
    if (!Array.isArray(v)) return null;
    zones = v as ZoneBrute[];
  } catch {
    return null;
  }
  const bornes = /var FROM = (\d+), TO = (\d+)/.exec(html);
  const de = bornes ? Number(bornes[1]) : -Infinity;
  const a = bornes ? Number(bornes[2]) : Infinity;

  const questions: QuestionLivre[] = [];
  const groupes = new Map<string, QuestionLivre>();
  for (const z of zones) {
    const page = typeof z.p === 'number' ? z.p : NaN;
    if (typeof z.id !== 'string' || !(page >= de && page <= a)) continue;
    if (z.k === 'in') {
      const attendu = Array.isArray(z.a)
        ? z.a.filter((x): x is string => typeof x === 'string')
        : [];
      const q: QuestionLivre = { cle: z.id, page, type: 'texte', attendu };
      if (typeof z.t === 'string' && z.t) q.libelle = z.t.slice(0, 200);
      questions.push(q);
    } else if (z.k === 'ch' && (typeof z.g === 'string' || typeof z.g === 'number')) {
      const cle = `g:${String(z.g)}`;
      let q = groupes.get(cle);
      if (!q) {
        q = { cle, page, type: 'choix', attendu: [], options: [] };
        groupes.set(cle, q);
        questions.push(q);
      }
      q.options?.push(z.id);
      if (z.ok === true) q.attendu.push(z.id);
    }
  }
  return questions.sort((x, y) => x.page - y.page);
}

/** true/false si la question est corrigeable et répondue, null sinon (vide ou réponse libre). */
export function estCorrecte(q: QuestionLivre, valeur: string | undefined): boolean | null {
  if (!valeur || q.attendu.length === 0) return null;
  if (q.type === 'choix') return q.attendu.includes(valeur);
  const v = normaliser(valeur);
  return q.attendu.some((x) => normaliser(x) === v);
}
