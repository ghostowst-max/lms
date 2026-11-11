'use client';

import { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { Link, usePathname } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth-context';

const ITEMS = [
  { href: '/admin/structure', key: 'structure', adminOnly: true },
  { href: '/admin/users', key: 'users', adminOnly: true },
  { href: '/admin/competences', key: 'competences', adminOnly: false },
  { href: '/admin/year', key: 'year', adminOnly: true },
  { href: '/admin/audit', key: 'audit', adminOnly: true },
] as const;

function AdminNav() {
  const t = useTranslations('admin');
  const pathname = usePathname();
  const { user } = useAuth();
  const items = ITEMS.filter((i) => !i.adminOnly || user?.role === 'ADMINISTRATEUR');
  return (
    <nav aria-label={t('title')} className="border-t border-border">
      <ul className="mx-auto flex max-w-6xl flex-wrap gap-1 px-4">
        {items.map((i) => (
          <li key={i.href}>
            <Link
              href={i.href}
              aria-current={pathname === i.href ? 'page' : undefined}
              className={`inline-flex min-h-11 items-center px-3 ${pathname === i.href ? 'border-b-4 border-primary font-semibold' : 'hover:underline'}`}
            >
              {t(`nav.${i.key}`)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth roles={['ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <AppShell nav={<AdminNav />}>{children}</AppShell>
    </RequireAuth>
  );
}
