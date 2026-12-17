import { z } from 'zod';

// ---------------------------------------------------------------------------
// Contenu riche d'une leçon (document JSON de l'éditeur TipTap/ProseMirror)
// ---------------------------------------------------------------------------

export interface NoeudDoc {
  type: string;
  attrs?: Record<string, unknown>;
  content?: NoeudDoc[];
  text?: string;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
}

export const DOC_VIDE: NoeudDoc = { type: 'doc', content: [{ type: 'paragraph' }] };

/** Limites de sécurité : un document ne peut pas être un vecteur de déni de service. */
export const DOC_MAX_PROFONDEUR = 20;
export const DOC_MAX_NOEUDS = 5000;
export const DOC_MAX_OCTETS = 500_000;

const BLOCS_RACINE = new Set([
  'paragraph',
  'heading',
  'bulletList',
  'orderedList',
  'blockquote',
  'codeBlock',
  'horizontalRule',
  'table',
  'math',
  'exercice',
  'activite',
  'video',
  'media',
  'saut',
]);
/** Enfants autorisés par type de nœud (liste blanche). */
const ENFANTS: Record<string, ReadonlySet<string>> = {
  doc: BLOCS_RACINE,
  paragraph: new Set(['text', 'hardBreak']),
  heading: new Set(['text', 'hardBreak']),
  bulletList: new Set(['listItem']),
  orderedList: new Set(['listItem']),
  listItem: new Set(['paragraph', 'bulletList', 'orderedList']),
  blockquote: new Set(['paragraph', 'bulletList', 'orderedList']),
  codeBlock: new Set(['text']),
  table: new Set(['tableRow']),
  tableRow: new Set(['tableCell', 'tableHeader']),
  tableCell: new Set(['paragraph', 'bulletList', 'orderedList']),
  tableHeader: new Set(['paragraph', 'bulletList', 'orderedList']),
  horizontalRule: new Set(),
  hardBreak: new Set(),
  text: new Set(),
  math: new Set(),
  exercice: new Set(),
  activite: new Set(),
  video: new Set(),
  media: new Set(),
  saut: new Set(),
};

/** Fichiers des cours stockés par la plateforme (MinIO/S3). */
export const GENRES_MEDIA = ['IMAGE', 'AUDIO', 'VIDEO', 'PDF'] as const;
export type GenreMedia = (typeof GENRES_MEDIA)[number];

/** Média tel que le reçoit le navigateur : `url` = adresse signée de courte durée. */
export interface MediaInfo {
  id: string;
  genre: GenreMedia;
  mime: string;
  nom: string;
  taille: number;
  url: string;
}

export const adressesMediasSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(200),
});

/** Identifiants des médias d'un document (pour demander leurs adresses en une fois). */
export function mediasDuContenu(doc: NoeudDoc): string[] {
  const ids = new Set<string>();
  const rec = (n: NoeudDoc) => {
    if (n.type === 'media' && typeof n.attrs?.['mediaId'] === 'string') ids.add(n.attrs['mediaId']);
    n.content?.forEach(rec);
  };
  rec(doc);
  return [...ids];
}
const MARQUES = new Set(['bold', 'italic', 'underline', 'code', 'link']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const entierPositif = (v: unknown, max: number): boolean =>
  typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= max;

export const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

/**
 * Identifiant d'une vidéo YouTube à partir d'un lien collé par l'enseignant
 * (youtube.com/watch?v=…, youtu.be/…, /embed/…, /shorts/…, /live/…) ou de l'identifiant seul.
 */
export function idYoutube(saisie: string): string | null {
  const s = saisie.trim();
  if (YOUTUBE_ID.test(s)) return s;
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    return null;
  }
  const hote = u.hostname.replace(/^(www\.|m\.|music\.)/, '');
  let id: string | null = null;
  if (hote === 'youtu.be') id = u.pathname.split('/')[1] ?? null;
  else if (hote === 'youtube.com' || hote === 'youtube-nocookie.com') {
    id = u.searchParams.get('v');
    const m = /^\/(embed|shorts|live|v)\/([^/?#]+)/.exec(u.pathname);
    if (!id && m) id = m[2] ?? null;
  }
  return id && YOUTUBE_ID.test(id) ? id : null;
}

/**
 * Brouillage de l'identifiant vidéo envoyé aux élèves : XOR avec une clé dérivée de la leçon,
 * puis base64url. Ce n'est PAS un chiffrement (le navigateur doit pouvoir le décoder) : le but
 * est que l'identifiant n'apparaisse pas en clair dans les données de la page.
 */
const cleVideo = (sel: string): number[] => {
  // Graine FNV-1a sur tout le sel, puis suite pseudo-aléatoire (xorshift) : chaque octet de la
  // clé dépend de l'ensemble de l'identifiant de la leçon.
  let h = 0x811c9dc5;
  for (const c of `ikenas:${sel}:v`) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  const k: number[] = [];
  for (let i = 0; i < 16; i++) {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    h >>>= 0;
    k.push(h & 0xff);
  }
  return k;
};
const b64u = {
  vers: (o: number[]) =>
    btoa(String.fromCharCode(...o))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, ''),
  depuis: (s: string) =>
    [...atob(s.replace(/-/g, '+').replace(/_/g, '/'))].map((c) => c.charCodeAt(0)),
};
export function voilerVideo(id: string, sel: string): string {
  const k = cleVideo(sel);
  return b64u.vers([...id].map((c, i) => c.charCodeAt(0) ^ (k[i % k.length] ?? 0)).reverse());
}
export function devoilerVideo(voile: string, sel: string): string | null {
  try {
    const k = cleVideo(sel);
    const id = b64u
      .depuis(voile)
      .reverse()
      .map((o, i) => String.fromCharCode(o ^ (k[i % k.length] ?? 0)))
      .join('');
    return YOUTUBE_ID.test(id) ? id : null;
  } catch {
    return null;
  }
}

/** Remplace, dans une copie du document, l'identifiant de chaque vidéo par sa version brouillée. */
export function voilerVideos(doc: NoeudDoc, sel: string): NoeudDoc {
  const rec = (n: NoeudDoc): NoeudDoc => {
    if (n.type === 'video' && typeof n.attrs?.['youtubeId'] === 'string') {
      const { youtubeId, ...reste } = n.attrs;
      return { ...n, attrs: { ...reste, v: voilerVideo(youtubeId as string, sel) } };
    }
    return n.content ? { ...n, content: n.content.map(rec) } : n;
  };
  return rec(doc);
}

/** Lien autorisé : http(s) ou mailto uniquement (jamais javascript:, data:…). */
export function lienSur(href: unknown): href is string {
  return typeof href === 'string' && href.length <= 2000 && /^(https?:\/\/|mailto:)/i.test(href);
}

/**
 * Valide un document de leçon. Renvoie la liste des problèmes (vide = valide). Seuls les
 * nœuds, marques et attributs de la liste blanche sont acceptés ; le rendu se fait à partir
 * du JSON (jamais de HTML brut), ce qui ferme la porte au XSS stocké.
 */
export function validerContenu(doc: unknown): string[] {
  const erreurs: string[] = [];
  let compte = 0;
  const err = (m: string) => {
    if (erreurs.length < 5) erreurs.push(m);
  };

  const visite = (n: unknown, parent: string | null, profondeur: number): void => {
    if (erreurs.length >= 5) return;
    if (!n || typeof n !== 'object' || Array.isArray(n)) return err('Nœud invalide');
    const node = n as NoeudDoc;
    if (++compte > DOC_MAX_NOEUDS) return err('Document trop volumineux');
    if (profondeur > DOC_MAX_PROFONDEUR) return err('Document trop imbriqué');
    if (typeof node.type !== 'string' || !(node.type in ENFANTS))
      return err(`Type de nœud non autorisé : ${String(node.type)}`);
    if (parent === null ? node.type !== 'doc' : !ENFANTS[parent]?.has(node.type))
      return err(`« ${node.type} » interdit dans « ${parent ?? 'racine'} »`);

    const a = node.attrs ?? {};
    switch (node.type) {
      case 'heading':
        if (!entierPositif(a['level'], 4) || (a['level'] as number) < 2)
          err('Niveau de titre invalide (2 à 4)');
        break;
      case 'codeBlock':
        if (
          a['language'] != null &&
          !(typeof a['language'] === 'string' && a['language'].length <= 30)
        )
          err('Langage de code invalide');
        break;
      case 'math':
        if (typeof a['latex'] !== 'string' || a['latex'].length < 1 || a['latex'].length > 1000)
          err('Formule invalide');
        break;
      case 'exercice':
        if (typeof a['exerciceId'] !== 'string' || !UUID.test(a['exerciceId']))
          err('Exercice incrusté invalide');
        break;
      // Activité HTML (modèle `Jeu`) jouée dans un iframe isolé ; seul son identifiant est stocké.
      case 'activite':
        if (typeof a['jeuId'] !== 'string' || !UUID.test(a['jeuId']))
          err('Activité intégrée invalide');
        if (a['titre'] != null && !(typeof a['titre'] === 'string' && a['titre'].length <= 200))
          err('Titre d’activité invalide');
        if (a['pageLivre'] != null && !entierPositif(a['pageLivre'], 10000))
          err('Page de livre invalide');
        break;
      // Vidéo YouTube : seul l'identifiant (11 caractères) est stocké, jamais une URL libre.
      case 'video':
        if (typeof a['youtubeId'] !== 'string' || !YOUTUBE_ID.test(a['youtubeId']))
          err('Vidéo invalide');
        if (a['titre'] != null && !(typeof a['titre'] === 'string' && a['titre'].length <= 200))
          err('Titre de vidéo invalide');
        break;
      // Fichier de la plateforme : seul son identifiant est stocké (jamais d'URL), l'adresse
      // signée est demandée à la lecture après contrôle des droits.
      case 'media':
        if (typeof a['mediaId'] !== 'string' || !UUID.test(a['mediaId'])) err('Média invalide');
        if (!(GENRES_MEDIA as readonly unknown[]).includes(a['genre']))
          err('Genre de média invalide');
        for (const k of ['alt', 'legende'])
          if (a[k] != null && !(typeof a[k] === 'string' && (a[k] as string).length <= 300))
            err('Texte de média invalide');
        if (a['largeur'] != null && !entierPositif(a['largeur'], 100))
          err('Largeur de média invalide');
        break;
      case 'tableCell':
      case 'tableHeader':
        for (const k of ['colspan', 'rowspan'])
          if (a[k] != null && !entierPositif(a[k], 50)) err('Fusion de cellules invalide');
        break;
      case 'text':
        if (typeof node.text !== 'string' || node.text.length === 0) err('Texte vide');
        break;
      default:
        break;
    }
    if (node.type !== 'text' && node.text !== undefined) err('Texte hors nœud texte');

    for (const m of node.marks ?? []) {
      if (!m || typeof m.type !== 'string' || !MARQUES.has(m.type)) {
        err('Marque non autorisée');
      } else if (m.type === 'link' && !lienSur(m.attrs?.['href'])) {
        err('Lien non autorisé (http, https ou mailto uniquement)');
      }
    }
    if (node.marks && node.type !== 'text') err('Marque hors texte');

    if (node.content !== undefined) {
      if (!Array.isArray(node.content)) return err('Contenu invalide');
      for (const c of node.content) visite(c, node.type, profondeur + 1);
    }
  };

  visite(doc, null, 0);
  if (erreurs.length === 0 && JSON.stringify(doc).length > DOC_MAX_OCTETS)
    err('Document trop volumineux');
  return erreurs;
}

/** Identifiants des exercices incrustés dans un document (sans doublon). */
export function exercicesIncrustes(doc: NoeudDoc): string[] {
  const ids = new Set<string>();
  const rec = (n: NoeudDoc) => {
    if (n.type === 'exercice' && typeof n.attrs?.['exerciceId'] === 'string')
      ids.add(n.attrs['exerciceId']);
    n.content?.forEach(rec);
  };
  rec(doc);
  return [...ids];
}

export const contenuDocSchema = z
  .unknown()
  .superRefine((v, ctx) => {
    for (const message of validerContenu(v)) ctx.addIssue({ code: 'custom', message });
  })
  .transform((v) => v as NoeudDoc);

// ---------------------------------------------------------------------------
// Cours : structure, publication, partage, progression
// ---------------------------------------------------------------------------

const titre = z.string().trim().min(1).max(200);
const uuid = z.string().uuid();

export const creerCoursSchema = z.object({
  titre,
  description: z.string().trim().max(2000).optional(),
  matiereId: uuid,
  niveauId: uuid,
});
export const modifierCoursSchema = creerCoursSchema.partial();

export const creerElementSchema = z.object({ titre });
export const modifierElementSchema = z.object({
  titre: titre.optional(),
  ordre: z.number().int().min(0).max(10_000).optional(),
});
export const creerLeconSchema = z.object({
  titre,
  competenceIds: z.array(uuid).max(20).default([]),
});
export const modifierLeconSchema = z.object({
  titre: titre.optional(),
  ordre: z.number().int().min(0).max(10_000).optional(),
  competenceIds: z.array(uuid).max(20).optional(),
});

/** Enregistrement automatique : `revision` = révision connue par l'éditeur (contrôle de conflit). */
export const enregistrerContenuSchema = z.object({
  contenu: contenuDocSchema,
  revision: z.number().int().min(0),
});
export const creerVersionSchema = z.object({ libelle: z.string().trim().max(100).optional() });

export const publierCoursSchema = z.object({
  classeIds: z.array(uuid).min(1).max(50),
  /** Publication planifiée : absente = immédiate. */
  publieLe: z.string().datetime().optional(),
});

/** LECTURE : consulter ; AJOUT : + ajouter activités et exercices ; EDITION : + modifier le cours. */
export const DROITS_PARTAGE = ['LECTURE', 'AJOUT', 'EDITION'] as const;
export const partagesSchema = z.object({
  partages: z
    .array(z.object({ enseignantId: uuid, droit: z.enum(DROITS_PARTAGE) }))
    .max(50)
    .refine((l) => new Set(l.map((p) => p.enseignantId)).size === l.length, {
      message: 'Un enseignant ne peut apparaître qu’une fois',
    }),
});

/**
 * Pages d'une leçon « cahier » : les blocs racine découpés par les blocs `saut` (saut de page).
 * Une leçon sans saut de page n'est pas un cahier (une seule page = affichage habituel).
 */
export function pagesDuContenu(doc: NoeudDoc): NoeudDoc[][] {
  const pages: NoeudDoc[][] = [[]];
  for (const bloc of doc.content ?? []) {
    if (bloc.type === 'saut') pages.push([]);
    else pages[pages.length - 1]!.push(bloc);
  }
  return pages.filter((p) => p.length > 0);
}

/** Vrai si la leçon se lit comme un cahier dont on tourne les pages. */
export const estCahier = (doc: NoeudDoc): boolean =>
  (doc.content ?? []).some((b) => b.type === 'saut') && pagesDuContenu(doc).length > 1;

/** Blocs vidéo d'un document, dans l'ordre du parcours en profondeur (rang = `index` du suivi). */
export function videosDuContenu(doc: NoeudDoc): NoeudDoc[] {
  const res: NoeudDoc[] = [];
  const rec = (n: NoeudDoc) => {
    if (n.type === 'video') res.push(n);
    n.content?.forEach(rec);
  };
  rec(doc);
  return res;
}

/** Envoi périodique du lecteur vidéo de l'élève (temps réellement regardé depuis l'envoi précédent). */
export const visionnageSchema = z.object({
  secondes: z.number().int().min(0).max(120),
  /** Position actuelle dans la vidéo (secondes). */
  position: z.number().min(0).max(86_400),
  /** Durée totale de la vidéo (secondes), 0 si inconnue. */
  duree: z.number().min(0).max(86_400),
});

/** Périodes proposées pour les statistiques (jours). */
export const PERIODES_STATS = [7, 30, 90] as const;

/** Destinataires possibles d'un rapport PDF. */
export const DESTINATAIRES_RAPPORT = ['PARENTS', 'ETABLISSEMENT'] as const;
/** Formats de rapport : PDF (A4) ou page HTML autonome (s'ouvre dans un navigateur). */
export const FORMATS_RAPPORT = ['PDF', 'HTML'] as const;
export type FormatRapport = (typeof FORMATS_RAPPORT)[number];
/**
 * Envoi d'un rapport par e-mail. Sans `eleveId` : rapport de classe à l'établissement ; « PARENTS »
 * envoie alors à chaque famille le rapport de SON enfant (jamais celui de la classe).
 */
export const envoiRapportSchema = z.object({
  classeId: z.string().uuid(),
  eleveId: z.string().uuid().optional(),
  jours: z.union([z.literal(7), z.literal(30), z.literal(90)]),
  destinataires: z.array(z.enum(DESTINATAIRES_RAPPORT)).min(1).max(2),
  message: z.string().trim().max(1000).optional(),
  /** Pièce(s) jointe(s) : PDF, page HTML autonome, ou les deux. */
  formats: z.array(z.enum(FORMATS_RAPPORT)).min(1).max(2).default(['PDF']),
});
export type EnvoiRapport = z.infer<typeof envoiRapportSchema>;

export const progressionSchema = z.object({
  /** Position de lecture : fraction de la leçon (0 à 1). */
  position: z.number().min(0).max(1),
  termine: z.boolean().default(false),
  /** Temps de lecture ajouté depuis le dernier envoi (secondes). */
  tempsSec: z.number().int().min(0).max(3600).default(0),
});
