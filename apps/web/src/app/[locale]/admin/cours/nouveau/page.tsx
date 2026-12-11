'use client';

import { useTranslations } from 'next-intl';
import { RequireAuth } from '@/components/app-shell';
import { BackLink } from '@/components/back-link';
import { FormulaireNouveauCours } from '@/components/formulaire-nouveau-cours';
import { Card } from '@/components/ui';
import { useRouter } from '@/i18n/navigation';

export default function AdminNouveauCoursPage() {
  const t = useTranslations('cours');
  const router = useRouter();

  return (
    <RequireAuth roles={['ADMINISTRATEUR']}>
      <BackLink href="/admin/cours">{t('backToList')}</BackLink>
      <h1 className="mb-6 text-3xl">{t('newTitle')}</h1>
      <Card className="max-w-2xl">
        <FormulaireNouveauCours onCreated={(id) => router.push(`/admin/cours/${id}`)} />
      </Card>
    </RequireAuth>
  );
}
