'use client';

import { AppShell, RequireAuth } from '@/components/app-shell';
import { RessourcesIaStaff } from '@/components/ressources-ia-staff';

export default function RessourcesIaPage() {
  return (
    <RequireAuth roles={['ENSEIGNANT', 'ADMINISTRATEUR']}>
      <AppShell>
        <RessourcesIaStaff />
      </AppShell>
    </RequireAuth>
  );
}
