import { randomBytes } from 'node:crypto';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { AuthUser } from '../common/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import { TenantClient } from '../prisma/tenant';

/**
 * Gestion d'un établissement par son administrateur : création de comptes élèves et enseignants,
 * composition des classes (élèves, enseignants par matière) et cours donnés à chaque classe.
 * Toute lecture/écriture passe par le client cloisonné : un admin ne voit que son établissement.
 */
@Injectable()
export class EcoleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly audit: AuditService,
  ) {}

  private db(u: AuthUser): TenantClient {
    return this.prisma.tenant(u.etablissementId);
  }

  private async log(
    u: AuthUser,
    action: string,
    cibleType: string,
    cibleId: string,
    ip: string | null,
  ) {
    await this.audit.log({
      etablissementId: u.etablissementId,
      acteurId: u.id,
      action,
      cibleType,
      cibleId,
      ip,
    });
  }

  async creerUtilisateur(
    u: AuthUser,
    dto: {
      role: 'ELEVE' | 'ENSEIGNANT';
      prenom: string;
      nom: string;
      email: string;
      classeId?: string;
      mineur?: boolean;
      genre?: 'F' | 'M';
    },
    ip: string | null,
  ) {
    const db = this.db(u);
    const email = dto.email.toLowerCase();
    if (await this.prisma.utilisateur.findUnique({ where: { email }, select: { id: true } })) {
      throw new ConflictException('Cet e-mail est déjà utilisé');
    }
    if (dto.classeId) {
      if (!(await db.classe.findFirst({ where: { id: dto.classeId } }))) {
        throw new NotFoundException('Classe introuvable');
      }
    }
    // Mot de passe aléatoire inutilisable : la personne choisit le sien via le lien reçu par e-mail.
    const passwordHash = await this.auth.hashPassword(randomBytes(32).toString('base64url'));
    const created = await db.utilisateur.create({
      data: {
        etablissementId: u.etablissementId,
        email,
        prenom: dto.prenom,
        nom: dto.nom,
        role: dto.role,
        passwordHash,
        mineur: dto.role === 'ELEVE' ? (dto.mineur ?? true) : false,
        genre: dto.genre ?? null,
      },
    });
    if (dto.classeId && dto.role === 'ELEVE') {
      await db.inscription.create({
        data: { etablissementId: u.etablissementId, eleveId: created.id, classeId: dto.classeId },
      });
    }
    await this.auth.forgotPassword(email);
    await this.log(u, 'USER_CREATE', 'Utilisateur', created.id, ip);
    return { id: created.id };
  }

  /** Genre (personnage de l'avatar) d'un élève ou d'un enseignant de l'établissement. */
  async definirGenre(u: AuthUser, userId: string, genre: 'F' | 'M' | null, ip: string | null) {
    const db = this.db(u);
    const cible = await db.utilisateur.findFirst({
      where: { id: userId, role: { in: ['ELEVE', 'ENSEIGNANT'] } },
      select: { id: true },
    });
    if (!cible) throw new NotFoundException('Utilisateur introuvable');
    await db.utilisateur.update({ where: { id: userId }, data: { genre } });
    await this.log(u, 'USER_UPDATE', 'Utilisateur', userId, ip);
  }

  /** Vue complète d'une classe : élèves, enseignants par matière, cours donnés et cours disponibles. */
  async detailClasse(u: AuthUser, classeId: string) {
    const db = this.db(u);
    const classe = await db.classe.findFirst({
      where: { id: classeId },
      include: { niveau: true },
    });
    if (!classe) throw new NotFoundException('Classe introuvable');

    const [inscriptions, affectations, liens, publies] = await Promise.all([
      db.inscription.findMany({
        where: { classeId, active: true },
        include: {
          eleve: {
            select: { id: true, prenom: true, nom: true, email: true, actif: true, genre: true },
          },
        },
        orderBy: { eleve: { nom: 'asc' } },
      }),
      db.affectation.findMany({
        where: { classeId },
        include: {
          enseignant: { select: { id: true, prenom: true, nom: true, email: true } },
          matiere: { select: { id: true, nom: true } },
        },
      }),
      this.prisma.coursClasse.findMany({ where: { classeId }, select: { coursId: true } }),
      db.cours.findMany({
        where: { statut: 'PUBLIE' },
        select: {
          id: true,
          titre: true,
          matiere: { select: { nom: true } },
          niveau: { select: { nom: true } },
        },
        orderBy: { titre: 'asc' },
      }),
    ]);
    const donnes = new Set(liens.map((l) => l.coursId));
    return {
      classe: {
        id: classe.id,
        nom: classe.nom,
        anneeScolaire: classe.anneeScolaire,
        archivee: classe.archivee,
        niveau: classe.niveau.nom,
      },
      eleves: inscriptions.map((i) => i.eleve),
      affectations: affectations.map((a) => ({
        id: a.id,
        enseignant: a.enseignant,
        matiere: a.matiere,
      })),
      cours: publies.map((c) => ({ ...c, donne: donnes.has(c.id) })),
    };
  }

  async retirerEleve(u: AuthUser, classeId: string, eleveId: string, ip: string | null) {
    const ins = await this.db(u).inscription.findFirst({
      where: { classeId, eleveId, active: true },
    });
    if (!ins) throw new NotFoundException('Inscription introuvable');
    await this.db(u).inscription.update({
      where: { id: ins.id },
      data: { active: false, finLe: new Date() },
    });
    await this.log(u, 'INSCRIPTION_END', 'Inscription', ins.id, ip);
  }

  async retirerAffectation(u: AuthUser, id: string, ip: string | null) {
    const aff = await this.db(u).affectation.findFirst({ where: { id } });
    if (!aff) throw new NotFoundException('Affectation introuvable');
    await this.db(u).affectation.update({ where: { id }, data: { deletedAt: new Date() } });
    await this.log(u, 'AFFECTATION_DELETE', 'Affectation', id, ip);
  }

  /** Fixe exactement la liste des cours publiés donnés à la classe. */
  async definirCoursClasse(u: AuthUser, classeId: string, coursIds: string[], ip: string | null) {
    const db = this.db(u);
    if (!(await db.classe.findFirst({ where: { id: classeId } }))) {
      throw new NotFoundException('Classe introuvable');
    }
    const ids = [...new Set(coursIds)];
    const ok = await db.cours.count({ where: { id: { in: ids }, statut: 'PUBLIE' } });
    if (ok !== ids.length) throw new NotFoundException('Cours introuvable ou non publié');
    await this.prisma.$transaction([
      this.prisma.coursClasse.deleteMany({
        where: { classeId, ...(ids.length ? { coursId: { notIn: ids } } : {}) },
      }),
      this.prisma.coursClasse.createMany({
        data: ids.map((coursId) => ({ coursId, classeId })),
        skipDuplicates: true,
      }),
    ]);
    await this.log(u, 'CLASSE_COURS_SET', 'Classe', classeId, ip);
  }

  /** Chiffres clés de l'école pour le tableau de bord de l'administrateur. */
  async stats(u: AuthUser) {
    const db = this.db(u);
    const [eleves, enseignants, coursParStatut, parClasse, liens] = await Promise.all([
      db.utilisateur.count({ where: { role: 'ELEVE' } }),
      db.utilisateur.count({ where: { role: 'ENSEIGNANT' } }),
      db.cours.groupBy({ by: ['statut'], _count: { _all: true } }),
      db.classe.findMany({
        where: { archivee: false },
        orderBy: { nom: 'asc' },
        select: {
          id: true,
          nom: true,
          anneeScolaire: true,
          niveau: { select: { nom: true } },
          _count: { select: { inscriptions: { where: { active: true, deletedAt: null } } } },
        },
      }),
      this.prisma.coursClasse.groupBy({
        by: ['classeId'],
        where: {
          classe: { etablissementId: u.etablissementId, archivee: false, deletedAt: null },
          cours: { etablissementId: u.etablissementId, statut: 'PUBLIE', deletedAt: null },
        },
        _count: { _all: true },
      }),
    ]);
    const nbCours = new Map(liens.map((l) => [l.classeId, l._count._all]));
    const parStatut = new Map(coursParStatut.map((ligne) => [ligne.statut, ligne._count._all]));
    return {
      eleves,
      enseignants,
      classes: parClasse.length,
      coursPublies: parStatut.get('PUBLIE') ?? 0,
      coursBrouillons: parStatut.get('BROUILLON') ?? 0,
      coursArchives: parStatut.get('ARCHIVE') ?? 0,
      parClasse: parClasse.map((c) => ({
        id: c.id,
        nom: c.nom,
        anneeScolaire: c.anneeScolaire,
        niveau: c.niveau.nom,
        eleves: c._count.inscriptions,
        cours: nbCours.get(c.id) ?? 0,
      })),
    };
  }

  /** Tous les élèves de l'école avec leurs classes actives. */
  async listEleves(u: AuthUser) {
    const rows = await this.db(u).utilisateur.findMany({
      where: { role: 'ELEVE' },
      orderBy: [{ nom: 'asc' }, { prenom: 'asc' }],
      select: {
        id: true,
        prenom: true,
        nom: true,
        email: true,
        actif: true,
        genre: true,
        inscriptions: {
          where: { active: true, deletedAt: null },
          select: { classe: { select: { id: true, nom: true } } },
        },
      },
    });
    return rows.map((r) => ({
      id: r.id,
      prenom: r.prenom,
      nom: r.nom,
      email: r.email,
      actif: r.actif,
      genre: r.genre,
      classes: r.inscriptions.map((i) => i.classe),
    }));
  }

  async detailEleve(u: AuthUser, eleveId: string) {
    const scope = { etablissementId: u.etablissementId, deletedAt: null };
    const parentScope = { ...scope, role: 'PARENT' as const };
    const parentFields = { id: true, prenom: true, nom: true, email: true } as const;
    const eleve = await this.db(u).utilisateur.findFirst({
      where: { id: eleveId, role: 'ELEVE' },
      select: {
        id: true,
        prenom: true,
        nom: true,
        email: true,
        actif: true,
        archive: true,
        genre: true,
        mineur: true,
        createdAt: true,
        updatedAt: true,
        inscriptions: {
          where: { ...scope, classe: scope },
          orderBy: [{ active: 'desc' }, { debutLe: 'desc' }],
          select: {
            id: true,
            active: true,
            debutLe: true,
            finLe: true,
            classe: {
              select: {
                id: true,
                nom: true,
                anneeScolaire: true,
                archivee: true,
                niveau: { select: { nom: true } },
              },
            },
          },
        },
        groupes: {
          where: { groupe: { ...scope, classe: scope } },
          orderBy: { groupe: { nom: 'asc' } },
          select: { groupe: { select: { id: true, nom: true, classeId: true } } },
        },
        parents: {
          where: { parent: parentScope },
          orderBy: [{ parent: { nom: 'asc' } }, { parent: { prenom: 'asc' } }],
          select: { parent: { select: parentFields } },
        },
        consentementsRecus: {
          where: scope,
          orderBy: { accordeLe: 'desc' },
          select: {
            id: true,
            parentId: true,
            finalite: true,
            accorde: true,
            accordeLe: true,
            revoqueLe: true,
          },
        },
      },
    });
    if (!eleve) throw new NotFoundException('Élève introuvable');

    const { parents, groupes, consentementsRecus, ...profil } = eleve;
    return {
      ...profil,
      parents: parents.map(({ parent }) => parent),
      groupes: groupes.map(({ groupe }) => groupe),
      consentements: consentementsRecus,
    };
  }

  /** Tous les cours de l'école avec leur statut et les classes qui les reçoivent. */
  async listCours(u: AuthUser) {
    const rows = await this.db(u).cours.findMany({
      orderBy: { titre: 'asc' },
      select: {
        id: true,
        titre: true,
        statut: true,
        matiere: { select: { nom: true } },
        niveau: { select: { nom: true } },
        auteur: { select: { prenom: true, nom: true } },
        classes: { select: { classe: { select: { id: true, nom: true } } } },
      },
    });
    return rows.map((r) => ({
      id: r.id,
      titre: r.titre,
      statut: r.statut,
      matiere: r.matiere.nom,
      niveau: r.niveau.nom,
      auteur: `${r.auteur.prenom} ${r.auteur.nom}`,
      classes: r.classes.map((c) => c.classe),
    }));
  }

  /** Fixe exactement les classes qui reçoivent un cours publié. */
  async definirClassesCours(u: AuthUser, coursId: string, classeIds: string[], ip: string | null) {
    const db = this.db(u);
    if (!(await db.cours.findFirst({ where: { id: coursId, statut: 'PUBLIE' } }))) {
      throw new NotFoundException('Cours introuvable ou non publié');
    }
    const ids = [...new Set(classeIds)];
    if ((await db.classe.count({ where: { id: { in: ids } } })) !== ids.length) {
      throw new NotFoundException('Classe introuvable');
    }
    await this.prisma.$transaction([
      this.prisma.coursClasse.deleteMany({ where: { coursId } }),
      this.prisma.coursClasse.createMany({
        data: ids.map((classeId) => ({ coursId, classeId })),
        skipDuplicates: true,
      }),
    ]);
    await this.log(u, 'COURS_CLASSES_SET', 'Cours', coursId, ip);
  }
}
