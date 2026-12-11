import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { reponsesQuizSchema } from '@lms/shared';
import { z } from 'zod';
import { AuthUser } from '../common/auth-user';
import { CurrentUser, Roles } from '../common/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { UnitesARevoirService } from './unites-a-revoir.service';

const id = new ParseUUIDPipe();

/** Rattrapage d'une unité dont l'activité a été ratée : relire, puis réussir le quiz. */
@ApiTags('Unités à revoir')
@ApiBearerAuth()
@Controller()
export class UnitesARevoirController {
  constructor(private readonly unites: UnitesARevoirService) {}

  @Get('lecons/:id/revision')
  @Roles('ELEVE')
  etat(@CurrentUser() u: AuthUser, @Param('id', id) leconId: string) {
    return this.unites.etatEleve(u, leconId);
  }

  @Post('lecons/:id/revision/relu')
  @HttpCode(200)
  @Roles('ELEVE')
  relu(@CurrentUser() u: AuthUser, @Param('id', id) leconId: string) {
    return this.unites.confirmerRelecture(u, leconId);
  }

  @Post('lecons/:id/revision/quiz')
  @HttpCode(200)
  @Roles('ELEVE')
  quiz(@CurrentUser() u: AuthUser, @Param('id', id) leconId: string) {
    return this.unites.demarrerQuiz(u, leconId);
  }

  @Post('lecons/:id/revision/quiz/reponses')
  @HttpCode(200)
  @Roles('ELEVE')
  reponses(
    @CurrentUser() u: AuthUser,
    @Param('id', id) leconId: string,
    @Body(new ZodPipe(reponsesQuizSchema)) dto: z.infer<typeof reponsesQuizSchema>,
  ) {
    return this.unites.corrigerQuiz(u, leconId, dto);
  }
}
