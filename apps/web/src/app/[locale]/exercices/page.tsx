'use client';

import { FormEvent, Suspense, useState } from 'react';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { DIFFICULTES } from '@lms/shared';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { ParcoursExercices } from '@/components/parcours-exercices';
import { BoutonStudio } from '@/components/studio-shell';
import { Alert, Badge, Button, Icon, ICON_PATHS, Input, Select, useToast } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { bornesDates, ExerciceRow, Ref, TYPES_EXERCICE } from '@/lib/exercices';
import { useLoad } from '@/lib/use-load';

const PAR_PAGE = 12;
const STATUTS = ['BROUILLON', 'PUBLIE', 'ARCHIVE'] as const;
const TRIS = ['recent', 'ancien', 'titre'] as const;
const FILTRES = [
  'q',
  'tags',
  'matiereId',
  'leconId',
  'tout',
  'niveauId',
  'type',
  'difficulte',
  'statut',
  'entrainement',
  'mine',
  'depuis',
  'jusqua',
  'tri',
] as const;
const TON = { BROUILLON: 'warning', PUBLIE: 'success', ARCHIVE: 'neutral' } as const;

function Content() {
  const t = useTranslations('exercices');
  const c = useTranslations('common');
  const lib = useTranslations('exercices.library');
  const cours = useTranslations('cours.library');
  const { user } = useAuth();
  const params = useSearchParams();
  const matieres = useLoad<Ref[]>('/matieres');
  const niveaux = useLoad<Ref[]>('/niveaux');
  const peutEcrire = user?.role === 'ENSEIGNANT' || user?.role === 'ADMINISTRATEUR';
  const [datesInvalides, setDatesInvalides] = useState(false);
  const actifs = new URLSearchParams();
  for (const cle of FILTRES) {
    const v = params.get(cle);
    if (v) actifs.set(cle, v);
  }
  const recherche = [
    'q',
    'tags',
    'type',
    'difficulte',
    'statut',
    'entrainement',
    'mine',
    'depuis',
    'jusqua',
  ].some((k) => actifs.has(k));
  const page = Math.max(1, Math.min(1000000, Number.parseInt(params.get('page') ?? '1', 10) || 1));
  const requete = new URLSearchParams(actifs);
  requete.delete('tout');
  requete.set('page', String(page));
  requete.set('limit', String(PAR_PAGE));
  bornesDates(requete);

  function chercher(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const donnees = new FormData(event.currentTarget);
    if (
      String(donnees.get('depuis')) &&
      String(donnees.get('jusqua')) &&
      String(donnees.get('depuis')) > String(donnees.get('jusqua'))
    ) {
      setDatesInvalides(true);
      return;
    }
    setDatesInvalides(false);
    const valeurs = new URLSearchParams();
    for (const cle of FILTRES) {
      const v = String(donnees.get(cle) ?? '').trim();
      if (v && (cle !== 'tri' || v !== 'recent')) valeurs.set(cle, v);
    }
    window.history.replaceState(null, '', `?${valeurs.toString()}`);
  }

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-5 rounded-3xl border border-[#d7e8f4] bg-gradient-to-br from-[#f2f9ff] to-[#e6f5f3] px-5 py-5 sm:px-7">
        <div className="flex min-w-0 items-start gap-3 sm:gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#19334e] text-[#d0f4f1] sm:size-14">
            <Icon d={ICON_PATHS.puzzle} size={25} />
          </span>
          <div className="min-w-0">
            <h1 className="text-[clamp(1.6rem,2.6vw,2.3rem)] leading-tight text-[#19334e]">
              {t('title')}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#3e5b6d] sm:text-base">
              {lib('intro')}
            </p>
          </div>
        </div>
        {peutEcrire && (
          <Link href="/exercices/nouveau" className="btn btn-primary">
            <Icon d={ICON_PATHS.plus} size={18} />
            {t('new')}
          </Link>
        )}
      </header>
      <ParcoursExercices
        matiereId={actifs.get('matiereId') ?? ''}
        leconId={actifs.get('leconId') ?? ''}
      />
      {(actifs.get('leconId') || actifs.get('tout') || recherche) && (
        <>
          <details className="mt-6" open={recherche}>
            <summary className="cursor-pointer font-semibold text-primary">
              {lib('advanced')}
            </summary>
            <form
              key={actifs.toString()}
              onSubmit={chercher}
              role="search"
              aria-label={t('search')}
              className="card border-s-4 border-s-[#659bb9] p-4 sm:p-5"
            >
              <input type="hidden" name="leconId" defaultValue={actifs.get('leconId') ?? ''} />
              <input type="hidden" name="tout" defaultValue={actifs.get('tout') ?? ''} />
              <div className="grid gap-x-4 sm:grid-cols-2 xl:grid-cols-4 [&>div]:min-w-0">
                <Input
                  type="search"
                  className="field"
                  name="q"
                  label={t('fields.text')}
                  maxLength={100}
                  defaultValue={actifs.get('q') ?? ''}
                />
                <Input
                  name="tags"
                  label={t('fields.tags')}
                  placeholder={lib('tagsPlaceholder')}
                  maxLength={400}
                  defaultValue={actifs.get('tags') ?? ''}
                />
                <Select
                  name="statut"
                  label={t('fields.status')}
                  defaultValue={actifs.get('statut') ?? ''}
                >
                  <option value="">{t('all')}</option>
                  {STATUTS.map((x) => (
                    <option key={x} value={x}>
                      {t(`statuses.${x}`)}
                    </option>
                  ))}
                </Select>
                <Select
                  name="type"
                  label={t('fields.type')}
                  defaultValue={actifs.get('type') ?? ''}
                >
                  <option value="">{t('all')}</option>
                  {TYPES_EXERCICE.map((x) => (
                    <option key={x} value={x}>
                      {t(`types.${x}`)}
                    </option>
                  ))}
                </Select>
                <Select
                  key={`matieres-${matieres.data?.length}`}
                  name="matiereId"
                  label={c('subject')}
                  defaultValue={actifs.get('matiereId') ?? ''}
                >
                  <option value="">{t('all')}</option>
                  {(matieres.data ?? []).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nom}
                    </option>
                  ))}
                </Select>
                <Select
                  key={`niveaux-${niveaux.data?.length}`}
                  name="niveauId"
                  label={c('level')}
                  defaultValue={actifs.get('niveauId') ?? ''}
                >
                  <option value="">{t('all')}</option>
                  {(niveaux.data ?? []).map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.nom}
                    </option>
                  ))}
                </Select>
                <Select
                  name="difficulte"
                  label={t('fields.difficulty')}
                  defaultValue={actifs.get('difficulte') ?? ''}
                >
                  <option value="">{t('all')}</option>
                  {DIFFICULTES.map((x) => (
                    <option key={x} value={x}>
                      {t(`difficulties.${x}`)}
                    </option>
                  ))}
                </Select>
                <Select
                  name="entrainement"
                  label={lib('availability')}
                  defaultValue={actifs.get('entrainement') ?? ''}
                >
                  <option value="">{t('all')}</option>
                  <option value="true">{t('practice')}</option>
                  <option value="false">{lib('notPractice')}</option>
                </Select>
                <Input
                  name="depuis"
                  type="date"
                  label={cours('from')}
                  defaultValue={actifs.get('depuis') ?? ''}
                />
                <Input
                  name="jusqua"
                  type="date"
                  label={cours('until')}
                  error={datesInvalides ? cours('invalidDates') : undefined}
                  defaultValue={actifs.get('jusqua') ?? ''}
                />
                <Select
                  name="tri"
                  label={cours('sort')}
                  defaultValue={actifs.get('tri') ?? 'recent'}
                >
                  {TRIS.map((x) => (
                    <option key={x} value={x}>
                      {cours(`sorts.${x}`)}
                    </option>
                  ))}
                </Select>
                {peutEcrire && (
                  <label className="choice mb-4 self-end">
                    <input
                      type="checkbox"
                      name="mine"
                      value="true"
                      defaultChecked={actifs.get('mine') === 'true'}
                    />
                    <span>{lib('mine')}</span>
                  </label>
                )}
              </div>
              <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                <Button type="submit" variant="secondary">
                  <Icon d={ICON_PATHS.search} size={18} />
                  {t('searchButton')}
                </Button>
                <Button
                  variant="ghost"
                  type="reset"
                  onClick={() => {
                    setDatesInvalides(false);
                    window.history.replaceState(null, '', window.location.pathname);
                  }}
                >
                  {cours('reset')}
                </Button>
              </div>
            </form>
          </details>
          <Resultats key={requete.toString()} requete={requete.toString()} page={page} />
        </>
      )}
    </>
  );
}

function Resultats({ requete, page }: { requete: string; page: number }) {
  const t = useTranslations('exercices');
  const g = useTranslations('exercices.generation');
  const lib = useTranslations('exercices.library');
  const c = useTranslations('common');
  const p = useTranslations('cours.library');
  const format = useFormatter();
  const toast = useToast();
  const { user } = useAuth();
  const retour = useSearchParams().toString();
  const liste = useLoad<{ items: ExerciceRow[]; total: number }>(`/exercices?${requete}`);
  const [enCours, setEnCours] = useState<string | null>(null);
  const pages = Math.max(1, Math.ceil((liste.data?.total ?? 0) / PAR_PAGE));

  function aller(numero: number) {
    const url = new URL(window.location.href);
    if (numero === 1) url.searchParams.delete('page');
    else url.searchParams.set('page', String(numero));
    window.history.replaceState(null, '', url);
    const titre = document.getElementById('resultats-exercices');
    titre?.focus({ preventScroll: true });
    titre?.scrollIntoView({ block: 'start' });
  }

  async function changer(e: ExerciceRow, action: 'publier' | 'archiver', entrainement?: boolean) {
    if (enCours) return;
    setEnCours(e.id);
    try {
      await api(`/exercices/${e.id}/${action}`, {
        method: 'POST',
        body: action === 'publier' ? { entrainement } : undefined,
      });
      if (action === 'publier') toast('success', t('published'));
      liste.reload();
    } catch {
      toast('error', c('genericError'));
    } finally {
      setEnCours(null);
    }
  }

  if (liste.error)
    return (
      <div className="mt-5">
        <Alert kind="error">{c('genericError')}</Alert>
      </div>
    );
  if (!liste.data)
    return (
      <p role="status" className="mt-5 text-muted">
        {c('loading')}
      </p>
    );
  const { items, total } = liste.data;
  return (
    <section className="mt-6" aria-labelledby="resultats-exercices">
      <h2 id="resultats-exercices" tabIndex={-1} className="mb-2 text-xl">
        {p('results')}
      </h2>
      <p className="mb-4 text-sm text-muted" role="status">
        {p('count', { count: total })}
      </p>
      {items.length === 0 && (
        <p className="card p-6 text-body">{total ? lib('pageEmpty') : lib('noResults')}</p>
      )}
      <ul className="grid gap-4 lg:grid-cols-2">
        {items.map((e) => {
          const modifiable =
            user?.role === 'ADMINISTRATEUR' ||
            (user?.role === 'ENSEIGNANT' && e.auteurId === user.id);
          return (
            <li
              key={e.id}
              className="card flex min-w-0 flex-col overflow-hidden p-4 transition-colors hover:border-[#659bb9] sm:p-5"
            >
              <div className="grid grid-cols-[minmax(0,1fr)_6rem] items-start gap-3 sm:grid-cols-[minmax(0,1fr)_8rem]">
                <div className="min-w-0">
                  <p className="mb-1 flex flex-wrap gap-x-2 text-xs font-bold text-muted">
                    <span>{e.matiere?.nom}</span>
                    <span>{e.niveau?.nom}</span>
                  </p>
                  <h3 className="break-words text-lg leading-snug">{e.titre}</h3>
                  <p className="mt-1.5 text-sm font-semibold text-primary">
                    {t(`types.${e.type}`)}
                  </p>
                </div>
                <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl bg-[#e9f4f9] text-[#2f5b79]">
                  {e.modele ? (
                    <Image
                      src={`/modeles-exercices/${e.modele}.webp`}
                      alt={g(`models.${e.modele}.name`)}
                      fill
                      sizes="(min-width: 640px) 128px, 96px"
                      className="object-cover"
                    />
                  ) : (
                    <Icon d={ICON_PATHS.puzzle} size={32} />
                  )}
                </div>
              </div>
              <div className="my-3 flex flex-wrap gap-1.5">
                <Badge tone={TON[e.statut]}>{t(`statuses.${e.statut}`)}</Badge>
                {e.entrainement && <Badge tone="accent">{t('practice')}</Badge>}
              </div>
              <div className="flex flex-1 flex-col">
                <p className="text-sm text-muted">
                  {t(`difficulties.${e.difficulte}`)} ·{' '}
                  {p('updated', {
                    date: format.dateTime(new Date(e.updatedAt), { dateStyle: 'medium' }),
                  })}
                </p>
                {e.tags.length > 0 && (
                  <ul className="mt-2 flex flex-wrap gap-1" aria-label={t('fields.tags')}>
                    {e.tags.slice(0, 4).map((tag) => (
                      <li key={tag}>
                        <Badge tone="neutral">{tag}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-auto flex flex-wrap items-start gap-2 pt-4">
                  <Link
                    href={`/exercices/${e.id}${retour ? `?retour=${encodeURIComponent(retour)}` : ''}`}
                    className="btn btn-primary btn-sm"
                    aria-label={lib('detailsFor', { title: e.titre })}
                  >
                    {lib('details')}
                  </Link>
                  <BoutonStudio
                    href={`/exercices/${e.id}/studio${retour ? `?retour=${encodeURIComponent(retour)}` : ''}`}
                    titre={e.titre}
                    compact
                  />
                  {modifiable && e.statut === 'BROUILLON' && (
                    <details className="grow-0 text-sm">
                      <summary className="btn btn-secondary btn-sm cursor-pointer">
                        {c('actions')}
                      </summary>
                      <div className="mt-2 flex flex-col items-start gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={enCours !== null}
                          onClick={() => void changer(e, 'publier', false)}
                        >
                          {t('publish')}
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={enCours !== null}
                          onClick={() => void changer(e, 'publier', true)}
                        >
                          {t('publishPractice')}
                        </Button>
                      </div>
                    </details>
                  )}
                  {modifiable && e.statut === 'PUBLIE' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={enCours !== null}
                      onClick={() => void changer(e, 'archiver')}
                    >
                      {t('archive')}
                    </Button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {(pages > 1 || page > 1) && (
        <nav
          aria-label={p('pagination')}
          className="mt-6 flex flex-wrap items-center justify-between gap-3"
        >
          <span className="text-sm text-muted">{p('page', { page, pages })}</span>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={page <= 1}
              variant="secondary"
              size="sm"
              onClick={() => aller(Math.min(pages, page - 1))}
            >
              {p('previous')}
            </Button>
            <Button
              disabled={page >= pages}
              variant="secondary"
              size="sm"
              onClick={() => aller(page + 1)}
            >
              {p('next')}
            </Button>
          </div>
        </nav>
      )}
    </section>
  );
}

export default function ExercicesPage() {
  const c = useTranslations('common');
  return (
    <RequireAuth roles={['ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <AppShell>
        <Suspense fallback={<p role="status">{c('loading')}</p>}>
          <Content />
        </Suspense>
      </AppShell>
    </RequireAuth>
  );
}
