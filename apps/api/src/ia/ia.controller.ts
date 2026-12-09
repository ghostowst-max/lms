import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CorrectionIa,
  correctionIaSchema,
  devoirQcmIaSchema,
  generationExerciceIaSchema,
  generationIaSchema,
  leconIaSchema,
  QuestionQcmIa,
} from '@lms/shared';
import type { z } from 'zod';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/auth-user';
import { ClientIp, CurrentUser, Roles } from '../common/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { IaPedagogieService } from './ia-pedagogie.service';
import { IaService, UsageIA } from './ia.service';

@ApiTags('ia')
@Controller('ia')
export class IaController {
  constructor(
    private readonly ia: IaService,
    private readonly audit: AuditService,
    private readonly pedagogie: IaPedagogieService,
  ) {}

  /** État du service IA et consommation du mois de l'établissement. */
  @Get('etat')
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  etat(@CurrentUser() u: AuthUser) {
    return this.ia.etat(u);
  }

  /** Consommation détaillée du mois (`mois=AAAA-MM`) pour l'établissement. */
  @Get('consommation')
  @Roles('ADMINISTRATEUR')
  consommation(@CurrentUser() u: AuthUser, @Query('mois') mois?: string) {
    return this.ia.rapportEtablissement(u, mois);
  }

  /** Consommation du mois de l'utilisateur connecté seulement (jamais celle des collègues). */
  @Get('ma-consommation')
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  maConsommation(@CurrentUser() u: AuthUser, @Query('mois') mois?: string) {
    return this.ia.rapportPersonnel(u, mois);
  }

  /** Consommation de toute la plateforme, par établissement (super-administrateur). */
  @Get('plateforme/consommation')
  @Roles('SUPER_ADMIN')
  plateforme(@Query('mois') mois?: string) {
    return this.ia.rapportPlateforme(mois);
  }

  /** Petit appel réel au modèle pour vérifier la configuration (quelques centièmes de centime). */
  @Post('diagnostic')
  @HttpCode(200)
  @Roles('ADMINISTRATEUR')
  async diagnostic(@CurrentUser() u: AuthUser, @ClientIp() ip: string | null) {
    const r = await this.ia.appeler<{
      resultat: { ok: boolean; message: string };
      usage: UsageIA;
    }>(u, 'DIAGNOSTIC', '/v1/diagnostic', {});
    await this.audit.log({
      etablissementId: u.etablissementId,
      acteurId: u.id,
      action: 'IA_DIAGNOSTIC',
      details: { modele: r.usage.modele },
      ip,
    });
    return { message: r.resultat.message, usage: r.usage };
  }

  /**
   * Atelier IA : correction d'une réponse ouverte (note, appréciation, points forts, conseil).
   * Le texte est saisi par l'enseignant ; aucune identité d'élève n'est envoyée au modèle.
   */
  @Post('corriger')
  @HttpCode(200)
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  async corriger(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(correctionIaSchema)) dto: z.output<typeof correctionIaSchema>,
  ) {
    return this.ia.appeler<{ resultat: CorrectionIa; usage: UsageIA }>(
      u,
      'CORRECTION',
      '/v1/corriger',
      dto,
    );
  }

  /** Atelier IA : génération de QCM sur un sujet (questions vérifiées par le service). */
  @Post('generer')
  @HttpCode(200)
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  async generer(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(generationIaSchema)) dto: z.output<typeof generationIaSchema>,
  ) {
    return this.ia.appeler<{ resultat: { questions: QuestionQcmIa[] }; usage: UsageIA }>(
      u,
      'GENERATION',
      '/v1/generer',
      dto,
    );
  }

  @Post('exercices')
  @HttpCode(200)
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR')
  genererExercice(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(generationExerciceIaSchema)) dto: z.output<typeof generationExerciceIaSchema>,
  ) {
    return this.pedagogie.genererExercice(u, dto);
  }

  /** Le QCM généré devient des exercices publiés (un essai) et un devoir pour la classe. */
  @Post('qcm/devoir')
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR')
  qcmEnDevoir(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(devoirQcmIaSchema)) dto: z.output<typeof devoirQcmIaSchema>,
  ) {
    return this.pedagogie.qcmEnDevoir(u, dto);
  }

  /** Remarques de l'IA sur les résultats d'un élève à un devoir (identité non transmise). */
  @Post('devoirs/:id/eleves/:eleveId/remarques')
  @HttpCode(200)
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  remarques(
    @CurrentUser() u: AuthUser,
    @Param('id', new ParseUUIDPipe()) devoirId: string,
    @Param('eleveId', new ParseUUIDPipe()) eleveId: string,
  ) {
    return this.pedagogie.remarquesEleve(u, devoirId, eleveId);
  }

  /** Proposition de l'IA pour une réponse ouverte « à corriger » d'un devoir (non enregistrée). */
  @Post('traces/:traceId/proposition')
  @HttpCode(200)
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR')
  proposition(@CurrentUser() u: AuthUser, @Param('traceId', new ParseUUIDPipe()) traceId: string) {
    return this.pedagogie.propositionCorrection(u, traceId);
  }

  /** Leçon rédigée par l'IA (document de leçon validé), à insérer dans l'éditeur. */
  @Post('lecon')
  @HttpCode(200)
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR')
  lecon(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(leconIaSchema)) dto: z.output<typeof leconIaSchema>,
  ) {
    return this.pedagogie.genererLecon(u, dto);
  }
}
