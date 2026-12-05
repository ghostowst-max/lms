import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Adresses signées des fichiers : `/fichiers/<jeton>/<clé>`. Le jeton autorise UNE clé exacte
 * (média d'un enseignant) ou un DOSSIER (préfixe terminé par « / » : pages et audios d'un livre),
 * jusqu'à une date d'expiration. Aucun cookie ni en-tête n'est nécessaire : une balise <img> ou
 * <audio>, y compris dans l'iframe isolé d'une activité, peut charger le fichier ; sans jeton
 * valide, rien n'est servi (les livres ne sont plus publics).
 */
export interface Portee {
  /** Clé exacte, ou préfixe de dossier terminé par « / ». */
  p: string;
  /** Expiration (secondes depuis l'époque Unix). */
  e: number;
}

const b64u = (b: Buffer) => b.toString('base64url');

function signature(secret: Buffer, charge: string): string {
  return b64u(createHmac('sha256', secret).update(charge).digest());
}

/** Clé de signature propre aux fichiers, dérivée du secret des jetons d'accès (séparation d'usage). */
export function cleFichiers(secretAcces: string): Buffer {
  return createHmac('sha256', secretAcces).update('lms:fichiers:v1').digest();
}

export function signer(
  secret: Buffer,
  p: string,
  dureeSec: number,
  maintenant = Date.now(),
): string {
  const charge = b64u(
    Buffer.from(JSON.stringify({ p, e: Math.floor(maintenant / 1000) + dureeSec })),
  );
  return `${charge}.${signature(secret, charge)}`;
}

/** Clé demandée lisible avec ce jeton ? (signature, expiration, portée). */
export function verifier(
  secret: Buffer,
  jeton: string,
  cle: string,
  maintenant = Date.now(),
): boolean {
  const [charge, sig] = jeton.split('.');
  if (!charge || !sig || jeton.length > 2000) return false;
  const attendue = Buffer.from(signature(secret, charge));
  const recue = Buffer.from(sig);
  if (attendue.length !== recue.length || !timingSafeEqual(attendue, recue)) return false;
  let portee: Portee;
  try {
    portee = JSON.parse(Buffer.from(charge, 'base64url').toString('utf8')) as Portee;
  } catch {
    return false;
  }
  if (typeof portee.p !== 'string' || typeof portee.e !== 'number') return false;
  if (portee.e * 1000 < maintenant) return false;
  return portee.p.endsWith('/') ? cle.startsWith(portee.p) : cle === portee.p;
}

/** Clé de fichier acceptable : segments simples, ni « .. », ni chemin absolu, ni caractère exotique. */
export function cleValide(cle: string): boolean {
  return (
    cle.length > 0 &&
    cle.length <= 400 &&
    /^[A-Za-z0-9_-][A-Za-z0-9._/-]*$/.test(cle) &&
    !cle.split('/').some((s) => s === '' || s === '.' || s === '..')
  );
}
