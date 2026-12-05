import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { StockageService } from '../src/stockage/stockage.service';

/** Fichiers des livres interactifs (pages, audios) : prisma/ressources/** → compartiment privé. */
const RACINE = join(__dirname, 'ressources');
const TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  mp4: 'video/mp4',
  pdf: 'application/pdf',
};

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((n) => {
    const p = join(dossier, n);
    return statSync(p).isDirectory() ? fichiers(p) : [p];
  });
}

/**
 * Envoie dans MinIO/S3 les fichiers absents (idempotent) sous la clé `ressources/<chemin>`, servis
 * ensuite uniquement par adresse signée (`StockageService.signerRessources`). Les livres ne sont
 * plus dans `apps/web/public` : sans connexion, plus rien n'est accessible.
 */
export async function ensureRessourcesStockage(): Promise<void> {
  const stockage = new StockageService();
  try {
    await stockage.preparer();
  } catch {
    throw new Error(
      'MinIO/S3 injoignable : lancer `docker compose up -d` (S3_ENDPOINT, identifiants MINIO_ROOT_*).',
    );
  }
  let envoyes = 0;
  const liste = fichiers(RACINE);
  for (const f of liste) {
    const cle = `ressources/${relative(RACINE, f).split(sep).join('/')}`;
    if (await stockage.existe(cle)) continue;
    const ext = f.split('.').pop()?.toLowerCase() ?? '';
    const corps = readFileSync(f);
    await stockage.deposer(cle, corps, corps.length, TYPES[ext] ?? 'application/octet-stream');
    envoyes++;
  }
  process.stdout.write(
    `Ressources des livres : ${envoyes} fichier(s) envoyé(s) dans le stockage (${liste.length} au total)\n`,
  );
}
