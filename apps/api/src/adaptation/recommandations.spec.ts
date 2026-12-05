import {
  CandidatExercice,
  CandidatLecon,
  pertinence,
  recommander,
  REGLES_RECO,
} from './recommandations';

const lecon = (o: Partial<CandidatLecon>): CandidatLecon => ({
  id: 'l',
  coursId: 'c',
  coursTitre: 'Maths CE1',
  titre: 'Cours',
  chapitre: 'Chapitre',
  matiere: 'Mathématiques',
  notions: [],
  terminee: false,
  ...o,
});
const exo = (o: Partial<CandidatExercice>): CandidatExercice => ({
  id: 'e',
  titre: 'Exercice',
  tags: [],
  matiere: 'Mathématiques',
  leconId: null,
  coursTitre: null,
  dernier: null,
  ...o,
});
const NOTION = { notion: 'Les nombres pairs et impairs', matiere: 'Mathématiques' };

describe('pertinence d’un contenu pour une notion', () => {
  it('étiquette notion: identique > titre identique > inclusion > mots communs', () => {
    expect(pertinence('Le sujet', ['x'], ['le sujet'])).toBe(1);
    expect(pertinence('Le sujet du verbe', ['Le Sujet du Verbe'])).toBe(0.9);
    expect(pertinence('Accord du participe passé', ['Révisions : accord du participe passe'])).toBe(
      0.8,
    );
    // « nombre pair » / « nombres pairs », accents et petits mots ignorés
    expect(pertinence(NOTION.notion, ['Reconnaître un nombre pair'])).toBeGreaterThanOrEqual(
      REGLES_RECO.seuil,
    );
    expect(pertinence(NOTION.notion, ['La soustraction'])).toBe(0);
    expect(pertinence('Le sujet et le verbe', ['L’impératif des verbes du 1er groupe'])).toBe(0);
    // un titre générique (« Cours ») ne rapproche pas deux notions différentes
    expect(pertinence('Cours — Le cube et le pavé', ['Cours', 'Calculer une addition'])).toBe(0);
  });
});

describe('recommandations pour une notion', () => {
  it('une leçon par chapitre (Cours avant Exercices), matière respectée', () => {
    const r = recommander(
      NOTION,
      [
        // l'unité « Exercices » a les étiquettes notion: (plus pertinente) mais on revoit le cours
        lecon({
          id: 'ex',
          titre: 'Exercices',
          chapitre: 'Les nombres pairs et impairs',
          notions: ['Les nombres pairs et impairs'],
        }),
        lecon({ id: 'co', titre: 'Cours', chapitre: 'Les nombres pairs et impairs' }),
        lecon({ id: 'fr', titre: 'Les nombres pairs et impairs', matiere: 'Français' }),
      ],
      [],
      [],
    );
    expect(r.contenus.map((c) => c.id)).toEqual(['co']);
    expect(r.contenus[0]!.titre).toBe('Les nombres pairs et impairs'); // titre du chapitre
  });

  it('exercices : jamais faits ou ratés avant ceux déjà réussis, au plus 3, sans doublon', () => {
    const tags = ['notion:Les nombres pairs et impairs'];
    const r = recommander(
      NOTION,
      [],
      [
        exo({ id: 'ok', tags, dernier: 'CORRECT' }),
        exo({ id: 'rate', tags, dernier: 'INCORRECT' }),
        exo({ id: 'neuf', tags, leconId: 'l1' }),
        exo({ id: 'neuf', tags }), // même exercice en entraînement libre
        exo({ id: 'n2', titre: 'Nombres pairs et impairs — Q2' }),
        exo({ id: 'hs', titre: 'Les fractions' }),
      ],
      [],
    );
    expect(r.contenus.map((c) => c.id)).toEqual(['neuf', 'n2', 'rate']);
    expect(r.contenus[0]!.leconId).toBeNull(); // la version d'entraînement libre l'emporte
  });

  it('rien de pertinent : liste vide', () => {
    expect(recommander(NOTION, [lecon({ chapitre: 'Géométrie' })], [], []).contenus).toEqual([]);
  });
});
