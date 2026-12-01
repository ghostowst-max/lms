'use client';

import { FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CreateUserModal } from '@/components/create-user-modal';
import { Alert, Button, Modal, Select, Table, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useLoad } from '@/lib/use-load';

interface UserRow {
  id: string;
  prenom: string;
  nom: string;
  email: string;
  role: string;
  actif: boolean;
}
interface Report {
  total: number;
  crees: number;
  erreurs: { ligne: number; message: string }[];
}

export default function UsersPage() {
  const t = useTranslations('admin.users');
  const c = useTranslations('common');
  const roles = useTranslations('roles');
  const toast = useToast();
  const { user: me } = useAuth();
  const users = useLoad<UserRow[]>('/utilisateurs');
  const [report, setReport] = useState<Report | null>(null);
  const [toErase, setToErase] = useState<UserRow | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const classes = useLoad<{ id: string; nom: string }[]>('/classes');
  const s = useTranslations('admin.school');

  async function toggle(u: UserRow) {
    try {
      await api(`/utilisateurs/${u.id}/actif`, { method: 'PATCH', body: { actif: !u.actif } });
      users.reload();
    } catch {
      toast('error', c('genericError'));
    }
  }

  async function exportUser(u: UserRow) {
    const data = await api<unknown>(`/rgpd/utilisateurs/${u.id}/export`);
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = `export-${u.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function erase() {
    if (!toErase) return;
    try {
      await api(`/rgpd/utilisateurs/${toErase.id}`, { method: 'DELETE' });
      toast('success', t('erased'));
      users.reload();
    } catch {
      toast('error', c('genericError'));
    } finally {
      setToErase(null);
    }
  }

  async function onImport(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const kind = String(data.get('kind'));
    const file = data.get('fichier');
    if (!(file instanceof File) || file.size === 0) return;
    const form = new FormData();
    form.append('fichier', file);
    try {
      setReport(await api<Report>(`/imports/${kind}`, { method: 'POST', form }));
      users.reload();
    } catch {
      toast('error', c('genericError'));
    }
  }

  return (
    <div className="space-y-10">
      <section aria-labelledby="users-title">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h1 id="users-title" className="text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight">
            {t('title')}
          </h1>
          <Button onClick={() => setCreateOpen(true)}>+ {s('addUser')}</Button>
        </div>
        <Table
          caption={t('title')}
          empty={c('empty')}
          rows={users.data ?? []}
          rowKey={(r) => r.id}
          columns={[
            { header: c('name'), cell: (r) => `${r.prenom} ${r.nom}` },
            { header: t('email'), cell: (r) => r.email },
            { header: t('role'), cell: (r) => roles(r.role) },
            { header: t('status'), cell: (r) => (r.actif ? t('active') : t('inactive')) },
            {
              header: c('actions'),
              cell: (r) => (
                <div className="flex flex-wrap gap-2">
                  {r.id !== me?.id && (
                    <Button variant="secondary" onClick={() => toggle(r)}>
                      {r.actif ? t('deactivate') : t('activate')}
                    </Button>
                  )}
                  <Button variant="secondary" onClick={() => exportUser(r)}>
                    {t('export')}
                  </Button>
                  {r.id !== me?.id && (
                    <Button variant="danger" onClick={() => setToErase(r)}>
                      {t('erase')}
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </section>

      <section aria-labelledby="import-title">
        <h2 id="import-title" className="mb-3 text-xl font-bold">
          {t('importTitle')}
        </h2>
        <form onSubmit={onImport} className="max-w-lg">
          <Select name="kind" label={t('importKind')}>
            <option value="eleves">{t('eleves')}</option>
            <option value="enseignants">{t('enseignants')}</option>
          </Select>
          <div className="mb-4">
            <label htmlFor="csv-file" className="mb-1.5 block text-sm font-semibold text-text">
              {t('importFile')}
            </label>
            <input
              id="csv-file"
              name="fichier"
              type="file"
              accept=".csv,text/csv"
              required
              aria-describedby="csv-help"
              className="block min-h-11 w-full"
            />
            <p id="csv-help" className="mt-1 text-sm text-muted">
              {t('importHelp')}
            </p>
          </div>
          <Button type="submit">{t('importRun')}</Button>
        </form>

        {report && (
          <div className="mt-6" aria-live="polite">
            <h3 className="mb-2 font-semibold">{t('report')}</h3>
            <Alert kind={report.erreurs.length > 0 ? 'error' : 'success'}>
              {t('reportSummary', {
                created: report.crees,
                total: report.total,
                errors: report.erreurs.length,
              })}
            </Alert>
            {report.erreurs.length > 0 && (
              <Table
                caption={t('report')}
                empty={c('empty')}
                rows={report.erreurs}
                rowKey={(r) => `${r.ligne}-${r.message}`}
                columns={[
                  { header: t('line'), cell: (r) => r.ligne },
                  { header: t('message'), cell: (r) => r.message },
                ]}
              />
            )}
          </div>
        )}
      </section>

      <CreateUserModal
        open={createOpen}
        classes={classes.data ?? []}
        onClose={() => setCreateOpen(false)}
        onCreated={users.reload}
      />

      <Modal open={toErase !== null} title={t('erase')} onClose={() => setToErase(null)}>
        <p>{t('eraseConfirm', { name: toErase ? `${toErase.prenom} ${toErase.nom}` : '' })}</p>
        <div className="mt-4">
          <Button variant="danger" onClick={erase}>
            {c('confirm')}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
