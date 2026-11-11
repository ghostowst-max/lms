import { ForbiddenException, Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { CSRF_HEADER } from '@lms/shared';
import { env } from '../config/env';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Protection CSRF des requetes qui s appuient sur un cookie (refresh / logout) :
 * 1) l en-tete Origin, s il est present, doit etre celui du front ;
 * 2) double soumission : l en-tete X-CSRF-Token doit egaler le cookie "csrf".
 * Les autres routes utilisent un jeton Bearer en en-tete, jamais envoye automatiquement.
 */
@Injectable()
export class CsrfMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction): void {
    if (SAFE.has(req.method)) return next();
    const origin = req.headers.origin;
    if (origin && origin !== env().WEB_ORIGIN) throw new ForbiddenException('Origine refusee');
    const cookies = req.cookies as Record<string, string | undefined> | undefined;
    if (typeof cookies?.['refresh_token'] === 'string') {
      const header = req.headers[CSRF_HEADER];
      if (!cookies['csrf'] || cookies['csrf'] !== header) {
        throw new ForbiddenException('CSRF invalide');
      }
    }
    next();
  }
}
