'use client';

import { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { RequireAuth } from '@/components/app-shell';
import { BoutonConsoIa } from '@/components/bouton-conso-ia';
import { ICONS, SidebarShell } from '@/components/sidebar-shell';
import { usePathname } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth-context';

function AdminShell({ children }: { children: ReactNode }) {
  const t = useTranslations('admin');
  const { user } = useAuth();
  const pathname = usePathname();
  const isAdmin = user?.role === 'ADMINISTRATEUR';
  return (
    <SidebarShell
      homeHref="/admin"
      ariaLabel={t('title')}
      pleineLargeur={
        pathname.startsWith('/admin/eleves/') || pathname.startsWith('/admin/classes/')
      }
      moreLabel={t('side.more')}
      vedette={isAdmin ? <BoutonConsoIa href="/admin/ia" /> : undefined}
      items={
        isAdmin
          ? [
              { href: '/admin', label: t('side.dashboard'), icon: ICONS.dashboard, exact: true },
              { href: '/admin/eleves', label: t('side.students'), icon: ICONS.student },
              { href: '/admin/classes', label: t('nav.classes'), icon: ICONS.classes },
              { href: '/admin/cours', label: t('side.courses'), icon: ICONS.book },
            ]
          : [{ href: '/admin/competences', label: t('nav.competences'), icon: ICONS.target }]
      }
      more={
        isAdmin
          ? [
              { href: '/admin/users', label: t('nav.users') },
              { href: '/admin/structure', label: t('nav.structure') },
              { href: '/admin/competences', label: t('nav.competences') },
              { href: '/admin/year', label: t('nav.year') },
              { href: '/admin/audit', label: t('nav.audit') },
            ]
          : undefined
      }
    >
      {children}
    </SidebarShell>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth roles={['ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <AdminShell>{children}</AdminShell>
    </RequireAuth>
  );
}
