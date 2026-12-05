import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { oralSchema, remediationSchema } from '@lms/shared';
import type { z } from 'zod';
import { AuthUser } from '../common/auth-user';
import { CurrentUser, Roles } from '../common/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { AdaptationService } from './adaptation.service';

const uuid = new ParseUUIDPipe();

@ApiTags('adaptation')
@Controller('adaptation')
export class AdaptationController {
  constructor(private readonly adaptation: AdaptationService) {}

  /** « Mon parcours » : maîtrise de l'élève connecté par notion. */
  @Get('moi')
  @Roles('ELEVE')
  moi(@CurrentUser() u: AuthUser) {
    return this.adaptation.moi(u);
  }

  /** Entraînement IA de l'élève sur une de ses notions (quota par jour). */
  @Post('moi/remediation')
  @HttpCode(200)
  @Roles('ELEVE')
  remediation(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(remediationSchema)) dto: z.output<typeof remediationSchema>,
  ) {
    return this.adaptation.remediation(u, dto.notion);
  }

  /** Entraînement oral : tours restants aujourd'hui (élève). */
  @Get('moi/oral')
  @Roles('ELEVE', 'ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  oralRestants(@CurrentUser() u: AuthUser) {
    return this.adaptation.oralRestants(u);
  }

  /** Entraînement oral : un tour de parole (audio) → réponse du tuteur IA. */
  @Post('moi/oral')
  @HttpCode(200)
  @Roles('ELEVE', 'ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  oral(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(oralSchema)) dto: z.output<typeof oralSchema>,
  ) {
    return this.adaptation.oral(u, dto);
  }

  /** Maîtrise d'un élève pour le personnel (périmètre des statistiques, sinon 404). */
  @Get('classes/:classeId/eleves/:eleveId')
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  eleve(
    @CurrentUser() u: AuthUser,
    @Param('classeId', uuid) classeId: string,
    @Param('eleveId', uuid) eleveId: string,
  ) {
    return this.adaptation.eleve(u, classeId, eleveId);
  }

  /** Élève : l'IA explique sa réponse à un exercice (après correction automatique ou en attente). */
  @Post('moi/traces/:traceId/explication')
  @HttpCode(200)
  @Roles('ELEVE')
  explication(@CurrentUser() u: AuthUser, @Param('traceId', uuid) traceId: string) {
    return this.adaptation.expliquerTrace(u, traceId);
  }

  /** Élève : bilan de l'IA sur ses réponses à une activité, un livre ou un jeu. */
  @Post('moi/jeux/:jeuId/bilan')
  @HttpCode(200)
  @Roles('ELEVE')
  bilan(@CurrentUser() u: AuthUser, @Param('jeuId', uuid) jeuId: string) {
    return this.adaptation.bilanActivite(u, jeuId);
  }

  /** Personnel : remarques de l'IA sur les réponses d'un élève à une activité / un jeu. */
  @Post('jeux/:jeuId/eleves/:eleveId/remarques')
  @HttpCode(200)
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  remarquesActivite(
    @CurrentUser() u: AuthUser,
    @Param('jeuId', uuid) jeuId: string,
    @Param('eleveId', uuid) eleveId: string,
  ) {
    return this.adaptation.remarquesActivite(u, jeuId, eleveId);
  }
}
