'use client';

import { Suspense, use } from 'react';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { SuiviEleve } from '@/components/suivi-eleve';

export default function FicheElevePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <RequireAuth>
      <AppShell>
        <Suspense>
          <SuiviEleve eleveId={id} />
        </Suspense>
      </AppShell>
    </RequireAuth>
  );
}
