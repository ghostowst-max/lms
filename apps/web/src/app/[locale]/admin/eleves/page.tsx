'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  AdminFilters,
  AdminHeader,
  AdminLoadState,
  AdminResults,
  AdminSearch,
  AdminSelect,
  matchesSearch,
} from '@/components/admin-management';
import { CreateUserModal } from '@/components/create-user-modal';
import { ICONS } from '@/components/sidebar-shell';
import { Badge, Button, Icon, ICON_PATHS, Table, buttonClass, useToast } from '@/components/ui';
import { Personnage } from '@/components/personnage';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/use-load';

interface Eleve {
  id: string;
  prenom: string;
  nom: string;
  email: string;
  actif: boolean;
  genre: 'F' | 'M' | null;
  classes: { id: string; nom: string }[];
}

export default function ElevesPage() {
  const t = useTranslations('admin.side');
  const s = useTranslations('admin.school');
  const u = useTranslations('admin.users');
  const c = useTranslations('common');
  const m = useTranslations('admin.management');
  const fiche = useTranslations('admin.studentDetail');
  const locale = useLocale();
  const toast = useToast();
  const eleves = useLoad<Eleve[]>('/ecole/eleves');
  const classes = useLoad<{ id: string; nom: string }[]>('/classes');
  const [q, setQ] = useState('');
  const [classe, setClasse] = useState('');
  const [statut, setStatut] = useState('');
  const [tri, setTri] = useState('asc');
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<Record<string, boolean>>({});

  const classOptions = Array.from(
    new Map(
      [...(eleves.data ?? []).flatMap((e) => e.classes), ...(classes.data ?? [])].map((k) => [
        k.id,
        k,
      ]),
    ).values(),
  ).sort((a, b) => a.nom.localeCompare(b.nom, locale));
  const rows = (eleves.data ?? [])
    .filter(
      (e) =>
        matchesSearch(q, e.prenom, e.nom, e.email) &&
        (!statut || e.actif === (statut === 'active')) &&
        (!classe ||
          (classe === 'none' ? e.classes.length === 0 : e.classes.some((k) => k.id === classe))),
    )
    .sort((a, b) => {
      const order = a.nom.localeCompare(b.nom, locale) || a.prenom.localeCompare(b.prenom, locale);
      return tri === 'asc' ? order : -order;
    });
  const filtered = Boolean(q.trim() || classe || statut);

  async function changerGenre(e: Eleve, genre: string) {
    setPending((previous) => ({ ...previous, [e.id]: true }));
    try {
      await api(`/ecole/utilisateurs/${e.id}/genre`, {
        method: 'PUT',
        body: { genre: genre === 'F' || genre === 'M' ? genre : null },
      });
      toast('success', t('genreSaved'));
      eleves.reload();
    } catch {
      toast('error', c('genericError'));
    } finally {
      setPending((previous) => ({ ...previous, [e.id]: false }));
    }
  }

  async function toggle(e: Eleve) {
    setPending((previous) => ({ ...previous, [e.id]: true }));
    try {
      await api(`/utilisateurs/${e.id}/actif`, { method: 'PATCH', body: { actif: !e.actif } });
      toast('success', e.actif ? t('deactivated') : t('activated'));
      eleves.reload();
    } catch {
      toast('error', c('genericError'));
    } finally {
      setPending((previous) => ({ ...previous, [e.id]: false }));
    }
  }

  return (
    <div className="space-y-6">
      <AdminHeader
        title={t('students')}
        description={t('studentsIntro')}
        icon={ICONS.student}
        actions={
          <Button onClick={() => setOpen(true)}>
            <Icon d={ICON_PATHS.plus} /> {s('addStudent')}
          </Button>
        }
      />

      <AdminFilters
        onReset={
          filtered || tri !== 'asc'
            ? () => {
                setQ('');
                setClasse('');
                setStatut('');
                setTri('asc');
              }
            : undefined
        }
      >
        <AdminSearch value={q} onChange={setQ} placeholder={t('search')} />
        <AdminSelect label={c('class')} value={classe} onChange={setClasse}>
          <option value="">{t('allClasses')}</option>
          <option value="none">{t('noClass')}</option>
          {classOptions.map((k) => (
            <option key={k.id} value={k.id}>
              {k.nom}
            </option>
          ))}
        </AdminSelect>
        <AdminSelect label={u('status')} value={statut} onChange={setStatut}>
          <option value="">{m('allStatuses')}</option>
          <option value="active">{u('active')}</option>
          <option value="inactive">{u('inactive')}</option>
        </AdminSelect>
        <AdminSelect label={m('sort')} value={tri} onChange={setTri}>
          <option value="asc">{m('ascending')}</option>
          <option value="desc">{m('descending')}</option>
        </AdminSelect>
      </AdminFilters>

      {(eleves.error || !eleves.data) && (
        <AdminLoadState error={eleves.error} reload={eleves.reload} />
      )}
      {classes.error && <AdminLoadState error reload={classes.reload} />}
      {eleves.data && (
        <AdminResults
          key={JSON.stringify([q, classe, statut, tri])}
          rows={rows}
          total={eleves.data.length}
        >
          {(page) => (
            <Table
              caption={t('students')}
              empty={filtered ? m('noResults') : c('empty')}
              rows={page}
              rowKey={(r) => r.id}
              columns={[
                {
                  header: c('name'),
                  cell: (r) => (
                    <span className="flex items-center gap-3">
                      {r.genre ? (
                        <Personnage genre={r.genre} graine={r.id} taille={36} />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-bold text-muted"
                        >
                          {r.prenom[0]}
                          {r.nom[0]}
                        </span>
                      )}
                      <span className="font-semibold text-text">
                        {r.prenom} {r.nom}
                      </span>
                    </span>
                  ),
                },
                {
                  header: t('genre'),
                  cell: (r) => (
                    <select
                      value={r.genre ?? ''}
                      disabled={pending[r.id]}
                      onChange={(ev) => changerGenre(r, ev.target.value)}
                      aria-label={`${t('genre')} : ${r.prenom} ${r.nom}`}
                      className="field h-10 min-w-28 py-1 text-sm"
                    >
                      <option value="">{t('genreNone')}</option>
                      <option value="F">{t('genreF')}</option>
                      <option value="M">{t('genreM')}</option>
                    </select>
                  ),
                },
                {
                  header: u('email'),
                  cell: (r) => <span className="text-sm text-muted">{r.email}</span>,
                },
                {
                  header: c('class'),
                  cell: (r) =>
                    r.classes.length === 0 ? (
                      <span className="text-sm text-muted">{t('noClass')}</span>
                    ) : (
                      <span className="flex flex-wrap gap-1">
                        {r.classes.map((k) => (
                          <Link key={k.id} href={`/admin/classes/${k.id}`}>
                            <Badge tone="accent">{k.nom}</Badge>
                          </Link>
                        ))}
                      </span>
                    ),
                },
                {
                  header: u('status'),
                  cell: (r) => (
                    <Badge tone={r.actif ? 'success' : 'warning'}>
                      {r.actif ? u('active') : u('inactive')}
                    </Badge>
                  ),
                },
                {
                  header: c('actions'),
                  cell: (r) => (
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/admin/eleves/${r.id}`}
                        className={buttonClass('secondary', 'sm')}
                        aria-label={fiche('openFor', { name: `${r.prenom} ${r.nom}` })}
                      >
                        {fiche('open')}
                      </Link>
                      <button
                        type="button"
                        onClick={() => toggle(r)}
                        disabled={pending[r.id]}
                        aria-label={`${r.actif ? u('deactivate') : u('activate')} : ${r.prenom} ${r.nom}`}
                        title={r.actif ? u('deactivate') : u('activate')}
                        className={`btn btn-icon ${r.actif ? 'is-danger' : ''}`}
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
                          <path
                            d={
                              r.actif
                                ? 'M12 21a9 9 0 100-18 9 9 0 000 18zM5.6 5.6l12.8 12.8'
                                : 'M12 21a9 9 0 100-18 9 9 0 000 18zM8 12l3 3 5-6'
                            }
                          />
                        </svg>
                      </button>
                    </div>
                  ),
                },
              ]}
            />
          )}
        </AdminResults>
      )}

      <CreateUserModal
        open={open}
        fixedRole="ELEVE"
        classes={classes.data ?? []}
        onClose={() => setOpen(false)}
        onCreated={eleves.reload}
      />
    </div>
  );
}
