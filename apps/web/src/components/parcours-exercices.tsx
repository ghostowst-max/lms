'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Alert } from './ui';
import { GrilleMatieres } from './grille-matieres';
import type { CoursDetail } from './cours-manager';
import { Link } from '@/i18n/navigation';
import { useLoad } from '@/lib/use-load';
import type { Ref } from '@/lib/exercices';

interface CoursItem {
  id: string;
  titre: string;
  matiereId: string;
  niveauId: string;
  statut: string;
}

function lien(params: Record<string, string | undefined>) {
  const query = Object.fromEntries(Object.entries(params).filter(([, v]) => v)) as Record<
    string,
    string
  >;
  return { pathname: '/exercices' as const, query };
}

/** Étape 1 : choisir une matière. Étape 2 : choisir une unité. L'étape 3 (liste) est affichée par la page. */
export function ParcoursExercices({ matiereId, leconId }: { matiereId: string; leconId: string }) {
  const t = useTranslations('exercices.parcours');
  const c = useTranslations('common');
  const matieres = useLoad<Ref[]>('/matieres');
  const cours = useLoad<CoursItem[]>(matiereId ? '/cours' : null);
  const matiere = matieres.data?.find((m) => m.id === matiereId);

  if (!matiereId) {
    return (
      <section aria-labelledby="parcours-matieres" className="futur mt-6">
        <h2 id="parcours-matieres" className="futur-titre mb-1">
          {t('chooseSubject')}
        </h2>
        <p className="futur-muted mb-5 text-sm">{t('chooseSubjectHint')}</p>
        <GrilleMatieres lien={(id) => lien({ matiereId: id })} />
      </section>
    );
  }

  const liste = (cours.data ?? []).filter(
    (x) => x.matiereId === matiereId && x.statut !== 'ARCHIVE',
  );

  return (
    <section aria-labelledby="parcours-unites" className="futur mt-6">
      <nav aria-label={t('path')} className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <Link href={lien({})} className="futur-lien">
          {t('subjects')}
        </Link>
        <span aria-hidden="true">›</span>
        {leconId ? (
          <Link href={lien({ matiereId })} className="futur-lien">
            {matiere?.nom ?? ''}
          </Link>
        ) : (
          <span aria-current="page" className="font-bold text-text">
            {matiere?.nom ?? ''}
          </span>
        )}
      </nav>
      <h2 id="parcours-unites" className="futur-titre mb-1">
        {t('chooseUnit', { subject: matiere?.nom ?? '' })}
      </h2>
      <p className="futur-muted mb-4 text-sm">{t('chooseUnitHint')}</p>
      <p className="mb-4">
        <Link href={lien({ matiereId, tout: '1' })} className="futur-lien text-sm">
          {t('allOfSubject')}
        </Link>
      </p>
      {cours.error && <Alert kind="error">{c('genericError')}</Alert>}
      {!cours.data && !cours.error && <p role="status">{c('loading')}</p>}
      {cours.data && liste.length === 0 && <p className="futur-verre p-5">{t('noCourses')}</p>}
      <ul className="space-y-3">
        {liste.map((x) => (
          <CoursUnites key={x.id} cours={x} matiereId={matiereId} leconId={leconId} />
        ))}
      </ul>
    </section>
  );
}

function CoursUnites({
  cours,
  matiereId,
  leconId,
}: {
  cours: CoursItem;
  matiereId: string;
  leconId: string;
}) {
  const t = useTranslations('exercices.parcours');
  const c = useTranslations('common');
  const [ouvert, setOuvert] = useState(false);
  const detail = useLoad<CoursDetail>(ouvert || leconId ? `/cours/${cours.id}` : null);
  const contientChoix = detail.data?.modules.some((m) =>
    m.chapitres.some((s) => s.lecons.some((u) => u.id === leconId)),
  );
  const affiche = ouvert || !!contientChoix;

  return (
    <li className="futur-verre overflow-hidden">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 p-4 text-start"
        aria-expanded={affiche}
        onClick={() => setOuvert(!affiche)}
      >
        <strong>{cours.titre}</strong>
        <span aria-hidden="true">{affiche ? '−' : '+'}</span>
      </button>
      {affiche && (
        <div className="border-t border-border p-4">
          {detail.error && <Alert kind="error">{c('genericError')}</Alert>}
          {!detail.data && !detail.error && <p role="status">{c('loading')}</p>}
          {detail.data?.modules.length === 0 && <p>{t('noUnits')}</p>}
          {detail.data?.modules.map((m) => (
            <div key={m.id} className="mb-4 last:mb-0">
              <h3 className="mb-2 text-base font-bold">{m.titre}</h3>
              {m.chapitres.map((s) => (
                <div key={s.id} className="mb-2 ps-3">
                  <p className="futur-muted mb-1 text-sm font-semibold">{s.titre}</p>
                  <ul className="flex flex-wrap gap-2">
                    {s.lecons.map((u) => (
                      <li key={u.id}>
                        <Link
                          href={lien({ matiereId, leconId: u.id })}
                          aria-current={u.id === leconId ? 'true' : undefined}
                          className="futur-puce"
                        >
                          {u.titre}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </li>
  );
}
