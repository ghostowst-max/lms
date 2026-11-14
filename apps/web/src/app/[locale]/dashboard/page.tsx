'use client';

import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { Button, Table, useToast } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useLoad } from '@/lib/use-load';

interface ClasseRow {
  id: string;
  nom: string;
  anneeScolaire: string;
  niveau: { nom: string };
}

function TeacherClasses() {
  const t = useTranslations('dashboard');
  const c = useTranslations('common');
  const { data } = useLoad<ClasseRow[]>('/classes');
  return (
    <section aria-labelledby="my-classes" className="mt-6">
      <h2 id="my-classes" className="sr-only">
        {t('myClasses')}
      </h2>
      <Table
        caption={t('myClasses')}
        empty={t('noClasses')}
        rows={data ?? []}
        rowKey={(r) => r.id}
        columns={[
          { header: c('class'), cell: (r) => r.nom },
          { header: c('level'), cell: (r) => r.niveau.nom },
          { header: c('year'), cell: (r) => r.anneeScolaire },
        ]}
      />
    </section>
  );
}

function MyData() {
  const t = useTranslations('dashboard');
  const toast = useToast();
  const { user } = useAuth();
  if (!user) return null;

  async function exportData() {
    const data = await api<unknown>(`/rgpd/utilisateurs/${user?.id}/export`);
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mes-donnees.json';
    a.click();
    URL.revokeObjectURL(url);
    toast('success', t('exported'));
  }

  return (
    <section aria-labelledby="my-data" className="mt-8">
      <h2 id="my-data" className="mb-2 text-lg font-semibold">
        {t('myData')}
      </h2>
      <Button variant="secondary" onClick={exportData}>
        {t('exportData')}
      </Button>
    </section>
  );
}

function DashboardContent() {
  const t = useTranslations('dashboard');
  const { user } = useAuth();
  if (!user) return null;
  const isAdmin = user.role === 'ADMINISTRATEUR' || user.role === 'RESPONSABLE_PEDAGOGIQUE';

  return (
    <AppShell>
      <h1 className="text-2xl font-bold">{t('title')}</h1>
      <p className="mt-1 text-lg">{t('welcome', { name: user.prenom })}</p>
      <p
        className="mt-4 rounded border border-border bg-surface p-6 text-muted"
        data-testid="dashboard-empty"
      >
        {t(`empty${user.role}`)}
      </p>
      <nav aria-label={t('quickLinks')} className="mt-4">
        <ul className="flex flex-wrap gap-4">
          {user.role === 'ELEVE' ? (
            <>
              <li>
                <Link href="/cours" className="font-medium text-primary underline">
                  {t('linkCourses')}
                </Link>
              </li>
              <li>
                <Link href="/devoirs" className="font-medium text-primary underline">
                  {t('linkMyHomework')}
                </Link>
              </li>
            </>
          ) : user.role !== 'PARENT' ? (
            <>
              <li>
                <Link href="/cours" className="font-medium text-primary underline">
                  {t('linkCourses')}
                </Link>
              </li>
              <li>
                <Link href="/exercices" className="font-medium text-primary underline">
                  {t('linkExercises')}
                </Link>
              </li>
              <li>
                <Link href="/devoirs" className="font-medium text-primary underline">
                  {t('linkHomework')}
                </Link>
              </li>
            </>
          ) : null}
        </ul>
      </nav>
      {isAdmin && (
        <p className="mt-4">
          <Link href="/admin" className="font-medium text-primary underline">
            {t('openAdmin')}
          </Link>
        </p>
      )}
      {user.role === 'ENSEIGNANT' && <TeacherClasses />}
      <MyData />
    </AppShell>
  );
}

export default function DashboardPage() {
  return (
    <RequireAuth>
      <DashboardContent />
    </RequireAuth>
  );
}
