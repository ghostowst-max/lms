'use client';

import { FormEvent } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { AdminHeader, AdminLoadState, AdminSectionHeading } from '@/components/admin-management';
import { ICONS } from '@/components/sidebar-shell';
import {
  Badge,
  Button,
  Card,
  Icon,
  ICON_PATHS,
  Input,
  Select,
  Table,
  useToast,
} from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useLoad } from '@/lib/use-load';

interface Niveau {
  id: string;
  nom: string;
  ordre: number;
}
interface Matiere {
  id: string;
  nom: string;
  code: string;
}
interface Classe {
  id: string;
  nom: string;
  anneeScolaire: string;
  niveau: { nom: string };
}

export default function StructurePage() {
  const t = useTranslations('admin.structure');
  const a = useTranslations('admin.nav');
  const c = useTranslations('common');
  const fnum = useFormatter();
  const toast = useToast();
  const niveaux = useLoad<Niveau[]>('/niveaux');
  const matieres = useLoad<Matiere[]>('/matieres');
  const classes = useLoad<Classe[]>('/classes');

  async function submit(
    e: FormEvent<HTMLFormElement>,
    path: string,
    body: Record<string, unknown>,
    reload: () => void,
  ) {
    e.preventDefault();
    const form = e.currentTarget;
    try {
      await api(path, { method: 'POST', body });
      toast('success', t('created'));
      form.reset();
      reload();
    } catch (err) {
      toast(
        'error',
        err instanceof ApiError && err.status === 409 ? t('conflict') : c('genericError'),
      );
    }
  }

  async function remove(path: string, reload: () => void) {
    try {
      await api(path, { method: 'DELETE' });
      toast('success', t('deleted'));
      reload();
    } catch (err) {
      toast(
        'error',
        err instanceof ApiError && err.status === 409 ? t('conflict') : c('genericError'),
      );
    }
  }

  const f = (e: FormEvent<HTMLFormElement>) => new FormData(e.currentTarget);
  const sections = [
    { id: 'levels', title: t('levels'), icon: ICON_PATHS.layers, count: niveaux.data?.length },
    { id: 'subjects', title: t('subjects'), icon: ICONS.book, count: matieres.data?.length },
    { id: 'classes', title: t('classes'), icon: ICONS.school, count: classes.data?.length },
  ];

  return (
    <div className="space-y-7">
      <AdminHeader title={a('structure')} description={t('intro')} icon={ICONS.school} />
      <nav aria-label={a('structure')} className="grid gap-3 sm:grid-cols-3">
        {sections.map(({ id, title, icon, count }) => (
          <a
            key={id}
            href={`#${id}`}
            className="card card-hover flex min-w-0 items-center gap-3 p-4"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-soft-fg">
              <Icon d={icon} size={19} />
            </span>
            <span className="flex-1 break-words font-semibold text-text">{title}</span>
            {count !== undefined && <Badge>{fnum.number(count)}</Badge>}
          </a>
        ))}
      </nav>
      <section aria-labelledby="levels">
        <AdminSectionHeading id="levels" title={t('levels')} icon={ICON_PATHS.layers} />
        <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
          {(niveaux.error || !niveaux.data) && (
            <AdminLoadState error={niveaux.error} reload={niveaux.reload} />
          )}
          {niveaux.data && (
            <Table
              caption={t('levels')}
              empty={c('empty')}
              rows={niveaux.data ?? []}
              rowKey={(r) => r.id}
              columns={[
                {
                  header: c('name'),
                  cell: (r) => <span className="font-semibold text-text">{r.nom}</span>,
                },
                { header: c('order'), cell: (r) => <Badge>{r.ordre}</Badge> },
                {
                  header: c('actions'),
                  cell: (r) => (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-danger hover:bg-danger-bg"
                      onClick={() => remove(`/niveaux/${r.id}`, niveaux.reload)}
                      aria-label={`${c('delete')} ${r.nom}`}
                    >
                      <Icon d={ICON_PATHS.trash} size={16} /> {c('delete')}
                    </Button>
                  ),
                },
              ]}
            />
          )}
          <Card className="xl:sticky xl:top-4">
            <h3 className="mb-4 text-base">{t('addLevel')}</h3>
            <form
              onSubmit={(e) =>
                submit(
                  e,
                  '/niveaux',
                  { nom: f(e).get('nom'), ordre: Number(f(e).get('ordre')) },
                  niveaux.reload,
                )
              }
            >
              <Input name="nom" label={c('name')} required maxLength={80} />
              <Input
                name="ordre"
                label={c('order')}
                type="number"
                min={0}
                max={100}
                defaultValue={0}
                required
              />
              <Button type="submit">
                <Icon d={ICON_PATHS.plus} size={17} /> {c('create')}
              </Button>
            </form>
          </Card>
        </div>
      </section>

      <section aria-labelledby="subjects">
        <AdminSectionHeading id="subjects" title={t('subjects')} icon={ICONS.book} />
        <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
          {(matieres.error || !matieres.data) && (
            <AdminLoadState error={matieres.error} reload={matieres.reload} />
          )}
          {matieres.data && (
            <Table
              caption={t('subjects')}
              empty={c('empty')}
              rows={matieres.data ?? []}
              rowKey={(r) => r.id}
              columns={[
                { header: c('code'), cell: (r) => <Badge tone="accent">{r.code}</Badge> },
                { header: c('name'), cell: (r) => r.nom },
                {
                  header: c('actions'),
                  cell: (r) => (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-danger hover:bg-danger-bg"
                      onClick={() => remove(`/matieres/${r.id}`, matieres.reload)}
                      aria-label={`${c('delete')} ${r.nom}`}
                    >
                      <Icon d={ICON_PATHS.trash} size={16} /> {c('delete')}
                    </Button>
                  ),
                },
              ]}
            />
          )}
          <Card className="xl:sticky xl:top-4">
            <h3 className="mb-4 text-base">{t('addSubject')}</h3>
            <form
              onSubmit={(e) =>
                submit(
                  e,
                  '/matieres',
                  { nom: f(e).get('nom'), code: String(f(e).get('code')).toUpperCase() },
                  matieres.reload,
                )
              }
            >
              <Input name="nom" label={c('name')} required maxLength={80} />
              <Input
                name="code"
                label={c('code')}
                required
                maxLength={20}
                pattern="[A-Za-z0-9_]+"
              />
              <Button type="submit">
                <Icon d={ICON_PATHS.plus} size={17} /> {c('create')}
              </Button>
            </form>
          </Card>
        </div>
      </section>

      <section aria-labelledby="classes">
        <AdminSectionHeading id="classes" title={t('classes')} icon={ICONS.school} />
        <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
          {(classes.error || !classes.data) && (
            <AdminLoadState error={classes.error} reload={classes.reload} />
          )}
          {classes.data && (
            <Table
              caption={t('classes')}
              empty={c('empty')}
              rows={classes.data ?? []}
              rowKey={(r) => r.id}
              columns={[
                { header: c('class'), cell: (r) => r.nom },
                { header: c('level'), cell: (r) => <Badge tone="accent">{r.niveau.nom}</Badge> },
                { header: c('year'), cell: (r) => r.anneeScolaire },
              ]}
            />
          )}
          <Card className="xl:sticky xl:top-4">
            <h3 className="mb-4 text-base">{t('addClass')}</h3>
            <form
              onSubmit={(e) =>
                submit(
                  e,
                  '/classes',
                  {
                    nom: f(e).get('nom'),
                    niveauId: f(e).get('niveauId'),
                    anneeScolaire: f(e).get('anneeScolaire'),
                  },
                  classes.reload,
                )
              }
            >
              <Input name="nom" label={c('name')} required maxLength={80} />
              <Select name="niveauId" label={c('level')} required>
                {(niveaux.data ?? []).map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.nom}
                  </option>
                ))}
              </Select>
              <Input
                name="anneeScolaire"
                label={c('year')}
                hint={t('yearFormat')}
                pattern="\d{4}-\d{4}"
                required
                defaultValue="2025-2026"
              />
              <Button type="submit" disabled={!niveaux.data?.length}>
                <Icon d={ICON_PATHS.plus} size={17} /> {c('create')}
              </Button>
            </form>
          </Card>
        </div>
      </section>
    </div>
  );
}
