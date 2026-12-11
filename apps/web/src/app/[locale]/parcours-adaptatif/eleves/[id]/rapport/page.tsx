'use client';

import { Suspense, use } from 'react';
import { useSearchParams } from 'next/navigation';
import { RequireAuth } from '@/components/app-shell';
import { RapportParcours } from '@/components/parcours-staff';

function Rapport({ id }: { id: string }) {
  const classe = useSearchParams().get('classe') ?? '';
  return <RapportParcours eleveId={id} classeId={classe} />;
}

export default function RapportParcoursPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <RequireAuth roles={['ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <main id="main-content">
        <Suspense>
          <Rapport id={id} />
        </Suspense>
      </main>
    </RequireAuth>
  );
}
