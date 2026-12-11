import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import {
  creerCoursSchema,
  creerElementSchema,
  creerLeconSchema,
  exercicesIncrustes,
  modifierCoursSchema,
  modifierElementSchema,
  NoeudDoc,
  partagesSchema,
  publierCoursSchema,
  validerContenu,
  DOC_VIDE,
} from '@lms/shared';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import { TenantClient } from '../prisma/tenant';
import { UnitesARevoirService } from './unites-a-revoir.service';
import { ParcoursService } from '../parcours/parcours.service';
import { classesDeEleve, etapeEnCours } from './visibilite';

type In<T extends z.ZodTypeAny> = z.infer<T>;
export type Besoin = 'lire' | 'ajouter' | 'ecrire' | 'gerer';
export type Droit = 'AUTEUR' | 'EDITION' | 'AJOUT' | 'LECTURE' | 'ADMIN' | 'RESP';

const json = (v: unknown) => v as Prisma.InputJsonValue;

@Injectable()
export class CoursService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly parcours: ParcoursService,
    private readonly unites: UnitesARevoirService,
  ) {}

  db(user: AuthUser): TenantClient {
    return this.prisma.tenant(user.etablissementId);
  }

  // ---------------------------------------------------------------------------
  // Droits
  // ---------------------------------------------------------------------------

  /**
   * Charge un cours et vérifie le droit demandé. Un cours inaccessible en lecture est
   * « introuvable » (404) : on ne révèle pas son existence ; un cours lisible mais pas
   * modifiable donne 403.
   *  - gerer  : auteur ou administrateur (publier, partager, supprimer) ;
   *  - ecrire : + enseignant avec droit d'édition (structure et contenu) ;
   *  - lire   : + droit de lecture, responsable pédagogique.
   */
  async acces(user: AuthUser, coursId: string, besoin: Besoin) {
    const cours = await this.db(user).cours.findFirst({
      where: { id: coursId },
      include: { partages: { where: { enseignantId: user.id } } },
    });
    if (!cours) throw new NotFoundException('Cours introuvable');
    let droit: Droit;
    if (user.role === 'ADMINISTRATEUR') droit = 'ADMIN';
    else if (user.role === 'RESPONSABLE_PEDAGOGIQUE') droit = 'RESP';
    else if (user.role === 'ENSEIGNANT') {
      const partage = cours.partages[0];
      if (cours.auteurId === user.id) droit = 'AUTEUR';
      else if (partage) droit = partage.droit;
      else throw new NotFoundException('Cours introuvable');
    } else throw new NotFoundException('Cours introuvable');

    const peutGerer = droit === 'AUTEUR' || droit === 'ADMIN';
    const peutEcrire = peutGerer || droit === 'EDITION';
    const peutAjouter = peutEcrire || droit === 'AJOUT';
    if (
      (besoin === 'gerer' && !peutGerer) ||
      (besoin === 'ecrire' && !peutEcrire) ||
      (besoin === 'ajouter' && !peutAjouter)
    )
      throw new ForbiddenException('Droit insuffisant sur ce cours');
    return { cours, droit };
  }

  /** Un enseignant ne crée/publie que dans les matières et classes qui lui sont affectées. */
  private async verifierAffectation(
    user: AuthUser,
    matiereId: string,
    classeIds: string[] = [],
  ): Promise<void> {
    if (user.role !== 'ENSEIGNANT') return;
    const db = this.db(user);
    if (classeIds.length === 0) {
      if ((await db.affectation.count({ where: { enseignantId: user.id, matiereId } })) === 0)
        throw new ForbiddenException('Matière non affectée à cet enseignant');
      return;
    }
    const n = await db.affectation.count({
      where: { enseignantId: user.id, matiereId, classeId: { in: classeIds } },
    });
    if (n !== new Set(classeIds).size)
      throw new ForbiddenException('Classe/matière non affectée à cet enseignant');
  }

  // ---------------------------------------------------------------------------
  // Cours
  // ---------------------------------------------------------------------------

  async lister(user: AuthUser) {
    const where: Prisma.CoursWhereInput =
      user.role === 'ENSEIGNANT'
        ? { OR: [{ auteurId: user.id }, { partages: { some: { enseignantId: user.id } } }] }
        : {};
    const rows = await this.db(user).cours.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      include: {
        partages: { where: { enseignantId: user.id }, select: { droit: true } },
        matiere: { select: { nom: true, code: true } },
        niveau: { select: { nom: true } },
        lecons: {
          where: { deletedAt: null, chapitre: { deletedAt: null, module: { deletedAt: null } } },
          select: { titre: true },
        },
        _count: { select: { lecons: { where: { deletedAt: null } } } },
      },
    });
    return rows.map((c) => ({
      id: c.id,
      titre: c.titre,
      description: c.description,
      statut: c.statut,
      publieLe: c.publieLe,
      matiereId: c.matiereId,
      niveauId: c.niveauId,
      matiere: c.matiere.nom,
      matiereCode: c.matiere.code,
      niveau: c.niveau.nom,
      auteurId: c.auteurId,
      droit: c.auteurId === user.id ? 'AUTEUR' : (c.partages[0]?.droit ?? user.role),
      nbLecons: c._count.lecons,
      unites: c.lecons.map((l) => l.titre),
      updatedAt: c.updatedAt,
    }));
  }

  async creer(user: AuthUser, dto: In<typeof creerCoursSchema>) {
    const db = this.db(user);
    const [matiere, niveau] = await Promise.all([
      db.matiere.findFirst({ where: { id: dto.matiereId } }),
      db.niveau.findFirst({ where: { id: dto.niveauId } }),
    ]);
    if (!matiere) throw new BadRequestException('Matière inconnue');
    if (!niveau) throw new BadRequestException('Niveau inconnu');
    await this.verifierAffectation(user, dto.matiereId);
    const cours = await db.cours.create({
      data: {
        etablissementId: user.etablissementId,
        auteurId: user.id,
        matiereId: dto.matiereId,
        niveauId: dto.niveauId,
        titre: dto.titre,
        description: dto.description ?? null,
      },
    });
    await this.log(user, 'COURS_CREATE', cours.id);
    return this.detail(user, cours.id);
  }

  async detail(user: AuthUser, id: string) {
    const { cours, droit } = await this.acces(user, id, 'lire');
    const db = this.db(user);
    const [modules, chapitres, lecons, classes, partages] = await Promise.all([
      db.module.findMany({ where: { coursId: id }, orderBy: { ordre: 'asc' } }),
      db.chapitre.findMany({ where: { coursId: id }, orderBy: { ordre: 'asc' } }),
      db.lecon.findMany({
        where: { coursId: id },
        orderBy: { ordre: 'asc' },
        select: {
          id: true,
          chapitreId: true,
          titre: true,
          ordre: true,
          versionPublieeId: true,
          version: true,
          competences: { select: { competenceId: true } },
        },
      }),
      db.cours.findFirst({ where: { id }, select: { classes: { select: { classeId: true } } } }),
      db.cours.findFirst({
        where: { id },
        select: {
          partages: {
            select: {
              enseignantId: true,
              droit: true,
              enseignant: { select: { prenom: true, nom: true } },
            },
          },
        },
      }),
    ]);
    const peutGerer = droit === 'AUTEUR' || droit === 'ADMIN';
    return {
      id: cours.id,
      titre: cours.titre,
      description: cours.description,
      statut: cours.statut,
      publieLe: cours.publieLe,
      matiereId: cours.matiereId,
      niveauId: cours.niveauId,
      auteurId: cours.auteurId,
      droit,
      peutGerer,
      peutEcrire: peutGerer || droit === 'EDITION',
      peutAjouter: peutGerer || droit === 'EDITION' || droit === 'AJOUT',
      classeIds: classes?.classes.map((c) => c.classeId) ?? [],
      partages: peutGerer
        ? (partages?.partages ?? []).map((p) => ({
            enseignantId: p.enseignantId,
            droit: p.droit,
            nom: `${p.enseignant.prenom} ${p.enseignant.nom}`,
          }))
        : [],
      modules: modules.map((m) => ({
        id: m.id,
        titre: m.titre,
        ordre: m.ordre,
        chapitres: chapitres
          .filter((c) => c.moduleId === m.id)
          .map((c) => ({
            id: c.id,
            titre: c.titre,
            ordre: c.ordre,
            lecons: lecons
              .filter((l) => l.chapitreId === c.id)
              .map((l) => ({
                id: l.id,
                titre: l.titre,
                ordre: l.ordre,
                publiee: l.versionPublieeId !== null,
                competenceIds: l.competences.map((x) => x.competenceId),
              })),
          })),
      })),
    };
  }

  async modifier(user: AuthUser, id: string, dto: In<typeof modifierCoursSchema>) {
    const { cours } = await this.acces(user, id, 'ecrire');
    if (dto.matiereId || dto.niveauId) {
      await this.acces(user, id, 'gerer');
      const db = this.db(user);
      if (dto.matiereId && !(await db.matiere.findFirst({ where: { id: dto.matiereId } })))
        throw new BadRequestException('Matière inconnue');
      if (dto.niveauId && !(await db.niveau.findFirst({ where: { id: dto.niveauId } })))
        throw new BadRequestException('Niveau inconnu');
      await this.verifierAffectation(user, dto.matiereId ?? cours.matiereId);
    }
    await this.db(user).cours.update({
      where: { id },
      data: { ...dto, version: { increment: 1 } },
    });
    await this.log(user, 'COURS_UPDATE', id);
    return this.detail(user, id);
  }

  async supprimer(user: AuthUser, id: string) {
    await this.acces(user, id, 'gerer');
    await this.db(user).cours.update({
      where: { id },
      data: { deletedAt: new Date(), statut: 'ARCHIVE' },
    });
    await this.log(user, 'COURS_DELETE', id);
  }

  // ---------------------------------------------------------------------------
  // Structure : module > chapitre > leçon
  // ---------------------------------------------------------------------------

  private async prochainOrdre(rows: { ordre: number }[]): Promise<number> {
    return rows.reduce((m, r) => Math.max(m, r.ordre), -1) + 1;
  }

  async creerModule(user: AuthUser, coursId: string, dto: In<typeof creerElementSchema>) {
    await this.acces(user, coursId, 'ecrire');
    const db = this.db(user);
    const ordre = await this.prochainOrdre(await db.module.findMany({ where: { coursId } }));
    const m = await db.module.create({
      data: { etablissementId: user.etablissementId, coursId, titre: dto.titre, ordre },
    });
    return { id: m.id, titre: m.titre, ordre: m.ordre };
  }

  async modifierModule(user: AuthUser, id: string, dto: In<typeof modifierElementSchema>) {
    const m = await this.must(this.db(user).module.findFirst({ where: { id } }), 'Module');
    await this.acces(user, m.coursId, 'ecrire');
    await this.db(user).module.update({
      where: { id },
      data: { ...dto, version: { increment: 1 } },
    });
  }

  async supprimerModule(user: AuthUser, id: string) {
    const m = await this.must(this.db(user).module.findFirst({ where: { id } }), 'Module');
    await this.acces(user, m.coursId, 'ecrire');
    const db = this.db(user);
    const chapitres = await db.chapitre.findMany({ where: { moduleId: id }, select: { id: true } });
    const now = new Date();
    await db.$transaction([
      db.lecon.updateMany({
        where: { chapitreId: { in: chapitres.map((c) => c.id) } },
        data: { deletedAt: now },
      }),
      db.chapitre.updateMany({ where: { moduleId: id }, data: { deletedAt: now } }),
      db.module.update({ where: { id }, data: { deletedAt: now } }),
    ]);
  }

  async creerChapitre(user: AuthUser, moduleId: string, dto: In<typeof creerElementSchema>) {
    const m = await this.must(
      this.db(user).module.findFirst({ where: { id: moduleId } }),
      'Module',
    );
    await this.acces(user, m.coursId, 'ecrire');
    const db = this.db(user);
    const ordre = await this.prochainOrdre(await db.chapitre.findMany({ where: { moduleId } }));
    const c = await db.chapitre.create({
      data: {
        etablissementId: user.etablissementId,
        coursId: m.coursId,
        moduleId,
        titre: dto.titre,
        ordre,
      },
    });
    return { id: c.id, titre: c.titre, ordre: c.ordre };
  }

  async modifierChapitre(user: AuthUser, id: string, dto: In<typeof modifierElementSchema>) {
    const c = await this.must(this.db(user).chapitre.findFirst({ where: { id } }), 'Chapitre');
    await this.acces(user, c.coursId, 'ecrire');
    await this.db(user).chapitre.update({
      where: { id },
      data: { ...dto, version: { increment: 1 } },
    });
  }

  async supprimerChapitre(user: AuthUser, id: string) {
    const c = await this.must(this.db(user).chapitre.findFirst({ where: { id } }), 'Chapitre');
    await this.acces(user, c.coursId, 'ecrire');
    const db = this.db(user);
    const now = new Date();
    await db.$transaction([
      db.lecon.updateMany({ where: { chapitreId: id }, data: { deletedAt: now } }),
      db.chapitre.update({ where: { id }, data: { deletedAt: now } }),
    ]);
  }

  async creerLecon(user: AuthUser, chapitreId: string, dto: In<typeof creerLeconSchema>) {
    const c = await this.must(
      this.db(user).chapitre.findFirst({ where: { id: chapitreId } }),
      'Chapitre',
    );
    const { cours } = await this.acces(user, c.coursId, 'ecrire');
    const db = this.db(user);
    await this.verifierCompetences(user, dto.competenceIds, cours.matiereId, cours.niveauId);
    const ordre = await this.prochainOrdre(await db.lecon.findMany({ where: { chapitreId } }));
    const id = await db.$transaction(async (tx) => {
      const l = await tx.lecon.create({
        data: {
          etablissementId: user.etablissementId,
          coursId: c.coursId,
          chapitreId,
          titre: dto.titre,
          ordre,
          brouillon: json(DOC_VIDE),
        },
      });
      await tx.leconCompetence.createMany({
        data: [...new Set(dto.competenceIds)].map((competenceId) => ({
          leconId: l.id,
          competenceId,
        })),
      });
      return l.id;
    });
    return { id, titre: dto.titre, ordre };
  }

  async verifierCompetences(
    user: AuthUser,
    ids: string[],
    matiereId: string,
    niveauId: string,
  ): Promise<void> {
    const uniques = [...new Set(ids)];
    if (uniques.length === 0) return;
    const n = await this.db(user).competence.count({
      where: { id: { in: uniques }, matiereId, niveauId },
    });
    if (n !== uniques.length)
      throw new BadRequestException('Compétence inconnue ou hors matière/niveau du cours');
  }

  // ---------------------------------------------------------------------------
  // Publication, partage, duplication
  // ---------------------------------------------------------------------------

  async publier(user: AuthUser, id: string, dto: In<typeof publierCoursSchema>) {
    const { cours } = await this.acces(user, id, 'gerer');
    const db = this.db(user);
    const classeIds = [...new Set(dto.classeIds)];
    const nbClasses = await db.classe.count({ where: { id: { in: classeIds } } });
    if (nbClasses !== classeIds.length) throw new BadRequestException('Classe inconnue');
    await this.verifierAffectation(user, cours.matiereId, classeIds);

    const lecons = await db.lecon.findMany({ where: { coursId: id }, orderBy: { ordre: 'asc' } });
    if (lecons.length === 0) throw new BadRequestException('Le cours ne contient aucune leçon');

    // Contenu valide et exercices incrustés publiés : on refuse plutôt que de publier un cours cassé.
    const incrustes = new Map<string, string[]>();
    for (const l of lecons) {
      const problemes = validerContenu(l.brouillon);
      if (problemes.length)
        throw new BadRequestException(`Leçon « ${l.titre} » invalide : ${problemes.join(' ; ')}`);
      incrustes.set(l.id, exercicesIncrustes(l.brouillon as unknown as NoeudDoc));
    }
    const tousIds = [...new Set([...incrustes.values()].flat())];
    if (tousIds.length) {
      const ok = await db.exercice.count({ where: { id: { in: tousIds }, statut: 'PUBLIE' } });
      if (ok !== tousIds.length)
        throw new BadRequestException('Un exercice incrusté est introuvable ou non publié');
    }

    const publieLe = dto.publieLe ? new Date(dto.publieLe) : new Date();
    await db.$transaction(async (tx) => {
      for (const l of lecons) {
        const derniere = await tx.leconVersion.findFirst({
          where: { leconId: l.id },
          orderBy: { numero: 'desc' },
        });
        // Réutilise le dernier instantané s'il est identique au brouillon.
        let versionId = derniere?.id;
        if (!derniere || JSON.stringify(derniere.contenu) !== JSON.stringify(l.brouillon)) {
          const v = await tx.leconVersion.create({
            data: {
              etablissementId: user.etablissementId,
              leconId: l.id,
              numero: (derniere?.numero ?? 0) + 1,
              contenu: json(l.brouillon),
              libelle: 'Publication',
              auteurId: user.id,
            },
          });
          versionId = v.id;
        }
        await tx.lecon.update({
          where: { id: l.id },
          data: { versionPublieeId: versionId, dernierSnapshotLe: new Date() },
        });
        await tx.leconExercice.deleteMany({ where: { leconId: l.id } });
        await tx.leconExercice.createMany({
          data: (incrustes.get(l.id) ?? []).map((exerciceId) => ({ leconId: l.id, exerciceId })),
        });
      }
      await tx.coursClasse.deleteMany({ where: { coursId: id } });
      await tx.coursClasse.createMany({
        data: classeIds.map((classeId) => ({ coursId: id, classeId })),
      });
      await tx.cours.update({
        where: { id },
        data: { statut: 'PUBLIE', publieLe, version: { increment: 1 } },
      });
    });
    await this.log(user, 'COURS_PUBLISH', id, {
      classes: classeIds.length,
      planifie: publieLe > new Date(),
    });
    return this.detail(user, id);
  }

  async depublier(user: AuthUser, id: string) {
    await this.acces(user, id, 'gerer');
    await this.db(user).cours.update({
      where: { id },
      data: { statut: 'BROUILLON', version: { increment: 1 } },
    });
    await this.log(user, 'COURS_UNPUBLISH', id);
  }

  async enseignants(user: AuthUser) {
    const rows = await this.db(user).utilisateur.findMany({
      where: { role: 'ENSEIGNANT', actif: true, id: { not: user.id } },
      select: { id: true, prenom: true, nom: true },
      orderBy: { nom: 'asc' },
    });
    return rows;
  }

  /** Seul l'administrateur de l'école donne ou retire des accès à un cours. */
  async partager(user: AuthUser, id: string, dto: In<typeof partagesSchema>) {
    if (user.role !== 'ADMINISTRATEUR')
      throw new ForbiddenException('Seul l’administrateur gère les accès aux cours');
    const { cours } = await this.acces(user, id, 'gerer');
    const ids = dto.partages.map((p) => p.enseignantId);
    if (ids.includes(cours.auteurId))
      throw new BadRequestException('L’auteur a déjà tous les droits');
    const n = await this.db(user).utilisateur.count({
      where: { id: { in: ids }, role: 'ENSEIGNANT', actif: true },
    });
    if (n !== ids.length) throw new BadRequestException('Enseignant inconnu');
    await this.db(user).$transaction([
      this.db(user).coursPartage.deleteMany({ where: { coursId: id } }),
      this.db(user).coursPartage.createMany({
        data: dto.partages.map((p) => ({ coursId: id, ...p })),
      }),
    ]);
    await this.log(user, 'COURS_SHARE', id, { nb: ids.length });
    return this.detail(user, id);
  }

  /** Copie complète (structure, brouillons, compétences) en brouillon, au nom de l'utilisateur. */
  async dupliquer(user: AuthUser, id: string) {
    const { cours } = await this.acces(user, id, 'lire');
    if (user.role === 'RESPONSABLE_PEDAGOGIQUE') throw new ForbiddenException('Droit insuffisant');
    await this.verifierAffectation(user, cours.matiereId);
    const db = this.db(user);
    const [modules, chapitres, lecons] = await Promise.all([
      db.module.findMany({ where: { coursId: id }, orderBy: { ordre: 'asc' } }),
      db.chapitre.findMany({ where: { coursId: id }, orderBy: { ordre: 'asc' } }),
      db.lecon.findMany({
        where: { coursId: id },
        orderBy: { ordre: 'asc' },
        include: { competences: true },
      }),
    ]);
    const nouveau = await db.$transaction(async (tx) => {
      const c = await tx.cours.create({
        data: {
          etablissementId: user.etablissementId,
          auteurId: user.id,
          matiereId: cours.matiereId,
          niveauId: cours.niveauId,
          titre: `${cours.titre} (copie)`.slice(0, 200),
          description: cours.description,
        },
      });
      const mapModule = new Map<string, string>();
      for (const m of modules) {
        const n = await tx.module.create({
          data: {
            etablissementId: user.etablissementId,
            coursId: c.id,
            titre: m.titre,
            ordre: m.ordre,
          },
        });
        mapModule.set(m.id, n.id);
      }
      const mapChapitre = new Map<string, string>();
      for (const ch of chapitres) {
        const parent = mapModule.get(ch.moduleId);
        if (!parent) continue;
        const n = await tx.chapitre.create({
          data: {
            etablissementId: user.etablissementId,
            coursId: c.id,
            moduleId: parent,
            titre: ch.titre,
            ordre: ch.ordre,
          },
        });
        mapChapitre.set(ch.id, n.id);
      }
      for (const l of lecons) {
        const parent = mapChapitre.get(l.chapitreId);
        if (!parent) continue;
        const n = await tx.lecon.create({
          data: {
            etablissementId: user.etablissementId,
            coursId: c.id,
            chapitreId: parent,
            titre: l.titre,
            ordre: l.ordre,
            brouillon: json(l.brouillon),
            dernierSnapshotLe: new Date(),
          },
        });
        await tx.leconVersion.create({
          data: {
            etablissementId: user.etablissementId,
            leconId: n.id,
            numero: 1,
            contenu: json(l.brouillon),
            libelle: 'Copie',
            auteurId: user.id,
          },
        });
        await tx.leconCompetence.createMany({
          data: l.competences.map((x) => ({ leconId: n.id, competenceId: x.competenceId })),
        });
      }
      return c;
    });
    await this.log(user, 'COURS_DUPLICATE', nouveau.id, { source: id });
    return this.detail(user, nouveau.id);
  }

  // ---------------------------------------------------------------------------
  // Élève : cours visibles et arbre de lecture
  // ---------------------------------------------------------------------------

  async listerEleve(user: AuthUser, programme = false) {
    const db = this.db(user);
    const cours = await db.cours.findMany({
      where: { statut: 'PUBLIE', publieLe: { lte: new Date() }, classes: classesDeEleve(user.id) },
      orderBy: { titre: 'asc' },
      include: {
        matiere: { select: { nom: true, code: true } },
        niveau: { select: { nom: true } },
      },
    });
    const ids = cours.map((c) => c.id);
    const [lecons, progs] = await Promise.all([
      db.lecon.findMany({
        where: { coursId: { in: ids }, versionPublieeId: { not: null } },
        select: { id: true, coursId: true },
      }),
      db.progressionLecture.findMany({
        where: { eleveId: user.id, coursId: { in: ids }, termine: true },
        select: { leconId: true },
      }),
    ]);
    const finies = new Set(progs.map((p) => p.leconId));
    const programmeParCours = new Map<
      string,
      {
        id: string;
        titre: string;
        description: string | null;
        section: string;
        chapitre: string;
        chapitreId: string;
        termine: boolean;
      }[]
    >();
    if (programme) {
      const contenus = await db.lecon.findMany({
        where: {
          coursId: { in: ids },
          versionPublieeId: { not: null },
          chapitre: { deletedAt: null, module: { deletedAt: null } },
        },
        orderBy: [
          { chapitre: { module: { ordre: 'asc' } } },
          { chapitre: { ordre: 'asc' } },
          { ordre: 'asc' },
          { id: 'asc' },
        ],
        select: {
          id: true,
          coursId: true,
          titre: true,
          chapitre: { select: { id: true, titre: true, module: { select: { titre: true } } } },
          versionPubliee: { select: { contenu: true } },
        },
      });
      for (const l of contenus) {
        const noeuds = (l.versionPubliee?.contenu as unknown as NoeudDoc | null)?.content ?? [];
        const description = noeuds
          .find((noeud) => noeud.type === 'paragraph')
          ?.content?.map((noeud) => noeud.text ?? '')
          .join('')
          .trim();
        const groupe = programmeParCours.get(l.coursId) ?? [];
        groupe.push({
          id: l.id,
          titre: l.titre,
          description: description
            ? description.length > 180
              ? `${description.slice(0, 177).trimEnd()}…`
              : description
            : null,
          section: l.chapitre.module.titre,
          chapitre: l.chapitre.titre,
          chapitreId: l.chapitre.id,
          termine: finies.has(l.id),
        });
        programmeParCours.set(l.coursId, groupe);
      }
    }
    return cours.map((c) => {
      const siennes = lecons.filter((l) => l.coursId === c.id);
      return {
        id: c.id,
        titre: c.titre,
        description: c.description,
        matiere: c.matiere.nom,
        matiereCode: c.matiere.code,
        niveau: c.niveau.nom,
        nbLecons: siennes.length,
        nbLeconsTerminees: siennes.filter((l) => finies.has(l.id)).length,
        ...(programme && { leconsProgramme: programmeParCours.get(c.id) ?? [] }),
      };
    });
  }

  /** Arbre publié (leçons ayant une version publiée) avec la progression de l'élève. */
  async arbreEleve(user: AuthUser, coursId: string) {
    return this.arbreLecture(user, coursId, false);
  }

  async arbreStudio(user: AuthUser, coursId: string) {
    await this.acces(user, coursId, 'lire');
    return this.arbreLecture(user, coursId, true);
  }

  private async arbreLecture(user: AuthUser, coursId: string, studio: boolean) {
    const db = this.db(user);
    const cours = await db.cours.findFirst({
      where: {
        id: coursId,
        ...(studio
          ? {}
          : {
              statut: 'PUBLIE',
              publieLe: { lte: new Date() },
              OR: [
                { classes: classesDeEleve(user.id) },
                { lecons: { some: { etapesRemediation: etapeEnCours(user.id) } } },
              ],
            }),
      },
      include: {
        matiere: { select: { nom: true, code: true } },
        niveau: { select: { nom: true } },
      },
    });
    if (!cours) throw new NotFoundException('Cours introuvable');
    // Cours verrouillé : refusé côté serveur (403 + raisons), même avec l'adresse directe.
    if (!studio) await this.parcours.verifierAcces(user, coursId);
    // Hors de ses classes (ancien cours proposé en remédiation), seules les leçons recommandées s'ouvrent.
    const enClasse = studio
      ? true
      : (await db.cours.count({ where: { id: coursId, classes: classesDeEleve(user.id) } })) > 0;
    const [modules, chapitres, lecons, progs] = await Promise.all([
      db.module.findMany({ where: { coursId }, orderBy: { ordre: 'asc' } }),
      db.chapitre.findMany({ where: { coursId }, orderBy: { ordre: 'asc' } }),
      db.lecon.findMany({
        where: studio
          ? { coursId }
          : {
              coursId,
              versionPublieeId: { not: null },
              ...(enClasse ? {} : { etapesRemediation: etapeEnCours(user.id) }),
            },
        orderBy: { ordre: 'asc' },
        select: {
          id: true,
          chapitreId: true,
          titre: true,
          brouillon: studio,
          versionPubliee: studio ? false : { select: { contenu: true } },
        },
      }),
      studio ? [] : db.progressionLecture.findMany({ where: { eleveId: user.id, coursId } }),
    ]);
    const prog = new Map(progs.map((p) => [p.leconId, p]));
    // Type d'unité (icône de la navigation) : vidéo, jeu, activité, exercice ou texte.
    const blocs = new Map(
      lecons.map((l) => {
        const types: string[] = [];
        const jeux: string[] = [];
        const rec = (n: NoeudDoc) => {
          types.push(n.type);
          if (n.type === 'activite' && typeof n.attrs?.['jeuId'] === 'string')
            jeux.push(n.attrs['jeuId']);
          n.content?.forEach(rec);
        };
        rec(
          ((studio ? l.brouillon : l.versionPubliee?.contenu) ?? DOC_VIDE) as unknown as NoeudDoc,
        );
        return [l.id, { types, jeux }] as const;
      }),
    );
    const jeuxLibres = new Set(
      (
        await db.jeu.findMany({
          where: {
            coursId,
            integre: false,
            id: { in: [...blocs.values()].flatMap((b) => b.jeux) },
          },
          select: { id: true },
        })
      ).map((j) => j.id),
    );
    const typeUnite = (id: string): 'video' | 'jeu' | 'activite' | 'exercice' | 'texte' => {
      const b = blocs.get(id);
      if (!b) return 'texte';
      if (b.jeux.some((j) => jeuxLibres.has(j))) return 'jeu';
      if (b.types.includes('video')) return 'video';
      if (b.jeux.length) return 'activite';
      if (b.types.includes('exercice')) return 'exercice';
      return 'texte';
    };
    const arbre = modules
      .map((m) => ({
        id: m.id,
        titre: m.titre,
        chapitres: chapitres
          .filter((c) => c.moduleId === m.id)
          .map((c) => ({
            id: c.id,
            titre: c.titre,
            lecons: lecons
              .filter((l) => l.chapitreId === c.id)
              .map((l) => ({
                id: l.id,
                titre: l.titre,
                type: typeUnite(l.id),
                termine: prog.get(l.id)?.termine ?? false,
                position: prog.get(l.id)?.position ?? 0,
                verrouillee: false,
              })),
          }))
          .filter((c) => c.lecons.length > 0),
      }))
      .filter((m) => m.chapitres.length > 0);

    // Reprise : dernière leçon commencée et non terminée, sinon première non terminée.
    const ordreLecons = arbre.flatMap((m) => m.chapitres.flatMap((c) => c.lecons));
    const enCours = progs
      .filter((p) => !p.termine && ordreLecons.some((l) => l.id === p.leconId))
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())[0];
    const reprise =
      enCours?.leconId ?? ordreLecons.find((l) => !l.termine)?.id ?? ordreLecons[0]?.id ?? null;
    // Unité à revoir : toutes les unités qui la suivent sont fermées (le serveur refuse aussi l'accès).
    const bloquante = studio
      ? undefined
      : (
          await this.unites.bloquantes(
            user,
            coursId,
            ordreLecons.map((l) => l.id),
          )
        )[0];
    if (bloquante)
      ordreLecons.forEach((l, i) => {
        if (i > bloquante.rang) l.verrouillee = true;
      });
    return {
      id: cours.id,
      titre: cours.titre,
      description: cours.description,
      matiere: cours.matiere.nom,
      matiereCode: cours.matiere.code,
      niveau: cours.niveau.nom,
      modules: arbre,
      reprise:
        reprise && ordreLecons.find((l) => l.id === reprise)?.verrouillee
          ? (bloquante?.leconId ?? reprise)
          : reprise,
      uniteARevoir: bloquante ? { leconId: bloquante.leconId, titre: bloquante.titre } : null,
    };
  }

  // ---------------------------------------------------------------------------

  private async must<T>(p: Promise<T | null>, label: string): Promise<T> {
    const row = await p;
    if (!row) throw new NotFoundException(`${label} introuvable`);
    return row;
  }

  private log(user: AuthUser, action: string, id: string, details?: Prisma.InputJsonValue) {
    return this.audit.log({
      etablissementId: user.etablissementId,
      acteurId: user.id,
      action,
      cibleType: 'Cours',
      cibleId: id,
      details,
    });
  }
}
