'use client';

import { AppShell, RequireAuth } from '@/components/app-shell';
import { MonParcoursIntelligent } from '@/components/parcours';

export default function ParcoursIntelligentPage() {
  return (
    <RequireAuth roles={['ELEVE']}>
      <AppShell>
        <MonParcoursIntelligent />
      </AppShell>
    </RequireAuth>
  );
}
