'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { BackLink } from '@/components/back-link';
import {
  ChoixPeriode,
  couleurTaux,
  pct,
  StatsEtablissement,
  sur20,
  useDuree,
} from '@/components/stats';
import { PuceTendance } from '@/components/stats-avancees';
import { Alert, buttonClass, Icon, ICON_PATHS, PageHeader, Table } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { apiBlob } from '@/lib/api';
import { useLoad } from '@/lib/use-load';

type Ligne = StatsEtablissement['classes'][number];

/** Une mesure, une barre par classe (petits multiples : jamais deux unités sur un même axe). */
function Mesure({
  titre,
  classes,
  valeur,
  texte,
  couleur,
}: {
  titre: string;
  classes: Ligne[];
  valeur: (c: Ligne) => number | null;
  texte: (c: Ligne) => string;
  couleur: (c: Ligne) => string;
}) {
  const max = Math.max(...classes.map((c) => valeur(c) ?? 0), 1e-9);
  return (
    <figure className="card flex flex-col gap-3 p-5">
      <figcaption className="font-display text-base font-bold text-text">{titre}</figcaption>
      <ul className="flex flex-col gap-2">
        {classes.map((c) => {
          const v = valeur(c);
          return (
            <li key={c.id} className="flex items-center gap-3 text-sm">
              <span className="w-16 shrink-0 font-semibold text-text">{c.nom}</span>
              <span
                aria-hidden="true"
                className="h-3 flex-1 overflow-hidden rounded-full bg-surface-2"
              >
                <span
                  className="block h-full rounded-full"
                  style={{ width: `${v === null ? 0 : (v / max) * 100}%`, background: couleur(c) }}
                />
              </span>
              <span className="w-20 shrink-0 text-end tabular-nums text-text">{texte(c)}</span>
            </li>
          );
        })}
      </ul>
    </figure>
  );
}

function Comparaison() {
  const t = useTranslations('stats.school');
  const duree = useDuree();
  const params = useSearchParams();
  const [jours, setJours] = useState(Number(params.get('jours')) || 30);
  const { data, error } = useLoad<StatsEtablissement>(`/statistiques/etablissement?jours=${jours}`);
  const classes = (data?.classes ?? []).filter((c) => c.nbEleves > 0);
  const [telechargement, setTelechargement] = useState<'pdf' | 'html' | null>(null);
  const [erreurRapport, setErreurRapport] = useState(false);

  /** Rapport d'établissement (PDF ou page HTML autonome) téléchargé avec la session. */
  async function telecharger(ext: 'pdf' | 'html') {
    setTelechargement(ext);
    setErreurRapport(false);
    try {
      const b = await apiBlob(`/rapports/etablissement/${ext}?jours=${jours}`);
      const url = URL.createObjectURL(b);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rapport-etablissement-${new Date().toISOString().slice(0, 10)}.${ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      setErreurRapport(true);
    } finally {
      setTelechargement(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <BackLink href="/statistiques">{t('back')}</BackLink>
      <PageHeader
        title={t('title')}
        description={t('subtitle')}
        actions={
          <>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-text" aria-hidden="true">
                {t('period')}
              </span>
              <ChoixPeriode valeur={jours} onChange={setJours} />
            </div>
            {(['pdf', 'html'] as const).map((ext) => (
              <button
                key={ext}
                type="button"
                className={`${buttonClass('secondary')} self-end`}
                disabled={!!telechargement}
                onClick={() => void telecharger(ext)}
              >
                <Icon d={ICON_PATHS.file} className="size-4" />
                {telechargement === ext ? t('downloading') : t(`report.${ext}`)}
              </button>
            ))}
          </>
        }
      />
      {error && <Alert kind="error">{t('loadError')}</Alert>}
      {erreurRapport && <Alert kind="error">{t('reportError')}</Alert>}
      {!data && !error && (
        <p role="status" className="text-muted">
          {t('loading')}
        </p>
      )}
      {data && !classes.length && <p className="card p-6">{t('empty')}</p>}
      {classes.length > 0 && (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <Mesure
              titre={t('time')}
              classes={classes}
              valeur={(c) => c.tempsMoyenSec}
              texte={(c) => duree(c.tempsMoyenSec)}
              couleur={() => 'var(--serie-lecture)'}
            />
            <Mesure
              titre={t('success')}
              classes={classes}
              valeur={(c) => c.reussite}
              texte={(c) => pct(c.reussite)}
              couleur={(c) => couleurTaux(c.reussite)}
            />
            <Mesure
              titre={t('submitted')}
              classes={classes}
              valeur={(c) => c.renduDevoirs}
              texte={(c) => pct(c.renduDevoirs)}
              couleur={(c) => couleurTaux(c.renduDevoirs)}
            />
          </div>
          <Table
            caption={t('caption', { n: jours })}
            empty={t('empty')}
            rows={classes}
            rowKey={(c) => c.id}
            columns={[
              {
                header: t('col.class'),
                cell: (c) => (
                  <Link
                    href={`/statistiques?classe=${c.id}&jours=${jours}`}
                    className="whitespace-nowrap font-semibold text-primary hover:underline"
                  >
                    {c.nom}
                  </Link>
                ),
              },
              { header: t('col.students'), cell: (c) => `${c.actifs}/${c.nbEleves}` },
              { header: t('col.time'), cell: (c) => duree(c.tempsMoyenSec) },
              { header: t('col.success'), cell: (c) => pct(c.reussite) },
              { header: t('col.trend'), cell: (c) => <PuceTendance sens={c.tendance} /> },
              { header: t('col.submitted'), cell: (c) => pct(c.renduDevoirs) },
              { header: t('col.grade'), cell: (c) => sur20(c.moyenneDevoirs) },
              {
                header: t('col.engagement'),
                cell: (c) => (c.engagementMoyen === null ? '—' : Math.round(c.engagementMoyen)),
              },
              {
                header: t('col.risk'),
                cell: (c) =>
                  c.risqueEleve || c.risqueMoyen ? (
                    <span className="flex flex-wrap gap-1">
                      {c.risqueEleve > 0 && (
                        <span className="rounded-full bg-danger-bg px-2 py-0.5 text-xs font-bold text-danger">
                          {t('riskHigh', { n: c.risqueEleve })}
                        </span>
                      )}
                      {c.risqueMoyen > 0 && (
                        <span className="rounded-full bg-warning-bg px-2 py-0.5 text-xs font-bold text-warning">
                          {t('riskMedium', { n: c.risqueMoyen })}
                        </span>
                      )}
                    </span>
                  ) : (
                    <span className="text-xs text-muted">{t('riskNone')}</span>
                  ),
              },
            ]}
          />
        </>
      )}
    </div>
  );
}

export default function EtablissementPage() {
  return (
    <RequireAuth roles={['ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <AppShell>
        <Suspense>
          <Comparaison />
        </Suspense>
      </AppShell>
    </RequireAuth>
  );
}
