/**
 * Rapprochement lexical (sans IA) entre un texte pédagogique (titre d'exercice, d'unité…) et le
 * libellé d'une compétence. Sert de premier filtre gratuit et instantané ; l'IA n'est appelée que
 * lorsque ce filtre ne trouve rien. Accents, pluriels et mots de structure sont ignorés.
 */

const MOTS_VIDES = new Set([
  'les',
  'des',
  'une',
  'un',
  'le',
  'la',
  'de',
  'du',
  'et',
  'ou',
  'en',
  'au',
  'aux',
  'sur',
  'dans',
  'par',
  'pour',
  'avec',
  'sans',
  'que',
  'qui',
  'est',
  'sont',
  'ses',
  'ces',
  'son',
  'sa',
  'leur',
  'cours',
  'lecon',
  'unite',
  'section',
  'exercice',
  'exercices',
  'question',
  'questions',
  'calcule',
  'calculer',
  'ecris',
  'ecrire',
  'donne',
  'trouve',
  'quel',
  'quelle',
  'quels',
  'quelles',
  'cette',
  'cet',
  'tu',
  'te',
  'ton',
  'ta',
  'tes',
  'nous',
  'vous',
  'faire',
  'fait',
  'remediation',
  'evaluation',
  'facile',
  'moyen',
  'difficile',
  'defi',
  'jeu',
  'activite',
]);

const sansAccent = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const racine = (m: string) => (m.length > 4 ? m.replace(/(s|x)$/, '') : m);

/** Mots significatifs d'un texte (≥ 3 lettres, sans mots vides, pluriels ramenés au singulier). */
export function mots(texte: string): Set<string> {
  return new Set(
    sansAccent(texte)
      .split(/[^a-z0-9]+/)
      .filter((m) => m.length >= 3 && !MOTS_VIDES.has(m))
      .map(racine),
  );
}

/** Deux mots sont « le même » s'ils sont égaux ou partagent un long début (addition / additionner). */
function memeMot(a: string, b: string): boolean {
  if (a === b) return true;
  const min = Math.min(a.length, b.length);
  if (min < 5) return false;
  let i = 0;
  while (i < min && a[i] === b[i]) i++;
  return i >= Math.max(5, Math.ceil(min * 0.8));
}

/**
 * Part des mots du libellé de la compétence retrouvés dans le texte (0-1). Un libellé d'un seul
 * mot court n'est jamais décisif (trop ambigu) : il plafonne à 0,5.
 */
export function proximite(texte: string, libelle: string): number {
  const cible = mots(libelle);
  if (cible.size === 0) return 0;
  const source = [...mots(texte)];
  let commun = 0;
  for (const m of cible) if (source.some((s) => memeMot(s, m))) commun++;
  const part = commun / cible.size;
  return cible.size === 1 ? Math.min(part, 0.5) : part;
}

export interface CandidatCompetence {
  id: string;
  libelle: string;
  code?: string;
  niveauOrdre: number;
}

/** Meilleures compétences pour un texte ; ex æquo départagés par le niveau le plus proche. */
export function meilleuresCompetences(
  texte: string,
  candidats: CandidatCompetence[],
  options: { seuil: number; max: number; niveauOrdre?: number },
): { id: string; score: number }[] {
  const ref = options.niveauOrdre ?? Number.POSITIVE_INFINITY;
  return candidats
    .map((c) => ({
      id: c.id,
      score: Math.max(proximite(texte, c.libelle), c.code ? proximite(texte, c.code) : 0),
      ecart: Number.isFinite(ref) ? Math.abs(ref - c.niveauOrdre) : 0,
    }))
    .filter((x) => x.score >= options.seuil)
    .sort((a, b) => b.score - a.score || a.ecart - b.ecart)
    .slice(0, options.max)
    .map(({ id, score }) => ({ id, score }));
}

/**
 * Prérequis probables d'une compétence : compétences de la même matière à un niveau STRICTEMENT
 * antérieur dont le libellé recoupe le sien (les plus proches en niveau d'abord). Strictement
 * antérieur = jamais de boucle.
 */
export function prerequisProbables(
  cible: CandidatCompetence,
  autres: CandidatCompetence[],
  options: { seuil: number; max: number },
): string[] {
  return autres
    .filter((a) => a.id !== cible.id && a.niveauOrdre < cible.niveauOrdre)
    .map((a) => ({
      id: a.id,
      score: proximite(cible.libelle, a.libelle),
      ecart: cible.niveauOrdre - a.niveauOrdre,
    }))
    .filter((x) => x.score >= options.seuil)
    .sort((a, b) => a.ecart - b.ecart || b.score - a.score)
    .slice(0, options.max)
    .map((x) => x.id);
}
