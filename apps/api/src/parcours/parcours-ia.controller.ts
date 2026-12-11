import { LiensAutoService } from './liens-auto.service';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { demarrerRemediationSchema } from '@lms/shared';
import { z } from 'zod';
import { AuthUser } from '../common/auth-user';
import { CurrentUser, Roles } from '../common/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { explicationIaSchema } from './controle-ia';
import { ParcoursIaService } from './parcours-ia.service';

const uuid = new ParseUUIDPipe();
const PILOTES = ['ENSEIGNANT', 'ADMINISTRATEUR'] as const;
const filtre = z.object({ statut: z.enum(['EN_ATTENTE', 'VALIDEE', 'REFUSEE']).optional() });
const modification = z.object({ explication: explicationIaSchema });

/**
 * Assistant pédagogique intelligent : ressources complémentaires générées par l'IA. L'IA ne
 * décide d'aucun accès : les routes d'accès aux cours restent celles du moteur pédagogique.
 */
@ApiTags('parcours-ia')
@Controller('parcours/ia')
export class ParcoursIaController {
  constructor(
    private readonly ia: ParcoursIaService,
    private readonly liens: LiensAutoService,
  ) {}

  /** « Générer une remédiation personnalisée » (élève, quota quotidien, lacune vérifiée côté serveur). */
  @Post('moi/remediations')
  @HttpCode(200)
  @Roles('ELEVE')
  generer(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(demarrerRemediationSchema)) dto: z.output<typeof demarrerRemediationSchema>,
  ) {
    return this.ia.genererPourEleve(u, dto.competenceId);
  }

  @Get('moi/ressources')
  @Roles('ELEVE')
  mesRessources(@CurrentUser() u: AuthUser) {
    return this.ia.mesRessources(u);
  }

  /** Mode enseignant : génération soumise à validation. */
  @Post('ressources')
  @HttpCode(200)
  @Roles(...PILOTES)
  genererEnseignant(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(demarrerRemediationSchema)) dto: z.output<typeof demarrerRemediationSchema>,
  ) {
    return this.ia.genererPourEnseignant(u, dto.competenceId);
  }

  /** Analyse automatique : relie exercices et leçons aux compétences et déduit les prérequis. */
  @Post('analyser')
  @HttpCode(200)
  @Roles(...PILOTES)
  analyser(@CurrentUser() u: AuthUser) {
    return this.liens.analyserTout(u, true);
  }

  @Get('ressources')
  @Roles(...PILOTES, 'RESPONSABLE_PEDAGOGIQUE')
  lister(@CurrentUser() u: AuthUser, @Query(new ZodPipe(filtre)) q: z.output<typeof filtre>) {
    return this.ia.lister(u, q.statut);
  }

  @Put('ressources/:id')
  @Roles(...PILOTES)
  modifier(
    @CurrentUser() u: AuthUser,
    @Param('id', uuid) id: string,
    @Body(new ZodPipe(modification)) dto: z.output<typeof modification>,
  ) {
    return this.ia.modifier(u, id, dto.explication);
  }

  @Post('ressources/:id/valider')
  @HttpCode(200)
  @Roles(...PILOTES)
  valider(@CurrentUser() u: AuthUser, @Param('id', uuid) id: string) {
    return this.ia.valider(u, id);
  }

  @Post('ressources/:id/refuser')
  @HttpCode(200)
  @Roles(...PILOTES)
  refuser(@CurrentUser() u: AuthUser, @Param('id', uuid) id: string) {
    return this.ia.refuser(u, id);
  }
}
