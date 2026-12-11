import { meilleuresCompetences, mots, prerequisProbables, proximite } from './similarite';

const c = (id: string, libelle: string, niveauOrdre: number) => ({ id, libelle, niveauOrdre });

describe('similarité lexicale', () => {
  it('ignore accents, pluriels et mots de structure', () => {
    expect([...mots('Les Fractions décimales : exercices')].sort()).toEqual([
      'decimale',
      'fraction',
    ]);
  });

  it('mesure la part du libellé retrouvée dans le texte', () => {
    expect(
      proximite('Additionner des fractions de même dénominateur', 'Addition de fractions'),
    ).toBe(1);
    expect(proximite('Calcule la somme de deux fractions', 'Somme de fractions')).toBe(1);
    expect(proximite('Les triangles', 'Calcul littéral')).toBe(0);
  });

  it('un libellé d’un seul mot ne suffit pas à un lien sûr', () => {
    expect(proximite('Fonctions affines', 'Fonctions')).toBe(0.5);
  });

  it('choisit la compétence la plus proche, à égalité le niveau le plus proche', () => {
    const cands = [
      c('a', 'Calcul littéral', 1),
      c('b', 'Calcul algébrique', 2),
      c('d', 'Géométrie', 2),
    ];
    const r = meilleuresCompetences('Exercice de calcul algébrique', cands, {
      seuil: 0.5,
      max: 2,
      niveauOrdre: 2,
    });
    expect(r[0]?.id).toBe('b');
    expect(r.some((x) => x.id === 'd')).toBe(false);
  });

  it('prérequis probables : niveau strictement antérieur uniquement', () => {
    const cible = c('x', 'Calcul algébrique', 2);
    const autres = [
      c('p1', 'Calcul littéral', 1),
      c('p2', 'Calcul algébrique de base', 1),
      c('meme', 'Calcul algébrique avancé', 2),
      c('plus', 'Calcul algébrique supérieur', 3),
    ];
    const r = prerequisProbables(cible, autres, { seuil: 0.5, max: 3 });
    expect(r).toEqual(['p2', 'p1']);
  });
});

describe('radicaux proches', () => {
  it('additionner ≈ addition, mais pas deux mots sans rapport', () => {
    expect(proximite('Additionner des fractions', 'Addition de fractions')).toBe(1);
    expect(proximite('Multiplier', 'Division')).toBeLessThan(1);
  });
});
