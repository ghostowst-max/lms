'use client';

import { ReactNode, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Role } from '@lms/shared';
import { Link, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth-context';
import { memoriserRetour, oublierRetour } from '@/lib/retour-connexion';
import { BoutonConsoIa } from './bouton-conso-ia';
import { useEspaceEnfant } from './enfant';
import { Logo } from './logo';
import { LanguagePills } from './language-pills';
import { Mascot } from './mascot';
import { ICONS, SideItem, SidebarShell } from './sidebar-shell';
import { ThemeToggle } from './theme-toggle';

/** Garde cote client : redirige les visiteurs non connectes et filtre par role. */
export function RequireAuth({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { status, user } = useAuth();
  const router = useRouter();
  const t = useTranslations('common');

  useEffect(() => {
    if (status === 'anonymous') {
      memoriserRetour(window.location.pathname);
      router.replace('/login');
    }
    // Arrivé à destination : l'adresse mémorisée ne doit plus servir.
    if (status === 'authenticated' && /\/a\/[^/]+$/.test(window.location.pathname)) oublierRetour();
    if (status === 'totp-setup') router.replace('/2fa');
  }, [status, router]);

  if (status !== 'authenticated' || !user) {
    return (
      <main id="main-content" className="flex min-h-dvh items-center justify-center p-6">
        <p role="status" className="flex items-center gap-3 text-muted">
          <span
            aria-hidden="true"
            className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-primary"
          />
          {t('loading')}
        </p>
      </main>
    );
  }
  if (roles && !roles.includes(user.role)) {
    return (
      <main id="main-content" className="p-6">
        <p role="alert">{t('forbidden')}</p>
      </main>
    );
  }
  return <>{children}</>;
}

/** Entrees de navigation selon le role (espaces enseignant, eleve, parent). */
function useNavItems(): SideItem[] {
  const t = useTranslations('nav');
  const { user } = useAuth();
  const role = user?.role;
  const items: SideItem[] = [
    { href: '/dashboard', label: t('dashboard'), icon: ICONS.dashboard, exact: true },
  ];
  if (role === 'ELEVE') {
    items.push(
      { href: '/mes-matieres', label: t('mySubjects'), icon: ICONS.book },
      { href: '/devoirs', label: t('myHomework'), icon: ICONS.clipboard },
      { href: '/activites', label: t('myActivities'), icon: ICONS.qr },
      { href: '/mon-parcours', label: t('myPath'), icon: ICONS.target },
      { href: '/parcours-intelligent', label: t('smartPath'), icon: ICONS.sparkle },
      { href: '/oral', label: t('speak'), icon: ICONS.micro },
    );
  } else if (role && role !== 'PARENT') {
    items.push(
      { href: '/cours', label: t('courses'), icon: ICONS.book },
      { href: '/exercices', label: t('exercises'), icon: ICONS.puzzle },
      { href: '/devoirs', label: t('homework'), icon: ICONS.clipboard },
      { href: '/activites', label: t('activities'), icon: ICONS.qr },
      { href: '/statistiques', label: t('stats'), icon: ICONS.chart },
      { href: '/parcours-adaptatif', label: t('adaptive'), icon: ICONS.target },
      { href: '/rapports', label: t('reports'), icon: ICONS.report },
      { href: '/atelier-ia', label: t('aiLab'), icon: ICONS.sparkle },
      { href: '/oral', label: t('speak'), icon: ICONS.micro },
    );
  }
  if (role === 'ADMINISTRATEUR' || role === 'RESPONSABLE_PEDAGOGIQUE') {
    items.push({ href: '/admin', label: t('admin'), icon: ICONS.settings });
  }
  return items;
}

export function AppShell({ children }: { children: ReactNode }) {
  const t = useTranslations('nav');
  const { user } = useAuth();
  useEspaceEnfant(user?.role === 'ELEVE');
  return (
    <SidebarShell
      homeHref="/dashboard"
      ariaLabel={t('main')}
      menuRepliable={user?.role === 'ELEVE'}
      items={useNavItems()}
      vedette={
        user && user.role !== 'ELEVE' && user.role !== 'PARENT' ? (
          <BoutonConsoIa href="/ia" />
        ) : undefined
      }
    >
      {children}
    </SidebarShell>
  );
}

export function PublicShell({ title, children }: { title: string; children: ReactNode }) {
  const t = useTranslations('common');
  return (
    <div
      className="relative min-h-dvh overflow-hidden"
      style={{ background: 'var(--gradient-hero)' }}
    >
      <svg
        viewBox="0 0 1200 800"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <circle cx="1100" cy="80" r="260" fill="var(--hero-blob-1)" />
        <circle cx="80" cy="720" r="240" fill="var(--hero-blob-2)" />
      </svg>
      <header className="relative">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5 sm:px-8">
          <Link href="/" aria-label={t('appName')} className="w-fit shrink-0 rounded-xl">
            <Logo size={42} fond="theme" />
          </Link>
          <div className="flex items-center gap-2">
            <LanguagePills />
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className="relative mx-auto max-w-md px-4 py-8 sm:py-14"
      >
        <div className="card animate-fade-up overflow-hidden rounded-3xl shadow-lg">
          <div className="flex items-center gap-4 border-b border-border bg-primary-soft px-6 py-5">
            <Mascot size={56} mood="cheer" label={t('mascotAlt')} />
            <h1 className="text-2xl">{title}</h1>
          </div>
          <div className="p-6 sm:p-7">{children}</div>
        </div>
      </main>
    </div>
  );
}
