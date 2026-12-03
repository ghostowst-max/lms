'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { CreateUserModal } from '@/components/create-user-modal';
import { Badge, Button, Select, Table, useToast } from '@/components/ui';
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
  const toast = useToast();
  const eleves = useLoad<Eleve[]>('/ecole/eleves');
  const classes = useLoad<{ id: string; nom: string }[]>('/classes');
  const [q, setQ] = useState('');
  const [classe, setClasse] = useState('');
  const [open, setOpen] = useState(false);

  const rows = (eleves.data ?? []).filter((e) => {
    const texte = `${e.prenom} ${e.nom} ${e.email}`.toLowerCase();
    return (
      (!q.trim() || texte.includes(q.trim().toLowerCase())) &&
      (!classe ||
        (classe === 'none' ? e.classes.length === 0 : e.classes.some((k) => k.id === classe)))
    );
  });

  async function changerGenre(e: Eleve, genre: string) {
    try {
      await api(`/ecole/utilisateurs/${e.id}/genre`, {
        method: 'PUT',
        body: { genre: genre === 'F' || genre === 'M' ? genre : null },
      });
      toast('success', t('genreSaved'));
      eleves.reload();
    } catch {
      toast('error', c('genericError'));
    }
  }

  async function toggle(e: Eleve) {
    try {
      await api(`/utilisateurs/${e.id}/actif`, { method: 'PATCH', body: { actif: !e.actif } });
      toast('success', e.actif ? t('deactivated') : t('activated'));
      eleves.reload();
    } catch {
      toast('error', c('genericError'));
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight">{t('students')}</h1>
          <p className="mt-1.5 text-muted">{t('studentsIntro')}</p>
        </div>
        <Button onClick={() => setOpen(true)}>+ {s('addStudent')}</Button>
      </header>

      <div className="flex flex-wrap items-end gap-x-4">
        <div className="mb-4 w-full sm:w-80">
          <label htmlFor="el-search" className="sr-only">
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
              id="el-search"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('search')}
              className="h-11 w-full rounded-full border-[1.5px] border-control bg-surface ps-11 pe-4 text-[15px] text-text placeholder:text-muted focus:border-primary"
            />
          </div>
        </div>
        <Select label={c('class')} value={classe} onChange={(e) => setClasse(e.target.value)}>
          <option value="">{t('allClasses')}</option>
          <option value="none">{t('noClass')}</option>
          {(classes.data ?? []).map((k) => (
            <option key={k.id} value={k.id}>
              {k.nom}
            </option>
          ))}
        </Select>
      </div>

      <Table
        caption={`${t('students')} (${rows.length})`}
        empty={c('empty')}
        rows={rows}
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
                {r.prenom} {r.nom}
              </span>
            ),
          },
          {
            header: t('genre'),
            cell: (r) => (
              <select
                value={r.genre ?? ''}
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
          { header: u('email'), cell: (r) => r.email },
          {
            header: c('class'),
            cell: (r) =>
              r.classes.length === 0 ? (
                <span className="text-muted">—</span>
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
              <button
                type="button"
                onClick={() => toggle(r)}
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
            ),
          },
        ]}
      />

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
