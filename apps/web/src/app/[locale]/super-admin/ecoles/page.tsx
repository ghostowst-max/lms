'use client';

import { FormEvent, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ConsoleHeader } from '@/components/console-header';
import { ICONS } from '@/components/sidebar-shell';
import { Alert, Badge, Button, Icon, ICON_PATHS, Input, Modal, useToast } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import { useLoad } from '@/lib/use-load';
import { ConsoleLoadState, ConsoleSearch } from '../console-ui';

interface Etab {
  id: string;
  nom: string;
  slug: string;
  _count: { utilisateurs: number };
}

export default function EcolesPage() {
  const t = useTranslations('superAdmin');
  const c = useTranslations('common');
  const locale = useLocale();
  const toast = useToast();
  const etabs = useLoad<Etab[]>('/super-admin/etablissements');
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const normalize = (value: string) =>
    value.toLocaleLowerCase(locale).normalize('NFD').replace(/\p{M}/gu, '');
  const query = normalize(search.trim());
  const ecoles = (etabs.data ?? []).filter(
    (ecole) =>
      ecole.slug !== 'plateforme-ikenas' &&
      (!query || normalize(ecole.nom).includes(query) || ecole.slug.includes(query)),
  );

  async function onCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    const form = e.currentTarget;
    const d = new FormData(form);
    setError(null);
    setSaving(true);
    try {
      await api('/super-admin/etablissements', {
        method: 'POST',
        body: { nom: String(d.get('nom')), slug: String(d.get('slug')) },
      });
      toast('success', t('etabCreated'));
      form.reset();
      setOpen(false);
      setSearch('');
      etabs.reload();
    } catch (err) {
      setError(err instanceof ApiError && err.status === 409 ? t('conflict') : c('genericError'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <ConsoleHeader title={t('nav.schools')} intro={t('schoolsIntro')} icon={ICONS.school}>
        <Button
          variant="secondary"
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
        >
          <Icon d={ICON_PATHS.plus} size={18} />
          {t('addEtab')}
        </Button>
      </ConsoleHeader>

      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="w-full sm:max-w-sm">
          <ConsoleSearch label={t('schoolSearch')} value={search} onChange={setSearch} />
        </div>
        {!etabs.loading && !etabs.error && (
          <p role="status" className="text-sm font-medium text-muted">
            {t('schoolCount', { count: ecoles.length })}
          </p>
        )}
      </div>

      {etabs.loading || etabs.error ? (
        <div className="card">
          <ConsoleLoadState {...etabs} />
        </div>
      ) : ecoles.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          {ecoles.map((ecole) => (
            <li key={ecole.id} className="card flex min-w-0 flex-col">
              <div className="flex flex-1 items-start gap-3 p-5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-soft-fg">
                  <Icon d={ICONS.school} />
                </span>
                <div className="min-w-0">
                  <h2 className="break-words text-lg">{ecole.nom}</h2>
                  <code dir="ltr" className="block break-all text-start text-xs text-muted">
                    {ecole.slug}
                  </code>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-3">
                <Badge tone="info">{t('accountCount', { count: ecole._count.utilisateurs })}</Badge>
                <Link
                  href={`/super-admin/utilisateurs?ecole=${ecole.id}`}
                  aria-label={`${t('seeUsers')} · ${ecole.nom}`}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg text-sm font-semibold text-primary hover:underline"
                >
                  {t('seeUsers')}
                  <Icon d={ICON_PATHS.arrow} size={16} className="rtl:-scale-x-100" />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="card p-8 text-center text-sm text-muted">
          {t(query ? 'noResults' : 'schoolsEmpty')}
        </p>
      )}

      <Modal
        open={open}
        title={t('addEtab')}
        onClose={() => setOpen(false)}
        closeDisabled={saving}
        closeLabel={c('cancel')}
      >
        {error && <Alert kind="error">{error}</Alert>}
        <form onSubmit={onCreate} aria-busy={saving}>
          <Input name="nom" label={t('etabName')} required minLength={2} maxLength={120} />
          <Input
            name="slug"
            label={t('etabCode')}
            dir="ltr"
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            hint={t('etabCodeHint')}
          />
          <Button type="submit" disabled={saving}>
            {saving ? t('saving') : t('addEtabSubmit')}
          </Button>
        </form>
      </Modal>
    </div>
  );
}
