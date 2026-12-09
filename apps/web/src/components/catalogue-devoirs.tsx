'use client';

import { useMemo } from 'react';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { Alert, Badge, Button, Icon, ICON_PATHS, Input, Select } from './ui';
import { Link } from '@/i18n/navigation';
import { BoutonStudio } from './studio-shell';
import { DevoirResume, etatDevoir, TON_DEVOIR } from '@/lib/devoirs';
import { bornesDates } from '@/lib/exercices';
import { useLoad } from '@/lib/use-load';

const ETATS = ['open', 'upcoming', 'closed'] as const;
const TRIS = ['proches', 'recents', 'titre'] as const;
const PAR_PAGE = 12;
const normaliser = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export function CatalogueDevoirs({ peutCreer }: { peutCreer: boolean }) {
  const t = useTranslations('devoirs');
  const lib = useTranslations('devoirs.library');
  const commun = useTranslations('common');
  const p = useTranslations('cours.library');
  const locale = useLocale();
  const format = useFormatter();
  const params = useSearchParams();
  const { data, error } = useLoad<DevoirResume[]>('/devoirs');
  const collator = useMemo(
    () => new Intl.Collator(locale, { numeric: true, sensitivity: 'base' }),
    [locale],
  );
  const q = params.get('q') ?? '';
  const requete = normaliser(q);
  const statut = ETATS.find((v) => v === params.get('statut')) ?? '';
  const classe = params.get('classe') ?? '';
  const matiere = params.get('matiere') ?? '';
  const niveau = params.get('niveau') ?? '';
  const depuis = params.get('depuis') ?? '';
  const jusqua = params.get('jusqua') ?? '';
  const tri = TRIS.find((v) => v === params.get('tri')) ?? 'recents';
  const dateInvalide = Boolean(depuis && jusqua && depuis > jusqua);
  const filtre = Boolean(
    q || statut || classe || matiere || niveau || depuis || jusqua || tri !== 'recents',
  );
  const dates = new URLSearchParams({ depuis, jusqua });
  bornesDates(dates);
  const debut = dates.get('depuis') ?? '';
  const fin = dates.get('avant') ?? '';

  const options = useMemo(() => {
    const classes = new Map<string, string>();
    const niveaux = new Map<string, string>();
    const matieres = new Map<string, string>();
    for (const d of data ?? []) {
      classes.set(d.classeId, d.classe.nom);
      niveaux.set(d.classe.niveau.id, d.classe.niveau.nom);
      matieres.set(d.matiereId, d.matiere.nom);
    }
    const parNom = (a: [string, string], b: [string, string]) => collator.compare(a[1], b[1]);
    return {
      classes: [...classes].sort(parNom),
      niveaux: [...niveaux].sort(parNom),
      matieres: [...matieres].sort(parNom),
    };
  }, [data, collator]);

  const resultats = useMemo(() => {
    if (dateInvalide) return [];
    const maintenant = Date.now();
    return (data ?? [])
      .filter(
        (d) =>
          (!statut || etatDevoir(d, maintenant) === statut) &&
          (!classe || d.classeId === classe) &&
          (!matiere || d.matiereId === matiere) &&
          (!niveau || d.classe.niveau.id === niveau) &&
          (!debut || Date.parse(d.fermeLe) >= Date.parse(debut)) &&
          (!fin || Date.parse(d.fermeLe) < Date.parse(fin)) &&
          (!requete ||
            normaliser([d.titre, d.consigne, d.classe.nom, d.matiere.nom].join(' ')).includes(
              requete,
            )),
      )
      .sort((a, b) => {
        const ecart = Date.parse(b.fermeLe) - Date.parse(a.fermeLe);
        if (tri === 'titre') return collator.compare(a.titre, b.titre) || ecart;
        return (tri === 'proches' ? -ecart : ecart) || collator.compare(a.titre, b.titre);
      });
  }, [data, dateInvalide, statut, classe, matiere, niveau, debut, fin, requete, tri, collator]);

  const pages = Math.max(1, Math.ceil(resultats.length / PAR_PAGE));
  const page = Math.min(pages, Math.max(1, Number.parseInt(params.get('page') ?? '1', 10) || 1));
  const premiers = (page - 1) * PAR_PAGE;
  const visibles = resultats.slice(premiers, premiers + PAR_PAGE);
  const retour = params.toString();

  function changer(cle: string, valeur: string) {
    const url = new URL(window.location.href);
    if (cle !== 'page') url.searchParams.delete('page');
    if (valeur) url.searchParams.set(cle, valeur);
    else url.searchParams.delete(cle);
    window.history.replaceState(null, '', url);
    if (cle === 'page') {
      const titre = document.getElementById('devoirs-resultats');
      titre?.focus({ preventScroll: true });
      titre?.scrollIntoView({ block: 'start' });
    }
  }

  return (
    <>
      <header className="mb-6 grid overflow-hidden rounded-3xl border border-[#efdbc9] bg-[#fff4e8] sm:grid-cols-[minmax(0,1fr)_34%]">
        <div className="min-w-0 p-5 sm:p-7">
          <h1 className="text-[clamp(1.6rem,2.6vw,2.3rem)] leading-tight text-[#3c261d]">
            {t('title')}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#63463a] sm:text-base">
            {lib('intro')}
          </p>
          {peutCreer && (
            <Link
              href="/devoirs/nouveau"
              className="btn btn-primary mt-4 [--gradient-primary:linear-gradient(130deg,#98472f,#73311e)] [--shadow-primary:0_6px_16px_#843b2633]"
            >
              <Icon d={ICON_PATHS.plus} size={18} />
              {t('new')}
            </Link>
          )}
        </div>
        <div className="relative h-28 bg-[#ac613f] sm:h-auto">
          <Image
            src="/devoirs-papeterie.webp"
            alt=""
            fill
            sizes="(min-width: 640px) 34vw, 100vw"
            className="object-cover object-[center_52%]"
          />
        </div>
      </header>
      <section className="card p-4 sm:p-5" aria-label={p('filters')}>
        <div className="grid gap-x-4 sm:grid-cols-2 xl:grid-cols-4 [&>div]:min-w-0">
          <Input
            type="search"
            label={p('search')}
            placeholder={lib('placeholder')}
            value={q}
            maxLength={150}
            onChange={(e) => changer('q', e.target.value)}
          />
          <Select
            label={t('status')}
            value={statut}
            onChange={(e) => changer('statut', e.target.value)}
          >
            <option value="">{p('all')}</option>
            {ETATS.map((v) => (
              <option key={v} value={v}>
                {t(`state.${v}`)}
              </option>
            ))}
          </Select>
          <Select
            label={lib('class')}
            value={classe}
            onChange={(e) => changer('classe', e.target.value)}
          >
            <option value="">{p('all')}</option>
            {options.classes.map(([id, nom]) => (
              <option key={id} value={id}>
                {nom}
              </option>
            ))}
          </Select>
          <Select
            label={commun('subject')}
            value={matiere}
            onChange={(e) => changer('matiere', e.target.value)}
          >
            <option value="">{p('all')}</option>
            {options.matieres.map(([id, nom]) => (
              <option key={id} value={id}>
                {nom}
              </option>
            ))}
          </Select>
          <Select
            label={commun('level')}
            value={niveau}
            onChange={(e) => changer('niveau', e.target.value)}
          >
            <option value="">{p('all')}</option>
            {options.niveaux.map(([id, nom]) => (
              <option key={id} value={id}>
                {nom}
              </option>
            ))}
          </Select>
          <Input
            label={lib('from')}
            type="date"
            value={depuis}
            onChange={(e) => changer('depuis', e.target.value)}
          />
          <Input
            label={lib('until')}
            type="date"
            value={jusqua}
            onChange={(e) => changer('jusqua', e.target.value)}
            error={dateInvalide ? p('invalidDates') : undefined}
          />
          <Select
            label={p('sort')}
            value={tri}
            onChange={(e) => changer('tri', e.target.value === 'recents' ? '' : e.target.value)}
          >
            {TRIS.map((v) => (
              <option key={v} value={v}>
                {lib(`sorts.${v}`)}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex justify-end border-t border-border pt-2">
          <Button
            variant="ghost"
            disabled={!filtre}
            onClick={() => window.history.replaceState(null, '', window.location.pathname)}
          >
            {p('reset')}
          </Button>
        </div>
      </section>
      {error ? (
        <div className="mt-5">
          <Alert kind="error">{commun('genericError')}</Alert>
        </div>
      ) : (
        <section className="mt-6" aria-labelledby="devoirs-resultats">
          <h2 id="devoirs-resultats" tabIndex={-1} className="mb-3 scroll-mt-4 text-xl">
            {p('results')}
          </h2>
          {!data ? (
            <p role="status" className="text-muted">
              {commun('loading')}
            </p>
          ) : (
            <>
              <p className="mb-4 text-sm text-muted" role="status">
                {p('count', { count: resultats.length })}
              </p>
              {!visibles.length && !dateInvalide && (
                <p className="card p-6 text-body">{filtre ? p('noResults') : t('empty')}</p>
              )}
              <ul className="grid gap-3">
                {visibles.map((d) => {
                  const etat = etatDevoir(d);
                  return (
                    <li
                      key={d.id}
                      className="card grid min-w-0 grid-cols-[4.25rem_minmax(0,1fr)] items-start gap-3 px-4 py-3 transition-colors hover:border-[#ba7a5c] sm:grid-cols-[4.75rem_minmax(0,1fr)_auto] sm:items-center sm:gap-5 sm:px-5"
                    >
                      <time
                        dateTime={d.fermeLe}
                        aria-hidden="true"
                        className="flex min-h-[4.25rem] flex-col items-center justify-center rounded-xl bg-[#fbeadd] px-1 py-2 text-center text-[#763b29]"
                      >
                        <span className="font-display text-2xl font-extrabold leading-none">
                          {format.dateTime(new Date(d.fermeLe), { day: 'numeric' })}
                        </span>
                        <span className="mt-1 text-xs font-semibold">
                          {format.dateTime(new Date(d.fermeLe), { month: 'short' })}
                        </span>
                      </time>
                      <div className="min-w-0 space-y-1">
                        <p className="flex flex-wrap gap-x-2 text-xs font-bold text-muted">
                          <span>{d.matiere.nom}</span>
                          <span>{d.classe.nom}</span>
                          <span>{d.classe.niveau.nom}</span>
                        </p>
                        <h3 className="break-words text-lg font-bold leading-snug text-text">
                          {d.titre}
                        </h3>
                        {d.consigne && (
                          <p className="line-clamp-2 break-words text-sm text-body">{d.consigne}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-muted sm:text-sm">
                          <Badge tone={TON_DEVOIR[etat]}>{t(`state.${etat}`)}</Badge>
                          <p>{lib('count', { count: d.nbExercices, points: d.totalPoints })}</p>
                          <p>
                            {t('fields.closes')} ·{' '}
                            <time dateTime={d.fermeLe}>
                              {format.dateTime(new Date(d.fermeLe), {
                                dateStyle: 'medium',
                                timeStyle: 'short',
                              })}
                            </time>
                          </p>
                        </div>
                      </div>
                      <div className="col-span-2 flex flex-wrap gap-2 border-t border-border pt-3 sm:col-span-1 sm:justify-end sm:border-0 sm:pt-0">
                        <Link
                          href={`/devoirs/${d.id}${retour ? `?retour=${encodeURIComponent(retour)}` : ''}`}
                          aria-label={lib('detailsFor', { title: d.titre })}
                          className="btn btn-secondary btn-sm"
                        >
                          {lib('details')}
                        </Link>
                        <BoutonStudio
                          href={`/devoirs/${d.id}/studio${retour ? `?retour=${encodeURIComponent(retour)}` : ''}`}
                          titre={d.titre}
                          compact
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
              {pages > 1 && (
                <nav
                  className="mt-5 flex flex-wrap items-center justify-between gap-2"
                  aria-label={p('pagination')}
                >
                  <span className="text-sm text-muted" aria-live="polite">
                    {p('page', { page, pages })}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={page === 1}
                      onClick={() => changer('page', String(page - 1))}
                    >
                      {p('previous')}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={page === pages}
                      onClick={() => changer('page', String(page + 1))}
                    >
                      {p('next')}
                    </Button>
                  </div>
                </nav>
              )}
            </>
          )}
        </section>
      )}
    </>
  );
}
