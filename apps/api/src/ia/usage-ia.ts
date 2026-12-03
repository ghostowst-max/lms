import { BadRequestException } from '@nestjs/common';

/** Une ligne `AppelIA` réduite aux champs utiles à l'agrégation. */
export interface LigneAppel {
  etablissementId: string;
  utilisateurId: string | null;
  fonction: string;
  modele: string | null;
  statut: string;
  tokensEntree: number;
  tokensSortie: number;
  tokensCacheLus: number;
  tokensCacheEcrits: number;
  coutMicroUsd: number;
  createdAt: Date;
}

export const SELECT_APPEL = {
  etablissementId: true,
  utilisateurId: true,
  fonction: true,
  modele: true,
  statut: true,
  tokensEntree: true,
  tokensSortie: true,
  tokensCacheLus: true,
  tokensCacheEcrits: true,
  coutMicroUsd: true,
  createdAt: true,
} as const;

const JOUR_MS = 86_400_000;

/** Mois demandé (`AAAA-MM`, défaut : mois courant UTC) -> bornes [debut, fin[. */
export function bornesMois(mois?: string) {
  const m = mois ?? new Date().toISOString().slice(0, 7);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) throw new BadRequestException('Mois invalide (AAAA-MM)');
  const [a, mm] = m.split('-').map(Number) as [number, number];
  const debut = new Date(Date.UTC(a, mm - 1, 1));
  const fin = new Date(Date.UTC(a, mm, 1));
  return { mois: m, debut, fin };
}

interface Totaux {
  appels: number;
  erreurs: number;
  tokensEntree: number;
  tokensSortie: number;
  tokensCacheLus: number;
  tokensCacheEcrits: number;
  coutMicroUsd: number;
}
const vide = (): Totaux => ({
  appels: 0,
  erreurs: 0,
  tokensEntree: 0,
  tokensSortie: 0,
  tokensCacheLus: 0,
  tokensCacheEcrits: 0,
  coutMicroUsd: 0,
});
function ajouter(t: Totaux, l: LigneAppel) {
  t.appels += 1;
  if (l.statut !== 'OK') t.erreurs += 1;
  t.tokensEntree += l.tokensEntree;
  t.tokensSortie += l.tokensSortie;
  t.tokensCacheLus += l.tokensCacheLus;
  t.tokensCacheEcrits += l.tokensCacheEcrits;
  t.coutMicroUsd += l.coutMicroUsd;
}
export function grouper(lignes: LigneAppel[], cle: (l: LigneAppel) => string) {
  const m = new Map<string, Totaux>();
  for (const l of lignes) {
    const k = cle(l);
    const t = m.get(k) ?? vide();
    ajouter(t, l);
    m.set(k, t);
  }
  return [...m.entries()]
    .map(([k, t]) => ({ cle: k, ...t }))
    .sort((a, b) => b.coutMicroUsd - a.coutMicroUsd || b.appels - a.appels);
}

/** Agrégats d'un mois : totaux, série jour par jour (tous les jours du mois), par fonction, modèle. */
export function agreger(lignes: LigneAppel[], debut: Date, fin: Date) {
  const totaux = vide();
  for (const l of lignes) ajouter(totaux, l);
  const parJour = new Map<string, Totaux>();
  for (let t = debut.getTime(); t < fin.getTime(); t += JOUR_MS)
    parJour.set(new Date(t).toISOString().slice(0, 10), vide());
  for (const l of lignes) {
    const j = parJour.get(l.createdAt.toISOString().slice(0, 10));
    if (j) ajouter(j, l);
  }
  return {
    totaux,
    jours: [...parJour.entries()].map(([jour, t]) => ({ jour, ...t })),
    parFonction: grouper(lignes, (l) => l.fonction),
    parModele: grouper(
      lignes.filter((l) => l.modele),
      (l) => l.modele!,
    ),
  };
}
