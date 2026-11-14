'use client';

import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { Table } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth-context';
import { useLoad } from '@/lib/use-load';

interface DevoirRow {
  id: string;
  titre: string;
  ouvreLe: string;
  fermeLe: string;
  nbExercices: number;
  totalPoints: number;
}

const fmt = (iso: string, locale: string) =>
  new Date(iso).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' });

function Content() {
  const t = useTranslations('devoirs');
  const { user } = useAuth();
  const { data } = useLoad<DevoirRow[]>('/devoirs');
  const peutCreer = user?.role === 'ENSEIGNANT' || user?.role === 'ADMINISTRATEUR';
  const locale = typeof document !== 'undefined' ? document.documentElement.lang || 'fr' : 'fr';

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{user?.role === 'ELEVE' ? t('myTitle') : t('title')}</h1>
        {peutCreer && (
          <Link
            href="/devoirs/nouveau"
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
                <Link href={`/devoirs/${r.id}`} className="font-medium text-primary underline">
                  {r.titre}
                </Link>
              ),
            },
            { header: t('fields.opens'), cell: (r) => fmt(r.ouvreLe, locale) },
            { header: t('fields.closes'), cell: (r) => fmt(r.fermeLe, locale) },
            { header: t('fields.exercises'), cell: (r) => r.nbExercices },
            { header: t('fields.points'), cell: (r) => r.totalPoints },
          ]}
        />
      </div>
    </AppShell>
  );
}

export default function DevoirsPage() {
  return (
    <RequireAuth roles={['ELEVE', 'ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <Content />
    </RequireAuth>
  );
}
