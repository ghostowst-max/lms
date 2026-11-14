'use client';

import { useParams, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { ExercicePlayer } from '@/components/exercice-player';
import { Link } from '@/i18n/navigation';

function Content() {
  const t = useTranslations('exercices.player');
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const devoirId = params.get('devoirId') ?? undefined;
  const leconId = params.get('leconId') ?? undefined;
  return (
    <AppShell>
      <p className="mb-4">
        {devoirId || !leconId ? (
          <Link href={devoirId ? `/devoirs/${devoirId}` : '/dashboard'} className="underline">
            {t('back')}
          </Link>
        ) : (
          <button type="button" className="underline" onClick={() => window.history.back()}>
            {t('back')}
          </button>
        )}
      </p>
      <div className="max-w-3xl">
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
