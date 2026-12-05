import { Readable } from 'node:stream';
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { env } from '../config/env';
import { cleFichiers, signer } from './jetons';

/** Durée de validité des adresses signées (une séance de travail). */
export const DUREE_ADRESSE_SEC = 6 * 3600;

export interface ObjetLu {
  corps: Readable;
  type: string;
  taille: number;
  /** Plage servie (réponse 206) si une plage a été demandée. */
  plage: string | null;
}

/**
 * Stockage des fichiers dans MinIO / S3 (un seul compartiment privé). Rien n'y est public : les
 * fichiers sont servis par l'API (`/fichiers/:jeton/*`) avec une adresse signée de courte durée.
 */
@Injectable()
export class StockageService implements OnModuleInit {
  private readonly logger = new Logger(StockageService.name);
  private readonly s3: S3Client;
  private readonly bucket: string;
  readonly secret: Buffer;

  constructor() {
    const e = env();
    this.bucket = e.S3_BUCKET;
    this.secret = cleFichiers(e.JWT_ACCESS_SECRET);
    this.s3 = new S3Client({
      endpoint: e.S3_ENDPOINT,
      region: e.S3_REGION,
      forcePathStyle: true, // MinIO
      credentials: {
        accessKeyId: e.S3_ACCESS_KEY ?? e.MINIO_ROOT_USER ?? '',
        secretAccessKey: e.S3_SECRET_KEY ?? e.MINIO_ROOT_PASSWORD ?? '',
      },
    });
  }

  /** Crée le compartiment s'il manque ; une panne de MinIO ne doit pas empêcher l'API de démarrer. */
  async onModuleInit(): Promise<void> {
    try {
      await this.preparer();
    } catch {
      this.logger.warn(
        'Stockage S3/MinIO injoignable : envoi et lecture de fichiers indisponibles',
      );
    }
  }

  async preparer(): Promise<void> {
    try {
      await this.s3.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch {
      await this.s3.send(new CreateBucketCommand({ Bucket: this.bucket }));
      this.logger.log(`Compartiment ${this.bucket} créé`);
    }
  }

  async deposer(
    cle: string,
    corps: Buffer | Readable,
    taille: number,
    type: string,
  ): Promise<void> {
    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: cle,
        Body: corps,
        ContentLength: taille,
        ContentType: type,
      }),
    );
  }

  async existe(cle: string): Promise<boolean> {
    try {
      await this.s3.send(new HeadObjectCommand({ Bucket: this.bucket, Key: cle }));
      return true;
    } catch {
      return false;
    }
  }

  /** Lit un objet (ou une plage `bytes=a-b`) ; null s'il n'existe pas. */
  async lire(cle: string, plage?: string): Promise<ObjetLu | null> {
    try {
      const r = await this.s3.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: cle, ...(plage ? { Range: plage } : {}) }),
      );
      if (!r.Body) return null;
      return {
        corps: r.Body as Readable,
        type: r.ContentType ?? 'application/octet-stream',
        taille: r.ContentLength ?? 0,
        plage: r.ContentRange ?? null,
      };
    } catch (e) {
      const nom = (e as { name?: string }).name;
      if (nom === 'NoSuchKey' || nom === 'NotFound' || nom === 'InvalidRange') return null;
      throw e;
    }
  }

  async supprimer(cle: string): Promise<void> {
    await this.s3.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: cle }));
  }

  /** Adresse absolue signée d'une clé exacte ou d'un dossier (préfixe terminé par « / »). */
  adresse(cleOuDossier: string, dureeSec = DUREE_ADRESSE_SEC): string {
    const e = env();
    const base = (
      e.API_PUBLIC_URL ??
      e.NEXT_PUBLIC_API_URL ??
      `http://localhost:${e.API_PORT}`
    ).replace(/\/$/, '');
    return `${base}/fichiers/${signer(this.secret, cleOuDossier, dureeSec)}/${cleOuDossier}`;
  }

  /**
   * Activités HTML qui chargent des fichiers par `"/ressources/<dossier>/"` (livres interactifs) :
   * chaque dossier est remplacé par son adresse signée. Le HTML stocké ne change pas.
   */
  signerRessources(html: string): string {
    return html.replace(
      /(["'(])\/(ressources\/(?:[A-Za-z0-9._-]+\/)+)/g,
      (_m, guillemet: string, dossier: string) => `${guillemet}${this.adresse(dossier)}`,
    );
  }
}
