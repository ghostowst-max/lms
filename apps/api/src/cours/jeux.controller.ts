import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { creerJeuSchema, reponseActiviteSchema } from '@lms/shared';
import { AuthUser } from '../common/auth-user';
import { CurrentUser, Roles } from '../common/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { JeuxService } from './jeux.service';

const id = new ParseUUIDPipe();
const LECTEURS = ['ELEVE', 'ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE'] as const;
const AUTEURS = ['ENSEIGNANT', 'ADMINISTRATEUR'] as const;

/** « Let's play » : jeux HTML d'un cours. */
@ApiTags('jeux')
@ApiBearerAuth()
@Controller()
export class JeuxController {
  constructor(private readonly jeux: JeuxService) {}

  @Get('cours/:id/jeux')
  @Roles(...LECTEURS)
  lister(@CurrentUser() u: AuthUser, @Param('id', id) coursId: string) {
    return this.jeux.lister(u, coursId);
  }

  @Post('cours/:id/jeux')
  @Roles(...AUTEURS)
  creer(
    @CurrentUser() u: AuthUser,
    @Param('id', id) coursId: string,
    @Body(new ZodPipe(creerJeuSchema)) dto: z.infer<typeof creerJeuSchema>,
  ) {
    return this.jeux.creer(u, coursId, dto);
  }

  @Get('jeux/:id')
  @Roles(...LECTEURS)
  lire(@CurrentUser() u: AuthUser, @Param('id', id) jeuId: string) {
    return this.jeux.lire(u, jeuId);
  }

  /** Réponses de l'élève connecté à cette activité (restauration). */
  @Get('jeux/:id/reponses/moi')
  @Roles('ELEVE')
  maReponse(@CurrentUser() u: AuthUser, @Param('id', id) jeuId: string) {
    return this.jeux.maReponse(u, jeuId);
  }

  /** Enregistre les réponses de l'élève (état des zones et/ou nouvelles tentatives). */
  @Put('jeux/:id/reponses/moi')
  @HttpCode(204)
  @Roles('ELEVE')
  enregistrerReponse(
    @CurrentUser() u: AuthUser,
    @Param('id', id) jeuId: string,
    @Body(new ZodPipe(reponseActiviteSchema)) dto: z.infer<typeof reponseActiviteSchema>,
  ) {
    return this.jeux.enregistrerReponse(u, jeuId, dto);
  }

  /** Réponses de tous les élèves (personnel ayant accès au cours). */
  @Get('jeux/:id/reponses')
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  reponses(@CurrentUser() u: AuthUser, @Param('id', id) jeuId: string) {
    return this.jeux.reponses(u, jeuId);
  }

  @Delete('jeux/:id')
  @HttpCode(204)
  @Roles(...AUTEURS)
  supprimer(@CurrentUser() u: AuthUser, @Param('id', id) jeuId: string) {
    return this.jeux.supprimer(u, jeuId);
  }
}
