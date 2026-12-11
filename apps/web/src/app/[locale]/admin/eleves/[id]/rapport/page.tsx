'use client';

import { Suspense, use } from 'react';
import { useTranslations } from 'next-intl';
import { RequireAuth } from '@/components/app-shell';
import { Rapports } from '@/components/rapports';

export default function AdminRapportElevePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const c = useTranslations('common');

  return (
    <RequireAuth roles={['ADMINISTRATEUR']}>
      <Suspense fallback={<p role="status">{c('loading')}</p>}>
        <Rapports key={id} eleveFixe={id} />
      </Suspense>
    </RequireAuth>
  );
}
