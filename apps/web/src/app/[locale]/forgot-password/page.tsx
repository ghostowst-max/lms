'use client';

import { FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import { PublicShell } from '@/components/app-shell';
import { Alert, Button, Input } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';

export default function ForgotPasswordPage() {
  const t = useTranslations('auth');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/auth/forgot-password', {
        method: 'POST',
        body: { email: String(new FormData(e.currentTarget).get('email')) },
      });
    } finally {
      // Meme message que le compte existe ou non.
      setSent(true);
      setBusy(false);
    }
  }

  return (
    <PublicShell title={t('forgotTitle')}>
      {sent ? (
        <Alert kind="success">{t('forgotSent')}</Alert>
      ) : (
        <form onSubmit={onSubmit}>
          <p className="mb-4 text-muted">{t('forgotIntro')}</p>
          <Input name="email" type="email" label={t('email')} autoComplete="email" required />
          <Button type="submit" className="w-full" disabled={busy}>
            {t('send')}
          </Button>
        </form>
      )}
      <p className="mt-4">
        <Link href="/login" className="underline">
          {t('backToLogin')}
        </Link>
      </p>
    </PublicShell>
  );
}
