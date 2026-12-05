'use client';

import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { CarteCours } from '@/components/enfant';
import { Badge, buttonClass, Icon, ICON_PATHS, PageHeader, Table } from '@/components/ui';
import { TON_STATUT_COURS } from '@/lib/cours';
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
  matiereCode?: string;
  niveau?: string;
}

/** Élève : ses cours en cartes illustrées, comme sur l'accueil. */
function CoursEleves({ data }: { data: CoursRow[] | null }) {
  const t = useTranslations('cours');
  const e = useTranslations('enfant');
  return (
    <AppShell>
      <header className="mb-6">
        <h1 className="text-[clamp(1.9rem,4vw,2.6rem)]">
          <span className="surligne">{t('myTitle')}</span>
        </h1>
        <p className="mt-2 text-lg text-muted">{e('mySubjectsHint')}</p>
      </header>
      {data && data.length === 0 && (
        <p className="card p-6 text-lg font-semibold">{e('noCourse')}</p>
      )}
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {(data ?? []).map((c) => (
          <li key={c.id}>
            <CarteCours c={c} />
          </li>
        ))}
      </ul>
    </AppShell>
  );
}

function Content() {
  const t = useTranslations('cours');
  const { user } = useAuth();
  const { data } = useLoad<CoursRow[]>('/cours');
  const eleve = user?.role === 'ELEVE';
  if (eleve) return <CoursEleves data={data} />;
  const peutCreer = user?.role === 'ENSEIGNANT' || user?.role === 'ADMINISTRATEUR';

  return (
    <AppShell>
      <PageHeader
        title={eleve ? t('myTitle') : t('title')}
        actions={
          peutCreer && (
            <span className="flex flex-wrap gap-3">
              <Link href="/cours/nouveau-ia" className={buttonClass('secondary')}>
                {t('newAi')}
              </Link>
              <Link href="/cours/nouveau" className={buttonClass()}>
                <Icon d={ICON_PATHS.plus} size={18} />
                {t('new')}
              </Link>
            </span>
          )
        }
      />
      <div>
        <Table
          caption={t('tableCaption')}
          empty={t('empty')}
          rows={data ?? []}
          rowKey={(r) => r.id}
          columns={[
            {
              header: t('fields.title'),
              cell: (r) => (
                <Link
                  href={`/cours/${r.id}`}
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                >
                  {r.titre}
                </Link>
              ),
            },
            ...(eleve
              ? [
                  { header: t('fields.subject'), cell: (r: CoursRow) => r.matiere },
                  {
                    header: t('fields.progress'),
                    cell: (r: CoursRow) => {
                      const faites = r.nbLeconsTerminees ?? 0;
                      const pct = r.nbLecons === 0 ? 0 : Math.round((faites / r.nbLecons) * 100);
                      return (
                        <span className="flex items-center gap-3">
                          {/* Barre decorative : la progression est ecrite juste a cote. */}
                          <span
                            aria-hidden="true"
                            className="block h-2 w-24 overflow-hidden rounded-full bg-surface-2 ring-1 ring-inset ring-border"
                          >
                            <span
                              className="block h-full rounded-full"
                              style={{ width: `${pct}%`, background: 'var(--gradient-primary)' }}
                            />
                          </span>
                          {t('progressShort', { done: faites, total: r.nbLecons })}
                        </span>
                      );
                    },
                  },
                ]
              : [
                  {
                    header: t('fields.status'),
                    cell: (r: CoursRow) => {
                      const s = (r.statut ?? 'BROUILLON') as keyof typeof TON_STATUT_COURS;
                      return (
                        <Badge tone={TON_STATUT_COURS[s] ?? 'neutral'}>{t(`statuses.${s}`)}</Badge>
                      );
                    },
                  },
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
