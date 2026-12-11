import {
  ContenuRefuse,
  controlerParcours,
  cycleDe,
  notionsHorsProgramme,
  QuestionIa,
  SortieParcours,
  verifierCalcul,
} from './controle-ia';

const q = (p: Partial<QuestionIa> = {}): QuestionIa => ({
  enonce: 'Calcule 2 + 3.',
  options: ['5', '4', '6', '7'],
  bonne: 0,
  explication: '2 + 3 = 5.',
  difficulte: 'FACILE',
  notions: ['addition'],
  ...p,
});

const sortie = (p: Partial<SortieParcours> = {}): SortieParcours => ({
  explication: {
    definition: 'Une addition.',
    explication_simple: 'On additionne.',
    methode: ['Additionne'],
    exemples: [],
    erreurs_frequentes: [],
    resume: 'Additionner.',
  },
  exercices: [
    q({ enonce: 'A1' }),
    q({ enonce: 'A2', difficulte: 'MOYEN' }),
    q({ enonce: 'A3', difficulte: 'DIFFICILE' }),
  ],
  evaluation: [q({ enonce: 'E1' }), q({ enonce: 'E2' })],
  prerequis_a_reviser: [],
  hors_programme: false,
  incertitudes: [],
  ...p,
});

const ctx = { niveauEleve: '1BAC SE', prerequis: ['Fractions'], dejaTraites: [] as string[] };

describe('cycleDe', () => {
  it('reconnaît les niveaux marocains courants', () => {
    expect(cycleDe('1BAC Sciences expérimentales')).toBe('TRONC_COMMUN_1BAC');
    expect(cycleDe('Tronc commun')).toBe('TRONC_COMMUN_1BAC');
    expect(cycleDe('CM2')).toBe('PRIMAIRE');
    expect(cycleDe('5ème')).toBe('COLLEGE');
    expect(cycleDe('6eme')).toBe('PRIMAIRE_COLLEGE');
    expect(cycleDe('Master')).toBe('INCONNU');
  });
});

describe('programme', () => {
  it('rejette une notion de niveau supérieur (accents ignorés)', () => {
    expect(notionsHorsProgramme('COLLEGE', ['Calcule la dérivée de f'])).toEqual(['derivee']);
    expect(notionsHorsProgramme('TRONC_COMMUN_1BAC', ['Calcule la dérivée de f'])).toEqual([]);
    expect(notionsHorsProgramme('TRONC_COMMUN_1BAC', ['Une intégrale'])).toEqual(['integrale']);
  });

  it('refuse toute l’explication si elle sort du programme', () => {
    const s = sortie();
    s.explication.explication_simple = 'Utilise une intégrale.';
    expect(() => controlerParcours(s, ctx)).toThrow(ContenuRefuse);
  });

  it('refuse le contenu que le modèle déclare hors programme', () => {
    expect(() => controlerParcours(sortie({ hors_programme: true }), ctx)).toThrow(
      /hors programme/,
    );
  });

  it('retire les questions hors programme mais garde le reste', () => {
    const s = sortie({
      exercices: [
        q({ enonce: 'A1' }),
        q({ enonce: 'A2', difficulte: 'MOYEN' }),
        q({ enonce: 'A3', difficulte: 'DIFFICILE' }),
        q({ enonce: 'Calcule une intégrale', difficulte: 'DIFFICILE' }),
      ],
    });
    const r = controlerParcours(s, ctx);
    expect(r.exercices).toHaveLength(3);
    expect(r.rapport.rejets[0]).toMatch(/hors programme/);
  });
});

describe('calculs déterministes', () => {
  it('accepte un calcul cohérent', () => {
    expect(verifierCalcul(q({ calcul: '2+3', resultat_calcul: 5 }))).toBeNull();
  });
  it('rejette un résultat annoncé faux', () => {
    expect(verifierCalcul(q({ calcul: '2+3', resultat_calcul: 6 }))).toMatch(/différent/);
  });
  it('rejette une bonne proposition qui ne vaut pas le calcul', () => {
    expect(verifierCalcul(q({ calcul: '2+4', options: ['5', '6', '7', '8'], bonne: 0 }))).toMatch(
      /bonne proposition/,
    );
  });
  it('rejette deux propositions justes', () => {
    expect(verifierCalcul(q({ calcul: '2+3', options: ['5', '5,0', '6', '7'], bonne: 0 }))).toMatch(
      /plusieurs/,
    );
  });
  it('rejette une expression illisible', () => {
    expect(verifierCalcul(q({ calcul: 'abc((' }))).toMatch(/non évaluable/);
  });
  it('gère la virgule décimale', () => {
    expect(
      verifierCalcul(
        q({ calcul: '1,5*2', options: ['3', '2', '4', '5'], bonne: 0, resultat_calcul: 3 }),
      ),
    ).toBeNull();
  });
});

describe('contrôle global', () => {
  it('exclut les énoncés déjà traités par l’élève', () => {
    const trois = sortie({
      evaluation: [q({ enonce: 'E1' }), q({ enonce: 'E2' }), q({ enonce: 'E3' })],
    });
    const r = controlerParcours(trois, { ...ctx, dejaTraites: ['E1'] });
    expect(r.evaluation.map((x) => x.enonce)).toEqual(['E2', 'E3']);
  });
  it('refuse un contenu trop pauvre après filtrage', () => {
    expect(() => controlerParcours(sortie(), { ...ctx, dejaTraites: ['E1', 'E2'] })).toThrow(
      ContenuRefuse,
    );
  });
  it('signale un prérequis inventé et un niveau non reconnu', () => {
    const r = controlerParcours(sortie({ prerequis_a_reviser: ['Fractions', 'Topologie'] }), {
      ...ctx,
      niveauEleve: 'Master',
    });
    expect(r.rapport.programme).toBe('NON_VERIFIE');
    expect(r.rapport.avertissements.join(' ')).toMatch(/Topologie/);
  });
});
