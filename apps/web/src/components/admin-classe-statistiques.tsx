'use client';

import { useTranslations } from 'next-intl';
import {
  GrapheActivite,
  ICONES_STATS,
  Kpi,
  RepartitionEngagement,
  type StatsClasse,
  pct,
  sur20,
  useDuree,
} from '@/components/stats';
import { ActivitesReussite, CourbeEvolution, TempsMatieres } from '@/components/stats-avancees';

export function AdminClasseStatistiques({ stats }: { stats: StatsClasse }) {
  const t = useTranslations('stats');
  const duree = useDuree();
  const k = stats.kpis;

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-3">
        <Kpi
          label={t('kpi.active')}
          valeur={`${k.actifs}/${k.eleves}`}
          detail={t('kpi.activeHint')}
          icone={ICONES_STATS.eleves}
        />
        <Kpi
          label={t('kpi.time')}
          valeur={duree(k.tempsSec)}
          detail={
            k.actifs > 0 ? t('kpi.perStudent', { d: duree(k.tempsSec / k.actifs) }) : undefined
          }
          icone={ICONES_STATS.horloge}
          teinte="bleu"
        />
        <Kpi
          label={t('kpi.video')}
          valeur={duree(k.videoSec)}
          icone={ICONES_STATS.video}
          teinte="turquoise"
        />
        <Kpi
          label={t('kpi.lessons')}
          valeur={pct(k.achevement)}
          detail={t('kpi.lessonsHint', {
            done: k.leconsTerminees,
            total: k.leconsTotal * k.eleves,
          })}
          icone={ICONES_STATS.livre}
          teinte="vert"
        />
        <Kpi
          label={t('kpi.success')}
          valeur={pct(k.reussite)}
          detail={t('kpi.exercisesCount', { n: k.exercices })}
          icone={ICONES_STATS.cible}
          teinte="rose"
        />
        <Kpi
          label={t('kpi.grade')}
          valeur={sur20(k.moyenneDevoirs)}
          icone={ICONES_STATS.note}
          teinte="orange"
        />
      </div>
      <GrapheActivite
        jours={stats.jours}
        titre={t('chart.titlePeriod', { n: stats.periode.jours })}
      />
      <div className="grid min-w-0 gap-5 min-[1536px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <CourbeEvolution
          points={stats.evolution}
          sens={stats.tendance.sens}
          titre={t('adv.evolution.titleClass')}
        />
        <TempsMatieres liste={stats.tempsMatieres} />
      </div>
      <RepartitionEngagement moyenne={k.engagementMoyen} niveaux={k.engagementNiveaux} />
      <ActivitesReussite liste={stats.activites} />
    </div>
  );
}
