import {
  construireActiviteModele,
  contenuGlisser,
  contenuQcm,
  contenuQuizChrono,
  contenuRelier,
} from './modeles-exercices';

const c = { matiere: 'Français', niveau: '6e', notion: 'La négation <b>' };
const qs = [1, 2, 3, 4].map((i) => ({
  enonce: `Question ${i} ?`,
  options: ['A', 'B', 'C', 'D'],
  bonne: i % 4,
  explication: '',
  notion: 'Négation',
}));

function lireContenu(html: string): Record<string, unknown> {
  const m = /<script type="application\/json" id="contenu-json">([\s\S]*?)<\/script>/.exec(html);
  expect(m).not.toBeNull();
  return JSON.parse(m![1]!) as Record<string, unknown>;
}

describe('activités sur modèles remplies par les données de l’IA', () => {
  it('QCM et quiz chrono : questions uniques, explication jamais vide', () => {
    for (const [f, contenu] of [
      ['qcm.html', contenuQcm(c, qs)],
      ['quiz-chrono.html', contenuQuizChrono(c, qs)],
    ] as const) {
      const html = construireActiviteModele(f, contenu);
      const lu = lireContenu(html);
      const q = lu['questions'] as { type: string; explication: string; bonne: number }[];
      expect(q).toHaveLength(4);
      expect(q.every((x) => x.type === 'unique' && x.explication.length > 0)).toBe(true);
      // Le titre contenant « < » ne peut pas fermer la balise <script>.
      expect(html).not.toContain('<b>');
    }
  });

  it('relier : une manche par niveau (2 au plus)', () => {
    const niv = (consigne: string) => ({ consigne, paires: [{ a: 'a1', b: 'b1' }] });
    const lu = lireContenu(
      construireActiviteModele(
        'relier.html',
        contenuRelier(c, { niveaux: [niv('1'), niv('2'), niv('3')] }),
      ),
    );
    expect(lu['manches']).toHaveLength(2);
  });

  it('glisser : manches « ordonner » avec les éléments dans le bon ordre', () => {
    const lu = lireContenu(
      construireActiviteModele(
        'glisser.html',
        contenuGlisser(c, {
          niveaux: [{ suites: [{ consigne: 'Range', elements: ['1', '2', '3'] }] }],
        }),
      ),
    );
    const m = lu['manches'] as { type: string; elements: string[] }[];
    expect(m[0]).toMatchObject({ type: 'ordonner', elements: ['1', '2', '3'] });
  });
});
