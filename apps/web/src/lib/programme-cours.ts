import type { CoursCarte } from '@/components/enfant';

export const REPARTITION_MATHS = [4, 4, 4, 4, 8, 8] as const;
export const SOUS_SECTIONS_FR = [
  'grammaire',
  'conjugaison',
  'expressionEcrite',
  'expressionOrale',
  'orthographe',
  'lexique',
  'vocabulaire',
  'projet',
] as const;

export type SousSection = (typeof SOUS_SECTIONS_FR)[number];
export type MatiereProgramme = 'MATH' | 'FR';
type Lecon = NonNullable<CoursCarte['leconsProgramme']>[number];

export function emplacementProgramme(
  matiere: MatiereProgramme,
  titre: string,
  module = '',
  chapitre = '',
) {
  const numero = Number(/\bunit[ée]\s+([1-6])\b/i.exec(`${titre} ${module}`)?.[1]);
  if (!numero) return null;
  if (matiere === 'MATH') return { semestre: numero <= 3 ? 1 : 2, unite: numero, section: null };
  const semestre = Number(
    /\bsemestre\s+([12])\b/i.exec(`${titre} ${module}`)?.[1] ?? (numero <= 3 ? 1 : 2),
  );
  const section =
    Number(/\bsection\s+(\d+)\b/i.exec(`${module} ${chapitre} ${titre}`)?.[1]) || null;
  return { semestre, unite: ((numero - 1) % 3) + 1, section };
}

export function categorieFr(texte: string): SousSection | null {
  const normalise = texte
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
    .replace(/^section\s+\d+\s*[–—:-]\s*/, '');
  if (/^(?:\d+(?:\.\d+)*\s+)?grammaire\b/.test(normalise)) return 'grammaire';
  if (/^(?:\d+(?:\.\d+)*\s+)?conjugaison\b/.test(normalise)) return 'conjugaison';
  if (/^(expression ecrite|ecrire|production ecrite|production de l.ecrit)\b/.test(normalise))
    return 'expressionEcrite';
  if (/^(expression orale|parler|production orale)\b/.test(normalise)) return 'expressionOrale';
  if (/^orthographe\b/.test(normalise)) return 'orthographe';
  if (/^lexique\b/.test(normalise)) return 'lexique';
  if (/^vocabulaire\b/.test(normalise)) return 'vocabulaire';
  if (/^projet\b/.test(normalise)) return 'projet';
  return null;
}

export function rubriqueFr(titre: string, chapitre: string, cours = '') {
  return (
    categorieFr(titre) ??
    categorieFr(chapitre) ??
    cours
      .split(/\s*[—–:]\s*/)
      .map(categorieFr)
      .find((categorie) => categorie !== null) ??
    null
  );
}

export interface CoursProgramme {
  coursId: string;
  id: string;
  titre: string;
  description: string | null;
  termine: boolean;
  sousSection: SousSection | null;
  section: number | null;
  semestre: number;
  unite: number;
  niveau?: string;
}

export function organiserProgramme(matiere: MatiereProgramme, liste: CoursCarte[]) {
  const cours: CoursProgramme[] = [];
  const autres: CoursCarte[] = [];
  for (const parent of liste) {
    const lecons = parent.leconsProgramme ?? [];
    const chapitres = new Set<string>();
    let placees = 0;
    for (const lecon of lecons) {
      const position = emplacementProgramme(matiere, parent.titre, lecon.section, lecon.chapitre);
      if (!position) continue;
      const sousSection =
        matiere === 'FR' ? rubriqueFr(lecon.titre, lecon.chapitre, parent.titre) : null;
      if (matiere === 'FR' && (!sousSection || ![1, 2].includes(position.section ?? 0))) continue;
      if (matiere === 'MATH' && chapitres.has(lecon.chapitreId)) continue;
      chapitres.add(lecon.chapitreId);
      placees++;
      cours.push({
        coursId: parent.id,
        id: lecon.id,
        titre: titreCarte(matiere, lecon),
        description: lecon.description ?? parent.description ?? null,
        termine: lecon.termine,
        sousSection,
        niveau: parent.niveau,
        ...position,
      });
    }
    if (!placees || (matiere === 'FR' && placees < lecons.length)) autres.push(parent);
  }
  return { cours, autres };
}

function titreCarte(matiere: MatiereProgramme, lecon: Lecon) {
  return matiere === 'MATH' ? lecon.titre.replace(/^Cours\s*:\s*/i, '') : lecon.titre;
}
