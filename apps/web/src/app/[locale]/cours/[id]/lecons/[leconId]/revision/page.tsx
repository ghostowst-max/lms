'use client';

import { useParams } from 'next/navigation';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { UniteARevoir } from '@/components/unite-a-revoir';

function Content() {
  const { id, leconId } = useParams<{ id: string; leconId: string }>();
  return (
    <AppShell>
      <UniteARevoir coursId={id} leconId={leconId} />
    </AppShell>
  );
}

export default function RevisionPage() {
  return (
    <RequireAuth roles={['ELEVE']}>
      <Content />
    </RequireAuth>
  );
}
