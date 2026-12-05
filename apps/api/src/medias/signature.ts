import type { GenreMedia } from '@prisma/client';

export interface TypeDetecte {
  genre: GenreMedia;
  mime: string;
  ext: string;
}

/** Taille maximale par genre (octets). */
export const TAILLE_MAX: Record<GenreMedia, number> = {
  IMAGE: 10 * 1024 * 1024,
  AUDIO: 30 * 1024 * 1024,
  PDF: 30 * 1024 * 1024,
  VIDEO: 300 * 1024 * 1024,
};

const debut = (b: Buffer, octets: number[], decalage = 0) =>
  octets.every((o, i) => b[decalage + i] === o);
const ascii = (b: Buffer, texte: string, decalage = 0) =>
  b.subarray(decalage, decalage + texte.length).toString('latin1') === texte;

/**
 * Type RÉEL d'un fichier d'après ses premiers octets (jamais d'après le nom ni le type annoncé par
 * le navigateur). Liste fermée : PNG, JPEG, GIF, WebP, MP3, OGG, WAV, M4A, MP4, WebM, PDF. Le SVG
 * (qui peut contenir du script) et tout le reste sont refusés.
 */
export function detecterType(tete: Buffer): TypeDetecte | null {
  if (debut(tete, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    return { genre: 'IMAGE', mime: 'image/png', ext: 'png' };
  if (debut(tete, [0xff, 0xd8, 0xff])) return { genre: 'IMAGE', mime: 'image/jpeg', ext: 'jpg' };
  if (ascii(tete, 'GIF87a') || ascii(tete, 'GIF89a'))
    return { genre: 'IMAGE', mime: 'image/gif', ext: 'gif' };
  if (ascii(tete, 'RIFF') && ascii(tete, 'WEBP', 8))
    return { genre: 'IMAGE', mime: 'image/webp', ext: 'webp' };
  if (ascii(tete, '%PDF-')) return { genre: 'PDF', mime: 'application/pdf', ext: 'pdf' };
  if (ascii(tete, 'ID3') || (tete[0] === 0xff && ((tete[1] ?? 0) & 0xe0) === 0xe0))
    return { genre: 'AUDIO', mime: 'audio/mpeg', ext: 'mp3' };
  if (ascii(tete, 'OggS')) return { genre: 'AUDIO', mime: 'audio/ogg', ext: 'ogg' };
  if (ascii(tete, 'RIFF') && ascii(tete, 'WAVE', 8))
    return { genre: 'AUDIO', mime: 'audio/wav', ext: 'wav' };
  if (ascii(tete, 'ftyp', 4)) {
    const marque = tete.subarray(8, 12).toString('latin1');
    if (marque === 'M4A ' || marque === 'M4B ')
      return { genre: 'AUDIO', mime: 'audio/mp4', ext: 'm4a' };
    if (marque === 'qt  ') return null; // QuickTime (.mov) : non lu par tous les navigateurs
    return { genre: 'VIDEO', mime: 'video/mp4', ext: 'mp4' };
  }
  if (debut(tete, [0x1a, 0x45, 0xdf, 0xa3]))
    return { genre: 'VIDEO', mime: 'video/webm', ext: 'webm' };
  return null;
}

/** Nom de fichier affichable : sans chemin ni caractère de contrôle, borné. */
export function nomPropre(nom: string): string {
  const base = nom.split(/[\\/]/).pop() ?? '';
  // caractères de contrôle et guillemets/chevrons retirés (nom affiché et en-tête de téléchargement)
  // eslint-disable-next-line no-control-regex
  const propre = base.replace(/[\u0000-\u001f\u007f"<>]/g, '');
  return propre.trim().slice(0, 150) || 'fichier';
}
