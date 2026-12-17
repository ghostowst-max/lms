'use client';

import { CSSProperties, FormEvent, PointerEvent, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Logo } from '@/components/logo';
import { LanguagePills } from '@/components/language-pills';
import { Link, useRouter } from '@/i18n/navigation';
import { ApiError, useAuth } from '@/lib/auth-context';
import { apresConnexion } from '@/lib/retour-connexion';

/** Champ « à écrire sur la ligne » du cahier. */
const FIELD =
  'peer h-[clamp(46px,6vh,54px)] w-full rounded-t-xl border-0 border-b-[3px] border-[#24164a] bg-white/80 text-base font-bold text-[#24164a] placeholder:font-medium placeholder:text-[#6b5f86] read-only:bg-[#f3efe4] focus:border-[#7225e0] focus:bg-[#f3ebff] focus:outline focus:outline-[3px] focus:outline-[rgba(114,37,224,.35)] user-invalid:border-[#b42318]';
const ICONE_CHAMP =
  'pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-[#6b5f86] transition-transform duration-300 peer-focus:-rotate-12 peer-focus:scale-110 peer-focus:text-[#7225e0]';
const LIBELLE = 'text-[15px] font-extrabold text-[#24164a]';
// Mêmes polices que la page d'accueil.
const TEXTE = { fontFamily: 'var(--font-nunito), system-ui, sans-serif' } as const;
const TITRE = { fontFamily: 'var(--font-fredoka), system-ui, sans-serif' } as const;
/** Variables CSS en ligne (délais d'animation, amplitude de parallaxe). */
const v = (vars: Record<string, string | number>) => vars as CSSProperties;
/** Anneaux de la reliure. */
const ANNEAUX = Array.from({ length: 14 }, (_, i) => i);
/** Notes repositionnables autour de la photo. */
const NOTES = [
  { cle: 'chipLevels', pos: 'end-0 top-0', couleur: '#ff9bd2', penche: 6, f: 20 },
  { cle: 'chipAi', pos: 'start-0 top-[30%]', couleur: '#a8f3e0', penche: -7, f: -16 },
  { cle: 'chipProgress', pos: 'end-[2%] bottom-[16%]', couleur: '#ffe27a', penche: 4, f: 14 },
] as const;

function Icon({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {children}
    </svg>
  );
}

export default function LoginPage() {
  const t = useTranslations('auth');
  const l = useTranslations('login');
  const router = useRouter();
  const { login, status } = useAuth();
  const [needTotp, setNeedTotp] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (status === 'authenticated') router.replace(apresConnexion());
    if (status === 'totp-setup') router.replace('/2fa');
  }, [status, router]);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  // Deplace le focus vers le champ du code TOTP des qu'il apparait.
  useEffect(() => {
    if (needTotp) document.querySelector<HTMLInputElement>('input[name="totpCode"]')?.focus();
  }, [needTotp]);

  // Parallaxe : variables --px / --py entre -1 et 1, lues par `.accueil-para`.
  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--px', String(((e.clientX - r.left) / r.width) * 2 - 1));
    e.currentTarget.style.setProperty('--py', String(((e.clientY - r.top) / r.height) * 2 - 1));
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await login(
        String(form.get('email')),
        String(form.get('password')),
        String(form.get('totpCode') ?? ''),
      );
    } catch (err) {
      if (err instanceof ApiError && err.code === 'TOTP_REQUIRED') {
        setNeedTotp(true);
      } else {
        setError(needTotp ? t('totpInvalid') : t('invalid'));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="theme-light cahier relative h-dvh overflow-hidden text-[#24164a]"
      style={TEXTE}
      data-testid="login-page"
      onPointerMove={onPointerMove}
    >
      <div className="relative flex h-full flex-col overflow-y-auto px-4 sm:px-8">
        <header className="accueil-entree mx-auto flex w-full max-w-[1180px] flex-wrap items-center justify-between gap-3 py-[clamp(10px,2.2vh,22px)]">
          <Link href="/" aria-label={l('home')} className="w-fit shrink-0 rounded-xl">
            <Logo />
          </Link>
          <LanguagePills />
        </header>

        <div className="mx-auto grid w-full max-w-[1180px] flex-1 items-center gap-10 min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <main id="main-content" tabIndex={-1} className="flex justify-center ps-4 outline-none">
            <div
              className="cahier-page accueil-entree relative w-full max-w-[560px]"
              style={v({ '--i': 1 })}
            >
              <span aria-hidden="true" className="cahier-reliure">
                {ANNEAUX.map((i) => (
                  <span key={i} className="cahier-anneau" style={v({ '--i': i })} />
                ))}
              </span>
              <div className="flex flex-col gap-[clamp(9px,1.8vh,20px)] py-[clamp(18px,4vh,48px)] pe-[clamp(18px,4vw,48px)] ps-[clamp(48px,7vw,104px)]">
                <div className="flex flex-col gap-1.5">
                  <h1
                    className="text-[clamp(28px,4.6vh,42px)] font-bold leading-[1.12] !text-[#24164a]"
                    style={TITRE}
                  >
                    <span className="accueil-mot-cadre">
                      <span className="accueil-mot">{l('titleStart')}</span>
                    </span>{' '}
                    <span className="accueil-mot-cadre">
                      <span
                        className="accueil-mot accueil-surligne text-[#7225e0]"
                        style={v({ '--i': 2 })}
                      >
                        {l('titleAccent')}
                      </span>
                    </span>
                  </h1>
                  <p className="text-[clamp(14px,1.9vh,17px)] leading-normal text-[#4a3f63]">
                    {l('subtitle')}
                  </p>
                </div>

                <div ref={errorRef} tabIndex={-1} className="outline-none empty:hidden">
                  {error && (
                    <div
                      role="alert"
                      className="cahier-secoue flex items-center gap-2.5 rounded-lg border-2 border-[#b42318] bg-[#fef3f2] px-4 py-2.5 text-[15px] font-bold text-[#b42318]"
                    >
                      <Icon className="shrink-0">
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 7.5v5M12 16h.01" />
                      </Icon>
                      {error}
                    </div>
                  )}
                </div>

                <form onSubmit={onSubmit} className="flex flex-col gap-[clamp(10px,2vh,18px)]">
                  <div className="accueil-entree flex flex-col gap-1.5" style={v({ '--i': 3 })}>
                    <label htmlFor="email" className={LIBELLE}>
                      {t('email')}
                    </label>
                    <div className="relative">
                      <input
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="username"
                        placeholder="prenom.nom@ecole.ma"
                        required
                        readOnly={needTotp}
                        className={`${FIELD} ps-11 pe-3`}
                      />
                      <span className={ICONE_CHAMP}>
                        <Icon>
                          <rect x="3" y="5" width="18" height="14" rx="3" />
                          <path d="m4 7 8 6 8-6" />
                        </Icon>
                      </span>
                    </div>
                  </div>

                  <div className="accueil-entree flex flex-col gap-1.5" style={v({ '--i': 4 })}>
                    <label htmlFor="password" className={LIBELLE}>
                      {t('password')}
                    </label>
                    <div className="relative">
                      <input
                        id="password"
                        name="password"
                        type={showPw ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder="••••••••"
                        required
                        readOnly={needTotp}
                        className={`${FIELD} ps-11 pe-[54px]`}
                      />
                      <span className={ICONE_CHAMP}>
                        <Icon>
                          <rect x="4" y="11" width="16" height="10" rx="3" />
                          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                        </Icon>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowPw((v) => !v)}
                        aria-label={showPw ? l('hidePassword') : l('showPassword')}
                        aria-pressed={showPw}
                        className="absolute end-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-[#6b5f86] hover:text-[#5a17b8]"
                      >
                        <Icon>
                          {showPw ? (
                            <>
                              <path d="M3 3l18 18" />
                              <path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 8.5 4 9.5 6a13 13 0 0 1-2.7 3.5M6.2 7.6A13.4 13.4 0 0 0 2.5 12c1 2 4.5 6 9.5 6 1.4 0 2.6-.3 3.7-.8" />
                              <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
                            </>
                          ) : (
                            <>
                              <path d="M2.5 12C3.5 10 7 6 12 6s8.5 4 9.5 6c-1 2-4.5 6-9.5 6s-8.5-4-9.5-6z" />
                              <circle cx="12" cy="12" r="3" />
                            </>
                          )}
                        </Icon>
                      </button>
                    </div>
                    <Link
                      href="/forgot-password"
                      className="self-end rounded-md text-sm font-extrabold text-[#5a17b8] hover:text-[#24164a] hover:underline"
                    >
                      {t('forgot')}
                    </Link>
                  </div>

                  {needTotp && (
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="totpCode" className={LIBELLE}>
                        {t('totpCode')}
                      </label>
                      <input
                        id="totpCode"
                        name="totpCode"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        pattern="\d{6}"
                        maxLength={6}
                        required
                        aria-describedby="totp-help"
                        className={`${FIELD} px-4 tracking-[0.3em]`}
                      />
                      <p id="totp-help" className="text-sm text-[#4a3f63]">
                        {t('totpHelp')}
                      </p>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="cahier-bouton accueil-brille flex h-[clamp(48px,6.2vh,58px)] shrink-0 items-center justify-center gap-2.5 rounded-2xl text-xl font-bold text-[#24164a] disabled:opacity-70"
                    style={TITRE}
                  >
                    {busy ? l('submitting') : t('submit')}
                    <Icon className="cahier-fleche rtl:-scale-x-100">
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </Icon>
                  </button>
                </form>
                <p className="text-[13px] font-bold text-[#6b5f86]">{l('noAccount')}</p>
              </div>
            </div>
          </main>

          {/* Photo en polaroïd, entourée de notes repositionnables. */}
          <aside
            aria-label={l('brandPanel')}
            className="relative hidden justify-center py-6 min-[900px]:flex"
          >
            <div
              className="accueil-entree relative w-[min(100%,540px,74dvh)]"
              style={v({ '--i': 3 })}
            >
              <div className="accueil-para" style={v({ '--f': -10 })}>
                <figure className="cahier-polaroid">
                  <span aria-hidden="true" className="cahier-scotch" />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/accueil-eleve.webp"
                    alt={l('heroAlt')}
                    width={1000}
                    height={796}
                    className="block h-auto w-full object-contain"
                  />
                  <figcaption className="mt-3 flex flex-col gap-1 text-center">
                    <h2
                      className="text-[clamp(19px,3vh,28px)] font-bold !text-[#24164a]"
                      style={TITRE}
                    >
                      {l('sloganStart')} <span className="text-[#7225e0]">{l('sloganAccent')}</span>
                    </h2>
                    <p className="text-[clamp(12px,1.7vh,15px)] text-[#4a3f63]">
                      {l('sloganText')}
                    </p>
                  </figcaption>
                </figure>
              </div>
              {NOTES.map((n) => (
                <div
                  key={n.cle}
                  className={`accueil-para absolute ${n.pos}`}
                  style={v({ '--f': n.f })}
                >
                  <div
                    className="cahier-note"
                    style={v({ '--note': n.couleur, '--penche': `${n.penche}deg`, ...TITRE })}
                  >
                    {l(n.cle)}
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </div>

        <footer className="flex flex-wrap justify-center gap-x-6 gap-y-1 py-[clamp(10px,2vh,20px)] text-sm text-[#4a3f63]">
          <span>
            {l('help')} <span className="font-bold text-[#5a17b8]">{l('support')}</span>
          </span>
          <span>{l('privacy')}</span>
          <span>{l('terms')}</span>
          <span>© Education Time</span>
        </footer>
      </div>
    </div>
  );
}
