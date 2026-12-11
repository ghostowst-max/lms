'use client';

import { AppShell, RequireAuth } from '@/components/app-shell';
import { TableauAdaptatif } from '@/components/parcours-staff';

export default function ParcoursAdaptatifPage() {
  return (
    <RequireAuth roles={['ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <AppShell>
        <TableauAdaptatif />
      </AppShell>
    </RequireAuth>
  );
}
