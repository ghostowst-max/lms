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
import { ICONS } from '@/components/sidebar-shell';
import {
  Alert,
  Badge,
  Button,
  Card,
  Icon,
  ICON_PATHS,
  Input,
  Select,
  Table,
  buttonClass,
  useToast,
} from '@/components/ui';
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
  const m = useTranslations('admin.management');
  const toast = useToast();
  const [matiereId, setMatiereId] = useState('');
  const [niveauId, setNiveauId] = useState('');
  const [report, setReport] = useState<Report | null>(null);
  const [search, setSearch] = useState('');

  const matieres = useLoad<Ref[]>('/matieres');
  const niveaux = useLoad<Ref[]>('/niveaux');
  const list = useLoad<Competence[]>('/competences');
  const all = list.data ?? [];
  const byId = new Map(all.map((r) => [r.id, r]));
  const subjects = new Map((matieres.data ?? []).map(({ id, nom }) => [id, nom]));
  const levels = new Map((niveaux.data ?? []).map(({ id, nom }) => [id, nom]));
  const filtered = Boolean(search.trim() || matiereId || niveauId);
  const rows = all.filter(
    (r) =>
      (!matiereId || r.matiereId === matiereId) &&
      (!niveauId || r.niveauId === niveauId) &&
      matchesSearch(search, r.code, r.libelle),
  );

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
    <div className="space-y-6">
      <AdminHeader
        title={t('title')}
        description={t('intro')}
        icon={ICONS.target}
        actions={
          <a href="#comp-add" className={buttonClass()}>
            <Icon d={ICON_PATHS.plus} /> {t('add')}
          </a>
        }
      />
      {list.data && (
        <AdminStats
          items={[
            { label: t('statTotal'), value: all.length, icon: ICONS.target },
            {
              label: t('statRoots'),
              value: all.filter((r) => !r.parentId).length,
              icon: ICON_PATHS.layers,
              tone: 'success',
            },
            {
              label: t('statChildren'),
              value: all.filter((r) => r.parentId).length,
              icon: ICON_PATHS.puzzle,
              tone: 'warning',
            },
            {
              label: c('subject'),
              value: new Set(all.map((r) => r.matiereId)).size,
              icon: ICONS.book,
              tone: 'muted',
            },
          ]}
        />
      )}
      <section aria-labelledby="comp-title" className="space-y-4">
        <AdminSectionHeading id="comp-title" title={t('directory')} icon={ICONS.target} />
        <AdminFilters
          onReset={
            filtered
              ? () => {
                  setSearch('');
                  setMatiereId('');
                  setNiveauId('');
                }
              : undefined
          }
        >
          <AdminSearch value={search} onChange={setSearch} placeholder={t('search')} />
          <AdminSelect label={t('filterSubject')} value={matiereId} onChange={setMatiereId}>
            <option value="">{m('allSubjects')}</option>
            {(matieres.data ?? []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.nom}
              </option>
            ))}
          </AdminSelect>
          <AdminSelect label={t('filterLevel')} value={niveauId} onChange={setNiveauId}>
            <option value="">{m('allLevels')}</option>
            {(niveaux.data ?? []).map((n) => (
              <option key={n.id} value={n.id}>
                {n.nom}
              </option>
            ))}
          </AdminSelect>
        </AdminFilters>
        {matieres.error && <AdminLoadState error reload={matieres.reload} />}
        {niveaux.error && <AdminLoadState error reload={niveaux.reload} />}
        {(list.error || !list.data) && <AdminLoadState error={list.error} reload={list.reload} />}
        {list.data && (
          <AdminResults
            key={JSON.stringify([search, matiereId, niveauId])}
            rows={rows}
            total={all.length}
          >
            {(page) => (
              <Table
                caption={t('title')}
                empty={filtered ? m('noResults') : c('empty')}
                rows={page}
                rowKey={(r) => r.id}
                columns={[
                  {
                    header: c('code'),
                    cell: (r) => <Badge tone={r.parentId ? 'neutral' : 'accent'}>{r.code}</Badge>,
                  },
                  {
                    header: t('label'),
                    cell: (r) => (
                      <span className={r.parentId ? 'ps-4 text-body' : 'font-semibold text-text'}>
                        {r.parentId && (
                          <span aria-hidden="true" className="me-2 text-muted">
                            ↳
                          </span>
                        )}
                        {r.libelle}
                      </span>
                    ),
                  },
                  { header: c('subject'), cell: (r) => subjects.get(r.matiereId) ?? '—' },
                  { header: c('level'), cell: (r) => levels.get(r.niveauId) ?? '—' },
                  {
                    header: t('parent'),
                    cell: (r) => (r.parentId ? (byId.get(r.parentId)?.code ?? '—') : '—'),
                  },
                ]}
              />
            )}
          </AdminResults>
        )}
      </section>

      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="comp-add" className="min-w-0 scroll-mt-24">
          <Card>
            <AdminSectionHeading id="comp-add" title={t('add')} icon={ICON_PATHS.plus} />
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
                {all.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} – {r.libelle}
                  </option>
                ))}
              </Select>
              <div className="self-end pb-4">
                <Button type="submit" disabled={!matieres.data?.length || !niveaux.data?.length}>
                  {c('create')}
                </Button>
              </div>
            </form>
          </Card>
        </section>

        <section aria-labelledby="comp-import" className="min-w-0">
          <Card>
            <AdminSectionHeading id="comp-import" title={t('importTitle')} icon={ICON_PATHS.file} />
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
                  className="field min-h-11 file:me-3 file:rounded-lg file:border-0 file:bg-primary-soft file:px-3 file:py-1.5 file:font-semibold file:text-primary-soft-fg"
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
          </Card>
        </section>
      </div>
    </div>
  );
}
