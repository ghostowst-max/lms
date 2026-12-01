'use client';

import { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { Icon, ICON_PATHS } from './ui';

/** Fleche de retour, retournee en ecriture de droite a gauche. */
export function BackArrow() {
  return <Icon d={ICON_PATHS.back} size={18} className="rtl:-scale-x-100" />;
}

/** Lien de retour en haut de page. */
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <p className="mb-4">
      <Link href={href} className="back-link">
        <BackArrow />
        {children}
      </Link>
    </p>
  );
}
