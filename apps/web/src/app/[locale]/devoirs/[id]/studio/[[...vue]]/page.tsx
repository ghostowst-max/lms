'use client';

import { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { BackLink } from '@/components/back-link';
import { DevoirEleve } from '@/components/devoir-eleve';
import { ExercicePlayer } from '@/components/exercice-player';
import { StudioShell } from '@/components/studio-shell';
import { Alert } from '@/components/ui';
import type { DetailDevoir } from '@/lib/devoirs';
import { useLoad } from '@/lib/use-load';

function ApercuDevoir({ id, retour }: { id: string; retour: string }) {
  const t = useTranslations('devoirs');
  const c = useTranslations('common');
  const { data, error } = useLoad<DetailDevoir>(`/devoirs/${id}`);
  if (error) return <Alert kind="error">{t('notFound')}</Alert>;
  if (!data) return <p role="status">{c('loading')}</p>;

  const sur = Math.round(data.items.reduce((s, item) => s + item.points, 0) * 100) / 100;
  return (
    <DevoirEleve
      d={{ ...data, ouvert: true, mesResultats: { total: 0, sur, enAttente: false, details: [] } }}
      studio={retour}
    />
  );
}

function Content() {
  const { id, vue = [] } = useParams<{ id: string; vue?: string[] }>();
  const retour = useSearchParams().get('retour');
  const query = retour ? `?retour=${encodeURIComponent(retour)}` : '';
  const t = useTranslations('devoirs');
  const s = useTranslations('cours.studio');
  const fiche = `/devoirs/${id}`;
  const studio = `${fiche}/studio`;
  const [section, exerciceId] = vue;
  return (
    <StudioShell retour={`${fiche}${query}`} type="devoir">
      {vue.length === 0 ? (
        <ApercuDevoir key={id} id={id} retour={query} />
      ) : vue.length === 2 && section === 'exercices' && exerciceId ? (
        <div className="mx-auto max-w-3xl">
          <BackLink href={`${studio}${query}`}>{s('backToAssignment')}</BackLink>
          <ExercicePlayer
            key={`${id}/${exerciceId}`}
            exerciceId={exerciceId}
            studioPath={`${studio}/exercices/${exerciceId}`}
          />
        </div>
      ) : (
        <Alert kind="error">{t('notFound')}</Alert>
      )}
    </StudioShell>
  );
}

export default function DevoirStudioPage() {
  const c = useTranslations('common');
  return (
    <Suspense fallback={<p role="status">{c('loading')}</p>}>
      <Content />
    </Suspense>
  );
}
