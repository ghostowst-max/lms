'use client';

import { KeyboardEvent, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ConsoleHeader } from '@/components/console-header';
import { LimitesIa } from '@/components/limites-ia';
import { ICONS } from '@/components/sidebar-shell';
import { Alert, Button, Card } from '@/components/ui';
import { useLoad } from '@/lib/use-load';

interface Totaux {
  appels: number;
  erreurs: number;
  tokensEntree: number;
  tokensSortie: number;
  tokensCacheLus: number;
  tokensCacheEcrits: number;
  coutMicroUsd: number;
}
type Groupe = Totaux & { cle: string };
interface Rapport {
  mois: string;
  budgetMicroUsd: number;
  totaux: Totaux;
  jours: (Totaux & { jour: string })[];
  parFonction: Groupe[];
  parModele: Groupe[];
  parUtilisateur?: (Groupe & { nom: string | null; role: string | null })[];
  parEtablissement?: {
    id: string;
    nom: string;
    appels: number;
    erreurs: number;
    tokensEntree: number;
    tokensSortie: number;
    tokensCacheLus: number;
    coutMicroUsd: number;
    budgetMicroUsd: number;
  }[];
}

const moisCourant = () => new Date().toISOString().slice(0, 7);
const decaler = (m: string, n: number) => {
  const [a, mm] = m.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(a, mm - 1 + n, 1)).toISOString().slice(0, 7);
};

function useFormats() {
  const locale = useLocale();
  const nf = (o: Intl.NumberFormatOptions) => new Intl.NumberFormat(locale, o);
  return {
    dollars: (micro: number) =>
      nf({
        style: 'currency',
        currency: 'USD',
        currencyDisplay: 'narrowSymbol',
        minimumFractionDigits: 2,
        maximumFractionDigits: micro > 0 && micro < 10_000 ? 4 : 2,
      }).format(micro / 1_000_000),
    tokens: (n: number) => nf({ notation: 'compact', maximumFractionDigits: 1 }).format(n),
    entier: (n: number) => nf({}).format(n),
    pct: (x: number) => nf({ style: 'percent', maximumFractionDigits: 0 }).format(x),
    mois: (m: string) =>
      new Date(`${m}-01T00:00:00Z`).toLocaleDateString(locale, {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }),
    jour: (j: string, long = false) =>
      new Date(`${j}T00:00:00Z`).toLocaleDateString(locale, {
        weekday: long ? 'short' : undefined,
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
      }),
  };
}

/* ---------- Graphique jour par jour (barres ; coût = 1 série, tokens = entrée + sortie empilées) ---------- */
function Graphique({ jours, vue }: { jours: Rapport['jours']; vue: 'cout' | 'tokens' }) {
  const t = useTranslations('ia.usage');
  const f = useFormats();
  const [actif, setActif] = useState<number | null>(null);
  const W = 1000;
  const H = 240;
  const G = 76; // marge gauche (axe)
  const B = 26; // marge basse (dates)
  const ph = H - B - 12;
  const pw = W - G - 8;
  const val = (d: Rapport['jours'][number]) =>
    vue === 'cout' ? d.coutMicroUsd : d.tokensEntree + d.tokensSortie;
  const max = Math.max(...jours.map(val), 0);
  // Échelle « ronde » : 1, 2, 5 x 10^n, quatre graduations.
  const pas = (() => {
    if (max <= 0) return 1;
    const brut = max / 4;
    const p = 10 ** Math.floor(Math.log10(brut));
    return ([1, 2, 5, 10].find((k) => k * p >= brut) ?? 10) * p;
  })();
  const haut = pas * 4;
  const slot = pw / Math.max(1, jours.length);
  const bw = Math.max(3, Math.min(22, slot * 0.62));
  const y = (v: number) => 12 + ph - (ph * v) / haut;
  const etiquetteAxe = (v: number) => (vue === 'cout' ? f.dollars(v) : f.tokens(v));
  // Barre arrondie en haut seulement (ancrée à la ligne de base).
  const barre = (x: number, y0: number, h: number) => {
    if (h <= 0.5) return '';
    const r = Math.min(3, bw / 2, h);
    return `M${x},${y0}v${-(h - r)}q0,${-r} ${r},${-r}h${bw - 2 * r}q${r},0 ${r},${r}v${h - r}z`;
  };
  const d = actif !== null ? jours[actif] : null;

  const clavier = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const n = jours.length;
      setActif((i) => (i === null ? 0 : (i + (e.key === 'ArrowRight' ? 1 : n - 1)) % n));
    } else if (e.key === 'Escape') setActif(null);
  };

  return (
    <div className="relative">
      {vue === 'tokens' && (
        <div className="mb-2 flex justify-end gap-5 text-sm text-muted" aria-hidden="true">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: 'var(--serie-lecture)' }} />
            {t('input')}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: 'var(--serie-video)' }} />
            {t('output')}
          </span>
        </div>
      )}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full touch-none outline-none focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-primary"
        role="img"
        aria-label={t(vue === 'cout' ? 'chartCost' : 'chartTokens')}
        tabIndex={0}
        onKeyDown={clavier}
        onBlur={() => setActif(null)}
        onMouseLeave={() => setActif(null)}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const x = ((e.clientX - r.left) / r.width) * W - G;
          const i = Math.floor(x / slot);
          setActif(i >= 0 && i < jours.length ? i : null);
        }}
      >
        {[0, 1, 2, 3, 4].map((k) => (
          <g key={k}>
            <line
              x1={G}
              x2={W - 8}
              y1={y(pas * k)}
              y2={y(pas * k)}
              stroke="var(--color-border)"
              strokeDasharray={k ? '3 4' : undefined}
            />
            <text
              x={G - 8}
              y={y(pas * k) + 4}
              textAnchor="end"
              fontSize="12"
              fill="var(--color-muted)"
            >
              {etiquetteAxe(pas * k)}
            </text>
          </g>
        ))}
        {jours.map((j, i) => {
          const x = G + slot * i + (slot - bw) / 2;
          const base = y(0);
          const tous = Math.ceil(jours.length / 8);
          const hE = vue === 'cout' ? 0 : (ph * j.tokensEntree) / haut;
          const hS = vue === 'cout' ? 0 : (ph * j.tokensSortie) / haut;
          const hC = vue === 'cout' ? (ph * j.coutMicroUsd) / haut : 0;
          return (
            <g key={j.jour}>
              {actif === i && (
                <rect
                  x={G + slot * i}
                  y={12}
                  width={slot}
                  height={ph}
                  fill="var(--color-primary-soft)"
                  opacity=".55"
                />
              )}
              {vue === 'cout' ? (
                <path d={barre(x, base, hC)} fill="var(--serie-lecture)" />
              ) : (
                <>
                  {hE > 0.5 && (
                    <rect x={x} y={base - hE} width={bw} height={hE} fill="var(--serie-lecture)" />
                  )}
                  <path
                    d={barre(x, base - hE - (hE > 0.5 && hS > 0.5 ? 2 : 0), hS)}
                    fill="var(--serie-video)"
                  />
                </>
              )}
              {(i % tous === 0 || (i === jours.length - 1 && i % tous > tous / 2)) && (
                <text
                  x={G + slot * i + slot / 2}
                  y={H - 6}
                  textAnchor="middle"
                  fontSize="12"
                  fill="var(--color-muted)"
                >
                  {f.jour(j.jour)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {d && actif !== null && (
        <div
          role="status"
          className="pointer-events-none absolute top-2 z-10 min-w-48 rounded-xl border border-border bg-surface p-3 text-sm shadow-card"
          style={{
            left: `${Math.min(78, Math.max(2, ((G + slot * actif + slot / 2) / W) * 100 - 10))}%`,
          }}
        >
          <p className="mb-1.5 font-semibold capitalize text-text">{f.jour(d.jour, true)}</p>
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 text-body">
            <dt>{t('cost')}</dt>
            <dd className="text-end font-semibold tabular-nums text-text">
              {f.dollars(d.coutMicroUsd)}
            </dd>
            <dt className="flex items-center gap-1.5">
              <span className="size-2 rounded-sm" style={{ background: 'var(--serie-lecture)' }} />
              {t('input')}
            </dt>
            <dd className="text-end tabular-nums">{f.entier(d.tokensEntree)}</dd>
            <dt className="flex items-center gap-1.5">
              <span className="size-2 rounded-sm" style={{ background: 'var(--serie-video)' }} />
              {t('output')}
            </dt>
            <dd className="text-end tabular-nums">{f.entier(d.tokensSortie)}</dd>
            <dt>{t('calls')}</dt>
            <dd className="text-end tabular-nums">{f.entier(d.appels)}</dd>
          </dl>
        </div>
      )}
    </div>
  );
}

function Repartition({
  titre,
  lignes,
  total,
}: {
  titre: string;
  lignes: { cle: string; libelle: string; cout: number; appels: number }[];
  total: number;
}) {
  const t = useTranslations('ia.usage');
  const f = useFormats();
  return (
    <Card>
      <h3 className="mb-4 text-base">{titre}</h3>
      {!lignes.length && <p className="text-sm text-muted">{t('none')}</p>}
      <ul className="flex flex-col gap-3.5">
        {lignes.map((l) => (
          <li key={l.cle}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate font-medium text-text">{l.libelle}</span>
              <span className="shrink-0 tabular-nums text-muted">
                <span className="font-semibold text-text">{f.dollars(l.cout)}</span> ·{' '}
                {t('callsN', { n: l.appels })}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${total > 0 ? Math.max(2, (l.cout / total) * 100) : 0}%`,
                  background: 'var(--serie-lecture)',
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/**
 * Page « Consommation IA » dans le style de la page Usage de la console Claude : mois, totaux,
 * coût ou tokens jour par jour (survol = détail du jour), répartitions et tableau détaillé.
 * `portee` = un établissement (administrateur), toute la plateforme (super-administrateur) ou
 * les seuls appels de l'utilisateur connecté (« moi » : enseignant, jamais ceux des collègues).
 */
export function ConsoIa({ portee }: { portee: 'etablissement' | 'plateforme' | 'moi' }) {
  const t = useTranslations('ia.usage');
  const admin = useTranslations('superAdmin');
  const f = useFormats();
  const [mois, setMois] = useState(moisCourant());
  const [vue, setVue] = useState<'cout' | 'tokens'>('cout');
  const chemin =
    portee === 'plateforme'
      ? '/ia/plateforme/consommation'
      : portee === 'moi'
        ? '/ia/ma-consommation'
        : '/ia/consommation';
  const { data, loading, error, reload } = useLoad<Rapport>(`${chemin}?mois=${mois}`);
  const plateforme = portee === 'plateforme';
  const r = plateforme && (loading || error) ? null : data;
  const fonction = (k: string) =>
    ['CORRECTION', 'GENERATION', 'DIAGNOSTIC'].includes(k) ? t(`fn.${k}`) : k;
  const budgetTotal = useMemo(
    () =>
      r
        ? portee === 'plateforme'
          ? r.budgetMicroUsd * (r.parEtablissement?.length ?? 0)
          : r.budgetMicroUsd
        : 0,
    [r, portee],
  );

  const tot = r?.totaux;
  const cartes = tot
    ? [
        {
          l: t('totalCost'),
          v: f.dollars(tot.coutMicroUsd),
          s: budgetTotal ? t('ofBudget', { p: f.pct(tot.coutMicroUsd / budgetTotal) }) : '',
        },
        {
          l: t('input'),
          v: f.tokens(tot.tokensEntree),
          s: t('cacheRead', { n: f.tokens(tot.tokensCacheLus) }),
        },
        { l: t('output'), v: f.tokens(tot.tokensSortie), s: t('tokens') },
        {
          l: t('calls'),
          v: f.entier(tot.appels),
          s: tot.erreurs ? t('errors', { n: tot.erreurs }) : t('noErrors'),
        },
      ]
    : [];

  const navigationMois = (
    <div className="flex max-w-full items-center gap-1 rounded-full border border-border bg-surface p-1 text-text">
      <button
        type="button"
        className="btn btn-ghost btn-sm btn-icon"
        onClick={() => setMois((m) => decaler(m, -1))}
        aria-label={t('prev')}
      >
        ‹
      </button>
      <span className="min-w-36 text-center font-semibold capitalize" aria-live="polite">
        {f.mois(mois)}
      </span>
      <button
        type="button"
        className="btn btn-ghost btn-sm btn-icon"
        onClick={() => setMois((m) => decaler(m, 1))}
        disabled={mois >= moisCourant()}
        aria-label={t('next')}
      >
        ›
      </button>
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      {plateforme ? (
        <ConsoleHeader title={t('title')} intro={t('introPlatform')} icon={ICONS.sparkle}>
          {navigationMois}
        </ConsoleHeader>
      ) : (
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[clamp(28px,3.4vw,38px)] leading-tight text-text">
              {t(portee === 'moi' ? 'titleMe' : 'title')}
            </h1>
            <p className="mt-1 text-body">{t(portee === 'moi' ? 'introMe' : 'introSchool')}</p>
          </div>
          {navigationMois}
        </header>
      )}

      {portee !== 'plateforme' && (
        <Card>
          <LimitesIa />
        </Card>
      )}

      {error && (!plateforme || !loading) && (
        <div>
          <Alert kind="error">{t('loadError')}</Alert>
          {plateforme && (
            <Button variant="secondary" onClick={reload}>
              {admin('retry')}
            </Button>
          )}
        </div>
      )}
      {!r && (!error || (plateforme && loading)) && (
        <p role="status" className="text-muted">
          {t('loading')}
        </p>
      )}

      {r && (
        <>
          <section aria-label={t('summary')} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {cartes.map((c) => (
              <div key={c.l} className="card p-5">
                <p className={plateforme ? 'text-sm font-medium text-muted' : 'text-sm text-muted'}>
                  {c.l}
                </p>
                <p className="mt-1 text-[28px] font-bold leading-tight tabular-nums text-text">
                  {c.v}
                </p>
                <p className="mt-1 text-sm text-muted">{c.s}</p>
              </div>
            ))}
          </section>

          <Card>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg">{t(vue === 'cout' ? 'costPerDay' : 'tokensPerDay')}</h2>
              <div
                role="group"
                aria-label={t('view')}
                className="flex rounded-full border border-border bg-surface-2 p-1"
              >
                {(['cout', 'tokens'] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={vue === v}
                    onClick={() => setVue(v)}
                    className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                      vue === v ? 'bg-surface text-text shadow-card' : 'text-muted'
                    }`}
                  >
                    {t(v === 'cout' ? 'cost' : 'tokens')}
                  </button>
                ))}
              </div>
            </div>
            {tot && tot.appels === 0 ? (
              <p className="py-16 text-center text-muted">{t('empty')}</p>
            ) : (
              <Graphique jours={r.jours} vue={vue} />
            )}
            <p className="mt-2 text-xs text-muted">{t('chartHint')}</p>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Repartition
              titre={t('byFunction')}
              total={tot?.coutMicroUsd ?? 0}
              lignes={r.parFonction.map((g) => ({
                cle: g.cle,
                libelle: fonction(g.cle),
                cout: g.coutMicroUsd,
                appels: g.appels,
              }))}
            />
            <Repartition
              titre={t('byModel')}
              total={tot?.coutMicroUsd ?? 0}
              lignes={r.parModele.map((g) => ({
                cle: g.cle,
                libelle: g.cle,
                cout: g.coutMicroUsd,
                appels: g.appels,
              }))}
            />
          </div>

          {r.parEtablissement && (
            <Card padded={false}>
              <div
                className="overflow-x-auto"
                // Zone défilable focalisable au clavier (WCAG 2.1.1), comme le tableau commun.
                // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
                tabIndex={0}
                role="region"
                aria-label={t('bySchool')}
              >
                <table className="w-full text-sm">
                  <caption className="px-5 pb-2 pt-5 text-start text-lg font-semibold text-text">
                    {t('bySchool')}
                  </caption>
                  <thead>
                    <tr className="border-b border-border text-start text-muted">
                      <th scope="col" className="px-5 py-2.5 text-start font-semibold">
                        {t('school')}
                      </th>
                      <th scope="col" className="px-3 py-2.5 text-end font-semibold">
                        {t('calls')}
                      </th>
                      <th scope="col" className="px-3 py-2.5 text-end font-semibold">
                        {t('input')}
                      </th>
                      <th scope="col" className="px-3 py-2.5 text-end font-semibold">
                        {t('output')}
                      </th>
                      <th scope="col" className="px-3 py-2.5 text-end font-semibold">
                        {t('cost')}
                      </th>
                      <th scope="col" className="w-56 px-5 py-2.5 text-start font-semibold">
                        {t('budget')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.parEtablissement.map((e) => {
                      const part = e.budgetMicroUsd ? e.coutMicroUsd / e.budgetMicroUsd : 0;
                      return (
                        <tr key={e.id} className="border-b border-border last:border-0">
                          <th scope="row" className="px-5 py-3 text-start font-semibold text-text">
                            {e.nom}
                          </th>
                          <td className="px-3 py-3 text-end tabular-nums">
                            {f.entier(e.appels)}
                            {e.erreurs > 0 && (
                              <span className="ms-1 text-danger">
                                ({t('errors', { n: e.erreurs })})
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-end tabular-nums">
                            {f.tokens(e.tokensEntree)}
                          </td>
                          <td className="px-3 py-3 text-end tabular-nums">
                            {f.tokens(e.tokensSortie)}
                          </td>
                          <td className="px-3 py-3 text-end font-semibold tabular-nums text-text">
                            {f.dollars(e.coutMicroUsd)}
                          </td>
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                                <div
                                  className={`h-full rounded-full ${part >= 0.9 ? 'bg-danger' : ''}`}
                                  style={{
                                    width: `${Math.min(100, part * 100)}%`,
                                    background: part >= 0.9 ? undefined : 'var(--serie-lecture)',
                                  }}
                                />
                              </div>
                              <span className="w-10 text-end tabular-nums text-muted">
                                {f.pct(part)}
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {r.parUtilisateur && (
            <Repartition
              titre={t('byUser')}
              total={tot?.coutMicroUsd ?? 0}
              lignes={r.parUtilisateur.map((u) => ({
                cle: u.cle || 'inconnu',
                libelle: u.nom ?? t('unknownUser'),
                cout: u.coutMicroUsd,
                appels: u.appels,
              }))}
            />
          )}

          <details className="card p-5">
            <summary className="cursor-pointer font-semibold text-text">{t('dailyTable')}</summary>
            <div
              className="mt-4 overflow-x-auto"
              // Zone défilable focalisable au clavier (WCAG 2.1.1), comme le tableau commun.
              // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
              tabIndex={0}
              role="region"
              aria-label={t('dailyTable')}
            >
              <table className="w-full text-sm">
                <caption className="sr-only">{t('dailyTable')}</caption>
                <thead>
                  <tr className="border-b border-border text-muted">
                    <th scope="col" className="py-2 text-start font-semibold">
                      {t('day')}
                    </th>
                    <th scope="col" className="py-2 text-end font-semibold">
                      {t('calls')}
                    </th>
                    <th scope="col" className="py-2 text-end font-semibold">
                      {t('input')}
                    </th>
                    <th scope="col" className="py-2 text-end font-semibold">
                      {t('output')}
                    </th>
                    <th scope="col" className="py-2 text-end font-semibold">
                      {t('cost')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {r.jours
                    .filter((j) => j.appels > 0)
                    .map((j) => (
                      <tr key={j.jour} className="border-b border-border last:border-0">
                        <th scope="row" className="py-2 text-start font-medium">
                          {f.jour(j.jour, true)}
                        </th>
                        <td className="py-2 text-end tabular-nums">{f.entier(j.appels)}</td>
                        <td className="py-2 text-end tabular-nums">{f.entier(j.tokensEntree)}</td>
                        <td className="py-2 text-end tabular-nums">{f.entier(j.tokensSortie)}</td>
                        <td className="py-2 text-end tabular-nums">{f.dollars(j.coutMicroUsd)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </div>
  );
}
