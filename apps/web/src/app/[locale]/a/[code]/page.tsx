'use client';

import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { LienActiviteResume } from '@lms/shared';
import { ActiviteIntegree } from '@/components/activite-integree';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { BackLink } from '@/components/back-link';
import { useLoad } from '@/lib/use-load';

/** Adresse courte d'une activité (celle du QR code). */
function Content() {
  const t = useTranslations('activites');
  const { code } = useParams<{ code: string }>();
  const lien = useLoad<LienActiviteResume>(`/liens-activites/${encodeURIComponent(code)}`);
  return (
    <AppShell>
      <BackLink href="/activites">{t('back')}</BackLink>
      {lien.error && (
        <p role="alert" className="card p-5">
          {t('notFound')}
        </p>
      )}
      {lien.data && (
        <>
          <h1 className="text-2xl">{lien.data.titre}</h1>
          {lien.data.consigne && <p className="mt-1 text-muted">{lien.data.consigne}</p>}
          <ActiviteIntegree jeuId={lien.data.jeuId} titre={lien.data.titre} plein />
        </>
      )}
    </AppShell>
  );
}

export default function Page() {
  return (
    <RequireAuth roles={['ELEVE', 'ENSEIGNANT', 'ADMINISTRATEUR']}>
      <Content />
    </RequireAuth>
  );
}
