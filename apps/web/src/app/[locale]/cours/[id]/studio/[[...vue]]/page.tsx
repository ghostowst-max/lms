'use client';

import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { BackLink } from '@/components/back-link';
import { CoursEleve } from '@/components/cours-eleve';
import { ExercicePlayer } from '@/components/exercice-player';
import { JeuLecture } from '@/components/jeu-lecture';
import { LeconReader } from '@/components/lecon-reader';
import { StudioShell } from '@/components/studio-shell';
import { Alert } from '@/components/ui';

export default function StudioPage() {
  const { id, vue = [] } = useParams<{ id: string; vue?: string[] }>();
  const t = useTranslations('cours.studio');
  const cours = useTranslations('cours');
  const [section, element, sousSection, exerciceId] = vue;
  const coursPath = `/cours/${id}`;
  const studioPath = `${coursPath}/studio`;
  const leconPath = section === 'lecons' && element ? `${coursPath}/lecons/${element}` : undefined;

  let apercu;
  if (vue.length === 0) {
    apercu = <CoursEleve key={id} id={id} studio />;
  } else if (section === 'lecons' && element && vue.length === 2) {
    apercu = <LeconReader key={element} coursId={id} leconId={element} studio />;
  } else if (section === 'jeux' && element && vue.length === 2) {
    apercu = <JeuLecture key={element} coursId={id} jeuId={element} coursStudio={studioPath} />;
  } else if (leconPath && sousSection === 'exercices' && exerciceId && vue.length === 4) {
    const leconStudio = `${studioPath}/lecons/${element}`;
    apercu = (
      <div className="mx-auto max-w-3xl">
        <BackLink href={leconStudio}>{t('backToLesson')}</BackLink>
        <ExercicePlayer
          key={`${element}/${exerciceId}`}
          exerciceId={exerciceId}
          studioPath={`${leconStudio}/exercices/${exerciceId}`}
        />
      </div>
    );
  } else {
    apercu = <Alert kind="error">{cours('notFound')}</Alert>;
  }

  return <StudioShell retour={leconPath ?? `${coursPath}/edition`}>{apercu}</StudioShell>;
}
