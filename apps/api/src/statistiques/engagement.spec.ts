import { calculerEngagement, DonneesEngagement, niveauEngagement } from './engagement';

const base: DonneesEngagement = {
  jours: 28,
  joursActifs: 0,
  tempsSec: 0,
  leconsTotal: 10,
  leconsTerminees: 0,
  leconsCommencees: 0,
  videosTotal: 4,
  videosTerminees: 0,
  videosCommencees: 0,
  pratique: 0,
  devoirsClos: 2,
  devoirsRendus: 0,
  connexions: 0,
};

describe('engagement', () => {
  it('élève absent : score 0, décroché', () => {
    const e = calculerEngagement(base);
    expect(e.score).toBe(0);
    expect(e.niveau).toBe('DECROCHE');
    expect(e.composantes).toHaveLength(7);
  });

  it('tous les objectifs atteints : 100', () => {
    const e = calculerEngagement({
      ...base,
      joursActifs: 12, // 3 / semaine x 4
      tempsSec: 240 * 60, // 60 min / semaine x 4
      leconsTerminees: 10,
      videosTerminees: 4,
      pratique: 20,
      devoirsRendus: 2,
      connexions: 8,
    });
    expect(e.score).toBe(100);
    expect(e.niveau).toBe('TRES_ENGAGE');
  });

  it('ne dépasse jamais 1 par composante (beaucoup de temps ne compense pas tout)', () => {
    const e = calculerEngagement({ ...base, tempsSec: 100 * 3600 });
    expect(e.composantes.find((c) => c.cle === 'temps')?.valeur).toBe(1);
    expect(e.score).toBe(20); // seul le poids « temps » (20 / 100)
  });

  it('composantes sans objet retirées et poids renormalisés', () => {
    const e = calculerEngagement({
      ...base,
      leconsTotal: 0,
      videosTotal: 0,
      devoirsClos: 0,
      tempsSec: 240 * 60,
    });
    expect(e.composantes.map((c) => c.cle)).toEqual([
      'regularite',
      'temps',
      'pratique',
      'connexions',
    ]);
    // temps (20) sur 20 + 20 + 15 + 10 = 65 -> 31 %
    expect(e.score).toBe(31);
  });

  it('une leçon commencée compte pour moitié', () => {
    const e = calculerEngagement({ ...base, leconsCommencees: 4 });
    expect(e.composantes.find((c) => c.cle === 'lecons')?.valeur).toBeCloseTo(0.2);
  });

  it('seuils des niveaux', () => {
    expect(niveauEngagement(70)).toBe('TRES_ENGAGE');
    expect(niveauEngagement(69)).toBe('ENGAGE');
    expect(niveauEngagement(45)).toBe('ENGAGE');
    expect(niveauEngagement(44)).toBe('PEU_ENGAGE');
    expect(niveauEngagement(25)).toBe('PEU_ENGAGE');
    expect(niveauEngagement(24)).toBe('DECROCHE');
  });
});
