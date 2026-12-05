import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { open, unlink } from 'node:fs/promises';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import type { MediaInfo } from '@lms/shared';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/auth-user';
import { CoursService } from '../cours/cours.service';
import { classesDeEleve } from '../cours/visibilite';
import { PrismaService } from '../prisma/prisma.service';
import { StockageService } from '../stockage/stockage.service';
import { detecterType, nomPropre, TAILLE_MAX } from './signature';

/** Fichier reçu par multer (stockage disque temporaire). */
export interface FichierRecu {
  path: string;
  size: number;
  originalname: string;
}

/** Nombre maximal d'adresses demandées en une fois (une leçon). */
export const MAX_ADRESSES = 200;

/**
 * Médias des cours (images, audios, vidéos, PDF). Envoi = droit d'écriture sur le cours ; lecture =
 * droit de lecture du cours (personnel) ou cours publié pour la classe de l'élève. Les octets vont
 * dans MinIO/S3 ; le navigateur ne reçoit que des adresses signées de courte durée.
 */
@Injectable()
export class MediasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cours: CoursService,
    private readonly stockage: StockageService,
    private readonly audit: AuditService,
  ) {}

  async envoyer(user: AuthUser, coursId: string, f: FichierRecu | undefined): Promise<MediaInfo> {
    try {
      // droits d'abord : un cours inaccessible reste « introuvable », fichier joint ou non
      await this.cours.acces(user, coursId, 'ecrire');
      if (!f) throw new BadRequestException({ code: 'FICHIER_MANQUANT', message: 'Aucun fichier' });
      const tete = Buffer.alloc(32);
      const h = await open(f.path, 'r');
      try {
        await h.read(tete, 0, 32, 0);
      } finally {
        await h.close();
      }
      const type = detecterType(tete);
      if (!type)
        throw new UnsupportedMediaTypeException({
          code: 'TYPE_REFUSE',
          message:
            'Format non accepté (images PNG/JPEG/GIF/WebP, audio MP3/OGG/WAV/M4A, vidéo MP4/WebM, PDF)',
        });
      if (f.size > TAILLE_MAX[type.genre])
        throw new PayloadTooLargeException({
          code: 'TROP_GROS',
          message: `Fichier trop volumineux (${Math.round(TAILLE_MAX[type.genre] / 1048576)} Mo au plus)`,
        });
      const id = randomUUID();
      const cle = `medias/${user.etablissementId}/${coursId}/${id}.${type.ext}`;
      await this.stockage.deposer(cle, createReadStream(f.path), f.size, type.mime);
      const m = await this.prisma.tenant(user.etablissementId).media.create({
        data: {
          id,
          etablissementId: user.etablissementId,
          auteurId: user.id,
          coursId,
          genre: type.genre,
          mime: type.mime,
          taille: f.size,
          nom: nomPropre(f.originalname),
          cle,
        },
      });
      await this.audit.log({
        etablissementId: user.etablissementId,
        acteurId: user.id,
        action: 'MEDIA_ENVOI',
        cibleType: 'Media',
        cibleId: m.id,
        details: { coursId, genre: m.genre, taille: m.taille },
      });
      return {
        id: m.id,
        genre: m.genre,
        mime: m.mime,
        nom: m.nom,
        taille: m.taille,
        url: this.stockage.adresse(cle),
      };
    } finally {
      if (f) await unlink(f.path).catch(() => undefined);
    }
  }

  /** Lecture d'un cours par l'appelant (mêmes règles que les leçons et les jeux). */
  private async peutLire(user: AuthUser, coursId: string): Promise<boolean> {
    if (user.role !== 'ELEVE') {
      try {
        await this.cours.acces(user, coursId, 'lire');
        return true;
      } catch {
        return false;
      }
    }
    const visible = await this.prisma.tenant(user.etablissementId).cours.findFirst({
      where: {
        id: coursId,
        statut: 'PUBLIE',
        publieLe: { lte: new Date() },
        classes: classesDeEleve(user.id),
      },
      select: { id: true },
    });
    return !!visible;
  }

  /**
   * Adresses signées des médias demandés (ceux d'une leçon) ; un média invisible pour l'appelant
   * est simplement absent de la réponse (pas d'erreur qui révélerait son existence).
   */
  async adresses(user: AuthUser, ids: string[]): Promise<Record<string, MediaInfo>> {
    const medias = await this.prisma.tenant(user.etablissementId).media.findMany({
      where: { id: { in: [...new Set(ids)].slice(0, MAX_ADRESSES) } },
    });
    const droits = new Map<string, boolean>();
    const res: Record<string, MediaInfo> = {};
    for (const m of medias) {
      if (!m.coursId) continue;
      if (!droits.has(m.coursId)) droits.set(m.coursId, await this.peutLire(user, m.coursId));
      if (!droits.get(m.coursId)) continue;
      res[m.id] = {
        id: m.id,
        genre: m.genre,
        mime: m.mime,
        nom: m.nom,
        taille: m.taille,
        url: this.stockage.adresse(m.cle),
      };
    }
    return res;
  }

  /** Médias d'un cours (bibliothèque de l'éditeur : réutiliser un fichier déjà envoyé). */
  async duCours(user: AuthUser, coursId: string): Promise<MediaInfo[]> {
    await this.cours.acces(user, coursId, 'ecrire');
    const medias = await this.prisma.tenant(user.etablissementId).media.findMany({
      where: { coursId },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return medias.map((m) => ({
      id: m.id,
      genre: m.genre,
      mime: m.mime,
      nom: m.nom,
      taille: m.taille,
      url: this.stockage.adresse(m.cle),
    }));
  }

  /** Suppression douce (le fichier reste dans le stockage tant qu'une version publiée peut le citer). */
  async supprimer(user: AuthUser, id: string): Promise<void> {
    const db = this.prisma.tenant(user.etablissementId);
    const m = await db.media.findFirst({ where: { id } });
    if (!m?.coursId) throw new NotFoundException('Média introuvable');
    await this.cours.acces(user, m.coursId, 'ecrire');
    await db.media.update({
      where: { id },
      data: { deletedAt: new Date(), version: { increment: 1 } },
    });
  }
}
