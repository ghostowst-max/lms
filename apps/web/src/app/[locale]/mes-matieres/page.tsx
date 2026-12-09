'use client';

import { RequireAuth } from '@/components/app-shell';
import { CoursParMatiere } from '@/components/cours-par-matiere';

export default function MesMatieresPage() {
  return (
    <RequireAuth roles={['ELEVE']}>
      <CoursParMatiere catalogue />
    </RequireAuth>
  );
}
