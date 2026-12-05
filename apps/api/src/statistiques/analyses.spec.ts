import {
  comparer,
  evolution,
  heureLocale,
  lundi,
  maitriseCompetences,
  repartitionNotes,
  regularite,
  retention,
  risqueDecrochage,
  semaines,
  tendance,
} from './analyses';

const d = (iso: string) => new Date(iso);

describe('maîtrise par compétence', () => {
  it('le récent pèse plus ; niveaux acquis / en cours / non acquis', () => {
    const m = maitriseCompetences([
      { competenceId: 'a', score: 0, date: d('2026-11-01') },
      { competenceId: 'a', score: 1, date: d('2026-11-20') },
      { competenceId: 'a', score: 1, date: d('2026-11-21') },
      { competenceId: 'b', score: 0.2, date: d('2026-11-21') },
    ]);
    expect(m.get('a')!.maitrise).toBeGreaterThan(0.6);
    expect(m.get('a')!.reponses).toBe(3);
    expect(m.get('b')!.niveau).toBe('NON_ACQUIS');
  });
});

describe('évolution par semaine et tendance', () => {
  it('semaines = lundis, la plus ancienne d’abord', () => {
    expect(lundi(d('2026-12-06T10:00:00Z'))).toBe('2026-11-30'); // dimanche → lundi précédent
    expect(semaines(d('2026-12-04T12:00:00Z'), 3)).toEqual([
      '2026-11-16',
      '2026-11-23',
      '2026-11-30',
    ]);
  });
  it('réussite et notes regroupées par semaine', () => {
    const e = evolution(
      [
        { score: 1, date: d('2026-11-24') },
        { score: 0, date: d('2026-11-25') },
        { score: 1, date: d('2026-12-01') },
      ],
      [{ note20: 14, date: d('2026-12-02') }],
      ['2026-11-23', '2026-11-30'],
    );
    expect(e).toEqual([
      { semaine: '2026-11-23', reussite: 0.5, reponses: 2, note20: null },
      { semaine: '2026-11-30', reussite: 1, reponses: 1, note20: 14 },
    ]);
  });
  it('tendance : hausse, baisse, stable, ou inconnue sous 3 semaines', () => {
    expect(tendance([0.4, null, 0.5, 0.6, 0.7]).sens).toBe('HAUSSE');
    expect(tendance([0.8, 0.7, 0.6]).sens).toBe('BAISSE');
    expect(tendance([0.6, 0.61, 0.6]).sens).toBe('STABLE');
    expect(tendance([0.6, null, 0.9]).sens).toBeNull();
  });
});

describe('position par rapport à la classe', () => {
  it('au-dessus, dans la moyenne, en dessous de la médiane', () => {
    const classe = [100, 200, 300, 400, 500];
    expect(comparer(600, classe).position).toBe('AU_DESSUS');
    expect(comparer(320, classe).position).toBe('DANS');
    expect(comparer(100, classe)).toEqual({ eleve: 100, mediane: 300, position: 'EN_DESSOUS' });
    expect(comparer(null, classe).position).toBeNull();
  });
});

describe('répartition des notes', () => {
  it('tranches de 5 points et part au-dessus de 10', () => {
    expect(repartitionNotes([4, 5, 9.5, 12, 20, 18])).toEqual({
      tranches: [1, 2, 1, 2],
      auDessus10: 0.5,
    });
    expect(repartitionNotes([]).auDessus10).toBeNull();
  });
});

describe('régularité', () => {
  it('jours actifs, plus longue série, série en cours, heures locales', () => {
    const r = regularite(
      [
        { jour: '2026-12-01', sec: 600 },
        { jour: '2026-12-02', sec: 600 },
        { jour: '2026-12-03', sec: 300 },
      ],
      [d('2026-11-29T16:30:00Z'), d('2026-12-03T08:10:00Z')],
      d('2026-12-04T12:00:00Z'),
      7,
      'Africa/Casablanca',
    );
    expect(r.joursActifs).toBe(4);
    expect(r.plusLongueSerie).toBe(3);
    expect(r.serieActuelle).toBe(3); // rien aujourd'hui : la série d'hier compte encore
    expect(r.heures[17]).toBe(1); // 16 h 30 UTC = 17 h 30 à Casablanca (UTC+1)
    expect(heureLocale(d('2026-12-03T08:10:00Z'), 'Africa/Casablanca').jourSemaine).toBe(3);
  });
});

describe('rétention des vidéos et risque de décrochage', () => {
  it('élèves encore présents à 25, 50, 75 et 100 %', () => {
    expect(retention([0.1, 0.3, 0.6, 0.95, 1])).toEqual([
      { seuil: 25, eleves: 4 },
      { seuil: 50, eleves: 3 },
      { seuil: 75, eleves: 2 },
      { seuil: 100, eleves: 2 },
    ]);
  });
  it('risque élevé : inactif, réussite faible et en baisse, devoirs manquants', () => {
    const r = risqueDecrochage({
      joursInactif: 20,
      reussite: 0.3,
      pente: -0.1,
      devoirsClos: 2,
      devoirsNonRendus: 2,
    });
    expect(r.niveau).toBe('ELEVE');
    expect(r.raisons[0]).toBe('INACTIVITE');
    expect(r.raisons).toEqual(expect.arrayContaining(['REUSSITE', 'BAISSE', 'DEVOIRS']));
  });
  it('risque faible : élève régulier qui réussit ; composantes sans objet retirées', () => {
    const r = risqueDecrochage({
      joursInactif: 1,
      reussite: 0.9,
      pente: null,
      devoirsClos: 0,
      devoirsNonRendus: 0,
    });
    expect(r).toEqual({ score: 0, niveau: 'FAIBLE', raisons: [] });
  });
});
