import { Controller, Get, NotFoundException, Param, Req, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { Public } from '../common/decorators';
import { cleValide, verifier } from './jetons';
import { StockageService } from './stockage.service';

/**
 * Service des fichiers par adresse signée. Route publique (une balise <img>/<audio>, même dans
 * l'iframe isolé d'une activité, n'envoie ni cookie ni jeton d'accès) : c'est le jeton signé de
 * l'adresse, délivré après contrôle des droits, qui autorise la lecture. Sans limitation de débit
 * globale : un livre charge des dizaines d'images d'un coup.
 */
@ApiExcludeController()
@Controller('fichiers')
@Public()
@SkipThrottle()
export class FichiersController {
  constructor(private readonly stockage: StockageService) {}

  @Get(':jeton/*')
  async servir(@Param('jeton') jeton: string, @Req() req: Request, @Res() res: Response) {
    const cle = (req.params as Record<string, string>)['0'] ?? '';
    if (!cleValide(cle) || !verifier(this.stockage.secret, jeton, cle))
      throw new NotFoundException('Fichier introuvable');
    const plage = typeof req.headers.range === 'string' ? req.headers.range : undefined;
    if (plage && !/^bytes=\d*-\d*$/.test(plage)) throw new NotFoundException('Plage invalide');
    const objet = await this.stockage.lire(cle, plage);
    if (!objet) throw new NotFoundException('Fichier introuvable');

    res.status(objet.plage ? 206 : 200);
    res.setHeader('Content-Type', objet.type);
    res.setHeader('Content-Length', String(objet.taille));
    if (objet.plage) res.setHeader('Content-Range', objet.plage);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    // Chargeable depuis la page web ET depuis l'iframe isolé (origine opaque) d'une activité.
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    // Jamais interprété comme une page : pas de script, pas de détection de type.
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (objet.type === 'application/pdf') {
      const nom = cle.split('/').pop() ?? 'document.pdf';
      res.setHeader('Content-Disposition', `attachment; filename="${nom}"`);
    }
    objet.corps.on('error', () => res.destroy());
    objet.corps.pipe(res);
  }
}
