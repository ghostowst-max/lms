import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { Role } from '@lms/shared';
import { PrismaService } from '../prisma/prisma.service';
import { env } from '../config/env';
import { AuthUser } from './auth-user';
import { ALLOW_SETUP_SCOPE, IS_PUBLIC } from './decorators';

interface AccessPayload {
  sub: string;
  eid: string;
  role: Role;
  scope: 'full' | 'totp-setup';
}

/** Garde globale : exige un jeton d acces valide, sauf routes marquees @Public(). */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException();

    let payload: AccessPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessPayload>(header.slice(7), {
        secret: env().JWT_ACCESS_SECRET,
      });
    } catch {
      throw new UnauthorizedException();
    }

    // Le compte doit toujours etre actif : une desactivation est effective immediatement.
    const user = await this.prisma.utilisateur.findFirst({
      where: { id: payload.sub, etablissementId: payload.eid, actif: true, deletedAt: null },
      select: { id: true },
    });
    if (!user) throw new UnauthorizedException();

    const setupAllowed = this.reflector.getAllAndOverride<boolean>(ALLOW_SETUP_SCOPE, targets);
    if (payload.scope === 'totp-setup' && !setupAllowed) {
      throw new UnauthorizedException('Configuration 2FA requise');
    }
    req.user = {
      id: payload.sub,
      etablissementId: payload.eid,
      role: payload.role,
      scope: payload.scope,
    };
    return true;
  }
}
