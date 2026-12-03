'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Icon, ICON_PATHS } from './ui';
import {
  Alertes,
  Avatar,
  ClasseResume,
  evolution,
  GrapheActivite,
  ICONES_STATS,
  Kpi,
  pct,
  StatsClasse,
  sur20,
  useDuree,
  useQuand,
} from './stats';
import { Link } from '@/i18n/navigation';
import { useLoad } from '@/lib/use-load';

/**
 * Aperçu des statistiques sur le tableau de bord du personnel : une classe à la fois (choix par
 * pastilles), les 7 derniers jours. L'essentiel (indicateurs, activité, élèves à surveiller,
 * vidéos) et des liens « Voir le détail » vers /statistiques.
 */
export function ApercuStats() {
  const t = useTranslations('stats');
  const duree = useDuree();
  const quand = useQuand();
  const classes = useLoad<ClasseResume[]>('/statistiques/classes');
  const [choix, setChoix] = useState<string | null>(null);
  const classeId = choix ?? classes.data?.[0]?.id ?? null;
  const { data: s, error } = useLoad<StatsClasse>(
    classeId ? `/statistiques/classes/${classeId}?jours=7` : null,
  );

  if (classes.data && classes.data.length === 0)
    return (
      <section className="card p-6" aria-labelledby="apercu-stats">
        <h2 id="apercu-stats" className="font-display text-xl font-bold">
          {t('overview')}
        </h2>
        <p className="mt-1 text-muted">{t('noClass')}</p>
      </section>
    );

  const lienDetail = (suite = '') => `/statistiques?classe=${classeId ?? ''}${suite}`;
  const evoTemps = s && evolution(s.kpis.tempsSec, s.kpis.tempsPrecedentSec);
  const evoActifs = s && evolution(s.kpis.actifs, s.kpis.actifsPrecedent);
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
  const aSurveiller = (s?.eleves ?? [])
    .filter((e) => e.alertes.length > 0)
    .sort((a, b) => b.alertes.length - a.alertes.length)
    .slice(0, 5);
  const videos = [...(s?.videos ?? [])]
    .sort((a, b) => b.secondesTotal - a.secondesTotal)
    .slice(0, 3);

  return (
    <section aria-labelledby="apercu-stats" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="apercu-stats" className="font-display text-2xl font-bold">
            {t('overview')}
          </h2>
          <p className="text-muted">{t('overviewHint')}</p>
        </div>
        <Link href={lienDetail()} className="btn btn-secondary">
          {t('seeAll')}
          <Icon d={ICON_PATHS.arrow} size={18} className="rtl:-scale-x-100" />
        </Link>
      </div>

      {classes.data && classes.data.length > 1 && (
        <div role="radiogroup" aria-label={t('chooseClass')} className="flex flex-wrap gap-2">
          {classes.data.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={c.id === classeId}
              onClick={() => setChoix(c.id)}
              className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors ${
                c.id === classeId
                  ? 'border-primary bg-primary text-primary-fg'
                  : 'border-border bg-surface text-body hover:border-primary'
              }`}
            >
              {c.nom}
              <span className={`text-xs ${c.id === classeId ? 'opacity-90' : 'text-muted'}`}>
                {t('studentsCount', { n: c.nbEleves })}
              </span>
            </button>
          ))}
        </div>
      )}

      {error && <p className="card p-5 text-danger">{t('loadError')}</p>}
      {!s && !error && (
        <p role="status" className="card p-5 text-muted">
          {t('loading')}
        </p>
      )}

      {s && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
            <Kpi
              label={t('kpi.active')}
              valeur={`${s.kpis.actifs}/${s.kpis.eleves}`}
              detail={t('kpi.activeHint')}
              evolution={texteEvo(evoActifs)}
              icone={ICONES_STATS.eleves}
            />
            <Kpi
              label={t('kpi.time')}
              valeur={duree(s.kpis.tempsSec)}
              detail={
                s.kpis.actifs > 0
                  ? t('kpi.perStudent', { d: duree(s.kpis.tempsSec / Math.max(1, s.kpis.actifs)) })
                  : undefined
              }
              evolution={texteEvo(evoTemps)}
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
              label={t('kpi.success')}
              valeur={pct(s.kpis.reussite)}
              detail={t('kpi.exercisesCount', { n: s.kpis.exercices })}
              icone={ICONES_STATS.cible}
              teinte="rose"
            />
          </div>

          <div className="grid items-start gap-4 xl:grid-cols-[1.6fr_1fr]">
            <GrapheActivite jours={s.jours} />

            <div className="card flex flex-col gap-3 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-lg font-bold text-text">{t('watch.title')}</h3>
                {aSurveiller.length > 0 && (
                  <span className="rounded-full bg-warning-bg px-2.5 py-0.5 text-xs font-bold text-warning">
                    {s.eleves.filter((e) => e.alertes.length).length}
                  </span>
                )}
              </div>
              {aSurveiller.length === 0 ? (
                <p className="flex flex-1 items-center rounded-xl bg-success-bg px-4 py-3 font-semibold text-success">
                  {t('watch.empty')}
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-border">
                  {aSurveiller.map((e) => (
                    <li key={e.id}>
                      <Link
                        href={`/statistiques/eleves/${e.id}?classe=${s.classe.id}`}
                        className="group flex items-center gap-3 py-2.5"
                      >
                        <Avatar prenom={e.prenom} nom={e.nom} genre={e.genre} id={e.id} />
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="font-semibold text-text group-hover:text-primary">
                            {e.prenom} {e.nom}
                          </span>
                          <Alertes alertes={e.alertes} />
                        </span>
                        <span className="hidden text-end text-xs text-muted sm:block">
                          {quand(e.derniereActivite)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <Link
                href={lienDetail('&onglet=eleves')}
                className="mt-auto text-sm font-semibold text-primary hover:underline"
              >
                {t('seeStudents')}
              </Link>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="card flex flex-col gap-2 p-5">
              <h3 className="font-display text-lg font-bold text-text">{t('kpi.lessons')}</h3>
              <p className="font-display text-3xl font-extrabold text-text">
                {pct(s.kpis.achevement)}
              </p>
              <p className="text-sm text-muted">
                {t('kpi.lessonsHint', {
                  done: s.kpis.leconsTerminees,
                  total: s.kpis.leconsTotal * s.kpis.eleves,
                })}
              </p>
              <Link
                href={lienDetail('&onglet=cours')}
                className="mt-auto text-sm font-semibold text-primary hover:underline"
              >
                {t('seeDetail')}
              </Link>
            </div>
            <div className="card flex flex-col gap-2 p-5">
              <h3 className="font-display text-lg font-bold text-text">{t('kpi.grade')}</h3>
              <p className="font-display text-3xl font-extrabold text-text">
                {sur20(s.kpis.moyenneDevoirs)}
              </p>
              <p className="text-sm text-muted">
                {s.kpis.aCorriger > 0
                  ? t('kpi.toGradeHint', { n: s.kpis.aCorriger })
                  : t('kpi.nothingToGrade')}
              </p>
              <Link
                href={lienDetail('&onglet=devoirs')}
                className="mt-auto text-sm font-semibold text-primary hover:underline"
              >
                {t('seeDetail')}
              </Link>
            </div>
            <div className="card flex flex-col gap-2 p-5">
              <h3 className="font-display text-lg font-bold text-text">{t('topVideos')}</h3>
              {videos.length === 0 ? (
                <p className="text-sm text-muted">{t('empty.videos')}</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {videos.map((v) => (
                    <li key={`${v.leconId}-${v.index}`} className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
                        style={{ background: 'var(--serie-video)' }}
                      >
                        <Icon d={ICONES_STATS.video} size={18} />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-semibold text-text">{v.titre}</span>
                        <span className="text-xs text-muted">
                          {t('videoLine', {
                            n: v.spectateurs,
                            total: v.eleves,
                            d: duree(v.secondesTotal),
                          })}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <Link
                href={lienDetail('&onglet=videos')}
                className="mt-auto text-sm font-semibold text-primary hover:underline"
              >
                {t('seeDetail')}
              </Link>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
