'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { ConsoleHeader } from '@/components/console-header';
import { ICONS } from '@/components/sidebar-shell';
import { buttonClass, Icon, ICON_PATHS } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { useLoad } from '@/lib/use-load';
import { ConsoleLoadState } from './console-ui';

interface Stats {
  ecoles: number;
  utilisateurs: number;
  actifs: number;
  parRole: Record<string, number>;
  recents: { id: string; action: string; createdAt: string; etablissement: string | null }[];
}
interface Etab {
  id: string;
  nom: string;
  slug: string;
  _count: { utilisateurs: number };
}

export default function SuperAdminDashboard() {
  const t = useTranslations('superAdmin');
  const roles = useTranslations('roles');
  const format = useFormatter();
  const stats = useLoad<Stats>('/super-admin/stats');
  const etabs = useLoad<Etab[]>('/super-admin/etablissements');
  const s = stats.error ? null : stats.data;
  const ecoles = (etabs.data ?? []).filter((e) => e.slug !== 'plateforme-ikenas').slice(0, 5);
  const repartition = Object.entries(s?.parRole ?? {}).sort((a, b) => b[1] - a[1]);
  const indicators = [
    {
      key: 'kpiSchools',
      value: s?.ecoles,
      icon: ICONS.school,
      tone: 'bg-primary-soft text-primary-soft-fg',
    },
    { key: 'kpiUsers', value: s?.utilisateurs, icon: ICONS.users, tone: 'bg-info-bg text-info' },
    {
      key: 'kpiActive',
      value: s?.actifs,
      icon: ICON_PATHS.check,
      tone: 'bg-success-bg text-success',
    },
    {
      key: 'kpiAdmins',
      value: s ? (s.parRole.ADMINISTRATEUR ?? 0) : null,
      icon: ICON_PATHS.shield,
      tone: 'bg-warning-bg text-warning',
    },
  ] as const;

  return (
    <div className="space-y-6">
      <ConsoleHeader title={t('title')} intro={t('intro')} icon={ICONS.dashboard}>
        <div className="flex flex-wrap gap-2">
          <Link href="/super-admin/ecoles" className={buttonClass('secondary')}>
            <Icon d={ICONS.school} size={18} />
            {t('nav.schools')}
          </Link>
          <Link href="/super-admin/utilisateurs" className={buttonClass('secondary')}>
            <Icon d={ICONS.users} size={18} />
            {t('nav.users')}
          </Link>
        </div>
      </ConsoleHeader>

      <section aria-label={t('kpis')}>
        <ConsoleLoadState {...stats} />
        <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {indicators.map(({ key, value, icon, tone }) => (
            <div key={key} className="card flex min-w-0 flex-col gap-2 p-3.5 sm:p-5">
              <span className={`inline-flex size-9 items-center justify-center rounded-xl ${tone}`}>
                <Icon d={icon} size={19} />
              </span>
              <dt className="text-sm font-medium text-muted">{t(key)}</dt>
              <dd className="break-words font-display text-[clamp(1.5rem,3vw,2.125rem)] font-bold leading-none tabular-nums text-text">
                {value == null ? '–' : format.number(value)}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <section aria-labelledby="sa-roles" className="card min-w-0 p-5 sm:p-6">
          <h2 id="sa-roles" className="mb-4 flex items-center gap-2 text-lg">
            <Icon d={ICONS.chart} className="text-primary" />
            {t('byRole')}
          </h2>
          {s &&
            (repartition.length ? (
              <ul className="space-y-4">
                {repartition.map(([role, count]) => {
                  const part = s.utilisateurs ? count / s.utilisateurs : 0;
                  return (
                    <li key={role}>
                      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                        <span className="font-medium text-text">{roles(role)}</span>
                        <span className="shrink-0 tabular-nums text-muted">
                          {format.number(count)} ·{' '}
                          {format.number(part, { style: 'percent', maximumFractionDigits: 1 })}
                        </span>
                      </div>
                      <div
                        aria-hidden="true"
                        className="h-2 overflow-hidden rounded-full bg-surface-2"
                      >
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${part * 100}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-muted">{t('usersEmpty')}</p>
            ))}
        </section>

        <section aria-labelledby="sa-recent" className="card min-w-0 p-5 sm:p-6">
          <h2 id="sa-recent" className="mb-2 flex items-center gap-2 text-lg">
            <Icon d={ICON_PATHS.history} className="text-primary" />
            {t('recent')}
          </h2>
          {s &&
            (s.recents.length ? (
              <ol className="divide-y divide-border">
                {s.recents.map((entry) => (
                  <li key={entry.id} className="flex min-w-0 items-start gap-3 py-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-fg">
                      <Icon d={ICON_PATHS.clipboard} size={16} />
                    </span>
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold text-text">
                        {t.has(`actions.${entry.action}`)
                          ? t(`actions.${entry.action}`)
                          : entry.action}
                      </p>
                      <p className="flex flex-wrap gap-x-2 text-xs text-muted">
                        {entry.etablissement && <span>{entry.etablissement}</span>}
                        <time dateTime={entry.createdAt}>
                          {format.dateTime(new Date(entry.createdAt), {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </time>
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted">{t('recentEmpty')}</p>
            ))}
        </section>
      </div>

      <section aria-labelledby="sa-schools" className="card min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3 sm:px-6">
          <h2 id="sa-schools" className="flex items-center gap-2 text-lg">
            <Icon d={ICONS.school} className="text-primary" />
            {t('nav.schools')}
          </h2>
          <Link href="/super-admin/ecoles" className={buttonClass('ghost')}>
            {t('manage')}
            <Icon d={ICON_PATHS.arrow} size={16} className="rtl:-scale-x-100" />
          </Link>
        </div>
        {etabs.loading || etabs.error ? (
          <ConsoleLoadState {...etabs} />
        ) : ecoles.length ? (
          <ul className="divide-y divide-border">
            {ecoles.map((ecole) => (
              <li key={ecole.id}>
                <Link
                  href={`/super-admin/utilisateurs?ecole=${ecole.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 hover:bg-surface-2 sm:px-6"
                >
                  <span className="min-w-0 break-words font-medium text-text">{ecole.nom}</span>
                  <span className="flex items-center gap-2 text-sm text-muted">
                    {t('accountCount', { count: ecole._count.utilisateurs })}
                    <Icon
                      d={ICON_PATHS.arrow}
                      size={16}
                      className="text-primary rtl:-scale-x-100"
                    />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-6 text-sm text-muted">{t('schoolsEmpty')}</p>
        )}
      </section>
    </div>
  );
}
