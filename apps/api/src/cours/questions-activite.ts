/**
 * Banque de questions d'une activité construite sur un modèle (`prisma/modeles-activites/`) :
 * le contenu est lu dans le bloc `<script type="application/json" id="contenu-json">` du HTML
 * stocké en base. Chaque type de modèle est converti en question à choix (le quiz de rattrapage
 * ne dépend donc pas du modèle que l'élève a raté). Fonction pure, sans accès à la base.
 */
export interface QuestionBanque {
  enonce: string;
  choix: string[];
  bonnes: number[];
  multiple: boolean;
  explication: string;
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null;
const txt = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const liste = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

const BLOC = /<script type="application\/json" id="contenu-json">([\s\S]*?)<\/script>/;

/** Contenu JSON d'un modèle, ou null (livre, jeu écrit à la main, JSON invalide). */
export function contenuDuModele(html: string): Obj | null {
  const m = BLOC.exec(html);
  if (!m?.[1]) return null;
  try {
    return obj(JSON.parse(m[1]));
  } catch {
    return null;
  }
}

/** Activité d'expression orale : l'élève s'auto-évalue, son « score » n'a pas de valeur. */
export const estOral = (html: string): boolean => html.includes("id: 'modele-oral'");

/** Complète avec des mots du même ensemble (sans doublon) jusqu'à `n` choix, bonne réponse comprise. */
function distracteurs(bonne: string, autres: string[], n: number, graine: number): string[] {
  const pool = [...new Set(autres.filter((x) => x && x !== bonne))];
  const sortis: string[] = [];
  for (let i = 0; sortis.length < n - 1 && i < pool.length; i++)
    sortis.push(pool[(i + graine) % pool.length]!);
  return sortis;
}

function placer(
  bonne: string,
  mauvaises: string[],
  rang: number,
): { choix: string[]; bonnes: number[] } {
  const choix = [...mauvaises];
  choix.splice(rang % (choix.length + 1), 0, bonne);
  return { choix, bonnes: [choix.indexOf(bonne)] };
}

export function questionsDuHtml(html: string): QuestionBanque[] {
  const c = contenuDuModele(html);
  if (!c || estOral(html)) return [];
  const sortie: QuestionBanque[] = [];

  // QCM, quiz chronométré, plateau, vrai/faux.
  for (const qo of liste(c['questions'])) {
    const q = obj(qo);
    const enonce = txt(q?.['question']);
    if (!q || !enonce) continue;
    const explication = txt(q['explication']);
    if (typeof q['reponse'] === 'boolean') {
      sortie.push({
        enonce,
        choix: ['Vrai', 'Faux'],
        bonnes: [q['reponse'] ? 0 : 1],
        multiple: false,
        explication,
      });
      continue;
    }
    const choix = liste(q['choix']).map(txt).filter(Boolean);
    if (choix.length < 2) continue;
    const bonnes = Array.isArray(q['bonnes'])
      ? (q['bonnes'] as unknown[]).filter((n): n is number => Number.isInteger(n))
      : Number.isInteger(q['bonne'])
        ? [q['bonne'] as number]
        : [];
    if (!bonnes.length || bonnes.some((b) => b < 0 || b >= choix.length)) continue;
    sortie.push({ enonce, choix, bonnes, multiple: bonnes.length > 1, explication });
  }

  // Relier par flèches : « Qu'est-ce qui va avec … ? ».
  for (const mo of liste(c['manches'])) {
    const m = obj(mo);
    if (!m) continue;
    const explication = txt(m['explication']);
    const paires = liste(m['paires'])
      .map(obj)
      .filter((p): p is Obj => !!p && !!txt(p['a']) && !!txt(p['b']));
    paires.forEach((p, i) => {
      const bonne = txt(p['b']);
      const mauvaises = distracteurs(
        bonne,
        paires.map((x) => txt(x['b'])),
        4,
        i + 1,
      );
      if (mauvaises.length < 2) return;
      const { choix, bonnes } = placer(bonne, mauvaises, i);
      sortie.push({
        enonce: `Qu’est-ce qui va avec « ${txt(p['a'])} » ?`,
        choix,
        bonnes,
        multiple: false,
        explication,
      });
    });

    // Glisser-déposer « classer » : dans quelle boîte ?
    const cl = obj(m['classement']);
    if (cl) {
      const boites = Object.keys(cl);
      if (boites.length >= 2)
        boites.forEach((b, bi) =>
          liste(cl[b]).forEach((it) => {
            const mot = txt(it);
            if (!mot) return;
            sortie.push({
              enonce: `Dans quelle boîte ranges-tu « ${mot} » ?`,
              choix: boites,
              bonnes: [bi],
              multiple: false,
              explication: explication || `« ${mot} » va dans la boîte « ${b} ».`,
            });
          }),
        );
    }
  }

  // Fusée des verbes : terminaison à choisir.
  for (const vo of liste(c['verbes'])) {
    const v = obj(vo);
    const formes = obj(v?.['formes']);
    if (!v || !formes) continue;
    const pieges = liste(v['pieges']).map(txt).filter(Boolean);
    const fins = Object.values(formes).map((f) => txt(f).split('|')[1] ?? '');
    Object.entries(formes).forEach(([pron, f], i) => {
      const [radical, fin] = txt(f).split('|');
      if (!radical || !fin) return;
      const mauvaises = distracteurs(fin, [...pieges, ...fins], 4, i);
      if (mauvaises.length < 1) return;
      const { choix, bonnes } = placer(fin, mauvaises, i);
      sortie.push({
        enonce: `${txt(v['verbe'])} (${txt(v['temps'])}) : « ${pron} ${radical}… » — quelle terminaison ?`,
        choix,
        bonnes,
        multiple: false,
        explication: txt(v['explication']),
      });
    });
  }
  return sortie;
}
