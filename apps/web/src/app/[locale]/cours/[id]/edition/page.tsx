'use client';

import { Suspense } from 'react';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { BackLink } from '@/components/back-link';
import { CoursManager } from '@/components/cours-manager';

function Content() {
  const t = useTranslations('cours.studio');
  const { id } = useParams<{ id: string }>();
  return (
    <AppShell>
      <BackLink href={`/cours/${id}`}>{t('backToPreview')}</BackLink>
      <CoursManager id={id} />
    </AppShell>
  );
}

/** Console d'édition d'un cours (Studio) : structure, partage, publication. */
export default function CoursEditionPage() {
  const c = useTranslations('common');
  return (
    <RequireAuth roles={['ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <Suspense fallback={<p role="status">{c('loading')}</p>}>
        <Content />
      </Suspense>
    </RequireAuth>
  );
}
