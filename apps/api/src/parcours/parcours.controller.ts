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
import {
  competencesCoursSchema,
  creerCompetenceParcoursSchema,
  demarrerRemediationSchema,
  justificationSchema,
  prerequisSchema,
  reglagesParcoursSchema,
  ressourcesCompetenceSchema,
} from '@lms/shared';
import { z } from 'zod';
import { AuthUser } from '../common/auth-user';
import { CurrentUser, Roles } from '../common/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { ParcoursStaffService } from './parcours-staff.service';
import { ParcoursService } from './parcours.service';

const uuid = new ParseUUIDPipe();
const PERSONNEL = ['ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE'] as const;
const PILOTES = ['ENSEIGNANT', 'ADMINISTRATEUR'] as const;
const filtreMatiere = z.object({
  matiereId: z.string().uuid().optional(),
  competenceId: z.string().uuid().optional(),
});

@ApiTags('parcours')
@Controller('parcours')
export class ParcoursController {
  constructor(
    private readonly parcours: ParcoursService,
    private readonly staff: ParcoursStaffService,
  ) {}

  // ------------------------------------------------------------ élève

  /** « Mon parcours intelligent » : compétences, lacunes, cours accessibles/verrouillés, révisions. */
  @Get('moi')
  @Roles('ELEVE')
  moi(@CurrentUser() u: AuthUser) {
    return this.parcours.moi(u);
  }

  /** « Commencer la remédiation » : le serveur vérifie lui-même qu'il y a une lacune. */
  @Post('moi/remediations')
  @HttpCode(200)
  @Roles('ELEVE')
  demarrer(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(demarrerRemediationSchema)) dto: z.output<typeof demarrerRemediationSchema>,
  ) {
    return this.parcours.demarrerRemediation(u, dto.competenceId);
  }

  @Get('moi/remediations/:id')
  @Roles('ELEVE')
  detail(@CurrentUser() u: AuthUser, @Param('id', uuid) id: string) {
    return this.parcours.parcoursDetail(u, id);
  }

  // ------------------------------------------------------------ personnel : réglages

  @Get('reglages')
  @Roles(...PERSONNEL)
  reglages(@CurrentUser() u: AuthUser) {
    return this.parcours.reglages(u.etablissementId);
  }

  @Put('reglages')
  @Roles(...PILOTES)
  modifierReglages(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(reglagesParcoursSchema)) dto: z.output<typeof reglagesParcoursSchema>,
  ) {
    return this.parcours.modifierReglages(u, dto);
  }

  // ------------------------------------------------------------ personnel : suivi

  @Get('classes/:classeId')
  @Roles(...PERSONNEL)
  classe(@CurrentUser() u: AuthUser, @Param('classeId', uuid) classeId: string) {
    return this.staff.classe(u, classeId);
  }

  @Get('classes/:classeId/eleves/:eleveId')
  @Roles(...PERSONNEL)
  eleve(
    @CurrentUser() u: AuthUser,
    @Param('classeId', uuid) classeId: string,
    @Param('eleveId', uuid) eleveId: string,
  ) {
    return this.staff.eleve(u, classeId, eleveId);
  }

  @Get('classes/:classeId/eleves/:eleveId/rapport')
  @Roles(...PERSONNEL)
  rapport(
    @CurrentUser() u: AuthUser,
    @Param('classeId', uuid) classeId: string,
    @Param('eleveId', uuid) eleveId: string,
  ) {
    return this.staff.rapport(u, classeId, eleveId);
  }

  // ------------------------------------------------------------ personnel : référentiel

  @Get('referentiel')
  @Roles(...PERSONNEL)
  referentiel(
    @CurrentUser() u: AuthUser,
    @Query(new ZodPipe(filtreMatiere)) q: z.output<typeof filtreMatiere>,
  ) {
    return this.staff.referentiel(u, q.matiereId);
  }

  @Post('competences')
  @Roles(...PILOTES)
  creerCompetence(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(creerCompetenceParcoursSchema))
    dto: z.output<typeof creerCompetenceParcoursSchema>,
  ) {
    return this.staff.creerCompetence(u, dto);
  }

  @Put('competences/:id/prerequis')
  @HttpCode(204)
  @Roles(...PILOTES)
  prerequisCompetence(
    @CurrentUser() u: AuthUser,
    @Param('id', uuid) id: string,
    @Body(new ZodPipe(prerequisSchema)) dto: z.output<typeof prerequisSchema>,
  ) {
    return this.staff.definirPrerequisCompetence(u, id, dto.prerequisIds);
  }

  @Get('ressources')
  @Roles(...PILOTES)
  ressources(
    @CurrentUser() u: AuthUser,
    @Query(new ZodPipe(filtreMatiere)) q: z.output<typeof filtreMatiere>,
  ) {
    return this.staff.ressources(u, q.matiereId ?? '', q.competenceId);
  }

  @Put('competences/:id/ressources')
  @HttpCode(204)
  @Roles(...PILOTES)
  ressourcesCompetence(
    @CurrentUser() u: AuthUser,
    @Param('id', uuid) id: string,
    @Body(new ZodPipe(ressourcesCompetenceSchema)) dto: z.output<typeof ressourcesCompetenceSchema>,
  ) {
    return this.staff.definirRessources(u, id, dto);
  }

  // ------------------------------------------------------------ personnel : cours

  @Get('cours/:coursId')
  @Roles(...PILOTES)
  configCours(@CurrentUser() u: AuthUser, @Param('coursId', uuid) coursId: string) {
    return this.staff.configCours(u, coursId);
  }

  @Put('cours/:coursId/prerequis')
  @HttpCode(204)
  @Roles(...PILOTES)
  prerequisCours(
    @CurrentUser() u: AuthUser,
    @Param('coursId', uuid) coursId: string,
    @Body(new ZodPipe(prerequisSchema)) dto: z.output<typeof prerequisSchema>,
  ) {
    return this.staff.definirPrerequisCours(u, coursId, dto.prerequisIds);
  }

  @Put('cours/:coursId/competences')
  @HttpCode(204)
  @Roles(...PILOTES)
  competencesCours(
    @CurrentUser() u: AuthUser,
    @Param('coursId', uuid) coursId: string,
    @Body(new ZodPipe(competencesCoursSchema)) dto: z.output<typeof competencesCoursSchema>,
  ) {
    return this.staff.definirCompetencesCours(u, coursId, dto.competences);
  }

  @Post('cours/:coursId/eleves/:eleveId/deblocage')
  @HttpCode(204)
  @Roles(...PILOTES)
  debloquer(
    @CurrentUser() u: AuthUser,
    @Param('coursId', uuid) coursId: string,
    @Param('eleveId', uuid) eleveId: string,
    @Body(new ZodPipe(justificationSchema)) dto: z.output<typeof justificationSchema>,
  ) {
    return this.staff.debloquer(u, coursId, eleveId, dto.justification);
  }

  @Post('cours/:coursId/eleves/:eleveId/revocation')
  @HttpCode(204)
  @Roles(...PILOTES)
  reverrouiller(
    @CurrentUser() u: AuthUser,
    @Param('coursId', uuid) coursId: string,
    @Param('eleveId', uuid) eleveId: string,
    @Body(new ZodPipe(justificationSchema)) dto: z.output<typeof justificationSchema>,
  ) {
    return this.staff.reverrouiller(u, coursId, eleveId, dto.justification);
  }
}
