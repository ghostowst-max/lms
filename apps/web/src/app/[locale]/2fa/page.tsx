'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { PublicShell } from '@/components/app-shell';
import { Alert, Button, Input } from '@/components/ui';
import { useRouter } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { SessionUser, useAuth } from '@/lib/auth-context';

interface Setup {
  otpauthUrl: string;
  qrDataUrl: string;
}

export default function TotpSetupPage() {
  const t = useTranslations('auth');
  const router = useRouter();
  const { status, completeSetup } = useAuth();
  const [setup, setSetup] = useState<Setup | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (status === 'anonymous') router.replace('/login');
    if (status === 'authenticated') router.replace('/dashboard');
    if (status === 'totp-setup') {
      api<Setup>('/auth/totp/setup', { method: 'POST' })
        .then(setSetup)
        .catch(() => setError(true));
    }
  }, [status, router]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(false);
    try {
      const res = await api<{ status: 'OK'; accessToken: string; user: SessionUser }>(
        '/auth/totp/enable',
        {
          method: 'POST',
          body: { code: String(new FormData(e.currentTarget).get('code')) },
        },
      );
      completeSetup(res);
      router.replace('/dashboard');
    } catch {
      setError(true);
    }
  }

  const secret = setup ? (new URL(setup.otpauthUrl).searchParams.get('secret') ?? '') : '';

  return (
    <PublicShell title={t('setupTitle')}>
      <p className="mb-4 text-muted">{t('setupIntro')}</p>
      {error && <Alert kind="error">{t('totpInvalid')}</Alert>}
      {setup && (
        <>
          {/* Data URL generee par le serveur : next/image n'apporte rien ici. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={setup.qrDataUrl}
            alt={t('qrAlt')}
            width={200}
            height={200}
            className="mx-auto mb-4"
          />
          <p className="mb-4 break-all text-center font-mono text-sm" data-testid="totp-secret">
            {secret}
          </p>
          <form onSubmit={onSubmit}>
            <Input
              name="code"
              label={t('totpCode')}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              required
            />
            <Button type="submit" className="w-full">
              {t('enable')}
            </Button>
          </form>
        </>
      )}
    </PublicShell>
  );
}
