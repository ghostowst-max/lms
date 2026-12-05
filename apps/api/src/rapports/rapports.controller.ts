import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { EnvoiRapport, envoiRapportSchema, FormatRapport, PERIODES_STATS } from '@lms/shared';
import { Response } from 'express';
import { AuthUser } from '../common/auth-user';
import { ClientIp, CurrentUser, Roles } from '../common/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { FichierRapport, RapportsService } from './rapports.service';

const id = new ParseUUIDPipe();
/** Période en jours : 7, 30 ou 90 (30 par défaut). */
const periode = (v?: string) => {
  const n = Number(v);
  return (PERIODES_STATS as readonly number[]).includes(n) ? n : 30;
};
/** Extension de l'URL : `pdf` ou `html` (sinon 404). */
const format = (ext: string): FormatRapport => {
  if (ext === 'pdf') return 'PDF';
  if (ext === 'html') return 'HTML';
  throw new NotFoundException();
};
const repondre = (res: Response, f: FichierRapport) => {
  res.setHeader('Content-Type', f.type);
  // Toujours en pièce jointe : l'API ne sert jamais de page HTML (le web l'affiche isolée).
  res.setHeader('Content-Disposition', `attachment; filename="${f.fichier}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  res.send(f.contenu);
};
@ApiTags('rapports')
@Controller('rapports')
@Roles('ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE')
export class RapportsController {
  constructor(private readonly rapports: RapportsService) {}

  @Get('etablissement/:ext(pdf|html)')
  async etablissement(
    @CurrentUser() u: AuthUser,
    @Param('ext') ext: string,
    @Res() res: Response,
    @Query('jours') j?: string,
  ) {
    const r = await this.rapports.etablissement(u, periode(j), [format(ext)]);
    repondre(res, r.fichiers[0]!);
  }

  @Get('classes/:id/:ext(pdf|html)')
  async classe(
    @CurrentUser() u: AuthUser,
    @Param('id', id) classeId: string,
    @Param('ext') ext: string,
    @Res() res: Response,
    @Query('jours') j?: string,
  ) {
    const r = await this.rapports.classe(u, classeId, periode(j), [format(ext)]);
    repondre(res, r.fichiers[0]!);
  }

  @Get('classes/:id/eleves/:eleveId/:ext(pdf|html)')
  async eleve(
    @CurrentUser() u: AuthUser,
    @Param('id', id) classeId: string,
    @Param('eleveId', id) eleveId: string,
    @Param('ext') ext: string,
    @Res() res: Response,
    @Query('jours') j?: string,
  ) {
    const r = await this.rapports.eleve(u, classeId, eleveId, periode(j), [format(ext)]);
    repondre(res, r.fichiers[0]!);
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
