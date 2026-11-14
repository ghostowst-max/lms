'use client';

import { useParams, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { ExercicePlayer } from '@/components/exercice-player';
import { Link } from '@/i18n/navigation';

function Content() {
  const t = useTranslations('exercices.player');
  const { id } = useParams<{ id: string }>();
  const devoirId = useSearchParams().get('devoirId') ?? undefined;
  return (
    <AppShell>
      <p className="mb-4">
        <Link href={devoirId ? `/devoirs/${devoirId}` : '/dashboard'} className="underline">
          {t('back')}
        </Link>
      </p>
      <div className="max-w-3xl">
        <ExercicePlayer exerciceId={id} devoirId={devoirId} />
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
