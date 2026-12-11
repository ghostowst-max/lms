'use client';

import { use } from 'react';
import { useTranslations } from 'next-intl';
import { RequireAuth } from '@/components/app-shell';
import { BackLink } from '@/components/back-link';
import { CoursEleve } from '@/components/cours-eleve';
import { Icon, ICON_PATHS, buttonClass } from '@/components/ui';
import { Link } from '@/i18n/navigation';

export default function AdminCoursDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const t = useTranslations('cours');
  const studio = useTranslations('cours.studio');

  return (
    <RequireAuth roles={['ADMINISTRATEUR']}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <BackLink href="/admin/cours">{t('backToList')}</BackLink>
        <Link href={`/cours/${id}/edition`} className={buttonClass()}>
          <Icon d={ICON_PATHS.pencil} size={18} /> {studio('open')}
        </Link>
      </div>
      <CoursEleve id={id} studio />
    </RequireAuth>
  );
}
