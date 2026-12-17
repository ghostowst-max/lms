'use client';

import { FormEvent, Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ConsoleHeader } from '@/components/console-header';
import { ICONS } from '@/components/sidebar-shell';
import {
  Alert,
  Badge,
  Button,
  Icon,
  ICON_PATHS,
  Input,
  Modal,
  Select,
  useToast,
} from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useLoad } from '@/lib/use-load';
import { ConsoleLoadState, ConsoleSearch } from '../console-ui';

interface Etab {
  id: string;
  nom: string;
  slug: string;
}
interface UserRow {
  id: string;
  prenom: string;
  nom: string;
  email: string;
  role: string;
  actif: boolean;
  totpActive: boolean;
  etablissement: { id: string; nom: string };
}

const ROLES = [
  'SUPER_ADMIN',
  'ADMINISTRATEUR',
  'RESPONSABLE_PEDAGOGIQUE',
  'ENSEIGNANT',
  'PARENT',
  'ELEVE',
];

function Utilisateurs({ initialSchool }: { initialSchool: string }) {
  const t = useTranslations('superAdmin');
  const c = useTranslations('common');
  const roles = useTranslations('roles');
  const toast = useToast();
  const [school, setSchool] = useState(initialSchool);
  const [role, setRole] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<
    'create' | { type: 'reset' | 'toggle'; user: UserRow } | null
  >(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const params = new URLSearchParams();
  if (school) params.set('etablissementId', school);
  if (role) params.set('role', role);
  if (query) params.set('q', query);
  const etabs = useLoad<Etab[]>('/super-admin/etablissements');
  const users = useLoad<UserRow[]>(`/super-admin/utilisateurs?${params.toString()}`);
  const loading = users.loading || query !== search.trim();
  const rows = users.data ?? [];
  const schools = etabs.data ?? [];
  const selectedSchoolKnown = schools.some((etab) => etab.id === school);
  const invitationSchools = schools.filter((etab) => etab.slug !== 'plateforme-ikenas');
  const title =
    !dialog || dialog === 'create'
      ? t('addAdmin')
      : t(
          dialog.type === 'reset' ? 'resetPassword' : dialog.user.actif ? 'deactivate' : 'activate',
        );

  function openDialog(value: typeof dialog) {
    setError(null);
    setDialog(value);
  }

  async function run(fn: () => Promise<unknown>, message: string) {
    if (saving) return;
    setError(null);
    setSaving(true);
    try {
      await fn();
      toast('success', message);
      setDialog(null);
      users.reload();
    } catch (e) {
      setError(e instanceof ApiError && e.status === 409 ? t('conflict') : c('genericError'));
    } finally {
      setSaving(false);
    }
  }

  function onCreateAdmin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    void run(
      () =>
        api('/super-admin/administrateurs', {
          method: 'POST',
          body: {
            etablissementId: String(data.get('etablissementId')),
            prenom: String(data.get('prenom')),
            nom: String(data.get('nom')),
            email: String(data.get('email')),
          },
        }),
      t('adminCreated'),
    );
  }

  function confirmAction() {
    if (!dialog || dialog === 'create') return;
    const { type, user } = dialog;
    if (type === 'reset') {
      void run(
        () =>
          api(`/super-admin/utilisateurs/${user.id}/reinitialiser-mot-de-passe`, {
            method: 'POST',
          }),
        t('resetSent'),
      );
      return;
    }
    void run(
      () =>
        api(`/super-admin/utilisateurs/${user.id}/actif`, {
          method: 'PATCH',
          body: { actif: !user.actif },
        }),
      user.actif ? t('deactivated') : t('activated'),
    );
  }

  return (
    <div className="space-y-6">
      <ConsoleHeader title={t('nav.users')} intro={t('usersIntro')} icon={ICONS.users}>
        <Button variant="secondary" onClick={() => openDialog('create')}>
          <Icon d={ICON_PATHS.plus} size={18} />
          {t('addAdmin')}
        </Button>
      </ConsoleHeader>

      <section aria-labelledby="sa-users" className="card">
        <div className="space-y-3 border-b border-border p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="sa-users" className="text-lg">
              {t('allAccounts')}
            </h2>
            {!loading && !users.error && (
              <p role="status" className="text-sm text-muted">
                {rows.length === 500
                  ? t('accountLimit')
                  : t('accountCount', { count: rows.length })}
              </p>
            )}
          </div>
          <div className="grid gap-x-3 gap-y-2 sm:grid-cols-2 xl:grid-cols-[1.2fr_1fr_1fr_auto] xl:items-start [&_div:has(>select)]:mb-0 [&_div:has(>select)>label]:sr-only">
            <div className="sm:col-span-2 xl:col-span-1">
              <ConsoleSearch
                label={t('search')}
                value={search}
                onChange={setSearch}
                maxLength={100}
              />
            </div>
            <Select
              label={t('etablissement')}
              value={school}
              onChange={(e) => setSchool(e.target.value)}
            >
              <option value="">{t('allSchools')}</option>
              {school && !selectedSchoolKnown && (
                <option value={school}>{t('etablissement')}</option>
              )}
              {schools.map((etab) => (
                <option key={etab.id} value={etab.id}>
                  {etab.nom}
                </option>
              ))}
            </Select>
            <Select label={t('role')} value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="">{t('allRoles')}</option>
              {ROLES.map((key) => (
                <option key={key} value={key}>
                  {roles(key)}
                </option>
              ))}
            </Select>
            {(school || role || search) && (
              <Button
                variant="ghost"
                onClick={() => {
                  setSchool('');
                  setRole('');
                  setSearch('');
                  setQuery('');
                }}
              >
                {t('clearFilters')}
              </Button>
            )}
          </div>
          {etabs.error && <ConsoleLoadState {...etabs} />}
        </div>

        {loading || users.error ? (
          <ConsoleLoadState loading={loading} error={users.error} reload={users.reload} />
        ) : rows.length ? (
          <ul className="divide-y divide-border">
            {rows.map((user) => {
              const name = `${user.prenom} ${user.nom}`;
              return (
                <li
                  key={user.id}
                  className="grid gap-2 px-4 py-4 sm:px-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)_auto] xl:items-center xl:gap-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary-soft-fg"
                    >
                      {Array.from(user.prenom)[0]}
                      {Array.from(user.nom)[0]}
                    </span>
                    <div className="min-w-0">
                      <p className="break-words font-semibold text-text">{name}</p>
                      <p
                        className="break-all text-sm text-muted"
                        dir="ltr"
                        style={{ textAlign: 'match-parent' }}
                      >
                        {user.email}
                      </p>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <p className="mb-1 flex items-center gap-1.5 text-sm text-muted">
                      <Icon d={ICONS.school} size={16} />
                      <span className="min-w-0 break-words">{user.etablissement.nom}</span>
                    </p>
                    <div className="flex flex-wrap gap-1">
                      <Badge>{roles(user.role)}</Badge>
                      <Badge tone={user.actif ? 'success' : 'warning'}>
                        {t(user.actif ? 'active' : 'inactive')}
                      </Badge>
                      {user.totpActive && <Badge tone="info">2FA</Badge>}
                    </div>
                  </div>
                  {user.role === 'SUPER_ADMIN' ? (
                    <p className="flex items-center gap-1.5 text-sm text-muted xl:justify-self-end">
                      <Icon d={ICON_PATHS.shield} size={16} />
                      {t('protected')}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-label={`${t('resetPassword')} · ${name}`}
                        onClick={() => openDialog({ type: 'reset', user })}
                      >
                        {t('resetShort')}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className={user.actif ? '!text-danger' : ''}
                        aria-label={`${t(user.actif ? 'deactivate' : 'activate')} · ${name}`}
                        onClick={() => openDialog({ type: 'toggle', user })}
                      >
                        {t(user.actif ? 'deactivate' : 'activate')}
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="p-8 text-center text-sm text-muted">
            {t(school || role || query ? 'noResults' : 'usersEmpty')}
          </p>
        )}
      </section>

      <Modal
        open={dialog !== null}
        title={title}
        onClose={() => setDialog(null)}
        closeDisabled={saving}
        closeLabel={c('cancel')}
      >
        {error && <Alert kind="error">{error}</Alert>}
        {dialog === 'create' && (
          <form onSubmit={onCreateAdmin} aria-busy={saving}>
            <Select
              name="etablissementId"
              label={t('etablissement')}
              required
              defaultValue={invitationSchools.some((etab) => etab.id === school) ? school : ''}
            >
              <option value="" disabled>
                {t('choose')}
              </option>
              {invitationSchools.map((etab) => (
                <option key={etab.id} value={etab.id}>
                  {etab.nom}
                </option>
              ))}
            </Select>
            {!etabs.loading && !etabs.error && !invitationSchools.length && (
              <p className="mb-4 text-sm text-muted">{t('schoolsEmpty')}</p>
            )}
            <div className="grid gap-x-3 sm:grid-cols-2">
              <Input name="prenom" label={t('firstName')} required maxLength={80} />
              <Input name="nom" label={c('name')} required maxLength={80} />
            </div>
            <Input name="email" type="email" label={t('email')} required hint={t('inviteHint')} />
            <Button type="submit" disabled={saving || !invitationSchools.length}>
              {saving ? t('saving') : t('addAdminSubmit')}
            </Button>
          </form>
        )}
        {dialog && dialog !== 'create' && (
          <div aria-busy={saving}>
            <p className="mb-4">
              {t(
                dialog.type === 'reset'
                  ? 'confirmReset'
                  : dialog.user.actif
                    ? 'confirmDeactivate'
                    : 'confirmActivate',
                {
                  name: `${dialog.user.prenom} ${dialog.user.nom}`,
                },
              )}
            </p>
            <Button
              variant={dialog.type === 'toggle' && dialog.user.actif ? 'danger' : 'primary'}
              onClick={confirmAction}
              disabled={saving}
            >
              {saving ? t('saving') : c('confirm')}
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}

function UtilisateursAvecFiltres() {
  const initialSchool = useSearchParams().get('ecole') ?? '';
  return <Utilisateurs key={initialSchool} initialSchool={initialSchool} />;
}

export default function UtilisateursPage() {
  return (
    <Suspense fallback={<ConsoleLoadState loading />}>
      <UtilisateursAvecFiltres />
    </Suspense>
  );
}
