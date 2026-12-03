'use client';

import { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { RequireAuth } from '@/components/app-shell';
import { BoutonConsoIa } from '@/components/bouton-conso-ia';
import { ICONS, SidebarShell } from '@/components/sidebar-shell';

export default function SuperAdminLayout({ children }: { children: ReactNode }) {
  const t = useTranslations('superAdmin');
  return (
    <RequireAuth roles={['SUPER_ADMIN']}>
      <SidebarShell
        homeHref="/super-admin"
        ariaLabel={t('title')}
        vedette={<BoutonConsoIa href="/super-admin/ia" plateforme />}
        items={[
          { href: '/super-admin', label: t('nav.dashboard'), icon: ICONS.dashboard, exact: true },
          { href: '/super-admin/ecoles', label: t('nav.schools'), icon: ICONS.school },
          { href: '/super-admin/utilisateurs', label: t('nav.users'), icon: ICONS.users },
        ]}
      >
        {children}
      </SidebarShell>
    </RequireAuth>
  );
}
