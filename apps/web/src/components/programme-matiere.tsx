'use client';

import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { CarteCours, type CoursCarte } from '@/components/enfant';
import { Badge, Icon, ICON_PATHS, Select, buttonClass } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import {
  type CoursProgramme,
  type MatiereProgramme,
  REPARTITION_MATHS,
  SOUS_SECTIONS_FR,
  organiserProgramme,
} from '@/lib/programme-cours';

const semestres = [1, 2];
const sections = [1, 2];
const baseUnites = [1, 2, 3];

export interface PositionProgramme {
  semestre?: number;
  unite?: number;
  section?: number;
  rubrique?: string;
  niveau?: string;
}

function Fleche() {
  return <Icon d={ICON_PATHS.down} size={18} className="text-primary" />;
}

function CartesProgramme({ cours }: { cours: CoursProgramme[] }) {
  const t = useTranslations('cours.programme');
  if (!cours.length)
    return <p className="rounded-xl bg-surface-2 px-4 py-3 text-sm text-muted">{t('empty')}</p>;
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {cours.map((lecon) => (
        <li key={lecon.id} className="card card-hover flex min-w-0 flex-col gap-3 p-4 sm:p-5">
          {lecon.termine && (
            <div>
              <Badge tone="success">
                <Icon d={ICON_PATHS.check} size={15} /> {t('completed')}
              </Badge>
            </div>
          )}
          {lecon.sousSection && (
            <div>
              <Badge tone="accent">{t(lecon.sousSection)}</Badge>
            </div>
          )}
          <h4 className="break-words text-base leading-tight text-text">{lecon.titre}</h4>
          {lecon.description && (
            <p className="text-sm leading-relaxed text-muted">{lecon.description}</p>
          )}
          <div className="mt-auto">
            <Link
              href={`/cours/${lecon.coursId}/lecons/${lecon.id}`}
              className={buttonClass('primary', 'sm')}
              aria-label={t('viewFor', { title: lecon.titre })}
            >
              {t('view')} <Icon d={ICON_PATHS.arrow} size={16} className="rtl:rotate-180" />
            </Link>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ProgrammeMatiere({
  matiere,
  catalogue,
  initial,
}: {
  matiere: MatiereProgramme;
  catalogue: CoursCarte[];
  initial?: PositionProgramme;
}) {
  const t = useTranslations('cours.programme');
  const s = useTranslations('cours.studentSubjects');
  const c = useTranslations('common');
  const f = useFormatter();
  const { cours, autres } = organiserProgramme(matiere, catalogue);
  const niveaux = Array.from(new Set(cours.flatMap((l) => (l.niveau ? [l.niveau] : []))));
  const [niveauChoisi, setNiveau] = useState(initial?.niveau ?? '');
  const niveau = niveaux.includes(niveauChoisi) ? niveauChoisi : niveaux[0];
  const visibles = cours.filter((l) => !l.niveau || l.niveau === niveau);
  const semestreInitial = initial?.semestre;

  return (
    <section aria-labelledby="programme-titre" className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="programme-titre" className="text-2xl text-text">
          {t('title')}
        </h2>
        {niveaux.length > 1 && (
          <div className="min-w-40">
            <Select label={c('level')} value={niveau} onChange={(e) => setNiveau(e.target.value)}>
              {niveaux.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>
      {semestres.map((semestre) => {
        const unites = baseUnites.map((i) => (matiere === 'MATH' ? i + (semestre - 1) * 3 : i));
        const programmes = unites.map((unite) => {
          const liste = visibles.filter((l) => l.semestre === semestre && l.unite === unite);
          const attendu = matiere === 'MATH' ? REPARTITION_MATHS[unite - 1] : undefined;
          return { unite, liste, attendu, principaux: liste.slice(0, attendu ?? liste.length) };
        });
        const total = programmes.reduce((n, p) => n + (p.attendu ?? p.principaux.length), 0);
        const termines = programmes.reduce(
          (n, p) => n + p.principaux.filter((l) => l.termine).length,
          0,
        );
        const titre = t('semester', { number: semestre });
        const pct = total ? (termines / total) * 100 : 0;
        return (
          <details
            key={semestre}
            id={`semestre-${semestre}`}
            open={semestre === semestreInitial}
            className="card min-w-0 overflow-hidden"
          >
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 flex-1">
                <span className="block font-display text-xl font-semibold">{titre}</span>
                <span className="block text-sm text-muted">
                  {s('unitCount', { count: unites.length })} · {t('count', { count: total })}
                </span>
              </span>
              <Fleche />
              <span className="w-full space-y-2">
                <span className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-muted">
                  <span>{t('progress', { done: termines, total })}</span>
                  <span>{f.number(pct / 100, { style: 'percent' })}</span>
                </span>
                <span
                  className="jauge block"
                  role="progressbar"
                  aria-label={t('progressFor', { semester: titre })}
                  aria-valuenow={Math.round(pct)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <span className="bg-primary" style={{ width: `${pct}%` }} />
                </span>
              </span>
            </summary>
            <div className="space-y-3 border-t border-border p-3 sm:p-5">
              {programmes.map(({ unite, liste, attendu, principaux }) => {
                const nombre = attendu ?? liste.length;
                return (
                  <details
                    key={unite}
                    id={`semestre-${semestre}-unite-${unite}`}
                    open={semestre === semestreInitial && initial?.unite === unite}
                    className="min-w-0 rounded-2xl border border-border bg-surface-2"
                  >
                    <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 p-3 sm:p-4 [&::-webkit-details-marker]:hidden">
                      <span className="font-display text-lg font-semibold">
                        {s('unitNumber', { number: unite })}
                      </span>
                      <span className="ms-auto">
                        <Badge>{t('count', { count: nombre })}</Badge>
                      </span>
                      <Fleche />
                    </summary>
                    <div className="space-y-3 border-t border-border p-3 sm:p-4">
                      {matiere === 'MATH' ? (
                        <>
                          <CartesProgramme cours={principaux} />
                          {attendu !== undefined &&
                            principaux.length > 0 &&
                            principaux.length < attendu && (
                              <p className="text-sm text-muted">
                                {t('pending', { count: attendu - principaux.length })}
                              </p>
                            )}
                          {liste.length > principaux.length && (
                            <details className="rounded-xl border border-border bg-surface p-3">
                              <summary className="cursor-pointer font-semibold text-text">
                                {t('additional')}
                              </summary>
                              <div className="mt-3">
                                <CartesProgramme cours={liste.slice(principaux.length)} />
                              </div>
                            </details>
                          )}
                        </>
                      ) : (
                        sections.map((section) => (
                          <details
                            key={section}
                            id={`semestre-${semestre}-unite-${unite}-section-${section}`}
                            open={
                              semestre === semestreInitial &&
                              initial?.unite === unite &&
                              initial.section === section
                            }
                            className="card min-w-0"
                          >
                            <summary className="flex cursor-pointer list-none items-center gap-3 p-3 font-semibold text-text sm:p-4 [&::-webkit-details-marker]:hidden">
                              <span className="flex-1">{t('section', { number: section })}</span>
                              <Fleche />
                            </summary>
                            <div className="space-y-2 px-3 pb-3">
                              {SOUS_SECTIONS_FR.filter(
                                (k) =>
                                  k !== 'projet' || liste.some((l) => l.sousSection === 'projet'),
                              ).map((k) => {
                                const contenus = liste.filter(
                                  (l) => l.section === section && l.sousSection === k,
                                );
                                return (
                                  <details
                                    key={k}
                                    open={
                                      semestre === semestreInitial &&
                                      initial?.unite === unite &&
                                      initial.section === section &&
                                      initial.rubrique === k
                                    }
                                    className="rounded-xl border border-border bg-surface-2"
                                  >
                                    <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 p-3 text-sm font-semibold text-text [&::-webkit-details-marker]:hidden">
                                      <span className="flex-1">{t(k)}</span>
                                      <Badge>{t('count', { count: contenus.length })}</Badge>
                                      <Fleche />
                                    </summary>
                                    <div className="px-3 pb-3">
                                      <CartesProgramme cours={contenus} />
                                    </div>
                                  </details>
                                );
                              })}
                            </div>
                          </details>
                        ))
                      )}
                    </div>
                  </details>
                );
              })}
            </div>
          </details>
        );
      })}
      {autres.length > 0 && (
        <section aria-labelledby="programme-autres">
          <h3 id="programme-autres" className="mb-3 text-xl">
            {t('resources')}
          </h3>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {autres.map((co) => (
              <li key={co.id} className="min-w-0">
                <CarteCours c={co} matiere={matiere} dansCatalogue />
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
