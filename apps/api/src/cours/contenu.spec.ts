import { DOC_VIDE, exercicesIncrustes, NoeudDoc, validerContenu } from '@lms/shared';

const para = (text: string, marks?: object[]) => ({
  type: 'paragraph',
  content: [{ type: 'text', text, ...(marks ? { marks } : {}) }],
});
const doc = (...content: object[]) => ({ type: 'doc', content });

describe('validerContenu (liste blanche du contenu riche)', () => {
  it('accepte un document riche valide', () => {
    const d = doc(
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Titre' }] },
      para('Gras et lien', [
        { type: 'bold' },
        { type: 'link', attrs: { href: 'https://exemple.fr' } },
      ]),
      { type: 'bulletList', content: [{ type: 'listItem', content: [para('a')] }] },
      { type: 'codeBlock', attrs: { language: 'js' }, content: [{ type: 'text', text: 'x=1' }] },
      { type: 'math', attrs: { latex: 'x^2+1', display: true } },
      { type: 'exercice', attrs: { exerciceId: '0191a2b3-c4d5-7e6f-8a9b-0c1d2e3f4a5b' } },
      {
        type: 'table',
        content: [
          {
            type: 'tableRow',
            content: [{ type: 'tableHeader', attrs: { colspan: 1 }, content: [para('H')] }],
          },
        ],
      },
      { type: 'horizontalRule' },
    );
    expect(validerContenu(d)).toEqual([]);
    expect(validerContenu(DOC_VIDE)).toEqual([]);
    expect(exercicesIncrustes(d as NoeudDoc)).toEqual(['0191a2b3-c4d5-7e6f-8a9b-0c1d2e3f4a5b']);
  });

  it.each([
    [
      'nœud inconnu (HTML brut)',
      doc({ type: 'html', attrs: { html: '<script>alert(1)</script>' } }),
    ],
    [
      'image (réservée à l’étape médias)',
      doc({ type: 'image', attrs: { src: 'https://x/y.png' } }),
    ],
    [
      'lien javascript:',
      doc(para('x', [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }])),
    ],
    ['lien data:', doc(para('x', [{ type: 'link', attrs: { href: 'data:text/html,<b>' } }]))],
    ['marque inconnue', doc(para('x', [{ type: 'style', attrs: { css: 'x' } }]))],
    ['titre de niveau 1 (réservé au titre de page)', doc({ type: 'heading', attrs: { level: 1 } })],
    ['titre de niveau 9', doc({ type: 'heading', attrs: { level: 9 } })],
    [
      'exercice sans identifiant valide',
      doc({ type: 'exercice', attrs: { exerciceId: '1; DROP' } }),
    ],
    ['formule vide', doc({ type: 'math', attrs: { latex: '' } })],
    [
      'enfant interdit (liste dans paragraphe)',
      doc({ type: 'paragraph', content: [{ type: 'bulletList' }] }),
    ],
    ['racine qui n’est pas un doc', para('x')],
    ['texte vide', doc({ type: 'paragraph', content: [{ type: 'text', text: '' }] })],
    [
      'colspan absurde',
      doc({
        type: 'table',
        content: [
          { type: 'tableRow', content: [{ type: 'tableCell', attrs: { colspan: 99999 } }] },
        ],
      }),
    ],
    ['null', null],
    ['tableau', [1, 2]],
  ])('refuse : %s', (_label, d) => {
    expect(validerContenu(d).length).toBeGreaterThan(0);
  });

  it('borne la profondeur et le nombre de nœuds', () => {
    let profond: object = para('fond');
    for (let i = 0; i < 40; i++) profond = { type: 'blockquote', content: [profond] };
    expect(validerContenu(doc(profond)).length).toBeGreaterThan(0);

    const enorme = doc(...Array.from({ length: 6000 }, () => ({ type: 'paragraph' })));
    expect(validerContenu(enorme).join(' ')).toMatch(/volumineux/);
  });
});
