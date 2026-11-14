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
};
const MARQUES = new Set(['bold', 'italic', 'underline', 'code', 'link']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const entierPositif = (v: unknown, max: number): boolean =>
  typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= max;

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

export const DROITS_PARTAGE = ['LECTURE', 'EDITION'] as const;
export const partagesSchema = z.object({
  partages: z
    .array(z.object({ enseignantId: uuid, droit: z.enum(DROITS_PARTAGE) }))
    .max(50)
    .refine((l) => new Set(l.map((p) => p.enseignantId)).size === l.length, {
      message: 'Un enseignant ne peut apparaître qu’une fois',
    }),
});

export const progressionSchema = z.object({
  /** Position de lecture : fraction de la leçon (0 à 1). */
  position: z.number().min(0).max(1),
  termine: z.boolean().default(false),
  /** Temps de lecture ajouté depuis le dernier envoi (secondes). */
  tempsSec: z.number().int().min(0).max(3600).default(0),
});
