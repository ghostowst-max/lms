'use client';

import { useTranslations } from 'next-intl';
import { Alert } from './ui';
import { ArbreEleve } from './lecon-reader';
import { Link } from '@/i18n/navigation';
import { useLoad } from '@/lib/use-load';

/** Plan d'un cours publié pour l'élève : leçons, progression et bouton « Reprendre ». */
export function CoursEleve({ id }: { id: string }) {
  const t = useTranslations('cours.reader');
  const c = useTranslations('common');
  const { data, error } = useLoad<ArbreEleve>(`/cours/${id}/lecture`);
  if (error) return <Alert kind="error">{t('notFound')}</Alert>;
  if (!data) return <p role="status">{c('loading')}</p>;

  const plat = data.modules.flatMap((m) => m.chapitres.flatMap((ch) => ch.lecons));
  const faites = plat.filter((l) => l.termine).length;
  const reprise = plat.find((l) => l.id === data.reprise);

  return (
    <div>
      <h1 className="text-2xl font-bold">{data.titre}</h1>
      {data.description && <p className="mt-1 text-muted">{data.description}</p>}
      <p className="mt-3" data-testid="avancement">
        {t('progress', { done: faites, total: plat.length })}
      </p>
      {reprise && (
        <p className="mt-3">
          <Link
            href={`/cours/${id}/lecons/${reprise.id}`}
            className="inline-flex min-h-11 items-center rounded bg-primary px-4 font-medium text-primary-fg"
          >
            {faites === 0 && reprise.position === 0
              ? t('start')
              : t('resume', { title: reprise.titre })}
          </Link>
        </p>
      )}
      <nav aria-label={t('outline')} className="mt-6">
        {data.modules.map((m) => (
          <section key={m.id} className="mb-5">
            <h2 className="text-xl font-semibold">{m.titre}</h2>
            {m.chapitres.map((ch) => (
              <div key={ch.id} className="ms-4 mt-2">
                <h3 className="font-semibold">{ch.titre}</h3>
                <ul>
                  {ch.lecons.map((l) => (
                    <li key={l.id} className="py-1">
                      <Link href={`/cours/${id}/lecons/${l.id}`} className="text-primary underline">
                        {l.titre}
                      </Link>{' '}
                      <span className="text-sm text-muted">
                        {l.termine
                          ? `· ${t('lessonDone')}`
                          : l.position > 0.02
                            ? `· ${t('inProgress')}`
                            : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
      </nav>
    </div>
  );
}
