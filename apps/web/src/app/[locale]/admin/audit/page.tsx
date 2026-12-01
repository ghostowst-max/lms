'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button, Table } from '@/components/ui';
import { useLoad } from '@/lib/use-load';

interface Entry {
  id: string;
  action: string;
  cibleType: string | null;
  createdAt: string;
}

export default function AuditPage() {
  const t = useTranslations('admin.audit');
  const c = useTranslations('common');
  const locale = useLocale();
  const [page, setPage] = useState(1);
  const { data } = useLoad<Entry[]>(`/audit?page=${page}`);

  return (
    <section aria-labelledby="audit-title">
      <h1 id="audit-title" className="mb-4 text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight">
        {t('title')}
      </h1>
      <Table
        caption={t('title')}
        empty={c('empty')}
        rows={data ?? []}
        rowKey={(r) => r.id}
        columns={[
          { header: t('date'), cell: (r) => new Date(r.createdAt).toLocaleString(locale) },
          { header: t('action'), cell: (r) => r.action },
          { header: t('target'), cell: (r) => r.cibleType ?? '' },
        ]}
      />
      <div className="mt-4 flex gap-2">
        <Button variant="secondary" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
          {t('previous')}
        </Button>
        <Button
          variant="secondary"
          disabled={(data?.length ?? 0) < 50}
          onClick={() => setPage((p) => p + 1)}
        >
          {t('next')}
        </Button>
      </div>
    </section>
  );
}
