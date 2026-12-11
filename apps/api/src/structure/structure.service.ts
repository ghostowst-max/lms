import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import {
  consentementSchema,
  createAffectationSchema,
  createClassSchema,
  createCompetenceSchema,
  createGroupSchema,
  createInscriptionSchema,
  createLevelSchema,
  createSubjectSchema,
  yearRolloverSchema,
} from '@lms/shared';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import { TenantClient } from '../prisma/tenant';

type In<T extends z.ZodTypeAny> = z.infer<T>;

/**
 * Toutes les operations passent par le client cloisonne (prisma.tenant). Les references
 * croisees (niveauId, classeId...) sont verifiees explicitement : les cles etrangeres SQL
 * ne connaissent pas la notion d etablissement.
 */
@Injectable()
export class StructureService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  db(user: AuthUser): TenantClient {
    return this.prisma.tenant(user.etablissementId);
  }

  private async must<T>(promise: Promise<T | null>, label: string): Promise<T> {
    const row = await promise;
    if (!row) throw new NotFoundException(`${label} introuvable`);
    return row;
  }

  private async guardUnique<T>(op: () => Promise<T>, label: string): Promise<T> {
    try {
      return await op();
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException(`${label} existe deja`);
      }
      throw e;
    }
  }

  // ---- Niveaux ----
  listNiveaux(user: AuthUser) {
    return this.db(user).niveau.findMany({ orderBy: { ordre: 'asc' } });
  }

  async createNiveau(user: AuthUser, dto: In<typeof createLevelSchema>) {
    const row = await this.guardUnique(
      () =>
        this.db(user).niveau.create({ data: { ...dto, etablissementId: user.etablissementId } }),
      'Ce niveau',
    );
    await this.log(user, 'NIVEAU_CREATE', 'Niveau', row.id);
    return row;
  }

  async deleteNiveau(user: AuthUser, id: string) {
    await this.must(this.db(user).niveau.findFirst({ where: { id } }), 'Niveau');
    if ((await this.db(user).classe.count({ where: { niveauId: id } })) > 0) {
      throw new ConflictException('Niveau utilise par des classes');
    }
    await this.db(user).niveau.update({ where: { id }, data: { deletedAt: new Date() } });
    await this.log(user, 'NIVEAU_DELETE', 'Niveau', id);
  }

  // ---- Matieres ----
  listMatieres(user: AuthUser) {
    return this.db(user).matiere.findMany({ orderBy: { nom: 'asc' } });
  }

  async createMatiere(user: AuthUser, dto: In<typeof createSubjectSchema>) {
    const row = await this.guardUnique(
      () =>
        this.db(user).matiere.create({ data: { ...dto, etablissementId: user.etablissementId } }),
      'Cette matiere',
    );
    await this.log(user, 'MATIERE_CREATE', 'Matiere', row.id);
    return row;
  }

  async deleteMatiere(user: AuthUser, id: string) {
    await this.must(this.db(user).matiere.findFirst({ where: { id } }), 'Matiere');
    await this.db(user).matiere.update({ where: { id }, data: { deletedAt: new Date() } });
    await this.log(user, 'MATIERE_DELETE', 'Matiere', id);
  }

  // ---- Classes ----
  async listClasses(user: AuthUser, includeArchived = false, includeCounts = false) {
    const db = this.db(user);
    const archived = includeArchived ? {} : { archivee: false };
    if (user.role === 'ENSEIGNANT') {
      // Un enseignant ne voit que les classes qui lui sont affectees.
      return db.classe.findMany({
        where: { ...archived, affectations: { some: { enseignantId: user.id, deletedAt: null } } },
        include: { niveau: true },
        orderBy: { nom: 'asc' },
      });
    }
    return db.classe.findMany({
      where: archived,
      include: {
        niveau: true,
        ...(includeCounts && {
          _count: {
            select: {
              inscriptions: { where: { active: true, deletedAt: null } },
              coursClasses: {
                where: {
                  cours: {
                    etablissementId: user.etablissementId,
                    statut: 'PUBLIE',
                    deletedAt: null,
                  },
                },
              },
            },
          },
        }),
      },
      orderBy: { nom: 'asc' },
    });
  }

  async createClasse(user: AuthUser, dto: In<typeof createClassSchema>) {
    await this.must(this.db(user).niveau.findFirst({ where: { id: dto.niveauId } }), 'Niveau');
    const row = await this.guardUnique(
      () =>
        this.db(user).classe.create({ data: { ...dto, etablissementId: user.etablissementId } }),
      'Cette classe',
    );
    await this.log(user, 'CLASSE_CREATE', 'Classe', row.id);
    return row;
  }

  async getClasse(user: AuthUser, id: string) {
    const db = this.db(user);
    const classe = await this.must(
      db.classe.findFirst({
        where: { id },
        include: { niveau: true, groupes: { where: { deletedAt: null } } },
      }),
      'Classe',
    );
    if (user.role === 'ENSEIGNANT') {
      const aff = await db.affectation.count({ where: { classeId: id, enseignantId: user.id } });
      if (aff === 0) throw new NotFoundException('Classe introuvable');
    }
    return classe;
  }

  async listEleves(user: AuthUser, classeId: string) {
    await this.getClasse(user, classeId);
    const inscriptions = await this.db(user).inscription.findMany({
      where: { classeId, active: true },
      include: { eleve: { select: { id: true, prenom: true, nom: true } } },
    });
    return inscriptions.map((i) => i.eleve);
  }

  // ---- Groupes ----
  async createGroupe(user: AuthUser, dto: In<typeof createGroupSchema>) {
    await this.must(this.db(user).classe.findFirst({ where: { id: dto.classeId } }), 'Classe');
    const row = await this.guardUnique(
      () =>
        this.db(user).groupe.create({ data: { ...dto, etablissementId: user.etablissementId } }),
      'Ce groupe',
    );
    await this.log(user, 'GROUPE_CREATE', 'Groupe', row.id);
    return row;
  }

  async addToGroupe(user: AuthUser, groupeId: string, eleveId: string) {
    const groupe = await this.must(
      this.db(user).groupe.findFirst({ where: { id: groupeId } }),
      'Groupe',
    );
    await this.must(
      this.db(user).utilisateur.findFirst({ where: { id: eleveId, role: 'ELEVE' } }),
      'Eleve',
    );
    const inscrit = await this.db(user).inscription.count({
      where: { eleveId, classeId: groupe.classeId, active: true },
    });
    if (inscrit === 0) throw new BadRequestException('Eleve non inscrit dans la classe du groupe');
    await this.prisma.groupeMembre.upsert({
      where: { groupeId_eleveId: { groupeId, eleveId } },
      create: { groupeId, eleveId },
      update: {},
    });
    await this.log(user, 'GROUPE_MEMBRE_ADD', 'Groupe', groupeId);
  }

  // ---- Inscriptions / Affectations ----
  async createInscription(user: AuthUser, dto: In<typeof createInscriptionSchema>) {
    await this.must(
      this.db(user).utilisateur.findFirst({ where: { id: dto.eleveId, role: 'ELEVE' } }),
      'Eleve',
    );
    await this.must(this.db(user).classe.findFirst({ where: { id: dto.classeId } }), 'Classe');
    const row = await this.guardUnique(
      () =>
        this.db(user).inscription.upsert({
          where: { eleveId_classeId: { eleveId: dto.eleveId, classeId: dto.classeId } },
          create: { ...dto, etablissementId: user.etablissementId },
          update: { active: true, finLe: null, deletedAt: null },
        }),
      'Cette inscription',
    );
    await this.log(user, 'INSCRIPTION_CREATE', 'Inscription', row.id);
    return row;
  }

  async createAffectation(user: AuthUser, dto: In<typeof createAffectationSchema>) {
    await this.must(
      this.db(user).utilisateur.findFirst({ where: { id: dto.enseignantId, role: 'ENSEIGNANT' } }),
      'Enseignant',
    );
    await this.must(this.db(user).classe.findFirst({ where: { id: dto.classeId } }), 'Classe');
    await this.must(this.db(user).matiere.findFirst({ where: { id: dto.matiereId } }), 'Matiere');
    const row = await this.guardUnique(
      () =>
        this.db(user).affectation.upsert({
          where: {
            enseignantId_classeId_matiereId: {
              enseignantId: dto.enseignantId,
              classeId: dto.classeId,
              matiereId: dto.matiereId,
            },
          },
          create: { ...dto, etablissementId: user.etablissementId },
          update: { deletedAt: null },
        }),
      'Cette affectation',
    );
    await this.log(user, 'AFFECTATION_CREATE', 'Affectation', row.id);
    return row;
  }

  listAffectations(user: AuthUser) {
    return this.db(user).affectation.findMany({
      where: user.role === 'ENSEIGNANT' ? { enseignantId: user.id } : {},
      include: { classe: true, matiere: true },
    });
  }

  // ---- Competences ----
  listCompetences(user: AuthUser, filters: { matiereId?: string; niveauId?: string }) {
    return this.db(user).competence.findMany({
      where: { matiereId: filters.matiereId, niveauId: filters.niveauId },
      orderBy: [{ code: 'asc' }],
    });
  }

  async createCompetence(user: AuthUser, dto: In<typeof createCompetenceSchema>) {
    await this.must(this.db(user).matiere.findFirst({ where: { id: dto.matiereId } }), 'Matiere');
    await this.must(this.db(user).niveau.findFirst({ where: { id: dto.niveauId } }), 'Niveau');
    if (dto.parentId) {
      await this.must(
        this.db(user).competence.findFirst({ where: { id: dto.parentId } }),
        'Competence parente',
      );
    }
    const row = await this.guardUnique(
      () =>
        this.db(user).competence.create({
          data: { ...dto, parentId: dto.parentId ?? null, etablissementId: user.etablissementId },
        }),
      'Cette competence',
    );
    await this.log(user, 'COMPETENCE_CREATE', 'Competence', row.id);
    return row;
  }

  async deleteCompetence(user: AuthUser, id: string) {
    await this.must(this.db(user).competence.findFirst({ where: { id } }), 'Competence');
    if ((await this.db(user).competence.count({ where: { parentId: id } })) > 0) {
      throw new ConflictException('Competence parente d autres competences');
    }
    await this.db(user).competence.update({ where: { id }, data: { deletedAt: new Date() } });
    await this.log(user, 'COMPETENCE_DELETE', 'Competence', id);
  }

  // ---- Utilisateurs ----
  listUtilisateurs(user: AuthUser, role?: string) {
    return this.db(user).utilisateur.findMany({
      where: role ? { role: role as never } : {},
      select: {
        id: true,
        prenom: true,
        nom: true,
        email: true,
        role: true,
        actif: true,
        archive: true,
        totpActive: true,
      },
      orderBy: [{ nom: 'asc' }, { prenom: 'asc' }],
    });
  }

  async setActif(user: AuthUser, id: string, actif: boolean) {
    await this.must(this.db(user).utilisateur.findFirst({ where: { id } }), 'Utilisateur');
    if (id === user.id) throw new BadRequestException('Impossible de modifier son propre compte');
    await this.db(user).utilisateur.update({ where: { id }, data: { actif } });
    if (!actif) {
      await this.prisma.refreshToken.updateMany({
        where: { utilisateurId: id, revoqueLe: null },
        data: { revoqueLe: new Date() },
      });
    }
    await this.log(user, actif ? 'USER_ACTIVATE' : 'USER_DEACTIVATE', 'Utilisateur', id);
  }

  async linkParent(user: AuthUser, parentId: string, eleveId: string) {
    await this.must(
      this.db(user).utilisateur.findFirst({ where: { id: parentId, role: 'PARENT' } }),
      'Parent',
    );
    await this.must(
      this.db(user).utilisateur.findFirst({ where: { id: eleveId, role: 'ELEVE' } }),
      'Eleve',
    );
    await this.prisma.lienParentEleve.upsert({
      where: { parentId_eleveId: { parentId, eleveId } },
      create: { parentId, eleveId },
      update: {},
    });
    await this.log(user, 'PARENT_LINK', 'Utilisateur', eleveId);
  }

  // ---- Consentements ----
  async recordConsentement(user: AuthUser, dto: In<typeof consentementSchema>) {
    const eleve = await this.must(
      this.db(user).utilisateur.findFirst({ where: { id: dto.eleveId, role: 'ELEVE' } }),
      'Eleve',
    );
    await this.must(
      this.db(user).utilisateur.findFirst({ where: { id: dto.parentId, role: 'PARENT' } }),
      'Parent',
    );
    if (!eleve.mineur) throw new BadRequestException('Consentement parental reserve aux mineurs');
    const lien = await this.prisma.lienParentEleve.count({
      where: { parentId: dto.parentId, eleveId: dto.eleveId },
    });
    if (lien === 0) throw new BadRequestException('Parent non lie a cet eleve');
    const row = await this.db(user).consentementParental.create({
      data: {
        etablissementId: user.etablissementId,
        eleveId: dto.eleveId,
        parentId: dto.parentId,
        finalite: dto.finalite,
        accorde: dto.accorde,
        revoqueLe: dto.accorde ? null : new Date(),
      },
    });
    await this.log(
      user,
      dto.accorde ? 'CONSENT_GRANTED' : 'CONSENT_REVOKED',
      'ConsentementParental',
      row.id,
    );
    return row;
  }

  listConsentements(user: AuthUser, eleveId: string) {
    return this.db(user).consentementParental.findMany({
      where: { eleveId },
      orderBy: { accordeLe: 'desc' },
    });
  }

  // ---- Passage d annee ----
  async rollover(user: AuthUser, dto: In<typeof yearRolloverSchema>) {
    const db = this.db(user);
    const sources = await db.classe.findMany({
      where: { anneeScolaire: dto.anneeSource, archivee: false },
    });
    const sourceIds = new Set(sources.map((c) => c.id));
    for (const m of dto.correspondances) {
      if (!sourceIds.has(m.classeSourceId)) throw new BadRequestException('Classe source invalide');
      const cible = await this.must(
        db.classe.findFirst({ where: { id: m.classeCibleId } }),
        'Classe cible',
      );
      if (cible.anneeScolaire !== dto.anneeCible)
        throw new BadRequestException('Classe cible hors annee cible');
    }
    const now = new Date();
    let reaffectes = 0;
    await this.prisma.$transaction(async (tx) => {
      for (const m of dto.correspondances) {
        const actives = await tx.inscription.findMany({
          where: {
            etablissementId: user.etablissementId,
            classeId: m.classeSourceId,
            active: true,
            deletedAt: null,
          },
        });
        for (const ins of actives) {
          await tx.inscription.upsert({
            where: { eleveId_classeId: { eleveId: ins.eleveId, classeId: m.classeCibleId } },
            create: {
              etablissementId: user.etablissementId,
              eleveId: ins.eleveId,
              classeId: m.classeCibleId,
            },
            update: { active: true, finLe: null },
          });
          reaffectes += 1;
        }
      }
      await tx.inscription.updateMany({
        where: {
          etablissementId: user.etablissementId,
          classeId: { in: [...sourceIds] },
          active: true,
        },
        data: { active: false, finLe: now },
      });
      await tx.classe.updateMany({
        where: { etablissementId: user.etablissementId, id: { in: [...sourceIds] } },
        data: { archivee: true },
      });
    });
    await this.log(user, 'YEAR_ROLLOVER', 'Classe', undefined, {
      anneeSource: dto.anneeSource,
      anneeCible: dto.anneeCible,
      classesArchivees: sources.length,
      elevesReaffectes: reaffectes,
    });
    return { classesArchivees: sources.length, elevesReaffectes: reaffectes };
  }

  private log(
    user: AuthUser,
    action: string,
    cibleType: string,
    cibleId?: string,
    details?: Prisma.InputJsonValue,
  ) {
    return this.audit.log({
      etablissementId: user.etablissementId,
      acteurId: user.id,
      action,
      cibleType,
      cibleId,
      details,
    });
  }
}
