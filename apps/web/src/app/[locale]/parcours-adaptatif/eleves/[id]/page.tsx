'use client';

import { Suspense, use } from 'react';
import { useSearchParams } from 'next/navigation';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { FicheParcours } from '@/components/parcours-staff';

function Fiche({ id }: { id: string }) {
  const classe = useSearchParams().get('classe') ?? '';
  return <FicheParcours eleveId={id} classeId={classe} />;
}

export default function FicheParcoursPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <RequireAuth roles={['ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <AppShell>
        <Suspense>
          <Fiche id={id} />
        </Suspense>
      </AppShell>
    </RequireAuth>
  );
}
