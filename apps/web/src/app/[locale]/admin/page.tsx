'use client';

import { useEffect } from 'react';
import { useRouter } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth-context';

export default function AdminIndex() {
  const router = useRouter();
  const { user } = useAuth();
  useEffect(() => {
    if (user)
      router.replace(user.role === 'ADMINISTRATEUR' ? '/admin/structure' : '/admin/competences');
  }, [user, router]);
  return null;
}
