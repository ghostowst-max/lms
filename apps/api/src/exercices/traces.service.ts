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
  contenuExerciceSchema,
  EnregistrerTraceInput,
  parametreVarianteSchema,
  ResultatCorrection,
} from '@lms/shared';
import { AuthUser } from '../common/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import { corriger } from './correction';
import { ExercicesService, graineVariante } from './exercices.service';
import { genererValeurs, substituer } from './variantes';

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
  constructor(
    private readonly prisma: PrismaService,
    private readonly exercices: ExercicesService,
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
