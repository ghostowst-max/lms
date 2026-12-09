export interface DevoirResume {
  id: string;
  titre: string;
  consigne: string | null;
  classeId: string;
  classe: { nom: string; niveau: { id: string; nom: string } };
  matiereId: string;
  matiere: { nom: string; code: string };
  ouvreLe: string;
  fermeLe: string;
  nbExercices: number;
  totalPoints: number;
}

/** L'accès au devoir reste contrôlé côté serveur. */
export function etatDevoir(r: Pick<DevoirResume, 'ouvreLe' | 'fermeLe'>, maintenant = Date.now()) {
  if (maintenant < Date.parse(r.ouvreLe)) return 'upcoming';
  return maintenant > Date.parse(r.fermeLe) ? 'closed' : 'open';
}

export const TON_DEVOIR = { open: 'success', upcoming: 'info', closed: 'neutral' } as const;

export interface DetailDevoir {
  id: string;
  titre: string;
  consigne: string | null;
  ouvert: boolean;
  ouvreLe: string;
  fermeLe: string;
  classe: DevoirResume['classe'];
  matiere: DevoirResume['matiere'];
  items: {
    exerciceId: string;
    points: number;
    titre: string;
    tentativesMax?: number | null;
  }[];
  mesResultats?: {
    total: number;
    sur: number;
    enAttente: boolean;
    details: {
      exerciceId: string;
      statut: string;
      points: number | null;
      tentatives: number;
      commentaire: string | null;
    }[];
  } | null;
}
