'use client';

import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { BackLink } from '@/components/back-link';
import { CoursEleve } from '@/components/cours-eleve';
import { CoursManager } from '@/components/cours-manager';
import { useAuth } from '@/lib/auth-context';

function Content() {
  const t = useTranslations('cours');
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  return (
    <AppShell>
      <BackLink href="/cours">{t('backToList')}</BackLink>
      {user?.role === 'ELEVE' ? <CoursEleve id={id} /> : <CoursManager id={id} />}
    </AppShell>
  );
}

export default function CoursDetailPage() {
  return (
    <RequireAuth roles={['ELEVE', 'ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <Content />
    </RequireAuth>
  );
}
