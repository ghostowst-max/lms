'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { EtatIa } from '@/components/etat-ia';
import { Table } from '@/components/ui';
import { Link, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth-context';
import { useLoad } from '@/lib/use-load';

interface Stats {
  eleves: number;
  enseignants: number;
  classes: number;
  coursPublies: number;
  parClasse: { id: string; nom: string; niveau: string; eleves: number; cours: number }[];
}

const ICONS = {
  student: 'M2 9l10-5 10 5-10 5zM6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5',
  teacher:
    'M9 11a3 3 0 100-6 3 3 0 000 6zM3 20a6 6 0 0112 0M17 11a3 3 0 100-6M21 20a6 6 0 00-4-5.6',
  classes: 'M4 6h16M4 12h16M4 18h10',
  book: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19a2 2 0 012-2h13',
};

function Kpi({
  label,
  value,
  icon,
  tint,
  href,
}: {
  label: string;
  value: number | string;
  icon: string;
  tint: string;
  href: string;
}) {
  return (
    <Link href={href} className="flex items-center gap-4 card card-hover p-5">
      <span
        aria-hidden="true"
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-card"
        style={{ background: tint }}
      >
        <svg
          viewBox="0 0 24 24"
          width="24"
          height="24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={icon} />
        </svg>
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-muted">{label}</span>
        <span
          className="block text-[34px] font-extrabold leading-none tabular-nums text-text"
          style={{ fontFamily: 'var(--font-bricolage), sans-serif' }}
        >
          {value}
        </span>
      </span>
    </Link>
  );
}

export default function AdminDashboard() {
  const t = useTranslations('admin.side');
  const c = useTranslations('common');
  const { user } = useAuth();
  const router = useRouter();
  const isAdmin = user?.role === 'ADMINISTRATEUR';
  const stats = useLoad<Stats>(isAdmin ? '/ecole/stats' : null);

  useEffect(() => {
    if (user && !isAdmin) router.replace('/admin/competences');
  }, [user, isAdmin, router]);

  if (!isAdmin) return null;
  const s = stats.data;

  return (
    <div className="space-y-8">
      <header className="hero px-6 py-8 sm:px-10">
        <svg
          viewBox="0 0 700 300"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          className="absolute inset-0 h-full w-full"
        >
          <circle cx="620" cy="40" r="170" fill="var(--hero-blob-1)" />
          <circle cx="40" cy="260" r="120" fill="var(--hero-blob-2)" />
          <circle cx="420" cy="170" r="150" fill="var(--color-surface)" fillOpacity=".45" />
        </svg>
        <div className="relative flex items-center justify-between gap-6">
          <div className="flex max-w-xl flex-col gap-4">
            <h1 className="text-[clamp(30px,4vw,44px)] leading-[1.05] text-text">
              {t('hello')} <span className="text-gradient">{user?.prenom}</span>
            </h1>
            <p className="text-lg text-body">{t('intro')}</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/admin/eleves" className="btn btn-primary min-h-12 px-5">
                {t('manageStudents')}
              </Link>
              <Link href="/admin/classes" className="btn btn-secondary min-h-12 px-5">
                {t('manageClasses')}
              </Link>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/login-hero.png"
            alt=""
            width={1120}
            height={952}
            className="hidden h-auto max-h-[220px] w-auto shrink-0 object-contain md:block"
          />
        </div>
      </header>

      <section aria-label={t('kpis')} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label={t('students')}
          value={s?.eleves ?? '–'}
          icon={ICONS.student}
          tint="linear-gradient(135deg, #3b4fd8, #6d28d9)"
          href="/admin/eleves"
        />
        <Kpi
          label={t('teachers')}
          value={s?.enseignants ?? '–'}
          icon={ICONS.teacher}
          tint="linear-gradient(135deg, #8b5cf6, #d946ef)"
          href="/admin/users"
        />
        <Kpi
          label={t('classes')}
          value={s?.classes ?? '–'}
          icon={ICONS.classes}
          tint="linear-gradient(135deg, #0ea5e9, #3b4fd8)"
          href="/admin/classes"
        />
        <Kpi
          label={t('publishedCourses')}
          value={s?.coursPublies ?? '–'}
          icon={ICONS.book}
          tint="linear-gradient(135deg, #0d9488, #0284c7)"
          href="/admin/cours"
        />
      </section>

      <EtatIa />

      <section aria-labelledby="ad-classes">
        <h2 id="ad-classes" className="mb-3 text-xl">
          {t('classes')}
        </h2>
        <Table
          caption={t('classes')}
          empty={c('empty')}
          rows={s?.parClasse ?? []}
          rowKey={(r) => r.id}
          columns={[
            {
              header: c('class'),
              cell: (r) => (
                <Link
                  href={`/admin/classes/${r.id}`}
                  className="font-semibold text-primary underline"
                >
                  {r.nom}
                </Link>
              ),
            },
            { header: c('level'), cell: (r) => r.niveau },
            { header: t('students'), cell: (r) => r.eleves },
            { header: t('courses'), cell: (r) => r.cours },
          ]}
        />
      </section>
    </div>
  );
}
