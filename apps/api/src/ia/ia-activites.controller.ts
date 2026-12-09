import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { creerActiviteModeleSchema, genererActiviteModeleSchema } from '@lms/shared';
import type { z } from 'zod';
import { AuthUser } from '../common/auth-user';
import { CurrentUser, Roles } from '../common/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { IaActivitesService } from './ia-activites.service';

/** Activités à partir des modèles de jeux : l'IA propose des données, l'enseignant relit puis crée. */
@ApiTags('ia')
@Controller('ia/activites')
@Roles('ENSEIGNANT', 'ADMINISTRATEUR')
export class IaActivitesController {
  constructor(private readonly service: IaActivitesService) {}

  @Post('generer')
  @HttpCode(200)
  generer(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(genererActiviteModeleSchema))
    dto: z.output<typeof genererActiviteModeleSchema>,
  ) {
    return this.service.generer(u, dto);
  }

  @Post('creer')
  creer(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(creerActiviteModeleSchema)) dto: z.output<typeof creerActiviteModeleSchema>,
  ) {
    return this.service.creer(u, dto);
  }
}
