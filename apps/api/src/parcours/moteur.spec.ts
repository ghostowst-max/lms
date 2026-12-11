import {
  CompetenceGraphe,
  competencesLiees,
  construireParcours,
  creeUnCycle,
  decisionCours,
  evaluerMaitriseCours,
  parcoursUtilisable,
  reglagesParDefaut,
  resultatEvaluation,
  revisionSuivante,
} from './moteur';

const R = reglagesParDefaut();
const comp = (id: string, code: string, niveauOrdre: number, libelle = id): CompetenceGraphe => ({
  id,
  code,
  libelle,
  matiereId: 'm',
  niveauOrdre,
  niveauNom: `N${niveauOrdre}`,
});
const cours = (score: number | null, taux: number | null = 0.9, reponses = 5) =>
  evaluerMaitriseCours({
    score,
    lecons: { total: 2, terminees: 2 },
    competences: [{ id: 'c1', libelle: 'Équations', taux, reponses }],
    seuil: R.seuil,
    reponsesMin: R.reponsesMin,
  });

describe('maîtrise et verrouillage d’un cours', () => {
  it('40 % : le cours suivant reste verrouillé', () => {
    const m = cours(0.4);
    expect(m.maitrise).toBe(false);
    expect(m.raisons[0]?.code).toBe('SCORE_INSUFFISANT');
    const d = decisionCours({
      prerequis: [{ coursId: 'a', titre: 'A', maitrise: m.maitrise, raisons: m.raisons }],
      deblocageManuel: false,
      maitrise: false,
    });
    expect(d.statut).toBe('VERROUILLE');
    expect(d.raisons[0]?.code).toBe('PREREQUIS_NON_MAITRISE');
  });

  it('65 % : toujours verrouillé (seuil de 70 %)', () => {
    expect(cours(0.65).maitrise).toBe(false);
  });

  it('85 % avec compétences indispensables maîtrisées : débloqué', () => {
    const m = cours(0.85);
    expect(m.maitrise).toBe(true);
    expect(
      decisionCours({
        prerequis: [{ coursId: 'a', titre: 'A', maitrise: true, raisons: [] }],
        deblocageManuel: false,
        maitrise: false,
      }).statut,
    ).toBe('EN_COURS');
  });

  it('85 % mais une compétence indispensable à 55 % : reste verrouillé, raison précise', () => {
    const m = cours(0.85, 0.55);
    expect(m.maitrise).toBe(false);
    expect(m.raisons).toEqual([
      expect.objectContaining({
        code: 'COMPETENCE_NON_MAITRISEE',
        taux: 0.55,
        libelle: 'Équations',
      }),
    ]);
  });

  it('une compétence non évaluée ou avec trop peu de réponses ne compte pas comme maîtrisée', () => {
    expect(cours(0.9, null, 0).maitrise).toBe(false);
    expect(cours(0.9, 1, 1).maitrise).toBe(false);
  });

  it('sans exercice : toutes les leçons doivent être terminées', () => {
    const e = { score: null, competences: [], seuil: 0.7, reponsesMin: 3 };
    expect(evaluerMaitriseCours({ ...e, lecons: { total: 3, terminees: 2 } }).maitrise).toBe(false);
    expect(evaluerMaitriseCours({ ...e, lecons: { total: 3, terminees: 3 } }).maitrise).toBe(true);
  });

  it('un déblocage manuel lève le verrou ; sans prérequis un cours n’est jamais verrouillé', () => {
    const manquant = [{ coursId: 'a', titre: 'A', maitrise: false, raisons: [] }];
    expect(
      decisionCours({ prerequis: manquant, deblocageManuel: true, maitrise: false }).statut,
    ).toBe('EN_COURS');
    expect(decisionCours({ prerequis: [], deblocageManuel: false, maitrise: false }).statut).toBe(
      'EN_COURS',
    );
  });
});

describe('remédiation : retrouver les anciens cours', () => {
  // Fonctions (niveau 3) <- Calcul algébrique (niveau 2) <- Calcul littéral (niveau 1).
  const competences = new Map<string, CompetenceGraphe>([
    ['fonctions', comp('fonctions', 'FONC', 3, 'Fonctions')],
    ['algebre', comp('algebre', 'ALG', 2, 'Calcul algébrique')],
    ['litteral', comp('litteral', 'LIT', 1, 'Calcul littéral')],
    ['alg-old', comp('alg-old', 'ALG', 1, 'Calcul algébrique (collège)')],
    ['hors-sujet', comp('hors-sujet', 'GEO', 1, 'Géométrie')],
  ]);
  const prerequis = new Map([
    ['fonctions', ['algebre']],
    ['algebre', ['litteral']],
  ]);

  it('remonte les prérequis et l’ancien niveau de la même compétence, pas le reste', () => {
    const liees = competencesLiees('fonctions', competences, prerequis, new Map(), R);
    expect(liees.map((l) => l.competenceId).sort()).toEqual([
      'alg-old',
      'algebre',
      'fonctions',
      'litteral',
    ]);
    expect(liees.find((l) => l.competenceId === 'litteral')?.distance).toBe(2);
  });

  it('écarte un prérequis déjà maîtrisé', () => {
    const maitrise = new Map([['algebre', { taux: 0.9, reponses: 6 }]]);
    const ids = competencesLiees('fonctions', competences, prerequis, maitrise, R).map(
      (l) => l.competenceId,
    );
    expect(ids).not.toContain('algebre');
    expect(ids).not.toContain('litteral'); // atteignable seulement via « algebre »
  });

  const lecons = [
    {
      id: 'l-lit',
      titre: 'Calcul littéral',
      coursTitre: 'Maths 5e',
      niveauOrdre: 1,
      competenceIds: ['litteral'],
    },
    {
      id: 'l-geo',
      titre: 'Triangles',
      coursTitre: 'Maths 5e',
      niveauOrdre: 1,
      competenceIds: ['hors-sujet'],
    },
    {
      id: 'l-fon',
      titre: 'Fonctions',
      coursTitre: 'Maths 1re',
      niveauOrdre: 3,
      competenceIds: ['fonctions'],
    },
  ];
  const ex = (
    id: string,
    difficulte: 'FACILE' | 'MOYEN' | 'DIFFICILE',
    competenceIds: string[],
  ) => ({
    id,
    titre: id,
    difficulte,
    competenceIds,
  });
  const exercices = [
    ex('f1', 'FACILE', ['fonctions']),
    ex('f2', 'FACILE', ['fonctions']),
    ex('f3', 'FACILE', ['fonctions']),
    ex('m1', 'MOYEN', ['fonctions']),
    ex('m2', 'MOYEN', ['fonctions']),
    ex('m3', 'MOYEN', ['fonctions']),
    ex('d1', 'DIFFICILE', ['fonctions']),
    ex('d2', 'DIFFICILE', ['fonctions']),
    ex('lit1', 'FACILE', ['litteral']),
    ex('geo1', 'FACILE', ['hors-sujet']),
  ];

  it('construit cours ancien → exercices faciles/intermédiaires/difficiles → évaluation, sans hors-sujet', () => {
    const liees = competencesLiees('fonctions', competences, prerequis, new Map(), R);
    const etapes = construireParcours({
      lacuneId: 'fonctions',
      competences,
      liees,
      lecons,
      exercices,
      evites: new Set(),
    });
    const types = etapes.map((x) => x.type);
    expect(types.indexOf('COURS')).toBe(0);
    expect(types.lastIndexOf('COURS')).toBeLessThan(types.indexOf('EXERCICE'));
    expect(types.indexOf('EVALUATION')).toBeGreaterThan(types.lastIndexOf('EXERCICE'));
    // Le cours le plus fondamental (calcul littéral) passe avant celui de la lacune.
    expect(etapes.filter((x) => x.type === 'COURS').map((x) => x.leconId)).toEqual([
      'l-lit',
      'l-fon',
    ]);
    expect(etapes.some((x) => x.leconId === 'l-geo' || x.exerciceId === 'geo1')).toBe(false);
    const diffs = etapes
      .filter((x) => x.type === 'EXERCICE' && x.competenceId === 'fonctions')
      .map((x) => x.difficulte);
    expect(diffs).toEqual(['FACILE', 'FACILE', 'MOYEN', 'MOYEN', 'DIFFICILE']);
    expect(etapes.filter((x) => x.type === 'EVALUATION')).toHaveLength(3);
    expect(parcoursUtilisable(etapes)).toBe(true);
    expect(new Set(etapes.flatMap((x) => (x.exerciceId ? [x.exerciceId] : []))).size).toBe(
      etapes.filter((x) => x.exerciceId).length,
    ); // aucun exercice en double
    expect(etapes.every((x) => x.raison.length > 0)).toBe(true);
  });

  it('une nouvelle tentative évite les exercices déjà proposés', () => {
    const liees = competencesLiees('fonctions', competences, prerequis, new Map(), R);
    const premier = construireParcours({
      lacuneId: 'fonctions',
      competences,
      liees,
      lecons,
      exercices,
      evites: new Set(),
    });
    const dejaVus = new Set(premier.flatMap((x) => (x.exerciceId ? [x.exerciceId] : [])));
    const reserve = [
      ex('f4', 'FACILE', ['fonctions']),
      ex('f5', 'FACILE', ['fonctions']),
      ex('m4', 'MOYEN', ['fonctions']),
      ex('m5', 'MOYEN', ['fonctions']),
      ex('d3', 'DIFFICILE', ['fonctions']),
    ];
    const second = construireParcours({
      lacuneId: 'fonctions',
      competences,
      liees,
      lecons,
      exercices: [...exercices, ...reserve],
      evites: dejaVus,
    });
    const ids = second.flatMap((x) => (x.exerciceId ? [x.exerciceId] : []));
    // L'évaluation finale ne réutilise jamais un exercice déjà vu tant qu'il en reste de neufs.
    const evaluation = second.filter((x) => x.type === 'EVALUATION');
    expect(evaluation).toHaveLength(3);
    expect(evaluation.some((x) => x.exerciceId && dejaVus.has(x.exerciceId))).toBe(false);
    expect(ids.filter((i) => !dejaVus.has(i)).length).toBeGreaterThanOrEqual(3);
  });

  it('sans ressource associée à la compétence : pas de parcours utilisable', () => {
    const liees = competencesLiees('fonctions', competences, prerequis, new Map(), R);
    expect(
      parcoursUtilisable(
        construireParcours({
          lacuneId: 'fonctions',
          competences,
          liees,
          lecons: [],
          exercices: [],
          evites: new Set(),
        }),
      ),
    ).toBe(false);
  });
});

describe('évaluation, révisions espacées, cycles', () => {
  it('évaluation finale : réussie à partir du seuil', () => {
    expect(resultatEvaluation([1, 0.5, 0.4], 0.7).reussie).toBe(false);
    expect(resultatEvaluation([1, 0.8, 0.5], 0.7).reussie).toBe(true);
    expect(resultatEvaluation([], 0.7).reussie).toBe(false);
  });

  it('révisions à J+2, J+7, J+15, J+30 de la maîtrise initiale', () => {
    const t0 = new Date('2026-01-01T00:00:00Z');
    let faitLe = new Date(t0.getTime() + 2 * 86_400_000);
    const jours: number[] = [2];
    let rang = 0;
    for (;;) {
      const s = revisionSuivante(faitLe, rang, R.delais);
      if (!s) break;
      faitLe = s.dueLe;
      rang = s.rang;
      jours.push((s.dueLe.getTime() - t0.getTime()) / 86_400_000);
    }
    expect(jours).toEqual([2, 7, 15, 30]);
  });

  it('détecte un cycle de prérequis', () => {
    const g = new Map([
      ['b', ['a']],
      ['c', ['b']],
    ]);
    expect(creeUnCycle('a', ['c'], g)).toBe(true); // a -> c -> b -> a
    expect(creeUnCycle('c', ['a'], g)).toBe(false);
    expect(creeUnCycle('x', ['x'], g)).toBe(true);
  });
});
