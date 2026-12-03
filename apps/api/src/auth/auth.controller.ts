import { Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { randomBytes } from 'crypto';
import {
  forgotPasswordSchema,
  loginSchema,
  REFRESH_TOKEN_TTL_DAYS,
  resetPasswordSchema,
  totpVerifySchema,
  LoginInput,
} from '@lms/shared';
import { z } from 'zod';
import { AuthUser } from '../common/auth-user';
import { AllowSetupScope, ClientIp, CurrentUser, Public } from '../common/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService, SessionResult } from './auth.service';

const REFRESH_COOKIE = 'refresh_token';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly prisma: PrismaService,
  ) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  async login(
    @Body(new ZodPipe(loginSchema)) dto: LoginInput,
    @ClientIp() ip: string | null,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.respond(res, await this.auth.login(dto.email, dto.password, dto.totpCode, ip));
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = (req.cookies as Record<string, string | undefined>)[REFRESH_COOKIE];
    if (!token) return this.unauthorized(res);
    return this.respond(res, await this.auth.refresh(token));
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logout((req.cookies as Record<string, string | undefined>)[REFRESH_COOKIE]);
    res.clearCookie(REFRESH_COOKIE, { path: '/auth' });
    res.clearCookie('csrf', { path: '/' });
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('forgot-password')
  @HttpCode(204)
  async forgot(
    @Body(new ZodPipe(forgotPasswordSchema)) dto: z.infer<typeof forgotPasswordSchema>,
  ): Promise<void> {
    await this.auth.forgotPassword(dto.email);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('reset-password')
  @HttpCode(204)
  async reset(
    @Body(new ZodPipe(resetPasswordSchema)) dto: z.infer<typeof resetPasswordSchema>,
  ): Promise<void> {
    await this.auth.resetPassword(dto.token, dto.password);
  }

  @ApiBearerAuth()
  @AllowSetupScope()
  @Post('totp/setup')
  @HttpCode(200)
  setupTotp(@CurrentUser() user: AuthUser) {
    return this.auth.setupTotp(user.id);
  }

  @ApiBearerAuth()
  @AllowSetupScope()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('totp/enable')
  @HttpCode(200)
  async enableTotp(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(totpVerifySchema)) dto: z.infer<typeof totpVerifySchema>,
    @ClientIp() ip: string | null,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.respond(res, await this.auth.enableTotp(user.id, dto.code, ip));
  }

  @ApiBearerAuth()
  @Get('me')
  async me(@CurrentUser() user: AuthUser) {
    const u = await this.prisma.utilisateur.findUniqueOrThrow({
      where: { id: user.id },
      select: {
        id: true,
        prenom: true,
        nom: true,
        genre: true,
        role: true,
        etablissementId: true,
        totpActive: true,
      },
    });
    return u;
  }

  private respond(res: Response, session: SessionResult) {
    const { refreshToken, ...body } = session;
    if (refreshToken) {
      const secure = env().NODE_ENV === 'production';
      res.cookie(REFRESH_COOKIE, refreshToken, {
        httpOnly: true,
        secure,
        sameSite: 'strict',
        path: '/auth',
        maxAge: REFRESH_TOKEN_TTL_DAYS * 86_400_000,
      });
      // Jeton CSRF lisible par le front (double soumission).
      res.cookie('csrf', randomBytes(24).toString('base64url'), {
        httpOnly: false,
        secure,
        sameSite: 'strict',
        path: '/',
        maxAge: REFRESH_TOKEN_TTL_DAYS * 86_400_000,
      });
    }
    return body;
  }

  private unauthorized(res: Response) {
    res.status(401);
    return { statusCode: 401, message: 'Unauthorized' };
  }
}
