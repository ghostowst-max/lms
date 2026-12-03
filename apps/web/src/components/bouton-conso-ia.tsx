'use client';

import { useLocale, useTranslations } from 'next-intl';
import { ConsommationIA } from '@/components/limites-ia';
import { Link, usePathname } from '@/i18n/navigation';
import { useLoad } from '@/lib/use-load';

/** Étincelle (pictogramme IA). */
const ETINCELLE =
  'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z';

/**
 * Bouton « Consommation IA » mis en avant dans la barre latérale : carte dégradée, pictogramme,
 * et (pour un établissement) mini-barre du budget du mois, comme l'indicateur d'utilisation de Claude.
 */
export function BoutonConsoIa({
  href,
  plateforme = false,
}: {
  href: string;
  plateforme?: boolean;
}) {
  const t = useTranslations('ia.button');
  const locale = useLocale();
  const pathname = usePathname();
  const courant = pathname === href || pathname.startsWith(`${href}/`);
  const { data } = useLoad<{ consommation: ConsommationIA }>(plateforme ? null : '/ia/etat');
  const c = data?.consommation;
  const part = c ? c.moisMicroUsd / Math.max(1, c.budgetMicroUsd) : null;
  const pct =
    part === null
      ? null
      : new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(
          Math.min(part, 9.99),
        );
  const couleur =
    part === null || part < 0.8
      ? 'var(--serie-lecture)'
      : part >= 1
        ? 'var(--color-danger)'
        : 'var(--color-warning)';

  return (
    <Link
      href={href}
      aria-current={courant ? 'page' : undefined}
      className={`group block rounded-2xl border p-3.5 transition ${
        courant ? 'border-primary bg-primary-soft' : 'border-border hover:border-primary'
      }`}
      style={
        courant
          ? undefined
          : {
              backgroundImage:
                'linear-gradient(135deg, var(--color-primary-soft), var(--color-surface) 70%)',
            }
      }
    >
      <span className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-xl text-white shadow-card"
          style={{ background: 'linear-gradient(135deg, #7c3aed, #0ea5a0)' }}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
            <path d={ETINCELLE} />
          </svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-tight text-text">
            {t('label')}
          </span>
          <span className="block truncate text-xs text-muted">
            {plateforme || pct === null ? t('sub') : t('used', { p: pct })}
          </span>
        </span>
        <span
          aria-hidden="true"
          className="text-muted transition group-hover:translate-x-0.5 rtl:rotate-180"
        >
          ›
        </span>
      </span>
      {part !== null && (
        <span
          aria-hidden="true"
          className="mt-3 block h-1.5 overflow-hidden rounded-full bg-surface-2 ring-1 ring-inset ring-border"
        >
          <span
            className="block h-full rounded-full"
            style={{ width: `${Math.min(100, part * 100)}%`, background: couleur }}
          />
        </span>
      )}
    </Link>
  );
}
