'use client';

import { FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Alert, Button, Input, Modal, Table, useToast } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import { useLoad } from '@/lib/use-load';

interface Etab {
  id: string;
  nom: string;
  slug: string;
  pays: string;
  createdAt: string;
  _count: { utilisateurs: number };
}

export default function EcolesPage() {
  const t = useTranslations('superAdmin');
  const c = useTranslations('common');
  const toast = useToast();
  const etabs = useLoad<Etab[]>('/super-admin/etablissements');
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  async function onCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = new FormData(form);
    setError(null);
    try {
      await api('/super-admin/etablissements', {
        method: 'POST',
        body: { nom: String(d.get('nom')), slug: String(d.get('slug')) },
      });
      toast('success', t('etabCreated'));
      form.reset();
      setOpen(false);
      etabs.reload();
    } catch (err) {
      setError(err instanceof ApiError && err.status === 409 ? t('conflict') : c('genericError'));
    }
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[clamp(28px,3.4vw,38px)] leading-tight text-text">
            {t('nav.schools')}
          </h1>
          <p className="mt-1 text-lg">{t('schoolsIntro')}</p>
        </div>
        <Button
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
        >
          + {t('addEtab')}
        </Button>
      </header>
      {error && !open && <Alert kind="error">{error}</Alert>}

      <Table
        caption={t('nav.schools')}
        empty={c('empty')}
        rows={(etabs.data ?? []).filter((e) => e.slug !== 'plateforme-ikenas')}
        rowKey={(r) => r.id}
        columns={[
          { header: c('name'), cell: (r) => r.nom },
          { header: t('etabCode'), cell: (r) => r.slug },
          { header: t('accounts'), cell: (r) => r._count.utilisateurs },
          {
            header: c('actions'),
            cell: (r) => (
              <Link
                href={`/super-admin/utilisateurs?ecole=${r.id}`}
                className="font-semibold text-primary underline"
              >
                {t('seeUsers')}
              </Link>
            ),
          },
        ]}
      />

      <Modal open={open} title={t('addEtab')} onClose={() => setOpen(false)}>
        {error && <Alert kind="error">{error}</Alert>}
        <form onSubmit={onCreate}>
          <Input name="nom" label={t('etabName')} required minLength={2} maxLength={120} />
          <Input
            name="slug"
            label={t('etabCode')}
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            hint={t('etabCodeHint')}
          />
          <Button type="submit">{t('addEtabSubmit')}</Button>
        </form>
      </Modal>
    </div>
  );
}
