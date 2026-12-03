import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { EnvoiRapport, envoiRapportSchema, PERIODES_STATS } from '@lms/shared';
import { Response } from 'express';
import { AuthUser } from '../common/auth-user';
import { ClientIp, CurrentUser, Roles } from '../common/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { FichierPdf, RapportsService } from './rapports.service';

const id = new ParseUUIDPipe();
/** Période en jours : 7, 30 ou 90 (30 par défaut). */
const periode = (v?: string) => {
  const n = Number(v);
  return (PERIODES_STATS as readonly number[]).includes(n) ? n : 30;
};
const repondre = (res: Response, f: FichierPdf) => {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${f.fichier}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.send(f.pdf);
};

@ApiTags('rapports')
@Controller('rapports')
@Roles('ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
export class RapportsController {
  constructor(private readonly rapports: RapportsService) {}

  @Get('classes/:id/pdf')
  async classe(
    @CurrentUser() u: AuthUser,
    @Param('id', id) classeId: string,
    @Res() res: Response,
    @Query('jours') j?: string,
  ) {
    repondre(res, await this.rapports.pdfClasse(u, classeId, periode(j)));
  }

  @Get('classes/:id/eleves/:eleveId/pdf')
  async eleve(
    @CurrentUser() u: AuthUser,
    @Param('id', id) classeId: string,
    @Param('eleveId', id) eleveId: string,
    @Res() res: Response,
    @Query('jours') j?: string,
  ) {
    repondre(res, await this.rapports.pdfEleve(u, classeId, eleveId, periode(j)));
  }

  @Post('envoyer')
  envoyer(
    @CurrentUser() u: AuthUser,
    @Body(new ZodPipe(envoiRapportSchema)) dto: EnvoiRapport,
    @ClientIp() ip: string | null,
  ) {
    return this.rapports.envoyer(u, dto, ip);
  }
}
