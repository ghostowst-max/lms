import { calculerMaitrise, niveauMaitrise, notionDe, ReponseNotee } from './maitrise';

const jour = (n: number) => new Date(Date.UTC(2026, 11, n));
const r = (notion: string, score: number, j: number, matiere = 'Français'): ReponseNotee => ({
  notion,
  matiere,
  score,
  date: jour(j),
});

describe('maîtrise par notion', () => {
  it('notion : étiquette de l’IA, sinon titre sans « — Qn »', () => {
    expect(notionDe({ titre: 'QCM — Q2', tags: ['ia', 'notion:Identifier le verbe'] })).toBe(
      'Identifier le verbe',
    );
    expect(notionDe({ titre: 'Essai IA — le verbe — Q3', tags: ['ia'] })).toBe(
      'Essai IA — le verbe',
    );
    expect(notionDe({ titre: 'Les fractions', tags: [] })).toBe('Les fractions');
  });

  it('les réponses récentes pèsent plus que les anciennes', () => {
    // Anciennes erreurs puis réussites récentes : la notion progresse.
    const progresse = calculerMaitrise([
      r('Verbe', 0, 1),
      r('Verbe', 0, 2),
      r('Verbe', 1, 3),
      r('Verbe', 1, 4),
    ]);
    // Ordre inverse : réussites anciennes puis erreurs récentes.
    const recule = calculerMaitrise([
      r('Verbe', 1, 1),
      r('Verbe', 1, 2),
      r('Verbe', 0, 3),
      r('Verbe', 0, 4),
    ]);
    expect(progresse[0]!.maitrise).toBeGreaterThan(0.6);
    expect(recule[0]!.maitrise).toBeLessThan(0.4);
    expect(progresse[0]!.reponses).toBe(4);
  });

  it('niveaux et tri : à revoir d’abord', () => {
    expect(niveauMaitrise(0.8)).toBe('MAITRISE');
    expect(niveauMaitrise(0.5)).toBe('EN_COURS');
    expect(niveauMaitrise(0.49)).toBe('A_REVOIR');
    const m = calculerMaitrise([r('A', 1, 1), r('B', 0, 1), r('C', 0.6, 1)]);
    expect(m.map((x) => x.niveau)).toEqual(['A_REVOIR', 'EN_COURS', 'MAITRISE']);
  });

  it('même notion dans deux matières : deux lignes ; casse ignorée', () => {
    const m = calculerMaitrise([
      r('Le verbe', 1, 1),
      r('le verbe', 0, 2),
      r('Le verbe', 1, 1, 'Mathématiques'),
    ]);
    expect(m).toHaveLength(2);
  });
});
