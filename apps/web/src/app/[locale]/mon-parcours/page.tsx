'use client';

import { useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type {
  MaitriseNotion,
  NiveauMaitrise,
  RecommandationsNotion,
  RemediationIa,
} from '@lms/shared';
import { Anneau } from '@/components/anneau';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { Suggestions, suggestionsDe, TexteGras } from '@/components/maitrise';
import { api, ApiError } from '@/lib/api';
import { useLoad } from '@/lib/use-load';

const ETINCELLE =
  'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z';
const GROUPES: NiveauMaitrise[] = ['A_REVOIR', 'EN_COURS', 'MAITRISE'];
/** Nombre de notions affichées avant « Voir plus ». */
const PAGE = 6;
/** Couleur de chaque niveau, tirée du thème (le libellé est toujours écrit à côté). */
const NEON: Record<NiveauMaitrise, string> = {
  A_REVOIR: 'var(--color-danger)',
  EN_COURS: 'var(--color-warning)',
  MAITRISE: 'var(--color-success)',
};

function Eclair({ taille = 22 }: { taille?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={taille} height={taille} fill="currentColor" aria-hidden="true">
      <path d={ETINCELLE} />
    </svg>
  );
}

/** Une notion : ligne repliée (une seule ouverte à la fois) ; le détail se déroule au clic. */
function CarteNotion({
  n,
  suggestions,
  action,
}: {
  n: MaitriseNotion;
  suggestions: React.ReactNode;
  action: React.ReactNode;
}) {
  const t = useTranslations('maitrise');
  const locale = useLocale();
  const couleur = NEON[n.niveau];
  return (
    <li>
      <details
        name="notion"
        className="radar-carte group"
        style={{ '--neon': couleur } as React.CSSProperties}
      >
        <summary className="flex cursor-pointer list-none items-center gap-3 p-3 [&::-webkit-details-marker]:hidden">
          <Anneau pct={Math.round(n.maitrise * 100)} couleur={couleur} taille={52} />
          <span className="min-w-0 flex-1">
            <span className="block break-words font-display text-base font-semibold text-text">
              {n.notion}
            </span>
            <span className="block text-sm text-muted">
              {n.matiere} · {t('answers', { n: n.reponses })} ·{' '}
              {new Date(n.derniere).toLocaleDateString(locale, { day: 'numeric', month: 'short' })}
            </span>
          </span>
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="shrink-0 text-primary transition-transform group-open:rotate-180 motion-reduce:transition-none"
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </summary>
        <div className="flex flex-col gap-3 border-t border-border p-3">
          {suggestions}
          <div className="flex justify-end">{action}</div>
        </div>
      </details>
    </li>
  );
}

/** Séance d'entraînement IA sur une notion : explication, astuce, 3 questions corrigées tout de suite. */
function Entrainement({ r, onFin }: { r: RemediationIa & { notion: string }; onFin: () => void }) {
  const t = useTranslations('parcours');
  const [choix, setChoix] = useState<Record<number, number>>({});
  const titre = useRef<HTMLHeadingElement>(null);
  useEffect(() => titre.current?.focus(), []);
  const faites = Object.keys(choix).length;
  const justes = r.questions.filter((q, i) => choix[i] === q.bonne).length;
  const fini = faites === r.questions.length;

  return (
    <section aria-labelledby="entrainement" className="radar-verre flex flex-col gap-5 p-5 sm:p-7">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-11 shrink-0 items-center justify-center rounded-2xl text-white"
          style={{ background: 'linear-gradient(135deg, #7c3aed, #0ea5a0)' }}
        >
          <Eclair />
        </span>
        <h2 id="entrainement" ref={titre} tabIndex={-1} className="text-2xl outline-none">
          {t('trainTitle', { notion: r.notion })}
        </h2>
      </div>
      <div className="rounded-2xl border border-border bg-surface-2 p-5 text-lg text-text">
        <TexteGras texte={r.explication} />
      </div>
      {r.astuce && (
        <p className="rounded-2xl border border-dashed border-warning bg-warning-bg p-4 text-text">
          <strong>{t('tip')} </strong>
          <TexteGras texte={r.astuce} />
        </p>
      )}
      <ol className="flex flex-col gap-4">
        {r.questions.map((q, i) => {
          const c = choix[i];
          return (
            <li key={i} className="rounded-2xl border border-border p-4">
              <fieldset>
                <legend className="mb-3 text-lg font-semibold text-text">
                  {i + 1}. <TexteGras texte={q.enonce} />
                </legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {q.options.map((o, j) => {
                    const bonne = c !== undefined && j === q.bonne;
                    const fausse = c === j && j !== q.bonne;
                    return (
                      <label
                        key={j}
                        className={`choice items-center ${bonne ? '!border-success !bg-success-bg' : ''} ${fausse ? '!border-danger !bg-danger-bg' : ''}`}
                      >
                        <input
                          type="radio"
                          name={`r${i}`}
                          checked={c === j}
                          disabled={c !== undefined}
                          onChange={() => setChoix((x) => ({ ...x, [i]: j }))}
                        />
                        <span className="flex-1">{o}</span>
                        {bonne && <span className="font-bold text-success">{t('right')}</span>}
                        {fausse && <span className="font-bold text-danger">{t('wrong')}</span>}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              {c !== undefined && (
                <p className="mt-3 text-body">
                  <strong>{t('why')} </strong>
                  <TexteGras texte={q.explication} />
                </p>
              )}
            </li>
          );
        })}
      </ol>
      {fini && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-surface-2 p-5"
        >
          <Anneau
            pct={Math.round((justes / r.questions.length) * 100)}
            couleur={justes === r.questions.length ? NEON.MAITRISE : NEON.EN_COURS}
            taille={72}
          />
          <p className="flex-1 font-display text-xl font-semibold text-text">
            {justes === r.questions.length
              ? t('allRight', { n: justes })
              : t('someRight', { ok: justes, n: r.questions.length })}
          </p>
          <button type="button" className="btn btn-primary" onClick={onFin}>
            {t('back')}
          </button>
        </div>
      )}
      <p className="text-xs text-muted">{t('aiNote')}</p>
    </section>
  );
}

function Parcours() {
  const t = useTranslations('parcours');
  const { data, reload } = useLoad<{
    notions: MaitriseNotion[];
    recommandations: RecommandationsNotion[];
    remediationsRestantes: number;
  }>('/adaptation/moi');
  const [seance, setSeance] = useState<(RemediationIa & { notion: string }) | null>(null);
  const [attente, setAttente] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [filtre, setFiltre] = useState<NiveauMaitrise | null>(null);
  const [visibles, setVisibles] = useState(PAGE);

  async function entrainer(notion: string) {
    setAttente(notion);
    setErreur(null);
    try {
      setSeance(
        await api<RemediationIa & { notion: string }>('/adaptation/moi/remediation', {
          method: 'POST',
          body: { notion },
        }),
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      const code = e instanceof ApiError ? (e.details as { code?: string } | undefined)?.code : '';
      setErreur(
        t(code === 'QUOTA_JOUR' ? 'errQuota' : code === 'IA_INACTIVE' ? 'errOff' : 'errOther'),
      );
    } finally {
      setAttente(null);
      reload();
    }
  }

  const notions = data?.notions ?? [];
  const global = notions.length
    ? Math.round((notions.reduce((x, n) => x + n.maitrise, 0) / notions.length) * 100)
    : 0;

  // Sans choix : le premier groupe qui contient des notions (« à revoir » d'abord).
  const actif = filtre ?? GROUPES.find((g) => notions.some((n) => n.niveau === g)) ?? 'A_REVOIR';
  const liste = notions.filter((n) => n.niveau === actif);

  return (
    <div className="radar flex flex-col gap-5 rounded-[2rem] p-3 sm:p-5">
      <header className="radar-verre grid items-center gap-4 p-5 sm:p-6 lg:grid-cols-[1fr_auto]">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-bold uppercase tracking-[0.3em] text-primary">{t('radar')}</p>
          <h1 className="radar-titre text-[clamp(1.9rem,3.6vw,2.6rem)] leading-[1.05]">
            {t('title')}
          </h1>
          <p className="max-w-xl text-muted">{t('subtitle')}</p>
          {data && notions.length > 0 && (
            <p className="flex items-center gap-2 text-sm font-semibold text-primary">
              <Eclair taille={18} />
              {t('left', { n: data.remediationsRestantes })}
            </p>
          )}
        </div>
        {notions.length > 0 && (
          <div className="flex flex-col items-center gap-2">
            <span className="radar-orbite">
              <Anneau pct={global} couleur="var(--color-primary)" taille={104} />
            </span>
            <span className="text-sm font-bold uppercase tracking-widest text-muted">
              {t('global')}
            </span>
          </div>
        )}
        {notions.length > 0 && (
          <div
            role="group"
            aria-label={t('filter')}
            className="grid gap-3 sm:grid-cols-3 lg:col-span-2"
          >
            {GROUPES.map((g) => (
              <button
                key={g}
                type="button"
                aria-pressed={actif === g}
                onClick={() => {
                  setFiltre(g);
                  setVisibles(PAGE);
                }}
                className="radar-compteur"
                style={{ '--neon': NEON[g] } as React.CSSProperties}
              >
                <span className="font-display text-3xl font-bold" style={{ color: NEON[g] }}>
                  {notions.filter((n) => n.niveau === g).length}
                </span>
                <span className="text-sm font-semibold text-text">{t(`group.${g}`)}</span>
              </button>
            ))}
          </div>
        )}
      </header>

      {erreur && (
        <p
          role="alert"
          className="rounded-2xl border border-danger bg-danger-bg p-4 font-semibold text-danger"
        >
          {erreur}
        </p>
      )}
      {attente && (
        <p role="status" className="radar-verre flex items-center gap-3 p-5 text-lg font-semibold">
          <span className="animate-pulse text-primary motion-reduce:animate-none">
            <Eclair />
          </span>
          {t('preparing', { notion: attente })}
        </p>
      )}
      {seance && <Entrainement r={seance} onFin={() => setSeance(null)} />}

      {data && notions.length === 0 && (
        <p className="radar-verre p-6 text-lg font-semibold">{t('empty')}</p>
      )}
      {data && notions.length > 0 && (
        <section aria-labelledby="groupe" style={{ '--neon': NEON[actif] } as React.CSSProperties}>
          <h2 id="groupe" className="text-xl">
            {t(`group.${actif}`)}{' '}
            <span className="text-base font-normal text-muted">
              · {t('count', { n: liste.length })}
            </span>
          </h2>
          <p className="mb-3 text-muted">{t(`groupHint.${actif}`)}</p>
          <ul className="flex flex-col gap-2">
            {liste.slice(0, visibles).map((n) => (
              <CarteNotion
                key={`${n.matiere}-${n.notion}`}
                n={n}
                suggestions={
                  <Suggestions contenus={suggestionsDe(data.recommandations, n)} pourEleve />
                }
                action={
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!!attente || data.remediationsRestantes <= 0}
                    onClick={() => void entrainer(n.notion)}
                    aria-label={t('trainFor', { notion: n.notion })}
                  >
                    <Eclair taille={16} />
                    {actif === 'MAITRISE' ? t('trainAgain') : t('train')}
                  </button>
                }
              />
            ))}
          </ul>
          {liste.length > visibles && (
            <div className="mt-3 flex justify-center">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setVisibles((v) => v + PAGE)}
              >
                {t('more', { n: liste.length - visibles })}
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default function MonParcoursPage() {
  return (
    <RequireAuth roles={['ELEVE']}>
      <AppShell>
        <Parcours />
      </AppShell>
    </RequireAuth>
  );
}
