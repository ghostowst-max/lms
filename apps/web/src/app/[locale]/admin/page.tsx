'use client';

import { useEffect, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { AdminLoadState, AdminResults, AdminSelect } from '@/components/admin-management';
import { EtatIa } from '@/components/etat-ia';
import { ICONS } from '@/components/sidebar-shell';
import { Badge, Card, Icon, ICON_PATHS, Table, buttonClass } from '@/components/ui';
import { Link, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth-context';
import { useLoad } from '@/lib/use-load';

interface Stats {
  eleves: number;
  enseignants: number;
  classes: number;
  coursPublies: number;
  coursBrouillons: number;
  coursArchives: number;
  parClasse: {
    id: string;
    nom: string;
    niveau: string;
    anneeScolaire: string;
    eleves: number;
    cours: number;
  }[];
}

export default function AdminDashboard() {
  const t = useTranslations('admin.side');
  const m = useTranslations('admin.management');
  const c = useTranslations('common');
  const f = useFormatter();
  const { user } = useAuth();
  const router = useRouter();
  const isAdmin = user?.role === 'ADMINISTRATEUR';
  const stats = useLoad<Stats>(isAdmin ? '/ecole/stats' : null);
  const [annee, setAnnee] = useState('');

  useEffect(() => {
    if (user && !isAdmin) router.replace('/admin/competences');
  }, [user, isAdmin, router]);

  if (!isAdmin) return null;

  const s = stats.data;
  const classes = s?.parClasse ?? [];
  const annees = Array.from(new Set(classes.map((k) => k.anneeScolaire)))
    .sort()
    .reverse();
  const selection = classes
    .filter((k) => !annee || k.anneeScolaire === annee)
    .sort((a, b) => b.eleves - a.eleves);
  const maxEleves = selection[0]?.eleves ?? 0;
  const cours = [
    { label: t('published'), value: s?.coursPublies ?? 0, color: 'bg-success' },
    { label: t('draft'), value: s?.coursBrouillons ?? 0, color: 'bg-warning' },
    { label: t('archived'), value: s?.coursArchives ?? 0, color: 'bg-muted' },
  ];
  const totalCours = cours.reduce((total, statut) => total + statut.value, 0);
  const kpis = [
    {
      label: t('students'),
      value: s?.eleves,
      icon: ICONS.student,
      color: 'bg-primary-soft text-primary-soft-fg',
      href: '/admin/eleves',
    },
    {
      label: t('teachers'),
      value: s?.enseignants,
      icon: ICONS.users,
      color: 'bg-info-bg text-info',
      href: '/admin/users',
    },
    {
      label: t('classes'),
      value: s?.classes,
      icon: ICONS.school,
      color: 'bg-warning-bg text-warning',
      href: '/admin/classes',
    },
    {
      label: t('publishedCourses'),
      value: s?.coursPublies,
      icon: ICONS.book,
      color: 'bg-success-bg text-success',
      href: '/admin/cours',
    },
  ];

  return (
    <div className="space-y-6">
      <header className="hero grid min-h-52 items-center gap-4 px-6 py-7 sm:px-9 md:grid-cols-[1fr_auto]">
        <div>
          <h1 className="text-[clamp(1.8rem,4vw,3rem)] leading-tight text-text">
            {t('dashboard')}
          </h1>
          <p className="mt-2 font-semibold text-primary">
            {t('hello')} {user.prenom}
          </p>
          <p className="mt-1 max-w-xl text-sm text-body sm:text-base">{t('intro')}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/admin/eleves" className={buttonClass()}>
              {t('manageStudents')}
            </Link>
            <Link href="/admin/classes" className={buttonClass('secondary')}>
              {t('manageClasses')}
            </Link>
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/login-hero.webp"
          alt=""
          width={1120}
          height={952}
          className="hidden h-44 w-auto object-contain md:block"
        />
      </header>

      {(stats.error || !s) && <AdminLoadState error={stats.error} reload={stats.reload} />}

      <section aria-label={t('kpis')} className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {kpis.map(({ label, value, icon, color, href }) => (
          <Link
            key={href}
            href={href}
            className="card card-hover flex min-w-0 flex-col gap-4 p-4 sm:p-5"
          >
            <span className="flex items-center justify-between gap-2">
              <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${color}`}>
                <Icon d={icon} />
              </span>
              <Icon d={ICON_PATHS.arrow} size={17} className="text-muted rtl:rotate-180" />
            </span>
            <span>
              <span className="block font-display text-3xl font-extrabold leading-none tabular-nums text-text">
                {value === undefined ? '—' : f.number(value)}
              </span>
              <span className="mt-1.5 block break-words text-sm font-medium text-muted">
                {label}
              </span>
            </span>
          </Link>
        ))}
      </section>

      {s && (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <section aria-labelledby="admin-class-overview" className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 id="admin-class-overview" className="text-xl">
                {m('classOverview')}
              </h2>
              {annees.length > 1 && (
                <div className="min-w-44">
                  <AdminSelect label={c('year')} value={annee} onChange={setAnnee}>
                    <option value="">{m('allYears')}</option>
                    {annees.map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </AdminSelect>
                </div>
              )}
            </div>
            <AdminResults key={annee} rows={selection} total={classes.length}>
              {(page) => (
                <Table
                  caption={t('classes')}
                  empty={c('empty')}
                  rows={page}
                  rowKey={(r) => r.id}
                  columns={[
                    {
                      header: c('class'),
                      cell: (r) => (
                        <div className="min-w-24">
                          <Link
                            href={`/admin/classes/${r.id}`}
                            className="font-semibold text-primary hover:underline"
                          >
                            {r.nom}
                          </Link>
                          <div className="mt-0.5 text-xs text-muted">{r.anneeScolaire}</div>
                        </div>
                      ),
                    },
                    { header: c('level'), cell: (r) => <Badge tone="accent">{r.niveau}</Badge> },
                    {
                      header: t('students'),
                      cell: (r) => (
                        <div className="flex min-w-20 items-center gap-2">
                          <span className="w-9 shrink-0 text-end font-semibold tabular-nums">
                            {f.number(r.eleves)}
                          </span>
                          <span
                            aria-hidden="true"
                            className="h-2 flex-1 overflow-hidden rounded-full bg-primary-soft"
                          >
                            <span
                              className="block h-full rounded-full bg-primary"
                              style={{ width: `${maxEleves ? (r.eleves / maxEleves) * 100 : 0}%` }}
                            />
                          </span>
                        </div>
                      ),
                    },
                    {
                      header: t('publishedCourses'),
                      cell: (r) => <span className="tabular-nums">{f.number(r.cours)}</span>,
                    },
                  ]}
                />
              )}
            </AdminResults>
          </section>

          <section aria-labelledby="admin-course-overview">
            <Card>
              <h2 id="admin-course-overview" className="text-xl">
                {m('courseOverview')}
              </h2>
              <p className="mt-2 text-3xl font-extrabold tabular-nums text-text">
                {f.number(totalCours)}
              </p>
              {totalCours > 0 && (
                <div
                  aria-hidden="true"
                  className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full"
                >
                  {cours
                    .filter(({ value }) => value > 0)
                    .map(({ label, value, color }) => (
                      <span key={label} className={color} style={{ flex: value }} />
                    ))}
                </div>
              )}
              <dl className="mt-4 space-y-3 text-sm">
                {cours.map(({ label, value, color }) => (
                  <div key={label} className="flex items-center justify-between gap-3">
                    <dt className="flex items-center gap-2 text-muted">
                      <span aria-hidden="true" className={`size-2.5 rounded-full ${color}`} />
                      {label}
                    </dt>
                    <dd className="font-semibold tabular-nums text-text">{f.number(value)}</dd>
                  </div>
                ))}
              </dl>
              <Link href="/admin/cours" className={`${buttonClass('secondary', 'sm')} mt-5`}>
                {m('manageCourses')}{' '}
                <Icon d={ICON_PATHS.arrow} size={16} className="rtl:rotate-180" />
              </Link>
            </Card>
          </section>
        </div>
      )}

      <EtatIa />
    </div>
  );
}
