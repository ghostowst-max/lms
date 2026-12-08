import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import {
  CODE_ACTIVITE,
  composerActiviteSchema,
  envoyerLienSchema,
  lierActiviteSchema,
} from '@lms/shared';
import { AuthUser } from '../common/auth-user';
import { CurrentUser, Roles } from '../common/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { LiensActivitesService } from './liens.service';

const id = new ParseUUIDPipe();
const AUTEURS = ['ENSEIGNANT', 'ADMINISTRATEUR'] as const;
const LECTEURS = ['ELEVE', 'ENSEIGNANT', 'ADMINISTRATEUR'] as const;

/** Activités données à une classe par un lien et un QR code. */
@ApiTags('liens-activites')
@ApiBearerAuth()
@Controller('liens-activites')
export class LiensActivitesController {
  constructor(private readonly liens: LiensActivitesService) {}

  @Get('destinations')
  @Roles(...AUTEURS)
  destinations(@CurrentUser() u: AuthUser) {
    return this.liens.destinations(u);
  }

  @Get()
  @Roles(...LECTEURS)
  lister(@CurrentUser() u: AuthUser) {
    return this.liens.lister(u);
  }

  @Get(':code')
  @Roles(...LECTEURS)
  ouvrir(@CurrentUser() u: AuthUser, @Param('code') code: string) {
    if (!CODE_ACTIVITE.test(code)) throw new NotFoundException('Activité introuvable');
    return this.liens.ouvrir(u, code);
  }

  @Post('composer')
  @Roles(...AUTEURS)
  composer(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(composerActiviteSchema)) dto: z.infer<typeof composerActiviteSchema>,
  ) {
    return this.liens.composer(u, dto);
  }

  @Post()
  @Roles(...AUTEURS)
  lier(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(lierActiviteSchema)) dto: z.infer<typeof lierActiviteSchema>,
  ) {
    return this.liens.lier(u, dto);
  }

  @Post(':id/envoyer')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Roles(...AUTEURS)
  envoyer(
    @CurrentUser() u: AuthUser,
    @Param('id', id) lienId: string,
    @Body(new ZodPipe(envoyerLienSchema)) dto: z.infer<typeof envoyerLienSchema>,
  ) {
    return this.liens.envoyer(u, lienId, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @Roles(...AUTEURS)
  desactiver(@CurrentUser() u: AuthUser, @Param('id', id) lienId: string) {
    return this.liens.desactiver(u, lienId);
  }
}
