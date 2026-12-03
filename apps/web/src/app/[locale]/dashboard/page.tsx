'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { ApercuStats } from '@/components/apercu-stats';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { CarteCours, CoursCarte } from '@/components/enfant';
import { CarteLimitesIa } from '@/components/limites-ia';
import { Mascot } from '@/components/mascot';
import { Personnage } from '@/components/personnage';
import { ICONS } from '@/components/sidebar-shell';
import { Button, Icon, ICON_PATHS, useToast } from '@/components/ui';
import { Link, useRouter } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useLoad } from '@/lib/use-load';

interface Tile {
  href: string;
  label: string;
  desc: string;
  icon: string;
  tint: string;
}

/** Teintes douces des tuiles (fond de l'icone), lisibles en clair comme en sombre. */
const TINTS = [
  'linear-gradient(135deg, #3b4fd8, #6d28d9)',
  'linear-gradient(135deg, #0ea5e9, #3b4fd8)',
  'linear-gradient(135deg, #8b5cf6, #d946ef)',
  'linear-gradient(135deg, #0d9488, #0284c7)',
];

/** Colonnes de la grille selon le nombre de tuiles (classes statiques pour Tailwind). */
const GRID_COLS: Record<number, string> = {
  1: 'sm:grid-cols-2',
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-2 lg:grid-cols-3',
  4: 'sm:grid-cols-2 xl:grid-cols-4',
};

function QuickTiles({ tiles, label }: { tiles: Tile[]; label: string }) {
  if (tiles.length === 0) return null;
  return (
    <nav aria-label={label}>
      <ul className={`grid gap-3 sm:gap-4 ${GRID_COLS[tiles.length] ?? GRID_COLS[4]}`}>
        {tiles.map((x) => (
          <li key={x.href}>
            <Link
              href={x.href}
              className="card card-hover group flex h-full items-center gap-4 p-4 sm:flex-col sm:items-start sm:p-5"
            >
              <span
                aria-hidden="true"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-card"
                style={{ background: x.tint }}
              >
                <Icon d={x.icon} size={22} />
              </span>
              <span className="flex flex-1 flex-col gap-1">
                <span className="flex items-center justify-between gap-2 font-display text-lg font-bold text-text">
                  {x.label}
                  <Icon
                    d={ICON_PATHS.arrow}
                    size={18}
                    className="text-muted transition-transform group-hover:translate-x-1 group-hover:text-primary rtl:-scale-x-100 rtl:group-hover:-translate-x-1"
                  />
                </span>
                <span className="text-sm text-muted">{x.desc}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function MyData() {
  const t = useTranslations('dashboard');
  const toast = useToast();
  const { user } = useAuth();
  if (!user) return null;

  async function exportData() {
    const data = await api<unknown>(`/rgpd/utilisateurs/${user?.id}/export`);
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mes-donnees.json';
    a.click();
    URL.revokeObjectURL(url);
    toast('success', t('exported'));
  }

  return (
    <section
      aria-labelledby="my-data"
      className="card flex flex-wrap items-center justify-between gap-4 p-5"
    >
      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-2 text-muted"
        >
          <Icon d={ICON_PATHS.shield} />
        </span>
        <div>
          <h2 id="my-data" className="font-display text-lg font-bold">
            {t('myData')}
          </h2>
          <p className="text-sm text-muted">{t('myDataHint')}</p>
        </div>
      </div>
      <Button variant="secondary" onClick={exportData}>
        <Icon d={ICON_PATHS.download} size={18} />
        {t('exportData')}
      </Button>
    </section>
  );
}

/** Accueil de l'élève (primaire) : bandeau violet, ses cours en cartes illustrées, ses devoirs. */
function AccueilEleve({ prenom }: { prenom: string }) {
  const t = useTranslations('enfant');
  const c = useTranslations('common');
  const { data } = useLoad<CoursCarte[]>('/cours');
  const { user } = useAuth();
  return (
    <div className="flex flex-col gap-10">
      <header className="bandeau-enfant px-6 py-8 sm:px-10 sm:py-10">
        <svg
          viewBox="0 0 700 260"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <circle cx="650" cy="10" r="150" fill="var(--hero-blob-1)" />
          <circle cx="20" cy="270" r="100" fill="var(--hero-blob-2)" />
          <circle cx="520" cy="215" r="16" fill="#ffd43b" />
          <circle cx="470" cy="40" r="8" fill="#7ef0d6" />
          <path
            d="M380 220c14-14 28 14 42 0s28 14 42 0"
            stroke="#ffd43b"
            strokeWidth="6"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
        <div className="relative flex items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            {user?.genre && (
              <span className="shrink-0 rounded-full bg-white/95 p-1.5 shadow-[0_6px_0_rgba(0,0,0,0.18)]">
                <Personnage genre={user.genre} graine={user.id} taille={88} />
              </span>
            )}
            <div className="flex max-w-xl flex-col gap-3">
              <h1 className="text-[clamp(2rem,4.6vw,3.1rem)] leading-[1.1]">
                {t('hello')} <span className="surligne">{prenom}</span> !
              </h1>
              <p className="text-lg font-semibold opacity-95">{t('subtitle')}</p>
            </div>
          </div>
          <div className="hidden shrink-0 rounded-full bg-white/95 p-3 shadow-[0_6px_0_rgba(0,0,0,0.18)] md:block">
            <Mascot size={120} mood="cheer" label={c('mascotAlt')} />
          </div>
        </div>
      </header>

      <section aria-labelledby="mes-cours" className="flex flex-col gap-4">
        <div>
          <h2 id="mes-cours" className="text-2xl sm:text-3xl">
            {t('mySubjects')}
          </h2>
          <p className="text-muted">{t('mySubjectsHint')}</p>
        </div>
        {data && data.length === 0 && (
          <p className="card p-6 text-lg font-semibold" data-testid="dashboard-empty">
            {t('noCourse')}
          </p>
        )}
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {(data ?? []).map((x) => (
            <li key={x.id}>
              <CarteCours c={x} />
            </li>
          ))}
        </ul>
      </section>

      <Link
        href="/devoirs"
        className="card card-hover flex flex-wrap items-center gap-5 p-5 sm:p-6"
        style={{ background: '#fff4c2', borderColor: '#f5d76e' }}
      >
        <span
          aria-hidden="true"
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-white shadow-[0_4px_0_#c2410c]"
          style={{ background: 'linear-gradient(135deg, #ffb703, #fb6f24)' }}
        >
          <Icon d={ICONS.clipboard} size={30} />
        </span>
        <span className="flex min-w-[11rem] flex-1 flex-col">
          <span className="font-display text-2xl font-semibold text-[#24164a]">
            {t('homework')}
          </span>
          <span className="text-[#4a3b1a]">{t('homeworkHint')}</span>
        </span>
        <span className="btn btn-primary w-full sm:w-auto">
          {t('seeHomework')}
          <Icon d={ICON_PATHS.arrow} size={18} className="rtl:-scale-x-100" />
        </span>
      </Link>
    </div>
  );
}

function DashboardContent() {
  const t = useTranslations('dashboard');
  const c = useTranslations('common');
  const { user } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (user?.role === 'SUPER_ADMIN') router.replace('/super-admin');
  }, [user, router]);
  if (!user || user.role === 'SUPER_ADMIN') return null;
  if (user.role === 'ELEVE')
    return (
      <AppShell>
        <AccueilEleve prenom={user.prenom} />
        <div className="mt-10">
          <MyData />
        </div>
      </AppShell>
    );
  const isAdmin = user.role === 'ADMINISTRATEUR' || user.role === 'RESPONSABLE_PEDAGOGIQUE';

  const tiles: Tile[] = [];
  if (user.role !== 'PARENT') {
    tiles.push(
      {
        href: '/cours',
        label: t('linkCourses'),
        desc: t('descCourses'),
        icon: ICONS.book,
        tint: TINTS[0]!,
      },
      {
        href: '/exercices',
        label: t('linkExercises'),
        desc: t('descExercises'),
        icon: ICONS.puzzle,
        tint: TINTS[2]!,
      },
      {
        href: '/devoirs',
        label: t('linkHomework'),
        desc: t('descHomework'),
        icon: ICONS.clipboard,
        tint: TINTS[1]!,
      },
    );
  }
  if (isAdmin) {
    tiles.push({
      href: '/admin',
      label: t('openAdmin'),
      desc: t('descAdmin'),
      icon: ICONS.settings,
      tint: TINTS[3]!,
    });
  }

  return (
    <AppShell>
      <div className="flex flex-col gap-8">
        <header className="hero px-6 py-7 sm:px-10 sm:py-9">
          <svg
            viewBox="0 0 700 300"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <circle cx="640" cy="20" r="170" fill="var(--hero-blob-1)" />
            <circle cx="30" cy="290" r="110" fill="var(--hero-blob-2)" />
          </svg>
          <div className="relative flex items-center justify-between gap-6">
            <div className="flex max-w-xl flex-col gap-3">
              <h1 className="w-fit rounded-full bg-surface px-3 py-1 font-sans text-sm font-semibold tracking-normal !text-primary-soft-fg shadow-card">
                {t('title')}
              </h1>
              <p className="font-display text-[clamp(1.9rem,4vw,2.75rem)] font-extrabold leading-[1.05] tracking-tight text-text">
                {t('welcome', { name: '' })}
                <span className="text-gradient">{user.prenom}</span>
              </p>
              <p className="text-lg text-body">{t(`subtitle${user.role}`)}</p>
              <p className="text-sm text-muted" data-testid="dashboard-empty">
                {t(`empty${user.role}`)}
              </p>
            </div>
            <div className="hidden shrink-0 md:block">
              <Mascot size={120} mood="cheer" label={c('mascotAlt')} />
            </div>
          </div>
        </header>

        {user.role !== 'PARENT' && <ApercuStats />}
        {user.role !== 'PARENT' && <CarteLimitesIa />}

        <QuickTiles tiles={tiles} label={t('quickLinks')} />
        <MyData />
      </div>
    </AppShell>
  );
}

export default function DashboardPage() {
  return (
    <RequireAuth>
      <DashboardContent />
    </RequireAuth>
  );
}
