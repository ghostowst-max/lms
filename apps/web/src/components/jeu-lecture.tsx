'use client';

import { useTranslations } from 'next-intl';
import { ActiviteIntegree } from './activite-integree';
import { BackLink } from './back-link';
import { Alert } from './ui';
import { useLoad } from '@/lib/use-load';

interface JeuComplet {
  id: string;
  coursId: string;
  titre: string;
  description: string | null;
}

export function JeuLecture({
  coursId,
  jeuId,
  coursStudio,
}: {
  coursId: string;
  jeuId: string;
  coursStudio?: string;
}) {
  const t = useTranslations('jeux');
  const c = useTranslations('common');
  const { data, error } = useLoad<JeuComplet>(`/jeux/${jeuId}`);

  return (
    <>
      <BackLink href={coursStudio ?? `/cours/${coursId}`}>{t('backToCourse')}</BackLink>
      {error || (data && data.coursId !== coursId) ? (
        <Alert kind="error">{t('notFound')}</Alert>
      ) : data ? (
        <>
          <div className="mb-4 min-w-0">
            <p className="text-sm font-bold uppercase tracking-wide text-primary-soft-fg">
              {t('title')}
            </p>
            <h1 className="text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight">{data.titre}</h1>
            {data.description && <p className="mt-1 text-muted">{data.description}</p>}
          </div>
          <ActiviteIntegree jeuId={data.id} titre={data.titre} plein coursStudio={coursStudio} />
        </>
      ) : (
        <p role="status">{c('loading')}</p>
      )}
    </>
  );
}
