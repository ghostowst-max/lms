import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PERIODES_STATS } from '@lms/shared';
import { AuthUser } from '../common/auth-user';
import { CurrentUser, Roles } from '../common/decorators';
import { StatistiquesService } from './statistiques.service';

const id = new ParseUUIDPipe();
/** Période en jours : 7, 30 ou 90 (30 par défaut). */
const periode = (v?: string) => {
  const n = Number(v);
  return (PERIODES_STATS as readonly number[]).includes(n) ? n : 30;
};

@ApiTags('statistiques')
@Controller('statistiques')
@Roles('ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
export class StatistiquesController {
  constructor(private readonly stats: StatistiquesService) {}

  /** Tableau de bord de l'élève connecté (ses seules données). */
  @Get('moi')
  @Roles('ELEVE')
  moi(@CurrentUser() u: AuthUser, @Query('jours') j?: string) {
    return this.stats.moi(u, periode(j));
  }

  @Get('classes')
  classes(@CurrentUser() u: AuthUser) {
    return this.stats.classes(u);
  }

  /** Comparaison des classes du périmètre (établissement entier pour la direction). */
  @Get('etablissement')
  etablissement(@CurrentUser() u: AuthUser, @Query('jours') j?: string) {
    return this.stats.etablissement(u, periode(j));
  }

  @Get('classes/:id')
  classe(
    @CurrentUser() u: AuthUser,
    @Param('id', id) classeId: string,
    @Query('jours') j?: string,
  ) {
    return this.stats.classe(u, classeId, periode(j));
  }

  @Get('classes/:id/eleves/:eleveId')
  eleve(
    @CurrentUser() u: AuthUser,
    @Param('id', id) classeId: string,
    @Param('eleveId', id) eleveId: string,
    @Query('jours') j?: string,
  ) {
    return this.stats.eleve(u, classeId, eleveId, periode(j));
  }
}
