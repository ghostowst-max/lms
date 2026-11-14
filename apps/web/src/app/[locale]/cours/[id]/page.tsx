'use client';

import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { CoursEleve } from '@/components/cours-eleve';
import { CoursManager } from '@/components/cours-manager';
import { Link } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth-context';

function Content() {
  const t = useTranslations('cours');
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  return (
    <AppShell>
      <p className="mb-4">
        <Link href="/cours" className="underline">
          {t('backToList')}
        </Link>
      </p>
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
