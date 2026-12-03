'use client';

import { CSSProperties, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Mascot } from './mascot';
import { Link } from '@/i18n/navigation';

/**
 * Accroches de la page d'accueil :
 *  - `BarreAnnonce` : bandeau de nouveauté en haut (fermable, mémorisé pour la session) ;
 *  - `OffreRentree` : fenêtre d'offre pour les parents et les écoles, une fois par session,
 *    après quelques secondes ou à mi-page (bouton « Demander une démo » si une adresse de contact
 *    est configurée : NEXT_PUBLIC_CONTACT_EMAIL) ;
 *  - `DefiDuJour` : la mascotte propose un mini-quiz de 3 questions qui change chaque jour.
 * Fenêtres = `<dialog>` natif (focus piégé, Échap pour fermer).
 */

const ROND: CSSProperties = { fontFamily: 'var(--font-fredoka), system-ui, sans-serif' };
const CONTACT = process.env['NEXT_PUBLIC_CONTACT_EMAIL'] ?? '';

function memoire(cle: string): boolean {
  try {
    return sessionStorage.getItem(cle) === '1';
  } catch {
    return false;
  }
}
function memoriser(cle: string) {
  try {
    sessionStorage.setItem(cle, '1');
  } catch {
    // stockage indisponible : la fenêtre pourra réapparaître, sans gravité
  }
}

function Croix({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black/5 text-[#24164a] transition-colors hover:bg-black/10"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M6 6l12 12M18 6L6 18"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
}

/** Clic sur le fond (hors du contenu) : ferme la fenêtre. */
function useFermetureFond(dlg: React.RefObject<HTMLDialogElement | null>) {
  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    const f = (e: MouseEvent) => {
      if (e.target === d) d.close();
    };
    d.addEventListener('click', f);
    return () => d.removeEventListener('click', f);
  }, [dlg]);
}

/* ------------------------------------------------------------------ Bandeau d'annonce */

export function BarreAnnonce() {
  const t = useTranslations('accueil.promo.annonce');
  const [visible, setVisible] = useState(false);
  useEffect(() => setVisible(!memoire('et-annonce')), []);
  if (!visible) return null;
  return (
    <div
      className="accroche-annonce relative z-40 overflow-hidden text-white"
      role="region"
      aria-label={t('label')}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-3 px-12 py-2.5 text-center text-[15px] font-bold">
        <span className="hidden rounded-full bg-[#ffd43b] px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wide text-[#24164a] sm:inline">
          {t('badge')}
        </span>
        <span>{t('text')}</span>
        <a
          href="#subjects"
          className="whitespace-nowrap underline decoration-2 underline-offset-4 hover:text-[#ffd43b]"
        >
          {t('link')}
        </a>
      </div>
      <button
        type="button"
        onClick={() => {
          memoriser('et-annonce');
          setVisible(false);
        }}
        aria-label={t('close')}
        className="absolute end-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full hover:bg-white/15"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M6 6l12 12M18 6L6 18"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ Offre de rentrée */

export function OffreRentree({ cible, libelle }: { cible: string; libelle: string }) {
  const t = useTranslations('accueil.promo.offre');
  const dlg = useRef<HTMLDialogElement>(null);
  useFermetureFond(dlg);

  useEffect(() => {
    if (memoire('et-offre')) return;
    let ouverte = false;
    const ouvrir = () => {
      if (ouverte || !dlg.current || document.querySelector('dialog[open]')) return;
      ouverte = true;
      memoriser('et-offre');
      dlg.current.showModal();
      nettoyer();
    };
    const minuteur = setTimeout(ouvrir, 9000);
    const defile = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      if (max > 0 && scrollY / max > 0.45) ouvrir();
    };
    addEventListener('scroll', defile, { passive: true });
    const nettoyer = () => {
      clearTimeout(minuteur);
      removeEventListener('scroll', defile);
    };
    return nettoyer;
  }, []);

  const fermer = () => dlg.current?.close();
  const points = t.raw('points') as string[];

  return (
    <dialog
      ref={dlg}
      aria-labelledby="offre-titre"
      className="accroche-dialog w-[min(92vw,620px)] overflow-hidden rounded-[32px] border-0 bg-white p-0 text-[#3b3155] shadow-[0_30px_80px_-20px_rgba(36,22,74,0.55)]"
    >
      <div className="relative overflow-hidden bg-[linear-gradient(135deg,#9b4dff,#5a17b8)] px-7 pb-8 pt-7 text-white">
        <span
          aria-hidden="true"
          className="absolute -end-10 -top-14 h-44 w-44 rounded-full bg-[#ff7ac6] opacity-50"
        />
        <span
          aria-hidden="true"
          className="absolute -bottom-16 -start-8 h-36 w-36 rounded-full bg-[#ffd43b] opacity-50"
        />
        <div className="relative flex items-start gap-4">
          <svg
            viewBox="0 0 96 96"
            className="accroche-cadeau h-20 w-20 shrink-0"
            aria-hidden="true"
          >
            <rect x="12" y="40" width="72" height="48" rx="10" fill="#ffd43b" />
            <rect x="6" y="28" width="84" height="20" rx="8" fill="#ffe27a" />
            <rect x="42" y="28" width="12" height="60" fill="#ff4fa8" />
            <path
              d="M48 28c-10-16-30-16-28-4 2 8 18 6 28 4zM48 28c10-16 30-16 28-4-2 8-18 6-28 4z"
              fill="#ff4fa8"
            />
          </svg>
          <div className="flex-1">
            <span className="inline-block rounded-full bg-white/20 px-3 py-1 text-xs font-extrabold uppercase tracking-wider">
              {t('badge')}
            </span>
            <h2
              id="offre-titre"
              className="mt-2 text-[1.7rem] font-bold leading-tight !text-white"
              style={ROND}
            >
              {t('title')}
            </h2>
          </div>
          <span className="relative">
            <Croix label={t('close')} onClick={fermer} />
          </span>
        </div>
      </div>
      <div className="flex flex-col gap-5 px-7 py-6">
        <p className="text-[1.05rem] leading-relaxed">{t('text')}</p>
        <ul className="flex flex-col gap-3">
          {points.map((p) => (
            <li key={p} className="flex items-start gap-3 font-semibold text-[#24164a]">
              <span
                aria-hidden="true"
                className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e7f8ec] text-[#15803d]"
              >
                <svg width="14" height="14" viewBox="0 0 24 24">
                  <path
                    d="M5 12.5l4.5 4.5L19 7.5"
                    stroke="currentColor"
                    strokeWidth="3"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              {p}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-3">
          {CONTACT ? (
            <a
              href={`mailto:${CONTACT}?subject=${encodeURIComponent(t('mailSubject'))}`}
              className="accueil-brille inline-flex min-h-12 items-center rounded-full bg-[#ffd43b] px-6 text-base font-extrabold text-[#24164a] shadow-[0_5px_0_#d9a900]"
            >
              {t('cta')}
            </a>
          ) : (
            <a
              href="#features"
              onClick={fermer}
              className="accueil-brille inline-flex min-h-12 items-center rounded-full bg-[#ffd43b] px-6 text-base font-extrabold text-[#24164a] shadow-[0_5px_0_#d9a900]"
            >
              {t('ctaAlt')}
            </a>
          )}
          <Link
            href={cible}
            className="inline-flex min-h-12 items-center rounded-full border-2 border-[#7225e0] px-6 text-base font-extrabold text-[#5a17b8]"
          >
            {libelle}
          </Link>
          <button
            type="button"
            onClick={fermer}
            className="min-h-12 px-3 font-bold text-[#6b5f86] underline-offset-4 hover:underline"
          >
            {t('later')}
          </button>
        </div>
      </div>
    </dialog>
  );
}

/* ------------------------------------------------------------------ Défi du jour */

interface QuestionDefi {
  q: string;
  c: string[];
  r: number;
}

/** Générateur reproductible (même défi pour tout le monde le même jour). */
function alea(graine: number) {
  let a = graine;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function DefiDuJour({ cible }: { cible: string }) {
  const t = useTranslations('accueil.promo.defi');
  const c = useTranslations('common');
  const dlg = useRef<HTMLDialogElement>(null);
  const [bulle, setBulle] = useState(false);
  const [defi, setDefi] = useState<QuestionDefi[]>([]);
  const [n, setN] = useState(0);
  const [choix, setChoix] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const banque = t.raw('questions') as QuestionDefi[];
  const suiteRef = useRef<HTMLButtonElement>(null);
  useFermetureFond(dlg);
  // Après une réponse, le focus va au bouton « Question suivante ».
  useEffect(() => {
    if (choix !== null) suiteRef.current?.focus();
  }, [choix]);

  useEffect(() => {
    const m = setTimeout(() => setBulle(true), 3500);
    return () => clearTimeout(m);
  }, []);

  const ouvrir = () => {
    const jour = new Date();
    const r = alea(jour.getFullYear() * 10000 + (jour.getMonth() + 1) * 100 + jour.getDate());
    const melange = <T,>(xs: T[]) => {
      const t2 = xs.slice();
      for (let i = t2.length - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [t2[i], t2[j]] = [t2[j]!, t2[i]!];
      }
      return t2;
    };
    const ordre = melange(banque).map((q) => ({ q }));
    setDefi(
      ordre.slice(0, 3).map(({ q }) => {
        const idx = melange(q.c.map((_, i) => i));
        return { q: q.q, c: idx.map((i) => q.c[i]!), r: idx.indexOf(q.r) };
      }),
    );
    setN(0);
    setChoix(null);
    setScore(0);
    setBulle(false);
    dlg.current?.showModal();
  };
  const fermer = () => dlg.current?.close();
  const q = defi[n];
  const fini = n >= defi.length && defi.length > 0;

  return (
    <>
      <div className="fixed bottom-4 start-4 z-40 flex items-end gap-2">
        <button
          type="button"
          onClick={ouvrir}
          aria-label={t('open')}
          className="accroche-mascotte relative flex h-20 w-20 items-center justify-center rounded-full bg-white shadow-[0_8px_0_#e7dcc6,0_18px_40px_-12px_rgba(36,22,74,0.45)] ring-4 ring-[#ffd43b] transition-transform hover:-translate-y-1 hover:rotate-[-4deg]"
        >
          <Mascot size={62} mood="cheer" label="" />
          <span
            aria-hidden="true"
            className="absolute -end-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#ff4fa8] text-xs font-extrabold text-white"
          >
            3
          </span>
        </button>
        {bulle && (
          <button
            type="button"
            onClick={ouvrir}
            className="accroche-bulle mb-6 hidden rounded-2xl rounded-es-sm bg-[#24164a] px-4 py-2.5 text-start text-sm font-bold text-white shadow-lg sm:block"
          >
            {t('bubble')}
          </button>
        )}
      </div>

      <dialog
        ref={dlg}
        aria-labelledby="defi-titre"
        className="accroche-dialog w-[min(94vw,560px)] overflow-hidden rounded-[32px] border-0 bg-[#fbf7f0] p-0 text-[#3b3155] shadow-[0_30px_80px_-20px_rgba(36,22,74,0.55)]"
      >
        <div className="flex items-center gap-3 bg-[linear-gradient(135deg,#2dd4bf,#0d9488)] px-6 py-4 text-white">
          <span className="rounded-full bg-white p-1">
            <Mascot size={44} mood={fini && score < 2 ? 'sad' : 'cheer'} label={c('mascotAlt')} />
          </span>
          <div className="flex-1">
            <h2 id="defi-titre" className="text-2xl font-bold !text-white" style={ROND}>
              {t('title')}
            </h2>
            <p className="text-sm font-semibold opacity-95">
              {fini ? t('finished') : q ? t('progress', { n: n + 1, total: defi.length }) : ''}
            </p>
          </div>
          <Croix label={t('close')} onClick={fermer} />
        </div>

        <div className="flex flex-col gap-4 p-6" aria-live="polite">
          {q && !fini && (
            <>
              <div className="flex gap-1.5" aria-hidden="true">
                {defi.map((_, i) => (
                  <span
                    key={i}
                    className="h-2.5 flex-1 rounded-full"
                    style={{ background: i < n ? '#16a34a' : i === n ? '#0d9488' : '#e5dcf5' }}
                  />
                ))}
              </div>
              <p className="text-[1.45rem] font-bold leading-snug text-[#24164a]" style={ROND}>
                {q.q}
              </p>
              <div className="grid gap-3">
                {q.c.map((rep, i) => {
                  const repondu = choix !== null;
                  const juste = i === q.r;
                  return (
                    <button
                      key={rep}
                      type="button"
                      disabled={repondu}
                      onClick={() => {
                        setChoix(i);
                        if (juste) setScore((s) => s + 1);
                      }}
                      className={`flex min-h-14 items-center gap-3 rounded-2xl border-2 px-4 text-start text-lg font-bold transition-transform ${
                        repondu && juste
                          ? 'border-[#16a34a] bg-[#e7f8ec] text-[#14532d]'
                          : repondu && i === choix
                            ? 'border-[#dc2626] bg-[#fde8e8] text-[#7f1d1d]'
                            : 'border-[#efe6d6] bg-white text-[#24164a] hover:-translate-y-0.5 hover:border-[#0d9488]'
                      } shadow-[0_4px_0_#e7dcc6]`}
                    >
                      <span
                        aria-hidden="true"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0d9488] text-white"
                        style={ROND}
                      >
                        {'ABC'[i]}
                      </span>
                      {rep}
                    </button>
                  );
                })}
              </div>
              {choix !== null && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className={`font-bold ${choix === q.r ? 'text-[#15803d]' : 'text-[#b91c1c]'}`}>
                    {choix === q.r ? t('good') : t('bad', { answer: q.c[q.r] ?? '' })}
                  </p>
                  <button
                    type="button"
                    ref={suiteRef}
                    onClick={() => {
                      setN((x) => x + 1);
                      setChoix(null);
                    }}
                    className="rounded-full bg-[#7225e0] px-6 py-3 font-extrabold text-white shadow-[0_5px_0_#4b1597]"
                  >
                    {n === defi.length - 1 ? t('seeScore') : t('next')}
                  </button>
                </div>
              )}
            </>
          )}

          {fini && (
            <div className="flex flex-col items-center gap-3 py-2 text-center">
              <div className="flex gap-2" aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <svg
                    key={i}
                    viewBox="0 0 24 24"
                    className="accueil-pop h-14 w-14"
                    style={{ '--i': i } as CSSProperties}
                  >
                    <path
                      d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"
                      fill={i < score ? '#ffd43b' : '#ece6f6'}
                      stroke={i < score ? '#d9a900' : '#d8cfea'}
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                  </svg>
                ))}
              </div>
              <p className="text-2xl font-bold text-[#24164a]" style={ROND}>
                {t(score === 3 ? 'end3' : score === 2 ? 'end2' : 'end1', { score })}
              </p>
              <p className="max-w-sm">{t('endText')}</p>
              <div className="mt-1 flex flex-wrap justify-center gap-3">
                <Link
                  href={cible}
                  className="inline-flex min-h-12 items-center rounded-full bg-[#ffd43b] px-6 font-extrabold text-[#24164a] shadow-[0_5px_0_#d9a900]"
                >
                  {t('cta')}
                </Link>
                <button
                  type="button"
                  onClick={fermer}
                  className="inline-flex min-h-12 items-center rounded-full border-2 border-[#0d9488] px-6 font-extrabold text-[#0f766e]"
                >
                  {t('close')}
                </button>
              </div>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
