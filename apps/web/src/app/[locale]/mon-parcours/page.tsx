'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type {
  MaitriseNotion,
  NiveauMaitrise,
  RecommandationsNotion,
  RemediationIa,
} from '@lms/shared';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { LigneMaitrise, Suggestions, suggestionsDe, TexteGras } from '@/components/maitrise';
import { Mascot } from '@/components/mascot';
import { Button } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useLoad } from '@/lib/use-load';

const ETINCELLE =
  'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z';
const GROUPES: NiveauMaitrise[] = ['A_REVOIR', 'EN_COURS', 'MAITRISE'];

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
    <section aria-labelledby="entrainement" className="card flex flex-col gap-5 p-5 sm:p-7">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-11 shrink-0 items-center justify-center rounded-2xl text-white"
          style={{ background: 'linear-gradient(135deg, #7c3aed, #0ea5a0)' }}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
            <path d={ETINCELLE} />
          </svg>
        </span>
        <h2 id="entrainement" ref={titre} tabIndex={-1} className="text-2xl outline-none">
          {t('trainTitle', { notion: r.notion })}
        </h2>
      </div>
      <div className="rounded-2xl bg-primary-soft p-5 text-lg text-text">
        <TexteGras texte={r.explication} />
      </div>
      {r.astuce && (
        <p className="rounded-2xl border-2 border-dashed border-[#f5d76e] bg-[#fff8db] p-4 text-[#4a3b1a]">
          <strong>💡 {t('tip')} </strong>
          <TexteGras texte={r.astuce} />
        </p>
      )}
      <ol className="flex flex-col gap-4">
        {r.questions.map((q, i) => {
          const c = choix[i];
          return (
            <li key={i} className="rounded-2xl border-2 border-border p-4">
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
                        {bonne && <span className="font-bold text-success">✓ {t('right')}</span>}
                        {fausse && <span className="font-bold text-danger">✗ {t('wrong')}</span>}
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
          className="flex flex-wrap items-center gap-4 rounded-2xl p-5"
          style={{ background: justes === r.questions.length ? '#dcfce7' : '#fff4c2' }}
        >
          <Mascot size={72} mood={justes === r.questions.length ? 'cheer' : 'happy'} label="" />
          <p className="flex-1 font-display text-xl font-semibold text-[#24164a]">
            {justes === r.questions.length
              ? t('allRight', { n: justes })
              : t('someRight', { ok: justes, n: r.questions.length })}
          </p>
          <Button onClick={onFin}>{t('back')}</Button>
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

  return (
    <div className="flex flex-col gap-8">
      <header className="bandeau-enfant px-6 py-8 sm:px-10">
        <div className="relative flex items-center justify-between gap-6">
          <div className="flex max-w-xl flex-col gap-2">
            <h1 className="text-[clamp(2rem,4.6vw,3rem)] leading-[1.1]">
              <span className="surligne">{t('title')}</span>
            </h1>
            <p className="text-lg font-semibold opacity-95">{t('subtitle')}</p>
          </div>
          <div className="hidden shrink-0 rounded-full bg-white/95 p-3 md:block">
            <Mascot size={110} mood="cheer" label="" />
          </div>
        </div>
      </header>

      {erreur && (
        <p role="alert" className="rounded-2xl bg-danger-bg p-4 font-semibold text-danger">
          {erreur}
        </p>
      )}
      {attente && (
        <p role="status" className="card flex items-center gap-3 p-5 text-lg font-semibold">
          <svg
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="currentColor"
            aria-hidden="true"
            className="animate-pulse text-primary motion-reduce:animate-none"
          >
            <path d={ETINCELLE} />
          </svg>
          {t('preparing', { notion: attente })}
        </p>
      )}
      {seance && <Entrainement r={seance} onFin={() => setSeance(null)} />}

      {data && data.notions.length === 0 && (
        <p className="card p-6 text-lg font-semibold">{t('empty')}</p>
      )}
      {data && data.notions.length > 0 && (
        <p className="text-muted">{t('left', { n: data.remediationsRestantes })}</p>
      )}
      {data &&
        GROUPES.map((g) => {
          const liste = data.notions.filter((n) => n.niveau === g);
          if (!liste.length) return null;
          return (
            <section key={g} aria-labelledby={`g-${g}`} className="card p-5 sm:p-6">
              <h2 id={`g-${g}`} className="text-2xl">
                {t(`group.${g}`)}
              </h2>
              <p className="text-muted">{t(`groupHint.${g}`)}</p>
              <ul className="divide-y divide-border">
                {liste.map((n) => (
                  <LigneMaitrise
                    key={`${n.matiere}-${n.notion}`}
                    n={n}
                    suggestions={
                      <Suggestions contenus={suggestionsDe(data.recommandations, n)} pourEleve />
                    }
                    action={
                      <Button
                        size="sm"
                        variant={g === 'MAITRISE' ? 'secondary' : 'primary'}
                        disabled={!!attente || data.remediationsRestantes <= 0}
                        onClick={() => void entrainer(n.notion)}
                        aria-label={t('trainFor', { notion: n.notion })}
                      >
                        {g === 'MAITRISE' ? t('trainAgain') : t('train')}
                      </Button>
                    }
                  />
                ))}
              </ul>
            </section>
          );
        })}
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
