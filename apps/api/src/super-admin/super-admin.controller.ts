import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { z } from 'zod';
import { ROLES } from '@lms/shared';
import { AuthUser } from '../common/auth-user';
import { CurrentUser, Roles } from '../common/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { SuperAdminService } from './super-admin.service';

const idParam = new ParseUUIDPipe();
const etablissementSchema = z.object({
  nom: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Lettres minuscules, chiffres et tirets')
    .max(60),
});
const adminSchema = z.object({
  etablissementId: z.string().uuid(),
  email: z.string().trim().email().max(200),
  prenom: z.string().trim().min(1).max(80),
  nom: z.string().trim().min(1).max(80),
});
const filtreSchema = z.object({
  etablissementId: z.string().uuid().optional(),
  role: z.enum(ROLES).optional(),
  q: z.string().trim().max(100).optional(),
});
const actifSchema = z.object({ actif: z.boolean() });

@ApiTags('super-admin')
@ApiBearerAuth()
@Roles('SUPER_ADMIN')
@Controller('super-admin')
export class SuperAdminController {
  constructor(private readonly svc: SuperAdminService) {}

  @Get('stats')
  stats() {
    return this.svc.stats();
  }

  @Get('etablissements')
  etablissements() {
    return this.svc.listEtablissements();
  }

  @Post('etablissements')
  createEtablissement(
    @CurrentUser() u: AuthUser,
    @Req() req: Request,
    @Body(new ZodPipe(etablissementSchema)) dto: z.infer<typeof etablissementSchema>,
  ) {
    return this.svc.createEtablissement(u, dto.nom, dto.slug, req.ip ?? null);
  }

  /** Tous les comptes de tous les etablissements. Aucun mot de passe : il n'est pas lisible. */
  @Get('utilisateurs')
  utilisateurs(@Query(new ZodPipe(filtreSchema)) f: z.infer<typeof filtreSchema>) {
    return this.svc.listUtilisateurs(f);
  }

  @Post('administrateurs')
  createAdmin(
    @CurrentUser() u: AuthUser,
    @Req() req: Request,
    @Body(new ZodPipe(adminSchema)) dto: z.infer<typeof adminSchema>,
  ) {
    return this.svc.createAdministrateur(u, dto, req.ip ?? null);
  }

  @Patch('utilisateurs/:id/actif')
  @HttpCode(204)
  setActif(
    @CurrentUser() u: AuthUser,
    @Req() req: Request,
    @Param('id', idParam) id: string,
    @Body(new ZodPipe(actifSchema)) dto: z.infer<typeof actifSchema>,
  ) {
    return this.svc.setActif(u, id, dto.actif, req.ip ?? null);
  }

  @Post('utilisateurs/:id/reinitialiser-mot-de-passe')
  @HttpCode(204)
  reinitialiser(@CurrentUser() u: AuthUser, @Req() req: Request, @Param('id', idParam) id: string) {
    return this.svc.reinitialiserMotDePasse(u, id, req.ip ?? null);
  }
}
