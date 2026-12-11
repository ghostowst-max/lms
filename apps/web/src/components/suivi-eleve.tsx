'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { BackLink } from '@/components/back-link';
import { styleMatiere } from '@/components/enfant';
import { MaitriseEleve } from '@/components/maitrise';
import {
  Alertes,
  Avatar,
  Barre,
  ChoixPeriode,
  couleurTaux,
  DetailEngagement,
  GrapheActivite,
  ICONES_STATS,
  Kpi,
  pct,
  StatsEleve,
  sur20,
  useDuree,
  useQuand,
} from '@/components/stats';
import {
  ActivitesReussite,
  BarresCompetences,
  CalendrierRegularite,
  CarteRisque,
  CourbeEvolution,
  Position,
  TempsMatieres,
} from '@/components/stats-avancees';
import { Alert, Badge, buttonClass, Icon, ICON_PATHS, Table } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { useLoad } from '@/lib/use-load';

export function SuiviEleve({ eleveId, classe }: { eleveId: string; classe?: string }) {
  const t = useTranslations('stats');
  const duree = useDuree();
  const quand = useQuand();
  const locale = useLocale();
  const params = useSearchParams();
  const integre = classe !== undefined;
  const classeId = classe ?? params.get('classe');
  const [jours, setJours] = useState(Number(params.get('jours')) || 30);
  const { data: s, error } = useLoad<StatsEleve>(
    classeId ? `/statistiques/classes/${classeId}/eleves/${eleveId}?jours=${jours}` : null,
  );

  const retour = !integre && (
    <BackLink href={`/statistiques?classe=${classeId ?? ''}&onglet=eleves`}>
      {t('student.back')}
    </BackLink>
  );
  if (!classeId || error)
    return (
      <>
        {retour}
        <Alert kind="error">{t('student.notFound')}</Alert>
      </>
    );
  if (!s)
    return (
      <>
        {retour}
        <p role="status" className="text-muted">
          {t('loading')}
        </p>
      </>
    );
  const k = s.kpis;
  const date = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
  const engagement = (
    <>
      <div
        className={`grid gap-5 ${integre ? 'min-[1600px]:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]' : 'xl:grid-cols-[1fr_2fr]'}`}
      >
        <CarteRisque r={s.risque} />
        <DetailEngagement e={k.engagement} />
      </div>
      <MaitriseEleve classeId={s.classe.id} eleveId={s.eleve.id} />
    </>
  );

  return (
    <div className="flex flex-col gap-6">
      {retour}
      <header className="card flex flex-wrap items-center gap-5 p-5 sm:p-6">
        {!integre && (
          <Avatar
            prenom={s.eleve.prenom}
            nom={s.eleve.nom}
            taille={64}
            genre={s.eleve.genre}
            id={s.eleve.id}
          />
        )}
        <div className="flex min-w-0 flex-1 basis-48 flex-col gap-1.5">
          {!integre && (
            <h1 className="text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight">
              {s.eleve.prenom} {s.eleve.nom}
            </h1>
          )}
          <p className="text-muted">
            {t('student.classLine', { classe: s.classe.nom, niveau: s.classe.niveau })} ·{' '}
            {t('student.lastActivity', { when: quand(k.derniereActivite) })}
          </p>
          <Alertes alertes={k.alertes} />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-text" aria-hidden="true">
            {t('period')}
          </span>
          <ChoixPeriode valeur={jours} onChange={setJours} />
        </div>
        <Link
          href={
            integre
              ? `/admin/eleves/${eleveId}/rapport?classe=${classeId}&jours=${jours}`
              : `/rapports?classe=${s.classe.id}&eleve=${s.eleve.id}&jours=${jours}`
          }
          className={buttonClass('secondary')}
        >
          <Icon d={ICON_PATHS.file} className="size-4" />
          {t('report')}
        </Link>
      </header>

      {!integre && engagement}

      <div
        className={`grid gap-3 sm:gap-4 ${integre ? 'grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))]' : 'sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6'}`}
      >
        <Kpi
          label={t('kpi.time')}
          valeur={duree(k.tempsPeriodeSec)}
          detail={
            <>
              {t('last', { n: s.periode.jours })}
              <Position c={s.comparaisons.tempsPeriodeSec} format={duree} />
            </>
          }
          icone={ICONES_STATS.horloge}
          teinte="bleu"
        />
        <Kpi
          label={t('kpi.video')}
          valeur={duree(k.videoSec)}
          detail={t('videosDone', { n: k.videosTerminees })}
          icone={ICONES_STATS.video}
          teinte="turquoise"
        />
        <Kpi
          label={t('kpi.lessonsDone')}
          valeur={`${k.leconsTerminees}/${k.leconsTotal}`}
          detail={
            <>
              {t('kpi.lessonTime', { d: duree(k.tempsLeconsSec) })}
              <Position c={s.comparaisons.leconsTerminees} format={(v) => String(Math.round(v))} />
            </>
          }
          icone={ICONES_STATS.livre}
          teinte="vert"
        />
        <Kpi
          label={t('kpi.success')}
          valeur={pct(k.reussite)}
          detail={
            <>
              {t('kpi.exercisesCount', { n: k.exercices })}
              <Position c={s.comparaisons.reussite} format={(v) => pct(v)} />
            </>
          }
          icone={ICONES_STATS.cible}
          teinte="rose"
        />
        <Kpi
          label={t('kpi.grade')}
          valeur={sur20(k.moyenneDevoirs)}
          detail={
            <>
              {t('submitted', { n: k.devoirsRendus, total: k.devoirsTotal })}
              <Position c={s.comparaisons.moyenneDevoirs} format={(v) => sur20(v)} />
            </>
          }
          icone={ICONES_STATS.note}
          teinte="orange"
        />
        <Kpi
          label={t('kpi.activities')}
          valeur={String(s.activites.length)}
          detail={t('kpi.activitiesHint')}
          icone={ICONES_STATS.crayon}
        />
      </div>

      {integre && engagement}

      <GrapheActivite jours={s.jours} titre={t('chart.titlePeriod', { n: s.periode.jours })} />

      <CourbeEvolution
        points={s.evolution}
        classe={s.evolutionClasse}
        sens={s.tendance.sens}
        titre={t('adv.evolution.titleStudent')}
      />

      <BarresCompetences liste={s.competences} />

      <CalendrierRegularite
        calendrier={s.regularite.calendrier}
        mode="eleve"
        heures={s.regularite.heures}
        joursSemaine={s.regularite.joursSemaine}
        resume={[
          { label: t('adv.regularity.activeDays'), valeur: String(s.regularite.joursActifs) },
          {
            label: t('adv.regularity.longest'),
            valeur: t('adv.regularity.daysN', { n: s.regularite.plusLongueSerie }),
          },
          {
            label: t('adv.regularity.current'),
            valeur: t('adv.regularity.daysN', { n: s.regularite.serieActuelle }),
          },
          {
            label: t('adv.regularity.vsClass'),
            valeur: s.comparaisons.joursActifs.position
              ? t(`adv.position.${s.comparaisons.joursActifs.position}`)
              : '—',
          },
        ]}
      />

      <div className="grid gap-5 xl:grid-cols-[3fr_2fr]">
        <ActivitesReussite
          liste={s.activites.map((a) => ({
            id: a.jeuId,
            titre: a.titre,
            cours: a.cours,
            reponses: a.reponses + a.tentatives,
            reussite: a.reussite,
            reussiteClasse: a.reussiteClasse,
          }))}
        />
        <TempsMatieres liste={s.tempsMatieres} />
      </div>

      {/* Cours et leçons */}
      <section aria-labelledby="fiche-cours" className="flex flex-col gap-3">
        <h2 id="fiche-cours" className="font-display text-xl font-bold">
          {t('student.courses')}
        </h2>
        {s.cours.length === 0 && <p className="card p-5 text-muted">{t('empty.courses')}</p>}
        <div className="grid gap-4 xl:grid-cols-2">
          {s.cours.map((c) => {
            const st = styleMatiere(c.matiereCode, c.matiere);
            const faites = c.lecons.filter((l) => l.termine).length;
            return (
              <div key={c.id} className="card overflow-hidden">
                <span aria-hidden="true" className="block h-2" style={{ background: st.fond }} />
                <div className="flex flex-col gap-3 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="flex flex-col">
                      <span className="text-xs font-bold uppercase tracking-wide text-muted">
                        {c.matiere}
                      </span>
                      <span className="font-display text-lg font-bold text-text">{c.titre}</span>
                    </span>
                    <span className="w-44">
                      <Barre
                        valeur={c.lecons.length ? faites / c.lecons.length : null}
                        label={t('col.completionCourse')}
                        texte={`${faites}/${c.lecons.length}`}
                        couleur={st.jauge}
                      />
                    </span>
                  </div>
                  <ul className="flex flex-col divide-y divide-border">
                    {c.lecons.map((l) => (
                      <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                        <span className="min-w-0 flex-1 text-sm font-medium text-text">
                          {l.titre}
                        </span>
                        {l.termine ? (
                          <Badge tone="success">{t('done')}</Badge>
                        ) : l.vueLe ? (
                          <Badge tone="warning">
                            {t('inProgressPct', { n: Math.round(l.position * 100) })}
                          </Badge>
                        ) : (
                          <Badge>{t('notStarted')}</Badge>
                        )}
                        <span className="w-20 text-end text-sm tabular-nums text-muted">
                          {l.tempsSec ? duree(l.tempsSec) : '—'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Vidéos */}
      <section aria-labelledby="fiche-videos" className="flex flex-col gap-3">
        <h2 id="fiche-videos" className="font-display text-xl font-bold">
          {t('student.videos')}
        </h2>
        {s.videos.length === 0 ? (
          <p className="card p-5 text-muted">{t('student.noVideos')}</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {s.videos.map((v) => {
              const avance = v.dureeSec > 0 ? Math.min(1, v.positionMax / v.dureeSec) : null;
              return (
                <li key={`${v.leconId}-${v.index}`} className="card flex gap-4 p-4">
                  <span
                    aria-hidden="true"
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white"
                    style={{ background: 'var(--serie-video)' }}
                  >
                    <Icon d={ICONES_STATS.video} size={22} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-text">{v.titre}</span>
                      {v.termine ? (
                        <Badge tone="success">{t('watchedAll')}</Badge>
                      ) : v.secondesVues > 0 ? (
                        <Badge tone="warning">{t('partial')}</Badge>
                      ) : (
                        <Badge>{t('notSeen')}</Badge>
                      )}
                    </span>
                    <span className="text-xs text-muted">
                      {v.coursTitre} · {v.leconTitre}
                    </span>
                    <span className="text-sm text-body">
                      {t('watchLine', {
                        vu: duree(v.secondesVues),
                        total: v.dureeSec ? duree(v.dureeSec) : '—',
                      })}
                      {v.vueLe && <span className="text-muted"> · {quand(v.vueLe)}</span>}
                    </span>
                    <Barre
                      valeur={avance}
                      label={t('col.position')}
                      texte={avance === null ? '—' : pct(avance)}
                      couleur="var(--serie-video)"
                    />
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Table
          caption={t('student.homework')}
          empty={t('empty.homework')}
          rows={s.devoirs}
          rowKey={(d) => d.id}
          columns={[
            {
              header: t('col.homework'),
              cell: (d) => <span className="font-semibold text-text">{d.titre}</span>,
            },
            { header: t('col.dueDate'), cell: (d) => date(d.fermeLe) },
            {
              header: t('col.status'),
              cell: (d) =>
                !d.rendu ? (
                  <Badge tone={d.ferme ? 'danger' : 'neutral'}>{t('notSubmitted')}</Badge>
                ) : d.enAttente ? (
                  <Badge tone="warning">{t('pending')}</Badge>
                ) : (
                  <Badge tone="success">{t('submittedOne')}</Badge>
                ),
            },
            {
              header: t('col.grade20'),
              cell: (d) => (
                <Barre
                  valeur={d.note20 === null ? null : d.note20 / 20}
                  label={t('col.grade20')}
                  texte={sur20(d.note20)}
                  couleur={couleurTaux(d.note20 === null ? null : d.note20 / 20)}
                />
              ),
            },
          ]}
        />
        <Table
          caption={t('student.exercises', { n: s.periode.jours * 2 })}
          empty={t('empty.exercises')}
          rows={s.exercices}
          rowKey={(e) => e.id}
          columns={[
            {
              header: t('col.exercise'),
              cell: (e) => <span className="font-semibold text-text">{e.titre}</span>,
            },
            { header: t('col.attempts'), cell: (e) => e.tentatives },
            {
              header: t('col.lastScore'),
              cell: (e) => (
                <Barre
                  valeur={e.dernierScore}
                  label={t('col.lastScore')}
                  couleur={couleurTaux(e.dernierScore)}
                />
              ),
            },
            { header: t('col.bestScore'), cell: (e) => pct(e.meilleurScore) },
            { header: t('col.when'), cell: (e) => quand(e.derniereFois) },
          ]}
        />
      </div>

      <Table
        caption={t('student.activities')}
        empty={t('student.noActivities')}
        rows={s.activites}
        rowKey={(a) => a.jeuId}
        columns={[
          {
            header: t('col.activity'),
            cell: (a) => (
              <span className="flex flex-col">
                <span className="font-semibold text-text">{a.titre}</span>
                <span className="text-xs text-muted">{a.cours}</span>
              </span>
            ),
          },
          { header: t('col.answers'), cell: (a) => a.reponses },
          { header: t('col.checks'), cell: (a) => a.tentatives },
          { header: t('col.updated'), cell: (a) => quand(a.misAJourLe) },
        ]}
      />
    </div>
  );
}
