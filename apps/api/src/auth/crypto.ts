import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';
import { env } from '../config/env';

/** Jeton opaque aleatoire (refresh, reinitialisation) : 256 bits, encodage URL-safe. */
export function randomToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Seul le condensat est stocke en base : une fuite de la base ne donne aucun jeton utilisable. */
export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** Chiffrement AES-256-GCM du secret TOTP (format iv.tag.donnees en base64url). */
export function encryptSecret(plain: string): string {
  const key = Buffer.from(env().TOTP_ENCRYPTION_KEY, 'hex');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64url')).join('.');
}

export function decryptSecret(payload: string): string {
  const key = Buffer.from(env().TOTP_ENCRYPTION_KEY, 'hex');
  const [iv, tag, data] = payload.split('.').map((p) => Buffer.from(p, 'base64url'));
  if (!iv || !tag || !data) throw new Error('Secret chiffre invalide');
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}
