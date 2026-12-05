import type { QuestionLivre } from '../cours/zones-livre';
import { pointsActivite, questionsActivite } from './activites';

const livre: QuestionLivre[] = [
  { cle: 'z1', page: 3, type: 'texte', attendu: ['chat'] },
  { cle: 'z2', page: 3, type: 'texte', attendu: [], libelle: 'Ex. 2 b' },
  { cle: 'g:1', page: 4, type: 'choix', attendu: ['o2'], options: ['o1', 'o2'] },
];

describe('réponses des activités pour l’IA', () => {
  it('zones texte et tentatives, erreurs d’abord, choix exclus du texte', () => {
    const l = questionsActivite(livre, { z1: 'chien', z2: 'Une phrase libre', 'g:1': 'o2' }, [
      { q: 'Combien font 2 + 2 ?', r: '4', ok: true, t: '2026-12-01T10:00:00Z' },
      { q: 'Capitale du Maroc ?', r: 'Casablanca', ok: false, t: '2026-12-01T10:01:00Z' },
    ]);
    expect(l.map((x) => x.resultat)).toEqual(['INCORRECT', 'INCORRECT', 'EN_ATTENTE', 'CORRECT']);
    expect(l.find((x) => x.rep === 'chien')).toMatchObject({ bonne: 'chat' });
    expect(l.find((x) => x.rep === 'Une phrase libre')?.enonce).toContain('Ex. 2 b');
    expect(l.some((x) => x.rep === 'o2')).toBe(false);
  });

  it('maîtrise : un seul point pour le livre (part de justes) + un par tentative notée', () => {
    const p = pointsActivite(
      livre,
      { z1: 'chat', 'g:1': 'o1' },
      [
        { q: 'a', r: 'b', ok: false, t: '2026-12-02T10:00:00Z' },
        { q: 'c', r: 'd', ok: null, t: '2026-12-02T10:00:00Z' },
      ],
      new Date('2026-12-03T00:00:00Z'),
    );
    expect(p).toHaveLength(2);
    expect(p[0]!.score).toBe(0.5); // z1 juste, choix faux ; z2 libre non comptée
    expect(p[1]!.score).toBe(0);
  });
});
