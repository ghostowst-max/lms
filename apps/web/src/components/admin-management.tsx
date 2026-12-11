'use client';

import { type ReactNode, useId, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Alert, Button, Icon, ICON_PATHS } from '@/components/ui';

export function matchesSearch(query: string, ...fields: string[]) {
  const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const searchable = normalize(fields.join(' '));
  return normalize(query)
    .trim()
    .split(/\s+/)
    .every((term) => searchable.includes(term));
}

export function filterOptions(values: string[], compare: (a: string, b: string) => number) {
  return Array.from(new Set(values)).sort(compare);
}

export function AdminHeader({
  title,
  description,
  icon,
  actions,
}: {
  title: string;
  description: string;
  icon: string;
  actions?: ReactNode;
}) {
  return (
    <header className="hero relative flex flex-wrap items-center justify-between gap-x-6 gap-y-4 px-5 py-6 sm:px-8 sm:py-8">
      <div className="flex min-w-[16rem] flex-1 items-center gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary text-white shadow-md sm:size-14">
          <Icon d={icon} size={25} />
        </span>
        <div className="min-w-0">
          <h1 className="break-words text-2xl leading-tight sm:text-3xl">{title}</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted sm:text-base">{description}</p>
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function AdminStats({
  items,
}: {
  items: {
    label: string;
    value: ReactNode;
    icon: string;
    tone?: 'primary' | 'success' | 'warning' | 'muted';
  }[];
}) {
  const TONES = {
    primary: 'bg-primary-soft text-primary-soft-fg',
    success: 'bg-success-bg text-success',
    warning: 'bg-warning-bg text-warning',
    muted: 'bg-surface-2 text-muted',
  };
  return (
    <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map(({ label, value, icon, tone = 'primary' }) => (
        <div key={label} className="card flex min-w-0 items-center gap-3 p-4">
          <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${TONES[tone]}`}>
            <Icon d={icon} size={20} />
          </span>
          <div className="flex min-w-0 flex-col-reverse">
            <dt className="mt-1 break-words text-sm text-muted">{label}</dt>
            <dd className="text-2xl font-bold leading-none tabular-nums text-text">{value}</dd>
          </div>
        </div>
      ))}
    </dl>
  );
}

export function AdminSectionHeading({
  id,
  title,
  icon,
  actions,
}: {
  id: string;
  title: string;
  icon: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-4 flex min-w-0 flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-soft-fg">
          <Icon d={icon} size={18} />
        </span>
        <h2 id={id} className="scroll-mt-24 break-words text-lg sm:text-xl">
          {title}
        </h2>
      </div>
      {actions}
    </div>
  );
}

export function AdminFilters({ children, onReset }: { children: ReactNode; onReset?: () => void }) {
  const t = useTranslations('admin.management');
  return (
    <div role="group" aria-label={t('filters')} className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-end gap-3">
        {children}
        {onReset && (
          <Button variant="ghost" onClick={onReset}>
            {t('reset')}
          </Button>
        )}
      </div>
    </div>
  );
}

export function AdminSearch({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  const t = useTranslations('admin.management');
  const id = useId();
  return (
    <div className="w-full min-w-0 sm:w-auto sm:min-w-56 sm:flex-[2]">
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-text">
        {t('search')}
      </label>
      <div className="relative">
        <Icon
          d={ICON_PATHS.search}
          className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted"
        />
        <input
          id={id}
          type="search"
          className="field ps-10"
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    </div>
  );
}

export function AdminSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="min-w-36 flex-1">
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-text">
        {label}
      </label>
      <select
        id={id}
        className="field"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {children}
      </select>
    </div>
  );
}

export function AdminLoadState({ error, reload }: { error: boolean; reload: () => void }) {
  const t = useTranslations('admin.management');
  const c = useTranslations('common');
  return error ? (
    <Alert kind="error">
      <p>{c('genericError')}</p>
      <Button className="mt-2" size="sm" variant="secondary" onClick={reload}>
        {t('retry')}
      </Button>
    </Alert>
  ) : (
    <p role="status" className="card p-5 text-muted">
      {c('loading')}
    </p>
  );
}

const PAGE_SIZE = 12;

export function AdminResults<T>({
  rows,
  total,
  children,
}: {
  rows: T[];
  total: number;
  children: (rows: T[]) => ReactNode;
}) {
  const t = useTranslations('admin.management');
  const f = useFormatter();
  const [requestedPage, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(requestedPage, pages);
  const start = (page - 1) * PAGE_SIZE;
  return (
    <div className="space-y-3">
      <p className="px-1 text-sm font-medium text-muted" role="status">
        {t('results', { count: rows.length, total })}
      </p>
      {children(rows.slice(start, start + PAGE_SIZE))}
      {pages > 1 && (
        <nav
          aria-label={t('pagination')}
          className="flex flex-wrap items-center justify-between gap-3 px-1"
        >
          <p className="text-sm text-muted">
            {t('page', { page: f.number(page), pages: f.number(pages) })}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              {t('previous')}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page === pages}
              onClick={() => setPage(page + 1)}
            >
              {t('next')}
            </Button>
          </div>
        </nav>
      )}
    </div>
  );
}
