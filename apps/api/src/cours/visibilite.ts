import { TenantClient } from '../prisma/tenant';

/** Condition « le cours cible une classe où cet élève est inscrit » (filtre de relation Cours.classes). */
export function classesDeEleve(eleveId: string) {
  return {
    some: { classe: { inscriptions: { some: { eleveId, active: true, deletedAt: null } } } },
  };
}

/** Leçon proposée par un parcours de remédiation EN COURS de l'élève (relation Lecon.etapesRemediation). */
export function etapeEnCours(eleveId: string) {
  return { some: { parcours: { eleveId, statut: 'EN_COURS' as const, deletedAt: null } } };
}

/** Condition « un lien d'activité actif vise une classe de cet élève » (relation Jeu.liens). */
export function lienPourEleve(eleveId: string) {
  return {
    some: {
      deletedAt: null,
      classe: {
        deletedAt: null,
        inscriptions: { some: { eleveId, active: true, deletedAt: null } },
      },
    },
  };
}

/**
 * Leçon lisible par un élève : sa version publiée existe, son cours est publié (date de
 * publication atteinte, non supprimé) et l'élève est inscrit à l'une des classes ciblées.
 * Source unique de cette règle : lecture des cours, progression, accès aux exercices incrustés.
 */
export function leconPublieePourEleve(db: TenantClient, eleveId: string, leconId: string) {
  return db.lecon.findFirst({
    where: {
      id: leconId,
      versionPublieeId: { not: null },
      cours: { statut: 'PUBLIE', deletedAt: null, publieLe: { lte: new Date() } },
      // Cours de sa classe, OU ancienne leçon recommandée par une remédiation en cours.
      OR: [
        { cours: { classes: classesDeEleve(eleveId) } },
        { etapesRemediation: etapeEnCours(eleveId) },
      ],
    },
  });
}
