import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * Modèles d'activités autonomes (un fichier HTML = un modèle, contenu lu dans un bloc
 * `<script type="application/json" id="contenu-json">`). Le modèle est stocké une seule fois dans
 * `prisma/modeles-activites/` ; le seed y injecte le contenu de chaque activité.
 */
const DOSSIER = join(__dirname, 'modeles-activites');
const BLOC = /(<script type="application\/json" id="contenu-json">)([\s\S]*?)(<\/script>)/;

export function construireActivite(fichier: string, contenu: unknown): string {
  const html = readFileSync(join(DOSSIER, fichier), 'utf8');
  if (!BLOC.test(html)) throw new Error(`Modèle sans bloc de contenu : ${fichier}`);
  // `<` et les séparateurs Unicode sont échappés : le JSON ne peut pas fermer la balise <script>.
  const json = JSON.stringify(contenu)
    .replace(/</g, '\\u003c')
    .split(String.fromCharCode(0x2028))
    .join('\\u2028')
    .split(String.fromCharCode(0x2029))
    .join('\\u2029');
  return html.replace(
    BLOC,
    (_m, ouvrant: string, _ancien: string, fermant: string) => ouvrant + json + fermant,
  );
}

export interface ActiviteModele {
  /** Fichier de `modeles-activites/`. */
  modele: string;
  titre: string;
  description: string;
  /** true = incrustée dans la leçon ; false = jeu autonome (« Let's play » + unité dédiée). */
  integre: boolean;
  contenu: Record<string, unknown>;
}
