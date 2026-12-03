'use client';

import { useEffect } from 'react';
import { ConsoIa } from '@/components/conso-ia';
import { useRouter } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth-context';

/** Consommation IA de l'établissement (administrateur seulement). */
export default function ConsommationIaPage() {
  const { user } = useAuth();
  const router = useRouter();
  const isAdmin = user?.role === 'ADMINISTRATEUR';
  useEffect(() => {
    if (user && !isAdmin) router.replace('/admin/competences');
  }, [user, isAdmin, router]);
  if (!isAdmin) return null;
  return <ConsoIa portee="etablissement" />;
}
