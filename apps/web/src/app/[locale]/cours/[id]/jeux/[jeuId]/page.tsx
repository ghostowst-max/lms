'use client';

import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ActiviteIntegree } from '@/components/activite-integree';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { BackLink } from '@/components/back-link';
import { Alert } from '@/components/ui';
import { useLoad } from '@/lib/use-load';

interface JeuComplet {
  id: string;
  coursId: string;
  titre: string;
  description: string | null;
  html: string;
}

function Content() {
  const t = useTranslations('jeux');
  const c = useTranslations('common');
  const { id, jeuId } = useParams<{ id: string; jeuId: string }>();
  const { data, error } = useLoad<JeuComplet>(`/jeux/${jeuId}`);

  return (
    <AppShell>
      <BackLink href={`/cours/${id}`}>{t('backToCourse')}</BackLink>
      {error && <Alert kind="error">{t('notFound')}</Alert>}
      {!data && !error && <p role="status">{c('loading')}</p>}
      {data && (
        <>
          <div className="mb-4 min-w-0">
            <p className="text-sm font-bold uppercase tracking-wide text-primary-soft-fg">
              {t('title')}
            </p>
            <h1 className="text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight">{data.titre}</h1>
            {data.description && <p className="mt-1 text-muted">{data.description}</p>}
          </div>
          {/* Iframe isolé (origine opaque) + enregistrement des réponses de l'élève. */}
          <ActiviteIntegree jeuId={data.id} titre={data.titre} plein />
        </>
      )}
    </AppShell>
  );
}

export default function JeuPage() {
  return (
    <RequireAuth roles={['ELEVE', 'ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <Content />
    </RequireAuth>
  );
}
