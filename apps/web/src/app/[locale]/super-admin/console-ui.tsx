'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';
import { Alert, Button, Icon, ICON_PATHS } from '@/components/ui';

export function ConsoleSearch({
  label,
  value,
  onChange,
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
}) {
  const id = useId();
  return (
    <div className="relative min-w-0">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Icon
        d={ICON_PATHS.search}
        className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-muted"
      />
      <input
        id={id}
        type="search"
        className="field !ps-11"
        placeholder={label}
        value={value}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function ConsoleLoadState({
  loading,
  error,
  reload,
}: {
  loading: boolean;
  error?: boolean;
  reload?: () => void;
}) {
  const c = useTranslations('common');
  const t = useTranslations('superAdmin');
  if (loading) {
    return (
      <p role="status" className="px-5 py-8 text-center text-sm text-muted">
        {c('loading')}
      </p>
    );
  }
  if (!error) return null;
  return (
    <div className="px-5 py-4">
      <Alert kind="error">{c('genericError')}</Alert>
      <Button variant="secondary" onClick={reload}>
        {t('retry')}
      </Button>
    </div>
  );
}
