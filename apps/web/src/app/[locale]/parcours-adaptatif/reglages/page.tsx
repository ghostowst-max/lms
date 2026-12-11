'use client';

import { AppShell, RequireAuth } from '@/components/app-shell';
import { ReglagesParcours } from '@/components/parcours-staff';

export default function ReglagesParcoursPage() {
  return (
    <RequireAuth roles={['ENSEIGNANT', 'ADMINISTRATEUR']}>
      <AppShell>
        <ReglagesParcours />
      </AppShell>
    </RequireAuth>
  );
}
