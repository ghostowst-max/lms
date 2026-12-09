import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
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
  creerDevoirSchema,
  creerExerciceSchema,
  enregistrerTraceSchema,
  evaluationManuelleSchema,
  historiqueDevoirSchema,
  historiqueExerciceSchema,
  modifierDevoirSchema,
  modifierExerciceSchema,
  publierExerciceSchema,
  rechercheExercicesSchema,
} from '@lms/shared';
import { AuthUser } from '../common/auth-user';
import { CurrentUser, Roles } from '../common/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { DevoirsService } from './devoirs.service';
import { ExercicesService } from './exercices.service';
import { TracesService } from './traces.service';

const id = new ParseUUIDPipe();
const STAFF = ['ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE'] as const;
const devoirQuery = z.object({
  devoirId: z.string().uuid().optional(),
  leconId: z.string().uuid().optional(),
});

@ApiTags('exercices')
@ApiBearerAuth()
@Controller()
export class ExercicesController {
  constructor(
    private readonly exercices: ExercicesService,
    private readonly devoirs: DevoirsService,
    private readonly traces: TracesService,
  ) {}

  // ---- Banque d'exercices (personnel) ----
  @Get('exercices')
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  rechercher(
    @CurrentUser() u: AuthUser,
    @Query(new ZodPipe(rechercheExercicesSchema)) q: z.infer<typeof rechercheExercicesSchema>,
  ) {
    return this.exercices.rechercher(u, q);
  }

  @Post('exercices')
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR')
  creer(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(creerExerciceSchema)) dto: z.infer<typeof creerExerciceSchema>,
  ) {
    return this.exercices.creer(u, dto);
  }

  @Get('exercices/:id')
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  detail(@CurrentUser() u: AuthUser, @Param('id', id) exId: string) {
    return this.exercices.detail(u, exId);
  }

  @Put('exercices/:id/unites/:leconId')
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR')
  rattacher(
    @CurrentUser() u: AuthUser,
    @Param('id', id) exId: string,
    @Param('leconId', id) leconId: string,
  ) {
    return this.exercices.rattacher(u, exId, leconId);
  }

  @Get('exercices/:id/studio')
  @Roles(...STAFF)
  jouerStudio(@CurrentUser() u: AuthUser, @Param('id', id) exId: string) {
    return this.exercices.jouerStudio(u, exId);
  }

  @Post('exercices/:id/studio')
  @HttpCode(200)
  @Roles(...STAFF)
  corrigerStudio(
    @CurrentUser() u: AuthUser,
    @Param('id', id) exId: string,
    @Body(new ZodPipe(correctionStudioSchema)) dto: z.infer<typeof correctionStudioSchema>,
  ) {
    return this.exercices.corrigerStudio(u, exId, dto);
  }

  @Get('exercices/:id/reponses')
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  historique(
    @CurrentUser() u: AuthUser,
    @Param('id', id) exId: string,
    @Query(new ZodPipe(historiqueExerciceSchema)) q: z.infer<typeof historiqueExerciceSchema>,
  ) {
    return this.traces.historique(u, exId, q);
  }

  @Put('exercices/:id')
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR')
  modifier(
    @CurrentUser() u: AuthUser,
    @Param('id', id) exId: string,
    @Body(new ZodPipe(modifierExerciceSchema)) dto: z.infer<typeof modifierExerciceSchema>,
  ) {
    return this.exercices.modifier(u, exId, dto);
  }

  @Post('exercices/:id/publier')
  @HttpCode(200)
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR')
  publier(
    @CurrentUser() u: AuthUser,
    @Param('id', id) exId: string,
    @Body(new ZodPipe(publierExerciceSchema)) dto: z.infer<typeof publierExerciceSchema>,
  ) {
    return this.exercices.publier(u, exId, dto);
  }

  @Post('exercices/:id/archiver')
  @HttpCode(204)
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR')
  archiver(@CurrentUser() u: AuthUser, @Param('id', id) exId: string) {
    return this.exercices.archiver(u, exId);
  }

  @Delete('exercices/:id')
  @HttpCode(204)
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR')
  supprimer(@CurrentUser() u: AuthUser, @Param('id', id) exId: string) {
    return this.exercices.supprimer(u, exId);
  }

  // ---- Réalisation par l'élève ----
  @Get('exercices/:id/jouer')
  @Roles('ELEVE')
  jouer(
    @CurrentUser() u: AuthUser,
    @Param('id', id) exId: string,
    @Query(new ZodPipe(devoirQuery)) q: z.infer<typeof devoirQuery>,
  ) {
    return this.exercices.jouer(u, exId, q.devoirId, q.leconId);
  }

  @Get('exercices/:id/indices/:n')
  @Roles('ELEVE')
  indice(
    @CurrentUser() u: AuthUser,
    @Param('id', id) exId: string,
    @Param('n', ParseIntPipe) n: number,
    @Query(new ZodPipe(devoirQuery)) q: z.infer<typeof devoirQuery>,
  ) {
    return this.exercices.indice(u, exId, n, q.devoirId, q.leconId);
  }

  @Post('traces')
  @Roles('ELEVE')
  enregistrer(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(enregistrerTraceSchema)) dto: z.infer<typeof enregistrerTraceSchema>,
  ) {
    return this.traces.enregistrer(u, dto);
  }

  // ---- Devoirs ----
  @Get('devoirs')
  @Roles('ELEVE', 'ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  listerDevoirs(@CurrentUser() u: AuthUser) {
    return this.devoirs.lister(u);
  }

  @Post('devoirs')
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR')
  creerDevoir(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(creerDevoirSchema)) dto: z.infer<typeof creerDevoirSchema>,
  ) {
    return this.devoirs.creer(u, dto);
  }

  @Get('devoirs/:id')
  @Roles('ELEVE', 'ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  detailDevoir(@CurrentUser() u: AuthUser, @Param('id', id) dId: string) {
    return this.devoirs.detail(u, dId);
  }

  @Put('devoirs/:id')
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR')
  modifierDevoir(
    @CurrentUser() u: AuthUser,
    @Param('id', id) dId: string,
    @Body(new ZodPipe(modifierDevoirSchema)) dto: z.infer<typeof modifierDevoirSchema>,
  ) {
    return this.devoirs.modifier(u, dId, dto);
  }

  @Delete('devoirs/:id')
  @HttpCode(204)
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR')
  supprimerDevoir(@CurrentUser() u: AuthUser, @Param('id', id) dId: string) {
    return this.devoirs.supprimer(u, dId);
  }

  @Get('devoirs/:id/studio/exercices/:exerciceId')
  @Roles(...STAFF)
  async jouerStudioDevoir(
    @CurrentUser() u: AuthUser,
    @Param('id', id) dId: string,
    @Param('exerciceId', id) exId: string,
  ) {
    const contexte = await this.devoirs.exerciceStudio(u, dId, exId);
    return this.exercices.jouerStudio(u, exId, contexte);
  }

  @Post('devoirs/:id/studio/exercices/:exerciceId')
  @HttpCode(200)
  @Roles(...STAFF)
  async corrigerStudioDevoir(
    @CurrentUser() u: AuthUser,
    @Param('id', id) dId: string,
    @Param('exerciceId', id) exId: string,
    @Body(new ZodPipe(correctionStudioSchema)) dto: z.infer<typeof correctionStudioSchema>,
  ) {
    const contexte = await this.devoirs.exerciceStudio(u, dId, exId);
    return this.exercices.corrigerStudio(u, exId, dto, contexte);
  }

  @Get('devoirs/:id/resultats')
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  resultats(@CurrentUser() u: AuthUser, @Param('id', id) dId: string) {
    return this.devoirs.resultats(u, dId);
  }

  @Get('devoirs/:id/reponses')
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  async reponsesDevoir(
    @CurrentUser() u: AuthUser,
    @Param('id', id) dId: string,
    @Query(new ZodPipe(historiqueDevoirSchema)) q: z.infer<typeof historiqueDevoirSchema>,
  ) {
    await this.devoirs.visible(u, dId);
    return this.traces.historiqueDevoir(u, dId, q);
  }

  @Get('devoirs/:id/a-corriger')
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR')
  aCorriger(@CurrentUser() u: AuthUser, @Param('id', id) dId: string) {
    return this.devoirs.aCorriger(u, dId);
  }

  @Get('devoirs/:id/notes.csv')
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="notes.csv"')
  notes(@CurrentUser() u: AuthUser, @Param('id', id) dId: string) {
    return this.devoirs.exporterNotes(u, dId);
  }

  @Post('traces/:id/evaluation')
  @Roles('ENSEIGNANT', 'ADMINISTRATEUR')
  evaluer(
    @CurrentUser() u: AuthUser,
    @Param('id', id) traceId: string,
    @Body(new ZodPipe(evaluationManuelleSchema)) dto: z.infer<typeof evaluationManuelleSchema>,
  ) {
    return this.devoirs.evaluer(u, traceId, dto);
  }
}
