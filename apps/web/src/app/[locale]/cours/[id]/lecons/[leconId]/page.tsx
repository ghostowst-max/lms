'use client';

import { useParams } from 'next/navigation';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { LeconReader } from '@/components/lecon-reader';
import { LeconStaff } from '@/components/lecon-staff';
import { useAuth } from '@/lib/auth-context';

function Content() {
  const { id, leconId } = useParams<{ id: string; leconId: string }>();
  const { user } = useAuth();
  return (
    <AppShell>
      <div className="max-w-4xl">
        {user?.role === 'ELEVE' ? (
          <LeconReader key={leconId} coursId={id} leconId={leconId} />
        ) : (
          <LeconStaff key={leconId} coursId={id} leconId={leconId} />
        )}
      </div>
    </AppShell>
  );
}

export default function LeconPage() {
  return (
    <RequireAuth roles={['ELEVE', 'ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <Content />
    </RequireAuth>
  );
}
