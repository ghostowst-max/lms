import type { StatistiquesService } from '../statistiques/statistiques.service';

/*
 * Contenu des rapports (classe, élève), indépendant du format : la composition décrit les blocs
 * (bandeau, sections, tuiles, graphiques, tableaux, encadrés) et une `Sortie` les dessine — en PDF
 * (`rendu-pdf.ts`, pdfkit) ou en page HTML autonome (`rendu-html.ts`). Les deux formats ont donc
 * exactement les mêmes chiffres et les mêmes textes.
 */

export type StatsClasse = Awaited<ReturnType<StatistiquesService['classe']>>;
export type StatsEleve = Awaited<ReturnType<StatistiquesService['eleve']>>;
export type StatsEtablissement = Awaited<ReturnType<StatistiquesService['etablissement']>>;
export interface MetaRapport {
  etablissement: string;
  auteur: string;
  /** Mot de l'enseignant (facultatif), affiché en tête du rapport. */
  message?: string;
}

export const C = {
  encre: '#1e1b4b',
  texte: '#334155',
  doux: '#64748b',
  pale: '#94a3b8',
  ligne: '#e2e8f0',
  fond: '#f8fafc',
  violet: '#7c3aed',
  violetPale: '#ede9fe',
  teal: '#0d9488',
  vert: '#15803d',
  vertPale: '#dcfce7',
  rouge: '#b91c1c',
  rougePale: '#fee2e2',
  orange: '#c2410c',
  orangePale: '#ffedd5',
  jaune: '#a16207',
  jaunePale: '#fef9c3',
};
/** Séries du graphique d'activité (mêmes couleurs que l'écran des statistiques). */
export const LECTURE = '#7c3aed';
export const VIDEO = '#0d9488';

// ---------- formats ----------
const JOUR_MS = 86_400_000;
export const dateFr = (d: Date | string) =>
  new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
export const jourCourt = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
export function duree(sec: number): string {
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
}
const pct = (x: number | null | undefined) => (x == null ? '—' : `${Math.round(x * 100)} %`);
const note = (x: number | null | undefined) =>
  x == null ? '—' : `${(Math.round(x * 10) / 10).toString().replace('.', ',')} / 20`;
const variation = (a: number, b: number) => (b > 0 ? (a - b) / b : null);
const periodeTexte = (p: { jours: number; debut: string }) =>
  `${p.jours} derniers jours (du ${dateFr(p.debut)} au ${dateFr(new Date(new Date(p.debut).getTime() + (p.jours - 1) * JOUR_MS))})`;

// ---------- blocs ----------
export type Cellule = string | { t: string; c: string; bg: string };
export interface Colonne {
  titre: string;
  w: number;
  align?: 'left' | 'right' | 'center';
}
export interface Tuile {
  label: string;
  valeur: string;
  sous?: string;
  couleur: string;
  delta?: number | null;
}
export interface JourActivite {
  jour: string;
  lectureSec: number;
  videoSec: number;
}
export interface Anneau {
  titre: string;
  segs: { label: string; v: number; c: string }[];
  centre: string;
  centreSous: string;
}
export interface Barres {
  titre: string;
  lignes: { label: string; v: number | null; txt: string; c?: string }[];
  hMin?: number;
}

/** Courbe(s) d'un taux (0-1) semaine par semaine ; null = pas de donnée (trait interrompu). */
export interface Courbe {
  titre: string;
  etiquettes: string[];
  series: { label: string; c: string; pointilles?: boolean; points: (number | null)[] }[];
}

/** Ce que sait dessiner un format de rapport. */
export interface Sortie {
  bandeau(surtitre: string, titre: string, lignes: string[], badge: { v: string; l: string }): void;
  /** `besoin` = hauteur du bloc qui suit (PDF : le titre ne reste pas seul en bas de page). */
  section(titre: string, sous?: string, besoin?: number): void;
  tuiles(ts: Tuile[]): void;
  activite(jours: JourActivite[]): void;
  /** Anneau et barres côte à côte. */
  duo(a: Anneau, b: Barres): void;
  /** Barres horizontales sur toute la largeur. */
  barresPleines(b: Barres): void;
  courbe(c: Courbe): void;
  tableau(cols: Colonne[], lignes: Cellule[][], vide?: string): void;
  encadre(titre: string, points: string[], couleur: string, fond: string): void;
}

// ---------- puces de statut ----------
const PUCE = {
  ok: (t: string) => ({ t, c: C.vert, bg: C.vertPale }),
  ko: (t: string) => ({ t, c: C.rouge, bg: C.rougePale }),
  warn: (t: string) => ({ t, c: C.orange, bg: C.orangePale }),
  info: (t: string) => ({ t, c: C.jaune, bg: C.jaunePale }),
  neutre: (t: string) => ({ t, c: C.doux, bg: C.ligne }),
};
type Alerte = 'INACTIF' | 'DIFFICULTE' | 'DEVOIRS';
const ALERTE: Record<Alerte, { t: string; p: (t: string) => Cellule }> = {
  INACTIF: { t: 'Inactif', p: PUCE.warn },
  DIFFICULTE: { t: 'En difficulté', p: PUCE.ko },
  DEVOIRS: { t: 'Devoirs manquants', p: PUCE.info },
};
type Niveau = 'TRES_ENGAGE' | 'ENGAGE' | 'PEU_ENGAGE' | 'DECROCHE';
const NIVEAU_ENGAGEMENT: Record<Niveau, { t: string; c: string; puce: (t: string) => Cellule }> = {
  TRES_ENGAGE: { t: 'Très engagés', c: '#16a34a', puce: PUCE.ok },
  ENGAGE: { t: 'Engagés', c: '#0369a1', puce: (t) => ({ t, c: '#075985', bg: '#e0f2fe' }) },
  PEU_ENGAGE: { t: 'Peu engagés', c: '#f59e0b', puce: PUCE.info },
  DECROCHE: { t: 'À relancer', c: '#dc2626', puce: PUCE.ko },
};
const puceEngagement = (score: number, niveau: Niveau): Cellule =>
  NIVEAU_ENGAGEMENT[niveau].puce(String(score));
const LIBELLE_COMPOSANTE: Record<string, (b: number, o: number) => [string, string]> = {
  regularite: (b, o) => ['Régularité', `${b} jour(s) actif(s) / ${o}`],
  temps: (b, o) => ["Temps d'apprentissage", `${b} min / ${o} min`],
  lecons: (b, o) => ['Leçons du cours', `${b} terminée(s) / ${o}`],
  videos: (b, o) => ['Vidéos regardées', `${b} terminée(s) / ${o}`],
  pratique: (b, o) => ['Exercices et activités', `${b} réponse(s) / ${o}`],
  devoirs: (b, o) => ['Devoirs rendus', `${b} / ${o}`],
  connexions: (b, o) => ['Connexions à la plateforme', `${b} / ${o}`],
};

// ---------- analyses avancées (compétences, évolution, régularité, risque…) ----------
const NIVEAU_COMPETENCE = {
  ACQUIS: { t: 'Acquis', c: '#15803d', bg: '#dcfce7' },
  EN_COURS: { t: 'En cours', c: '#a16207', bg: '#fef9c3' },
  NON_ACQUIS: { t: 'Non acquis', c: '#b91c1c', bg: '#fee2e2' },
} as const;
const RISQUE = {
  ELEVE: { t: 'Élevé', p: PUCE.ko },
  MOYEN: { t: 'Moyen', p: PUCE.warn },
  FAIBLE: { t: 'Faible', p: PUCE.ok },
} as const;
const RAISON: Record<string, string> = {
  INACTIVITE: 'inactif',
  REUSSITE: 'réussite faible',
  BAISSE: 'réussite en baisse',
  DEVOIRS: 'devoirs non rendus',
};
const TENDANCE: Record<string, string> = {
  HAUSSE: 'en progrès',
  BAISSE: 'en baisse',
  STABLE: 'stable',
};
const POSITION: Record<string, string> = {
  AU_DESSUS: 'au-dessus',
  DANS: 'dans la moyenne',
  EN_DESSOUS: 'en dessous',
};
const JOURS_SEMAINE = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

/** Texte de comparaison à la médiane de la classe, pour le sous-titre d'une tuile. */
function versClasse(
  c: { mediane: number | null; position: string | null } | undefined,
  f: (v: number) => string,
): string {
  if (!c || c.mediane === null || !c.position) return '';
  return `classe ${f(c.mediane)} · ${POSITION[c.position] ?? ''}`;
}

/** Calendrier de régularité (12 semaines) en tableau : une ligne par jour de semaine. */
function calendrier(
  r: Sortie,
  jours: { jour: string; minutes: number; reponses: number; actifs?: number }[],
  classe: number | null,
): void {
  const premier = jours[0] ? (new Date(`${jours[0].jour}T00:00:00Z`).getUTCDay() + 6) % 7 : 0;
  const cases = [...Array.from({ length: premier }, () => null), ...jours];
  const semaines = Math.ceil(cases.length / 7);
  const teinte = (j: (typeof jours)[number]): Cellule => {
    const v = classe ? (j.actifs ?? 0) / classe : j.minutes + j.reponses * 2;
    const n =
      v <= 0
        ? 0
        : classe
          ? v < 0.25
            ? 1
            : v < 0.5
              ? 2
              : v < 0.75
                ? 3
                : 4
          : v < 15
            ? 1
            : v < 30
              ? 2
              : v < 60
                ? 3
                : 4;
    const fonds = [C.fond, '#ede9fe', '#c4b5fd', '#8b5cf6', '#5b21b6'];
    const textes = [C.pale, C.encre, C.encre, '#ffffff', '#ffffff'];
    const t = classe
      ? String(j.actifs ?? 0)
      : j.minutes
        ? String(j.minutes)
        : j.reponses
          ? '•'
          : '';
    return { t: t || ' ', c: textes[n]!, bg: fonds[n]! };
  };
  r.tableau(
    [
      { titre: '', w: 10 },
      ...Array.from({ length: semaines }, (_, i) => {
        // colonne datée par son lundi (même si la période commence en milieu de semaine)
        const k = cases.slice(i * 7, i * 7 + 7).findIndex((x) => x !== null);
        const j = cases[i * 7 + Math.max(0, k)];
        const lundi = j
          ? new Date(new Date(`${j.jour}T00:00:00Z`).getTime() - Math.max(0, k) * JOUR_MS)
          : null;
        return {
          titre: lundi ? jourCourt(lundi.toISOString().slice(0, 10)) : '',
          w: 90 / semaines,
          align: 'center' as const,
        };
      }),
    ],
    JOURS_SEMAINE.map((nom, k) => [
      nom,
      ...Array.from({ length: semaines }, (_, i) => {
        const j = cases[i * 7 + k];
        return j ? teinte(j) : ' ';
      }),
    ]),
  );
}

const etiquetteSemaine = (iso: string) => jourCourt(iso);

function puceAlertes(as: Alerte[]): Cellule {
  const a = as[0];
  if (!a) return PUCE.ok('Régulier');
  const p = ALERTE[a];
  return p.p(as.length > 1 ? `${p.t} +${as.length - 1}` : p.t);
}

// =====================================================================================
export function composerClasse(r: Sortie, s: StatsClasse, meta: MetaRapport): void {
  const k = s.kpis;
  r.bandeau(
    'Rapport de classe',
    `Classe ${s.classe.nom} — ${s.classe.niveau}`,
    [`Période : ${periodeTexte(s.periode)}`, `Préparé par ${meta.auteur}`, meta.etablissement],
    { v: String(k.eleves), l: k.eleves > 1 ? 'élèves' : 'élève' },
  );
  if (meta.message) r.encadre("Mot de l'enseignant", [meta.message], C.violet, '#f5f3ff');

  r.section('Les indicateurs clés', 'comparés à la période précédente');
  r.tuiles([
    {
      label: 'Élèves actifs',
      valeur: `${k.actifs} / ${k.eleves}`,
      sous: 'ont travaillé sur la période',
      couleur: C.violet,
      delta: variation(k.actifs, k.actifsPrecedent),
    },
    {
      label: "Temps d'apprentissage",
      valeur: duree(k.tempsSec),
      sous: k.eleves ? `soit ${duree(k.tempsSec / k.eleves)} par élève` : undefined,
      couleur: C.teal,
      delta: variation(k.tempsSec, k.tempsPrecedentSec),
    },
    {
      label: 'Vidéo regardée',
      valeur: duree(k.videoSec),
      sous: 'temps réellement visionné',
      couleur: '#0891b2',
    },
    {
      label: 'Leçons terminées',
      valeur: pct(k.achevement),
      sous: `${k.leconsTerminees} leçons terminées au total`,
      couleur: '#f59e0b',
    },
    {
      label: 'Réussite aux exercices',
      valeur: pct(k.reussite),
      sous: `${k.exercices} réponses sur la période`,
      couleur: '#db2777',
    },
    {
      label: 'Moyenne des devoirs',
      valeur: note(k.moyenneDevoirs),
      sous: k.aCorriger ? `${k.aCorriger} réponse(s) à corriger` : 'toutes les réponses corrigées',
      couleur: '#4f46e5',
    },
  ]);

  // Élèves à contacter en priorité (risque de décrochage).
  const aContacter = s.risques.filter((x) => x.niveau !== 'FAIBLE');
  r.section(
    'Élèves à contacter en priorité',
    'risque de décrochage : inactivité, réussite faible ou en baisse, devoirs non rendus',
  );
  r.tableau(
    [
      { titre: 'Élève', w: 30 },
      { titre: 'Risque /100', w: 16, align: 'center' },
      { titre: 'Raisons', w: 38 },
      { titre: 'Tendance', w: 16, align: 'center' },
    ],
    aContacter.map((x) => [
      `${x.nom.toUpperCase()} ${x.prenom}`,
      RISQUE[x.niveau].p(`${x.score} — ${RISQUE[x.niveau].t}`),
      x.raisons.map((k) => RAISON[k] ?? k).join(', ') || '—',
      x.tendance ? TENDANCE[x.tendance]! : '—',
    ]),
    'Aucun élève en risque de décrochage sur la période.',
  );

  r.section('Activité jour par jour', 'minutes de lecture et de vidéo de toute la classe', 184);
  r.activite(s.jours);

  r.section(
    'Évolution de la réussite',
    `semaine par semaine sur 12 semaines — tendance : ${s.tendance.sens ? TENDANCE[s.tendance.sens] : 'pas assez de semaines'}`,
    184,
  );
  r.courbe({
    titre: 'Réussite aux exercices',
    etiquettes: s.evolution.map((p) => etiquetteSemaine(p.semaine)),
    series: [{ label: 'Classe', c: C.violet, points: s.evolution.map((p) => p.reussite) }],
  });

  if (s.competences.liste.length) {
    r.section(
      'Maîtrise par compétence',
      'en % — acquis à partir de 80, en cours de 50 à 79, non acquis sous 50 (exercices liés au référentiel)',
    );
    const liste = s.competences.liste.slice(0, 8);
    r.tableau(
      [
        { titre: 'Élève', w: 28 },
        ...liste.map((c) => ({ titre: c.code, w: 72 / liste.length, align: 'center' as const })),
      ],
      s.competences.eleves.map((e) => [
        `${e.nom.toUpperCase()} ${e.prenom}`,
        ...liste.map((c): Cellule => {
          const m = e.niveaux[c.id];
          if (!m) return '—';
          const n = NIVEAU_COMPETENCE[m.niveau];
          return { t: String(Math.round(m.maitrise * 100)), c: n.c, bg: n.bg };
        }),
      ]),
    );
    r.encadre(
      'Compétences du référentiel',
      liste.map((c) => `${c.code} : ${c.libelle}`),
      C.doux,
      C.fond,
    );
  }

  r.section(
    'Régularité du travail',
    `élèves actifs chaque jour sur 12 semaines (sur ${k.eleves}) — médiane de la plus longue série : ${s.regularite.plusLongueSerieMediane ?? '—'} jour(s)`,
  );
  calendrier(r, s.regularite.calendrier, Math.max(1, k.eleves));
  const heureMax = Math.max(...s.regularite.heures);
  const jourMax = Math.max(...s.regularite.joursSemaine);
  if (heureMax > 0)
    r.encadre(
      'Quand les élèves travaillent',
      [
        `Heure la plus travaillée : ${s.regularite.heures.indexOf(heureMax)} h (réponses aux exercices et activités).`,
        `Jour le plus actif : ${JOURS_SEMAINE[s.regularite.joursSemaine.indexOf(jourMax)]}.`,
        `Jours actifs par élève sur 12 semaines (moyenne) : ${Math.round(s.regularite.joursActifsMoyen ?? 0)}.`,
      ],
      C.violet,
      '#f5f3ff',
    );

  if (s.tempsMatieres.length) {
    const total = s.tempsMatieres.reduce((x, m) => x + m.sec, 0);
    r.section(
      'Temps par matière',
      'lecture et vidéo sur la période',
      40 + s.tempsMatieres.length * 24,
    );
    r.barresPleines({
      titre: 'Répartition du temps',
      lignes: s.tempsMatieres.map((m) => ({
        label: m.matiere,
        v: total ? m.sec / total : null,
        txt: duree(m.sec),
        c: LECTURE,
      })),
      hMin: 0,
    });
  }

  const statut = (as: Alerte[]) =>
    as.includes('INACTIF')
      ? 'INACTIF'
      : as.includes('DIFFICULTE')
        ? 'DIFFICULTE'
        : as.includes('DEVOIRS')
          ? 'DEVOIRS'
          : 'OK';
  r.section('Engagement et progression', undefined, 172);
  r.duo(
    {
      titre: 'Engagement des élèves',
      segs: k.engagementNiveaux.map((n) => ({
        label: NIVEAU_ENGAGEMENT[n.niveau].t,
        v: n.eleves,
        c: NIVEAU_ENGAGEMENT[n.niveau].c,
      })),
      centre: k.engagementMoyen === null ? '—' : String(Math.round(k.engagementMoyen)),
      centreSous: 'score moyen / 100',
    },
    {
      titre: 'Achèvement des cours',
      lignes: s.cours.slice(0, 5).map((c) => ({
        label: c.titre,
        v: c.achevement,
        txt: pct(c.achevement),
        c: C.violet,
      })),
    },
  );

  r.section(
    'Devoirs',
    `${s.devoirs.length} devoir(s) ouvert(s) — répartition des notes par tranche de 5 points`,
  );
  r.tableau(
    [
      { titre: 'Devoir', w: 30 },
      { titre: 'Date limite', w: 12, align: 'center' },
      { titre: 'Rendus', w: 11, align: 'center' },
      { titre: 'Moyenne', w: 12, align: 'right' },
      { titre: '0-5', w: 7, align: 'center' },
      { titre: '5-10', w: 7, align: 'center' },
      { titre: '10-15', w: 7, align: 'center' },
      { titre: '15-20', w: 7, align: 'center' },
      { titre: '10 et +', w: 7, align: 'right' },
    ],
    s.devoirs.map((dv) => [
      dv.titre,
      dateFr(dv.fermeLe),
      dv.eleves && dv.rendus / dv.eleves >= 0.8
        ? PUCE.ok(`${dv.rendus} / ${dv.eleves}`)
        : dv.rendus / Math.max(1, dv.eleves) >= 0.5
          ? PUCE.info(`${dv.rendus} / ${dv.eleves}`)
          : PUCE.ko(`${dv.rendus} / ${dv.eleves}`),
      note(dv.moyenne20),
      ...dv.repartition.tranches.map(String),
      pct(dv.repartition.auDessus10),
    ]),
    'Aucun devoir sur la période.',
  );

  if (s.activites.length) {
    r.section(
      'Activités, jeux et livres',
      'réussite moyenne des élèves (zones corrigées des livres, réponses notées des jeux)',
      40 + Math.min(8, s.activites.length) * 24,
    );
    r.barresPleines({
      titre: 'Réussite par activité',
      lignes: s.activites.slice(0, 8).map((a) => ({
        label: `${a.titre}  (${a.eleves} élève(s))`,
        v: a.reussite,
        txt: pct(a.reussite),
        c: (a.reussite ?? 0) < 0.5 ? '#dc2626' : (a.reussite ?? 0) < 0.75 ? '#f59e0b' : '#16a34a',
      })),
      hMin: 0,
    });
  }

  const videosVues = s.videos.filter((v) => v.spectateurs > 0);
  if (videosVues.length) {
    r.section(
      'Où les élèves s’arrêtent dans les vidéos',
      'nombre d’élèves ayant atteint 25, 50, 75 et 100 % de la vidéo',
    );
    r.tableau(
      [
        { titre: 'Vidéo', w: 44 },
        { titre: 'Spectateurs', w: 16, align: 'center' },
        { titre: '25 %', w: 10, align: 'center' },
        { titre: '50 %', w: 10, align: 'center' },
        { titre: '75 %', w: 10, align: 'center' },
        { titre: '100 %', w: 10, align: 'center' },
      ],
      videosVues.map((v) => [
        v.titre,
        String(v.spectateurs),
        ...v.retention.map((x) => String(x.eleves)),
      ]),
    );
  }

  const difficiles = s.exercices.slice(0, 6);
  if (difficiles.length) {
    r.section(
      'Exercices à retravailler',
      'du plus difficile au plus réussi',
      40 + difficiles.length * 24,
    );
    r.barresPleines({
      titre: 'Taux de réussite',
      lignes: difficiles.map((e) => ({
        label: `${e.titre}  (${e.eleves} élève(s), ${e.tentatives} réponses)`,
        v: e.reussite,
        txt: pct(e.reussite),
        c: (e.reussite ?? 0) < 0.5 ? '#dc2626' : (e.reussite ?? 0) < 0.75 ? '#f59e0b' : '#16a34a',
      })),
      hMin: 0,
    });
  }

  r.section('Détail par élève', 'temps sur la période, leçons, exercices et devoirs');
  r.tableau(
    [
      { titre: 'Élève', w: 25 },
      { titre: 'Engagement /100', w: 17, align: 'center' },
      { titre: 'Temps', w: 11, align: 'right' },
      { titre: 'Vidéo', w: 10, align: 'right' },
      { titre: 'Leçons', w: 12, align: 'center' },
      { titre: 'Réussite', w: 12, align: 'right' },
      { titre: 'Devoirs', w: 12, align: 'right' },
      { titre: 'Suivi', w: 18, align: 'center' },
    ],
    s.eleves.map((e) => [
      `${e.nom.toUpperCase()} ${e.prenom}`,
      puceEngagement(e.engagement.score, e.engagement.niveau),
      duree(e.tempsPeriodeSec),
      duree(e.videoPeriodeSec),
      `${e.leconsTerminees} / ${e.leconsTotal}`,
      pct(e.reussite),
      note(e.moyenneDevoirs),
      puceAlertes(e.alertes as Alerte[]),
    ]),
    'Aucun élève inscrit.',
  );

  // À retenir
  const points: string[] = [];
  if (k.engagementMoyen !== null) {
    const aRelancer = k.engagementNiveaux.find((n) => n.niveau === 'DECROCHE')?.eleves ?? 0;
    points.push(
      `Engagement moyen de la classe : ${Math.round(k.engagementMoyen)} / 100${aRelancer ? ` (${aRelancer} élève(s) à relancer)` : ''}.`,
    );
  }
  const dt = variation(k.tempsSec, k.tempsPrecedentSec);
  if (dt !== null)
    points.push(
      `Le temps d'apprentissage est ${dt >= 0 ? 'en hausse' : 'en baisse'} de ${Math.abs(Math.round(dt * 100))} % par rapport à la période précédente.`,
    );
  const nomme = (st: string) =>
    s.eleves.filter((e) => statut(e.alertes as Alerte[]) === st).map((e) => `${e.prenom} ${e.nom}`);
  const inactifs = nomme('INACTIF');
  if (inactifs.length)
    points.push(
      `${inactifs.length} élève(s) sans activité depuis plus de 7 jours : ${inactifs.slice(0, 8).join(', ')}${inactifs.length > 8 ? '…' : ''}.`,
    );
  const diff = nomme('DIFFICULTE');
  if (diff.length)
    points.push(
      `${diff.length} élève(s) en difficulté aux exercices (moins de 50 % de réussite) : ${diff.slice(0, 8).join(', ')}${diff.length > 8 ? '…' : ''}.`,
    );
  const dur = s.exercices[0];
  if (dur && dur.reussite !== null && dur.reussite < 0.6)
    points.push(
      `Exercice le plus difficile : « ${dur.titre} » (${pct(dur.reussite)} de réussite).`,
    );
  if (k.aCorriger) points.push(`${k.aCorriger} réponse(s) ouverte(s) attendent une correction.`);
  if (!points.length)
    points.push('Aucun point d’attention particulier sur la période. Bravo à la classe !');
  r.encadre('À retenir', points, '#0f766e', '#f0fdfa');
}

// =====================================================================================
export function composerEleve(r: Sortie, s: StatsEleve, meta: MetaRapport): void {
  const k = s.kpis;
  const nom = `${s.eleve.prenom} ${s.eleve.nom}`;
  const initiales = `${s.eleve.prenom.charAt(0)}${s.eleve.nom.charAt(0)}`.toUpperCase();
  r.bandeau(
    'Rapport individuel de suivi',
    nom,
    [
      `Classe ${s.classe.nom} (${s.classe.niveau}) · ${periodeTexte(s.periode)}`,
      `Préparé par ${meta.auteur}`,
      meta.etablissement,
    ],
    { v: initiales, l: s.classe.nom },
  );
  if (meta.message) r.encadre("Mot de l'enseignant", [meta.message], C.violet, '#f5f3ff');

  const joursActifs = s.jours.filter((j) => j.lectureSec + j.videoSec > 0).length;
  r.section('Les indicateurs clés');
  r.tuiles([
    {
      label: 'Temps de travail',
      valeur: duree(k.tempsPeriodeSec),
      sous:
        versClasse(s.comparaisons.tempsPeriodeSec, duree) ||
        `${joursActifs} jour(s) actif(s) sur ${s.periode.jours}`,
      couleur: C.violet,
    },
    {
      label: 'Vidéo regardée',
      valeur: duree(k.videoPeriodeSec),
      sous: `${k.videosTerminees} vidéo(s) terminée(s)`,
      couleur: C.teal,
    },
    {
      label: 'Leçons terminées',
      valeur: `${k.leconsTerminees} / ${k.leconsTotal}`,
      sous:
        versClasse(s.comparaisons.leconsTerminees, (v) => String(Math.round(v))) ||
        `temps total en leçon : ${duree(k.tempsLeconsSec)}`,
      couleur: '#f59e0b',
    },
    {
      label: 'Exercices',
      valeur: String(k.exercices),
      sous: 'réponses sur la période',
      couleur: '#0891b2',
    },
    {
      label: 'Réussite',
      valeur: pct(k.reussite),
      sous: versClasse(s.comparaisons.reussite, pct) || 'aux exercices corrigés',
      couleur: '#db2777',
    },
    {
      label: 'Moyenne des devoirs',
      valeur: note(k.moyenneDevoirs),
      sous:
        versClasse(s.comparaisons.moyenneDevoirs, note) ||
        `${k.devoirsRendus} / ${k.devoirsTotal} devoir(s) rendu(s)`,
      couleur: '#4f46e5',
    },
  ]);

  const rq = s.risque;
  r.encadre(
    `Risque de décrochage : ${rq.score} / 100 (${RISQUE[rq.niveau].t.toLowerCase()})`,
    rq.raisons.length
      ? rq.raisons.map((x) => `Signal : ${RAISON[x] ?? x}.`)
      : ['Aucun signal d’alerte : travail régulier.'],
    rq.niveau === 'ELEVE' ? C.rouge : rq.niveau === 'MOYEN' ? C.orange : C.vert,
    rq.niveau === 'ELEVE' ? C.rougePale : rq.niveau === 'MOYEN' ? C.orangePale : C.vertPale,
  );

  const eg = k.engagement;
  r.section(
    'Engagement',
    `score ${eg.score} / 100 · ${NIVEAU_ENGAGEMENT[eg.niveau].t.replace(/s$/, '')} — effort et présence, pas les résultats`,
    40 + eg.composantes.length * 24,
  );
  r.barresPleines({
    titre: 'Ce qui compose le score',
    lignes: eg.composantes.map((x) => {
      const [lib, det] = LIBELLE_COMPOSANTE[x.cle]?.(x.brut, x.objectif) ?? [x.cle, ''];
      return {
        label: `${lib} (${x.poids} %) — ${det}`,
        v: x.valeur,
        txt: `${Math.round(x.valeur * 100)} %`,
        c: NIVEAU_ENGAGEMENT[eg.niveau].c,
      };
    }),
    hMin: 0,
  });

  r.section('Activité jour par jour', 'minutes de lecture et de vidéo', 184);
  r.activite(s.jours);

  r.section(
    'Progresse-t-il ?',
    `réussite semaine par semaine, comparée à la classe — tendance : ${s.tendance.sens ? TENDANCE[s.tendance.sens] : 'pas assez de semaines'}`,
    184,
  );
  r.courbe({
    titre: 'Réussite aux exercices',
    etiquettes: s.evolution.map((p) => etiquetteSemaine(p.semaine)),
    series: [
      { label: s.eleve.prenom, c: C.violet, points: s.evolution.map((p) => p.reussite) },
      {
        label: 'Classe',
        c: C.pale,
        pointilles: true,
        points: s.evolutionClasse.map((p) => p.reussite),
      },
    ],
  });

  if (s.competences.length) {
    r.section(
      'Compétences',
      'maîtrise d’après les exercices liés au référentiel (acquis à partir de 80 %, en cours de 50 à 79 %)',
      40 + s.competences.length * 24,
    );
    r.barresPleines({
      titre: 'Maîtrise par compétence',
      lignes: s.competences.map((c) => ({
        label: `${c.code} ${c.libelle} — ${NIVEAU_COMPETENCE[c.niveau].t}`,
        v: c.maitrise,
        txt: pct(c.maitrise),
        c: NIVEAU_COMPETENCE[c.niveau].c,
      })),
      hMin: 0,
    });
  }

  const rg = s.regularite;
  r.section(
    'Régularité du travail',
    `12 semaines : ${rg.joursActifs} jours actifs, série max ${rg.plusLongueSerie}, en cours ${rg.serieActuelle} (min/jour)`,
  );
  calendrier(r, rg.calendrier, null);

  if (s.activites.some((a) => a.reussite !== null)) {
    const notees = s.activites.filter((a) => a.reussite !== null);
    r.section(
      'Activités, jeux et livres',
      'réussite de l’élève et moyenne de la classe',
      40 + notees.length * 24,
    );
    r.barresPleines({
      titre: 'Réussite par activité',
      lignes: notees.slice(0, 8).map((a) => ({
        label: `${a.titre}  (classe : ${pct(a.reussiteClasse)})`,
        v: a.reussite,
        txt: pct(a.reussite),
        c: (a.reussite ?? 0) < 0.5 ? '#dc2626' : (a.reussite ?? 0) < 0.75 ? '#f59e0b' : '#16a34a',
      })),
      hMin: 0,
    });
  }

  if (s.tempsMatieres.length) {
    const total = s.tempsMatieres.reduce((x, m) => x + m.sec, 0);
    r.section(
      'Temps par matière',
      'lecture et vidéo sur la période',
      40 + s.tempsMatieres.length * 24,
    );
    r.barresPleines({
      titre: 'Répartition du temps',
      lignes: s.tempsMatieres.map((m) => ({
        label: m.matiere,
        v: total ? m.sec / total : null,
        txt: duree(m.sec),
        c: LECTURE,
      })),
      hMin: 0,
    });
  }

  const lecons = s.cours.flatMap((c) => c.lecons);
  const terminees = lecons.filter((l) => l.termine).length;
  const commencees = lecons.filter((l) => !l.termine && (l.position > 0 || l.tempsSec > 0)).length;
  r.section('Progression dans les cours', undefined, 172);
  r.duo(
    {
      titre: 'Avancement des leçons',
      segs: [
        { label: 'Terminées', v: terminees, c: '#16a34a' },
        { label: 'Commencées', v: commencees, c: '#f59e0b' },
        { label: 'Pas ouvertes', v: lecons.length - terminees - commencees, c: '#cbd5e1' },
      ],
      centre: pct(lecons.length ? terminees / lecons.length : null),
      centreSous: 'terminées',
    },
    {
      titre: 'Par cours',
      lignes: s.cours.slice(0, 5).map((c) => {
        const t = c.lecons.filter((l) => l.termine).length;
        return {
          label: c.titre,
          v: c.lecons.length ? t / c.lecons.length : null,
          txt: `${t} / ${c.lecons.length}`,
          c: C.violet,
        };
      }),
    },
  );

  r.section('Devoirs');
  r.tableau(
    [
      { titre: 'Devoir', w: 48 },
      { titre: 'Date limite', w: 17, align: 'center' },
      { titre: 'Statut', w: 18, align: 'center' },
      { titre: 'Note', w: 17, align: 'right' },
    ],
    s.devoirs.map((dv) => [
      dv.titre,
      dateFr(dv.fermeLe),
      dv.rendu
        ? dv.enAttente
          ? PUCE.info('À corriger')
          : PUCE.ok('Rendu')
        : dv.ferme
          ? PUCE.ko('Non rendu')
          : PUCE.neutre('En cours'),
      note(dv.note20),
    ]),
    'Aucun devoir sur la période.',
  );

  r.section('Exercices', 'les plus récents');
  r.tableau(
    [
      { titre: 'Exercice', w: 46 },
      { titre: 'Essais', w: 11, align: 'center' },
      { titre: 'Meilleur', w: 14, align: 'right' },
      { titre: 'Dernier', w: 14, align: 'center' },
      { titre: 'Le', w: 15, align: 'center' },
    ],
    s.exercices
      .slice(0, 10)
      .map((e) => [
        e.titre,
        String(e.tentatives),
        pct(e.meilleurScore),
        e.dernierResultat === 'EN_ATTENTE'
          ? PUCE.info('À corriger')
          : e.dernierScore >= 0.75
            ? PUCE.ok(pct(e.dernierScore))
            : e.dernierScore >= 0.5
              ? PUCE.info(pct(e.dernierScore))
              : PUCE.ko(pct(e.dernierScore)),
        dateFr(e.derniereFois),
      ]),
    'Aucun exercice réalisé sur la période.',
  );

  if (s.videos.length) {
    r.section('Vidéos des leçons');
    r.tableau(
      [
        { titre: 'Vidéo', w: 44 },
        { titre: 'Cours', w: 24 },
        { titre: 'Regardé', w: 14, align: 'right' },
        { titre: 'Statut', w: 18, align: 'center' },
      ],
      s.videos
        .slice(0, 10)
        .map((v) => [
          v.titre,
          v.coursTitre,
          duree(v.secondesVues),
          v.termine
            ? PUCE.ok('Terminée')
            : v.secondesVues > 0
              ? PUCE.info(v.dureeSec ? `En cours ${pct(v.positionMax / v.dureeSec)}` : 'En cours')
              : PUCE.neutre('Pas vue'),
        ]),
    );
  }

  // Bilan
  const forts: string[] = [];
  const travailler: string[] = [];
  if (k.reussite !== null && k.reussite >= 0.75)
    forts.push(`Très bons résultats aux exercices : ${pct(k.reussite)} de réussite.`);
  if (joursActifs >= Math.min(10, Math.ceil(s.periode.jours / 3)))
    forts.push(`Travail régulier : ${joursActifs} jour(s) d'activité sur la période.`);
  if (k.moyenneDevoirs !== null && k.moyenneDevoirs >= 14)
    forts.push(`Bonne moyenne aux devoirs : ${note(k.moyenneDevoirs)}.`);
  if (k.videosTerminees > 0)
    forts.push(`${k.videosTerminees} vidéo(s) de cours regardée(s) en entier.`);
  const al = k.alertes as Alerte[];
  if (al.includes('INACTIF'))
    travailler.push(
      'Aucune activité depuis plus de 7 jours : un petit encouragement aidera à reprendre le rythme.',
    );
  if (al.includes('DIFFICULTE'))
    travailler.push(
      `Quelques difficultés aux exercices (${pct(k.reussite)} de réussite) : relire les leçons puis refaire les exercices.`,
    );
  const nonRendus = s.devoirs.filter((dv) => dv.ferme && !dv.rendu).map((dv) => `« ${dv.titre} »`);
  if (nonRendus.length) travailler.push(`Devoir(s) non rendu(s) : ${nonRendus.join(', ')}.`);
  if (k.leconsTotal && k.leconsTerminees / k.leconsTotal < 0.5)
    travailler.push(
      `Avancer dans les leçons : ${k.leconsTerminees} terminée(s) sur ${k.leconsTotal}.`,
    );
  if (!forts.length)
    forts.push('Chaque effort compte : continuer à travailler un peu chaque jour.');
  r.encadre('Points forts', forts, '#15803d', '#f0fdf4');
  if (travailler.length) r.encadre('À travailler', travailler, '#c2410c', '#fff7ed');
}

// =====================================================================================
/** Rapport d'établissement : comparaison des classes (temps, réussite, devoirs, risque). */
export function composerEtablissement(r: Sortie, s: StatsEtablissement, meta: MetaRapport): void {
  const classes = s.classes.filter((c) => c.nbEleves > 0);
  const eleves = classes.reduce((x, c) => x + c.nbEleves, 0);
  const risque = classes.reduce((x, c) => x + c.risqueEleve, 0);
  const moy = (xs: (number | null)[]) => {
    const v = xs.filter((x): x is number => x !== null);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  r.bandeau(
    'Rapport d’établissement',
    'Comparaison des classes',
    [
      `Période : ${s.periode.jours} derniers jours`,
      `Préparé par ${meta.auteur}`,
      meta.etablissement,
    ],
    { v: String(classes.length), l: classes.length > 1 ? 'classes' : 'classe' },
  );
  if (meta.message) r.encadre('Mot de la direction', [meta.message], C.violet, '#f5f3ff');
  r.section('Vue d’ensemble');
  r.tuiles([
    {
      label: 'Élèves',
      valeur: String(eleves),
      sous: `${classes.length} classe(s)`,
      couleur: C.violet,
    },
    {
      label: 'Temps moyen par élève',
      valeur: duree(
        eleves ? classes.reduce((x, c) => x + c.tempsMoyenSec * c.nbEleves, 0) / eleves : 0,
      ),
      sous: 'lecture et vidéo sur la période',
      couleur: C.teal,
    },
    {
      label: 'Réussite moyenne',
      valeur: pct(moy(classes.map((c) => c.reussite))),
      sous: 'aux exercices',
      couleur: '#db2777',
    },
    {
      label: 'Devoirs rendus',
      valeur: pct(moy(classes.map((c) => c.renduDevoirs))),
      sous: 'part des devoirs clos rendus',
      couleur: '#4f46e5',
    },
    {
      label: 'Engagement moyen',
      valeur:
        moy(classes.map((c) => c.engagementMoyen)) === null
          ? '—'
          : String(Math.round(moy(classes.map((c) => c.engagementMoyen))!)),
      sous: 'score sur 100',
      couleur: '#f59e0b',
    },
    {
      label: 'Risque élevé',
      valeur: String(risque),
      sous: 'élève(s) à contacter',
      couleur: C.rouge,
    },
  ]);
  const barres = (
    titre: string,
    v: (c: (typeof classes)[number]) => number | null,
    txt: (c: (typeof classes)[number]) => string,
    couleur?: (c: (typeof classes)[number]) => string,
  ) => {
    const max = Math.max(...classes.map((c) => v(c) ?? 0), 1e-9);
    r.section(titre, undefined, 40 + classes.length * 24);
    r.barresPleines({
      titre,
      lignes: classes.map((c) => ({
        label: `${c.nom} (${c.niveau})`,
        v: (v(c) ?? 0) / max,
        txt: txt(c),
        c: couleur?.(c) ?? C.violet,
      })),
      hMin: 0,
    });
  };
  const couleurTaux = (x: number | null) =>
    (x ?? 0) < 0.5 ? '#dc2626' : (x ?? 0) < 0.75 ? '#f59e0b' : '#16a34a';
  barres(
    'Temps moyen par élève',
    (c) => c.tempsMoyenSec,
    (c) => duree(c.tempsMoyenSec),
  );
  barres(
    'Réussite aux exercices',
    (c) => c.reussite,
    (c) => pct(c.reussite),
    (c) => couleurTaux(c.reussite),
  );
  barres(
    'Devoirs rendus',
    (c) => c.renduDevoirs,
    (c) => pct(c.renduDevoirs),
    (c) => couleurTaux(c.renduDevoirs),
  );
  r.section('Détail par classe');
  r.tableau(
    [
      { titre: 'Classe', w: 15 },
      { titre: 'Actifs', w: 10, align: 'center' },
      { titre: 'Temps moyen', w: 13, align: 'right' },
      { titre: 'Réussite', w: 11, align: 'right' },
      { titre: 'Tendance', w: 12, align: 'center' },
      { titre: 'Rendus', w: 10, align: 'right' },
      { titre: 'Moyenne', w: 11, align: 'right' },
      { titre: 'Risque', w: 18, align: 'center' },
    ],
    classes.map((c) => [
      `${c.nom} (${c.niveau})`,
      `${c.actifs} / ${c.nbEleves}`,
      duree(c.tempsMoyenSec),
      pct(c.reussite),
      c.tendance ? TENDANCE[c.tendance]! : '—',
      pct(c.renduDevoirs),
      note(c.moyenneDevoirs),
      c.risqueEleve
        ? PUCE.ko(`${c.risqueEleve} élevé`)
        : c.risqueMoyen
          ? PUCE.warn(`${c.risqueMoyen} moyen`)
          : PUCE.ok('aucun'),
    ]),
    'Aucune classe avec des élèves.',
  );
  const points: string[] = [];
  const parReussite = [...classes]
    .filter((c) => c.reussite !== null)
    .sort((a, b) => b.reussite! - a.reussite!);
  if (parReussite.length > 1)
    points.push(
      `Réussite la plus haute : ${parReussite[0]!.nom} (${pct(parReussite[0]!.reussite)}) ; la plus basse : ${parReussite[parReussite.length - 1]!.nom} (${pct(parReussite[parReussite.length - 1]!.reussite)}).`,
    );
  const baisse = classes.filter((c) => c.tendance === 'BAISSE').map((c) => c.nom);
  if (baisse.length)
    points.push(`Réussite en baisse ces dernières semaines : ${baisse.join(', ')}.`);
  const rendus = classes
    .filter((c) => c.renduDevoirs !== null && c.renduDevoirs < 0.6)
    .map((c) => c.nom);
  if (rendus.length) points.push(`Moins de 60 % des devoirs rendus : ${rendus.join(', ')}.`);
  if (risque)
    points.push(`${risque} élève(s) en risque élevé de décrochage, à contacter en priorité.`);
  if (!points.length) points.push('Aucun point d’attention particulier sur la période.');
  r.encadre('À retenir', points, '#0f766e', '#f0fdfa');
}
