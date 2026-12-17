import {
  devoilerVideo,
  DOC_VIDE,
  estCahier,
  exercicesIncrustes,
  idYoutube,
  NoeudDoc,
  pagesDuContenu,
  validerContenu,
  voilerVideos,
} from '@lms/shared';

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

describe('Videos YouTube (bloc video)', () => {
  it("reconnait l'identifiant dans les formes de lien courantes", () => {
    for (const l of [
      'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
      'youtube.com/watch?v=aqz-KE-bpKQ&t=30s',
      'https://youtu.be/aqz-KE-bpKQ?si=abc',
      'https://m.youtube.com/shorts/aqz-KE-bpKQ',
      'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ',
      'aqz-KE-bpKQ',
    ])
      expect(idYoutube(l)).toBe('aqz-KE-bpKQ');
    for (const l of [
      'https://vimeo.com/123',
      'https://evil.com/watch?v=aqz-KE-bpKQ',
      'bonjour',
      '',
    ])
      expect(idYoutube(l)).toBeNull();
  });

  it("n'accepte qu'un identifiant de 11 caracteres, jamais une URL", () => {
    expect(
      validerContenu(doc({ type: 'video', attrs: { youtubeId: 'aqz-KE-bpKQ', titre: 'T' } })),
    ).toEqual([]);
    expect(
      validerContenu(doc({ type: 'video', attrs: { youtubeId: 'https://youtu.be/x' } })),
    ).not.toEqual([]);
    expect(
      validerContenu(doc({ type: 'video', attrs: { youtubeId: 'aqz-KE-bpKQ"><x' } })),
    ).not.toEqual([]);
  });
});

describe('Brouillage des identifiants video pour les eleves', () => {
  it("n'envoie plus l'identifiant en clair et se decode avec la bonne lecon seulement", () => {
    const d = doc(para('Intro'), {
      type: 'video',
      attrs: { youtubeId: 'aqz-KE-bpKQ', titre: 'T' },
    });
    const voile = voilerVideos(d as NoeudDoc, 'lecon-1');
    const json = JSON.stringify(voile);
    expect(json).not.toContain('aqz-KE-bpKQ');
    expect(json).not.toContain('youtubeId');
    const v = (voile.content?.[1]?.attrs?.['v'] ?? '') as string;
    expect(devoilerVideo(v, 'lecon-1')).toBe('aqz-KE-bpKQ');
    expect(devoilerVideo(v, 'lecon-2')).toBeNull();
    expect(devoilerVideo('pas-du-base64!!', 'lecon-1')).toBeNull();
  });
});

describe('leçon « cahier » (sauts de page)', () => {
  const cahier = doc(
    para('Page 1'),
    { type: 'saut' },
    para('Page 2'),
    para('Suite'),
    {
      type: 'saut',
    },
    para('Page 3'),
  );

  it('accepte un saut de page à la racine et le refuse ailleurs', () => {
    expect(validerContenu(cahier)).toEqual([]);
    const dedans = doc({ type: 'blockquote', content: [{ type: 'saut' }] });
    expect(validerContenu(dedans)).not.toEqual([]);
  });

  it('découpe le contenu en pages et ignore les pages vides', () => {
    const pages = pagesDuContenu(cahier as NoeudDoc);
    expect(pages.map((p) => p.length)).toEqual([1, 2, 1]);
    const vides = doc({ type: 'saut' }, para('Seule'), { type: 'saut' });
    expect(pagesDuContenu(vides as NoeudDoc)).toHaveLength(1);
  });

  it('n’est un cahier que s’il y a au moins deux pages', () => {
    expect(estCahier(cahier as NoeudDoc)).toBe(true);
    expect(estCahier(doc(para('Seule')) as NoeudDoc)).toBe(false);
    expect(estCahier(doc({ type: 'saut' }, para('Seule')) as NoeudDoc)).toBe(false);
  });
});
