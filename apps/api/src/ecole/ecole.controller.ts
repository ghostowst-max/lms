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
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { z } from 'zod';
import { genreSchema } from '@lms/shared';
import { AuthUser } from '../common/auth-user';
import { CurrentUser, Roles } from '../common/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { EcoleService } from './ecole.service';

const id = new ParseUUIDPipe();
const utilisateurSchema = z.object({
  role: z.enum(['ELEVE', 'ENSEIGNANT']),
  prenom: z.string().trim().min(1).max(80),
  nom: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(200),
  classeId: z.string().uuid().optional(),
  mineur: z.boolean().optional(),
  genre: genreSchema.optional(),
});
const genreMajSchema = z.object({ genre: genreSchema.nullable() });
const coursSchema = z.object({ coursIds: z.array(z.string().uuid()).max(500) });
const classesSchema = z.object({ classeIds: z.array(z.string().uuid()).max(500) });

@ApiTags('ecole')
@ApiBearerAuth()
@Roles('ADMINISTRATEUR')
@Controller('ecole')
export class EcoleController {
  constructor(private readonly svc: EcoleService) {}

  @Get('stats')
  stats(@CurrentUser() u: AuthUser) {
    return this.svc.stats(u);
  }

  @Get('eleves')
  eleves(@CurrentUser() u: AuthUser) {
    return this.svc.listEleves(u);
  }

  @Get('eleves/:id')
  detailEleve(@CurrentUser() u: AuthUser, @Param('id', id) eleveId: string) {
    return this.svc.detailEleve(u, eleveId);
  }

  @Get('cours')
  cours(@CurrentUser() u: AuthUser) {
    return this.svc.listCours(u);
  }

  @Put('cours/:id/classes')
  @HttpCode(204)
  definirClasses(
    @CurrentUser() u: AuthUser,
    @Req() req: Request,
    @Param('id', id) coursId: string,
    @Body(new ZodPipe(classesSchema)) dto: z.infer<typeof classesSchema>,
  ) {
    return this.svc.definirClassesCours(u, coursId, dto.classeIds, req.ip ?? null);
  }

  @Post('utilisateurs')
  creer(
    @CurrentUser() u: AuthUser,
    @Req() req: Request,
    @Body(new ZodPipe(utilisateurSchema)) dto: z.infer<typeof utilisateurSchema>,
  ) {
    return this.svc.creerUtilisateur(u, dto, req.ip ?? null);
  }

  /** Genre d'un élève ou d'un enseignant (personnage de l'avatar) ; null = non renseigné. */
  @Put('utilisateurs/:id/genre')
  @HttpCode(204)
  definirGenre(
    @CurrentUser() u: AuthUser,
    @Req() req: Request,
    @Param('id', id) userId: string,
    @Body(new ZodPipe(genreMajSchema)) dto: z.infer<typeof genreMajSchema>,
  ) {
    return this.svc.definirGenre(u, userId, dto.genre, req.ip ?? null);
  }

  @Get('classes/:id')
  detail(@CurrentUser() u: AuthUser, @Param('id', id) classeId: string) {
    return this.svc.detailClasse(u, classeId);
  }

  @Delete('classes/:id/eleves/:eleveId')
  @HttpCode(204)
  retirerEleve(
    @CurrentUser() u: AuthUser,
    @Req() req: Request,
    @Param('id', id) classeId: string,
    @Param('eleveId', id) eleveId: string,
  ) {
    return this.svc.retirerEleve(u, classeId, eleveId, req.ip ?? null);
  }

  @Delete('affectations/:id')
  @HttpCode(204)
  retirerAffectation(
    @CurrentUser() u: AuthUser,
    @Req() req: Request,
    @Param('id', id) aid: string,
  ) {
    return this.svc.retirerAffectation(u, aid, req.ip ?? null);
  }

  @Put('classes/:id/cours')
  @HttpCode(204)
  definirCours(
    @CurrentUser() u: AuthUser,
    @Req() req: Request,
    @Param('id', id) classeId: string,
    @Body(new ZodPipe(coursSchema)) dto: z.infer<typeof coursSchema>,
  ) {
    return this.svc.definirCoursClasse(u, classeId, dto.coursIds, req.ip ?? null);
  }
}
