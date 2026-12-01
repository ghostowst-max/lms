'use client';

import { FormEvent, Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Alert, Badge, Button, Input, Modal, Select, Table, useToast } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useLoad } from '@/lib/use-load';

interface Etab {
  id: string;
  nom: string;
  slug: string;
  _count: { utilisateurs: number };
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

const ICON_RESET = 'M4 12a8 8 0 0114-5.3L20 9M20 4v5h-5M20 12a8 8 0 01-14 5.3L4 15M4 20v-5h5';
const ICON_BAN = 'M12 21a9 9 0 100-18 9 9 0 000 18zM5.6 5.6l12.8 12.8';
const ICON_OK = 'M12 21a9 9 0 100-18 9 9 0 000 18zM8 12l3 3 5-6';

/** Action en symbole seul : le nom accessible et l'infobulle portent le libellé. */
function IconAction({
  label,
  path,
  onClick,
  danger = false,
}: {
  label: string;
  path: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`btn btn-icon ${danger ? 'is-danger' : ''}`}
    >
      <svg
        viewBox="0 0 24 24"
        width="20"
        height="20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={path} />
      </svg>
    </button>
  );
}

function Utilisateurs() {
  const t = useTranslations('superAdmin');
  const c = useTranslations('common');
  const roles = useTranslations('roles');
  const toast = useToast();
  const initial = useSearchParams().get('ecole') ?? '';
  const [etabFiltre, setEtabFiltre] = useState(initial);
  const [roleFiltre, setRoleFiltre] = useState('');
  const [q, setQ] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);

  const params = new URLSearchParams();
  if (etabFiltre) params.set('etablissementId', etabFiltre);
  if (roleFiltre) params.set('role', roleFiltre);
  if (q.trim()) params.set('q', q.trim());
  const etabs = useLoad<Etab[]>('/super-admin/etablissements');
  const users = useLoad<UserRow[]>(`/super-admin/utilisateurs?${params.toString()}`);

  async function run(fn: () => Promise<unknown>, ok: string): Promise<boolean> {
    setError(null);
    try {
      await fn();
      toast('success', ok);
      users.reload();
      etabs.reload();
      return true;
    } catch (e) {
      setError(e instanceof ApiError && e.status === 409 ? t('conflict') : c('genericError'));
      return false;
    }
  }

  async function onCreateAdmin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = new FormData(form);
    const ok = await run(
      () =>
        api('/super-admin/administrateurs', {
          method: 'POST',
          body: {
            etablissementId: String(d.get('etablissementId')),
            prenom: String(d.get('prenom')),
            nom: String(d.get('nom')),
            email: String(d.get('email')),
          },
        }),
      t('adminCreated'),
    );
    if (ok) {
      form.reset();
      setAdminOpen(false);
    }
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[clamp(28px,3.4vw,38px)] leading-tight text-text">
            {t('nav.users')}
          </h1>
          <p className="mt-1 text-lg">{t('usersIntro')}</p>
        </div>
        <Button
          onClick={() => {
            setError(null);
            setAdminOpen(true);
          }}
        >
          + {t('addAdmin')}
        </Button>
      </header>
      {error && !adminOpen && <Alert kind="error">{error}</Alert>}

      <section aria-labelledby="sa-users">
        <h2 id="sa-users" className="mb-3 text-xl font-bold">
          {t('allAccounts')}
        </h2>
        <Alert kind="success">{t('noPassword')}</Alert>
        <div className="mb-2 flex flex-wrap items-end gap-x-4">
          <div className="mb-4 w-full sm:w-80">
            <label htmlFor="sa-search" className="sr-only">
              {t('search')}
            </label>
            <div className="relative">
              <svg
                viewBox="0 0 24 24"
                width="20"
                height="20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-muted"
              >
                <path d="M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4" />
              </svg>
              <input
                id="sa-search"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('search')}
                className="h-11 w-full rounded-full border-[1.5px] border-control bg-surface ps-11 pe-4 text-[15px] text-text placeholder:text-muted focus:border-primary"
              />
            </div>
          </div>
          <Select
            label={t('etablissement')}
            value={etabFiltre}
            onChange={(e) => setEtabFiltre(e.target.value)}
          >
            <option value="">{t('all')}</option>
            {(etabs.data ?? []).map((e) => (
              <option key={e.id} value={e.id}>
                {e.nom} ({e._count.utilisateurs})
              </option>
            ))}
          </Select>
          <Select
            label={t('role')}
            value={roleFiltre}
            onChange={(e) => setRoleFiltre(e.target.value)}
          >
            <option value="">{t('all')}</option>
            {[
              'SUPER_ADMIN',
              'ADMINISTRATEUR',
              'RESPONSABLE_PEDAGOGIQUE',
              'ENSEIGNANT',
              'PARENT',
              'ELEVE',
            ].map((r) => (
              <option key={r} value={r}>
                {roles(r)}
              </option>
            ))}
          </Select>
        </div>
        <Table
          caption={t('allAccounts')}
          empty={c('empty')}
          rows={users.data ?? []}
          rowKey={(r) => r.id}
          columns={[
            { header: c('name'), cell: (r) => `${r.prenom} ${r.nom}` },
            { header: t('email'), cell: (r) => r.email },
            { header: t('role'), cell: (r) => roles(r.role) },
            { header: t('etablissement'), cell: (r) => r.etablissement.nom },
            {
              header: t('status'),
              cell: (r) => (
                <span className="flex flex-wrap gap-1">
                  <Badge tone={r.actif ? 'success' : 'warning'}>
                    {r.actif ? t('active') : t('inactive')}
                  </Badge>
                  {r.totpActive && <Badge tone="info">2FA</Badge>}
                </span>
              ),
            },
            {
              header: c('actions'),
              cell: (r) =>
                r.role === 'SUPER_ADMIN' ? (
                  <span className="text-muted">{t('protected')}</span>
                ) : (
                  <div className="flex gap-2">
                    <IconAction
                      label={`${t('resetPassword')} : ${r.prenom} ${r.nom}`}
                      path={ICON_RESET}
                      onClick={() =>
                        run(
                          () =>
                            api(`/super-admin/utilisateurs/${r.id}/reinitialiser-mot-de-passe`, {
                              method: 'POST',
                            }),
                          t('resetSent'),
                        )
                      }
                    />
                    <IconAction
                      label={`${r.actif ? t('deactivate') : t('activate')} : ${r.prenom} ${r.nom}`}
                      path={r.actif ? ICON_BAN : ICON_OK}
                      danger={r.actif}
                      onClick={() =>
                        run(
                          () =>
                            api(`/super-admin/utilisateurs/${r.id}/actif`, {
                              method: 'PATCH',
                              body: { actif: !r.actif },
                            }),
                          r.actif ? t('deactivated') : t('activated'),
                        )
                      }
                    />
                  </div>
                ),
            },
          ]}
        />
      </section>
      <Modal open={adminOpen} title={t('addAdmin')} onClose={() => setAdminOpen(false)}>
        {error && <Alert kind="error">{error}</Alert>}
        <form onSubmit={onCreateAdmin}>
          <Select name="etablissementId" label={t('etablissement')} required defaultValue="">
            <option value="" disabled>
              {t('choose')}
            </option>
            {(etabs.data ?? [])
              .filter((e) => e.slug !== 'plateforme-ikenas')
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nom}
                </option>
              ))}
          </Select>
          <Input name="prenom" label={t('firstName')} required maxLength={80} />
          <Input name="nom" label={c('name')} required maxLength={80} />
          <Input name="email" type="email" label={t('email')} required hint={t('inviteHint')} />
          <Button type="submit">{t('addAdminSubmit')}</Button>
        </form>
      </Modal>
    </div>
  );
}

export default function UtilisateursPage() {
  return (
    <Suspense fallback={null}>
      <Utilisateurs />
    </Suspense>
  );
}
