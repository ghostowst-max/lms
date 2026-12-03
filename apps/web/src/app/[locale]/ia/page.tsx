'use client';

import { AppShell, RequireAuth } from '@/components/app-shell';
import { ConsoIa } from '@/components/conso-ia';

/** « Ma consommation IA » : appels de l'utilisateur connecté seulement (personnel). */
export default function MaConsommationIaPage() {
  return (
    <RequireAuth roles={['ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <AppShell>
        <ConsoIa portee="moi" />
      </AppShell>
    </RequireAuth>
  );
}
