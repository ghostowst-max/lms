import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';

/** Journalise methode, chemin (sans query string) et statut. Jamais de corps ni d en-tetes. */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = ctx.switchToHttp().getRequest<Request>();
    const res = ctx.switchToHttp().getResponse<Response>();
    const start = Date.now();
    return next.handle().pipe(
      tap({
        next: () =>
          this.logger.log(`${req.method} ${req.path} ${res.statusCode} ${Date.now() - start}ms`),
        error: () => this.logger.warn(`${req.method} ${req.path} erreur ${Date.now() - start}ms`),
      }),
    );
  }
}
