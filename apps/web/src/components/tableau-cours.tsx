'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { Alert, Badge, Icon, ICON_PATHS } from './ui';
import { Link } from '@/i18n/navigation';
import { couvertureMatiere, photoMatiere } from '@/lib/couverture-matiere';
import { TON_STATUT_COURS } from '@/lib/cours';
import { useLoad } from '@/lib/use-load';

interface CoursResume {
  id: string;
  titre: string;
  description: string | null;
  statut: keyof typeof TON_STATUT_COURS;
  publieLe: string | null;
  nbLecons: number;
  matiere: string;
  matiereCode: string;
  matiereId: string;
  niveau: string;
  updatedAt: string;
}

const normaliser = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
type Filtre = 'tous' | 'BROUILLON' | 'PUBLIE';

/**
 * Tableau des cours du personnel : bandeau de bienvenue, matières en grandes pastilles photo
 * (un clic filtre), puis une « étagère » par matière avec ses cours en cartes illustrées.
 */
export function TableauCours({ peutCreer }: { peutCreer: boolean }) {
  const t = useTranslations('cours.tableau');
  const l = useTranslations('cours.library');
  const c = useTranslations('cours');
  const cm = useTranslations('common');
  const locale = useLocale();
  const format = useFormatter();
  const params = useSearchParams();
  const cours = useLoad<CoursResume[]>('/cours');
  const [q, setQ] = useState('');
  const [filtre, setFiltre] = useState<Filtre>('tous');
  const matiereChoisie = params.get('matiere') ?? '';

  const tous = useMemo(
    () => (cours.data ?? []).filter((x) => x.statut !== 'ARCHIVE'),
    [cours.data],
  );
  const matieres = useMemo(() => {
    const m = new Map<string, { id: string; nom: string; code: string; n: number }>();
    for (const x of tous) {
      const e = m.get(x.matiereId) ?? {
        id: x.matiereId,
        nom: x.matiere,
        code: x.matiereCode,
        n: 0,
      };
      e.n++;
      m.set(x.matiereId, e);
    }
    const collator = new Intl.Collator(locale, { sensitivity: 'base' });
    return [...m.values()].sort((a, b) => collator.compare(a.nom, b.nom));
  }, [tous, locale]);

  const requete = normaliser(q);
  const visibles = tous.filter(
    (x) =>
      (!matiereChoisie || x.matiereId === matiereChoisie) &&
      (filtre === 'tous' || x.statut === filtre) &&
      (!requete || normaliser(`${x.titre} ${x.description ?? ''} ${x.niveau}`).includes(requete)),
  );
  const groupes = matieres
    .map((m) => ({ ...m, cours: visibles.filter((x) => x.matiereId === m.id) }))
    .filter((g) => g.cours.length > 0);
  const publies = tous.filter((x) => x.statut === 'PUBLIE').length;

  return (
    <div className="space-y-8">
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#3b2a8c] via-[#5b3fd0] to-[#d6479b] px-6 py-8 text-white sm:px-10 sm:py-10">
        <div
          aria-hidden="true"
          className="absolute -end-10 -top-16 size-56 rounded-full bg-white/10"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-20 end-1/3 size-48 rounded-full bg-[#ffd43b]/20"
        />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-extrabold leading-tight text-white">
              {c('title')}
            </h1>
            <p className="mt-2 text-base text-white/90">{t('subtitle')}</p>
            <ul className="mt-4 flex flex-wrap gap-2 text-sm font-semibold">
              <li className="rounded-full bg-white/20 px-3 py-1">
                {t('statCourses', { count: tous.length })}
              </li>
              <li className="rounded-full bg-white/20 px-3 py-1">
                {t('statPublished', { count: publies })}
              </li>
              <li className="rounded-full bg-white/20 px-3 py-1">
                {t('statDrafts', { count: tous.length - publies })}
              </li>
            </ul>
          </div>
          {peutCreer && (
            <div className="flex flex-wrap gap-2">
              <Link
                href="/cours/nouveau-ia"
                className="btn border-0 bg-[#ffd43b] font-bold text-[#2a1f6b] hover:bg-[#ffe066]"
              >
                <Icon d={ICON_PATHS.bulb} size={18} />
                {c('newAi')}
              </Link>
              <Link
                href="/cours/nouveau"
                className="btn border-white/60 bg-white/15 text-white hover:bg-white/25"
              >
                <Icon d={ICON_PATHS.plus} size={18} />
                {c('new')}
              </Link>
            </div>
          )}
        </div>
      </header>

      {cours.error && <Alert kind="error">{cm('genericError')}</Alert>}
      {!cours.data && !cours.error && <p role="status">{cm('loading')}</p>}

      {cours.data && (
        <>
          <nav aria-label={t('subjects')}>
            <ul className="flex gap-3 overflow-x-auto pb-2">
              <li className="shrink-0">
                <Link
                  href="/cours"
                  aria-current={!matiereChoisie ? 'true' : undefined}
                  className={`flex h-full items-center rounded-2xl border-2 px-5 py-4 font-bold ${!matiereChoisie ? 'border-primary bg-primary text-white' : 'border-border bg-surface text-text hover:border-primary'}`}
                >
                  {t('allSubjects')}
                </Link>
              </li>
              {matieres.map((m) => (
                <li key={m.id} className="shrink-0">
                  <Link
                    href={{ pathname: '/cours', query: { matiere: m.id } }}
                    aria-current={matiereChoisie === m.id ? 'true' : undefined}
                    className={`flex items-center gap-3 rounded-2xl border-2 p-2 pe-5 ${matiereChoisie === m.id ? 'border-primary bg-primary-soft' : 'border-border bg-surface hover:border-primary'}`}
                  >
                    <span className="relative size-14 shrink-0 overflow-hidden rounded-xl">
                      <Image
                        src={photoMatiere(m.nom, m.code)}
                        alt=""
                        fill
                        sizes="56px"
                        className="object-cover"
                      />
                    </span>
                    <span>
                      <strong className="block text-text">{m.nom}</strong>
                      <span className="text-sm text-muted">{t('statCourses', { count: m.n })}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex flex-wrap items-center gap-3">
            <div role="search" className="min-w-0 flex-1 sm:max-w-sm">
              <label htmlFor="cours-q" className="sr-only">
                {t('search')}
              </label>
              <input
                id="cours-q"
                type="search"
                className="field !mb-0"
                placeholder={t('search')}
                value={q}
                maxLength={100}
                onChange={(ev) => setQ(ev.target.value)}
              />
            </div>
            <div role="group" aria-label={t('status')} className="flex gap-2">
              {(['tous', 'PUBLIE', 'BROUILLON'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={filtre === f}
                  onClick={() => setFiltre(f)}
                  className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${filtre === f ? 'border-primary bg-primary text-white' : 'border-border text-text hover:border-primary'}`}
                >
                  {f === 'tous' ? t('allStatuses') : c(`statuses.${f}`)}
                </button>
              ))}
            </div>
          </div>

          {groupes.length === 0 && (
            <p className="card p-6 text-body">{tous.length ? t('noResult') : c('empty')}</p>
          )}

          {groupes.map((g) => (
            <section key={g.id} aria-labelledby={`mat-${g.id}`}>
              <div className="relative mb-4 flex h-24 items-end overflow-hidden rounded-2xl sm:h-28">
                <Image
                  src={photoMatiere(g.nom, g.code)}
                  alt=""
                  fill
                  sizes="(min-width: 1280px) 1200px, 100vw"
                  className="object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/35 to-transparent"
                />
                <h2
                  id={`mat-${g.id}`}
                  className="relative px-5 pb-4 text-2xl font-extrabold text-white"
                >
                  {g.nom}
                  <span className="ms-3 text-base font-semibold text-white/85">
                    {t('statCourses', { count: g.cours.length })}
                  </span>
                </h2>
              </div>
              <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {g.cours.map((x) => (
                  <li
                    key={x.id}
                    className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-sm transition hover:-translate-y-1 hover:shadow-xl focus-within:ring-2 focus-within:ring-primary"
                  >
                    <div className="relative aspect-[16/8] overflow-hidden">
                      <Image
                        src={couvertureMatiere(x.titre, x.matiere, x.matiereCode)}
                        alt=""
                        fill
                        sizes="(min-width: 1280px) 30vw, (min-width: 640px) 45vw, 100vw"
                        className="object-cover transition duration-500 group-hover:scale-105"
                      />
                      <div className="absolute start-3 top-3 flex gap-2">
                        <Badge tone={TON_STATUT_COURS[x.statut]}>{c(`statuses.${x.statut}`)}</Badge>
                      </div>
                      {x.niveau && (
                        <span className="absolute end-3 top-3 rounded-full bg-black/60 px-3 py-0.5 text-xs font-bold text-white">
                          {x.niveau}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <h3 className="break-words text-lg font-bold leading-snug text-text">
                        <Link
                          href={`/cours/${x.id}`}
                          className="after:absolute after:inset-0 after:content-[''] hover:underline hover:underline-offset-4"
                        >
                          {x.titre}
                        </Link>
                      </h3>
                      {x.description && (
                        <p className="mt-1 line-clamp-2 break-words text-sm text-body">
                          {x.description}
                        </p>
                      )}
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-sm text-muted">
                        <span className="flex flex-col">
                          <span>{l('lessons', { count: x.nbLecons })}</span>
                          <time dateTime={x.updatedAt} className="text-xs">
                            {l('updated', {
                              date: format.dateTime(new Date(x.updatedAt), { dateStyle: 'medium' }),
                            })}
                          </time>
                        </span>
                        <Link
                          href={`/cours/${x.id}/edition`}
                          className="btn btn-secondary btn-sm relative z-10"
                          aria-label={l('openStudio', { title: x.titre })}
                        >
                          <Icon d={ICON_PATHS.play} size={15} />
                          {c('studio.open')}
                        </Link>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
