import { Prisma, PrismaClient } from '@prisma/client';

/** Modèles portant etablissementId : toute requête y est automatiquement cloisonnée. */
const TENANT_MODELS = new Set<string>([
  'Utilisateur',
  'Niveau',
  'Classe',
  'Groupe',
  'Matiere',
  'Competence',
  'Inscription',
  'Affectation',
  'ConsentementParental',
  'JournalAudit',
  'Exercice',
  'ExerciceVersion',
  'TraceApprentissage',
  'Devoir',
  'EvaluationManuelle',
  'Cours',
  'Module',
  'Chapitre',
  'Lecon',
  'LeconVersion',
  'ProgressionLecture',
  'Jeu',
  'ReponseActivite',
  'VisionnageVideo',
  'ActiviteJour',
  'ActiviteJourMatiere',
  'AppelIA',
  'Media',
  'LienActivite',
  'ParcoursReglages',
  'CompetencePrerequis',
  'CoursPrerequis',
  'CoursCompetence',
  'ParcoursRemediation',
  'RessourceGeneree',
  'RemediationEtape',
  'RevisionEspacee',
  'DeblocageCours',
  'UniteARevoir',
]);
const SOFT_DELETE_MODELS = new Set<string>([
  'Utilisateur',
  'Niveau',
  'Classe',
  'Groupe',
  'Matiere',
  'Competence',
  'Inscription',
  'Affectation',
  'ConsentementParental',
  'Exercice',
  'Devoir',
  'Cours',
  'Module',
  'Chapitre',
  'Lecon',
  'Jeu',
  'Media',
  'LienActivite',
  'ParcoursRemediation',
  'RessourceGeneree',
]);
const READ_OPS = new Set([
  'findMany',
  'findFirst',
  'findFirstOrThrow',
  'findUnique',
  'findUniqueOrThrow',
  'count',
  'aggregate',
  'groupBy',
]);
const WHERE_OPS = new Set([...READ_OPS, 'updateMany', 'deleteMany', 'update', 'delete', 'upsert']);

type Args = {
  where?: Record<string, unknown>;
  data?: unknown;
  create?: Record<string, unknown>;
};

/**
 * Client Prisma lié à un établissement : injecte etablissementId dans les filtres et les
 * créations, et masque les lignes supprimées (suppression douce). Un service ne peut donc
 * pas, par oubli, lire ou écrire les données d'un autre établissement.
 */
export function forTenant(client: PrismaClient, etablissementId: string) {
  return client.$extends({
    name: 'tenant',
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!TENANT_MODELS.has(model)) return query(args);
          const a = (args ?? {}) as Args;
          if (WHERE_OPS.has(operation)) {
            a.where = { ...(a.where ?? {}), etablissementId };
            if (READ_OPS.has(operation) && SOFT_DELETE_MODELS.has(model)) {
              a.where['deletedAt'] = null;
            }
          }
          if (operation === 'create') {
            a.data = { ...(a.data as object), etablissementId };
          }
          if (operation === 'createMany') {
            const d = a.data as object | object[];
            a.data = Array.isArray(d)
              ? d.map((row) => ({ ...row, etablissementId }))
              : { ...d, etablissementId };
          }
          if (operation === 'upsert') {
            a.create = { ...(a.create ?? {}), etablissementId };
          }
          return query(a as typeof args);
        },
      },
    },
  });
}

export type TenantClient = ReturnType<typeof forTenant>;
export type TenantTx = Prisma.TransactionClient;
