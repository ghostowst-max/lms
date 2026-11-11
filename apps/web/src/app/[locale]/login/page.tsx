'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { PublicShell } from '@/components/app-shell';
import { Alert, Button, Input } from '@/components/ui';
import { Link, useRouter } from '@/i18n/navigation';
import { ApiError, useAuth } from '@/lib/auth-context';

export default function LoginPage() {
  const t = useTranslations('auth');
  const router = useRouter();
  const { login, status } = useAuth();
  const [needTotp, setNeedTotp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (status === 'authenticated') router.replace('/dashboard');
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
    <PublicShell title={t('loginTitle')}>
      <div ref={errorRef} tabIndex={-1}>
        {error && <Alert kind="error">{error}</Alert>}
      </div>
      <form onSubmit={onSubmit} noValidate={false}>
        <Input
          name="email"
          type="email"
          label={t('email')}
          autoComplete="username"
          required
          readOnly={needTotp}
        />
        <Input
          name="password"
          type="password"
          label={t('password')}
          autoComplete="current-password"
          required
          readOnly={needTotp}
        />
        {needTotp && (
          <Input
            name="totpCode"
            label={t('totpCode')}
            hint={t('totpHelp')}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            required
          />
        )}
        <Button type="submit" className="w-full" disabled={busy}>
          {t('submit')}
        </Button>
      </form>
      <p className="mt-4">
        <Link href="/forgot-password" className="underline">
          {t('forgot')}
        </Link>
      </p>
    </PublicShell>
  );
}
