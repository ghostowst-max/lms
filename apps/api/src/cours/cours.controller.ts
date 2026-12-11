import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import {
  correctionStudioSchema,
  creerCoursSchema,
  creerElementSchema,
  creerLeconSchema,
  creerVersionSchema,
  enregistrerContenuSchema,
  exercicesIncrustes,
  modifierCoursSchema,
  modifierElementSchema,
  modifierLeconSchema,
  partagesSchema,
  progressionSchema,
  publierCoursSchema,
  visionnageSchema,
} from '@lms/shared';
import { AuthUser } from '../common/auth-user';
import { CurrentUser, Roles } from '../common/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { ExercicesService } from '../exercices/exercices.service';
import { CoursService } from './cours.service';
import { LeconsService } from './lecons.service';

const id = new ParseUUIDPipe();
const STAFF = ['ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE'] as const;
const AUTEURS = ['ENSEIGNANT', 'ADMINISTRATEUR'] as const;

@ApiTags('cours')
@ApiBearerAuth()
@Controller()
export class CoursController {
  constructor(
    private readonly cours: CoursService,
    private readonly lecons: LeconsService,
    private readonly exercices: ExercicesService,
  ) {}

  // ---- Cours ----
  /** Enseignants/admin/responsable : leurs cours ; élève : les cours publiés pour ses classes. */
  @Get('cours')
  @Roles('ELEVE', ...STAFF)
  lister(@CurrentUser() u: AuthUser, @Query('programme') programme?: string) {
    return u.role === 'ELEVE'
      ? this.cours.listerEleve(u, programme === 'true')
      : this.cours.lister(u);
  }

  @Post('cours')
  @Roles(...AUTEURS)
  creer(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(creerCoursSchema)) dto: z.infer<typeof creerCoursSchema>,
  ) {
    return this.cours.creer(u, dto);
  }

  @Get('cours/enseignants')
  @Roles(...AUTEURS)
  enseignants(@CurrentUser() u: AuthUser) {
    return this.cours.enseignants(u);
  }

  @Get('cours/:id')
  @Roles(...STAFF)
  detail(@CurrentUser() u: AuthUser, @Param('id', id) coursId: string) {
    return this.cours.detail(u, coursId);
  }

  @Get('cours/:id/lecture')
  @Roles('ELEVE')
  lecture(@CurrentUser() u: AuthUser, @Param('id', id) coursId: string) {
    return this.cours.arbreEleve(u, coursId);
  }

  @Get('cours/:id/studio')
  @Roles(...STAFF)
  studio(@CurrentUser() u: AuthUser, @Param('id', id) coursId: string) {
    return this.cours.arbreStudio(u, coursId);
  }

  @Get('cours/:id/studio/lecons/:leconId')
  @Roles(...STAFF)
  leconStudio(
    @CurrentUser() u: AuthUser,
    @Param('id', id) coursId: string,
    @Param('leconId', id) leconId: string,
  ) {
    return this.lecons.lireStudio(u, coursId, leconId);
  }

  @Get('cours/:id/studio/lecons/:leconId/exercices/:exerciceId')
  @Roles(...STAFF)
  async exerciceStudio(
    @CurrentUser() u: AuthUser,
    @Param('id', id) coursId: string,
    @Param('leconId', id) leconId: string,
    @Param('exerciceId', id) exerciceId: string,
  ) {
    await this.verifierExerciceStudio(u, coursId, leconId, exerciceId);
    return this.exercices.jouerStudio(u, exerciceId, { leconId });
  }

  @Post('cours/:id/studio/lecons/:leconId/exercices/:exerciceId')
  @HttpCode(200)
  @Roles(...STAFF)
  async corrigerStudio(
    @CurrentUser() u: AuthUser,
    @Param('id', id) coursId: string,
    @Param('leconId', id) leconId: string,
    @Param('exerciceId', id) exerciceId: string,
    @Body(new ZodPipe(correctionStudioSchema)) dto: z.infer<typeof correctionStudioSchema>,
  ) {
    await this.verifierExerciceStudio(u, coursId, leconId, exerciceId);
    return this.exercices.corrigerStudio(u, exerciceId, dto, { leconId });
  }

  private async verifierExerciceStudio(
    u: AuthUser,
    coursId: string,
    leconId: string,
    exerciceId: string,
  ) {
    const lecon = await this.lecons.brouillonStudio(u, coursId, leconId);
    if (!exercicesIncrustes(lecon.contenu).includes(exerciceId))
      throw new NotFoundException('Exercice introuvable');
  }

  @Put('cours/:id')
  @Roles(...AUTEURS)
  modifier(
    @CurrentUser() u: AuthUser,
    @Param('id', id) coursId: string,
    @Body(new ZodPipe(modifierCoursSchema)) dto: z.infer<typeof modifierCoursSchema>,
  ) {
    return this.cours.modifier(u, coursId, dto);
  }

  @Delete('cours/:id')
  @HttpCode(204)
  @Roles(...AUTEURS)
  supprimer(@CurrentUser() u: AuthUser, @Param('id', id) coursId: string) {
    return this.cours.supprimer(u, coursId);
  }

  @Post('cours/:id/dupliquer')
  @Roles(...AUTEURS)
  dupliquer(@CurrentUser() u: AuthUser, @Param('id', id) coursId: string) {
    return this.cours.dupliquer(u, coursId);
  }

  @Post('cours/:id/publier')
  @HttpCode(200)
  @Roles(...AUTEURS)
  publier(
    @CurrentUser() u: AuthUser,
    @Param('id', id) coursId: string,
    @Body(new ZodPipe(publierCoursSchema)) dto: z.infer<typeof publierCoursSchema>,
  ) {
    return this.cours.publier(u, coursId, dto);
  }

  @Post('cours/:id/depublier')
  @HttpCode(204)
  @Roles(...AUTEURS)
  depublier(@CurrentUser() u: AuthUser, @Param('id', id) coursId: string) {
    return this.cours.depublier(u, coursId);
  }

  @Put('cours/:id/partages')
  @Roles(...AUTEURS)
  partager(
    @CurrentUser() u: AuthUser,
    @Param('id', id) coursId: string,
    @Body(new ZodPipe(partagesSchema)) dto: z.infer<typeof partagesSchema>,
  ) {
    return this.cours.partager(u, coursId, dto);
  }

  // ---- Structure ----
  @Post('cours/:id/modules')
  @Roles(...AUTEURS)
  creerModule(
    @CurrentUser() u: AuthUser,
    @Param('id', id) coursId: string,
    @Body(new ZodPipe(creerElementSchema)) dto: z.infer<typeof creerElementSchema>,
  ) {
    return this.cours.creerModule(u, coursId, dto);
  }

  @Put('modules/:id')
  @HttpCode(204)
  @Roles(...AUTEURS)
  modifierModule(
    @CurrentUser() u: AuthUser,
    @Param('id', id) mId: string,
    @Body(new ZodPipe(modifierElementSchema)) dto: z.infer<typeof modifierElementSchema>,
  ) {
    return this.cours.modifierModule(u, mId, dto);
  }

  @Delete('modules/:id')
  @HttpCode(204)
  @Roles(...AUTEURS)
  supprimerModule(@CurrentUser() u: AuthUser, @Param('id', id) mId: string) {
    return this.cours.supprimerModule(u, mId);
  }

  @Post('modules/:id/chapitres')
  @Roles(...AUTEURS)
  creerChapitre(
    @CurrentUser() u: AuthUser,
    @Param('id', id) mId: string,
    @Body(new ZodPipe(creerElementSchema)) dto: z.infer<typeof creerElementSchema>,
  ) {
    return this.cours.creerChapitre(u, mId, dto);
  }

  @Put('chapitres/:id')
  @HttpCode(204)
  @Roles(...AUTEURS)
  modifierChapitre(
    @CurrentUser() u: AuthUser,
    @Param('id', id) cId: string,
    @Body(new ZodPipe(modifierElementSchema)) dto: z.infer<typeof modifierElementSchema>,
  ) {
    return this.cours.modifierChapitre(u, cId, dto);
  }

  @Delete('chapitres/:id')
  @HttpCode(204)
  @Roles(...AUTEURS)
  supprimerChapitre(@CurrentUser() u: AuthUser, @Param('id', id) cId: string) {
    return this.cours.supprimerChapitre(u, cId);
  }

  @Post('chapitres/:id/lecons')
  @Roles(...AUTEURS)
  creerLecon(
    @CurrentUser() u: AuthUser,
    @Param('id', id) cId: string,
    @Body(new ZodPipe(creerLeconSchema)) dto: z.infer<typeof creerLeconSchema>,
  ) {
    return this.cours.creerLecon(u, cId, dto);
  }

  // ---- Leçons : édition ----
  @Get('lecons/:id')
  @Roles(...STAFF)
  lecon(@CurrentUser() u: AuthUser, @Param('id', id) lId: string) {
    return this.lecons.lire(u, lId);
  }

  @Put('lecons/:id')
  @HttpCode(204)
  @Roles(...AUTEURS)
  modifierLecon(
    @CurrentUser() u: AuthUser,
    @Param('id', id) lId: string,
    @Body(new ZodPipe(modifierLeconSchema)) dto: z.infer<typeof modifierLeconSchema>,
  ) {
    return this.lecons.modifier(u, lId, dto);
  }

  @Delete('lecons/:id')
  @HttpCode(204)
  @Roles(...AUTEURS)
  supprimerLecon(@CurrentUser() u: AuthUser, @Param('id', id) lId: string) {
    return this.lecons.supprimer(u, lId);
  }

  @Put('lecons/:id/contenu')
  @Roles(...AUTEURS)
  enregistrerContenu(
    @CurrentUser() u: AuthUser,
    @Param('id', id) lId: string,
    @Body(new ZodPipe(enregistrerContenuSchema)) dto: z.infer<typeof enregistrerContenuSchema>,
  ) {
    return this.lecons.enregistrerContenu(u, lId, dto);
  }

  @Get('lecons/:id/versions')
  @Roles(...STAFF)
  versions(@CurrentUser() u: AuthUser, @Param('id', id) lId: string) {
    return this.lecons.versions(u, lId);
  }

  @Post('lecons/:id/versions')
  @Roles(...AUTEURS)
  creerVersion(
    @CurrentUser() u: AuthUser,
    @Param('id', id) lId: string,
    @Body(new ZodPipe(creerVersionSchema)) dto: z.infer<typeof creerVersionSchema>,
  ) {
    return this.lecons.creerVersion(u, lId, dto);
  }

  @Get('lecons/:id/versions/:numero')
  @Roles(...STAFF)
  version(
    @CurrentUser() u: AuthUser,
    @Param('id', id) lId: string,
    @Param('numero', ParseIntPipe) numero: number,
  ) {
    return this.lecons.version(u, lId, numero);
  }

  @Post('lecons/:id/versions/:numero/restaurer')
  @HttpCode(200)
  @Roles(...AUTEURS)
  restaurer(
    @CurrentUser() u: AuthUser,
    @Param('id', id) lId: string,
    @Param('numero', ParseIntPipe) numero: number,
  ) {
    return this.lecons.restaurer(u, lId, numero);
  }

  // ---- Leçons : lecture par l'élève ----
  @Get('lecons/:id/lire')
  @Roles('ELEVE')
  lire(@CurrentUser() u: AuthUser, @Param('id', id) lId: string) {
    return this.lecons.lireEleve(u, lId);
  }

  @Put('lecons/:id/progression')
  @HttpCode(204)
  @Roles('ELEVE')
  progression(
    @CurrentUser() u: AuthUser,
    @Param('id', id) lId: string,
    @Body(new ZodPipe(progressionSchema)) dto: z.infer<typeof progressionSchema>,
  ) {
    return this.lecons.enregistrerProgression(u, lId, dto);
  }

  /** Temps de visionnage d'un bloc vidéo (rang `index` dans la leçon publiée). */
  @Put('lecons/:id/videos/:index')
  @HttpCode(204)
  @Roles('ELEVE')
  visionnage(
    @CurrentUser() u: AuthUser,
    @Param('id', id) lId: string,
    @Param('index', ParseIntPipe) index: number,
    @Body(new ZodPipe(visionnageSchema)) dto: z.infer<typeof visionnageSchema>,
  ) {
    return this.lecons.enregistrerVisionnage(u, lId, index, dto);
  }
}
