'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import {
  Alertes,
  Avatar,
  Barre,
  ChoixPeriode,
  ClasseResume,
  couleurTaux,
  evolution,
  GrapheActivite,
  ICONES_STATS,
  Kpi,
  Onglets,
  PastilleEngagement,
  pct,
  RepartitionEngagement,
  StatsClasse,
  sur20,
  useDuree,
  useQuand,
} from '@/components/stats';
import {
  ActivitesReussite,
  CalendrierRegularite,
  CarteCompetences,
  CourbeEvolution,
  HistogrammeNotes,
  ListeRisques,
  RetentionVideo,
  TempsMatieres,
} from '@/components/stats-avancees';
import { Alert, buttonClass, Icon, ICON_PATHS, PageHeader, Select, Table } from '@/components/ui';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth-context';
import { useLoad } from '@/lib/use-load';

type Onglet =
  | 'eleves'
  | 'competences'
  | 'regularite'
  | 'cours'
  | 'videos'
  | 'devoirs'
  | 'activites'
  | 'exercices';
const ONGLETS: Onglet[] = [
  'eleves',
  'competences',
  'regularite',
  'cours',
  'videos',
  'devoirs',
  'activites',
  'exercices',
];

function Statistiques() {
  const t = useTranslations('stats');
  const duree = useDuree();
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const classes = useLoad<ClasseResume[]>('/statistiques/classes');
  const [jours, setJours] = useState(Number(params.get('jours')) || 30);
  const ongletParam = params.get('onglet') as Onglet | null;
  const [onglet, setOnglet] = useState<Onglet>(
    ongletParam && ONGLETS.includes(ongletParam) ? ongletParam : 'eleves',
  );
  const classeId = params.get('classe') || classes.data?.[0]?.id || null;
  const { data: s, error } = useLoad<StatsClasse>(
    classeId ? `/statistiques/classes/${classeId}?jours=${jours}` : null,
  );

  useEffect(() => {
    if (user && (user.role === 'ELEVE' || user.role === 'PARENT')) router.replace('/dashboard');
  }, [user, router]);

  const majUrl = (k: string, v: string) => {
    const p = new URLSearchParams(params.toString());
    p.set(k, v);
    router.replace(`${pathname}?${p.toString()}`, { scroll: false });
  };

  const texteEvo = (e: ReturnType<typeof evolution>) =>
    e
      ? {
          sens: e.sens,
          texte:
            e.ratio === null
              ? t('kpi.new')
              : `${e.ratio > 0 ? '+' : ''}${Math.round(e.ratio * 100)} %`,
        }
      : undefined;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('title')}
        description={t('subtitle')}
        actions={
          <>
            {classes.data && classes.data.length > 0 && (
              <div className="w-56">
                <Select
                  label={t('class')}
                  value={classeId ?? ''}
                  onChange={(e) => majUrl('classe', e.target.value)}
                >
                  {classes.data.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nom} — {c.niveau}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-text" aria-hidden="true">
                {t('period')}
              </span>
              <ChoixPeriode
                valeur={jours}
                onChange={(j) => {
                  setJours(j);
                  majUrl('jours', String(j));
                }}
              />
            </div>
            <Link
              href={`/statistiques/etablissement?jours=${jours}`}
              className={`${buttonClass('secondary')} self-end`}
            >
              <Icon d={ICONES_STATS.eleves} className="size-4" />
              {t('compareClasses')}
            </Link>
            {classeId && (
              <Link
                href={`/rapports?classe=${classeId}&jours=${jours}`}
                className={`${buttonClass('secondary')} self-end`}
              >
                <Icon d={ICON_PATHS.file} className="size-4" />
                {t('report')}
              </Link>
            )}
          </>
        }
      />

      {classes.data && classes.data.length === 0 && <p className="card p-6">{t('noClass')}</p>}
      {error && <Alert kind="error">{t('loadError')}</Alert>}
      {!s && !error && classes.data?.length !== 0 && (
        <p role="status" className="text-muted">
          {t('loading')}
        </p>
      )}

      {s && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-6">
            <Kpi
              label={t('kpi.active')}
              valeur={`${s.kpis.actifs}/${s.kpis.eleves}`}
              detail={t('kpi.activeHint')}
              evolution={texteEvo(evolution(s.kpis.actifs, s.kpis.actifsPrecedent))}
              icone={ICONES_STATS.eleves}
            />
            <Kpi
              label={t('kpi.time')}
              valeur={duree(s.kpis.tempsSec)}
              detail={
                s.kpis.actifs > 0
                  ? t('kpi.perStudent', { d: duree(s.kpis.tempsSec / s.kpis.actifs) })
                  : undefined
              }
              evolution={texteEvo(evolution(s.kpis.tempsSec, s.kpis.tempsPrecedentSec))}
              icone={ICONES_STATS.horloge}
              teinte="bleu"
            />
            <Kpi
              label={t('kpi.video')}
              valeur={duree(s.kpis.videoSec)}
              detail={t('kpi.videoHint')}
              icone={ICONES_STATS.video}
              teinte="turquoise"
            />
            <Kpi
              label={t('kpi.lessons')}
              valeur={pct(s.kpis.achevement)}
              detail={t('kpi.lessonsHint', {
                done: s.kpis.leconsTerminees,
                total: s.kpis.leconsTotal * s.kpis.eleves,
              })}
              icone={ICONES_STATS.livre}
              teinte="vert"
            />
            <Kpi
              label={t('kpi.success')}
              valeur={pct(s.kpis.reussite)}
              detail={t('kpi.exercisesCount', { n: s.kpis.exercices })}
              icone={ICONES_STATS.cible}
              teinte="rose"
            />
            <Kpi
              label={t('kpi.grade')}
              valeur={sur20(s.kpis.moyenneDevoirs)}
              detail={
                s.kpis.aCorriger > 0
                  ? t('kpi.toGradeHint', { n: s.kpis.aCorriger })
                  : t('kpi.nothingToGrade')
              }
              icone={ICONES_STATS.note}
              teinte="orange"
            />
          </div>

          <div className="flex flex-col gap-5">
            <ListeRisques
              risques={s.risques}
              classeId={s.classe.id}
              genres={Object.fromEntries(s.eleves.map((e) => [e.id, e.genre]))}
            />
            <RepartitionEngagement
              moyenne={s.kpis.engagementMoyen}
              niveaux={s.kpis.engagementNiveaux}
            />
          </div>

          <GrapheActivite jours={s.jours} titre={t('chart.titlePeriod', { n: s.periode.jours })} />

          <div className="grid gap-5 xl:grid-cols-[3fr_2fr]">
            <CourbeEvolution
              points={s.evolution}
              sens={s.tendance.sens}
              titre={t('adv.evolution.titleClass')}
            />
            <TempsMatieres liste={s.tempsMatieres} />
          </div>

          <div className="flex flex-col gap-5">
            <Onglets
              label={t('detailTabs')}
              actif={onglet}
              onChange={(o) => {
                setOnglet(o);
                majUrl('onglet', o);
              }}
              onglets={[
                { cle: 'eleves', label: t('tabs.students'), compte: s.eleves.length },
                {
                  cle: 'competences',
                  label: t('tabs.skills'),
                  compte: s.competences.liste.length,
                },
                { cle: 'regularite', label: t('tabs.regularity') },
                { cle: 'cours', label: t('tabs.courses'), compte: s.cours.length },
                { cle: 'videos', label: t('tabs.videos'), compte: s.videos.length },
                { cle: 'devoirs', label: t('tabs.homework'), compte: s.devoirs.length },
                { cle: 'activites', label: t('tabs.activities'), compte: s.activites.length },
                { cle: 'exercices', label: t('tabs.exercises'), compte: s.exercices.length },
              ]}
            />
            <div role="tabpanel" id={`panneau-${onglet}`} aria-labelledby={`onglet-${onglet}`}>
              {onglet === 'eleves' && <TableEleves s={s} />}
              {onglet === 'competences' && (
                <CarteCompetences
                  liste={s.competences.liste}
                  eleves={s.competences.eleves}
                  classeId={s.classe.id}
                />
              )}
              {onglet === 'regularite' && (
                <CalendrierRegularite
                  calendrier={s.regularite.calendrier}
                  mode="classe"
                  eleves={s.kpis.eleves}
                  heures={s.regularite.heures}
                  joursSemaine={s.regularite.joursSemaine}
                  resume={[
                    {
                      label: t('adv.regularity.activeAvg'),
                      valeur:
                        s.regularite.joursActifsMoyen === null
                          ? '—'
                          : String(Math.round(s.regularite.joursActifsMoyen)),
                    },
                    {
                      label: t('adv.regularity.streakMedian'),
                      valeur: String(s.regularite.plusLongueSerieMediane ?? '—'),
                    },
                    {
                      label: t('adv.regularity.activeDays'),
                      valeur: String(
                        s.regularite.calendrier.filter((j) => (j.actifs ?? 0) > 0).length,
                      ),
                    },
                    {
                      label: t('adv.regularity.bestHour'),
                      valeur:
                        Math.max(...s.regularite.heures) > 0
                          ? `${s.regularite.heures.indexOf(Math.max(...s.regularite.heures))} h`
                          : '—',
                    },
                  ]}
                />
              )}
              {onglet === 'activites' && <ActivitesReussite liste={s.activites} />}
              {onglet === 'cours' && <PanneauCours s={s} />}
              {onglet === 'videos' && <PanneauVideos s={s} />}
              {onglet === 'devoirs' && <PanneauDevoirs s={s} />}
              {onglet === 'exercices' && <PanneauExercices s={s} />}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/* ---------- Élèves : tableau triable avec recherche ---------- */

type Tri = 'nom' | 'engagement' | 'temps' | 'video' | 'lecons' | 'reussite' | 'note' | 'activite';

function TableEleves({ s }: { s: StatsClasse }) {
  const t = useTranslations('stats');
  const duree = useDuree();
  const quand = useQuand();
  const [q, setQ] = useState('');
  const [tri, setTri] = useState<{ col: Tri; desc: boolean }>({ col: 'nom', desc: false });
  const lignes = useMemo(() => {
    const val = (e: StatsClasse['eleves'][number]): number | string => {
      switch (tri.col) {
        case 'nom':
          return `${e.nom} ${e.prenom}`.toLowerCase();
        case 'engagement':
          return e.engagement.score;
        case 'temps':
          return e.tempsPeriodeSec;
        case 'video':
          return e.videoSec;
        case 'lecons':
          return e.leconsTerminees;
        case 'reussite':
          return e.reussite ?? -1;
        case 'note':
          return e.moyenneDevoirs ?? -1;
        case 'activite':
          return e.derniereActivite ? new Date(e.derniereActivite).getTime() : 0;
      }
    };
    const filtre = q.trim().toLowerCase();
    return s.eleves
      .filter((e) => !filtre || `${e.prenom} ${e.nom}`.toLowerCase().includes(filtre))
      .sort((a, b) => {
        const x = val(a);
        const y = val(b);
        const r = x < y ? -1 : x > y ? 1 : 0;
        return tri.desc ? -r : r;
      });
  }, [s.eleves, q, tri]);

  if (s.eleves.length === 0) return <p className="card p-6 text-muted">{t('noStudent')}</p>;

  const Entete = ({ col, children }: { col: Tri; children: string }) => (
    <th
      scope="col"
      aria-sort={tri.col === col ? (tri.desc ? 'descending' : 'ascending') : undefined}
      className="px-3 py-3 text-start text-[13px] font-semibold text-muted"
    >
      <button
        type="button"
        onClick={() => setTri((x) => ({ col, desc: x.col === col ? !x.desc : col !== 'nom' }))}
        className="inline-flex items-center gap-1 hover:text-text"
      >
        {children}
        <span aria-hidden="true" className={tri.col === col ? 'text-primary' : 'opacity-40'}>
          {tri.col === col && !tri.desc ? '▲' : '▼'}
        </span>
      </button>
    </th>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="max-w-xs">
        <label htmlFor="recherche-eleve" className="sr-only">
          {t('search')}
        </label>
        <input
          id="recherche-eleve"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('search')}
          className="field"
        />
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full border-collapse text-start">
          <caption className="px-5 pb-3 pt-4 text-start font-display text-lg font-bold text-text">
            {t('caption.students', { classe: s.classe.nom })}
          </caption>
          <thead>
            <tr className="border-y border-border bg-surface-2">
              <Entete col="nom">{t('col.student')}</Entete>
              <Entete col="engagement">{t('col.engagement')}</Entete>
              <Entete col="temps">{t('col.time')}</Entete>
              <Entete col="video">{t('col.video')}</Entete>
              <Entete col="lecons">{t('col.lessons')}</Entete>
              <Entete col="reussite">{t('col.success')}</Entete>
              <Entete col="note">{t('col.grade')}</Entete>
              <Entete col="activite">{t('col.last')}</Entete>
              <th scope="col" className="px-3 py-3">
                <span className="sr-only">{t('col.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((e) => (
              <tr key={e.id} className="border-b border-border last:border-0 hover:bg-surface-2">
                <td className="px-3 py-3">
                  <span className="flex items-center gap-3">
                    <Avatar prenom={e.prenom} nom={e.nom} genre={e.genre} id={e.id} />
                    <span className="flex min-w-[10rem] flex-col gap-1">
                      <span className="whitespace-nowrap font-semibold text-text">
                        {e.prenom} {e.nom}
                      </span>
                      <Alertes alertes={e.alertes} />
                    </span>
                  </span>
                </td>
                <td className="px-3 py-3">
                  <PastilleEngagement e={e.engagement} />
                </td>
                <td className="px-3 py-3 tabular-nums">{duree(e.tempsPeriodeSec)}</td>
                <td className="px-3 py-3 tabular-nums">
                  {duree(e.videoSec)}
                  {e.videosTerminees > 0 && (
                    <span className="block text-xs text-muted">
                      {t('videosDone', { n: e.videosTerminees })}
                    </span>
                  )}
                </td>
                <td className="px-3 py-3">
                  <Barre
                    valeur={e.leconsTotal ? e.leconsTerminees / e.leconsTotal : null}
                    label={t('col.lessons')}
                    texte={`${e.leconsTerminees}/${e.leconsTotal}`}
                    couleur="var(--serie-lecture)"
                  />
                </td>
                <td className="px-3 py-3">
                  <Barre
                    valeur={e.reussite}
                    label={t('col.success')}
                    couleur={couleurTaux(e.reussite)}
                  />
                </td>
                <td className="px-3 py-3 tabular-nums">
                  {sur20(e.moyenneDevoirs)}
                  {e.devoirsTotal > 0 && (
                    <span className="block text-xs text-muted">
                      {t('submitted', { n: e.devoirsRendus, total: e.devoirsTotal })}
                    </span>
                  )}
                </td>
                <td className="px-3 py-3 text-sm">{quand(e.derniereActivite)}</td>
                <td className="px-3 py-3 text-end">
                  <Link
                    href={`/statistiques/eleves/${e.id}?classe=${s.classe.id}`}
                    className="btn btn-ghost btn-sm whitespace-nowrap"
                  >
                    {t('seeDetail')}
                    <span className="sr-only">
                      {' '}
                      — {e.prenom} {e.nom}
                    </span>
                    <Icon d={ICON_PATHS.arrow} size={16} className="rtl:-scale-x-100" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------- Cours : achèvement par cours et par leçon ---------- */

function PanneauCours({ s }: { s: StatsClasse }) {
  const t = useTranslations('stats');
  const duree = useDuree();
  if (s.cours.length === 0) return <p className="card p-6 text-muted">{t('empty.courses')}</p>;
  return (
    <div className="flex flex-col gap-4">
      {s.cours.map((c) => (
        <details key={c.id} className="card group overflow-hidden" open={s.cours.length === 1}>
          <summary className="flex cursor-pointer list-none flex-wrap items-center gap-4 p-5 [&::-webkit-details-marker]:hidden">
            <span className="flex min-w-[14rem] flex-1 flex-col gap-1">
              <span className="text-xs font-bold uppercase tracking-wide text-muted">
                {c.matiere}
              </span>
              <span className="font-display text-lg font-bold text-text">{c.titre}</span>
              <span className="text-sm text-muted">
                {t('courseLine', { n: c.nbLecons, d: duree(c.tempsSec) })}
              </span>
            </span>
            <span className="w-full max-w-xs">
              <Barre
                valeur={c.achevement}
                label={t('col.completionCourse')}
                couleur="var(--serie-lecture)"
              />
            </span>
            <Icon
              d="M6 9l6 6 6-6"
              size={20}
              className="text-muted transition-transform group-open:rotate-180"
            />
          </summary>
          <div className="overflow-x-auto border-t border-border">
            <table className="w-full border-collapse text-start">
              <caption className="sr-only">{t('caption.lessons', { cours: c.titre })}</caption>
              <thead>
                <tr className="bg-surface-2 text-[13px] text-muted">
                  <th scope="col" className="px-5 py-2.5 text-start font-semibold">
                    {t('col.lesson')}
                  </th>
                  <th scope="col" className="px-5 py-2.5 text-start font-semibold">
                    {t('col.finished')}
                  </th>
                  <th scope="col" className="px-5 py-2.5 text-start font-semibold">
                    {t('col.started')}
                  </th>
                  <th scope="col" className="px-5 py-2.5 text-start font-semibold">
                    {t('col.lessonTime')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {c.lecons.map((l) => (
                  <tr key={l.id} className="border-t border-border">
                    <th scope="row" className="px-5 py-2.5 text-start font-medium text-text">
                      {l.titre}
                    </th>
                    <td className="px-5 py-2.5">
                      <Barre
                        valeur={s.kpis.eleves ? l.terminees / s.kpis.eleves : null}
                        label={t('col.finished')}
                        texte={`${l.terminees}/${s.kpis.eleves}`}
                        couleur="#16a34a"
                      />
                    </td>
                    <td className="px-5 py-2.5 tabular-nums">
                      {l.commencees}/{s.kpis.eleves}
                    </td>
                    <td className="px-5 py-2.5 tabular-nums">{duree(l.tempsSec)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ))}
    </div>
  );
}

/* ---------- Vidéos ---------- */

function PanneauVideos({ s }: { s: StatsClasse }) {
  const t = useTranslations('stats');
  const duree = useDuree();
  return (
    <Table
      caption={t('caption.videos')}
      empty={t('empty.videos')}
      rows={s.videos}
      rowKey={(v) => `${v.leconId}-${v.index}`}
      columns={[
        {
          header: t('col.videoTitle'),
          cell: (v) => (
            <span className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
                style={{ background: 'var(--serie-video)' }}
              >
                <Icon d={ICONES_STATS.video} size={18} />
              </span>
              <span className="flex flex-col">
                <span className="font-semibold text-text">{v.titre}</span>
                <span className="text-xs text-muted">
                  {v.coursTitre} · {v.leconTitre}
                </span>
              </span>
            </span>
          ),
        },
        { header: t('col.duration'), cell: (v) => (v.dureeSec ? duree(v.dureeSec) : '—') },
        {
          header: t('col.viewers'),
          cell: (v) => (
            <Barre
              valeur={v.eleves ? v.spectateurs / v.eleves : null}
              label={t('col.viewers')}
              texte={`${v.spectateurs}/${v.eleves}`}
              couleur="var(--serie-video)"
            />
          ),
        },
        { header: t('col.completed'), cell: (v) => `${v.terminees}/${v.eleves}` },
        {
          header: t('col.completion'),
          cell: (v) => (
            <Barre
              valeur={v.completionMoyenne}
              label={t('col.completion')}
              couleur="var(--serie-video)"
            />
          ),
        },
        { header: t('col.totalWatch'), cell: (v) => duree(v.secondesTotal) },
        {
          header: t('adv.retention.col'),
          cell: (v) => <RetentionVideo r={v.retention} spectateurs={v.spectateurs} />,
        },
      ]}
    />
  );
}

/* ---------- Devoirs ---------- */

function PanneauDevoirs({ s }: { s: StatsClasse }) {
  const t = useTranslations('stats');
  const locale = useLocale();
  return (
    <Table
      caption={t('caption.homework')}
      empty={t('empty.homework')}
      rows={s.devoirs}
      rowKey={(d) => d.id}
      columns={[
        {
          header: t('col.homework'),
          cell: (d) => (
            <Link href={`/devoirs/${d.id}`} className="font-semibold text-primary hover:underline">
              {d.titre}
            </Link>
          ),
        },
        {
          header: t('col.dueDate'),
          cell: (d) =>
            new Date(d.fermeLe).toLocaleDateString(locale, { day: 'numeric', month: 'short' }),
        },
        {
          header: t('col.submitted'),
          cell: (d) => (
            <Barre
              valeur={d.eleves ? d.rendus / d.eleves : null}
              label={t('col.submitted')}
              texte={`${d.rendus}/${d.eleves}`}
              couleur="var(--serie-lecture)"
            />
          ),
        },
        {
          header: t('col.average'),
          cell: (d) => (
            <Barre
              valeur={d.moyenne20 === null ? null : d.moyenne20 / 20}
              label={t('col.average')}
              texte={sur20(d.moyenne20)}
              couleur={couleurTaux(d.moyenne20 === null ? null : d.moyenne20 / 20)}
            />
          ),
        },
        {
          header: t('adv.grades.col'),
          cell: (d) => <HistogrammeNotes r={d.repartition} />,
        },
      ]}
    />
  );
}

/* ---------- Exercices ---------- */

function PanneauExercices({ s }: { s: StatsClasse }) {
  const t = useTranslations('stats');
  return (
    <Table
      caption={t('caption.exercises', { n: s.periode.jours })}
      empty={t('empty.exercises')}
      rows={s.exercices}
      rowKey={(e) => e.id}
      columns={[
        {
          header: t('col.exercise'),
          cell: (e) => <span className="font-semibold text-text">{e.titre}</span>,
        },
        { header: t('col.attempts'), cell: (e) => e.tentatives },
        { header: t('col.students'), cell: (e) => e.eleves },
        {
          header: t('col.success'),
          cell: (e) => (
            <Barre valeur={e.reussite} label={t('col.success')} couleur={couleurTaux(e.reussite)} />
          ),
        },
      ]}
    />
  );
}

export default function StatistiquesPage() {
  return (
    <RequireAuth>
      <AppShell>
        <Suspense>
          <Statistiques />
        </Suspense>
      </AppShell>
    </RequireAuth>
  );
}
