import { readFileSync } from 'fs';
import { join } from 'path';
import type { QuestionQcmIa } from '@lms/shared';

/**
 * Activités sur modèles (prisma/modeles-activites) remplies avec les données de l'IA. L'IA ne
 * produit que des données JSON ; le modèle HTML est fixe et le JSON est injecté échappé.
 */
const BLOC = /(<script type="application\/json" id="contenu-json">)([\s\S]*?)(<\/script>)/;

export function construireActiviteModele(fichier: string, contenu: unknown): string {
  const html = readFileSync(join(process.cwd(), 'prisma', 'modeles-activites', fichier), 'utf8');
  if (!BLOC.test(html)) throw new Error(`Modèle sans bloc de contenu : ${fichier}`);
  const json = JSON.stringify(contenu)
    .replace(/</g, '\\u003c')
    .split(String.fromCharCode(0x2028))
    .join('\\u2028')
    .split(String.fromCharCode(0x2029))
    .join('\\u2029');
  return html.replace(BLOC, (_m, o: string, _a: string, f: string) => o + json + f);
}

interface Contexte {
  matiere: string;
  niveau: string;
  notion: string;
}

const entete = (c: Contexte, titre: string, sousTitre: string) => ({
  titre: titre.slice(0, 80),
  sousTitre,
  matiere: c.matiere,
  niveau: c.niveau,
});

const questionsUniques = (qs: QuestionQcmIa[], notion: string) =>
  qs.map((q) => ({
    type: 'unique',
    question: q.enonce,
    choix: q.options,
    bonne: q.bonne,
    explication: q.explication || 'Relis la leçon pour retrouver la règle.',
    competence: (q.notion || notion).slice(0, 80),
  }));

/** QCM interactif (2 essais, choix mélangés). */
export function contenuQcm(c: Contexte, qs: QuestionQcmIa[]) {
  return {
    ...entete(c, c.notion, 'Coche la bonne réponse, puis vérifie.'),
    essais: 2,
    melanger: true,
    questions: questionsUniques(qs, c.notion),
  };
}

/** Quiz chronométré avec série. */
export function contenuQuizChrono(c: Contexte, qs: QuestionQcmIa[]) {
  return {
    titre: c.notion.slice(0, 80),
    consigne: 'Réponds vite et bien : chaque bonne réponse à la suite fait grandir ta série !',
    matiere: c.matiere,
    niveau: c.niveau,
    temps: 25,
    melanger: true,
    questions: questionsUniques(qs, c.notion),
  };
}

interface DonneesPaires {
  niveaux: { consigne: string; paires: { a: string; b: string }[] }[];
}
interface DonneesSuites {
  niveaux: { suites: { consigne: string; elements: string[] }[] }[];
}

/** Relier : une manche par niveau de paires renvoyé par l'IA (au plus 2). */
export function contenuRelier(c: Contexte, d: DonneesPaires) {
  return {
    ...entete(c, c.notion, 'Trace une flèche, ou touche un mot puis celui qui va avec.'),
    essais: 2,
    manches: d.niveaux.slice(0, 2).map((n) => ({
      consigne: n.consigne || 'Relie chaque élément à celui qui va avec.',
      paires: n.paires,
    })),
  };
}

/** Glisser-déposer « remettre dans l'ordre » : les éléments arrivent dans le bon ordre. */
export function contenuGlisser(c: Contexte, d: DonneesSuites) {
  const manches = d.niveaux
    .flatMap((n) => n.suites)
    .slice(0, 4)
    .map((s) => ({
      type: 'ordonner',
      consigne: s.consigne,
      elements: s.elements,
      explication: 'Relis la leçon pour retrouver l’ordre.',
      competence: c.notion.slice(0, 80),
    }));
  return {
    ...entete(c, c.notion, 'Glisse chaque étiquette, ou touche-la puis touche sa place.'),
    essais: 2,
    manches,
  };
}
