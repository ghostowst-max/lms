'use client';

import { useTranslations } from 'next-intl';
import { Table } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { useLoad } from '@/lib/use-load';

interface Classe {
  id: string;
  nom: string;
  anneeScolaire: string;
  niveau: { nom: string };
}

export default function ClassesPage() {
  const t = useTranslations('admin.school');
  const c = useTranslations('common');
  const classes = useLoad<Classe[]>('/classes');

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight">{t('title')}</h1>
        <p className="mt-1.5 text-muted">{t('intro')}</p>
      </header>
      <Table
        caption={t('title')}
        empty={c('empty')}
        rows={classes.data ?? []}
        rowKey={(r) => r.id}
        columns={[
          { header: c('class'), cell: (r) => r.nom },
          { header: t('level'), cell: (r) => r.niveau.nom },
          { header: t('year'), cell: (r) => r.anneeScolaire },
          {
            header: t('actions'),
            cell: (r) => (
              <Link
                href={`/admin/classes/${r.id}`}
                className="font-semibold text-primary underline"
                aria-label={`${t('open')} ${r.nom}`}
              >
                {t('open')}
              </Link>
            ),
          },
        ]}
      />
    </div>
  );
}
