import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { MODELES_EXERCICE } from '@lms/shared';

const dossier = path.resolve(process.cwd(), '../../exercices');

export function parametresModeles() {
  return MODELES_EXERCICE.map((modele) => ({ modele }));
}

export async function lireModele(modele: string, avecLiaison: boolean) {
  if (!MODELES_EXERCICE.some((nom) => nom === modele)) return new Response(null, { status: 404 });

  const [html, liaison] = await Promise.all([
    readFile(path.join(dossier, `jeu-${modele}.html`), 'utf8'),
    avecLiaison ? readFile(path.join(dossier, 'lms-bridge.js'), 'utf8') : null,
  ]);
  const document = liaison
    ? html.replace('<script>', () => `<script>${liaison}</script>\n<script>`)
    : html;
  return new Response(document, {
    headers: {
      'Content-Type': avecLiaison ? 'text/html; charset=utf-8' : 'text/plain; charset=utf-8',
    },
  });
}
