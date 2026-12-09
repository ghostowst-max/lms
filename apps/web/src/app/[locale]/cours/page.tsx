'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { CoursParMatiere } from '@/components/cours-par-matiere';
import { TableauCours } from '@/components/tableau-cours';
import { useAuth } from '@/lib/auth-context';

function Content() {
  const params = useSearchParams();
  const { user } = useAuth();
  if (user?.role === 'ELEVE') return <CoursParMatiere selection={params.get('matiere') ?? ''} />;

  return (
    <AppShell>
      <TableauCours peutCreer={user?.role === 'ENSEIGNANT' || user?.role === 'ADMINISTRATEUR'} />
    </AppShell>
  );
}

export default function CoursPage() {
  const c = useTranslations('common');
  return (
    <RequireAuth roles={['ELEVE', 'ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <Suspense fallback={<p role="status">{c('loading')}</p>}>
        <Content />
      </Suspense>
    </RequireAuth>
  );
}
