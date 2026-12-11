import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { questionsDuHtml } from '../src/cours/questions-activite';
import { construireActivite } from '../prisma/activites-modeles';
import {
  ACTIVITES_PAR_LECON,
  ACTIVITES_U3,
  JEUX_U3,
} from '../prisma/contenus/francais-6e-u3-activites';

describe('activités de l’unité 3 de français', () => {
  const toutes = Object.entries(ACTIVITES_U3);

  it('chaque activité se construit et son contenu reste du JSON valide dans le modèle', () => {
    for (const [cle, a] of toutes) {
      const html = construireActivite(a.modele, a.contenu);
      const m = /id="contenu-json">([\s\S]*?)<\/script>/.exec(html);
      expect(m).not.toBeNull();
      expect(() => JSON.parse(m![1]!)).not.toThrow();
      expect(JSON.parse(m![1]!)).toEqual(JSON.parse(JSON.stringify(a.contenu)));
      expect(html.length).toBeLessThan(900_000);
      expect(cle.length).toBeGreaterThan(0);
    }
  });

  it('les contenus ne peuvent pas fermer la balise script', () => {
    const html = construireActivite('qcm.html', { titre: '</script><script>alert(1)</script>' });
    expect(html).not.toContain('<script>alert(1)');
  });

  it('titres uniques, toutes les clés référencées existent', () => {
    const titres = toutes.map(([, a]) => a.titre);
    expect(new Set(titres).size).toBe(titres.length);
    for (const cles of Object.values(ACTIVITES_PAR_LECON))
      for (const c of cles) {
        expect(ACTIVITES_U3[c]).toBeDefined();
        expect(ACTIVITES_U3[c]!.integre).toBe(true);
      }
    for (const j of JEUX_U3) {
      expect(ACTIVITES_U3[j.cle]).toBeDefined();
      expect(ACTIVITES_U3[j.cle]!.integre).toBe(false);
    }
  });

  it('questions à choix : bonne réponse dans la liste', () => {
    for (const [cle, a] of toutes) {
      const qs = (a.contenu['questions'] ?? []) as Record<string, unknown>[];
      for (const q of qs) {
        if (q['type'] === 'unique') {
          const n = (q['choix'] as string[]).length;
          expect({ cle, ok: (q['bonne'] as number) >= 0 && (q['bonne'] as number) < n }).toEqual({
            cle,
            ok: true,
          });
        }
        if (q['type'] === 'multiple')
          for (const b of q['bonnes'] as number[])
            expect({ cle, ok: b >= 0 && b < (q['choix'] as string[]).length }).toEqual({
              cle,
              ok: true,
            });
      }
    }
  });

  it('chaque leçon a assez de questions pour un quiz de rattrapage, bien formées', () => {
    for (const [debut, cles] of Object.entries(ACTIVITES_PAR_LECON)) {
      const banque = cles.flatMap((c) =>
        questionsDuHtml(construireActivite(ACTIVITES_U3[c]!.modele, ACTIVITES_U3[c]!.contenu)),
      );
      expect({ debut, ok: banque.length >= 6 }).toEqual({ debut, ok: true });
      for (const q of banque) {
        expect(q.choix.length).toBeGreaterThanOrEqual(2);
        expect(new Set(q.choix).size).toBe(q.choix.length);
        expect(q.bonnes.length).toBeGreaterThan(0);
        for (const b of q.bonnes) expect(q.choix[b]).toBeDefined();
      }
    }
  });

  if (process.env['ACTIVITES_SORTIE']) {
    it('écrit les pages construites (contrôle visuel hors test)', () => {
      const d = process.env['ACTIVITES_SORTIE']!;
      mkdirSync(d, { recursive: true });
      for (const [cle, a] of toutes)
        writeFileSync(join(d, `${cle}.html`), construireActivite(a.modele, a.contenu));
    });
  }
});
