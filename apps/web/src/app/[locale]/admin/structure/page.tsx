'use client';

import { FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Button, Input, Select, Table, useToast } from '@/components/ui';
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
  const c = useTranslations('common');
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

  return (
    <div className="space-y-10">
      <section aria-labelledby="levels">
        <h1 id="levels" className="mb-4 text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight">
          {t('levels')}
        </h1>
        <Table
          caption={t('levels')}
          empty={c('empty')}
          rows={niveaux.data ?? []}
          rowKey={(r) => r.id}
          columns={[
            { header: c('name'), cell: (r) => r.nom },
            { header: c('order'), cell: (r) => r.ordre },
            {
              header: c('actions'),
              cell: (r) => (
                <Button
                  variant="secondary"
                  onClick={() => remove(`/niveaux/${r.id}`, niveaux.reload)}
                  aria-label={`${c('delete')} ${r.nom}`}
                >
                  {c('delete')}
                </Button>
              ),
            },
          ]}
        />
        <form
          className="mt-4 grid gap-x-4 sm:grid-cols-3"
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
          <div className="self-end pb-4">
            <Button type="submit">{t('addLevel')}</Button>
          </div>
        </form>
      </section>

      <section aria-labelledby="subjects">
        <h2 id="subjects" className="mb-3 text-xl font-bold">
          {t('subjects')}
        </h2>
        <Table
          caption={t('subjects')}
          empty={c('empty')}
          rows={matieres.data ?? []}
          rowKey={(r) => r.id}
          columns={[
            { header: c('code'), cell: (r) => r.code },
            { header: c('name'), cell: (r) => r.nom },
            {
              header: c('actions'),
              cell: (r) => (
                <Button
                  variant="secondary"
                  onClick={() => remove(`/matieres/${r.id}`, matieres.reload)}
                  aria-label={`${c('delete')} ${r.nom}`}
                >
                  {c('delete')}
                </Button>
              ),
            },
          ]}
        />
        <form
          className="mt-4 grid gap-x-4 sm:grid-cols-3"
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
          <Input name="code" label={c('code')} required maxLength={20} pattern="[A-Za-z0-9_]+" />
          <div className="self-end pb-4">
            <Button type="submit">{t('addSubject')}</Button>
          </div>
        </form>
      </section>

      <section aria-labelledby="classes">
        <h2 id="classes" className="mb-3 text-xl font-bold">
          {t('classes')}
        </h2>
        <Table
          caption={t('classes')}
          empty={c('empty')}
          rows={classes.data ?? []}
          rowKey={(r) => r.id}
          columns={[
            { header: c('class'), cell: (r) => r.nom },
            { header: c('level'), cell: (r) => r.niveau.nom },
            { header: c('year'), cell: (r) => r.anneeScolaire },
          ]}
        />
        <form
          className="mt-4 grid gap-x-4 sm:grid-cols-4"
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
          <div className="self-end pb-4">
            <Button type="submit">{t('addClass')}</Button>
          </div>
        </form>
      </section>
    </div>
  );
}
