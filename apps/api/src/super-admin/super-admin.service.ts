import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { AuthUser } from '../common/auth-user';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Console de la plateforme. Seul module autorise a lire plusieurs etablissements : il utilise le
 * client Prisma brut (sans cloisonnement) et ne sort JAMAIS passwordHash ni secret TOTP.
 * Les mots de passe ne sont pas lisibles (argon2id) : on envoie un lien de reinitialisation.
 */
@Injectable()
export class SuperAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly audit: AuditService,
  ) {}

  async stats() {
    const [ecoles, utilisateurs, actifs, parRole, recents] = await Promise.all([
      this.prisma.etablissement.count({
        where: { deletedAt: null, slug: { not: 'plateforme-ikenas' } },
      }),
      this.prisma.utilisateur.count({ where: { deletedAt: null } }),
      this.prisma.utilisateur.count({ where: { deletedAt: null, actif: true } }),
      this.prisma.utilisateur.groupBy({
        by: ['role'],
        where: { deletedAt: null },
        _count: { _all: true },
      }),
      this.prisma.journalAudit.findMany({
        where: { action: { startsWith: 'SUPERADMIN_' } },
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: {
          id: true,
          action: true,
          createdAt: true,
          etablissement: { select: { nom: true } },
        },
      }),
    ]);
    return {
      ecoles,
      utilisateurs,
      actifs,
      parRole: Object.fromEntries(parRole.map((r) => [r.role, r._count._all])),
      recents: recents.map((r) => ({
        id: r.id,
        action: r.action,
        createdAt: r.createdAt,
        etablissement: r.etablissement?.nom ?? null,
      })),
    };
  }

  listEtablissements() {
    return this.prisma.etablissement.findMany({
      where: { deletedAt: null },
      orderBy: { nom: 'asc' },
      select: {
        id: true,
        nom: true,
        slug: true,
        pays: true,
        createdAt: true,
        _count: { select: { utilisateurs: { where: { deletedAt: null } } } },
      },
    });
  }

  async createEtablissement(u: AuthUser, nom: string, slug: string, ip: string | null) {
    if (await this.prisma.etablissement.findUnique({ where: { slug } })) {
      throw new ConflictException('Ce code etablissement existe deja');
    }
    const e = await this.prisma.etablissement.create({ data: { nom, slug } });
    await this.audit.log({
      etablissementId: e.id,
      acteurId: u.id,
      action: 'SUPERADMIN_ETABLISSEMENT_CREATE',
      cibleType: 'Etablissement',
      cibleId: e.id,
      ip,
    });
    return { id: e.id, nom: e.nom, slug: e.slug };
  }

  listUtilisateurs(f: { etablissementId?: string; role?: Role; q?: string }) {
    const where: Prisma.UtilisateurWhereInput = { deletedAt: null };
    if (f.etablissementId) where.etablissementId = f.etablissementId;
    if (f.role) where.role = f.role;
    if (f.q) {
      where.OR = [
        { email: { contains: f.q, mode: 'insensitive' } },
        { nom: { contains: f.q, mode: 'insensitive' } },
        { prenom: { contains: f.q, mode: 'insensitive' } },
      ];
    }
    return this.prisma.utilisateur.findMany({
      where,
      orderBy: [{ etablissement: { nom: 'asc' } }, { role: 'asc' }, { nom: 'asc' }],
      take: 500,
      select: {
        id: true,
        email: true,
        prenom: true,
        nom: true,
        role: true,
        actif: true,
        totpActive: true,
        verrouJusqua: true,
        createdAt: true,
        etablissement: { select: { id: true, nom: true } },
      },
    });
  }

  async createAdministrateur(
    u: AuthUser,
    dto: { etablissementId: string; email: string; prenom: string; nom: string },
    ip: string | null,
  ) {
    const etab = await this.prisma.etablissement.findFirst({
      where: { id: dto.etablissementId, deletedAt: null },
    });
    if (!etab) throw new NotFoundException('Etablissement introuvable');
    const email = dto.email.toLowerCase();
    if (await this.prisma.utilisateur.findUnique({ where: { email }, select: { id: true } })) {
      throw new ConflictException('Cet e-mail est deja utilise');
    }
    // Mot de passe aleatoire inutilisable : l administrateur choisit le sien via le lien recu.
    const passwordHash = await this.auth.hashPassword(randomBytes(32).toString('base64url'));
    const created = await this.prisma.utilisateur.create({
      data: {
        etablissementId: etab.id,
        email,
        prenom: dto.prenom,
        nom: dto.nom,
        role: 'ADMINISTRATEUR',
        passwordHash,
      },
    });
    await this.auth.forgotPassword(email);
    await this.audit.log({
      etablissementId: etab.id,
      acteurId: u.id,
      action: 'SUPERADMIN_ADMIN_CREATE',
      cibleType: 'Utilisateur',
      cibleId: created.id,
      ip,
    });
    return { id: created.id };
  }

  private async cible(u: AuthUser, id: string) {
    const t = await this.prisma.utilisateur.findFirst({ where: { id, deletedAt: null } });
    if (!t) throw new NotFoundException('Utilisateur introuvable');
    if (t.id === u.id) throw new BadRequestException('Impossible de modifier son propre compte');
    if (t.role === 'SUPER_ADMIN')
      throw new BadRequestException('Compte super administrateur protege');
    return t;
  }

  async setActif(u: AuthUser, id: string, actif: boolean, ip: string | null) {
    const t = await this.cible(u, id);
    await this.prisma.utilisateur.update({ where: { id }, data: { actif } });
    if (!actif) {
      await this.prisma.refreshToken.updateMany({
        where: { utilisateurId: id, revoqueLe: null },
        data: { revoqueLe: new Date() },
      });
    }
    await this.audit.log({
      etablissementId: t.etablissementId,
      acteurId: u.id,
      action: actif ? 'SUPERADMIN_USER_ACTIVATE' : 'SUPERADMIN_USER_DEACTIVATE',
      cibleType: 'Utilisateur',
      cibleId: id,
      ip,
    });
  }

  async reinitialiserMotDePasse(u: AuthUser, id: string, ip: string | null) {
    const t = await this.cible(u, id);
    await this.auth.forgotPassword(t.email);
    await this.audit.log({
      etablissementId: t.etablissementId,
      acteurId: u.id,
      action: 'SUPERADMIN_PASSWORD_RESET_SENT',
      cibleType: 'Utilisateur',
      cibleId: id,
      ip,
    });
  }
}
