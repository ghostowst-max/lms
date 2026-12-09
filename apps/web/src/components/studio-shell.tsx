'use client';

import { type ReactNode, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { RequireAuth } from './app-shell';
import { Icon, ICON_PATHS } from './ui';
import { Link } from '@/i18n/navigation';

type Props = {
  retour: string;
  type?: 'cours' | 'exercice' | 'devoir';
  children: ReactNode;
};

export function StudioShell(props: Props) {
  return (
    <RequireAuth roles={['ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <ContenuStudio {...props} />
    </RequireAuth>
  );
}

function ContenuStudio({ retour, type = 'cours', children }: Props) {
  const t = useTranslations('cours.studio');
  useEffect(() => {
    const html = document.documentElement;
    html.dataset['espace'] = 'enfant';
    return () => {
      delete html.dataset['espace'];
    };
  }, []);

  return (
    <>
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span aria-hidden="true" className="rounded-xl bg-primary-soft p-2.5 text-primary">
              <Icon d={ICON_PATHS.play} size={20} />
            </span>
            <div>
              <p className="font-display text-xl font-semibold text-text">{t('title')}</p>
              <p className="text-sm text-muted">
                {t(type === 'cours' ? 'description' : `preview.${type}`)}
              </p>
            </div>
          </div>
          <Link href={retour} className="btn btn-secondary">
            <Icon d={ICON_PATHS.back} size={18} className="rtl:-scale-x-100" />
            {t(type === 'cours' ? 'backToEditor' : 'backToDetail')}
          </Link>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
        {children}
      </main>
    </>
  );
}

export function BoutonStudio({
  href,
  titre,
  compact = false,
}: {
  href: string;
  titre: string;
  compact?: boolean;
}) {
  const t = useTranslations('cours');
  return (
    <Link
      href={href}
      className={`btn btn-secondary${compact ? ' btn-sm relative z-10' : ''}`}
      aria-label={t('library.openStudio', { title: titre })}
    >
      <Icon d={ICON_PATHS.play} size={compact ? 15 : 18} />
      {t('studio.open')}
    </Link>
  );
}
