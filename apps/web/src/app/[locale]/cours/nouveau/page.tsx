'use client';

import { FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { BackLink } from '@/components/back-link';
import { Alert, Button, Input, Select } from '@/components/ui';
import { useRouter } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import { Ref } from '@/lib/exercices';
import { useLoad } from '@/lib/use-load';

function Content() {
  const t = useTranslations('cours');
  const c = useTranslations('common');
  const router = useRouter();
  const matieres = useLoad<Ref[]>('/matieres');
  const niveaux = useLoad<Ref[]>('/niveaux');
  const [erreur, setErreur] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    try {
      const res = await api<{ id: string }>('/cours', {
        method: 'POST',
        body: {
          titre: d.get('titre'),
          description: String(d.get('description') ?? '') || undefined,
          matiereId: d.get('matiereId'),
          niveauId: d.get('niveauId'),
        },
      });
      router.push(`/cours/${res.id}/edition`);
    } catch (err) {
      setErreur(
        err instanceof ApiError && err.status === 403 ? t('errForbidden') : c('genericError'),
      );
    }
  }

  return (
    <AppShell>
      <BackLink href="/cours">{t('backToList')}</BackLink>
      <h1 className="mb-6 text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight">{t('newTitle')}</h1>
      <form onSubmit={onSubmit} className="card max-w-2xl p-6 sm:p-8" noValidate>
        {erreur && <Alert kind="error">{erreur}</Alert>}
        <Input name="titre" label={t('fields.title')} required maxLength={200} />
        <div className="mb-4">
          <label htmlFor="description" className="mb-1.5 block text-sm font-semibold text-text">
            {t('fields.description')}
          </label>
          <textarea id="description" name="description" className="field min-h-20" />
        </div>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Select name="matiereId" label={t('fields.subject')} required>
            {(matieres.data ?? []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.nom}
              </option>
            ))}
          </Select>
          <Select name="niveauId" label={t('fields.level')} required>
            {(niveaux.data ?? []).map((n) => (
              <option key={n.id} value={n.id}>
                {n.nom}
              </option>
            ))}
          </Select>
        </div>
        <Button type="submit">{c('create')}</Button>
      </form>
    </AppShell>
  );
}

export default function NouveauCoursPage() {
  return (
    <RequireAuth roles={['ENSEIGNANT', 'ADMINISTRATEUR']}>
      <Content />
    </RequireAuth>
  );
}
