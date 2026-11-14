'use client';

import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { Table } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth-context';
import { useLoad } from '@/lib/use-load';

interface CoursRow {
  id: string;
  titre: string;
  statut?: string;
  droit?: string;
  nbLecons: number;
  nbLeconsTerminees?: number;
  matiere?: string;
}

function Content() {
  const t = useTranslations('cours');
  const { user } = useAuth();
  const { data } = useLoad<CoursRow[]>('/cours');
  const eleve = user?.role === 'ELEVE';
  const peutCreer = user?.role === 'ENSEIGNANT' || user?.role === 'ADMINISTRATEUR';

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{eleve ? t('myTitle') : t('title')}</h1>
        {peutCreer && (
          <Link
            href="/cours/nouveau"
            className="inline-flex min-h-11 items-center rounded bg-primary px-4 font-medium text-primary-fg"
          >
            {t('new')}
          </Link>
        )}
      </div>
      <div className="mt-6">
        <Table
          caption={t('tableCaption')}
          empty={t('empty')}
          rows={data ?? []}
          rowKey={(r) => r.id}
          columns={[
            {
              header: t('fields.title'),
              cell: (r) => (
                <Link href={`/cours/${r.id}`} className="font-medium text-primary underline">
                  {r.titre}
                </Link>
              ),
            },
            ...(eleve
              ? [
                  { header: t('fields.subject'), cell: (r: CoursRow) => r.matiere },
                  {
                    header: t('fields.progress'),
                    cell: (r: CoursRow) =>
                      t('progressShort', { done: r.nbLeconsTerminees ?? 0, total: r.nbLecons }),
                  },
                ]
              : [
                  { header: t('fields.status'), cell: (r: CoursRow) => t(`statuses.${r.statut}`) },
                  { header: t('fields.lessons'), cell: (r: CoursRow) => r.nbLecons },
                  { header: t('fields.access'), cell: (r: CoursRow) => t(`rights.${r.droit}`) },
                ]),
          ]}
        />
      </div>
    </AppShell>
  );
}

export default function CoursPage() {
  return (
    <RequireAuth roles={['ELEVE', 'ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <Content />
    </RequireAuth>
  );
}
