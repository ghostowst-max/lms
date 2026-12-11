'use client';

import { FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Alert, Button, Input, Select } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { Ref } from '@/lib/exercices';
import { useLoad } from '@/lib/use-load';

export function FormulaireNouveauCours({ onCreated }: { onCreated: (id: string) => void }) {
  const t = useTranslations('cours');
  const c = useTranslations('common');
  const matieres = useLoad<Ref[]>('/matieres');
  const niveaux = useLoad<Ref[]>('/niveaux');
  const [erreur, setErreur] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    setErreur(null);
    setSaving(true);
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
      onCreated(res.id);
    } catch (err) {
      setErreur(
        err instanceof ApiError && err.status === 403 ? t('errForbidden') : c('genericError'),
      );
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <fieldset disabled={saving}>
        {erreur && <Alert kind="error">{erreur}</Alert>}
        <Input name="titre" label={t('fields.title')} required maxLength={200} />
        <div className="mb-4">
          <label htmlFor="description" className="mb-1.5 block text-sm font-semibold text-text">
            {t('fields.description')}
          </label>
          <textarea
            id="description"
            name="description"
            className="field min-h-20"
            maxLength={2000}
          />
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
        {(matieres.error || niveaux.error) && <Alert kind="error">{c('genericError')}</Alert>}
        <Button type="submit" disabled={!matieres.data?.length || !niveaux.data?.length}>
          {saving ? c('loading') : c('create')}
        </Button>
      </fieldset>
    </form>
  );
}
