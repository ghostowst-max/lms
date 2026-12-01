'use client';

import { useLocale, useTranslations } from 'next-intl';
import { LOCALES } from '@lms/shared';
import { Link, usePathname } from '@/i18n/navigation';

const LANGUAGE_LABELS: Record<string, string> = { fr: 'FR', en: 'EN', ar: 'عربية' };

/** Sélecteur de langue en pastilles (design de connexion). */
export function LanguagePills({ compact = false }: { compact?: boolean }) {
  const t = useTranslations('common');
  const locale = useLocale();
  const pathname = usePathname();
  return (
    <nav
      aria-label={t('language')}
      className={`flex w-fit items-center rounded-full border border-border bg-surface-2 ${compact ? 'gap-0.5 p-0.5' : 'gap-1 p-1'}`}
    >
      {LOCALES.map((l) => (
        <Link
          key={l}
          href={pathname}
          locale={l}
          lang={l}
          hrefLang={l}
          aria-current={l === locale ? 'true' : undefined}
          className={`inline-flex items-center justify-center rounded-full font-semibold transition-colors ${compact ? 'h-8 min-w-9 px-2 text-xs' : 'h-9 min-w-11 px-3 text-sm'} ${
            l === locale
              ? 'bg-surface text-text shadow-[0_1px_3px_rgba(23,32,51,.18)]'
              : 'text-muted hover:text-text'
          }`}
        >
          {LANGUAGE_LABELS[l]}
        </Link>
      ))}
    </nav>
  );
}
