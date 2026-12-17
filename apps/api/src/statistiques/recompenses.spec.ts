import { calculerRecompenses, seriesDeJours, TotauxEleve } from './recompenses';

const zero: TotauxEleve = {
  lecons: 0,
  videos: 0,
  exercices: 0,
  activites: 0,
  devoirs: 0,
  serie: 0,
  temps: 0,
};

describe('recompenses', () => {
  it('commence au niveau 1 sans médaille', () => {
    const r = calculerRecompenses(zero);
    expect(r).toMatchObject({ points: 0, niveau: 1, seuilNiveau: 0, seuilSuivant: 100 });
    expect(r.medailles.every((m) => m.palier === 0)).toBe(true);
    expect(r.medailles.find((m) => m.cle === 'exercices')?.prochain).toBe(5);
  });

  it('monte de palier et de niveau avec les totaux', () => {
    const r = calculerRecompenses({ ...zero, lecons: 5, exercices: 60, serie: 3 });
    expect(r.medailles.find((m) => m.cle === 'lecons')).toMatchObject({ palier: 2, prochain: 15 });
    expect(r.medailles.find((m) => m.cle === 'exercices')).toMatchObject({
      palier: 3,
      prochain: null,
    });
    expect(r.medailles.find((m) => m.cle === 'serie')?.palier).toBe(1);
    expect(r).toMatchObject({ points: 700, niveau: 4, seuilSuivant: 900 });
  });

  it('compte les jours d’affilée', () => {
    const jours = ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-07', '2026-03-08'];
    expect(seriesDeJours(jours, '2026-03-09')).toEqual({ actuelle: 2, record: 3 });
    expect(seriesDeJours(jours, '2026-03-11')).toEqual({ actuelle: 0, record: 3 });
    expect(seriesDeJours([], '2026-03-11')).toEqual({ actuelle: 0, record: 0 });
  });
});
