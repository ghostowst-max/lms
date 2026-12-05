import type { NoeudDoc } from '@lms/shared';

/** Leçon structurée renvoyée par le service IA (`/v1/lecon`). */
export interface LeconIa {
  introduction: string;
  sections: { titre: string; paragraphes: string[]; exemples: string[] }[];
  a_retenir: string[];
  verifie: { question: string; reponse: string }[];
}

type Marque = { type: string };

/** `**gras**` puis texte simple ; jamais de nœud texte vide (refusé par ProseMirror). */
const gras = (s: string, marques: Marque[]): NoeudDoc[] =>
  s
    .split(/(\*\*[^*]+\*\*)/)
    .filter(Boolean)
    .map((x) =>
      x.startsWith('**') && x.endsWith('**') && x.length > 4
        ? { type: 'text', text: x.slice(2, -2), marks: [...marques, { type: 'bold' }] }
        : { type: 'text', text: x, ...(marques.length ? { marks: marques } : {}) },
    );

/** Texte avec `//italique//` et `**gras**` -> nœuds texte. */
export function enLigne(s: string): NoeudDoc[] {
  const propre = s.replace(/\s+/g, ' ').trim();
  if (!propre) return [];
  return propre
    .split(/(\/\/[^/]+\/\/)/)
    .filter(Boolean)
    .flatMap((x) =>
      x.startsWith('//') && x.endsWith('//') && x.length > 4
        ? gras(x.slice(2, -2), [{ type: 'italic' }])
        : gras(x, []),
    )
    .filter((n) => n.text);
}

const p = (s: string): NoeudDoc => {
  const c = enLigne(s);
  return c.length ? { type: 'paragraph', content: c } : { type: 'paragraph' };
};
const titre = (niveau: 2 | 3, s: string): NoeudDoc => ({
  type: 'heading',
  attrs: { level: niveau },
  content: enLigne(s.replace(/^#+\s*/, '')),
});
const liste = (type: 'bulletList' | 'orderedList', items: string[]): NoeudDoc => ({
  type,
  content: items.map((x) => ({ type: 'listItem', content: [p(x)] })),
});

/**
 * Leçon IA -> document de leçon (même liste blanche que l'éditeur) : introduction, sections (titre 2,
 * paragraphes, exemples en liste), encadré « À retenir » (citation = post-it côté élève), questions
 * de compréhension avec leur réponse en italique.
 */
export function leconEnDocument(l: LeconIa): NoeudDoc {
  const blocs: NoeudDoc[] = [];
  if (l.introduction.trim()) blocs.push(p(l.introduction));
  for (const s of l.sections) {
    blocs.push(titre(2, s.titre));
    for (const x of s.paragraphes) if (x.trim()) blocs.push(p(x));
    const ex = s.exemples.filter((x) => x.trim());
    if (ex.length) {
      blocs.push(p(ex.length > 1 ? '**Exemples :**' : '**Exemple :**'));
      blocs.push(liste('bulletList', ex));
    }
  }
  const retenir = l.a_retenir.filter((x) => x.trim());
  if (retenir.length) {
    blocs.push(titre(2, 'À retenir'));
    blocs.push({ type: 'blockquote', content: retenir.map(p) });
  }
  const qs = l.verifie.filter((q) => q.question.trim());
  if (qs.length) {
    blocs.push(titre(2, 'Vérifie que tu as compris'));
    blocs.push(
      liste(
        'orderedList',
        qs.map((q) =>
          q.reponse.trim()
            ? `${q.question.trim()} //Réponse : ${q.reponse.trim().replace(/\/\//g, '')}//`
            : q.question.trim(),
        ),
      ),
    );
  }
  blocs.push({ type: 'paragraph' });
  return { type: 'doc', content: blocs };
}
