'use client';

import { type FormEvent, useState } from 'react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import {
  AdminFilters,
  AdminLoadState,
  AdminResults,
  AdminSearch,
  AdminSelect,
  filterOptions,
  matchesSearch,
} from '@/components/admin-management';
import { ICONS } from '@/components/sidebar-shell';
import {
  Badge,
  Button,
  Card,
  Icon,
  ICON_PATHS,
  Input,
  Modal,
  Select,
  Table,
  buttonClass,
  useToast,
} from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useLoad } from '@/lib/use-load';

interface Classe {
  id: string;
  nom: string;
  anneeScolaire: string;
  archivee: boolean;
  niveau: { nom: string };
  _count: { inscriptions: number; coursClasses: number };
}

function CreationClasse({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (nom: string) => void;
}) {
  const t = useTranslations('admin.structure');
  const c = useTranslations('common');
  const liste = useTranslations('admin.classDirectory');
  const toast = useToast();
  const niveaux = useLoad<{ id: string; nom: string }[]>(open ? '/niveaux' : null);
  const [saving, setSaving] = useState(false);
  const now = new Date();
  const debut = now.getFullYear() - (now.getMonth() < 8 ? 1 : 0);

  async function creer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    try {
      const created = await api<{ nom: string }>('/classes', {
        method: 'POST',
        body: {
          nom: form.get('nom'),
          niveauId: form.get('niveauId'),
          anneeScolaire: form.get('anneeScolaire'),
        },
      });
      toast('success', t('created'));
      onCreated(created.nom);
    } catch (error) {
      toast(
        'error',
        error instanceof ApiError && error.status === 409 ? t('conflict') : c('genericError'),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={t('addClass')} closeDisabled={saving}>
      {open && (niveaux.error || !niveaux.data) && (
        <AdminLoadState error={niveaux.error} reload={niveaux.reload} />
      )}
      {open && niveaux.data?.length === 0 && !niveaux.error && (
        <p className="text-sm text-muted">
          {liste('noLevels')}{' '}
          <Link href="/admin/structure#levels" className="font-semibold text-primary underline">
            {t('addLevel')}
          </Link>
        </p>
      )}
      {open && !niveaux.error && !!niveaux.data?.length && (
        <form onSubmit={creer}>
          <fieldset disabled={saving}>
            <Input name="nom" label={c('name')} required maxLength={80} />
            <Select name="niveauId" label={c('level')} required defaultValue="">
              <option value="">{liste('pickLevel')}</option>
              {niveaux.data.map((n) => (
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
              defaultValue={`${debut}-${debut + 1}`}
            />
            <Button type="submit">{saving ? c('loading') : c('create')}</Button>
          </fieldset>
        </form>
      )}
    </Modal>
  );
}

export default function ClassesPage() {
  const t = useTranslations('admin.school');
  const c = useTranslations('common');
  const m = useTranslations('admin.management');
  const l = useTranslations('admin.classDirectory');
  const structure = useTranslations('admin.structure');
  const f = useFormatter();
  const locale = useLocale();
  const { user } = useAuth();
  const classes = useLoad<Classe[]>('/classes?archivees=true&effectifs=true');
  const [query, setQuery] = useState('');
  const [niveau, setNiveau] = useState('');
  const [annee, setAnnee] = useState('');
  const [statut, setStatut] = useState('active');
  const [tri, setTri] = useState('asc');
  const [vue, setVue] = useState<'cards' | 'table'>('cards');
  const [open, setOpen] = useState(false);
  const list = classes.data ?? [];
  const compare = (a: string, b: string) => a.localeCompare(b, locale, { numeric: true });
  const niveaux = filterOptions(
    list.map((k) => k.niveau.nom),
    compare,
  );
  const annees = filterOptions(
    list.map((k) => k.anneeScolaire),
    compare,
  ).reverse();
  const active = list.filter(({ archivee }) => !archivee);
  const filtered = Boolean(query.trim() || niveau || annee || statut !== 'active');
  const rows = list
    .filter(
      (k) =>
        matchesSearch(query, k.nom, k.niveau.nom, k.anneeScolaire) &&
        (!niveau || k.niveau.nom === niveau) &&
        (!annee || k.anneeScolaire === annee) &&
        (statut === '' || k.archivee === (statut === 'archived')),
    )
    .sort((a, b) => {
      if (tri === 'desc') return compare(b.nom, a.nom);
      if (tri === 'students')
        return b._count.inscriptions - a._count.inscriptions || compare(a.nom, b.nom);
      if (tri === 'year') return compare(b.anneeScolaire, a.anneeScolaire) || compare(a.nom, b.nom);
      return compare(a.nom, b.nom);
    });
  const metrics = [
    {
      label: l('activeClasses'),
      value: active.length,
      icon: ICONS.school,
      tone: 'bg-primary-soft text-primary-soft-fg',
    },
    {
      label: l('enrolments'),
      value: active.reduce((sum, k) => sum + k._count.inscriptions, 0),
      icon: ICONS.student,
      tone: 'bg-info-bg text-info',
    },
    {
      label: l('publications'),
      value: active.reduce((sum, k) => sum + k._count.coursClasses, 0),
      icon: ICONS.book,
      tone: 'bg-success-bg text-success',
    },
    {
      label: l('archivedClasses'),
      value: list.length - active.length,
      icon: ICON_PATHS.history,
      tone: 'bg-warning-bg text-warning',
    },
  ];
  const resetFilters = () => {
    setQuery('');
    setNiveau('');
    setAnnee('');
    setStatut('active');
    setTri('asc');
  };
  const statutClasse = (k: Classe) => (
    <Badge tone={k.archivee ? 'neutral' : 'success'}>{l(k.archivee ? 'archived' : 'active')}</Badge>
  );
  const ouvrir = (k: Classe) => (
    <Link
      href={`/admin/classes/${k.id}`}
      className={buttonClass('secondary', 'sm')}
      aria-label={`${t('open')} ${k.nom}`}
    >
      {t('open')} <Icon d={ICON_PATHS.arrow} size={16} className="rtl:rotate-180" />
    </Link>
  );

  return (
    <div className="space-y-5">
      <header className="hero flex flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-8 sm:py-8">
        <div className="flex min-w-0 items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary-soft-fg">
            <Icon d={ICONS.school} size={26} />
          </span>
          <div>
            <h1 className="text-3xl leading-tight text-text">{t('title')}</h1>
            <p className="mt-1 text-sm text-muted sm:text-base">{t('intro')}</p>
          </div>
        </div>
        {user?.role === 'ADMINISTRATEUR' && (
          <Button onClick={() => setOpen(true)}>
            <Icon d={ICON_PATHS.plus} /> {structure('addClass')}
          </Button>
        )}
      </header>

      {(classes.error || !classes.data) && (
        <AdminLoadState error={classes.error} reload={classes.reload} />
      )}
      {classes.data && (
        <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {metrics.map(({ label, value, icon, tone }) => (
            <div key={label} className="card flex min-w-0 flex-col gap-3 p-4">
              <span className={`grid size-9 place-items-center rounded-xl ${tone}`}>
                <Icon d={icon} size={19} />
              </span>
              <div>
                <dt className="break-words text-sm font-medium text-muted">{label}</dt>
                <dd className="mt-1 font-display text-3xl font-extrabold leading-none tabular-nums text-text">
                  {f.number(value)}
                </dd>
              </div>
            </div>
          ))}
        </dl>
      )}

      <AdminFilters onReset={filtered || tri !== 'asc' ? resetFilters : undefined}>
        <AdminSearch value={query} onChange={setQuery} placeholder={m('searchClasses')} />
        <AdminSelect label={l('status')} value={statut} onChange={setStatut}>
          <option value="active">{l('activeClasses')}</option>
          <option value="archived">{l('archivedClasses')}</option>
          <option value="">{t('back')}</option>
        </AdminSelect>
        <AdminSelect label={c('level')} value={niveau} onChange={setNiveau}>
          <option value="">{m('allLevels')}</option>
          {niveaux.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </AdminSelect>
        <AdminSelect label={c('year')} value={annee} onChange={setAnnee}>
          <option value="">{m('allYears')}</option>
          {annees.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </AdminSelect>
        <AdminSelect label={m('sort')} value={tri} onChange={setTri}>
          <option value="asc">{m('ascending')}</option>
          <option value="desc">{m('descending')}</option>
          <option value="students">{l('sortStudents')}</option>
          <option value="year">{l('sortYear')}</option>
        </AdminSelect>
      </AdminFilters>

      {classes.data && (
        <section aria-labelledby="class-results" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="class-results" className="text-xl">
              {l('directory')}
            </h2>
            <div
              role="group"
              aria-label={l('view')}
              className="flex flex-wrap gap-1 rounded-xl border border-border bg-surface p-1"
            >
              {(['cards', 'table'] as const).map((mode) => (
                <Button
                  key={mode}
                  size="sm"
                  variant={vue === mode ? 'secondary' : 'ghost'}
                  aria-pressed={vue === mode}
                  onClick={() => setVue(mode)}
                >
                  <Icon d={mode === 'cards' ? ICONS.dashboard : ICONS.classes} size={16} />{' '}
                  {l(mode)}
                </Button>
              ))}
            </div>
          </div>
          <AdminResults
            key={JSON.stringify([query, niveau, annee, statut, tri])}
            rows={rows}
            total={list.length}
          >
            {(page) =>
              vue === 'table' ? (
                <Table
                  caption={t('title')}
                  empty={m('noResults')}
                  rows={page}
                  rowKey={(r) => r.id}
                  columns={[
                    {
                      header: c('class'),
                      cell: (k) => <span className="font-semibold text-text">{k.nom}</span>,
                    },
                    {
                      header: c('level'),
                      cell: (k) => <Badge tone="accent">{k.niveau.nom}</Badge>,
                    },
                    { header: c('year'), cell: (k) => k.anneeScolaire },
                    { header: l('status'), cell: statutClasse },
                    { header: t('students'), cell: (k) => f.number(k._count.inscriptions) },
                    { header: m('assignedCourses'), cell: (k) => f.number(k._count.coursClasses) },
                    { header: c('actions'), cell: (k) => ouvrir(k) },
                  ]}
                />
              ) : page.length ? (
                <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {page.map((k) => (
                    <li key={k.id} className="card flex min-w-0 flex-col overflow-hidden">
                      <div className="border-b border-border px-4 py-4 [background:var(--gradient-hero)]">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary-soft-fg">
                            <Icon d={ICONS.school} size={20} />
                          </span>
                          {statutClasse(k)}
                        </div>
                        <h3 className="mt-3 break-words text-xl text-text">{k.nom}</h3>
                        <p className="mt-1 text-sm text-muted">
                          {k.niveau.nom} · {k.anneeScolaire}
                        </p>
                      </div>
                      <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                        <dl className="grid grid-cols-2 gap-3">
                          <div>
                            <dt className="text-xs font-medium text-muted">{t('students')}</dt>
                            <dd className="mt-1 text-lg font-bold tabular-nums text-text">
                              {f.number(k._count.inscriptions)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs font-medium text-muted">
                              {m('assignedCourses')}
                            </dt>
                            <dd className="mt-1 text-lg font-bold tabular-nums text-text">
                              {f.number(k._count.coursClasses)}
                            </dd>
                          </div>
                        </dl>
                        <div className="flex justify-end">{ouvrir(k)}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <Card>
                  <p className="text-center text-muted">{m('noResults')}</p>
                </Card>
              )
            }
          </AdminResults>
        </section>
      )}
      {user?.role === 'ADMINISTRATEUR' && (
        <CreationClasse
          open={open}
          onClose={() => setOpen(false)}
          onCreated={(nom) => {
            resetFilters();
            setQuery(nom);
            classes.reload();
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}
