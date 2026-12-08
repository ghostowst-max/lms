import { TenantClient } from '../prisma/tenant';

/** Condition « le cours cible une classe où cet élève est inscrit » (filtre de relation Cours.classes). */
export function classesDeEleve(eleveId: string) {
  return {
    some: { classe: { inscriptions: { some: { eleveId, active: true, deletedAt: null } } } },
  };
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
      cours: {
        statut: 'PUBLIE',
        deletedAt: null,
        publieLe: { lte: new Date() },
        classes: classesDeEleve(eleveId),
      },
    },
  });
}
