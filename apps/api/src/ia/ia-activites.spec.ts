import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  appliquerPaletteHtml,
  DEFINITIONS_MODELES_JEU,
  groupeNiveau,
  injecterDonneesModele,
  MODELES_JEU,
  modelesExercicePourGroupe,
  modelesJeuPourGroupe,
  validerDonneesJeu,
} from '@lms/shared';

const dossier = join(process.cwd(), '..', '..', 'jeux');

describe('modèles de jeux', () => {
  it('range les niveaux par groupes de deux', () => {
    expect(groupeNiveau('CP')).toBe('CP-CE1');
    expect(groupeNiveau('CE1')).toBe('CP-CE1');
    expect(groupeNiveau('CE2')).toBe('CE2-CM1');
    expect(groupeNiveau('CM1')).toBe('CE2-CM1');
    expect(groupeNiveau('CM2')).toBe('CM2-6E');
    expect(groupeNiveau('6ème')).toBe('CM2-6E');
    expect(groupeNiveau('6eme')).toBe('CM2-6E');
    expect(groupeNiveau('5ème')).toBeNull();
  });

  it('range les modèles par niveau : CP-CE1 exercices colorés, CE2-CM1 jeux, CM2-6e hibou', () => {
    expect(modelesJeuPourGroupe('CP-CE1')).toEqual([]);
    expect(modelesExercicePourGroupe(['choix-unique'], 'CP-CE1')).toHaveLength(1);
    expect(modelesJeuPourGroupe('CE2-CM1')).toEqual([
      'peche-aux-mots',
      'course-jungle',
      'combat-dinos',
      'morpion-galactique',
    ]);
    expect(modelesExercicePourGroupe(['choix-unique'], 'CE2-CM1')).toEqual([]);
    expect(modelesJeuPourGroupe('CM2-6E')).toEqual([
      'quiz',
      'classer',
      'ordre',
      'associer',
      'trous',
      'evasion-manoir',
    ]);
    expect(modelesExercicePourGroupe(['choix-unique'], 'CM2-6E')).toEqual([]);
    expect(modelesJeuPourGroupe(null)).toHaveLength(MODELES_JEU.length);
  });

  it('chaque modèle HTML accepte l’injection de données', () => {
    for (const m of MODELES_JEU) {
      const def = DEFINITIONS_MODELES_JEU[m];
      const html = readFileSync(join(dossier, def.fichier), 'utf8');
      const sortie = injecterDonneesModele(html, def.mode, { titre: 'Essai </script><b>' });
      expect(sortie).toContain('Essai \\u003c/script>');
      expect(sortie.length).toBeGreaterThan(1000);
    }
  });

  it('valide et refuse des données', () => {
    const ok = validerDonneesJeu('quiz', {
      titre: 'Les états de l’eau',
      questions: [{ type: 'unique', question: 'Q ?', choix: ['A', 'B'], bonne: 1 }],
    });
    expect(ok.ok).toBe(true);
    const ko = validerDonneesJeu('quiz', {
      titre: 'x',
      questions: [{ type: 'unique', question: 'Q ?', choix: ['A', 'B'], bonne: 5 }],
    });
    expect(ko.ok).toBe(false);
    const jungle = validerDonneesJeu('course-jungle', {
      titre: ['La course', 'dans la jungle'],
      sousTitre: 'a ou à ?',
      choix: ['a', 'à'],
      astuce: 'Essaie avec « avait » !',
      questions: Array.from({ length: 6 }, () => ({ phrase: 'Il ___ faim.', reponse: 'a' })),
    });
    expect(jungle.ok).toBe(true);
  });

  it('remplace les couleurs par celles de la palette, sans toucher aux neutres, au rouge ni au vert', () => {
    const html =
      '<style>a{color:#7048e8;background:#ffffff;border:1px solid #c92a2a;fill:#2f9e44;stroke:rgba(112,72,232,.5)}</style>';
    expect(appliquerPaletteHtml(html, 'original')).toBe(html);
    expect(appliquerPaletteHtml(html, undefined)).toBe(html);
    const ocean = appliquerPaletteHtml(html, 'ocean');
    expect(ocean).not.toContain('#7048e8');
    expect(ocean).not.toContain('112,72,232');
    expect(ocean).toContain('#ffffff');
    expect(ocean).toContain('#c92a2a');
    expect(ocean).toContain('#2f9e44');
    expect(appliquerPaletteHtml(html, 'ardoise')).not.toBe(ocean);
  });
});
