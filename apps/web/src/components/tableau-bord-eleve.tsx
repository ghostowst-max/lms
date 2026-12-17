'use client';

import { ReactNode, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { CleMedaille, Medaille, Recompenses } from '@lms/shared';
import { Personnage } from './personnage';
import {
  Barre,
  ChoixPeriode,
  couleurTaux,
  Engagement,
  GrapheActivite,
  ICONES_STATS,
  JourStat,
  Kpi,
  pct,
  sur20,
  useDuree,
  useQuand,
} from './stats';
import { Link } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth-context';
import { useLoad } from '@/lib/use-load';

interface TableauBord {
  classe: { nom: string; niveau: string } | null;
  kpis: {
    engagement: Engagement;
    joursActifs: number;
    connexions: number;
    tempsPeriodeSec: number;
    videoSec: number;
    videosTerminees: number;
    leconsTerminees: number;
    leconsTotal: number;
    exercices: number;
    reussite: number | null;
    moyenneDevoirs: number | null;
    devoirsRendus: number;
    devoirsTotal: number;
  };
  serie: { actuelle: number; record: number };
  recompenses: Recompenses;
  jours: JourStat[];
  cours: {
    id: string;
    titre: string;
    matiere: string;
    lecons: number;
    terminees: number;
  }[];
  exercices: {
    id: string;
    titre: string;
    tentatives: number;
    meilleurScore: number;
    derniereFois: string;
  }[];
  videos: {
    coursId: string;
    leconId: string;
    index: number;
    titre: string;
    fraction: number;
    secondesVues: number;
  }[];
  activites: {
    jeuId: string;
    titre: string;
    tentatives: number;
    justes: number;
    misAJourLe: string;
  }[];
  devoirs: { id: string; titre: string; rendu: boolean; ferme: boolean; note20: number | null }[];
}

const COULEURS_ENGAGEMENT: Record<Engagement['niveau'], string> = {
  TRES_ENGAGE: '#15803d',
  ENGAGE: '#0369a1',
  PEU_ENGAGE: '#b45309',
  DECROCHE: '#7225e0',
};

/** Verrouillée, bronze, argent, or : disque, bord et dessin. */
const METAUX = [
  { disque: '#e5e7eb', bord: '#c4c9d4', trait: '#8a92a6' },
  { disque: '#e8a96b', bord: '#b9733a', trait: '#5c3311' },
  { disque: '#e3e8ef', bord: '#9aa7b8', trait: '#374151' },
  { disque: '#ffd43b', bord: '#d99a00', trait: '#6b4a00' },
] as const;

const DESSINS: Record<CleMedaille, string> = {
  lecons: ICONES_STATS.livre,
  videos: ICONES_STATS.video,
  exercices: ICONES_STATS.crayon,
  activites: ICONES_STATS.cible,
  devoirs: ICONES_STATS.note,
  serie: 'M12 3c1 4 6 5 6 11a6 6 0 01-12 0c0-3 2-4 2-6 2 1 3 2 3 4 1-2 1-6 1-9z',
  temps: ICONES_STATS.horloge,
};

const LIGNE =
  'flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border py-2.5';
const TITRE_LIGNE = 'min-w-0 flex-1 font-bold text-text';

function Medaillon({ m, taille = 76 }: { m: Medaille; taille?: number }) {
  const c = METAUX[m.palier];
  return (
    <svg width={taille} height={taille} viewBox="0 0 80 80" aria-hidden="true" className="shrink-0">
      <path d="M22 44L12 74l13-5 7 10 8-27z" fill={m.palier ? '#7225e0' : '#d5d8e0'} />
      <path d="M58 44l10 30-13-5-7 10-8-27z" fill={m.palier ? '#ff7ac6' : '#e3e5eb'} />
      <circle cx="40" cy="34" r="30" fill={c.disque} stroke={c.bord} strokeWidth="5" />
      <circle cx="40" cy="34" r="21" fill="#fff" fillOpacity=".55" />
      <path
        d={DESSINS[m.cle]}
        transform="translate(24.4 18.4) scale(1.3)"
        fill="none"
        stroke={c.trait}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Carte de profil : avatar, niveau d'apprentissage, série de jours et médailles gagnées. */
function Profil({ d, prenom }: { d: TableauBord; prenom: string }) {
  const t = useTranslations('tdb');
  const h = useTranslations('enfant');
  const { user } = useAuth();
  const r = d.recompenses;
  const gagnees = r.medailles.filter((m) => m.palier > 0);
  const avance = r.seuilSuivant ? (r.points - r.seuilNiveau) / (r.seuilSuivant - r.seuilNiveau) : 1;
  return (
    <header className="bandeau-enfant px-6 py-7 sm:px-9">
      <div className="relative flex flex-wrap items-center gap-6">
        {user && (
          <span className="shrink-0 rounded-full bg-white/95 p-1.5 shadow-[0_6px_0_rgba(0,0,0,0.18)]">
            <Personnage genre={user.genre} graine={user.id} taille={104} />
          </span>
        )}
        <div className="flex min-w-[15rem] flex-1 flex-col gap-2">
          <h1 className="text-[clamp(1.8rem,3.8vw,2.7rem)] leading-tight">
            {h('hello')} <span className="surligne">{prenom}</span> !
          </h1>
          <p className="font-bold">
            {d.classe ? `${t('classe', { nom: d.classe.nom })} · ` : ''}
            {t('niveau', { n: r.niveau })} · {t(`titres.${Math.min(r.niveau, 7)}`)}
          </p>
          <div
            role="progressbar"
            aria-label={t('progresNiveau')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(avance * 100)}
            className="h-4 max-w-md overflow-hidden rounded-full bg-black/30"
          >
            <div
              className="h-full rounded-full bg-[#ffd43b] transition-[width] duration-1000"
              style={{ width: `${Math.max(3, avance * 100)}%` }}
            />
          </div>
          <p className="text-sm font-semibold">
            {r.seuilSuivant
              ? t('points', {
                  n: r.points,
                  reste: r.seuilSuivant - r.points,
                  suivant: r.niveau + 1,
                })
              : t('pointsMax', { n: r.points })}
          </p>
        </div>
        <div className="flex flex-col items-center gap-1 rounded-3xl bg-white px-6 py-4 text-[#24164a] shadow-[0_6px_0_rgba(0,0,0,0.18)]">
          <span className="font-display text-4xl font-bold">{d.serie.actuelle}</span>
          <span className="text-sm font-bold">{t('serie', { n: d.serie.actuelle })}</span>
          <span className="text-xs">{t('record', { n: d.serie.record })}</span>
        </div>
      </div>
      <div className="relative mt-5 flex flex-wrap items-center gap-3">
        <span className="text-sm font-bold">{t('mesMedailles', { n: gagnees.length })}</span>
        <ul className="flex flex-wrap gap-2">
          {gagnees.map((m) => (
            <li
              key={m.cle}
              title={`${t(`medailles.${m.cle}`)} — ${t(`paliers.${m.palier}`)}`}
              className="rounded-full bg-white/95 p-1"
            >
              <Medaillon m={m} taille={44} />
              <span className="sr-only">
                {t(`medailles.${m.cle}`)} : {t(`paliers.${m.palier}`)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </header>
  );
}

/** Score d'engagement, message d'encouragement adapté au niveau, et détail par composante. */
function Motivation({ e }: { e: Engagement }) {
  const t = useTranslations('tdb');
  const s = useTranslations('stats.engagement');
  const couleur = COULEURS_ENGAGEMENT[e.niveau];
  // Le message change chaque jour.
  const variante = new Date().getDate() % 3;
  // Conseil : la composante la moins avancée.
  const faible = [...e.composantes].sort((a, b) => a.valeur - b.valeur)[0];
  const C = 2 * Math.PI * 52;
  return (
    <section aria-labelledby="tdb-engagement" className="card grid gap-6 p-5 sm:p-7 lg:grid-cols-2">
      <div className="flex flex-col items-center gap-3 text-center">
        <h2 id="tdb-engagement" className="text-2xl">
          {t('engagement')}
        </h2>
        <div className="relative size-44">
          <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
            <circle
              cx="60"
              cy="60"
              r="52"
              fill="none"
              stroke="var(--color-surface-2)"
              strokeWidth="12"
            />
            <circle
              cx="60"
              cy="60"
              r="52"
              fill="none"
              stroke={couleur}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={`${(C * e.score) / 100} ${C}`}
            />
          </svg>
          <span className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-display text-5xl font-bold text-text">{e.score}</span>
            <span className="text-sm text-muted">/ 100</span>
          </span>
        </div>
        <span
          className="rounded-full px-4 py-1.5 font-bold text-white"
          style={{ background: couleur }}
        >
          {t(`niveaux.${e.niveau}`)}
        </span>
        <p className="font-display text-xl font-semibold text-text">{t(`bravo.${e.niveau}`)}</p>
        <p className="max-w-md text-body">{t(`messages.${e.niveau}.${variante}`)}</p>
        {faible && faible.valeur < 1 && (
          <p className="rounded-2xl bg-primary-soft px-4 py-3 text-sm font-bold text-primary-soft-fg">
            {t(`conseils.${faible.cle}`)}
          </p>
        )}
      </div>
      <ul className="flex flex-col justify-center gap-3">
        {e.composantes.map((k) => (
          <li key={k.cle}>
            <div className="mb-1 flex flex-wrap justify-between gap-x-3 text-sm">
              <span className="font-bold text-text">{s(`parts.${k.cle}`)}</span>
              <span className="tabular-nums text-muted">
                {s(`units.${k.cle}`, { n: k.brut, objectif: k.objectif })}
              </span>
            </div>
            <Barre valeur={k.valeur} label={s(`parts.${k.cle}`)} couleur={couleurTaux(k.valeur)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Toutes les médailles : gagnées en couleur, les autres avec ce qu'il reste à faire. */
function Medailles({ medailles }: { medailles: Medaille[] }) {
  const t = useTranslations('tdb');
  return (
    <section aria-labelledby="tdb-medailles" className="flex flex-col gap-4">
      <div>
        <h2 id="tdb-medailles" className="text-2xl">
          {t('medaillesTitre')}
        </h2>
        <p className="text-muted">{t('medaillesAide')}</p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {medailles.map((m) => (
          <li key={m.cle} className="card flex items-center gap-3 p-4">
            <Medaillon m={m} />
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg font-semibold text-text">
                {t(`medailles.${m.cle}`)}
              </p>
              <p className="text-sm font-bold text-body">{t(`paliers.${m.palier}`)}</p>
              {m.prochain !== null && (
                <>
                  <p className="mb-1 text-xs text-muted">
                    {t(`objectifs.${m.cle}`, { valeur: m.valeur, objectif: m.prochain })}
                  </p>
                  <Barre
                    valeur={m.valeur / m.prochain}
                    label={t(`medailles.${m.cle}`)}
                    texte={`${Math.round((m.valeur / m.prochain) * 100)} %`}
                  />
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Bloc({ titre, vide, children }: { titre: string; vide: boolean; children: ReactNode }) {
  const t = useTranslations('tdb');
  return (
    <section className="card flex flex-col gap-3 p-5">
      <h2 className="text-xl">{titre}</h2>
      {vide ? <p className="text-muted">{t('rien')}</p> : <ul>{children}</ul>}
    </section>
  );
}

export function TableauBordEleve({ prenom }: { prenom: string }) {
  const t = useTranslations('tdb');
  const duree = useDuree();
  const quand = useQuand();
  const [jours, setJours] = useState(30);
  const { data: d } = useLoad<TableauBord>(`/statistiques/moi?jours=${jours}`);
  if (!d) return <p className="card p-6">{t('chargement')}</p>;
  const k = d.kpis;
  return (
    <div className="flex flex-col gap-8">
      <Profil d={d} prenom={prenom} />
      <div className="flex justify-end">
        <ChoixPeriode valeur={jours} onChange={setJours} />
      </div>
      <Motivation e={k.engagement} />

      <section aria-label={t('chiffres')} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label={t('temps')} valeur={duree(k.tempsPeriodeSec)} icone={ICONES_STATS.horloge} />
        <Kpi
          label={t('lecons')}
          valeur={`${k.leconsTerminees}/${k.leconsTotal}`}
          icone={ICONES_STATS.livre}
          teinte="turquoise"
        />
        <Kpi
          label={t('videos')}
          valeur={String(k.videosTerminees)}
          detail={duree(k.videoSec)}
          icone={ICONES_STATS.video}
          teinte="rose"
        />
        <Kpi
          label={t('exercices')}
          valeur={String(k.exercices)}
          detail={t('reussite', { p: pct(k.reussite) })}
          icone={ICONES_STATS.crayon}
          teinte="orange"
        />
        <Kpi
          label={t('devoirs')}
          valeur={`${k.devoirsRendus}/${k.devoirsTotal}`}
          detail={t('moyenne', { n: sur20(k.moyenneDevoirs) })}
          icone={ICONES_STATS.note}
          teinte="vert"
        />
        <Kpi
          label={t('joursActifs')}
          valeur={String(k.joursActifs)}
          icone={ICONES_STATS.cible}
          teinte="bleu"
        />
        <Kpi label={t('connexions')} valeur={String(k.connexions)} icone={ICONES_STATS.eleves} />
        <Link
          href="/mon-parcours"
          className="card card-hover flex flex-col justify-center gap-1 p-5"
        >
          <span className="font-display text-lg font-bold text-text">{t('notions')}</span>
          <span className="text-sm text-muted">{t('notionsAide')}</span>
        </Link>
      </section>

      <GrapheActivite jours={d.jours} titre={t('activite')} />
      <Medailles medailles={d.recompenses.medailles} />

      <Bloc titre={t('matieres')} vide={d.cours.length === 0}>
        {[...d.cours]
          .sort((a, b) => b.terminees / (b.lecons || 1) - a.terminees / (a.lecons || 1))
          .map((c) => (
            <li key={c.id} className={LIGNE}>
              <Link href={`/cours/${c.id}`} className={`${TITRE_LIGNE} hover:underline`}>
                {c.matiere} — {c.titre}
              </Link>
              <span className="text-sm text-muted">
                {t('leconsSur', { n: c.terminees, total: c.lecons })}
              </span>
              <span className="w-56">
                <Barre valeur={c.lecons ? c.terminees / c.lecons : 0} label={c.titre} />
              </span>
            </li>
          ))}
      </Bloc>

      <div className="grid gap-6 xl:grid-cols-2">
        <Bloc titre={t('mesExercices')} vide={d.exercices.length === 0}>
          {d.exercices.map((x) => (
            <li key={x.id} className={LIGNE}>
              <span className={TITRE_LIGNE}>{x.titre}</span>
              <span className="text-sm text-muted">
                {t('essais', { n: x.tentatives })} · {quand(x.derniereFois)}
              </span>
              <span className="font-bold tabular-nums text-text">{pct(x.meilleurScore)}</span>
            </li>
          ))}
        </Bloc>
        <Bloc titre={t('mesVideos')} vide={d.videos.length === 0}>
          {d.videos.map((x) => (
            <li key={`${x.leconId}-${x.index}`} className={LIGNE}>
              <Link
                href={`/cours/${x.coursId}/lecons/${x.leconId}`}
                className={`${TITRE_LIGNE} hover:underline`}
              >
                {x.titre}
              </Link>
              <span className="text-sm text-muted">{duree(x.secondesVues)}</span>
              <span className="w-44">
                <Barre valeur={x.fraction} label={x.titre} />
              </span>
            </li>
          ))}
        </Bloc>
        <Bloc titre={t('mesActivites')} vide={d.activites.length === 0}>
          {d.activites.map((x) => (
            <li key={x.jeuId} className={LIGNE}>
              <span className={TITRE_LIGNE}>{x.titre}</span>
              <span className="text-sm text-muted">{quand(x.misAJourLe)}</span>
              <span className="text-sm font-bold tabular-nums text-text">
                {t('justes', { n: x.justes, total: x.tentatives })}
              </span>
            </li>
          ))}
        </Bloc>
        <Bloc titre={t('mesNotes')} vide={d.devoirs.length === 0}>
          {d.devoirs.map((x) => (
            <li key={x.id} className={LIGNE}>
              <Link href={`/devoirs/${x.id}`} className={`${TITRE_LIGNE} hover:underline`}>
                {x.titre}
              </Link>
              <span className="text-sm text-muted">
                {x.rendu ? t('rendu') : x.ferme ? t('nonRendu') : t('aFaire')}
              </span>
              <span className="font-bold tabular-nums text-text">{sur20(x.note20)}</span>
            </li>
          ))}
        </Bloc>
      </div>
    </div>
  );
}
