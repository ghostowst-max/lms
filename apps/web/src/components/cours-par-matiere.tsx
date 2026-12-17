'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { AppShell } from './app-shell';
import { BackLink } from './back-link';
import { CarteCours, type CoursCarte, styleMatiere } from './enfant';
import { Alert, Icon, ICON_PATHS } from './ui';
import { type PositionProgramme, ProgrammeMatiere } from './programme-matiere';
import { Link } from '@/i18n/navigation';
import { couvertureMatiere } from '@/lib/couverture-matiere';
import { estMatiereMaths } from '@/lib/unites-maths';
import { useLoad } from '@/lib/use-load';

const PHOTOS = {
  MATH: '/cours/couverture-maths.webp',
  AR: '/cours/couverture-arabe.webp',
  FR: '/cours/couverture-mots.webp',
  INFO: '/cours/couverture-informatique.webp',
  SCI: '/cours/couverture-sciences.webp',
  HG: '/cours/couverture-histoire-geo.webp',
  EN: '/cours/couverture-anglais.webp',
  ARTS: '/cours/couverture-arts.webp',
} as const;

const MATIERES = Object.keys(PHOTOS) as (keyof typeof PHOTOS)[];

function cleMatiere(cours: CoursCarte) {
  const code = cours.matiereCode?.trim().toUpperCase() ?? '';
  const nom = (cours.matiere ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
  if (estMatiereMaths(code, nom)) return 'MATH';
  if (['AR', 'ARA', 'ARABE'].includes(code) || /arabe|arabic|عربي/.test(nom)) return 'AR';
  if (['FR', 'FRA', 'FRANCAIS'].includes(code) || /francais|french|فرنس/.test(nom)) return 'FR';
  if (
    ['INFO', 'INF', 'TIC', 'INFORMATIQUE'].includes(code) ||
    /informatique|comput|معلوميات|حاسوب/.test(nom)
  )
    return 'INFO';
  if (
    ['SCI', 'SVT', 'PHY', 'CHIM', 'PC'].includes(code) ||
    /scien|physi|chimi|علوم|فيزياء|كيمياء/.test(nom)
  )
    return 'SCI';
  if (
    ['HG', 'HIST', 'GEO', 'HIST-GEO'].includes(code) ||
    /histoire|geograph|history|تاريخ|جغراف/.test(nom)
  )
    return 'HG';
  if (['EN', 'ANG', 'ENG', 'ANGLAIS'].includes(code) || /anglais|english|انجليز/.test(nom))
    return 'EN';
  if (['ART', 'ARTS', 'AP'].includes(code) || /\barts?\b|artistiqu|فنون|تشكيلي/.test(nom))
    return 'ARTS';
  return code || nom || 'autre';
}

export function CoursParMatiere({
  catalogue = false,
  selection = '',
  initial,
}: {
  catalogue?: boolean;
  selection?: string;
  initial?: PositionProgramme;
}) {
  const t = useTranslations('cours');
  const e = useTranslations('enfant');
  const s = useTranslations('cours.studentSubjects');
  const c = useTranslations('common');
  const programme = selection === 'MATH' || selection === 'FR' ? selection : null;
  const { data, error } = useLoad<CoursCarte[]>(programme ? '/cours?programme=true' : '/cours');
  const matieres = new Map<string, { nom: string; photo: string; cours: CoursCarte[] }>(
    MATIERES.map((code) => [code, { nom: s(code), photo: PHOTOS[code], cours: [] }]),
  );
  for (const cours of data ?? []) {
    const code = cleMatiere(cours);
    const matiere = matieres.get(code);
    if (matiere) matiere.cours.push(cours);
    else
      matieres.set(code, {
        nom: cours.matiere || s('other'),
        photo: couvertureMatiere('', cours.matiere, cours.matiereCode),
        cours: [cours],
      });
  }
  const matiereChoisie = matieres.get(selection);
  const groupes = [...matieres].filter(([code, matiere]) =>
    selection ? selection === code : matiere.cours.length > 0,
  );
  const titre = catalogue ? s('title') : (matiereChoisie?.nom ?? t('myTitle'));

  return (
    <AppShell>
      <div className={catalogue ? undefined : 'radar rounded-[2rem] p-3 sm:p-5'}>
        {!catalogue && <BackLink href="/mes-matieres">{s('back')}</BackLink>}
        {!catalogue && matiereChoisie ? (
          <header className="radar-verre mb-6 grid overflow-hidden md:min-h-48 md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
            <div className="flex min-w-0 flex-col items-start justify-center gap-3 px-5 py-6 sm:px-8 sm:py-8">
              <h1 className="radar-titre break-words text-[clamp(2rem,5vw,3.6rem)] leading-[1.1] tracking-tight">
                {titre}
              </h1>
              {data && (
                <p className="flex items-center gap-2 rounded-full bg-primary-soft px-3.5 py-1.5 text-sm font-bold text-primary-soft-fg">
                  <Icon d={ICON_PATHS.book} size={16} />
                  {programme
                    ? s('unitCount', { count: 6 })
                    : s('count', { count: matiereChoisie.cours.length })}
                </p>
              )}
            </div>
            <div className="radar-photo relative aspect-[2/1] min-w-0 md:aspect-auto">
              <Image src={matiereChoisie.photo} alt="" fill unoptimized className="object-cover" />
            </div>
          </header>
        ) : (
          <header className={catalogue ? 'mb-7 sm:mb-9' : 'mb-6'}>
            <h1
              className={
                catalogue
                  ? 'text-[clamp(2.4rem,5vw,4rem)] leading-[1.05] tracking-tight'
                  : 'text-[clamp(1.9rem,4vw,2.6rem)]'
              }
            >
              {catalogue ? titre : <span className="surligne">{titre}</span>}
            </h1>
            <p className="mt-2 text-lg text-muted">
              {catalogue ? s('intro') : e('mySubjectsHint')}
            </p>
          </header>
        )}
        {error && <Alert kind="error">{c('genericError')}</Alert>}
        {catalogue ? (
          <ul className="grid gap-4 md:grid-cols-2 md:gap-6">
            {[...matieres].map(([code, matiere], i) => (
              <li key={code} className="min-w-0">
                <Link
                  href={`/cours?matiere=${encodeURIComponent(code)}`}
                  aria-label={s('viewFor', { subject: matiere.nom })}
                  aria-describedby={data ? `matiere-compte-${i}` : undefined}
                  className="group relative isolate flex aspect-[7/4] h-full min-h-56 w-full flex-col justify-end overflow-hidden rounded-3xl bg-[#23162e] shadow-md ring-1 ring-black/10 transition-shadow hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:aspect-[2/1]"
                >
                  <Image
                    src={matiere.photo}
                    alt=""
                    fill
                    unoptimized
                    className="-z-20 object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 -z-10 bg-gradient-to-t from-[#160d21] via-[#160d21]/45 via-45% to-transparent to-85%"
                  />
                  {data && (
                    <p
                      id={`matiere-compte-${i}`}
                      className="absolute start-4 top-4 max-w-[calc(100%_-_2rem)] rounded-full bg-[#160d21]/85 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-sm sm:start-5 sm:top-5 sm:text-sm"
                    >
                      {code === 'MATH' || code === 'FR'
                        ? s('unitCount', { count: 6 })
                        : s('count', { count: matiere.cours.length })}
                    </p>
                  )}
                  <div className="flex items-end justify-between gap-3 p-4 pt-16 sm:p-6 sm:pt-16">
                    <div className="min-w-0">
                      <h2 className="break-words text-[clamp(1.55rem,3vw,2.35rem)] leading-tight text-white">
                        {matiere.nom}
                      </h2>
                      <p className="mt-1 text-sm font-bold text-white/90 sm:text-base">
                        {s('view')}
                      </p>
                    </div>
                    <span
                      aria-hidden="true"
                      className="flex size-11 shrink-0 items-center justify-center rounded-full text-[#23162e] shadow-sm motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 rtl:motion-safe:group-hover:-translate-x-0.5 sm:size-12"
                      style={{ background: styleMatiere(code, matiere.nom).doux }}
                    >
                      <Icon d={ICON_PATHS.arrow} size={21} className="rtl:-scale-x-100" />
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <>
            {!data && !error && <p role="status">{c('loading')}</p>}
            {data && programme && (
              <ProgrammeMatiere
                key={programme}
                matiere={programme}
                catalogue={matiereChoisie?.cours ?? []}
                initial={initial}
              />
            )}
            {data && !programme && (
              <>
                {(selection ? groupes.every(([, m]) => !m.cours.length) : !data.length) && (
                  <p role="status" className="card p-5 text-muted">
                    {selection ? s('empty') : e('noCourse')}
                  </p>
                )}
                <div className="space-y-8">
                  {groupes
                    .filter(([, m]) => m.cours.length > 0)
                    .map(([code, matiere], i) => (
                      <section
                        key={code}
                        aria-labelledby={selection ? undefined : `cours-eleve-matiere-${i}`}
                      >
                        {!selection && (
                          <h2 id={`cours-eleve-matiere-${i}`} className="mb-3 text-xl">
                            {matiere.nom}
                          </h2>
                        )}
                        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 xl:gap-5">
                          {matiere.cours.map((cours) => (
                            <li key={cours.id} className="min-w-0">
                              <CarteCours
                                c={cours}
                                matiere={selection || undefined}
                                dansCatalogue
                              />
                            </li>
                          ))}
                        </ul>
                      </section>
                    ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
