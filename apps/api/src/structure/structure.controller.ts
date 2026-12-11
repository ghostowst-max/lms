import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import {
  consentementSchema,
  createAffectationSchema,
  createClassSchema,
  createCompetenceSchema,
  createGroupSchema,
  createInscriptionSchema,
  createLevelSchema,
  createSubjectSchema,
  roleSchema,
  yearRolloverSchema,
} from '@lms/shared';
import { AuthUser } from '../common/auth-user';
import { CurrentUser, Roles } from '../common/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { StructureService } from './structure.service';

const idParam = new ParseUUIDPipe();

const actifSchema = z.object({ actif: z.boolean() });
const memberSchema = z.object({ eleveId: z.string().uuid() });
const linkSchema = z.object({ parentId: z.string().uuid(), eleveId: z.string().uuid() });
const compFilterSchema = z.object({
  matiereId: z.string().uuid().optional(),
  niveauId: z.string().uuid().optional(),
});
const roleFilterSchema = z.object({ role: roleSchema.optional() });

@ApiTags('structure')
@ApiBearerAuth()
@Controller()
export class StructureController {
  constructor(private readonly svc: StructureService) {}

  // ---- Niveaux ----
  @Get('niveaux')
  @Roles('ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE', 'ENSEIGNANT')
  niveaux(@CurrentUser() u: AuthUser) {
    return this.svc.listNiveaux(u);
  }

  @Post('niveaux')
  @Roles('ADMINISTRATEUR')
  createNiveau(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(createLevelSchema)) dto: z.infer<typeof createLevelSchema>,
  ) {
    return this.svc.createNiveau(u, dto);
  }

  @Delete('niveaux/:id')
  @HttpCode(204)
  @Roles('ADMINISTRATEUR')
  deleteNiveau(@CurrentUser() u: AuthUser, @Param('id', idParam) id: string) {
    return this.svc.deleteNiveau(u, id);
  }

  // ---- Matieres ----
  @Get('matieres')
  @Roles('ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE', 'ENSEIGNANT')
  matieres(@CurrentUser() u: AuthUser) {
    return this.svc.listMatieres(u);
  }

  @Post('matieres')
  @Roles('ADMINISTRATEUR')
  createMatiere(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(createSubjectSchema)) dto: z.infer<typeof createSubjectSchema>,
  ) {
    return this.svc.createMatiere(u, dto);
  }

  @Delete('matieres/:id')
  @HttpCode(204)
  @Roles('ADMINISTRATEUR')
  deleteMatiere(@CurrentUser() u: AuthUser, @Param('id', idParam) id: string) {
    return this.svc.deleteMatiere(u, id);
  }

  // ---- Classes et groupes ----
  @Get('classes')
  @Roles('ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE', 'ENSEIGNANT')
  classes(
    @CurrentUser() u: AuthUser,
    @Query('archivees') archivees?: string,
    @Query('effectifs') effectifs?: string,
  ) {
    return this.svc.listClasses(u, archivees === 'true', effectifs === 'true');
  }

  @Post('classes')
  @Roles('ADMINISTRATEUR')
  createClasse(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(createClassSchema)) dto: z.infer<typeof createClassSchema>,
  ) {
    return this.svc.createClasse(u, dto);
  }

  @Get('classes/:id')
  @Roles('ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE', 'ENSEIGNANT')
  classe(@CurrentUser() u: AuthUser, @Param('id', idParam) id: string) {
    return this.svc.getClasse(u, id);
  }

  @Get('classes/:id/eleves')
  @Roles('ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE', 'ENSEIGNANT')
  eleves(@CurrentUser() u: AuthUser, @Param('id', idParam) id: string) {
    return this.svc.listEleves(u, id);
  }

  @Post('groupes')
  @Roles('ADMINISTRATEUR')
  createGroupe(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(createGroupSchema)) dto: z.infer<typeof createGroupSchema>,
  ) {
    return this.svc.createGroupe(u, dto);
  }

  @Post('groupes/:id/membres')
  @HttpCode(204)
  @Roles('ADMINISTRATEUR')
  addMembre(
    @CurrentUser() u: AuthUser,
    @Param('id', idParam) id: string,
    @Body(new ZodPipe(memberSchema)) dto: z.infer<typeof memberSchema>,
  ) {
    return this.svc.addToGroupe(u, id, dto.eleveId);
  }

  // ---- Inscriptions / affectations ----
  @Post('inscriptions')
  @Roles('ADMINISTRATEUR')
  createInscription(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(createInscriptionSchema)) dto: z.infer<typeof createInscriptionSchema>,
  ) {
    return this.svc.createInscription(u, dto);
  }

  @Get('affectations')
  @Roles('ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE', 'ENSEIGNANT')
  affectations(@CurrentUser() u: AuthUser) {
    return this.svc.listAffectations(u);
  }

  @Post('affectations')
  @Roles('ADMINISTRATEUR')
  createAffectation(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(createAffectationSchema)) dto: z.infer<typeof createAffectationSchema>,
  ) {
    return this.svc.createAffectation(u, dto);
  }

  // ---- Referentiel de competences ----
  @Get('competences')
  @Roles('ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE', 'ENSEIGNANT')
  competences(
    @CurrentUser() u: AuthUser,
    @Query(new ZodPipe(compFilterSchema)) f: z.infer<typeof compFilterSchema>,
  ) {
    return this.svc.listCompetences(u, f);
  }

  @Post('competences')
  @Roles('ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  createCompetence(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(createCompetenceSchema)) dto: z.infer<typeof createCompetenceSchema>,
  ) {
    return this.svc.createCompetence(u, dto);
  }

  @Delete('competences/:id')
  @HttpCode(204)
  @Roles('ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  deleteCompetence(@CurrentUser() u: AuthUser, @Param('id', idParam) id: string) {
    return this.svc.deleteCompetence(u, id);
  }

  // ---- Utilisateurs ----
  @Get('utilisateurs')
  @Roles('ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  utilisateurs(
    @CurrentUser() u: AuthUser,
    @Query(new ZodPipe(roleFilterSchema)) f: z.infer<typeof roleFilterSchema>,
  ) {
    return this.svc.listUtilisateurs(u, f.role);
  }

  @Patch('utilisateurs/:id/actif')
  @HttpCode(204)
  @Roles('ADMINISTRATEUR')
  setActif(
    @CurrentUser() u: AuthUser,
    @Param('id', idParam) id: string,
    @Body(new ZodPipe(actifSchema)) dto: z.infer<typeof actifSchema>,
  ) {
    return this.svc.setActif(u, id, dto.actif);
  }

  @Post('liens-parents')
  @HttpCode(204)
  @Roles('ADMINISTRATEUR')
  link(@CurrentUser() u: AuthUser, @Body(new ZodPipe(linkSchema)) dto: z.infer<typeof linkSchema>) {
    return this.svc.linkParent(u, dto.parentId, dto.eleveId);
  }

  // ---- Consentements parentaux ----
  @Post('consentements')
  @Roles('ADMINISTRATEUR', 'PARENT')
  consentement(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(consentementSchema)) dto: z.infer<typeof consentementSchema>,
  ) {
    // Un parent ne peut enregistrer un consentement qu en son nom propre.
    if (u.role === 'PARENT' && dto.parentId !== u.id) throw new ForbiddenException();
    return this.svc.recordConsentement(u, dto);
  }

  @Get('consentements/eleve/:id')
  @Roles('ADMINISTRATEUR')
  consentements(@CurrentUser() u: AuthUser, @Param('id', idParam) id: string) {
    return this.svc.listConsentements(u, id);
  }

  // ---- Passage d annee ----
  @Post('annee/passage')
  @Roles('ADMINISTRATEUR')
  rollover(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(yearRolloverSchema)) dto: z.infer<typeof yearRolloverSchema>,
  ) {
    return this.svc.rollover(u, dto);
  }
}
