import { Body, Controller, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  creerCoursIaSchema,
  exercicesLeconIaSchema,
  jeuCoursIaSchema,
  planCoursIaSchema,
  redigerLeconIaSchema,
} from '@lms/shared';
import type { z } from 'zod';
import { AuthUser } from '../common/auth-user';
import { CurrentUser, Roles } from '../common/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { IaCoursService } from './ia-cours.service';

const uuid = new ParseUUIDPipe();

/** Création d'un cours complet par l'IA (étapes pilotées par la page « Créer un cours avec l'IA »). */
@ApiTags('ia')
@Controller('ia/cours')
@Roles('ENSEIGNANT', 'ADMINISTRATEUR')
export class IaCoursController {
  constructor(private readonly service: IaCoursService) {}

  @Post('plan')
  @HttpCode(200)
  plan(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(planCoursIaSchema)) dto: z.output<typeof planCoursIaSchema>,
  ) {
    return this.service.plan(u, dto);
  }

  @Post()
  creer(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(creerCoursIaSchema)) dto: z.output<typeof creerCoursIaSchema>,
  ) {
    return this.service.creer(u, dto);
  }

  @Post('lecons/:leconId/rediger')
  @HttpCode(200)
  rediger(
    @CurrentUser() u: AuthUser,
    @Param('leconId', uuid) leconId: string,
    @Body(new ZodPipe(redigerLeconIaSchema)) dto: z.output<typeof redigerLeconIaSchema>,
  ) {
    return this.service.rediger(u, leconId, dto);
  }

  @Post('lecons/:leconId/exercices')
  @HttpCode(200)
  exercices(
    @CurrentUser() u: AuthUser,
    @Param('leconId', uuid) leconId: string,
    @Body(new ZodPipe(exercicesLeconIaSchema)) dto: z.output<typeof exercicesLeconIaSchema>,
  ) {
    return this.service.exercicesLecon(u, leconId, dto);
  }

  @Post(':coursId/jeu')
  @HttpCode(200)
  jeu(
    @CurrentUser() u: AuthUser,
    @Param('coursId', uuid) coursId: string,
    @Body(new ZodPipe(jeuCoursIaSchema)) dto: z.output<typeof jeuCoursIaSchema>,
  ) {
    return this.service.jeu(u, coursId, dto);
  }
}
