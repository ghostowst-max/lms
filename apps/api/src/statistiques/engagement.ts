/**
 * Score d'engagement d'un élève (0-100) sur une période : il mesure l'EFFORT et la PRÉSENCE, pas la
 * réussite (la réussite reste un indicateur séparé). Sept composantes, chacune ramenée entre 0 et 1
 * par rapport à un objectif raisonnable pour la période, puis pondérées. Une composante sans objet
 * (aucune vidéo dans les cours, aucun devoir clos…) est retirée et les poids sont renormalisés.
 */

export type NiveauEngagement = 'TRES_ENGAGE' | 'ENGAGE' | 'PEU_ENGAGE' | 'DECROCHE';
export type CleComposante =
  'regularite' | 'temps' | 'lecons' | 'videos' | 'pratique' | 'devoirs' | 'connexions';

export interface DonneesEngagement {
  /** Durée de la période en jours. */
  jours: number;
  /** Jours distincts avec une activité (lecture, vidéo, exercice, activité, connexion). */
  joursActifs: number;
  /** Temps d'apprentissage sur la période (lecture ou vidéo), en secondes. */
  tempsSec: number;
  leconsTotal: number;
  leconsTerminees: number;
  leconsCommencees: number;
  videosTotal: number;
  videosTerminees: number;
  videosCommencees: number;
  /** Réponses à des exercices + tentatives dans les activités et jeux, sur la période. */
  pratique: number;
  devoirsClos: number;
  devoirsRendus: number;
  /** Connexions réussies à la plateforme sur la période. */
  connexions: number;
}

export interface Composante {
  cle: CleComposante;
  /** Valeur 0-1 (objectif atteint = 1). */
  valeur: number;
  poids: number;
  /** Valeur brute et objectif, pour l'affichage (« 6 jours sur 12 attendus »). */
  brut: number;
  objectif: number;
}

export interface Engagement {
  score: number;
  niveau: NiveauEngagement;
  composantes: Composante[];
}

/** Objectifs (par semaine de période) et poids. Modifiables ici, en un seul endroit. */
export const REGLES_ENGAGEMENT = {
  /** Jours actifs attendus par semaine. */
  joursParSemaine: 3,
  /** Minutes d'apprentissage attendues par semaine. */
  minutesParSemaine: 60,
  /** Exercices / tentatives d'activités attendus par semaine. */
  pratiqueParSemaine: 5,
  /** Connexions attendues par semaine. */
  connexionsParSemaine: 2,
  poids: {
    regularite: 20,
    temps: 20,
    lecons: 15,
    videos: 10,
    pratique: 15,
    devoirs: 10,
    connexions: 10,
  } satisfies Record<CleComposante, number>,
} as const;

const borne = (x: number) => Math.max(0, Math.min(1, x));

export function niveauEngagement(score: number): NiveauEngagement {
  if (score >= 70) return 'TRES_ENGAGE';
  if (score >= 45) return 'ENGAGE';
  if (score >= 25) return 'PEU_ENGAGE';
  return 'DECROCHE';
}

export function calculerEngagement(d: DonneesEngagement): Engagement {
  const R = REGLES_ENGAGEMENT;
  const semaines = Math.max(1, d.jours) / 7;
  const obj = (parSemaine: number) => Math.max(1, Math.round(parSemaine * semaines));
  const brutes: (Omit<Composante, 'poids'> | null)[] = [
    {
      cle: 'regularite',
      brut: d.joursActifs,
      objectif: Math.min(d.jours, obj(R.joursParSemaine)),
      valeur: 0,
    },
    {
      cle: 'temps',
      brut: Math.round(d.tempsSec / 60),
      objectif: obj(R.minutesParSemaine),
      valeur: 0,
    },
    d.leconsTotal > 0
      ? {
          cle: 'lecons',
          brut: d.leconsTerminees,
          objectif: d.leconsTotal,
          // Une leçon commencée compte pour moitié.
          valeur: borne((d.leconsTerminees + 0.5 * d.leconsCommencees) / d.leconsTotal),
        }
      : null,
    d.videosTotal > 0
      ? {
          cle: 'videos',
          brut: d.videosTerminees,
          objectif: d.videosTotal,
          valeur: borne((d.videosTerminees + 0.5 * d.videosCommencees) / d.videosTotal),
        }
      : null,
    { cle: 'pratique', brut: d.pratique, objectif: obj(R.pratiqueParSemaine), valeur: 0 },
    d.devoirsClos > 0
      ? {
          cle: 'devoirs',
          brut: d.devoirsRendus,
          objectif: d.devoirsClos,
          valeur: borne(d.devoirsRendus / d.devoirsClos),
        }
      : null,
    { cle: 'connexions', brut: d.connexions, objectif: obj(R.connexionsParSemaine), valeur: 0 },
  ];
  const composantes: Composante[] = brutes
    .filter((c): c is Omit<Composante, 'poids'> => c !== null)
    .map((c) => ({
      ...c,
      // Composantes « volume » : rapport à l'objectif ; les autres sont déjà calculées.
      valeur:
        c.cle === 'lecons' || c.cle === 'videos' || c.cle === 'devoirs'
          ? c.valeur
          : borne(c.brut / c.objectif),
      poids: R.poids[c.cle],
    }));
  const totalPoids = composantes.reduce((s, c) => s + c.poids, 0);
  const score = Math.round(
    (100 * composantes.reduce((s, c) => s + c.valeur * c.poids, 0)) / Math.max(1, totalPoids),
  );
  return { score, niveau: niveauEngagement(score), composantes };
}
