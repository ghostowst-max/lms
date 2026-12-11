import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import {
  creerVersionSchema,
  enregistrerContenuSchema,
  exercicesIncrustes,
  modifierLeconSchema,
  NoeudDoc,
  progressionSchema,
  videosDuContenu,
  visionnageSchema,
  voilerVideos,
} from '@lms/shared';
import { randomUUID } from 'node:crypto';
import { AuthUser } from '../common/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import { TenantClient } from '../prisma/tenant';
import { CoursService } from './cours.service';
import { ParcoursService } from '../parcours/parcours.service';
import { UnitesARevoirService } from './unites-a-revoir.service';
import { leconPublieePourEleve } from './visibilite';

type In<T extends z.ZodTypeAny> = z.infer<T>;
const json = (v: unknown) => v as Prisma.InputJsonValue;

/** Un instantané automatique est pris au plus toutes les 10 minutes d'édition. */
const INTERVALLE_SNAPSHOT_MS = 10 * 60_000;

@Injectable()
export class LeconsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cours: CoursService,
    private readonly parcours: ParcoursService,
    private readonly unites: UnitesARevoirService,
  ) {}

  private db(user: AuthUser): TenantClient {
    return this.prisma.tenant(user.etablissementId);
  }

  private async charger(user: AuthUser, id: string) {
    const lecon = await this.db(user).lecon.findFirst({
      where: { id },
      include: { competences: { select: { competenceId: true } } },
    });
    if (!lecon) throw new NotFoundException('Leçon introuvable');
    return lecon;
  }

  // ---------------------------------------------------------------------------
  // Édition (enseignants)
  // ---------------------------------------------------------------------------

  async lire(user: AuthUser, id: string) {
    const l = await this.charger(user, id);
    const { droit } = await this.cours.acces(user, l.coursId, 'lire');
    return {
      id: l.id,
      coursId: l.coursId,
      titre: l.titre,
      contenu: l.brouillon,
      revision: l.version,
      competenceIds: l.competences.map((c) => c.competenceId),
      publiee: l.versionPublieeId !== null,
      peutEcrire: droit === 'AUTEUR' || droit === 'ADMIN' || droit === 'EDITION',
    };
  }

  async brouillonStudio(user: AuthUser, coursId: string, id: string) {
    await this.cours.acces(user, coursId, 'lire');
    const lecon = await this.db(user).lecon.findFirst({
      where: { id, coursId },
      select: { id: true, coursId: true, titre: true, brouillon: true },
    });
    if (!lecon) throw new NotFoundException('Leçon introuvable');
    return {
      id: lecon.id,
      coursId,
      titre: lecon.titre,
      contenu: lecon.brouillon as unknown as NoeudDoc,
    };
  }

  async lireStudio(user: AuthUser, coursId: string, id: string) {
    const lecon = await this.brouillonStudio(user, coursId, id);
    const ids = exercicesIncrustes(lecon.contenu);
    const exercices = ids.length
      ? await this.db(user).exercice.findMany({
          where: {
            id: { in: ids },
            OR: [
              { statut: 'PUBLIE' },
              { statut: 'BROUILLON', ...(user.role === 'ENSEIGNANT' ? { auteurId: user.id } : {}) },
            ],
          },
          select: { id: true, titre: true, type: true },
        })
      : [];
    return { ...lecon, exercices, progression: { position: 0, termine: false } };
  }

  async modifier(user: AuthUser, id: string, dto: In<typeof modifierLeconSchema>) {
    const l = await this.charger(user, id);
    const { cours } = await this.cours.acces(user, l.coursId, 'ecrire');
    if (dto.competenceIds)
      await this.cours.verifierCompetences(
        user,
        dto.competenceIds,
        cours.matiereId,
        cours.niveauId,
      );
    const db = this.db(user);
    await db.$transaction(async (tx) => {
      await tx.lecon.update({
        where: { id },
        data: { titre: dto.titre, ordre: dto.ordre },
      });
      if (dto.competenceIds) {
        await tx.leconCompetence.deleteMany({ where: { leconId: id } });
        await tx.leconCompetence.createMany({
          data: [...new Set(dto.competenceIds)].map((competenceId) => ({
            leconId: id,
            competenceId,
          })),
        });
      }
    });
  }

  async supprimer(user: AuthUser, id: string) {
    const l = await this.charger(user, id);
    await this.cours.acces(user, l.coursId, 'ecrire');
    await this.db(user).lecon.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  /**
   * Enregistrement automatique du brouillon. `revision` est la révision que l'éditeur a
   * chargée : si une autre session (ou un co-éditeur) a écrit entre-temps, on refuse (409)
   * plutôt que d'écraser en silence. Un instantané est pris au plus toutes les 10 minutes.
   */
  async enregistrerContenu(user: AuthUser, id: string, dto: In<typeof enregistrerContenuSchema>) {
    const l = await this.charger(user, id);
    await this.cours.acces(user, l.coursId, 'ecrire');
    const db = this.db(user);
    const res = await db.$transaction(async (tx) => {
      const maj = await tx.lecon.updateMany({
        where: { id, version: dto.revision },
        data: { brouillon: json(dto.contenu), version: { increment: 1 } },
      });
      if (maj.count === 0) return null;
      const now = new Date();
      if (
        !l.dernierSnapshotLe ||
        now.getTime() - l.dernierSnapshotLe.getTime() > INTERVALLE_SNAPSHOT_MS
      ) {
        await this.snapshot(tx, user, id, dto.contenu, 'Enregistrement automatique');
        await tx.lecon.update({ where: { id }, data: { dernierSnapshotLe: now } });
      }
      return dto.revision + 1;
    });
    if (res === null) {
      const courante = await db.lecon.findFirst({ where: { id }, select: { version: true } });
      throw new ConflictException({
        message: 'Le contenu a été modifié depuis votre dernier chargement',
        revision: courante?.version ?? null,
      });
    }
    return { revision: res };
  }

  private async snapshot(
    tx: Pick<TenantClient, 'leconVersion'>,
    user: AuthUser,
    leconId: string,
    contenu: unknown,
    libelle: string | null,
  ) {
    const derniere = await tx.leconVersion.findFirst({
      where: { leconId },
      orderBy: { numero: 'desc' },
    });
    if (derniere && JSON.stringify(derniere.contenu) === JSON.stringify(contenu)) return derniere;
    return tx.leconVersion.create({
      data: {
        etablissementId: user.etablissementId,
        leconId,
        numero: (derniere?.numero ?? 0) + 1,
        contenu: json(contenu),
        libelle,
        auteurId: user.id,
      },
    });
  }

  async creerVersion(user: AuthUser, id: string, dto: In<typeof creerVersionSchema>) {
    const l = await this.charger(user, id);
    await this.cours.acces(user, l.coursId, 'ecrire');
    const v = await this.snapshot(this.db(user), user, id, l.brouillon, dto.libelle ?? null);
    await this.db(user).lecon.update({ where: { id }, data: { dernierSnapshotLe: new Date() } });
    return { numero: v.numero, libelle: v.libelle, createdAt: v.createdAt };
  }

  async versions(user: AuthUser, id: string) {
    const l = await this.charger(user, id);
    await this.cours.acces(user, l.coursId, 'lire');
    const rows = await this.db(user).leconVersion.findMany({
      where: { leconId: id },
      orderBy: { numero: 'desc' },
      select: {
        numero: true,
        libelle: true,
        createdAt: true,
        id: true,
        auteur: { select: { prenom: true, nom: true } },
      },
    });
    return rows.map((v) => ({
      numero: v.numero,
      libelle: v.libelle,
      createdAt: v.createdAt,
      auteur: `${v.auteur.prenom} ${v.auteur.nom}`,
      publiee: v.id === l.versionPublieeId,
    }));
  }

  async version(user: AuthUser, id: string, numero: number) {
    const l = await this.charger(user, id);
    await this.cours.acces(user, l.coursId, 'lire');
    const v = await this.db(user).leconVersion.findFirst({ where: { leconId: id, numero } });
    if (!v) throw new NotFoundException('Version introuvable');
    return { numero: v.numero, libelle: v.libelle, createdAt: v.createdAt, contenu: v.contenu };
  }

  /** Restaure une version dans le brouillon (le brouillon actuel est d'abord sauvegardé). */
  async restaurer(user: AuthUser, id: string, numero: number) {
    const l = await this.charger(user, id);
    await this.cours.acces(user, l.coursId, 'ecrire');
    const db = this.db(user);
    const cible = await db.leconVersion.findFirst({ where: { leconId: id, numero } });
    if (!cible) throw new NotFoundException('Version introuvable');
    const revision = await db.$transaction(async (tx) => {
      await this.snapshot(tx, user, id, l.brouillon, 'Avant restauration');
      const maj = await tx.lecon.update({
        where: { id },
        data: {
          brouillon: json(cible.contenu),
          version: { increment: 1 },
          dernierSnapshotLe: new Date(),
        },
      });
      return maj.version;
    });
    return { revision, contenu: cible.contenu };
  }

  // ---------------------------------------------------------------------------
  // Lecture par l'élève
  // ---------------------------------------------------------------------------

  async lireEleve(user: AuthUser, id: string) {
    if (user.role !== 'ELEVE') throw new ForbiddenException('Réservé aux élèves');
    const db = this.db(user);
    const l = await leconPublieePourEleve(db, user.id, id);
    if (!l?.versionPublieeId) throw new NotFoundException('Leçon introuvable');
    await this.parcours.verifierAcces(user, l.coursId);
    await this.unites.verifierUnite(user, l.coursId, id, true);
    const [version, prog, voisines, revision] = await Promise.all([
      db.leconVersion.findFirstOrThrow({ where: { id: l.versionPublieeId } }),
      db.progressionLecture.findFirst({ where: { eleveId: user.id, leconId: id } }),
      db.lecon.findMany({
        where: { coursId: l.coursId, versionPublieeId: { not: null } },
        select: { id: true },
      }),
      db.uniteARevoir.findFirst({
        where: { eleveId: user.id, leconId: id },
        select: { statut: true },
      }),
    ]);
    // Titres des exercices incrustés (pour l'affichage des cartes dans la leçon).
    const exerciceIds = exercicesIncrustes(version.contenu as unknown as NoeudDoc);
    const exercices = exerciceIds.length
      ? await db.exercice.findMany({
          where: { id: { in: exerciceIds }, statut: 'PUBLIE' },
          select: { id: true, titre: true, type: true },
        })
      : [];
    return {
      id: l.id,
      coursId: l.coursId,
      titre: l.titre,
      // Identifiants vidéo brouillés pour l'élève (clé dérivée de la leçon).
      contenu: voilerVideos(version.contenu as unknown as NoeudDoc, l.id),
      exercices,
      progression: { position: prog?.position ?? 0, termine: prog?.termine ?? false },
      nbLeconsCours: voisines.length,
      /** Activité ratée : EN_COURS = unités suivantes fermées jusqu'au quiz de rattrapage. */
      revision: revision?.statut ?? null,
    };
  }

  async enregistrerProgression(
    user: AuthUser,
    id: string,
    dto: In<typeof progressionSchema>,
  ): Promise<void> {
    if (user.role !== 'ELEVE') throw new ForbiddenException('Réservé aux élèves');
    const db = this.db(user);
    const l = await leconPublieePourEleve(db, user.id, id);
    if (!l) throw new NotFoundException('Leçon introuvable');
    await this.parcours.verifierAcces(user, l.coursId);
    await this.unites.verifierUnite(user, l.coursId, id);
    const existante = await db.progressionLecture.findFirst({
      where: { eleveId: user.id, leconId: id },
    });
    if (existante) {
      await db.progressionLecture.update({
        where: { id: existante.id },
        data: {
          position: dto.position,
          // Une leçon terminée le reste (relire ne remet pas à zéro).
          termine: existante.termine || dto.termine,
          tempsSec: { increment: dto.tempsSec },
          version: { increment: 1 },
        },
      });
      await this.ajouterActivite(user, l.coursId, { lectureSec: dto.tempsSec });
    } else {
      try {
        await db.progressionLecture.create({
          data: {
            etablissementId: user.etablissementId,
            eleveId: user.id,
            coursId: l.coursId,
            leconId: id,
            position: dto.position,
            termine: dto.termine,
            tempsSec: dto.tempsSec,
          },
        });
        await this.ajouterActivite(user, l.coursId, { lectureSec: dto.tempsSec });
        return;
      } catch (e) {
        // Deux envois simultanés : le second met à jour la ligne créée par le premier.
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
          return this.enregistrerProgression(user, id, dto);
        throw e;
      }
    }
  }

  /**
   * Temps de visionnage d'un bloc vidéo : `secondes` regardées depuis l'envoi précédent (le
   * lecteur ne compte pas les sauts), position atteinte et durée. Vue terminée à 90 % de la durée.
   */
  async enregistrerVisionnage(
    user: AuthUser,
    id: string,
    index: number,
    dto: In<typeof visionnageSchema>,
  ): Promise<void> {
    if (user.role !== 'ELEVE') throw new ForbiddenException('Réservé aux élèves');
    const db = this.db(user);
    const l = await leconPublieePourEleve(db, user.id, id);
    if (!l?.versionPublieeId) throw new NotFoundException('Leçon introuvable');
    await this.parcours.verifierAcces(user, l.coursId);
    await this.unites.verifierUnite(user, l.coursId, id);
    const version = await db.leconVersion.findFirstOrThrow({ where: { id: l.versionPublieeId } });
    const nb = videosDuContenu(version.contenu as unknown as NoeudDoc).length;
    if (index < 0 || index >= nb) throw new NotFoundException('Vidéo introuvable');

    const existante = await db.visionnageVideo.findFirst({
      where: { eleveId: user.id, leconId: id, index },
    });
    const duree = dto.duree > 0 ? dto.duree : (existante?.dureeSec ?? 0);
    const vues = (existante?.secondesVues ?? 0) + dto.secondes;
    const positionMax = Math.max(existante?.positionMax ?? 0, dto.position);
    const termine =
      (existante?.termine ?? false) ||
      (duree > 0 && (positionMax >= duree * 0.9 || vues >= duree * 0.9));
    if (existante) {
      await db.visionnageVideo.update({
        where: { id: existante.id },
        data: {
          secondesVues: { increment: dto.secondes },
          positionMax,
          dureeSec: duree,
          termine,
          version: { increment: 1 },
        },
      });
    } else {
      try {
        await db.visionnageVideo.create({
          data: {
            etablissementId: user.etablissementId,
            eleveId: user.id,
            coursId: l.coursId,
            leconId: id,
            index,
            secondesVues: dto.secondes,
            positionMax,
            dureeSec: duree,
            termine,
          },
        });
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
          return this.enregistrerVisionnage(user, id, index, dto);
        throw e;
      }
    }
    await this.ajouterActivite(user, l.coursId, { videoSec: dto.secondes });
  }

  /**
   * Cumul du temps d'activité du jour (UTC), en un seul ordre SQL (sûr sous concurrence) : total du
   * jour (`ActiviteJour`) et détail par matière du cours (`ActiviteJourMatiere`).
   */
  private async ajouterActivite(
    user: AuthUser,
    coursId: string,
    t: { lectureSec?: number; videoSec?: number },
  ): Promise<void> {
    const lecture = t.lectureSec ?? 0;
    const video = t.videoSec ?? 0;
    if (lecture <= 0 && video <= 0) return;
    const jour = new Date().toISOString().slice(0, 10);
    await this.prisma.$executeRaw`
      INSERT INTO "ActiviteJour" ("id", "etablissementId", "eleveId", "jour", "lectureSec", "videoSec", "updatedAt")
      VALUES (${randomUUID()}::uuid, ${user.etablissementId}::uuid, ${user.id}::uuid, ${jour}::date, ${lecture}, ${video}, now())
      ON CONFLICT ("eleveId", "jour") DO UPDATE SET
        "lectureSec" = "ActiviteJour"."lectureSec" + EXCLUDED."lectureSec",
        "videoSec" = "ActiviteJour"."videoSec" + EXCLUDED."videoSec",
        "updatedAt" = now()`;
    await this.prisma.$executeRaw`
      INSERT INTO "ActiviteJourMatiere" ("id", "etablissementId", "eleveId", "matiereId", "jour", "lectureSec", "videoSec", "updatedAt")
      SELECT ${randomUUID()}::uuid, ${user.etablissementId}::uuid, ${user.id}::uuid, c."matiereId", ${jour}::date, ${lecture}, ${video}, now()
      FROM "Cours" c WHERE c."id" = ${coursId}::uuid AND c."etablissementId" = ${user.etablissementId}::uuid
      ON CONFLICT ("eleveId", "jour", "matiereId") DO UPDATE SET
        "lectureSec" = "ActiviteJourMatiere"."lectureSec" + EXCLUDED."lectureSec",
        "videoSec" = "ActiviteJourMatiere"."videoSec" + EXCLUDED."videoSec",
        "updatedAt" = now()`;
  }
}
