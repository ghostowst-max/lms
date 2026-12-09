'use client';

import { useParams } from 'next/navigation';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { JeuLecture } from '@/components/jeu-lecture';

function Content() {
  const { id, jeuId } = useParams<{ id: string; jeuId: string }>();
  return (
    <AppShell>
      <JeuLecture key={jeuId} coursId={id} jeuId={jeuId} />
    </AppShell>
  );
}

export default function JeuPage() {
  return (
    <RequireAuth roles={['ELEVE', 'ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <Content />
    </RequireAuth>
  );
}
