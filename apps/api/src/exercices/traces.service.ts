import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { contenuExerciceSchema, EnregistrerTraceInput, ResultatCorrection } from '@lms/shared';
import { AuthUser } from '../common/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import { corriger } from './correction';

export interface TraceEnregistree {
  reponseId: string;
  /** true si cette reponse avait deja ete enregistree (renvoi sans effet). */
  doublon: boolean;
  resultat: ResultatCorrection;
  tentative: number;
  explication: string | null;
}

/**
 * Enregistrement des traces d'apprentissage : ajout seul, idempotent sur `reponseId`.
 * Le serveur recalcule le resultat et le numero de tentative ; le client ne les impose jamais.
 */
@Injectable()
export class TracesService {
  constructor(private readonly prisma: PrismaService) {}

  async enregistrer(user: AuthUser, dto: EnregistrerTraceInput): Promise<TraceEnregistree> {
    if (user.role !== 'ELEVE') throw new ForbiddenException('Réservé aux élèves');
    const db = this.prisma.tenant(user.etablissementId);

    // Renvoi d'une reponse deja enregistree : on rejoue le resultat stocke, sans rien ecrire.
    const existante = await db.traceApprentissage.findFirst({ where: { id: dto.reponseId } });
    if (existante) return this.rejouer(user, dto, existante);

    const exercice = await db.exercice.findFirst({
      where: { id: dto.exerciceId, statut: 'PUBLIE' },
    });
    if (!exercice) throw new NotFoundException('Exercice introuvable');
    const version = await db.exerciceVersion.findFirst({
      where: { id: dto.exerciceVersionId, exerciceId: exercice.id },
    });
    if (!version) throw new NotFoundException('Version introuvable');

    const contenu = contenuExerciceSchema.parse(version.contenu);
    const resultat = corriger(contenu, dto.reponse);

    const precedentes = await db.traceApprentissage.count({
      where: { eleveId: user.id, exerciceId: exercice.id, exerciceVersionId: version.id },
    });
    if (version.tentativesMax !== null && precedentes >= version.tentativesMax) {
      throw new ForbiddenException('Nombre de tentatives atteint');
    }
    const tentative = precedentes + 1;

    try {
      await db.traceApprentissage.create({
        data: {
          id: dto.reponseId,
          eleveId: user.id,
          exerciceId: exercice.id,
          exerciceVersionId: version.id,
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
    return {
      reponseId: dto.reponseId,
      doublon: false,
      resultat,
      tentative,
      explication: version.explication,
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
