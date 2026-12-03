'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useLoad } from '@/lib/use-load';

export interface ConsommationIA {
  moisMicroUsd: number;
  appels: number;
  moiMicroUsd: number;
  mesAppels: number;
  budgetMicroUsd: number;
  reinitialisation: string;
}

const JOUR_MS = 86_400_000;

/** Une barre « limite d'utilisation » : libellé + précision à gauche, barre et pourcentage. */
function Barre({
  titre,
  detail,
  part,
  pied,
}: {
  titre: string;
  detail: string;
  part: number;
  pied: string;
}) {
  const t = useTranslations('ia.limits');
  const locale = useLocale();
  const p = Math.max(0, part);
  const etat = p >= 1 ? 'plein' : p >= 0.8 ? 'haut' : 'normal';
  const couleur =
    etat === 'plein'
      ? 'var(--color-danger)'
      : etat === 'haut'
        ? 'var(--color-warning)'
        : 'var(--serie-lecture)';
  const pct = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(
    Math.min(p, 9.99),
  );
  return (
    <div className="grid gap-x-8 gap-y-2 py-4 md:grid-cols-[minmax(0,18rem)_1fr] md:items-center">
      <div className="min-w-0">
        <p className="font-semibold text-text">{titre}</p>
        <p className="text-sm text-muted">{detail}</p>
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex items-center gap-4">
          <div
            role="progressbar"
            aria-label={titre}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.min(100, Math.round(p * 100))}
            aria-valuetext={t('usedAria', { p: pct })}
            className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2 ring-1 ring-inset ring-border"
          >
            <div
              className="h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none"
              style={{ width: `${Math.min(100, p * 100)}%`, background: couleur }}
            />
          </div>
          <span className="w-28 shrink-0 text-end text-sm tabular-nums text-body">
            {t('used', { p: pct })}
          </span>
        </div>
        <p
          className={`text-xs ${etat === 'plein' ? 'font-semibold text-danger' : etat === 'haut' ? 'font-semibold text-warning' : 'text-muted'}`}
        >
          {etat === 'plein' ? t('reached') : etat === 'haut' ? t('almost') : pied}
        </p>
      </div>
    </div>
  );
}

/**
 * Carte « Limites d'utilisation » pour le tableau de bord du personnel : affichée seulement quand
 * l'IA est opérationnelle (rien n'apparaît tant qu'elle est coupée).
 */
export function CarteLimitesIa() {
  const { data } = useLoad<{ operationnelle: boolean; consommation: ConsommationIA }>('/ia/etat');
  if (!data?.operationnelle) return null;
  return (
    <section className="card p-5 sm:p-6">
      <LimitesIa consommation={data.consommation} />
    </section>
  );
}

/**
 * « Limites d'utilisation » de l'IA, dans le style de Claude : budget mensuel de l'établissement
 * (avec date de remise à zéro) et part de l'utilisateur connecté. Charge `/ia/etat` si la
 * consommation n'est pas fournie.
 */
export function LimitesIa({
  consommation,
  titre = true,
}: {
  consommation?: ConsommationIA;
  titre?: boolean;
}) {
  const t = useTranslations('ia.limits');
  const locale = useLocale();
  const charge = useLoad<{ consommation: ConsommationIA }>(consommation ? null : '/ia/etat');
  const c = consommation ?? charge.data?.consommation;
  if (!c) return null;

  const dollars = (micro: number) =>
    new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'USD',
      currencyDisplay: 'narrowSymbol',
    }).format(micro / 1_000_000);
  const reset = new Date(c.reinitialisation);
  const jours = Math.max(1, Math.ceil((reset.getTime() - Date.now()) / JOUR_MS));
  const dateReset = reset.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
  const budget = Math.max(1, c.budgetMicroUsd);

  return (
    <div>
      {titre && <h3 className="text-base">{t('title')}</h3>}
      <div className="divide-y divide-border">
        <Barre
          titre={t('school')}
          detail={t('resetIn', { n: jours, date: dateReset })}
          part={c.moisMicroUsd / budget}
          pied={t('spent', { s: dollars(c.moisMicroUsd), b: dollars(c.budgetMicroUsd) })}
        />
        <Barre
          titre={t('me')}
          detail={t('myCalls', { n: c.mesAppels })}
          part={c.moiMicroUsd / budget}
          pied={t('mySpent', { s: dollars(c.moiMicroUsd) })}
        />
      </div>
    </div>
  );
}
