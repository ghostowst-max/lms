import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { authenticator } from 'otplib';
import * as QRCode from 'qrcode';
import { randomUUID } from 'crypto';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  LOCKOUT_MINUTES,
  MAX_FAILED_LOGINS,
  REFRESH_TOKEN_TTL_DAYS,
  ROLES_2FA_OBLIGATOIRE,
  Role,
} from '@lms/shared';
import { Utilisateur } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { env } from '../config/env';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { decryptSecret, encryptSecret, randomToken, sha256 } from './crypto';

export interface SessionResult {
  accessToken: string;
  refreshToken?: string;
  status: 'OK' | 'TOTP_SETUP_REQUIRED';
  user: {
    id: string;
    role: Role;
    prenom: string;
    nom: string;
    genre: string | null;
    etablissementId: string;
  };
}

const HASH_OPTIONS = { type: argon2.argon2id } as const;
// Hash factice : compare toujours un mot de passe pour ne pas reveler si l e-mail existe.
const DUMMY_HASH_PROMISE = argon2.hash('mot-de-passe-factice-0', HASH_OPTIONS);

export class TotpRequiredError extends UnauthorizedException {
  constructor() {
    super({
      statusCode: 401,
      message: 'Code de double authentification requis',
      code: 'TOTP_REQUIRED',
    });
  }
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
  ) {}

  hashPassword(password: string): Promise<string> {
    return argon2.hash(password, HASH_OPTIONS);
  }

  async login(
    email: string,
    password: string,
    totpCode: string | undefined,
    ip: string | null,
  ): Promise<SessionResult> {
    const user = await this.prisma.utilisateur.findFirst({ where: { email, deletedAt: null } });
    const now = new Date();

    if (!user || !user.actif || user.archive) {
      await argon2.verify(await DUMMY_HASH_PROMISE, password).catch(() => false);
      await this.audit.log({
        etablissementId: user?.etablissementId ?? null,
        acteurId: null,
        action: 'LOGIN_FAILED',
        ip,
      });
      throw new UnauthorizedException('Identifiants invalides');
    }
    if (user.verrouJusqua && user.verrouJusqua > now) {
      await this.audit.log({
        etablissementId: user.etablissementId,
        acteurId: user.id,
        action: 'LOGIN_BLOCKED_LOCKED',
        ip,
      });
      throw new UnauthorizedException('Identifiants invalides');
    }

    const passwordOk = await argon2.verify(user.passwordHash, password).catch(() => false);
    if (!passwordOk) return this.registerFailure(user, ip);

    const needs2fa =
      env().REQUIRE_2FA && (ROLES_2FA_OBLIGATOIRE.includes(user.role) || user.totpActive);
    if (needs2fa && user.totpActive) {
      if (!totpCode) throw new TotpRequiredError();
      const secret = decryptSecret(user.totpSecretEnc ?? '');
      if (!authenticator.check(totpCode, secret)) return this.registerFailure(user, ip);
    }

    await this.prisma.utilisateur.update({
      where: { id: user.id },
      data: { echecsConnexion: 0, verrouJusqua: null },
    });
    await this.audit.log({
      etablissementId: user.etablissementId,
      acteurId: user.id,
      action: 'LOGIN_SUCCESS',
      ip,
    });

    if (needs2fa && !user.totpActive) {
      return {
        ...this.summary(user),
        status: 'TOTP_SETUP_REQUIRED',
        accessToken: await this.signAccess(user, 'totp-setup'),
      };
    }
    return this.fullSession(user);
  }

  private async registerFailure(user: Utilisateur, ip: string | null): Promise<never> {
    const echecs = user.echecsConnexion + 1;
    const lock = echecs >= MAX_FAILED_LOGINS;
    await this.prisma.utilisateur.update({
      where: { id: user.id },
      data: {
        echecsConnexion: lock ? 0 : echecs,
        verrouJusqua: lock ? new Date(Date.now() + LOCKOUT_MINUTES * 60_000) : user.verrouJusqua,
      },
    });
    await this.audit.log({
      etablissementId: user.etablissementId,
      acteurId: user.id,
      action: lock ? 'ACCOUNT_LOCKED' : 'LOGIN_FAILED',
      ip,
    });
    throw new UnauthorizedException('Identifiants invalides');
  }

  async fullSession(user: Utilisateur, familleId: string = randomUUID()): Promise<SessionResult> {
    const refreshToken = randomToken();
    await this.prisma.refreshToken.create({
      data: {
        utilisateurId: user.id,
        familleId,
        tokenHash: sha256(refreshToken),
        expireLe: new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 86_400_000),
      },
    });
    return {
      ...this.summary(user),
      status: 'OK',
      accessToken: await this.signAccess(user, 'full'),
      refreshToken,
    };
  }

  async refresh(refreshToken: string): Promise<SessionResult> {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(refreshToken) },
      include: { utilisateur: true },
    });
    if (!stored) throw new UnauthorizedException();
    if (stored.revoqueLe) {
      // Reutilisation d un jeton deja tourne : la famille est consideree compromise.
      await this.prisma.refreshToken.updateMany({
        where: { familleId: stored.familleId, revoqueLe: null },
        data: { revoqueLe: new Date() },
      });
      await this.audit.log({
        etablissementId: stored.utilisateur.etablissementId,
        acteurId: stored.utilisateurId,
        action: 'REFRESH_REUSE_DETECTED',
      });
      throw new UnauthorizedException();
    }
    const u = stored.utilisateur;
    if (stored.expireLe < new Date() || !u.actif || u.archive || u.deletedAt)
      throw new UnauthorizedException();
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revoqueLe: new Date() },
    });
    return this.fullSession(u, stored.familleId);
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) return;
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(refreshToken) },
    });
    if (!stored) return;
    await this.prisma.refreshToken.updateMany({
      where: { familleId: stored.familleId, revoqueLe: null },
      data: { revoqueLe: new Date() },
    });
  }

  async setupTotp(userId: string): Promise<{ otpauthUrl: string; qrDataUrl: string }> {
    const user = await this.prisma.utilisateur.findUniqueOrThrow({ where: { id: userId } });
    if (user.totpActive) throw new UnauthorizedException('2FA deja active');
    const secret = authenticator.generateSecret();
    await this.prisma.utilisateur.update({
      where: { id: userId },
      data: { totpSecretEnc: encryptSecret(secret) },
    });
    const otpauthUrl = authenticator.keyuri(user.email, 'LMS', secret);
    return { otpauthUrl, qrDataUrl: await QRCode.toDataURL(otpauthUrl) };
  }

  async enableTotp(userId: string, code: string, ip: string | null): Promise<SessionResult> {
    const user = await this.prisma.utilisateur.findUniqueOrThrow({ where: { id: userId } });
    if (!user.totpSecretEnc || user.totpActive) throw new UnauthorizedException();
    if (!authenticator.check(code, decryptSecret(user.totpSecretEnc))) {
      throw new UnauthorizedException('Code invalide');
    }
    const updated = await this.prisma.utilisateur.update({
      where: { id: userId },
      data: { totpActive: true },
    });
    await this.audit.log({
      etablissementId: user.etablissementId,
      acteurId: user.id,
      action: 'TOTP_ENABLED',
      ip,
    });
    return this.fullSession(updated);
  }

  /** Reponse identique que le compte existe ou non (pas d enumeration de comptes). */
  async forgotPassword(email: string): Promise<void> {
    const user = await this.prisma.utilisateur.findFirst({
      where: { email, actif: true, deletedAt: null },
    });
    if (!user) return;
    const token = randomToken();
    await this.prisma.passwordResetToken.create({
      data: {
        utilisateurId: user.id,
        tokenHash: sha256(token),
        expireLe: new Date(Date.now() + 3_600_000),
      },
    });
    await this.audit.log({
      etablissementId: user.etablissementId,
      acteurId: user.id,
      action: 'PASSWORD_RESET_REQUESTED',
    });
    await this.mail.send(
      user.email,
      'Reinitialisation de votre mot de passe',
      `Pour choisir un nouveau mot de passe (valable 1 heure) : ${env().WEB_ORIGIN}/reset-password?token=${token}`,
    );
  }

  async resetPassword(token: string, password: string): Promise<void> {
    const stored = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: sha256(token) },
      include: { utilisateur: true },
    });
    if (!stored || stored.utiliseLe || stored.expireLe < new Date()) {
      throw new UnauthorizedException('Lien invalide ou expire');
    }
    await this.prisma.$transaction([
      this.prisma.utilisateur.update({
        where: { id: stored.utilisateurId },
        data: {
          passwordHash: await this.hashPassword(password),
          echecsConnexion: 0,
          verrouJusqua: null,
        },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: stored.id },
        data: { utiliseLe: new Date() },
      }),
      this.prisma.refreshToken.updateMany({
        where: { utilisateurId: stored.utilisateurId, revoqueLe: null },
        data: { revoqueLe: new Date() },
      }),
    ]);
    await this.audit.log({
      etablissementId: stored.utilisateur.etablissementId,
      acteurId: stored.utilisateurId,
      action: 'PASSWORD_RESET',
    });
  }

  private signAccess(user: Utilisateur, scope: 'full' | 'totp-setup'): Promise<string> {
    return this.jwt.signAsync(
      { sub: user.id, eid: user.etablissementId, role: user.role, scope },
      { secret: env().JWT_ACCESS_SECRET, expiresIn: ACCESS_TOKEN_TTL_SECONDS },
    );
  }

  private summary(user: Utilisateur): Pick<SessionResult, 'user'> {
    return {
      user: {
        id: user.id,
        role: user.role,
        prenom: user.prenom,
        nom: user.nom,
        genre: user.genre,
        etablissementId: user.etablissementId,
      },
    };
  }
}
