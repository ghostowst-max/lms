'use client';

import { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { RequireAuth } from '@/components/app-shell';
import { ICONS, SidebarShell } from '@/components/sidebar-shell';

export default function SuperAdminLayout({ children }: { children: ReactNode }) {
  const t = useTranslations('superAdmin');
  const ai = useTranslations('ia.button');
  return (
    <RequireAuth roles={['SUPER_ADMIN']}>
      <SidebarShell
        homeHref="/super-admin"
        ariaLabel={t('title')}
        items={[
          { href: '/super-admin', label: t('nav.dashboard'), icon: ICONS.dashboard, exact: true },
          { href: '/super-admin/ecoles', label: t('nav.schools'), icon: ICONS.school },
          { href: '/super-admin/utilisateurs', label: t('nav.users'), icon: ICONS.users },
          { href: '/super-admin/ia', label: ai('label'), icon: ICONS.sparkle },
        ]}
      >
        {children}
      </SidebarShell>
    </RequireAuth>
  );
}
