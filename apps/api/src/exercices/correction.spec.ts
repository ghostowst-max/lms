import type { ContenuExercice, ReponseExercice } from '@lms/shared';
import { corriger, idsTrous, normaliser } from './correction';
import { equivalent, parse } from './math-expr';

const opts = [
  { id: 'a', texte: 'A' },
  { id: 'b', texte: 'B' },
  { id: 'c', texte: 'C' },
  { id: 'd', texte: 'D' },
];

describe('normaliser', () => {
  it('ignore casse, accents et espaces multiples', () => {
    expect(normaliser('  Été   Chaud ')).toBe('ete chaud');
    expect(normaliser('Été', true)).toBe('Ete');
  });
});

describe('QCM', () => {
  const unique: ContenuExercice = { type: 'QCM_UNIQUE', options: opts, bonne: 'b' };
  it('réponse unique', () => {
    expect(corriger(unique, { type: 'QCM_UNIQUE', choix: 'b' }).statut).toBe('CORRECT');
    expect(corriger(unique, { type: 'QCM_UNIQUE', choix: 'a' }).statut).toBe('INCORRECT');
    expect(corriger(unique, { type: 'QCM_UNIQUE', choix: 'inconnu' }).statut).toBe('INCORRECT');
  });

  const multi: ContenuExercice = { type: 'QCM_MULTIPLE', options: opts, bonnes: ['a', 'c'] };
  const m = (choix: string[]) => corriger(multi, { type: 'QCM_MULTIPLE', choix });
  it('réponse multiple : exact, partiel, pénalité, vide', () => {
    expect(m(['a', 'c']).statut).toBe('CORRECT');
    expect(m(['c', 'a']).statut).toBe('CORRECT'); // l'ordre ne compte pas
    expect(m(['a'])).toMatchObject({ statut: 'PARTIEL', score: 0.5 });
    expect(m(['a', 'c', 'd']).score).toBe(0.5); // une fausse case annule une bonne
    expect(m(['a', 'b', 'd']).statut).toBe('INCORRECT'); // jamais négatif
    expect(m([]).statut).toBe('INCORRECT');
    expect(m(['a', 'a', 'c']).statut).toBe('CORRECT'); // doublons sans effet
  });
});

describe('vrai/faux', () => {
  const c: ContenuExercice = { type: 'VRAI_FAUX', reponse: false };
  it('corrige', () => {
    expect(corriger(c, { type: 'VRAI_FAUX', valeur: false }).statut).toBe('CORRECT');
    expect(corriger(c, { type: 'VRAI_FAUX', valeur: true }).statut).toBe('INCORRECT');
  });
});

describe('texte à trous', () => {
  const c: ContenuExercice = {
    type: 'TEXTE_A_TROUS',
    texte: 'La [[t1]] tourne autour du [[t2]].',
    trous: [
      { id: 't1', acceptees: ['Terre'], sensibleCasse: false },
      { id: 't2', acceptees: ['Soleil', 'soleil levant'], sensibleCasse: true },
    ],
  };
  const t = (trous: Record<string, string>) => corriger(c, { type: 'TEXTE_A_TROUS', trous });
  it('extrait les identifiants de trous', () => {
    expect(idsTrous(c.type === 'TEXTE_A_TROUS' ? c.texte : '')).toEqual(['t1', 't2']);
  });
  it('tolérance accents/casse, sensibilité par trou, partiel, trou manquant', () => {
    expect(t({ t1: ' terre ', t2: 'Soleil' }).statut).toBe('CORRECT');
    expect(t({ t1: 'TERRE', t2: 'soleil' })).toMatchObject({ statut: 'PARTIEL', score: 0.5 });
    expect(t({ t1: 'Lune' }).statut).toBe('INCORRECT');
    expect(t({}).statut).toBe('INCORRECT');
  });
});

describe('association / glisser-déposer / classement', () => {
  it('association', () => {
    const c: ContenuExercice = {
      type: 'ASSOCIATION',
      paires: [
        { id: 'p1', gauche: 'France', droite: 'Paris' },
        { id: 'p2', gauche: 'Italie', droite: 'Rome' },
      ],
    };
    expect(corriger(c, { type: 'ASSOCIATION', liens: { p1: 'p1', p2: 'p2' } }).statut).toBe(
      'CORRECT',
    );
    expect(corriger(c, { type: 'ASSOCIATION', liens: { p1: 'p2', p2: 'p1' } }).statut).toBe(
      'INCORRECT',
    );
    expect(corriger(c, { type: 'ASSOCIATION', liens: { p1: 'p1' } }).score).toBe(0.5);
  });

  it('glisser-déposer', () => {
    const c: ContenuExercice = {
      type: 'GLISSER_DEPOSER',
      zones: [
        { id: 'z1', texte: 'Pair' },
        { id: 'z2', texte: 'Impair' },
      ],
      elements: [
        { id: 'e2', texte: '2', zoneId: 'z1' },
        { id: 'e3', texte: '3', zoneId: 'z2' },
      ],
    };
    expect(
      corriger(c, { type: 'GLISSER_DEPOSER', placements: { e2: 'z1', e3: 'z2' } }).statut,
    ).toBe('CORRECT');
    expect(
      corriger(c, { type: 'GLISSER_DEPOSER', placements: { e2: 'z1', e3: 'z1' } }).statut,
    ).toBe('PARTIEL');
    expect(corriger(c, { type: 'GLISSER_DEPOSER', placements: {} }).statut).toBe('INCORRECT');
  });

  it('classement : ordre exact, partiel, doublons et longueur invalides', () => {
    const c: ContenuExercice = {
      type: 'CLASSEMENT',
      elements: [
        { id: 'x', texte: '1' },
        { id: 'y', texte: '2' },
        { id: 'z', texte: '3' },
      ],
    };
    const r = (ordre: string[]) => corriger(c, { type: 'CLASSEMENT', ordre });
    expect(r(['x', 'y', 'z']).statut).toBe('CORRECT');
    expect(r(['x', 'z', 'y'])).toMatchObject({ statut: 'PARTIEL' });
    expect(r(['x', 'x', 'x']).statut).toBe('INCORRECT');
    expect(r(['x', 'y']).statut).toBe('INCORRECT');
    expect(r([]).statut).toBe('INCORRECT');
  });
});

describe('réponse courte', () => {
  const texte: ContenuExercice = {
    type: 'REPONSE_COURTE',
    acceptees: ['Paris'],
    sensibleCasse: false,
  };
  const num: ContenuExercice = {
    type: 'REPONSE_COURTE',
    acceptees: [],
    sensibleCasse: false,
    numerique: { valeur: 3.14, tolerance: 0.01 },
  };
  it('texte', () => {
    expect(corriger(texte, { type: 'REPONSE_COURTE', texte: ' paris ' }).statut).toBe('CORRECT');
    expect(corriger(texte, { type: 'REPONSE_COURTE', texte: 'Lyon' }).statut).toBe('INCORRECT');
    expect(corriger(texte, { type: 'REPONSE_COURTE', texte: '' }).statut).toBe('INCORRECT');
  });
  it('numérique avec virgule et tolérance', () => {
    expect(corriger(num, { type: 'REPONSE_COURTE', texte: '3,14' }).statut).toBe('CORRECT');
    expect(corriger(num, { type: 'REPONSE_COURTE', texte: '3.145' }).statut).toBe('CORRECT');
    expect(corriger(num, { type: 'REPONSE_COURTE', texte: '3.2' }).statut).toBe('INCORRECT');
    expect(corriger(num, { type: 'REPONSE_COURTE', texte: 'trois' }).statut).toBe('INCORRECT');
  });
});

describe('question ouverte', () => {
  it('reste en attente de correction, score nul', () => {
    const c: ContenuExercice = { type: 'OUVERTE', criteres: [] };
    expect(corriger(c, { type: 'OUVERTE', texte: 'Ma réponse' })).toEqual({
      statut: 'EN_ATTENTE',
      score: 0,
    });
  });
});

describe('mathématiques', () => {
  const eq = (attendue: string, formule: string, variables = ['x']) =>
    corriger(
      { type: 'MATHS', attendue, mode: 'EQUIVALENT', variables, tolerance: 1e-9 },
      { type: 'MATHS', formule },
    ).statut;

  it('formes équivalentes acceptées', () => {
    expect(eq('2*(x+1)', '2x+2')).toBe('CORRECT');
    expect(eq('x^2-1', '(x-1)(x+1)')).toBe('CORRECT');
    expect(eq('x^2', 'x*x')).toBe('CORRECT');
    expect(eq('1/2*x', '0,5x')).toBe('CORRECT');
    expect(eq('-x^2', '-(x^2)')).toBe('CORRECT');
    expect(eq('2^3^2', '512', [])).toBe('CORRECT'); // puissance associative à droite
  });
  it('formes différentes refusées', () => {
    expect(eq('2*(x+1)', '2x+1')).toBe('INCORRECT');
    expect(eq('x^2', '2x')).toBe('INCORRECT');
    expect(eq('(-x)^2', '-x^2')).toBe('INCORRECT');
  });
  it('variable non autorisée ou saisie illisible = incorrect, sans exception', () => {
    expect(eq('x+1', 'y+1')).toBe('INCORRECT');
    expect(eq('x+1', '((x+1')).toBe('INCORRECT');
    expect(eq('x+1', 'x+1; drop')).toBe('INCORRECT');
    expect(eq('x+1', '')).toBe('INCORRECT');
    expect(eq('x+1', 'x'.repeat(500))).toBe('INCORRECT');
  });
  it('mode VALEUR avec tolérance', () => {
    const c: ContenuExercice = {
      type: 'MATHS',
      attendue: '1/3',
      mode: 'VALEUR',
      variables: [],
      tolerance: 0.001,
    };
    expect(corriger(c, { type: 'MATHS', formule: '0,333' }).statut).toBe('CORRECT');
    expect(corriger(c, { type: 'MATHS', formule: '0.3' }).statut).toBe('INCORRECT');
    expect(corriger(c, { type: 'MATHS', formule: '2/6' }).statut).toBe('CORRECT');
  });
  it('fonctions et constantes', () => {
    expect(eq('sqrt(x^2)', 'abs(x)')).toBe('CORRECT');
    expect(eq('2*pi', '2pi', [])).toBe('CORRECT');
  });
  it("domaines différents : sqrt(x) n'est pas |x|", () => {
    expect(eq('sqrt(x)^2', 'x')).toBe('INCORRECT'); // indéfini pour x<0 d'un seul côté
  });
  it("profondeur d'imbrication bornée", () => {
    expect(() => parse('('.repeat(100) + '1' + ')'.repeat(100))).toThrow();
    expect(equivalent('1+1', '2', [], 1e-9)).toBe(true);
  });
});

describe('type de réponse incohérent', () => {
  it('est incorrect sans exception', () => {
    const c: ContenuExercice = { type: 'VRAI_FAUX', reponse: true };
    const r: ReponseExercice = { type: 'QCM_UNIQUE', choix: 'a' };
    expect(corriger(c, r).statut).toBe('INCORRECT');
  });
});
