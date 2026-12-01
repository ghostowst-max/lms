'use client';

import { FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Alert, Button, Input, Select, Table, useToast } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useLoad } from '@/lib/use-load';

interface Competence {
  id: string;
  code: string;
  libelle: string;
  parentId: string | null;
  matiereId: string;
  niveauId: string;
}
interface Ref {
  id: string;
  nom: string;
}
interface Report {
  total: number;
  crees: number;
  erreurs: { ligne: number; message: string }[];
}

export default function CompetencesPage() {
  const t = useTranslations('admin.competences');
  const u = useTranslations('admin.users');
  const s = useTranslations('admin.structure');
  const c = useTranslations('common');
  const toast = useToast();
  const [matiereId, setMatiereId] = useState('');
  const [niveauId, setNiveauId] = useState('');
  const [report, setReport] = useState<Report | null>(null);

  const matieres = useLoad<Ref[]>('/matieres');
  const niveaux = useLoad<Ref[]>('/niveaux');
  const query = new URLSearchParams();
  if (matiereId) query.set('matiereId', matiereId);
  if (niveauId) query.set('niveauId', niveauId);
  const list = useLoad<Competence[]>(`/competences?${query.toString()}`);
  const rows = list.data ?? [];
  const byId = new Map(rows.map((r) => [r.id, r]));

  async function onCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = new FormData(form);
    try {
      await api('/competences', {
        method: 'POST',
        body: {
          code: d.get('code'),
          libelle: d.get('libelle'),
          matiereId: d.get('matiereId'),
          niveauId: d.get('niveauId'),
          parentId: d.get('parentId') || null,
        },
      });
      toast('success', s('created'));
      form.reset();
      list.reload();
    } catch (err) {
      toast(
        'error',
        err instanceof ApiError && err.status === 409 ? s('conflict') : c('genericError'),
      );
    }
  }

  async function onImport(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const file = new FormData(e.currentTarget).get('fichier');
    if (!(file instanceof File) || file.size === 0) return;
    const form = new FormData();
    form.append('fichier', file);
    try {
      setReport(await api<Report>('/imports/competences', { method: 'POST', form }));
      list.reload();
    } catch {
      toast('error', c('genericError'));
    }
  }

  return (
    <div className="space-y-10">
      <section aria-labelledby="comp-title">
        <h1 id="comp-title" className="mb-4 text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight">
          {t('title')}
        </h1>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Select
            label={t('filterSubject')}
            value={matiereId}
            onChange={(e) => setMatiereId(e.target.value)}
          >
            <option value="">—</option>
            {(matieres.data ?? []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.nom}
              </option>
            ))}
          </Select>
          <Select
            label={t('filterLevel')}
            value={niveauId}
            onChange={(e) => setNiveauId(e.target.value)}
          >
            <option value="">—</option>
            {(niveaux.data ?? []).map((n) => (
              <option key={n.id} value={n.id}>
                {n.nom}
              </option>
            ))}
          </Select>
        </div>
        <Table
          caption={t('title')}
          empty={c('empty')}
          rows={rows}
          rowKey={(r) => r.id}
          columns={[
            {
              header: c('code'),
              cell: (r) => <span className={r.parentId ? 'ps-6' : 'font-semibold'}>{r.code}</span>,
            },
            { header: t('label'), cell: (r) => r.libelle },
            {
              header: t('parent'),
              cell: (r) => (r.parentId ? (byId.get(r.parentId)?.code ?? '') : ''),
            },
          ]}
        />
      </section>

      <section aria-labelledby="comp-add">
        <h2 id="comp-add" className="mb-3 text-xl font-bold">
          {t('add')}
        </h2>
        <form onSubmit={onCreate} className="grid gap-x-4 sm:grid-cols-2">
          <Select name="matiereId" label={c('subject')} required>
            {(matieres.data ?? []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.nom}
              </option>
            ))}
          </Select>
          <Select name="niveauId" label={c('level')} required>
            {(niveaux.data ?? []).map((n) => (
              <option key={n.id} value={n.id}>
                {n.nom}
              </option>
            ))}
          </Select>
          <Input name="code" label={c('code')} required maxLength={40} />
          <Input name="libelle" label={t('label')} required maxLength={300} />
          <Select name="parentId" label={t('parent')}>
            <option value="">{t('none')}</option>
            {rows.map((r) => (
              <option key={r.id} value={r.id}>
                {r.code} – {r.libelle}
              </option>
            ))}
          </Select>
          <div className="self-end pb-4">
            <Button type="submit">{t('add')}</Button>
          </div>
        </form>
      </section>

      <section aria-labelledby="comp-import">
        <h2 id="comp-import" className="mb-3 text-xl font-bold">
          {t('importTitle')}
        </h2>
        <form onSubmit={onImport} className="max-w-lg">
          <div className="mb-4">
            <label htmlFor="comp-file" className="mb-1.5 block text-sm font-semibold text-text">
              {u('importFile')}
            </label>
            <input
              id="comp-file"
              name="fichier"
              type="file"
              accept=".csv,text/csv"
              required
              aria-describedby="comp-help"
              className="block min-h-11 w-full"
            />
            <p id="comp-help" className="mt-1 text-sm text-muted">
              {t('importHelp')}
            </p>
          </div>
          <Button type="submit">{u('importRun')}</Button>
        </form>
        {report && (
          <div className="mt-6" aria-live="polite">
            <Alert kind={report.erreurs.length > 0 ? 'error' : 'success'}>
              {u('reportSummary', {
                created: report.crees,
                total: report.total,
                errors: report.erreurs.length,
              })}
            </Alert>
            {report.erreurs.length > 0 && (
              <Table
                caption={u('report')}
                empty={c('empty')}
                rows={report.erreurs}
                rowKey={(r) => `${r.ligne}-${r.message}`}
                columns={[
                  { header: u('line'), cell: (r) => r.ligne },
                  { header: u('message'), cell: (r) => r.message },
                ]}
              />
            )}
          </div>
        )}
      </section>
    </div>
  );
}
