'use client';

import { FormEvent, Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { passwordSchema } from '@lms/shared';
import { PublicShell } from '@/components/app-shell';
import { Alert, Button, Input } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';

function ResetForm() {
  const t = useTranslations('auth');
  const token = useSearchParams().get('token') ?? '';
  const [state, setState] = useState<'idle' | 'done' | 'invalid'>('idle');
  const [fieldError, setFieldError] = useState<string | undefined>();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get('password'));
    const check = passwordSchema.safeParse(password);
    if (!check.success) return setFieldError(t('passwordRules'));
    setFieldError(undefined);
    try {
      await api('/auth/reset-password', { method: 'POST', body: { token, password } });
      setState('done');
    } catch {
      setState('invalid');
    }
  }

  if (state === 'done') return <Alert kind="success">{t('resetDone')}</Alert>;
  return (
    <form onSubmit={onSubmit}>
      {state === 'invalid' && <Alert kind="error">{t('resetInvalid')}</Alert>}
      <Input
        name="password"
        type="password"
        label={t('newPassword')}
        hint={t('passwordRules')}
        error={fieldError}
        autoComplete="new-password"
        required
      />
      <Button type="submit" className="w-full">
        {t('resetTitle')}
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  const t = useTranslations('auth');
  return (
    <PublicShell title={t('resetTitle')}>
      <Suspense>
        <ResetForm />
      </Suspense>
      <p className="mt-4">
        <Link href="/login" className="underline">
          {t('backToLogin')}
        </Link>
      </p>
    </PublicShell>
  );
}
