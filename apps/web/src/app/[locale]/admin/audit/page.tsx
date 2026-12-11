'use client';

import { type FormEvent, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { AdminHeader, AdminLoadState, AdminSectionHeading } from '@/components/admin-management';
import { ICONS } from '@/components/sidebar-shell';
import { Badge, Button, Card, Icon, ICON_PATHS, Input, Table } from '@/components/ui';
import { useLoad } from '@/lib/use-load';

interface Entry {
  id: string;
  action: string;
  cibleType: string | null;
  createdAt: string;
}

function tone(action: string): 'success' | 'danger' | 'warning' | 'accent' {
  if (/FAIL|LOCK|DENIED|ERROR/.test(action)) return 'danger';
  if (/DELETE|ERASE|ANONYM|DEACTIV|REVOKE/.test(action)) return 'warning';
  if (/LOGIN|LOGOUT|REFRESH|TOTP/.test(action)) return 'success';
  return 'accent';
}

const RACCOURCIS = ['LOGIN_SUCCESS', 'LOGIN_FAILURE', 'USER_CREATE', 'RGPD_EXPORT'];

function AuditEntries({
  page,
  action,
  onPage,
}: {
  page: number;
  action: string;
  onPage: (page: number) => void;
}) {
  const t = useTranslations('admin.audit');
  const m = useTranslations('admin.management');
  const c = useTranslations('common');
  const f = useFormatter();
  const params = new URLSearchParams({ page: String(page) });
  if (action) params.set('action', action);
  const { data, error, reload } = useLoad<Entry[]>(`/audit?${params}`);

  return (
    <section aria-labelledby="audit-entries" className="space-y-4">
      <AdminSectionHeading
        id="audit-entries"
        title={t('entries')}
        icon={ICONS.clipboard}
        actions={data && <Badge>{t('entryCount', { count: data.length })}</Badge>}
      />
      {(error || !data) && <AdminLoadState error={error} reload={reload} />}
      {data && (
        <Table
          caption={t('title')}
          empty={action ? m('noResults') : c('empty')}
          rows={data}
          rowKey={(r) => r.id}
          columns={[
            {
              header: t('date'),
              cell: (r) => (
                <time dateTime={r.createdAt} className="whitespace-nowrap text-sm tabular-nums">
                  <span className="font-semibold text-text">
                    {f.dateTime(new Date(r.createdAt), { dateStyle: 'medium' })}
                  </span>{' '}
                  <span className="text-muted">
                    {f.dateTime(new Date(r.createdAt), { timeStyle: 'medium' })}
                  </span>
                </time>
              ),
            },
            {
              header: t('action'),
              cell: (r) => (
                <Badge tone={tone(r.action)}>
                  <code className="break-all">{r.action}</code>
                </Badge>
              ),
            },
            {
              header: t('target'),
              cell: (r) =>
                r.cibleType ? (
                  <span className="text-sm font-medium text-text">{r.cibleType}</span>
                ) : (
                  <span className="text-muted">—</span>
                ),
            },
          ]}
        />
      )}
      <nav
        aria-label={m('pagination')}
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3"
      >
        <span className="text-sm font-medium text-muted">
          {t('page', { page: f.number(page) })}
        </span>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={page === 1}
            onClick={() => onPage(page - 1)}
          >
            <Icon d={ICON_PATHS.back} size={16} className="rtl:rotate-180" /> {t('previous')}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={!data || data.length < 50}
            onClick={() => onPage(page + 1)}
          >
            {t('next')} <Icon d={ICON_PATHS.arrow} size={16} className="rtl:rotate-180" />
          </Button>
        </div>
      </nav>
    </section>
  );
}

export default function AuditPage() {
  const t = useTranslations('admin.audit');
  const m = useTranslations('admin.management');
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [action, setAction] = useState('');

  function filtrer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAction(query.trim().toUpperCase());
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <AdminHeader title={t('title')} description={t('intro')} icon={ICON_PATHS.history} />
      <Card>
        <form
          onSubmit={filtrer}
          className="grid min-w-0 items-start gap-x-4 sm:grid-cols-[minmax(0,1fr)_auto]"
        >
          <Input
            label={t('filterAction')}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            maxLength={80}
            placeholder="USER_CREATE"
          />
          <div className="flex flex-wrap gap-2 sm:mt-6">
            <Button type="submit" variant="secondary">
              <Icon d={ICON_PATHS.search} size={18} /> {t('apply')}
            </Button>
            {(query || action) && (
              <Button
                variant="ghost"
                onClick={() => {
                  setQuery('');
                  setAction('');
                  setPage(1);
                }}
              >
                {m('reset')}
              </Button>
            )}
          </div>
        </form>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={t('filterAction')}>
          {RACCOURCIS.map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={action === code}
              className="tool !min-h-8 !px-3 font-mono text-xs"
              onClick={() => {
                setQuery(code);
                setAction(code);
                setPage(1);
              }}
            >
              {code}
            </button>
          ))}
        </div>
      </Card>
      <AuditEntries
        key={JSON.stringify([page, action])}
        page={page}
        action={action}
        onPage={setPage}
      />
    </div>
  );
}
