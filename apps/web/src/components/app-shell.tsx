'use client';

import { ReactNode, useEffect } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { LOCALES, Role } from '@lms/shared';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth-context';
import { Button } from './ui';

const LANGUAGE_NAMES: Record<string, string> = { fr: 'Français', en: 'English', ar: 'العربية' };

function LanguageSwitcher() {
  const t = useTranslations('common');
  const locale = useLocale();
  const pathname = usePathname();
  return (
    <nav aria-label={t('language')}>
      <ul className="flex gap-2">
        {LOCALES.map((l) => (
          <li key={l}>
            <Link
              href={pathname}
              locale={l}
              lang={l}
              hrefLang={l}
              aria-current={l === locale ? 'true' : undefined}
              className={`inline-flex min-h-11 items-center rounded px-3 underline-offset-4 ${l === locale ? 'font-bold underline' : 'hover:underline'}`}
            >
              {LANGUAGE_NAMES[l]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Garde cote client : redirige les visiteurs non connectes et filtre par role. */
export function RequireAuth({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { status, user } = useAuth();
  const router = useRouter();
  const t = useTranslations('common');

  useEffect(() => {
    if (status === 'anonymous') router.replace('/login');
    if (status === 'totp-setup') router.replace('/2fa');
  }, [status, router]);

  if (status !== 'authenticated' || !user) {
    return (
      <main id="main-content" className="p-6">
        <p role="status">{t('loading')}</p>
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

export function AppShell({ children, nav }: { children: ReactNode; nav?: ReactNode }) {
  const t = useTranslations('common');
  const roles = useTranslations('roles');
  const { user, logout } = useAuth();
  const router = useRouter();

  return (
    <div className="min-h-screen">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href="/dashboard" className="text-lg font-bold">
            {t('appName')}
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <LanguageSwitcher />
            {user && (
              <>
                <span className="text-sm text-muted">
                  {user.prenom} {user.nom} · {roles(user.role)}
                </span>
                <Button
                  variant="secondary"
                  onClick={async () => {
                    await logout();
                    router.replace('/login');
                  }}
                >
                  {t('logout')}
                </Button>
              </>
            )}
          </div>
        </div>
        {nav}
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-6">
        {children}
      </main>
    </div>
  );
}

export function PublicShell({ title, children }: { title: string; children: ReactNode }) {
  const t = useTranslations('common');
  return (
    <div className="min-h-screen">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <span className="text-lg font-bold">{t('appName')}</span>
          <LanguageSwitcher />
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-md px-4 py-10">
        <div className="rounded border border-border bg-surface p-6">
          <h1 className="mb-4 text-2xl font-bold">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  );
}
