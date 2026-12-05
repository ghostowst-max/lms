import type { MaitriseNotion, NiveauMaitrise } from '@lms/shared';

/** Réglages du calcul de maîtrise (modifiables sans toucher au reste). */
export const REGLES_MAITRISE = {
  /** Poids d'une réponse = DECROISSANCE ^ (rang depuis la plus récente) : le récent compte plus. */
  decroissance: 0.7,
  /** Seules les N réponses les plus récentes d'une notion comptent. */
  fenetre: 8,
  seuilMaitrise: 0.8,
  seuilEnCours: 0.5,
} as const;

export interface ReponseNotee {
  notion: string;
  matiere: string;
  /** Score 0-1 de la réponse (corrigée automatiquement ou par l'enseignant). */
  score: number;
  date: Date;
}

/** Préfixe des étiquettes d'exercice qui nomment la notion travaillée (posé par l'IA). */
export const PREFIXE_NOTION = 'notion:';

/**
 * Notion d'un exercice : étiquette `notion:…` si présente (QCM de l'IA), sinon le titre sans le
 * suffixe « — Q3 » des questions générées.
 */
export function notionDe(ex: { titre: string; tags: string[] }): string {
  const tag = ex.tags.find((t) => t.startsWith(PREFIXE_NOTION));
  const n = tag ? tag.slice(PREFIXE_NOTION.length) : ex.titre.replace(/\s+—\s+Q\d+$/, '');
  return n.trim() || ex.titre;
}

export function niveauMaitrise(m: number): NiveauMaitrise {
  if (m >= REGLES_MAITRISE.seuilMaitrise) return 'MAITRISE';
  if (m >= REGLES_MAITRISE.seuilEnCours) return 'EN_COURS';
  return 'A_REVOIR';
}

/**
 * Maîtrise par notion : moyenne pondérée des scores des réponses les plus récentes (la dernière pèse
 * 1, la précédente 0,7, puis 0,49…). Tri : à revoir d'abord, puis en cours, puis maîtrisé ; à
 * niveau égal, la plus faible maîtrise d'abord.
 */
export function calculerMaitrise(reponses: ReponseNotee[]): MaitriseNotion[] {
  const groupes = new Map<string, ReponseNotee[]>();
  for (const r of reponses) {
    const cle = `${r.matiere}\u0000${r.notion.toLowerCase()}`;
    const g = groupes.get(cle) ?? [];
    g.push(r);
    groupes.set(cle, g);
  }
  const ordre: Record<NiveauMaitrise, number> = { A_REVOIR: 0, EN_COURS: 1, MAITRISE: 2 };
  return [...groupes.values()]
    .map((g) => {
      const recentes = [...g]
        .sort((a, b) => b.date.getTime() - a.date.getTime())
        .slice(0, REGLES_MAITRISE.fenetre);
      let somme = 0;
      let poids = 0;
      recentes.forEach((r, i) => {
        const w = REGLES_MAITRISE.decroissance ** i;
        somme += w * Math.max(0, Math.min(1, r.score));
        poids += w;
      });
      const maitrise = Math.round((somme / poids) * 100) / 100;
      const premiere = recentes[0]!;
      return {
        notion: premiere.notion,
        matiere: premiere.matiere,
        maitrise,
        niveau: niveauMaitrise(maitrise),
        reponses: g.length,
        derniere: premiere.date.toISOString(),
      };
    })
    .sort(
      (a, b) =>
        ordre[a.niveau] - ordre[b.niveau] ||
        a.maitrise - b.maitrise ||
        a.notion.localeCompare(b.notion, 'fr'),
    );
}
