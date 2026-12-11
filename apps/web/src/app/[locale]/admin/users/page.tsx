'use client';

import { FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  AdminFilters,
  AdminHeader,
  AdminLoadState,
  AdminResults,
  AdminSearch,
  AdminSectionHeading,
  AdminSelect,
  AdminStats,
  matchesSearch,
} from '@/components/admin-management';
import { CreateUserModal } from '@/components/create-user-modal';
import { ICONS } from '@/components/sidebar-shell';
import {
  Alert,
  Badge,
  Button,
  Card,
  Icon,
  ICON_PATHS,
  Modal,
  Select,
  Table,
  buttonClass,
  useToast,
} from '@/components/ui';
import { Avatar } from '@/components/stats';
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
  const m = useTranslations('admin.management');
  const side = useTranslations('admin.side');
  const toast = useToast();
  const { user: me } = useAuth();
  const users = useLoad<UserRow[]>('/utilisateurs');
  const [report, setReport] = useState<Report | null>(null);
  const [toErase, setToErase] = useState<UserRow | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [statut, setStatut] = useState('');
  const classes = useLoad<{ id: string; nom: string }[]>('/classes');
  const s = useTranslations('admin.school');
  const list = users.data ?? [];
  const actifs = list.filter((u) => u.actif).length;
  const students = list.filter((u) => u.role === 'ELEVE').length;
  const staff = list.filter(
    (u) => u.role === 'ENSEIGNANT' || u.role.startsWith('RESPONSABLE'),
  ).length;
  const roleOptions = Array.from(new Set(list.map((u) => u.role)));
  const filtered = Boolean(query.trim() || role || statut);
  const rows = list.filter(
    (u) =>
      matchesSearch(query, u.prenom, u.nom, u.email) &&
      (!role || u.role === role) &&
      (!statut || u.actif === (statut === 'active')),
  );

  async function toggle(u: UserRow) {
    try {
      await api(`/utilisateurs/${u.id}/actif`, { method: 'PATCH', body: { actif: !u.actif } });
      users.reload();
    } catch {
      toast('error', c('genericError'));
    }
  }

  async function exportUser(u: UserRow) {
    try {
      const data = await api<unknown>(`/rgpd/utilisateurs/${u.id}/export`);
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = `export-${u.id}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast('error', c('genericError'));
    }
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
    <div className="space-y-6">
      <AdminHeader
        title={t('title')}
        description={t('intro')}
        icon={ICONS.users}
        actions={
          <>
            <a href="#import-title" className={buttonClass('secondary')}>
              {t('importRun')} CSV
            </a>
            <Button onClick={() => setCreateOpen(true)}>
              <Icon d={ICON_PATHS.plus} /> {s('addUser')}
            </Button>
          </>
        }
      />
      {users.data && (
        <AdminStats
          items={[
            { label: t('statTotal'), value: list.length, icon: ICONS.users },
            { label: t('statStudents'), value: students, icon: ICONS.student, tone: 'success' },
            { label: t('statStaff'), value: staff, icon: ICONS.book, tone: 'warning' },
            {
              label: t('statInactive'),
              value: list.length - actifs,
              icon: ICON_PATHS.shield,
              tone: 'muted',
            },
          ]}
        />
      )}
      <section aria-labelledby="users-title" className="space-y-4">
        <AdminSectionHeading
          id="users-title"
          title={t('directory')}
          icon={ICONS.users}
          actions={
            users.data && (
              <div className="flex flex-wrap gap-2">
                <Badge tone="success">{t('activeCount', { count: actifs })}</Badge>
                <Badge>{t('inactiveCount', { count: list.length - actifs })}</Badge>
              </div>
            )
          }
        />
        <AdminFilters
          onReset={
            filtered
              ? () => {
                  setQuery('');
                  setRole('');
                  setStatut('');
                }
              : undefined
          }
        >
          <AdminSearch value={query} onChange={setQuery} placeholder={side('search')} />
          <AdminSelect label={t('role')} value={role} onChange={setRole}>
            <option value="">{t('allRoles')}</option>
            {roleOptions.map((value) => (
              <option key={value} value={value}>
                {roles(value)}
              </option>
            ))}
          </AdminSelect>
          <AdminSelect label={t('status')} value={statut} onChange={setStatut}>
            <option value="">{m('allStatuses')}</option>
            <option value="active">{t('active')}</option>
            <option value="inactive">{t('inactive')}</option>
          </AdminSelect>
        </AdminFilters>
        {(users.error || !users.data) && (
          <AdminLoadState error={users.error} reload={users.reload} />
        )}
        {users.data && (
          <AdminResults key={JSON.stringify([query, role, statut])} rows={rows} total={list.length}>
            {(page) => (
              <Table
                caption={t('title')}
                empty={filtered ? m('noResults') : c('empty')}
                rows={page}
                rowKey={(r) => r.id}
                columns={[
                  {
                    header: c('name'),
                    cell: (r) => (
                      <span className="flex items-center gap-3">
                        <Avatar prenom={r.prenom} nom={r.nom} taille={34} />
                        <span className="font-semibold text-text">
                          {r.prenom} {r.nom}
                        </span>
                      </span>
                    ),
                  },
                  {
                    header: t('email'),
                    cell: (r) => <span className="text-sm text-muted">{r.email}</span>,
                  },
                  {
                    header: t('role'),
                    cell: (r) => (
                      <Badge
                        tone={
                          r.role === 'ELEVE' ? 'info' : r.role === 'PARENT' ? 'neutral' : 'accent'
                        }
                      >
                        {roles(r.role)}
                      </Badge>
                    ),
                  },
                  {
                    header: t('status'),
                    cell: (r) => (
                      <Badge tone={r.actif ? 'success' : 'neutral'}>
                        {r.actif ? t('active') : t('inactive')}
                      </Badge>
                    ),
                  },
                  {
                    header: c('actions'),
                    cell: (r) => (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {r.id !== me?.id && (
                          <Button variant="secondary" size="sm" onClick={() => toggle(r)}>
                            {r.actif ? t('deactivate') : t('activate')}
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => exportUser(r)}
                          title={t('export')}
                          aria-label={`${t('export')} — ${r.prenom} ${r.nom}`}
                        >
                          <Icon d={ICON_PATHS.download} size={17} />
                        </Button>
                        {r.id !== me?.id && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-danger hover:bg-danger-bg"
                            onClick={() => setToErase(r)}
                            title={t('erase')}
                            aria-label={`${t('erase')} — ${r.prenom} ${r.nom}`}
                          >
                            <Icon d={ICON_PATHS.trash} size={17} />
                          </Button>
                        )}
                      </div>
                    ),
                  },
                ]}
              />
            )}
          </AdminResults>
        )}
      </section>

      <section aria-labelledby="import-title" className="scroll-mt-24">
        <Card>
          <AdminSectionHeading id="import-title" title={t('importTitle')} icon={ICON_PATHS.file} />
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
                className="field min-h-11 file:me-3 file:rounded-lg file:border-0 file:bg-primary-soft file:px-3 file:py-1.5 file:font-semibold file:text-primary-soft-fg"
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
        </Card>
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
