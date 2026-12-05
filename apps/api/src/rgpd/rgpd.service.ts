import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/auth-user';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RgpdService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Un utilisateur agit sur lui-meme ; un administrateur sur son etablissement uniquement. */
  private async resolveTarget(actor: AuthUser, targetId: string) {
    if (actor.role !== 'ADMINISTRATEUR' && actor.id !== targetId) throw new ForbiddenException();
    const target = await this.prisma
      .tenant(actor.etablissementId)
      .utilisateur.findFirst({ where: { id: targetId } });
    if (!target) throw new NotFoundException('Utilisateur introuvable');
    return target;
  }

  /** Droit d acces / portabilite : toutes les donnees detenues sur la personne, en JSON. */
  async export(actor: AuthUser, targetId: string, ip: string | null) {
    const t = await this.resolveTarget(actor, targetId);
    const db = this.prisma.tenant(actor.etablissementId);
    const [
      inscriptions,
      affectations,
      consentements,
      journal,
      groupes,
      enfants,
      traces,
      lectures,
      reponsesActivites,
      visionnagesVideo,
      activiteParJour,
      activiteParJourEtMatiere,
    ] = await Promise.all([
      db.inscription.findMany({
        where: { eleveId: t.id },
        include: { classe: { select: { nom: true, anneeScolaire: true } } },
      }),
      db.affectation.findMany({
        where: { enseignantId: t.id },
        include: { classe: { select: { nom: true } }, matiere: { select: { nom: true } } },
      }),
      db.consentementParental.findMany({
        where: { OR: [{ eleveId: t.id }, { parentId: t.id }] },
      }),
      db.journalAudit.findMany({
        where: { acteurId: t.id },
        orderBy: { createdAt: 'asc' },
        select: { action: true, createdAt: true, cibleType: true },
      }),
      this.prisma.groupeMembre.findMany({
        where: { eleveId: t.id },
        include: { groupe: { select: { nom: true } } },
      }),
      this.prisma.lienParentEleve.findMany({
        where: { parentId: t.id },
        select: { eleveId: true },
      }),
      db.traceApprentissage.findMany({
        where: { eleveId: t.id },
        orderBy: { repondueLe: 'asc' },
        select: {
          id: true,
          exerciceId: true,
          devoirId: true,
          reponse: true,
          resultat: true,
          score: true,
          dureeMs: true,
          tentative: true,
          indicesUtilises: true,
          repondueLe: true,
        },
      }),
      db.progressionLecture.findMany({
        where: { eleveId: t.id },
        select: { leconId: true, position: true, termine: true, tempsSec: true, updatedAt: true },
      }),
      db.reponseActivite.findMany({
        where: { eleveId: t.id },
        select: { jeuId: true, etat: true, tentatives: true, updatedAt: true },
      }),
      db.visionnageVideo.findMany({
        where: { eleveId: t.id },
        select: {
          leconId: true,
          index: true,
          secondesVues: true,
          positionMax: true,
          dureeSec: true,
          termine: true,
          updatedAt: true,
        },
      }),
      db.activiteJour.findMany({
        where: { eleveId: t.id },
        orderBy: { jour: 'asc' },
        select: { jour: true, lectureSec: true, videoSec: true },
      }),
      db.activiteJourMatiere.findMany({
        where: { eleveId: t.id },
        orderBy: { jour: 'asc' },
        select: { jour: true, matiereId: true, lectureSec: true, videoSec: true },
      }),
    ]);
    await this.audit.log({
      etablissementId: actor.etablissementId,
      acteurId: actor.id,
      action: 'RGPD_EXPORT',
      cibleType: 'Utilisateur',
      cibleId: t.id,
      ip,
    });
    return {
      genereLe: new Date().toISOString(),
      profil: {
        id: t.id,
        email: t.email,
        prenom: t.prenom,
        nom: t.nom,
        role: t.role,
        mineur: t.mineur,
        actif: t.actif,
        creeLe: t.createdAt,
        doubleAuthentification: t.totpActive,
      },
      inscriptions,
      affectations,
      consentements,
      groupes,
      enfants,
      journalActivite: journal,
      tracesApprentissage: traces,
      progressionLecture: lectures,
      reponsesActivites,
      visionnagesVideo,
      activiteParJour,
      activiteParJourEtMatiere,
    };
  }

  /**
   * Droit a l effacement : anonymisation irreversible du compte. Les identifiants et jetons sont
   * detruits ; les lignes liees (inscriptions, consentements) sont conservees sans donnee
   * nominative, et le journal d audit est preserve (obligation de tracabilite).
   */
  async erase(actor: AuthUser, targetId: string, ip: string | null): Promise<void> {
    const t = await this.resolveTarget(actor, targetId);
    if (t.id === actor.id && actor.role === 'ADMINISTRATEUR') {
      const others = await this.prisma.utilisateur.count({
        where: {
          etablissementId: t.etablissementId,
          role: 'ADMINISTRATEUR',
          actif: true,
          id: { not: t.id },
        },
      });
      if (others === 0) throw new ForbiddenException('Dernier administrateur de l etablissement');
    }
    await this.prisma.$transaction([
      this.prisma.utilisateur.update({
        where: { id: t.id },
        data: {
          email: `supprime-${t.id}@anonymise.invalid`,
          prenom: 'Supprime',
          nom: 'Supprime',
          passwordHash: '!',
          totpSecretEnc: null,
          totpActive: false,
          actif: false,
          archive: true,
          deletedAt: new Date(),
        },
      }),
      this.prisma.refreshToken.deleteMany({ where: { utilisateurId: t.id } }),
      this.prisma.passwordResetToken.deleteMany({ where: { utilisateurId: t.id } }),
      this.prisma.groupeMembre.deleteMany({ where: { eleveId: t.id } }),
      this.prisma.lienParentEleve.deleteMany({
        where: { OR: [{ parentId: t.id }, { eleveId: t.id }] },
      }),
    ]);
    await this.audit.log({
      etablissementId: actor.etablissementId,
      acteurId: actor.id,
      action: 'RGPD_ERASE',
      cibleType: 'Utilisateur',
      cibleId: t.id,
      ip,
    });
  }
}
