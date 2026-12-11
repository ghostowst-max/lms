'use client';

import { Suspense } from 'react';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { Rapports } from '@/components/rapports';

export default function RapportsPage() {
  return (
    <RequireAuth>
      <AppShell>
        <Suspense>
          <Rapports />
        </Suspense>
      </AppShell>
    </RequireAuth>
  );
}
