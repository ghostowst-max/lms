import { readFileSync } from 'fs';
import { join } from 'path';
import { injecterDonnees } from './ia-cours.service';

describe('injection des données de l’IA dans un gabarit de jeu', () => {
  const gabarit = '<script>const DONNEES = /*__DONNEES_IA__*/null;</script>';

  it('les données restent un littéral JSON : impossible de fermer le <script>', () => {
    const html = injecterDonnees(gabarit, {
      titre: '</script><script>alert(1)</script>',
      consigne: `a${String.fromCharCode(0x2028)}b`,
    });
    expect(html.match(/<\/script>/gi)).toHaveLength(1); // seulement celle du gabarit
    expect(html).toContain('\\u003c/script>');
    expect(html).not.toContain(String.fromCharCode(0x2028));
    const json = html.slice(html.indexOf('= ') + 2, html.lastIndexOf(';'));
    expect(JSON.parse(json)).toEqual({
      titre: '</script><script>alert(1)</script>',
      consigne: `a${String.fromCharCode(0x2028)}b`,
    });
  });

  it('les six gabarits livrés contiennent la marque de données', () => {
    for (const f of [
      'fusee-quiz',
      'peche-quiz',
      'marmottes-quiz',
      'cartes-paires',
      'mare-suites',
      'chenille-suites',
    ]) {
      const g = readFileSync(join(__dirname, '..', '..', 'prisma', 'jeux-ia', `${f}.html`), 'utf8');
      expect(() => injecterDonnees(g, { titre: 'T', niveaux: [] })).not.toThrow();
    }
  });

  it('un gabarit sans marque est refusé', () => {
    expect(() => injecterDonnees('<html></html>', {})).toThrow();
  });
});
