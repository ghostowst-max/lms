'use client';

import { useParams, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { BackArrow, BackLink } from '@/components/back-link';
import { ExercicePlayer } from '@/components/exercice-player';

function Content() {
  const t = useTranslations('exercices.player');
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const devoirId = params.get('devoirId') ?? undefined;
  const leconId = params.get('leconId') ?? undefined;
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl">
        {devoirId || !leconId ? (
          <BackLink href={devoirId ? `/devoirs/${devoirId}` : '/dashboard'}>{t('back')}</BackLink>
        ) : (
          <p className="mb-4">
            <button type="button" className="back-link" onClick={() => window.history.back()}>
              <BackArrow />
              {t('back')}
            </button>
          </p>
        )}
        <ExercicePlayer exerciceId={id} devoirId={devoirId} leconId={leconId} />
      </div>
    </AppShell>
  );
}

export default function JouerPage() {
  return (
    <RequireAuth roles={['ELEVE']}>
      <Content />
    </RequireAuth>
  );
}
