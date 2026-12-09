import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { DEFINITIONS_MODELES_JEU, MODELES_JEU } from '@lms/shared';

export const dynamic = 'force-static';
export const generateStaticParams = () => MODELES_JEU.map((modele) => ({ modele }));

const dossier = path.resolve(process.cwd(), '../../jeux');

/** Modèle HTML d'un jeu (texte brut : il n'est jamais servi comme page, seulement lu par l'app). */
export async function GET(_: Request, { params }: { params: Promise<{ modele: string }> }) {
  const { modele } = await params;
  const def = DEFINITIONS_MODELES_JEU[modele as keyof typeof DEFINITIONS_MODELES_JEU];
  if (!MODELES_JEU.some((m) => m === modele) || !def) return new Response(null, { status: 404 });
  const html = await readFile(path.join(dossier, def.fichier), 'utf8');
  return new Response(html, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
