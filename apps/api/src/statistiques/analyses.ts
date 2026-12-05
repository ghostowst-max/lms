/*
 * Analyses des statistiques (fonctions pures, testées dans `analyses.spec.ts`) : maîtrise par
 * compétence, évolution par semaine et tendance, position par rapport à la classe, répartition des
 * notes, régularité (calendrier, séries, heures), rétention des vidéos, risque de décrochage.
 * Les réglages sont regroupés dans `REGLES_ANALYSES` (modifiables sans toucher au reste).
 */

const JOUR_MS = 86_400_000;

export const REGLES_ANALYSES = {
  /** Fenêtre de l'évolution et du calendrier de régularité. */
  semaines: 12,
  /** Maîtrise d'une compétence : N réponses les plus récentes, poids DECROISSANCE^rang. */
  fenetreCompetence: 8,
  decroissance: 0.7,
  seuilAcquis: 0.8,
  seuilEnCours: 0.5,
  /** Tendance : pente minimale (par semaine) pour parler de hausse ou de baisse. */
  penteSignificative: 0.02,
  /** Position : écart relatif à la médiane en deçà duquel l'élève est « dans la moyenne ». */
  ecartPosition: 0.15,
  /** Risque de décrochage : poids des composantes (sur 100) et seuils de niveau. */
  risque: { inactivite: 35, reussite: 25, baisse: 20, devoirs: 20, eleve: 60, moyen: 35 },
  /** Inactivité : 0 risque jusqu'à 3 jours sans activité, risque maximal à 14 jours. */
  inactiviteMin: 3,
  inactiviteMax: 14,
} as const;

const moyenne = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const arrondi = (x: number, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
export const jourIso = (d: Date) => d.toISOString().slice(0, 10);

// ---------------------------------------------------------------------------- 1. compétences

export type NiveauCompetence = 'ACQUIS' | 'EN_COURS' | 'NON_ACQUIS';
export interface ReponseCompetence {
  competenceId: string;
  score: number;
  date: Date;
}
export interface MaitriseCompetence {
  maitrise: number;
  niveau: NiveauCompetence;
  reponses: number;
}

export function niveauCompetence(m: number): NiveauCompetence {
  if (m >= REGLES_ANALYSES.seuilAcquis) return 'ACQUIS';
  if (m >= REGLES_ANALYSES.seuilEnCours) return 'EN_COURS';
  return 'NON_ACQUIS';
}

/**
 * Maîtrise de chaque compétence : moyenne pondérée des réponses les plus récentes aux exercices
 * liés (même principe que la maîtrise par notion : le récent compte plus).
 */
export function maitriseCompetences(
  reponses: ReponseCompetence[],
): Map<string, MaitriseCompetence> {
  const groupes = new Map<string, ReponseCompetence[]>();
  for (const r of reponses)
    groupes.set(r.competenceId, [...(groupes.get(r.competenceId) ?? []), r]);
  const res = new Map<string, MaitriseCompetence>();
  for (const [id, g] of groupes) {
    const recentes = [...g]
      .sort((a, b) => b.date.getTime() - a.date.getTime())
      .slice(0, REGLES_ANALYSES.fenetreCompetence);
    let s = 0;
    let p = 0;
    recentes.forEach((r, i) => {
      const w = REGLES_ANALYSES.decroissance ** i;
      s += w * Math.max(0, Math.min(1, r.score));
      p += w;
    });
    const maitrise = arrondi(s / p);
    res.set(id, { maitrise, niveau: niveauCompetence(maitrise), reponses: g.length });
  }
  return res;
}

// ---------------------------------------------------------------------------- 2. évolution

/** Lundi (UTC) de la semaine d'une date, au format AAAA-MM-JJ. */
export function lundi(d: Date): string {
  const j = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const decalage = (j.getUTCDay() + 6) % 7; // lundi = 0
  return jourIso(new Date(j.getTime() - decalage * JOUR_MS));
}

/** Les N dernières semaines (lundis), la plus ancienne d'abord, la semaine en cours comprise. */
export function semaines(fin: Date, n: number = REGLES_ANALYSES.semaines): string[] {
  const dernier = new Date(`${lundi(fin)}T00:00:00Z`).getTime();
  return Array.from({ length: n }, (_, i) =>
    jourIso(new Date(dernier - (n - 1 - i) * 7 * JOUR_MS)),
  );
}

export interface PointSemaine {
  semaine: string;
  /** Réussite moyenne aux exercices corrigés de la semaine (0-1), null sans réponse. */
  reussite: number | null;
  reponses: number;
  /** Moyenne des devoirs clos cette semaine (sur 20), null sans devoir. */
  note20: number | null;
}

export function evolution(
  reponses: { score: number; date: Date }[],
  notes: { note20: number; date: Date }[],
  liste: string[],
): PointSemaine[] {
  const idx = new Map(liste.map((s, i) => [s, i]));
  const sc: number[][] = liste.map(() => []);
  const nt: number[][] = liste.map(() => []);
  for (const r of reponses) {
    const i = idx.get(lundi(r.date));
    if (i !== undefined) sc[i]!.push(r.score);
  }
  for (const n of notes) {
    const i = idx.get(lundi(n.date));
    if (i !== undefined) nt[i]!.push(n.note20);
  }
  return liste.map((semaine, i) => {
    const r = moyenne(sc[i]!);
    const n = moyenne(nt[i]!);
    return {
      semaine,
      reussite: r === null ? null : arrondi(r),
      reponses: sc[i]!.length,
      note20: n === null ? null : arrondi(n, 1),
    };
  });
}

export type SensTendance = 'HAUSSE' | 'STABLE' | 'BAISSE';
export interface Tendance {
  /** Variation moyenne par semaine (régression linéaire), null si moins de 3 semaines notées. */
  pente: number | null;
  sens: SensTendance | null;
}

/** Tendance d'une série hebdomadaire (semaines sans donnée ignorées, au moins 3 points). */
export function tendance(valeurs: (number | null)[]): Tendance {
  const pts = valeurs.flatMap((v, i) => (v === null ? [] : [[i, v] as const]));
  if (pts.length < 3) return { pente: null, sens: null };
  const mx = moyenne(pts.map((p) => p[0]))!;
  const my = moyenne(pts.map((p) => p[1]))!;
  const num = pts.reduce((s, [x, y]) => s + (x - mx) * (y - my), 0);
  const den = pts.reduce((s, [x]) => s + (x - mx) ** 2, 0);
  const pente = den ? num / den : 0;
  const seuil = REGLES_ANALYSES.penteSignificative;
  return {
    pente: arrondi(pente, 3),
    sens: pente >= seuil ? 'HAUSSE' : pente <= -seuil ? 'BAISSE' : 'STABLE',
  };
}

// ---------------------------------------------------------------------------- 3. position

export function mediane(xs: number[]): number | null {
  if (!xs.length) return null;
  const t = [...xs].sort((a, b) => a - b);
  const m = Math.floor(t.length / 2);
  return t.length % 2 ? t[m]! : (t[m - 1]! + t[m]!) / 2;
}

export type Position = 'AU_DESSUS' | 'DANS' | 'EN_DESSOUS';
export interface Comparaison {
  eleve: number | null;
  mediane: number | null;
  position: Position | null;
}

/**
 * Valeur de l'élève comparée à la médiane de la classe : « dans la moyenne » si l'écart reste
 * sous 15 % de la médiane (ou sous `plancher`, pour les petites valeurs).
 */
export function comparer(
  eleve: number | null,
  classe: (number | null)[],
  plancher = 0,
): Comparaison {
  const med = mediane(classe.flatMap((v) => (v === null ? [] : [v])));
  if (eleve === null || med === null) return { eleve, mediane: med, position: null };
  const tolerance = Math.max(Math.abs(med) * REGLES_ANALYSES.ecartPosition, plancher);
  return {
    eleve,
    mediane: arrondi(med, 3),
    position:
      eleve > med + tolerance ? 'AU_DESSUS' : eleve < med - tolerance ? 'EN_DESSOUS' : 'DANS',
  };
}

// ---------------------------------------------------------------------------- 4. répartition

export interface RepartitionNotes {
  /** Effectifs des tranches [0-5[, [5-10[, [10-15[, [15-20]. */
  tranches: [number, number, number, number];
  /** Part des notes ≥ 10/20, null sans note. */
  auDessus10: number | null;
}

export function repartitionNotes(notes20: number[]): RepartitionNotes {
  const tranches: [number, number, number, number] = [0, 0, 0, 0];
  for (const n of notes20) tranches[Math.min(3, Math.max(0, Math.floor(n / 5)))]! += 1;
  return {
    tranches,
    auDessus10: notes20.length
      ? arrondi(notes20.filter((n) => n >= 10).length / notes20.length)
      : null,
  };
}

// ---------------------------------------------------------------------------- 5. régularité

export interface JourCalendrier {
  jour: string;
  /** Minutes de lecture et de vidéo. */
  minutes: number;
  /** Réponses (exercices et activités). */
  reponses: number;
}
export interface Regularite {
  calendrier: JourCalendrier[];
  joursActifs: number;
  plusLongueSerie: number;
  serieActuelle: number;
  /** Réponses par heure de la journée (0-23, fuseau de l'établissement). */
  heures: number[];
  /** Réponses et jours actifs par jour de la semaine (lundi = 0). */
  joursSemaine: number[];
}

/** Heure et jour de semaine d'un instant dans un fuseau donné (Intl, sans dépendance). */
export function heureLocale(d: Date, fuseau: string): { heure: number; jourSemaine: number } {
  const p = new Intl.DateTimeFormat('en-GB', {
    timeZone: fuseau,
    hour: 'numeric',
    hourCycle: 'h23',
    weekday: 'short',
  }).formatToParts(d);
  const h = Number(p.find((x) => x.type === 'hour')?.value ?? 0);
  const w = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(
    p.find((x) => x.type === 'weekday')?.value ?? 'Mon',
  );
  return { heure: h % 24, jourSemaine: Math.max(0, w) };
}

/**
 * Calendrier jour par jour (des `nbJours` derniers jours), jours actifs, plus longue série de jours
 * consécutifs et série en cours, heures et jours où l'élève (ou la classe) travaille.
 * Temps : par jour seulement (`ActiviteJour`) ; heures : réponses horodatées uniquement.
 */
export function regularite(
  temps: { jour: string; sec: number }[],
  reponses: Date[],
  fin: Date,
  nbJours: number,
  fuseau: string,
): Regularite {
  const debut = new Date(`${jourIso(fin)}T00:00:00Z`).getTime() - (nbJours - 1) * JOUR_MS;
  const jours = Array.from({ length: nbJours }, (_, i) => jourIso(new Date(debut + i * JOUR_MS)));
  const parJour = new Map(jours.map((j) => [j, { minutes: 0, reponses: 0 }]));
  for (const t of temps) {
    const x = parJour.get(t.jour);
    if (x) x.minutes += t.sec / 60;
  }
  const heures = Array.from({ length: 24 }, () => 0);
  const joursSemaine = Array.from({ length: 7 }, () => 0);
  for (const d of reponses) {
    const x = parJour.get(jourIso(d));
    if (x) x.reponses += 1;
    if (d.getTime() >= debut) {
      const l = heureLocale(d, fuseau);
      heures[l.heure]! += 1;
      joursSemaine[l.jourSemaine]! += 1;
    }
  }
  const calendrier = jours.map((jour) => {
    const x = parJour.get(jour)!;
    return { jour, minutes: Math.round(x.minutes), reponses: x.reponses };
  });
  let plusLongue = 0;
  let courante = 0;
  for (const j of calendrier) {
    courante = j.minutes > 0 || j.reponses > 0 ? courante + 1 : 0;
    plusLongue = Math.max(plusLongue, courante);
  }
  // Série en cours : jusqu'à aujourd'hui (ou hier, si l'élève n'a pas encore travaillé aujourd'hui).
  let actuelle = 0;
  for (let i = calendrier.length - 1; i >= 0; i--) {
    const j = calendrier[i]!;
    if (j.minutes > 0 || j.reponses > 0) actuelle++;
    else if (i === calendrier.length - 1) continue;
    else break;
  }
  return {
    calendrier,
    joursActifs: calendrier.filter((j) => j.minutes > 0 || j.reponses > 0).length,
    plusLongueSerie: plusLongue,
    serieActuelle: actuelle,
    heures,
    joursSemaine,
  };
}

// ---------------------------------------------------------------------------- 7. rétention vidéo

/** Élèves ayant atteint 25, 50, 75 et 100 % de la vidéo (100 % = 90 %, comme « terminée »). */
export function retention(fractions: number[]): { seuil: number; eleves: number }[] {
  return [25, 50, 75, 100].map((seuil) => ({
    seuil,
    eleves: fractions.filter((f) => f >= (seuil === 100 ? 0.9 : seuil / 100)).length,
  }));
}

// ---------------------------------------------------------------------------- 9. risque

export type NiveauRisque = 'ELEVE' | 'MOYEN' | 'FAIBLE';
export type RaisonRisque = 'INACTIVITE' | 'REUSSITE' | 'BAISSE' | 'DEVOIRS';
export interface EntreeRisque {
  /** Jours depuis la dernière activité (null = jamais actif). */
  joursInactif: number | null;
  /** Réussite aux exercices sur la période (null = pas de réponse). */
  reussite: number | null;
  /** Pente de la réussite par semaine (null = pas assez de semaines). */
  pente: number | null;
  devoirsClos: number;
  devoirsNonRendus: number;
}
export interface Risque {
  score: number;
  niveau: NiveauRisque;
  /** Raisons principales (composante ≥ 40 % de son maximum), de la plus forte à la plus faible. */
  raisons: RaisonRisque[];
}

/**
 * Score de risque de décrochage (0-100) : inactivité, réussite faible, réussite en baisse,
 * devoirs non rendus. Une composante sans objet (pas de devoir clos, pas de réussite mesurée)
 * est retirée et les poids sont renormalisés.
 */
export function risqueDecrochage(e: EntreeRisque): Risque {
  const R = REGLES_ANALYSES;
  const comps: { cle: RaisonRisque; poids: number; v: number }[] = [];
  const jours = e.joursInactif ?? R.inactiviteMax;
  comps.push({
    cle: 'INACTIVITE',
    poids: R.risque.inactivite,
    v: Math.min(1, Math.max(0, (jours - R.inactiviteMin) / (R.inactiviteMax - R.inactiviteMin))),
  });
  if (e.reussite !== null)
    comps.push({
      cle: 'REUSSITE',
      poids: R.risque.reussite,
      v: Math.min(1, Math.max(0, (0.75 - e.reussite) / 0.5)),
    });
  if (e.pente !== null)
    comps.push({
      cle: 'BAISSE',
      poids: R.risque.baisse,
      v: Math.min(1, Math.max(0, -e.pente / 0.08)),
    });
  if (e.devoirsClos > 0)
    comps.push({ cle: 'DEVOIRS', poids: R.risque.devoirs, v: e.devoirsNonRendus / e.devoirsClos });
  const total = comps.reduce((s, c) => s + c.poids, 0);
  const score = Math.round((comps.reduce((s, c) => s + c.poids * c.v, 0) / total) * 100);
  return {
    score,
    niveau: score >= R.risque.eleve ? 'ELEVE' : score >= R.risque.moyen ? 'MOYEN' : 'FAIBLE',
    raisons: comps
      .filter((c) => c.v >= 0.4)
      .sort((a, b) => b.poids * b.v - a.poids * a.v)
      .map((c) => c.cle),
  };
}
