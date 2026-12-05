'use client';

import { ReactNode, useId, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import {
  Avatar,
  Comparaison,
  Competence,
  couleurTaux,
  JourCalendrier,
  MaitriseCompetence,
  NiveauCompetence,
  NiveauRisque,
  pct,
  PointSemaine,
  RaisonRisque,
  RepartitionNotes,
  Risque,
  SensTendance,
  sur20,
  TempsMatiere,
  useDuree,
} from './stats';

/* Couleurs d'état (toujours accompagnées d'un libellé écrit : jamais la couleur seule). */
export const TEINTE_COMPETENCE: Record<
  NiveauCompetence,
  { fond: string; texte: string; barre: string }
> = {
  ACQUIS: { fond: '#dcfce7', texte: '#14532d', barre: '#16a34a' },
  EN_COURS: { fond: '#fef3c7', texte: '#78350f', barre: '#d97706' },
  NON_ACQUIS: { fond: '#fee2e2', texte: '#7f1d1d', barre: '#dc2626' },
};
const TEINTE_RISQUE: Record<NiveauRisque, { fond: string; texte: string }> = {
  ELEVE: { fond: 'var(--color-danger-bg)', texte: 'var(--color-danger)' },
  MOYEN: { fond: 'var(--color-warning-bg)', texte: 'var(--color-warning)' },
  FAIBLE: { fond: 'var(--color-success-bg)', texte: 'var(--color-success)' },
};
/** Échelle séquentielle (une teinte, du clair au foncé) du calendrier de régularité. */
const ECHELLE = ['var(--color-surface-2)', '#ddd6fe', '#a78bfa', '#7c3aed', '#4c1d95'];

function Carte({
  titre,
  sous,
  droite,
  children,
}: {
  titre: string;
  sous?: ReactNode;
  droite?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="card flex flex-col gap-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id={id} className="font-display text-lg font-bold text-text">
            {titre}
          </h2>
          {sous && <p className="text-sm text-muted">{sous}</p>}
        </div>
        {droite}
      </div>
      {children}
    </section>
  );
}

/* ---------------------------------------------------------------- tendance */

export function PuceTendance({ sens }: { sens: SensTendance | null }) {
  const t = useTranslations('stats.adv');
  if (!sens) return <span className="text-xs font-semibold text-muted">{t('trend.none')}</span>;
  const s = {
    HAUSSE: { c: 'bg-success-bg text-success', i: '▲' },
    BAISSE: { c: 'bg-danger-bg text-danger', i: '▼' },
    STABLE: { c: 'bg-surface-2 text-body', i: '=' },
  }[sens];
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold ${s.c}`}
    >
      <span aria-hidden="true">{s.i}</span>
      {t(`trend.${sens}`)}
    </span>
  );
}

/* ---------------------------------------------------------------- 2. évolution */

export function CourbeEvolution({
  points,
  classe,
  sens,
  titre,
}: {
  points: PointSemaine[];
  /** Moyenne de la classe (pointillés) ; absente sur la vue de classe. */
  classe?: PointSemaine[];
  sens: SensTendance | null;
  titre: string;
}) {
  const t = useTranslations('stats.adv');
  const locale = useLocale();
  const [survol, setSurvol] = useState<number | null>(null);
  const L = 600;
  const H = 200;
  const G = 40; // marge gauche (graduations)
  const n = points.length;
  const x = (i: number) => G + (n <= 1 ? 0 : (i / (n - 1)) * (L - G - 12));
  const y = (v: number) => 12 + (1 - v) * (H - 32);
  const trace = (ps: PointSemaine[]) => {
    const segments: string[] = [];
    let cur = '';
    ps.forEach((p, i) => {
      if (p.reussite === null) {
        if (cur) segments.push(cur);
        cur = '';
      } else cur += `${cur ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.reussite).toFixed(1)}`;
    });
    if (cur) segments.push(cur);
    return segments;
  };
  const semaine = (iso: string, long = false) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale, {
      timeZone: 'UTC',
      day: 'numeric',
      month: long ? 'long' : 'numeric',
    });
  const vide = points.every((p) => p.reussite === null);
  return (
    <Carte titre={titre} sous={t('evolution.hint')} droite={<PuceTendance sens={sens} />}>
      <div className="flex flex-wrap gap-4 text-sm text-body">
        <span className="inline-flex items-center gap-2">
          <svg width="22" height="8" aria-hidden="true">
            <line x1="0" y1="4" x2="22" y2="4" stroke="var(--color-primary)" strokeWidth="2.5" />
          </svg>
          {classe ? t('evolution.student') : t('evolution.class')}
        </span>
        {classe && (
          <span className="inline-flex items-center gap-2">
            <svg width="22" height="8" aria-hidden="true">
              <line
                x1="0"
                y1="4"
                x2="22"
                y2="4"
                stroke="var(--color-muted)"
                strokeWidth="2"
                strokeDasharray="4 3"
              />
            </svg>
            {t('evolution.class')}
          </span>
        )}
      </div>
      <div className="relative" onMouseLeave={() => setSurvol(null)}>
        <svg viewBox={`0 0 ${L} ${H}`} className="h-auto w-full" aria-hidden="true">
          {[0, 0.5, 1].map((v) => (
            <g key={v}>
              <line
                x1={G}
                x2={L - 8}
                y1={y(v)}
                y2={y(v)}
                stroke="var(--color-border)"
                strokeWidth="1"
                opacity={v === 0 ? 1 : 0.6}
              />
              <text x={G - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--color-muted)">
                {Math.round(v * 100)} %
              </text>
            </g>
          ))}
          {points.map((p, i) =>
            i % 2 === 0 || n <= 6 ? (
              <text
                key={p.semaine}
                x={x(i)}
                y={H - 4}
                textAnchor="middle"
                fontSize="11"
                fill="var(--color-muted)"
              >
                {semaine(p.semaine)}
              </text>
            ) : null,
          )}
          {survol !== null && (
            <line
              x1={x(survol)}
              x2={x(survol)}
              y1={8}
              y2={H - 20}
              stroke="var(--color-border)"
              strokeWidth="1.5"
            />
          )}
          {classe &&
            trace(classe).map((d, i) => (
              <path
                key={`c${i}`}
                d={d}
                fill="none"
                stroke="var(--color-muted)"
                strokeWidth="2"
                strokeDasharray="5 4"
              />
            ))}
          {trace(points).map((d, i) => (
            <path
              key={`e${i}`}
              d={d}
              fill="none"
              stroke="var(--color-primary)"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          ))}
          {points.map((p, i) =>
            p.reussite === null ? null : (
              <circle
                key={p.semaine}
                cx={x(i)}
                cy={y(p.reussite)}
                r={survol === i ? 5.5 : 4}
                fill="var(--color-primary)"
                stroke="var(--color-surface)"
                strokeWidth="2"
              />
            ),
          )}
        </svg>
        {/* zones de survol (plus larges que les points) */}
        <div className="absolute inset-0 flex" style={{ paddingInlineStart: `${(G / L) * 100}%` }}>
          {points.map((p, i) => (
            <div key={p.semaine} className="h-full flex-1" onMouseEnter={() => setSurvol(i)} />
          ))}
        </div>
        {survol !== null && points[survol] && (
          <div
            className={`pointer-events-none absolute top-0 z-10 w-max min-w-[12rem] rounded-xl border border-border bg-surface p-3 text-sm shadow-card ${
              survol > n / 2 ? 'end-0' : 'start-12'
            }`}
          >
            <p className="mb-1 font-bold text-text">
              {t('evolution.week', { date: semaine(points[survol].semaine, true) })}
            </p>
            <p className="text-body">
              {classe ? t('evolution.student') : t('evolution.class')} :{' '}
              <strong className="text-text">{pct(points[survol].reussite)}</strong> (
              {t('evolution.answers', { n: points[survol].reponses })})
            </p>
            {classe?.[survol] && (
              <p className="text-body">
                {t('evolution.class')} :{' '}
                <strong className="text-text">{pct(classe[survol].reussite)}</strong>
              </p>
            )}
            {points[survol].note20 !== null && (
              <p className="text-body">
                {t('evolution.grade')} :{' '}
                <strong className="text-text">{sur20(points[survol].note20)}</strong>
              </p>
            )}
          </div>
        )}
        {vide && (
          <p className="absolute inset-x-0 top-16 text-center text-sm font-semibold text-muted">
            {t('evolution.empty')}
          </p>
        )}
      </div>
      <table className="sr-only">
        <caption>{titre}</caption>
        <thead>
          <tr>
            <th scope="col">{t('evolution.weekCol')}</th>
            <th scope="col">{classe ? t('evolution.student') : t('evolution.class')}</th>
            {classe && <th scope="col">{t('evolution.class')}</th>}
            <th scope="col">{t('evolution.grade')}</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p, i) => (
            <tr key={p.semaine}>
              <th scope="row">{t('evolution.week', { date: semaine(p.semaine, true) })}</th>
              <td>{pct(p.reussite)}</td>
              {classe && <td>{pct(classe[i]?.reussite)}</td>}
              <td>{sur20(p.note20)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Carte>
  );
}

/* ---------------------------------------------------------------- 3. position */

/** Petites barres « élève / classe » et position, à placer dans une tuile d'indicateur. */
export function Position({
  c,
  format,
  inverse = false,
}: {
  c: Comparaison | undefined;
  format: (v: number) => string;
  /** Une valeur plus basse est meilleure (aucun indicateur actuel, gardé pour la cohérence). */
  inverse?: boolean;
}) {
  const t = useTranslations('stats.adv.position');
  if (!c || c.eleve === null || c.mediane === null || c.position === null) return null;
  const max = Math.max(c.eleve, c.mediane, 1e-9);
  const bon = inverse ? c.position === 'EN_DESSOUS' : c.position === 'AU_DESSUS';
  const mauvais = inverse ? c.position === 'AU_DESSUS' : c.position === 'EN_DESSOUS';
  return (
    <span className="flex w-full flex-col gap-1">
      {(
        [
          ['student', c.eleve, 'var(--color-primary)'],
          ['class', c.mediane, 'var(--color-muted)'],
        ] as const
      ).map(([k, v, couleur]) => (
        <span key={k} className="flex items-center gap-2 text-xs">
          <span className="w-14 shrink-0 text-muted">{t(k)}</span>
          <span
            aria-hidden="true"
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2"
          >
            <span
              className="block h-full rounded-full"
              style={{ width: `${(v / max) * 100}%`, background: couleur }}
            />
          </span>
          <span className="w-16 shrink-0 text-end font-semibold tabular-nums text-text">
            {format(v)}
          </span>
        </span>
      ))}
      <span
        className={`self-start rounded-full px-2 py-0.5 text-xs font-bold ${
          bon
            ? 'bg-success-bg text-success'
            : mauvais
              ? 'bg-warning-bg text-warning'
              : 'bg-surface-2 text-body'
        }`}
      >
        {t(c.position)}
      </span>
    </span>
  );
}

/* ---------------------------------------------------------------- 1. compétences */

function CelluleNiveau({ m }: { m: MaitriseCompetence | undefined }) {
  const t = useTranslations('stats.adv.skills');
  if (!m) return <span className="text-muted">—</span>;
  const c = TEINTE_COMPETENCE[m.niveau];
  return (
    <span
      className="inline-flex min-w-[3.2rem] justify-center rounded-md px-1.5 py-1 text-xs font-bold tabular-nums"
      style={{ background: c.fond, color: c.texte }}
      title={`${t(`level.${m.niveau}`)} — ${t('answers', { n: m.reponses })}`}
    >
      {Math.round(m.maitrise * 100)}
    </span>
  );
}

function LegendeCompetences() {
  const t = useTranslations('stats.adv.skills');
  return (
    <span className="flex flex-wrap gap-3 text-xs text-body">
      {(['ACQUIS', 'EN_COURS', 'NON_ACQUIS'] as const).map((n) => (
        <span key={n} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="h-3 w-3 rounded-[3px]"
            style={{ background: TEINTE_COMPETENCE[n].barre }}
          />
          {t(`level.${n}`)} {t(`range.${n}`)}
        </span>
      ))}
    </span>
  );
}

/** Classe : carte de chaleur élèves × compétences (tableau : lisible au clavier et à la voix). */
export function CarteCompetences({
  liste,
  eleves,
  classeId,
}: {
  liste: Competence[];
  eleves: {
    id: string;
    prenom: string;
    nom: string;
    niveaux: Record<string, MaitriseCompetence>;
  }[];
  classeId: string;
}) {
  const t = useTranslations('stats.adv.skills');
  if (!liste.length)
    return (
      <Carte titre={t('classTitle')}>
        <p className="text-sm text-muted">{t('empty')}</p>
      </Carte>
    );
  const acquis = (id: string) => {
    const ms = eleves.flatMap((e) => (e.niveaux[id] ? [e.niveaux[id]!] : []));
    return ms.length ? ms.filter((m) => m.niveau === 'ACQUIS').length / ms.length : null;
  };
  return (
    <Carte titre={t('classTitle')} sous={t('classHint')} droite={<LegendeCompetences />}>
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- zone défilante focalisable */}
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t('classTitle')}>
        <table className="w-full border-separate border-spacing-1 text-sm">
          <caption className="sr-only">{t('classCaption')}</caption>
          <thead>
            <tr>
              <th scope="col" className="text-start text-xs font-semibold text-muted">
                {t('student')}
              </th>
              {liste.map((c) => (
                <th
                  key={c.id}
                  scope="col"
                  title={c.libelle}
                  className="min-w-[3.5rem] text-center text-xs font-semibold text-muted"
                >
                  <abbr title={c.libelle} className="no-underline">
                    {c.code}
                  </abbr>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {eleves.map((e) => (
              <tr key={e.id}>
                <th scope="row" className="whitespace-nowrap pe-2 text-start font-semibold">
                  <Link
                    href={`/statistiques/eleves/${e.id}?classe=${classeId}`}
                    className="text-text hover:text-primary hover:underline"
                  >
                    {e.prenom} {e.nom}
                  </Link>
                </th>
                {liste.map((c) => (
                  <td key={c.id} className="text-center">
                    <CelluleNiveau m={e.niveaux[c.id]} />
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row" className="pe-2 pt-2 text-start text-xs font-semibold text-muted">
                {t('acquiredShare')}
              </th>
              {liste.map((c) => (
                <td
                  key={c.id}
                  className="pt-2 text-center text-xs font-bold tabular-nums text-text"
                >
                  {pct(acquis(c.id))}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <ul className="grid gap-x-6 gap-y-1 text-xs text-body sm:grid-cols-2">
        {liste.map((c) => (
          <li key={c.id}>
            <strong className="text-text">{c.code}</strong> — {c.libelle}
          </li>
        ))}
      </ul>
    </Carte>
  );
}

/** Élève : une barre par compétence, de la moins à la mieux maîtrisée. */
export function BarresCompetences({ liste }: { liste: (Competence & MaitriseCompetence)[] }) {
  const t = useTranslations('stats.adv.skills');
  return (
    <Carte titre={t('studentTitle')} sous={t('studentHint')} droite={<LegendeCompetences />}>
      {!liste.length ? (
        <p className="text-sm text-muted">{t('emptyStudent')}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {liste.map((c) => {
            const teinte = TEINTE_COMPETENCE[c.niveau];
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="min-w-[12rem] flex-1 text-sm">
                  <strong className="text-text">{c.code}</strong>{' '}
                  <span className="text-body">{c.libelle}</span>
                </span>
                <span className="flex w-64 max-w-full items-center gap-2">
                  <span
                    role="progressbar"
                    aria-label={`${c.code} ${c.libelle}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(c.maitrise * 100)}
                    className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-2 ring-1 ring-inset ring-border"
                  >
                    <span
                      className="block h-full rounded-full"
                      style={{ width: `${c.maitrise * 100}%`, background: teinte.barre }}
                    />
                  </span>
                  <span className="w-11 text-end text-sm font-semibold tabular-nums text-text">
                    {Math.round(c.maitrise * 100)} %
                  </span>
                </span>
                <span
                  className="w-28 rounded-full px-2 py-0.5 text-center text-xs font-bold"
                  style={{ background: teinte.fond, color: teinte.texte }}
                >
                  {t(`level.${c.niveau}`)}
                </span>
                <span className="w-24 text-xs text-muted">{t('answers', { n: c.reponses })}</span>
              </li>
            );
          })}
        </ul>
      )}
    </Carte>
  );
}

/* ---------------------------------------------------------------- 4. répartition des notes */

export function HistogrammeNotes({ r }: { r: RepartitionNotes }) {
  const t = useTranslations('stats.adv.grades');
  const max = Math.max(...r.tranches, 1);
  const etiquettes = ['0–5', '5–10', '10–15', '15–20'];
  const couleurs = ['#dc2626', '#f59e0b', '#0ea5e9', '#16a34a'];
  const total = r.tranches.reduce((s, x) => s + x, 0);
  if (!total) return <span className="text-xs text-muted">{t('none')}</span>;
  return (
    <span className="flex items-end gap-3">
      <span
        role="img"
        aria-label={t('aria', {
          a: r.tranches[0],
          b: r.tranches[1],
          c: r.tranches[2],
          d: r.tranches[3],
        })}
        className="flex h-14 items-end gap-1"
      >
        {r.tranches.map((n, i) => (
          <span key={i} className="flex w-9 flex-col items-center gap-0.5">
            <span className="text-[10px] font-bold tabular-nums text-text">{n}</span>
            <span
              className="w-full rounded-t-[4px]"
              style={{
                height: `${Math.max(3, (n / max) * 34)}px`,
                background: couleurs[i],
                opacity: n ? 1 : 0.25,
              }}
            />
            <span className="text-[10px] text-muted">{etiquettes[i]}</span>
          </span>
        ))}
      </span>
      <span className="text-xs text-body">{t('above', { p: pct(r.auDessus10) })}</span>
    </span>
  );
}

/* ---------------------------------------------------------------- 5. régularité */

export function CalendrierRegularite({
  calendrier,
  mode,
  resume,
  heures,
  joursSemaine,
  eleves = 1,
}: {
  calendrier: JourCalendrier[];
  mode: 'eleve' | 'classe';
  resume: { label: string; valeur: string }[];
  heures: number[];
  joursSemaine: number[];
  eleves?: number;
}) {
  const t = useTranslations('stats.adv.regularity');
  const locale = useLocale();
  const valeur = (j: JourCalendrier) =>
    mode === 'eleve' ? j.minutes + j.reponses * 2 : (j.actifs ?? 0) / Math.max(1, eleves);
  const niveau = (j: JourCalendrier) => {
    const v = valeur(j);
    if (v <= 0) return 0;
    if (mode === 'classe') return v < 0.25 ? 1 : v < 0.5 ? 2 : v < 0.75 ? 3 : 4;
    return v < 15 ? 1 : v < 30 ? 2 : v < 60 ? 3 : 4;
  };
  // Colonnes = semaines (lundi en haut), comme le calendrier de contributions de GitHub.
  const premier = calendrier[0]
    ? (new Date(`${calendrier[0].jour}T00:00:00Z`).getUTCDay() + 6) % 7
    : 0;
  const cases: (JourCalendrier | null)[] = [
    ...Array.from({ length: premier }, () => null),
    ...calendrier,
  ];
  const colonnes = Array.from({ length: Math.ceil(cases.length / 7) }, (_, i) =>
    cases.slice(i * 7, i * 7 + 7),
  );
  const date = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale, {
      timeZone: 'UTC',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  const infobulle = (j: JourCalendrier) =>
    mode === 'eleve'
      ? t('tipStudent', { date: date(j.jour), m: j.minutes, r: j.reponses })
      : t('tipClass', { date: date(j.jour), n: j.actifs ?? 0, total: eleves });
  const noms = t.raw('weekdays') as string[];
  const maxH = Math.max(...heures, 1);
  const maxJ = Math.max(...joursSemaine, 1);
  return (
    <Carte titre={t(mode === 'eleve' ? 'titleStudent' : 'titleClass')} sous={t('hint')}>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {resume.map((r) => (
          <div key={r.label} className="rounded-xl bg-surface-2 p-3">
            <dt className="text-xs text-muted">{r.label}</dt>
            <dd className="font-display text-xl font-bold text-text">{r.valeur}</dd>
          </div>
        ))}
      </dl>
      <div className="flex gap-2 overflow-x-auto pb-1">
        <div className="flex flex-col gap-[3px] pt-0 text-[10px] text-muted" aria-hidden="true">
          {noms.map((n, i) => (
            <span key={n} className="flex h-[14px] items-center">
              {i % 2 === 0 ? n : ''}
            </span>
          ))}
        </div>
        <div
          role="img"
          aria-label={t('aria', {
            actifs: calendrier.filter((j) => niveau(j) > 0).length,
            total: calendrier.length,
          })}
          className="flex gap-[3px]"
        >
          {colonnes.map((col, i) => (
            <div key={i} className="flex flex-col gap-[3px]">
              {col.map((j, k) =>
                j ? (
                  <span
                    key={j.jour}
                    title={infobulle(j)}
                    className="h-[14px] w-[14px] rounded-[3px] ring-1 ring-inset ring-black/5"
                    style={{ background: ECHELLE[niveau(j)] }}
                  />
                ) : (
                  <span key={`v${k}`} className="h-[14px] w-[14px]" />
                ),
              )}
            </div>
          ))}
        </div>
      </div>
      <span className="flex items-center gap-1.5 text-xs text-muted" aria-hidden="true">
        {t('less')}
        {ECHELLE.map((c) => (
          <span
            key={c}
            className="h-3 w-3 rounded-[3px] ring-1 ring-inset ring-black/5"
            style={{ background: c }}
          />
        ))}
        {t('more')}
      </span>
      <div className="grid gap-5 md:grid-cols-[2fr_1fr]">
        <figure>
          <figcaption className="mb-2 text-sm font-semibold text-text">{t('hours')}</figcaption>
          <div
            className="flex h-24 items-end gap-[2px]"
            role="img"
            aria-label={t('hoursAria', { h: heures.indexOf(Math.max(...heures)) })}
          >
            {heures.map((n, h) => (
              <span
                key={h}
                className="flex flex-1 flex-col items-center justify-end"
                title={t('hourTip', { h, n })}
              >
                <span
                  className="w-full rounded-t-[3px]"
                  style={{
                    height: `${(n / maxH) * 80}px`,
                    background: 'var(--serie-lecture)',
                    minHeight: n ? 2 : 0,
                  }}
                />
              </span>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-muted" aria-hidden="true">
            <span>0 h</span>
            <span>6 h</span>
            <span>12 h</span>
            <span>18 h</span>
            <span>23 h</span>
          </div>
        </figure>
        <figure>
          <figcaption className="mb-2 text-sm font-semibold text-text">{t('days')}</figcaption>
          <ul className="flex flex-col gap-1">
            {joursSemaine.map((n, i) => (
              <li key={i} className="flex items-center gap-2 text-xs">
                <span className="w-8 text-muted">{noms[i]}</span>
                <span
                  aria-hidden="true"
                  className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2"
                >
                  <span
                    className="block h-full rounded-full"
                    style={{ width: `${(n / maxJ) * 100}%`, background: 'var(--serie-video)' }}
                  />
                </span>
                <span className="w-8 text-end tabular-nums text-text">{n}</span>
              </li>
            ))}
          </ul>
        </figure>
      </div>
      <p className="text-xs text-muted">{t('note')}</p>
    </Carte>
  );
}

/* ---------------------------------------------------------------- 6. activités et livres */

export function ActivitesReussite({
  liste,
}: {
  liste: {
    id: string;
    titre: string;
    cours: string;
    eleves?: number;
    reponses: number;
    reussite: number | null;
    reussiteClasse?: number | null;
  }[];
}) {
  const t = useTranslations('stats.adv.activities');
  return (
    <Carte titre={t('title')} sous={t('hint')}>
      {!liste.length ? (
        <p className="text-sm text-muted">{t('empty')}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {liste.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="min-w-[12rem] flex-1">
                <span className="block text-sm font-semibold text-text">{a.titre}</span>
                <span className="text-xs text-muted">
                  {a.cours}
                  {a.eleves !== undefined && ` · ${t('students', { n: a.eleves })}`} ·{' '}
                  {t('answers', { n: a.reponses })}
                </span>
              </span>
              <span className="flex w-64 max-w-full flex-col gap-1">
                <span className="flex items-center gap-2">
                  <span
                    role="progressbar"
                    aria-label={a.titre}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round((a.reussite ?? 0) * 100)}
                    className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-2 ring-1 ring-inset ring-border"
                  >
                    <span
                      className="block h-full rounded-full"
                      style={{
                        width: `${(a.reussite ?? 0) * 100}%`,
                        background: couleurTaux(a.reussite),
                      }}
                    />
                  </span>
                  <span className="w-11 text-end text-sm font-semibold tabular-nums text-text">
                    {pct(a.reussite)}
                  </span>
                </span>
                {a.reussiteClasse !== undefined && (
                  <span className="text-xs text-muted">
                    {t('classAvg', { p: pct(a.reussiteClasse) })}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Carte>
  );
}

/* ---------------------------------------------------------------- 7. rétention vidéo */

export function RetentionVideo({
  r,
  spectateurs,
}: {
  r: { seuil: number; eleves: number }[];
  spectateurs: number;
}) {
  const t = useTranslations('stats.adv.retention');
  if (!r.length || !spectateurs) return <span className="text-xs text-muted">—</span>;
  return (
    <span
      role="img"
      aria-label={t('aria', {
        a: r[0]?.eleves ?? 0,
        b: r[1]?.eleves ?? 0,
        c: r[2]?.eleves ?? 0,
        d: r[3]?.eleves ?? 0,
        n: spectateurs,
      })}
      className="flex items-end gap-1"
    >
      {r.map((x) => (
        <span
          key={x.seuil}
          className="flex w-9 flex-col items-center gap-0.5"
          title={t('tip', { s: x.seuil, n: x.eleves })}
        >
          <span className="text-[10px] font-bold tabular-nums text-text">{x.eleves}</span>
          <span
            className="w-full rounded-t-[3px]"
            style={{
              height: `${Math.max(2, (x.eleves / spectateurs) * 28)}px`,
              background: 'var(--serie-video)',
            }}
          />
          <span className="text-[10px] text-muted">{x.seuil} %</span>
        </span>
      ))}
    </span>
  );
}

/* ---------------------------------------------------------------- 9. risque */

export function PuceRisque({ r }: { r: Risque }) {
  const t = useTranslations('stats.adv.risk');
  const c = TEINTE_RISQUE[r.niveau];
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold"
      style={{ background: c.fond, color: c.texte }}
    >
      <span className="tabular-nums">{r.score}</span>
      {t(`level.${r.niveau}`)}
    </span>
  );
}

export function Raisons({ raisons }: { raisons: RaisonRisque[] }) {
  const t = useTranslations('stats.adv.risk.reason');
  if (!raisons.length) return null;
  return <span className="text-xs text-body">{raisons.map((x) => t(x)).join(' · ')}</span>;
}

/** Classe : élèves à contacter en priorité (risque élevé puis moyen). */
export function ListeRisques({
  risques,
  classeId,
  genres,
}: {
  risques: ({ id: string; prenom: string; nom: string; tendance: SensTendance | null } & Risque)[];
  classeId: string;
  genres: Record<string, string | null | undefined>;
}) {
  const t = useTranslations('stats.adv.risk');
  const aContacter = risques.filter((r) => r.niveau !== 'FAIBLE');
  return (
    <Carte
      titre={t('listTitle')}
      sous={t('listHint')}
      droite={
        <span className="text-sm font-semibold text-muted">
          {t('counts', {
            e: risques.filter((r) => r.niveau === 'ELEVE').length,
            m: risques.filter((r) => r.niveau === 'MOYEN').length,
          })}
        </span>
      }
    >
      {!aContacter.length ? (
        <p className="rounded-xl bg-success-bg p-3 text-sm font-semibold text-success">
          {t('none')}
        </p>
      ) : (
        <ol className="flex flex-col divide-y divide-border">
          {aContacter.slice(0, 8).map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
              <Avatar prenom={r.prenom} nom={r.nom} genre={genres[r.id]} id={r.id} taille={34} />
              <span className="min-w-[10rem] flex-1">
                <Link
                  href={`/statistiques/eleves/${r.id}?classe=${classeId}`}
                  className="block font-semibold text-text hover:text-primary hover:underline"
                >
                  {r.prenom} {r.nom}
                </Link>
                <Raisons raisons={r.raisons} />
              </span>
              <PuceTendance sens={r.tendance} />
              <PuceRisque r={r} />
            </li>
          ))}
        </ol>
      )}
    </Carte>
  );
}

/** Élève : score de risque et ses raisons. */
export function CarteRisque({ r }: { r: Risque }) {
  const t = useTranslations('stats.adv.risk');
  const c = TEINTE_RISQUE[r.niveau];
  return (
    <Carte titre={t('studentTitle')} sous={t('studentHint')}>
      <div className="flex flex-wrap items-center gap-5">
        <span
          className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-full font-display"
          style={{ background: c.fond, color: c.texte }}
        >
          <span className="text-2xl font-extrabold leading-none">{r.score}</span>
          <span className="text-[10px] font-bold">/ 100</span>
        </span>
        <div className="flex flex-col gap-1">
          <PuceRisque r={r} />
          {r.raisons.length ? (
            <ul className="list-disc ps-5 text-sm text-body">
              {r.raisons.map((x) => (
                <li key={x}>{t(`reasonLong.${x}`)}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-body">{t('noReason')}</p>
          )}
        </div>
      </div>
    </Carte>
  );
}

/* ---------------------------------------------------------------- 10. temps par matière */

export function TempsMatieres({ liste }: { liste: TempsMatiere[] }) {
  const t = useTranslations('stats.adv.subjects');
  const duree = useDuree();
  const total = liste.reduce((s, m) => s + m.sec, 0);
  return (
    <Carte titre={t('title')} sous={t('hint')}>
      {!total ? (
        <p className="text-sm text-muted">{t('empty')}</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {liste.map((m) => (
            <li key={m.code} className="flex items-center gap-3 text-sm">
              <span className="w-32 shrink-0 font-semibold text-text">{m.matiere}</span>
              <span
                aria-hidden="true"
                className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-2"
              >
                <span
                  className="block h-full rounded-full"
                  style={{ width: `${(m.sec / total) * 100}%`, background: 'var(--serie-lecture)' }}
                />
              </span>
              <span className="w-28 text-end tabular-nums text-text">
                {duree(m.sec)} <span className="text-muted">({pct(m.sec / total)})</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Carte>
  );
}
