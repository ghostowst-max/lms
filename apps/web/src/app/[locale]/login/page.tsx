'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Logo } from '@/components/logo';
import { LanguagePills } from '@/components/language-pills';
import { Link, useRouter } from '@/i18n/navigation';
import { ApiError, useAuth } from '@/lib/auth-context';
import { apresConnexion } from '@/lib/retour-connexion';

const FIELD =
  'h-[clamp(46px,6vh,54px)] w-full rounded-[19px] border-[1.5px] border-[#D5DBE6] bg-white text-base text-[#1C2C42] shadow-[inset_0_2px_4px_rgba(0,0,0,.05)] placeholder:text-[#6B7790] read-only:bg-[#F1F3F8] focus:border-primary focus:outline focus:outline-[3px] focus:outline-[rgba(124,58,237,.28)]';
const OUTFIT = { fontFamily: 'var(--font-outfit), system-ui, sans-serif' } as const;
const BRICOLAGE = { fontFamily: 'var(--font-bricolage), sans-serif' } as const;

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
      className="theme-light flex h-dvh overflow-hidden bg-white text-[#1C2C42]"
      style={OUTFIT}
      data-testid="login-page"
    >
      {/* Colonne formulaire */}
      <div className="flex min-h-0 min-w-0 flex-[1_1_520px] flex-col overflow-y-auto px-6 py-[clamp(16px,4vh,40px)] sm:px-14">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Logo />
          <LanguagePills />
        </div>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex flex-1 items-center justify-center py-[clamp(12px,3vh,48px)]"
        >
          <div className="flex w-full max-w-[420px] flex-col gap-[clamp(14px,3vh,32px)]">
            <div className="flex flex-col gap-2.5">
              <h1
                className="text-[clamp(32px,5.2vh,44px)] font-extrabold leading-[1.05] tracking-[-0.03em] !text-[#172033]"
                style={BRICOLAGE}
              >
                {l('titleStart')}{' '}
                <span className="bg-gradient-to-r from-[#2563EB] to-[#7C3AED] bg-clip-text text-transparent">
                  {l('titleAccent')}
                </span>
              </h1>
              <p className="text-[clamp(15px,2vh,18px)] leading-normal text-[#52607A]">
                {l('subtitle')}
              </p>
            </div>

            <div ref={errorRef} tabIndex={-1} className="outline-none">
              {error && (
                <div
                  role="alert"
                  className="flex items-center gap-2.5 rounded-[14px] bg-[#FEF3F2] px-4 py-3 text-[15px] font-medium text-[#B42318]"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="shrink-0"
                  >
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7.5v5M12 16h.01" />
                  </svg>
                  {error}
                </div>
              )}
            </div>

            <form onSubmit={onSubmit} className="flex flex-col gap-[clamp(12px,2.4vh,20px)]">
              <div className="flex flex-col gap-2">
                <label htmlFor="email" className="text-[15px] font-semibold text-[#1C2C42]">
                  {t('email')}
                </label>
                <div className="relative">
                  <Icon className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-[#52607A]">
                    <rect x="3" y="5" width="18" height="14" rx="3" />
                    <path d="m4 7 8 6 8-6" />
                  </Icon>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    placeholder="prenom.nom@ecole.ma"
                    required
                    readOnly={needTotp}
                    className={`${FIELD} ps-[46px] pe-4`}
                  />
                </div>
              </div>

              <div className="relative flex flex-col gap-2">
                <div className="flex items-baseline justify-between">
                  <label htmlFor="password" className="text-[15px] font-semibold text-[#1C2C42]">
                    {t('password')}
                  </label>
                </div>
                <div className="relative">
                  <Icon className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-[#52607A]">
                    <rect x="4" y="11" width="16" height="10" rx="3" />
                    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                  </Icon>
                  <input
                    id="password"
                    name="password"
                    type={showPw ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    required
                    readOnly={needTotp}
                    className={`${FIELD} ps-[46px] pe-[54px]`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? l('hidePassword') : l('showPassword')}
                    aria-pressed={showPw}
                    className="absolute end-1.5 top-1/2 flex h-11 -translate-y-1/2 w-11 items-center justify-center rounded-[14px] text-[#52607A]"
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
                  <Link
                    href="/forgot-password"
                    className="absolute end-0 -top-[30px] text-sm font-medium text-[#4B34D6] hover:text-[#2A2090] hover:underline"
                  >
                    {t('forgot')}
                  </Link>
                </div>
              </div>

              {needTotp && (
                <div className="flex flex-col gap-2">
                  <label htmlFor="totpCode" className="text-[15px] font-semibold text-[#1C2C42]">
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
                  <p id="totp-help" className="text-sm text-[#52607A]">
                    {t('totpHelp')}
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="flex h-[clamp(48px,6.4vh,56px)] shrink-0 items-center justify-center gap-2.5 rounded-[19px] bg-gradient-to-br from-[#2F6BFF] via-[#392DBA] to-[#7C3AED] text-[17px] font-semibold text-white shadow-[0_12px_30px_rgba(99,60,230,.38)] focus-visible:!outline-[#392DBA] disabled:opacity-70"
              >
                {busy ? l('submitting') : t('submit')}
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#fff"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="rtl:-scale-x-100"
                >
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            </form>
          </div>
        </main>

        <footer className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-[#52607A]">
          <span>
            {l('help')} <span className="font-medium text-[#4B34D6]">{l('support')}</span>
          </span>
          <span>{l('privacy')}</span>
          <span>{l('terms')}</span>
          <span>© Education Time</span>
        </footer>
      </div>

      {/* Panneau visuel */}
      <aside
        aria-label={l('brandPanel')}
        className="relative hidden min-w-0 flex-[1_1_560px] flex-col items-center justify-center gap-[clamp(12px,3vh,28px)] overflow-hidden bg-[#E9ECFF] p-[clamp(16px,4vh,48px)] text-center text-[#172033] min-[900px]:flex"
      >
        <svg
          viewBox="0 0 700 900"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          className="absolute inset-0 h-full w-full"
        >
          <circle cx="610" cy="90" r="210" fill="#C9D8FF" />
          <circle cx="70" cy="260" r="150" fill="#D9CCFF" />
          <circle cx="350" cy="430" r="250" fill="#FFFFFF" fillOpacity=".55" />
          <circle cx="90" cy="800" r="230" fill="#BFE9FF" />
          <circle cx="640" cy="760" r="170" fill="#E3C9FF" />
          <circle
            cx="640"
            cy="760"
            r="110"
            fill="none"
            stroke="#7C3AED"
            strokeOpacity=".35"
            strokeWidth="2"
          />
          <circle
            cx="70"
            cy="260"
            r="98"
            fill="none"
            stroke="#2F6BFF"
            strokeOpacity=".35"
            strokeWidth="2"
          />
        </svg>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/accueil-eleve.webp"
          alt={l('heroAlt')}
          width={1000}
          height={796}
          className="relative block h-auto max-h-[min(560px,46dvh)] w-full max-w-[560px] object-contain"
        />
        <div className="relative flex max-w-[480px] flex-col gap-3">
          <h2
            className="text-[clamp(26px,4.4vh,40px)] font-extrabold leading-[1.08] tracking-[-0.03em] !text-[#172033]"
            style={BRICOLAGE}
          >
            {l('sloganStart')}{' '}
            <span className="bg-gradient-to-r from-[#2563EB] to-[#7C3AED] bg-clip-text text-transparent">
              {l('sloganAccent')}
            </span>
          </h2>
          <p className="text-lg leading-normal text-[#3E4B66]">{l('sloganText')}</p>
        </div>
      </aside>
    </div>
  );
}
