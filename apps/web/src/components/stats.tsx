'use client';

import { ReactNode, useId, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PERIODES_STATS } from '@lms/shared';
import { Personnage } from './personnage';
import { Icon } from './ui';

/* ---------- Types renvoyés par /statistiques ---------- */

export type Alerte = 'INACTIF' | 'DIFFICULTE' | 'DEVOIRS';

export type NiveauEngagement = 'TRES_ENGAGE' | 'ENGAGE' | 'PEU_ENGAGE' | 'DECROCHE';
export type CleComposante =
  'regularite' | 'temps' | 'lecons' | 'videos' | 'pratique' | 'devoirs' | 'connexions';
export interface Engagement {
  score: number;
  niveau: NiveauEngagement;
  composantes: {
    cle: CleComposante;
    valeur: number;
    poids: number;
    brut: number;
    objectif: number;
  }[];
}

export interface JourStat {
  jour: string;
  lectureSec: number;
  videoSec: number;
  actifs: number;
}

export interface IndicateursEleve {
  engagement: Engagement;
  joursActifs: number;
  connexions: number;
  tentativesActivites: number;
  tempsPeriodeSec: number;
  videoPeriodeSec: number;
  tempsLeconsSec: number;
  videoSec: number;
  videosTerminees: number;
  leconsTerminees: number;
  leconsTotal: number;
  exercices: number;
  reussite: number | null;
  moyenneDevoirs: number | null;
  devoirsRendus: number;
  devoirsTotal: number;
  derniereActivite: string | null;
  alertes: Alerte[];
}

/* ---------- Analyses avancées (compétences, évolution, régularité, risque…) ---------- */

export type NiveauCompetence = 'ACQUIS' | 'EN_COURS' | 'NON_ACQUIS';
export type SensTendance = 'HAUSSE' | 'STABLE' | 'BAISSE';
export type Position = 'AU_DESSUS' | 'DANS' | 'EN_DESSOUS';
export type NiveauRisque = 'ELEVE' | 'MOYEN' | 'FAIBLE';
export type RaisonRisque = 'INACTIVITE' | 'REUSSITE' | 'BAISSE' | 'DEVOIRS';
export interface MaitriseCompetence {
  maitrise: number;
  niveau: NiveauCompetence;
  reponses: number;
}
export interface Competence {
  id: string;
  code: string;
  libelle: string;
}
export interface PointSemaine {
  semaine: string;
  reussite: number | null;
  reponses: number;
  note20: number | null;
}
export interface Tendance {
  pente: number | null;
  sens: SensTendance | null;
}
export interface Comparaison {
  eleve: number | null;
  mediane: number | null;
  position: Position | null;
}
export interface Risque {
  score: number;
  niveau: NiveauRisque;
  raisons: RaisonRisque[];
}
export interface JourCalendrier {
  jour: string;
  minutes: number;
  reponses: number;
  /** Classe seulement : élèves actifs ce jour-là. */
  actifs?: number;
}
export interface TempsMatiere {
  matiere: string;
  code: string;
  sec: number;
}
export interface RepartitionNotes {
  tranches: [number, number, number, number];
  auDessus10: number | null;
}

export interface ClasseResume {
  id: string;
  nom: string;
  niveau: string;
  nbEleves: number;
}

export interface StatsClasse {
  classe: { id: string; nom: string; niveau: string };
  periode: { jours: number; debut: string };
  kpis: {
    eleves: number;
    actifs: number;
    actifsPrecedent: number;
    tempsSec: number;
    tempsPrecedentSec: number;
    videoSec: number;
    leconsTerminees: number;
    leconsTotal: number;
    achevement: number | null;
    exercices: number;
    engagementMoyen: number | null;
    engagementNiveaux: { niveau: NiveauEngagement; eleves: number }[];
    connexions: number;
    reussite: number | null;
    moyenneDevoirs: number | null;
    aCorriger: number;
  };
  jours: JourStat[];
  eleves: ({ id: string; prenom: string; nom: string; genre?: string | null } & IndicateursEleve & {
      tendance: Tendance;
      risque: Risque;
      plusLongueSerie: number;
    })[];
  competences: {
    liste: Competence[];
    eleves: {
      id: string;
      prenom: string;
      nom: string;
      niveaux: Record<string, MaitriseCompetence>;
    }[];
  };
  evolution: PointSemaine[];
  tendance: Tendance;
  regularite: {
    calendrier: JourCalendrier[];
    heures: number[];
    joursSemaine: number[];
    joursActifsMoyen: number | null;
    plusLongueSerieMediane: number | null;
  };
  activites: {
    id: string;
    titre: string;
    integre: boolean;
    cours: string;
    eleves: number;
    reponses: number;
    reussite: number | null;
  }[];
  risques: ({ id: string; prenom: string; nom: string; tendance: SensTendance | null } & Risque)[];
  tempsMatieres: TempsMatiere[];
  cours: {
    id: string;
    titre: string;
    matiere: string;
    matiereCode: string;
    nbLecons: number;
    achevement: number | null;
    tempsSec: number;
    lecons: {
      id: string;
      titre: string;
      terminees: number;
      commencees: number;
      tempsSec: number;
    }[];
  }[];
  videos: {
    coursTitre: string;
    leconId: string;
    leconTitre: string;
    index: number;
    titre: string;
    dureeSec: number;
    spectateurs: number;
    terminees: number;
    eleves: number;
    secondesTotal: number;
    completionMoyenne: number | null;
    retention: { seuil: number; eleves: number }[];
  }[];
  devoirs: {
    id: string;
    titre: string;
    fermeLe: string;
    rendus: number;
    eleves: number;
    moyenne20: number | null;
    repartition: RepartitionNotes;
  }[];
  exercices: {
    id: string;
    titre: string;
    tentatives: number;
    eleves: number;
    reussite: number | null;
  }[];
}

export interface StatsEleve {
  eleve: { id: string; prenom: string; nom: string; genre?: string | null };
  classe: { id: string; nom: string; niveau: string };
  periode: { jours: number; debut: string };
  kpis: IndicateursEleve;
  jours: JourStat[];
  cours: {
    id: string;
    titre: string;
    matiere: string;
    matiereCode: string;
    lecons: {
      id: string;
      titre: string;
      termine: boolean;
      position: number;
      tempsSec: number;
      vueLe: string | null;
    }[];
  }[];
  videos: {
    coursTitre: string;
    leconId: string;
    leconTitre: string;
    index: number;
    titre: string;
    dureeSec: number;
    secondesVues: number;
    positionMax: number;
    termine: boolean;
    vueLe: string | null;
  }[];
  exercices: {
    id: string;
    titre: string;
    tentatives: number;
    meilleurScore: number;
    dernierScore: number;
    dernierResultat: string;
    derniereFois: string;
  }[];
  devoirs: {
    id: string;
    titre: string;
    fermeLe: string;
    ferme: boolean;
    rendu: boolean;
    total: number;
    sur: number;
    note20: number | null;
    enAttente: boolean;
  }[];
  activites: {
    jeuId: string;
    titre: string;
    cours: string;
    reponses: number;
    tentatives: number;
    misAJourLe: string;
    reussite: number | null;
    reussiteClasse: number | null;
  }[];
  comparaisons: Record<
    | 'tempsPeriodeSec'
    | 'joursActifs'
    | 'leconsTerminees'
    | 'exercices'
    | 'reussite'
    | 'moyenneDevoirs'
    | 'engagement',
    Comparaison
  >;
  competences: (Competence & MaitriseCompetence)[];
  evolution: PointSemaine[];
  evolutionClasse: PointSemaine[];
  tendance: Tendance;
  regularite: {
    calendrier: JourCalendrier[];
    joursActifs: number;
    plusLongueSerie: number;
    serieActuelle: number;
    heures: number[];
    joursSemaine: number[];
  };
  risque: Risque;
  tempsMatieres: TempsMatiere[];
}

export interface StatsEtablissement {
  periode: { jours: number };
  classes: (ClasseResume & {
    actifs: number;
    tempsMoyenSec: number;
    reussite: number | null;
    renduDevoirs: number | null;
    moyenneDevoirs: number | null;
    engagementMoyen: number | null;
    risqueEleve: number;
    risqueMoyen: number;
    tendance: SensTendance | null;
  })[];
}

/* ---------- Formats ---------- */

/** Durée lisible : « 2 h 05 min », « 12 min », « 40 s ». */
export function useDuree() {
  const t = useTranslations('stats.duration');
  return (sec: number) => {
    const s = Math.max(0, Math.round(sec));
    if (s === 0) return t('zero');
    if (s < 60) return t('s', { s });
    const h = Math.floor(s / 3600);
    const m = Math.round((s % 3600) / 60);
    return h > 0 ? t('h', { h, m: String(m).padStart(2, '0') }) : t('m', { m });
  };
}

/** Date relative courte : « Aujourd'hui », « Hier », « Il y a 5 jours », sinon la date. */
export function useQuand() {
  const t = useTranslations('stats');
  const locale = useLocale();
  return (iso: string | null) => {
    if (!iso) return t('never');
    const d = new Date(iso);
    const jours = Math.floor((Date.now() - d.getTime()) / 86_400_000);
    if (jours <= 0 && new Date().toDateString() === d.toDateString()) return t('today');
    if (jours <= 1) return t('yesterday');
    if (jours < 30) return t('daysAgo', { n: jours });
    return d.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
  };
}

export const pct = (x: number | null | undefined) =>
  x === null || x === undefined ? '—' : `${Math.round(x * 100)} %`;
export const sur20 = (x: number | null | undefined) =>
  x === null || x === undefined
    ? '—'
    : `${(Math.round(x * 10) / 10).toString().replace('.', ',')}/20`;

/* ---------- Indicateur (tuile) ---------- */

const TEINTES = {
  violet: { fond: 'linear-gradient(135deg, #3b4fd8, #6d28d9)' },
  turquoise: { fond: 'linear-gradient(135deg, #0d9488, #0284c7)' },
  rose: { fond: 'linear-gradient(135deg, #8b5cf6, #d946ef)' },
  orange: { fond: 'linear-gradient(135deg, #f59e0b, #ea580c)' },
  vert: { fond: 'linear-gradient(135deg, #16a34a, #0d9488)' },
  bleu: { fond: 'linear-gradient(135deg, #0ea5e9, #3b4fd8)' },
};

export function Kpi({
  label,
  valeur,
  detail,
  evolution,
  icone,
  teinte = 'violet',
}: {
  label: string;
  valeur: string;
  detail?: ReactNode;
  /** Variation par rapport à la période précédente (texte déjà formaté + sens). */
  evolution?: { texte: string; sens: 'hausse' | 'baisse' | 'stable' };
  icone: string;
  teinte?: keyof typeof TEINTES;
}) {
  return (
    <div className="card flex flex-col gap-3 p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-card"
          style={{ background: TEINTES[teinte].fond }}
        >
          <Icon d={icone} size={20} />
        </span>
        <span className="text-sm font-semibold text-muted">{label}</span>
      </div>
      <span className="font-display text-[1.75rem] font-extrabold leading-none tracking-tight text-text">
        {valeur}
      </span>
      {(detail || evolution) && (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
          {evolution && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${
                evolution.sens === 'hausse'
                  ? 'bg-success-bg text-success'
                  : evolution.sens === 'baisse'
                    ? 'bg-danger-bg text-danger'
                    : 'bg-surface-2 text-body'
              }`}
            >
              <span aria-hidden="true">
                {evolution.sens === 'hausse' ? '▲' : evolution.sens === 'baisse' ? '▼' : '='}
              </span>
              {evolution.texte}
            </span>
          )}
          {detail}
        </span>
      )}
    </div>
  );
}

/** Variation relative entre deux valeurs, pour `Kpi.evolution`. */
export function evolution(actuel: number, precedent: number) {
  if (precedent <= 0) return actuel > 0 ? { sens: 'hausse' as const, ratio: null } : null;
  const r = (actuel - precedent) / precedent;
  return {
    sens:
      Math.abs(r) < 0.05 ? ('stable' as const) : r > 0 ? ('hausse' as const) : ('baisse' as const),
    ratio: r,
  };
}

/* ---------- Barre horizontale avec valeur ---------- */

export function Barre({
  valeur,
  label,
  couleur = 'var(--color-primary)',
  texte,
}: {
  /** 0 à 1, ou null (pas de donnée). */
  valeur: number | null;
  label: string;
  couleur?: string;
  texte?: string;
}) {
  const v = valeur === null ? 0 : Math.max(0, Math.min(1, valeur));
  return (
    <span className="flex min-w-[7rem] items-center gap-2">
      <span
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(v * 100)}
        className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2 ring-1 ring-inset ring-border"
      >
        <span
          className="block h-full rounded-full"
          style={{ width: `${v * 100}%`, background: couleur }}
        />
      </span>
      <span className="w-12 shrink-0 text-end text-sm font-semibold tabular-nums text-text">
        {texte ?? pct(valeur)}
      </span>
    </span>
  );
}

/** Couleur d'un taux (réussite, achèvement) : rouge < 50 %, orange < 75 %, vert sinon. */
export const couleurTaux = (x: number | null) =>
  x === null ? 'var(--color-border)' : x < 0.5 ? '#dc2626' : x < 0.75 ? '#d97706' : '#16a34a';

/* ---------- Signalements ---------- */

export function Alertes({ alertes }: { alertes: Alerte[] }) {
  const t = useTranslations('stats.watch');
  if (!alertes.length) return null;
  return (
    <span className="flex flex-wrap gap-1.5">
      {alertes.map((a) => (
        <span
          key={a}
          className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold ${
            a === 'DIFFICULTE' ? 'bg-danger-bg text-danger' : 'bg-warning-bg text-warning'
          }`}
        >
          <span aria-hidden="true">!</span>
          {t(`short${a}`)}
        </span>
      ))}
    </span>
  );
}

/* ---------- Avatar (initiales) ---------- */

const COULEURS_AVATAR = ['#6d28d9', '#0f766e', '#c2410c', '#1d4ed8', '#be185d', '#15803d'];
export function Avatar({
  prenom,
  nom,
  taille = 36,
  genre,
  id,
}: {
  prenom: string;
  nom: string;
  taille?: number;
  /** Si renseigné : personnage dessiné (fille / garçon) au lieu des initiales. */
  genre?: string | null;
  id?: string;
}) {
  if (genre === 'F' || genre === 'M')
    return <Personnage genre={genre} graine={id ?? `${prenom} ${nom}`} taille={taille} />;
  const n = [...`${prenom}${nom}`].reduce((s, c) => s + c.charCodeAt(0), 0);
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{
        width: taille,
        height: taille,
        fontSize: taille * 0.38,
        background: COULEURS_AVATAR[n % COULEURS_AVATAR.length],
      }}
    >
      {(prenom[0] ?? '').toUpperCase()}
      {(nom[0] ?? '').toUpperCase()}
    </span>
  );
}

/* ---------- Choix de la période ---------- */

export function ChoixPeriode({
  valeur,
  onChange,
}: {
  valeur: number;
  onChange: (j: number) => void;
}) {
  const t = useTranslations('stats');
  return (
    <div
      role="radiogroup"
      aria-label={t('period')}
      className="flex rounded-full border border-border bg-surface-2 p-1"
    >
      {PERIODES_STATS.map((j) => (
        <button
          key={j}
          type="button"
          role="radio"
          aria-checked={valeur === j}
          onClick={() => onChange(j)}
          className={`min-h-9 rounded-full px-3.5 text-sm font-semibold transition-colors ${
            valeur === j
              ? 'bg-surface text-text shadow-[0_1px_3px_rgba(23,32,51,.18)]'
              : 'text-muted hover:text-text'
          }`}
        >
          {t('days', { n: j })}
        </button>
      ))}
    </div>
  );
}

/* ---------- Graphique d'activité (barres empilées lecture + vidéo) ---------- */

export function GrapheActivite({ jours, titre }: { jours: JourStat[]; titre?: string }) {
  const t = useTranslations('stats.chart');
  const duree = useDuree();
  const locale = useLocale();
  const [survol, setSurvol] = useState<number | null>(null);
  const idTitre = useId();
  const minutes = jours.map((j) => (j.lectureSec + j.videoSec) / 60);
  const max = Math.max(...minutes, 0);
  // Graduation « ronde » : 3 lignes de repère.
  const pas =
    max <= 0
      ? 10
      : ([1, 2, 5, 10, 15, 30, 60, 120, 300, 600].find((p) => p * 3 >= max) ?? Math.ceil(max / 3));
  const haut = pas * 3;
  const etiquette = (iso: string, long = false) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale, {
      timeZone: 'UTC',
      ...(long
        ? { weekday: 'long', day: 'numeric', month: 'long' }
        : jours.length <= 7
          ? { weekday: 'short' }
          : { day: 'numeric', month: 'numeric' }),
    });
  const tousVides = max <= 0;
  const frequenceEtiquette = jours.length <= 7 ? 1 : jours.length <= 31 ? 5 : 15;

  return (
    <figure className="card flex flex-col gap-4 p-5 sm:p-6" aria-labelledby={idTitre}>
      <figcaption className="flex flex-wrap items-center justify-between gap-3">
        <span id={idTitre} className="font-display text-lg font-bold text-text">
          {titre ?? t('title')}
        </span>
        <span className="flex flex-wrap gap-4 text-sm text-body">
          <span className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-3 w-3 rounded-[3px]"
              style={{ background: 'var(--serie-lecture)' }}
            />
            {t('reading')}
          </span>
          <span className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-3 w-3 rounded-[3px]"
              style={{ background: 'var(--serie-video)' }}
            />
            {t('video')}
          </span>
        </span>
      </figcaption>

      <div className="relative" aria-hidden="true">
        {/* Repères horizontaux discrets */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-48">
          {[3, 2, 1, 0].map((k) => (
            <div
              key={k}
              className="absolute inset-x-0 flex items-center gap-2"
              style={{ top: `${((3 - k) / 3) * 100}%` }}
            >
              <span className="w-12 shrink-0 -translate-y-1/2 text-end text-[11px] tabular-nums text-muted">
                {t('minutes', { n: k * pas })}
              </span>
              <span
                className="h-px flex-1 -translate-y-1/2 bg-border"
                style={k === 0 ? undefined : { opacity: 0.5 }}
              />
            </div>
          ))}
        </div>
        <div className="ms-14 flex h-48 items-end gap-[3px]" onMouseLeave={() => setSurvol(null)}>
          {jours.map((j, i) => {
            const lecture = j.lectureSec / 60;
            const video = j.videoSec / 60;
            const actif = survol === i;
            return (
              <div
                key={j.jour}
                className="relative flex h-full min-w-0 flex-1 flex-col justify-end"
                onMouseEnter={() => setSurvol(i)}
              >
                {actif && <div className="absolute inset-x-0 inset-y-0 rounded-md bg-surface-2" />}
                <div
                  className="relative flex flex-col justify-end gap-[2px]"
                  style={{ height: `${haut ? ((lecture + video) / haut) * 100 : 0}%` }}
                >
                  {lecture > 0 && (
                    <div
                      className="w-full rounded-t-[4px]"
                      style={{
                        flexGrow: lecture,
                        background: 'var(--serie-lecture)',
                        minHeight: 2,
                      }}
                    />
                  )}
                  {video > 0 && (
                    <div
                      className={`w-full ${lecture > 0 ? '' : 'rounded-t-[4px]'}`}
                      style={{ flexGrow: video, background: 'var(--serie-video)', minHeight: 2 }}
                    />
                  )}
                </div>
                {actif && (
                  <div
                    className={`pointer-events-none absolute top-0 z-10 w-max min-w-[11rem] rounded-xl border border-border bg-surface p-3 text-sm shadow-card ${
                      i > jours.length / 2 ? 'end-0' : 'start-0'
                    }`}
                  >
                    <p className="mb-1.5 font-bold capitalize text-text">
                      {etiquette(j.jour, true)}
                    </p>
                    <p className="flex items-center justify-between gap-4 text-body">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-[3px]"
                          style={{ background: 'var(--serie-lecture)' }}
                        />
                        {t('reading')}
                      </span>
                      <span className="font-semibold tabular-nums text-text">
                        {duree(j.lectureSec)}
                      </span>
                    </p>
                    <p className="flex items-center justify-between gap-4 text-body">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-[3px]"
                          style={{ background: 'var(--serie-video)' }}
                        />
                        {t('video')}
                      </span>
                      <span className="font-semibold tabular-nums text-text">
                        {duree(j.videoSec)}
                      </span>
                    </p>
                    <p className="mt-1.5 border-t border-border pt-1.5 text-muted">
                      {t('active', { n: j.actifs })}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="ms-14 mt-2 flex gap-[3px]">
          {jours.map((j, i) => (
            <span
              key={j.jour}
              className="min-w-0 flex-1 text-center text-[11px] capitalize text-muted"
            >
              {(jours.length - 1 - i) % frequenceEtiquette === 0 ? etiquette(j.jour) : ''}
            </span>
          ))}
        </div>
        {tousVides && (
          <p className="absolute inset-x-0 top-16 ms-14 text-center text-sm font-semibold text-muted">
            {t('empty')}
          </p>
        )}
      </div>

      {/* Mêmes données en tableau pour les lecteurs d'écran */}
      <div className="sr-only">
        <table>
          <caption>{t('table')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('day')}</th>
              <th scope="col">{t('reading')}</th>
              <th scope="col">{t('video')}</th>
              <th scope="col">{t('activeCol')}</th>
            </tr>
          </thead>
          <tbody>
            {jours.map((j) => (
              <tr key={j.jour}>
                <th scope="row">{etiquette(j.jour, true)}</th>
                <td>{duree(j.lectureSec)}</td>
                <td>{duree(j.videoSec)}</td>
                <td>{j.actifs}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

/* ---------- Onglets ---------- */

export function Onglets<K extends string>({
  onglets,
  actif,
  onChange,
  label,
}: {
  onglets: { cle: K; label: string; compte?: number }[];
  actif: K;
  onChange: (k: K) => void;
  label: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex gap-1 overflow-x-auto border-b border-border"
    >
      {onglets.map((o) => (
        <button
          key={o.cle}
          type="button"
          role="tab"
          id={`onglet-${o.cle}`}
          aria-selected={actif === o.cle}
          aria-controls={`panneau-${o.cle}`}
          tabIndex={actif === o.cle ? 0 : -1}
          onClick={() => onChange(o.cle)}
          onKeyDown={(e) => {
            const i = onglets.findIndex((x) => x.cle === actif);
            const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
            if (!dir) return;
            const rtl = document.documentElement.dir === 'rtl' ? -1 : 1;
            const suivant = onglets[(i + dir * rtl + onglets.length) % onglets.length]!;
            onChange(suivant.cle);
            document.getElementById(`onglet-${suivant.cle}`)?.focus();
          }}
          className={`-mb-px inline-flex min-h-11 shrink-0 items-center gap-2 border-b-[3px] px-4 text-[15px] font-semibold transition-colors ${
            actif === o.cle
              ? 'border-primary text-text'
              : 'border-transparent text-muted hover:text-text'
          }`}
        >
          {o.label}
          {o.compte !== undefined && (
            <span className="rounded-full bg-surface-2 px-2 text-xs font-bold text-body">
              {o.compte}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/** Icônes des indicateurs (traits 24×24). */
export const ICONES_STATS = {
  eleves: 'M9 11a3 3 0 100-6 3 3 0 000 6zM3 20a6 6 0 0112 0M17 11a3 3 0 100-6M21 20a6 6 0 00-4-5.6',
  horloge: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
  video: 'M4 6h11a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V7a1 1 0 011-1zM16 10l5-3v10l-5-3',
  livre: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19a2 2 0 012-2h13',
  cible: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 16a4 4 0 100-8 4 4 0 000 8zM12 12h.01',
  note: 'M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h4',
  crayon: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
};

/* ---------- Engagement (présence, temps, leçons, vidéos, pratique, devoirs, connexions) ---------- */

export const NIVEAUX_ENGAGEMENT: NiveauEngagement[] = [
  'TRES_ENGAGE',
  'ENGAGE',
  'PEU_ENGAGE',
  'DECROCHE',
];
/** Couleur d'un niveau (toujours accompagnée de son libellé, jamais seule). */
export const COULEUR_ENGAGEMENT: Record<NiveauEngagement, string> = {
  TRES_ENGAGE: 'var(--color-success)',
  ENGAGE: '#0369a1',
  PEU_ENGAGE: 'var(--color-warning)',
  DECROCHE: 'var(--color-danger)',
};

/** Score sur 100 + niveau, avec une mini-jauge (tableau des élèves). */
export function PastilleEngagement({ e }: { e: Engagement }) {
  const t = useTranslations('stats.engagement');
  const c = COULEUR_ENGAGEMENT[e.niveau];
  return (
    <span className="flex min-w-[8.5rem] flex-col gap-1">
      <span className="flex items-baseline gap-2">
        <span className="text-lg font-bold tabular-nums text-text">{e.score}</span>
        <span className="text-xs font-semibold" style={{ color: c }}>
          {t(`levels.${e.niveau}`)}
        </span>
      </span>
      <span
        aria-hidden="true"
        className="block h-1.5 w-full overflow-hidden rounded-full bg-surface-2 ring-1 ring-inset ring-border"
      >
        <span
          className="block h-full rounded-full"
          style={{ width: `${e.score}%`, background: c }}
        />
      </span>
    </span>
  );
}

/** Répartition de la classe par niveau d'engagement (barre segmentée + légende chiffrée). */
export function RepartitionEngagement({
  moyenne,
  niveaux,
}: {
  moyenne: number | null;
  niveaux: { niveau: NiveauEngagement; eleves: number }[];
}) {
  const t = useTranslations('stats.engagement');
  const total = niveaux.reduce((s, n) => s + n.eleves, 0);
  return (
    <section className="card p-5 sm:p-6" aria-labelledby="titre-engagement">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="titre-engagement" className="text-lg">
            {t('classTitle')}
          </h2>
          <p className="text-sm text-muted">{t('classHint')}</p>
        </div>
        <p className="text-sm text-muted">
          {t('average')}{' '}
          <span className="text-3xl font-bold tabular-nums text-text">
            {moyenne === null ? '—' : Math.round(moyenne)}
          </span>
          <span className="text-muted"> / 100</span>
        </p>
      </div>
      {total > 0 && (
        <div
          aria-hidden="true"
          className="mb-4 flex h-4 w-full gap-[2px] overflow-hidden rounded-full bg-surface-2"
        >
          {niveaux
            .filter((n) => n.eleves > 0)
            .map((n) => (
              <span
                key={n.niveau}
                className="h-full first:rounded-s-full last:rounded-e-full"
                style={{
                  width: `${(n.eleves / total) * 100}%`,
                  background: COULEUR_ENGAGEMENT[n.niveau],
                }}
              />
            ))}
        </div>
      )}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {NIVEAUX_ENGAGEMENT.map((niv) => {
          const n = niveaux.find((x) => x.niveau === niv)?.eleves ?? 0;
          return (
            <li key={niv} className="flex items-start gap-3 rounded-xl bg-surface-2 p-3">
              <span
                aria-hidden="true"
                className="mt-1 size-3 shrink-0 rounded-sm"
                style={{ background: COULEUR_ENGAGEMENT[niv] }}
              />
              <span className="min-w-0">
                <span className="block font-semibold text-text">
                  {t(`levels.${niv}`)} · {t('students', { n })}
                </span>
                <span className="block text-xs text-muted">{t(`levelHints.${niv}`)}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Détail d'un élève : score, niveau et chaque composante (valeur obtenue / objectif, poids). */
export function DetailEngagement({ e }: { e: Engagement }) {
  const t = useTranslations('stats.engagement');
  const c = COULEUR_ENGAGEMENT[e.niveau];
  const R = 34;
  const C = 2 * Math.PI * R;
  return (
    <section className="card p-5 sm:p-6" aria-labelledby="titre-engagement-eleve">
      <div className="grid gap-6 lg:grid-cols-[14rem_1fr] lg:items-center">
        <div className="flex flex-col items-center gap-2 text-center">
          <h2 id="titre-engagement-eleve" className="text-lg">
            {t('studentTitle')}
          </h2>
          <div className="relative size-32">
            <svg viewBox="0 0 80 80" className="size-full -rotate-90" aria-hidden="true">
              <circle
                cx="40"
                cy="40"
                r={R}
                fill="none"
                stroke="var(--color-surface-2)"
                strokeWidth="9"
              />
              <circle
                cx="40"
                cy="40"
                r={R}
                fill="none"
                stroke={c}
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={`${(C * e.score) / 100} ${C}`}
              />
            </svg>
            <span className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold tabular-nums text-text">{e.score}</span>
              <span className="text-xs text-muted">/ 100</span>
            </span>
          </div>
          <span
            className="rounded-full px-3 py-1 text-sm font-semibold text-white"
            style={{ background: c }}
          >
            {t(`levels.${e.niveau}`)}
          </span>
          <p className="text-xs text-muted">{t('notSuccess')}</p>
        </div>
        <ul className="flex flex-col gap-3.5">
          {e.composantes.map((k) => (
            <li key={k.cle}>
              <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                <span className="font-semibold text-text">
                  {t(`parts.${k.cle}`)}{' '}
                  <span className="font-normal text-muted">· {t('weight', { p: k.poids })}</span>
                </span>
                <span className="tabular-nums text-muted">
                  {t(`units.${k.cle}`, { n: k.brut, objectif: k.objectif })}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label={t(`parts.${k.cle}`)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(k.valeur * 100)}
                className="h-2 overflow-hidden rounded-full bg-surface-2 ring-1 ring-inset ring-border"
              >
                <div
                  className="h-full rounded-full"
                  style={{ width: `${k.valeur * 100}%`, background: 'var(--serie-lecture)' }}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
