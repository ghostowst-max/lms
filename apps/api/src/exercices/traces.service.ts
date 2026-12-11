import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import {
  AlerteLacune,
  contenuExerciceSchema,
  EnregistrerTraceInput,
  HistoriqueExercice,
  historiqueDevoirSchema,
  historiqueExerciceSchema,
  parametreVarianteSchema,
  reponseExerciceSchema,
  ResultatCorrection,
} from '@lms/shared';
import { AuthUser } from '../common/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import type { TenantClient } from '../prisma/tenant';
import { corriger } from './correction';
import { ParcoursService } from '../parcours/parcours.service';
import { ExercicesService, graineVariante } from './exercices.service';
import { genererValeurs, substituer } from './variantes';

export interface TraceEnregistree {
  reponseId: string;
  /** true si cette reponse avait deja ete enregistree (renvoi sans effet). */
  doublon: boolean;
  resultat: ResultatCorrection;
  tentative: number;
  explication: string | null;
  /** Présente quand l'élève cumule trop d'erreurs sur une compétence (réponse non correcte). */
  alerteLacune?: AlerteLacune | null;
}

/**
 * Enregistrement des traces d'apprentissage : ajout seul, idempotent sur `reponseId`.
 * Le serveur recalcule le resultat et le numero de tentative ; le client ne les impose jamais.
 */
@Injectable()
export class TracesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exercices: ExercicesService,
    private readonly parcours: ParcoursService,
  ) {}

  async enregistrer(user: AuthUser, dto: EnregistrerTraceInput): Promise<TraceEnregistree> {
    if (user.role !== 'ELEVE') throw new ForbiddenException('Réservé aux élèves');
    const db = this.prisma.tenant(user.etablissementId);

    // Renvoi d'une reponse deja enregistree : on rejoue le resultat stocke, sans rien ecrire.
    const existante = await db.traceApprentissage.findFirst({ where: { id: dto.reponseId } });
    if (existante) return this.rejouer(user, dto, existante);

    // Acces : devoir ouvert (heure du SERVEUR : la date de l'appareil est falsifiable ; la
    // synchronisation differee hors ligne sera traitee a l'etape 4) ou entrainement libre.
    if (new Date(dto.repondueLe).getTime() > Date.now() + 5 * 60_000)
      throw new BadRequestException('Horodatage dans le futur');
    const acces = await this.exercices.resoudreAcces(
      user,
      dto.exerciceId,
      dto.devoirId,
      new Date(),
      dto.exerciceVersionId,
      dto.leconId,
    );
    const exercice = { id: acces.exerciceId };
    const version = await db.exerciceVersion.findFirst({ where: { id: acces.versionId } });
    if (!version) throw new NotFoundException('Version introuvable');

    const precedentes = await db.traceApprentissage.count({
      where: { eleveId: user.id, exerciceId: exercice.id, exerciceVersionId: version.id },
    });
    if (version.tentativesMax !== null && precedentes >= version.tentativesMax) {
      throw new ForbiddenException('Nombre de tentatives atteint');
    }
    const tentative = precedentes + 1;

    // La variante est rederivee cote serveur : le client ne peut pas choisir ses valeurs.
    const valeurs = genererValeurs(
      z.array(parametreVarianteSchema).parse(version.parametres ?? []),
      graineVariante(user.id, version.id, tentative),
    );
    const contenu = substituer(contenuExerciceSchema.parse(version.contenu), valeurs);
    let resultat = corriger(contenu, dto.reponse);
    // Duree declaree par l'appareil (non verifiable) ; tolerance de 2 s pour la latence.
    if (version.dureeMaxSec !== null && dto.dureeMs > version.dureeMaxSec * 1000 + 2000) {
      resultat = { statut: 'INCORRECT', score: 0 };
    }

    try {
      await db.traceApprentissage.create({
        data: {
          id: dto.reponseId,
          eleveId: user.id,
          exerciceId: exercice.id,
          exerciceVersionId: version.id,
          devoirId: acces.devoirId,
          leconId: acces.leconId,
          reponse: dto.reponse as Prisma.InputJsonValue,
          resultat: resultat.statut,
          score: resultat.score,
          dureeMs: dto.dureeMs,
          tentative,
          indicesUtilises: dto.indicesUtilises,
          repondueLe: new Date(dto.repondueLe),
          deviceId: dto.deviceId ?? null,
        } as Prisma.TraceApprentissageUncheckedCreateInput,
      });
    } catch (e) {
      // Course : la meme reponse a ete inseree entre-temps par une autre requete.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        const apres = await db.traceApprentissage.findFirst({ where: { id: dto.reponseId } });
        if (apres) return this.rejouer(user, dto, apres);
      }
      throw e;
    }
    // Boucle adaptative, 100 % côté serveur : étapes de remédiation, révisions, déblocages.
    await this.parcours.apresTrace(
      user.etablissementId,
      user.id,
      exercice.id,
      resultat.score,
      resultat.statut,
    );
    const alerteLacune =
      resultat.statut === 'INCORRECT' || resultat.statut === 'PARTIEL'
        ? await this.parcours.alerteLacune(user.etablissementId, user.id, exercice.id)
        : null;
    return {
      reponseId: dto.reponseId,
      doublon: false,
      resultat,
      tentative,
      explication: version.explication,
      alerteLacune,
    };
  }

  async historique(
    user: AuthUser,
    exerciceId: string,
    q: z.infer<typeof historiqueExerciceSchema>,
  ): Promise<HistoriqueExercice> {
    const exercice = await this.exercices.detail(user, exerciceId);
    const db = this.prisma.tenant(user.etablissementId);
    const commun: Prisma.TraceApprentissageWhereInput = {
      exerciceId,
      ...(q.contexte === 'DEVOIR' ? { devoirId: { not: null } } : {}),
      ...(q.contexte === 'LECON' ? { leconId: { not: null } } : {}),
      ...(q.contexte === 'ENTRAINEMENT' ? { devoirId: null, leconId: null } : {}),
    };
    if (user.role === 'ENSEIGNANT') {
      const affecte = { enseignantId: user.id, deletedAt: null };
      const classes = await db.classe.findMany({
        where: { affectations: { some: affecte } },
        select: {
          id: true,
          affectations: { where: affecte, select: { matiereId: true } },
        },
      });
      // Une trace de leçon doit correspondre à la même classe que l'inscription
      // de l'élève et l'affectation de l'enseignant à la matière du cours.
      commun.OR = classes.flatMap((classe): Prisma.TraceApprentissageWhereInput[] => {
        const matieres = classe.affectations.map((a) => a.matiereId);
        const membre = {
          inscriptions: { some: { classeId: classe.id, active: true, deletedAt: null } },
        };
        return [
          { devoir: { classeId: classe.id, matiereId: { in: matieres }, deletedAt: null } },
          {
            devoirId: null,
            eleve: membre,
            lecon: {
              deletedAt: null,
              cours: {
                deletedAt: null,
                matiereId: { in: matieres },
                classes: { some: { classeId: classe.id } },
              },
            },
          },
          ...(matieres.includes(exercice.matiereId)
            ? [{ devoirId: null, leconId: null, eleve: membre }]
            : []),
        ];
      });
    }
    return this.listerTentatives(db, commun, q);
  }

  historiqueDevoir(user: AuthUser, devoirId: string, q: z.infer<typeof historiqueDevoirSchema>) {
    return this.listerTentatives(
      this.prisma.tenant(user.etablissementId),
      { devoirId, exerciceId: q.exerciceId },
      q,
    );
  }

  private async listerTentatives(
    db: TenantClient,
    perimetre: Prisma.TraceApprentissageWhereInput,
    q: z.infer<typeof historiqueExerciceSchema>,
  ): Promise<HistoriqueExercice> {
    const commun: Prisma.TraceApprentissageWhereInput = {
      ...perimetre,
      repondueLe: {
        gte: q.depuis ? new Date(q.depuis) : undefined,
        lt: q.avant ? new Date(q.avant) : undefined,
      },
      AND: q.q?.split(/\s+/).map((mot) => ({
        eleve: {
          deletedAt: null,
          OR: [
            { prenom: { contains: mot, mode: 'insensitive' } },
            { nom: { contains: mot, mode: 'insensitive' } },
          ],
        },
      })),
    };
    const evalue = { resultat: 'EN_ATTENTE' as const, evaluations: { some: {} } };
    const filtre: Prisma.TraceApprentissageWhereInput =
      q.resultat === 'EVALUE'
        ? evalue
        : q.resultat === 'EN_ATTENTE'
          ? { resultat: 'EN_ATTENTE', evaluations: { none: {} } }
          : q.resultat === 'ERREURS'
            ? { resultat: { in: ['PARTIEL', 'INCORRECT'] } }
            : { resultat: q.resultat };
    const [groupes, nbEvalues, lignes] = await db.$transaction(
      [
        db.traceApprentissage.groupBy({ by: ['resultat'], where: commun, _count: { _all: true } }),
        db.traceApprentissage.count({ where: { ...commun, ...evalue } }),
        db.traceApprentissage.findMany({
          where: { ...commun, ...filtre },
          orderBy: [{ repondueLe: 'desc' }, { id: 'desc' }],
          skip: (q.page - 1) * q.limit,
          take: q.limit,
          include: {
            eleve: { select: { prenom: true, nom: true, deletedAt: true } },
            exercice: { select: { id: true, titre: true } },
            devoir: {
              select: {
                id: true,
                titre: true,
                classe: { select: { nom: true } },
                items: { select: { exerciceId: true, points: true } },
              },
            },
            lecon: { select: { id: true, titre: true, coursId: true } },
            exerciceVersion: {
              select: {
                id: true,
                numero: true,
                contenu: true,
                enonce: true,
                parametres: true,
                dureeMaxSec: true,
              },
            },
            evaluations: {
              orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
              take: 1,
              select: { points: true, commentaire: true },
            },
          },
        }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    const bilan = { CORRECT: 0, PARTIEL: 0, INCORRECT: 0, EN_ATTENTE: 0, EVALUE: nbEvalues };
    for (const groupe of groupes) bilan[groupe.resultat] = groupe._count._all;
    bilan.EN_ATTENTE -= nbEvalues;
    const total =
      q.resultat === 'ERREURS'
        ? bilan.INCORRECT + bilan.PARTIEL
        : q.resultat
          ? bilan[q.resultat]
          : Object.values(bilan).reduce((a, b) => a + b, 0);
    return {
      total,
      bilan,
      items: lignes.map((l) => {
        const v = l.exerciceVersion;
        const reponse = reponseExerciceSchema.safeParse(l.reponse);
        const contenu = contenuExerciceSchema.safeParse(v.contenu);
        const parametres = z.array(parametreVarianteSchema).safeParse(v.parametres ?? []);
        const valeurs = genererValeurs(
          parametres.data ?? [],
          graineVariante(l.eleveId, v.id, l.tentative),
        );
        const sujet = contenu.success ? substituer(contenu.data, valeurs) : null;
        const evaluation = l.evaluations[0];
        const { prenom, nom, deletedAt } = l.eleve;
        return {
          id: l.id,
          exercice: l.exercice,
          eleve: deletedAt ? null : { prenom, nom },
          resultat: l.resultat === 'EN_ATTENTE' && evaluation ? 'EVALUE' : l.resultat,
          score: l.resultat === 'EN_ATTENTE' ? null : l.score,
          reponse: reponse.data ?? null,
          correction:
            sujet && reponse.success ? (corriger(sujet, reponse.data).details ?? null) : null,
          sujet: { numero: v.numero, enonce: substituer(v.enonce, valeurs), contenu: sujet },
          tentative: l.tentative,
          dureeMs: l.dureeMs,
          indicesUtilises: l.indicesUtilises,
          repondueLe: l.repondueLe.toISOString(),
          horsDelai: v.dureeMaxSec !== null && l.dureeMs > v.dureeMaxSec * 1000 + 2000,
          evaluation: evaluation
            ? {
                ...evaluation,
                sur:
                  l.devoir?.items.find((item) => item.exerciceId === l.exerciceId)?.points ?? null,
              }
            : null,
          devoir: l.devoir
            ? { id: l.devoir.id, titre: l.devoir.titre, classe: l.devoir.classe.nom }
            : null,
          lecon: l.lecon,
        };
      }),
    };
  }

  private async rejouer(
    user: AuthUser,
    dto: EnregistrerTraceInput,
    t: {
      id: string;
      eleveId: string;
      exerciceVersionId: string;
      resultat: string;
      score: number;
      tentative: number;
    },
  ): Promise<TraceEnregistree> {
    // Meme identifiant mais autre eleve ou autre exercice : collision, pas un renvoi.
    if (t.eleveId !== user.id || t.exerciceVersionId !== dto.exerciceVersionId) {
      throw new ConflictException('Identifiant de réponse déjà utilisé');
    }
    const version = await this.prisma
      .tenant(user.etablissementId)
      .exerciceVersion.findFirst({ where: { id: t.exerciceVersionId } });
    return {
      reponseId: t.id,
      doublon: true,
      resultat: { statut: t.resultat as ResultatCorrection['statut'], score: t.score },
      tentative: t.tentative,
      explication: version?.explication ?? null,
    };
  }
}
