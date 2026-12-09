'use client';

import { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ExercicePlayer } from '@/components/exercice-player';
import { StudioShell } from '@/components/studio-shell';

function Content() {
  const { id } = useParams<{ id: string }>();
  const retour = useSearchParams().get('retour');
  const fiche = `/exercices/${id}`;
  return (
    <StudioShell
      retour={`${fiche}${retour ? `?retour=${encodeURIComponent(retour)}` : ''}`}
      type="exercice"
    >
      <div className="mx-auto max-w-3xl">
        <ExercicePlayer key={id} exerciceId={id} studioPath={`${fiche}/studio`} />
      </div>
    </StudioShell>
  );
}

export default function ExerciceStudioPage() {
  const c = useTranslations('common');
  return (
    <Suspense fallback={<p role="status">{c('loading')}</p>}>
      <Content />
    </Suspense>
  );
}
