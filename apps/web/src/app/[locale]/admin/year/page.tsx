'use client';

import { FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Alert, Button, Input, Select } from '@/components/ui';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/use-load';

interface Classe {
  id: string;
  nom: string;
  anneeScolaire: string;
}

export default function YearPage() {
  const t = useTranslations('admin.year');
  const c = useTranslations('common');
  const [source, setSource] = useState('2025-2026');
  const [target, setTarget] = useState('2026-2027');
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{
    classesArchivees: number;
    elevesReaffectes: number;
  } | null>(null);
  const [error, setError] = useState(false);
  const classes = useLoad<Classe[]>('/classes');

  const sources = (classes.data ?? []).filter((x) => x.anneeScolaire === source);
  const targets = (classes.data ?? []).filter((x) => x.anneeScolaire === target);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(false);
    try {
      const correspondances = Object.entries(mapping)
        .filter(([, cible]) => cible)
        .map(([classeSourceId, classeCibleId]) => ({ classeSourceId, classeCibleId }));
      setResult(
        await api('/annee/passage', {
          method: 'POST',
          body: { anneeSource: source, anneeCible: target, correspondances },
        }),
      );
      classes.reload();
    } catch {
      setError(true);
    }
  }

  return (
    <section aria-labelledby="year-title">
      <h1 id="year-title" className="mb-3 text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight">
        {t('title')}
      </h1>
      <p className="mb-4 text-muted">{t('intro')}</p>
      {error && <Alert kind="error">{c('genericError')}</Alert>}
      {result && (
        <Alert kind="success">
          {t('done', { archived: result.classesArchivees, moved: result.elevesReaffectes })}
        </Alert>
      )}
      <form onSubmit={onSubmit} className="max-w-xl">
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Input
            label={t('source')}
            value={source}
            onChange={(e) => setSource(e.target.value)}
            pattern="\d{4}-\d{4}"
            required
          />
          <Input
            label={t('target')}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            pattern="\d{4}-\d{4}"
            required
          />
        </div>
        {sources.map((s) => (
          <Select
            key={s.id}
            label={t('mapping', { name: s.nom })}
            value={mapping[s.id] ?? ''}
            onChange={(e) => setMapping((m) => ({ ...m, [s.id]: e.target.value }))}
          >
            <option value="">{t('noTarget')}</option>
            {targets.map((tc) => (
              <option key={tc.id} value={tc.id}>
                {tc.nom}
              </option>
            ))}
          </Select>
        ))}
        <Button type="submit">{t('run')}</Button>
      </form>
    </section>
  );
}
