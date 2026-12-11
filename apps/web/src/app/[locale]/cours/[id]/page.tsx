'use client';

import { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { BackLink } from '@/components/back-link';
import { CoursEleve } from '@/components/cours-eleve';
import { Icon, ICON_PATHS } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth-context';

function Content() {
  const t = useTranslations('cours');
  const studio = useTranslations('cours.studio');
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const matiere = useSearchParams().get('matiere');
  const retour =
    user?.role === 'ELEVE' && matiere ? `/cours?matiere=${encodeURIComponent(matiere)}` : '/cours';
  return (
    <AppShell>
      <BackLink href={retour}>{t('backToList')}</BackLink>
      {user?.role === 'ELEVE' ? (
        <CoursEleve key={id} id={id} />
      ) : (
        <>
          <div className="mb-4 flex justify-end">
            <Link href={`/cours/${id}/edition`} className="btn btn-primary">
              <Icon d={ICON_PATHS.play} size={18} />
              {studio('open')}
            </Link>
          </div>
          <CoursEleve id={id} studio />
        </>
      )}
    </AppShell>
  );
}

export default function CoursDetailPage() {
  const c = useTranslations('common');
  return (
    <RequireAuth roles={['ELEVE', 'ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <Suspense fallback={<p role="status">{c('loading')}</p>}>
        <Content />
      </Suspense>
    </RequireAuth>
  );
}
