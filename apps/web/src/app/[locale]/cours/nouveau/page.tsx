'use client';

import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { BackLink } from '@/components/back-link';
import { FormulaireNouveauCours } from '@/components/formulaire-nouveau-cours';
import { useRouter } from '@/i18n/navigation';

function Content() {
  const t = useTranslations('cours');
  const router = useRouter();
  return (
    <AppShell>
      <BackLink href="/cours">{t('backToList')}</BackLink>
      <h1 className="mb-6 text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight">{t('newTitle')}</h1>
      <div className="card max-w-2xl p-6 sm:p-8">
        <FormulaireNouveauCours onCreated={(id) => router.push(`/cours/${id}/edition`)} />
      </div>
    </AppShell>
  );
}

export default function NouveauCoursPage() {
  return (
    <RequireAuth roles={['ENSEIGNANT', 'ADMINISTRATEUR']}>
      <Content />
    </RequireAuth>
  );
}
