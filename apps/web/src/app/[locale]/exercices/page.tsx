'use client';

import { FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import {
  Badge,
  Button,
  buttonClass,
  Icon,
  ICON_PATHS,
  Input,
  PageHeader,
  Select,
  Table,
  useToast,
} from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { ExerciceRow, Ref, TYPES_EXERCICE } from '@/lib/exercices';
import { useLoad } from '@/lib/use-load';

function Content() {
  const t = useTranslations('exercices');
  const c = useTranslations('common');
  const toast = useToast();
  const { user } = useAuth();
  const [filtres, setFiltres] = useState({
    q: '',
    tags: '',
    matiereId: '',
    niveauId: '',
    type: '',
  });
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(filtres)) if (v) params.set(k, v);
  const liste = useLoad<{ total: number; items: ExerciceRow[] }>(`/exercices?${params.toString()}`);
  const matieres = useLoad<Ref[]>('/matieres');
  const niveaux = useLoad<Ref[]>('/niveaux');
  const peutEcrire = user?.role === 'ENSEIGNANT' || user?.role === 'ADMINISTRATEUR';

  function onSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    setFiltres({
      q: String(d.get('q') ?? ''),
      tags: String(d.get('tags') ?? ''),
      matiereId: String(d.get('matiereId') ?? ''),
      niveauId: String(d.get('niveauId') ?? ''),
      type: String(d.get('type') ?? ''),
    });
  }

  async function publier(id: string, entrainement: boolean) {
    try {
      await api(`/exercices/${id}/publier`, { method: 'POST', body: { entrainement } });
      toast('success', t('published'));
      liste.reload();
    } catch {
      toast('error', c('genericError'));
    }
  }

  async function archiver(id: string) {
    try {
      await api(`/exercices/${id}/archiver`, { method: 'POST' });
      liste.reload();
    } catch {
      toast('error', c('genericError'));
    }
  }

  return (
    <AppShell>
      <PageHeader
        title={t('title')}
        actions={
          peutEcrire && (
            <Link href="/exercices/nouveau" className={buttonClass()}>
              <Icon d={ICON_PATHS.plus} size={18} />
              {t('new')}
            </Link>
          )
        }
      />

      <form
        onSubmit={onSearch}
        role="search"
        aria-label={t('search')}
        className="card grid gap-x-4 p-5 pb-1 sm:grid-cols-2 lg:grid-cols-5"
      >
        <Input name="q" label={t('fields.text')} />
        <Input name="tags" label={t('fields.tags')} hint={t('fields.tagsHint')} />
        <Select name="matiereId" label={c('subject')}>
          <option value="">{t('all')}</option>
          {(matieres.data ?? []).map((m) => (
            <option key={m.id} value={m.id}>
              {m.nom}
            </option>
          ))}
        </Select>
        <Select name="niveauId" label={c('level')}>
          <option value="">{t('all')}</option>
          {(niveaux.data ?? []).map((n) => (
            <option key={n.id} value={n.id}>
              {n.nom}
            </option>
          ))}
        </Select>
        <Select name="type" label={t('fields.type')}>
          <option value="">{t('all')}</option>
          {TYPES_EXERCICE.map((x) => (
            <option key={x} value={x}>
              {t(`types.${x}`)}
            </option>
          ))}
        </Select>
        <div className="mb-4 sm:col-span-2 lg:col-span-5">
          <Button type="submit" variant="secondary">
            <Icon d={ICON_PATHS.search} size={18} />
            {t('searchButton')}
          </Button>
        </div>
      </form>

      <div className="mt-6">
        <Table
          caption={t('tableCaption', { n: liste.data?.total ?? 0 })}
          empty={t('empty')}
          rows={liste.data?.items ?? []}
          rowKey={(r) => r.id}
          columns={[
            { header: t('fields.title'), cell: (r) => r.titre },
            { header: t('fields.type'), cell: (r) => t(`types.${r.type}`) },
            { header: t('fields.difficulty'), cell: (r) => t(`difficulties.${r.difficulte}`) },
            { header: t('fields.tags'), cell: (r) => r.tags.join(', ') },
            {
              header: t('fields.status'),
              cell: (r) => (
                <span className="flex flex-wrap gap-1.5">
                  <Badge
                    tone={
                      r.statut === 'PUBLIE'
                        ? 'success'
                        : r.statut === 'ARCHIVE'
                          ? 'neutral'
                          : 'warning'
                    }
                  >
                    {t(`statuses.${r.statut}`)}
                  </Badge>
                  {r.entrainement && <Badge tone="accent">{t('practice')}</Badge>}
                </span>
              ),
            },
            {
              header: c('actions'),
              cell: (r) =>
                peutEcrire && (r.auteurId === user?.id || user?.role === 'ADMINISTRATEUR') ? (
                  <div className="flex flex-wrap gap-2">
                    {r.statut === 'BROUILLON' && (
                      <>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => void publier(r.id, false)}
                        >
                          {t('publish')}
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => void publier(r.id, true)}
                        >
                          {t('publishPractice')}
                        </Button>
                      </>
                    )}
                    {r.statut === 'PUBLIE' && (
                      <Button variant="ghost" size="sm" onClick={() => void archiver(r.id)}>
                        {t('archive')}
                      </Button>
                    )}
                  </div>
                ) : null,
            },
          ]}
        />
      </div>
    </AppShell>
  );
}

export default function ExercicesPage() {
  return (
    <RequireAuth roles={['ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <Content />
    </RequireAuth>
  );
}
