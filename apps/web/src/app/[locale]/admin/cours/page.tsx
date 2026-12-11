'use client';

import { useState } from 'react';
import Image from 'next/image';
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
import { Partage, type CoursDetail } from '@/components/cours-manager';
import { ICONS } from '@/components/sidebar-shell';
import {
  Badge,
  Button,
  Card,
  Icon,
  ICON_PATHS,
  Modal,
  Table,
  buttonClass,
  useToast,
} from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { couvertureMatiere } from '@/lib/couverture-matiere';
import { useLoad } from '@/lib/use-load';

interface Cours {
  id: string;
  titre: string;
  statut: 'BROUILLON' | 'PUBLIE' | 'ARCHIVE';
  matiere: string;
  niveau: string;
  auteur: string;
  classes: { id: string; nom: string }[];
}

export default function CoursAdminPage() {
  const t = useTranslations('admin.side');
  const s = useTranslations('admin.school');
  const c = useTranslations('common');
  const m = useTranslations('admin.management');
  const l = useTranslations('admin.courseDirectory');
  const view = useTranslations('admin.classDirectory');
  const f = useFormatter();
  const locale = useLocale();
  const { user } = useAuth();
  const toast = useToast();
  const cours = useLoad<Cours[]>('/ecole/cours');
  const classes =
    useLoad<{ id: string; nom: string; niveau: { nom: string }; archivee: boolean }[]>(
      '/classes?archivees=true',
    );
  const [edit, setEdit] = useState<Cours | null>(null);
  const [acces, setAcces] = useState<Cours | null>(null);
  const detail = useLoad<CoursDetail>(acces ? `/cours/${acces.id}` : null);
  const [choisies, setChoisies] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [statut, setStatut] = useState('');
  const [matiere, setMatiere] = useState('');
  const [niveau, setNiveau] = useState('');
  const [classe, setClasse] = useState('');
  const [tri, setTri] = useState('asc');
  const [vue, setVue] = useState<'cards' | 'table'>('cards');
  const [queryClasses, setQueryClasses] = useState('');
  const [saving, setSaving] = useState(false);
  const list = cours.data ?? [];
  const compare = (a: string, b: string) => a.localeCompare(b, locale, { numeric: true });
  const matieres = filterOptions(
    list.map((co) => co.matiere),
    compare,
  );
  const niveaux = filterOptions(
    list.map((co) => co.niveau),
    compare,
  );
  const classOptions = Array.from(
    new Map(
      [...list.flatMap((co) => co.classes), ...(classes.data ?? []).filter((k) => !k.archivee)].map(
        (k) => [k.id, k],
      ),
    ).values(),
  ).sort((a, b) => compare(a.nom, b.nom));
  const filtered = Boolean(query.trim() || statut || matiere || niveau || classe);
  const rows = list
    .filter(
      (co) =>
        matchesSearch(query, co.titre, co.auteur, co.matiere, co.niveau) &&
        (!statut || co.statut === statut) &&
        (!matiere || co.matiere === matiere) &&
        (!niveau || co.niveau === niveau) &&
        (!classe ||
          (classe === 'none' ? co.classes.length === 0 : co.classes.some((k) => k.id === classe))),
    )
    .sort((a, b) => {
      if (tri === 'desc') return compare(b.titre, a.titre);
      if (tri === 'classes')
        return b.classes.length - a.classes.length || compare(a.titre, b.titre);
      return compare(a.titre, b.titre);
    });
  const editableClasses = (classes.data ?? []).filter(
    (k) => !k.archivee || edit?.classes.some((initial) => initial.id === k.id),
  );
  const visibleClasses = editableClasses.filter((k) =>
    matchesSearch(queryClasses, k.nom, k.niveau.nom),
  );

  function ouvrir(co: Cours) {
    setChoisies(new Set(co.classes.map((k) => k.id)));
    setQueryClasses('');
    setEdit(co);
  }

  async function enregistrer() {
    if (!edit || saving || !classes.data || classes.error) return;
    setSaving(true);
    try {
      await api(`/ecole/cours/${edit.id}/classes`, {
        method: 'PUT',
        body: { classeIds: [...choisies] },
      });
      toast('success', t('classesSaved'));
      setEdit(null);
      cours.reload();
    } catch {
      toast('error', c('genericError'));
    } finally {
      setSaving(false);
    }
  }

  const STATUT = { BROUILLON: t('draft'), PUBLIE: t('published'), ARCHIVE: t('archived') } as const;
  const apercu = [
    {
      value: '',
      label: l('all'),
      total: list.length,
      icon: ICON_PATHS.layers,
      tone: 'bg-primary-soft text-primary-soft-fg',
    },
    {
      value: 'PUBLIE',
      label: l('published'),
      total: list.filter((co) => co.statut === 'PUBLIE').length,
      icon: ICON_PATHS.check,
      tone: 'bg-success-bg text-success',
    },
    {
      value: 'BROUILLON',
      label: l('drafts'),
      total: list.filter((co) => co.statut === 'BROUILLON').length,
      icon: ICON_PATHS.pencil,
      tone: 'bg-warning-bg text-warning',
    },
    {
      value: 'ARCHIVE',
      label: l('archived'),
      total: list.filter((co) => co.statut === 'ARCHIVE').length,
      icon: ICON_PATHS.history,
      tone: 'bg-surface-2 text-muted',
    },
  ];
  const badgeStatut = (co: Cours) => (
    <Badge
      tone={co.statut === 'PUBLIE' ? 'success' : co.statut === 'BROUILLON' ? 'warning' : 'neutral'}
    >
      {STATUT[co.statut]}
    </Badge>
  );
  const titreCours = (co: Cours) => (
    <Link
      href={`/admin/cours/${co.id}`}
      className="break-words font-semibold text-text hover:text-primary hover:underline"
    >
      {co.titre}
    </Link>
  );
  const liensClasses = (co: Cours, limite = co.classes.length) =>
    co.classes.length ? (
      <div className="flex flex-wrap items-center gap-1">
        {co.classes.slice(0, limite).map((k) => (
          <Link key={k.id} href={`/admin/classes/${k.id}`}>
            <Badge tone="accent">{k.nom}</Badge>
          </Link>
        ))}
        {co.classes.length > limite && (
          <Badge>{l('moreClasses', { count: co.classes.length - limite })}</Badge>
        )}
      </div>
    ) : (
      <span className="text-sm text-muted">{t('noClass')}</span>
    );
  const actions = (co: Cours) => (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" size="sm" onClick={() => setAcces(co)}>
        <Icon d={ICONS.users} size={16} /> {t('teacherAccess')}
      </Button>
      {co.statut === 'PUBLIE' && (
        <Button variant="secondary" size="sm" onClick={() => ouvrir(co)}>
          <Icon d={ICONS.classes} size={16} /> {t('chooseClasses')}
        </Button>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <header className="hero flex flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-8 sm:py-8">
        <div className="flex min-w-0 items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary-soft-fg">
            <Icon d={ICONS.book} size={26} />
          </span>
          <div>
            <h1 className="text-3xl leading-tight text-text">{t('courses')}</h1>
            <p className="mt-1 text-sm text-muted sm:text-base">{t('coursesIntro')}</p>
          </div>
        </div>
        {user?.role === 'ADMINISTRATEUR' && (
          <Link href="/admin/cours/nouveau" className={buttonClass()}>
            <Icon d={ICON_PATHS.plus} /> {m('createCourse')}
          </Link>
        )}
      </header>
      {(cours.error || !cours.data) && <AdminLoadState error={cours.error} reload={cours.reload} />}
      {cours.data && (
        <div
          role="group"
          aria-label={t('status')}
          className="grid grid-cols-2 gap-3 xl:grid-cols-4"
        >
          {apercu.map(({ value, label, total, icon, tone }) => (
            <button
              key={value}
              type="button"
              aria-pressed={statut === value}
              onClick={() => setStatut(value)}
              className={`card flex min-w-0 flex-col gap-3 p-4 text-start transition-colors hover:border-primary ${statut === value ? 'ring-2 ring-inset ring-primary' : ''}`}
            >
              <span className={`grid size-9 place-items-center rounded-xl ${tone}`}>
                <Icon d={icon} size={19} />
              </span>
              <span>
                <span className="block break-words text-sm font-medium text-muted">{label}</span>
                <span className="mt-1 block font-display text-3xl font-extrabold leading-none tabular-nums text-text">
                  {f.number(total)}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}

      <AdminFilters
        onReset={
          filtered || tri !== 'asc'
            ? () => {
                setQuery('');
                setStatut('');
                setMatiere('');
                setNiveau('');
                setClasse('');
                setTri('asc');
              }
            : undefined
        }
      >
        <AdminSearch value={query} onChange={setQuery} placeholder={m('searchCourses')} />
        <AdminSelect label={s('subject')} value={matiere} onChange={setMatiere}>
          <option value="">{m('allSubjects')}</option>
          {matieres.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </AdminSelect>
        <AdminSelect label={c('level')} value={niveau} onChange={setNiveau}>
          <option value="">{m('allLevels')}</option>
          {niveaux.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </AdminSelect>
        <AdminSelect label={c('class')} value={classe} onChange={setClasse}>
          <option value="">{t('allClasses')}</option>
          <option value="none">{t('noClass')}</option>
          {classOptions.map((k) => (
            <option key={k.id} value={k.id}>
              {k.nom}
            </option>
          ))}
        </AdminSelect>
        <AdminSelect label={m('sort')} value={tri} onChange={setTri}>
          <option value="asc">{m('titleAscending')}</option>
          <option value="desc">{m('titleDescending')}</option>
          <option value="classes">{l('sortClasses')}</option>
        </AdminSelect>
      </AdminFilters>
      {cours.data && (
        <section aria-labelledby="cours-results" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="cours-results" className="text-xl">
              {l('catalogue')}
            </h2>
            <div
              role="group"
              aria-label={view('view')}
              className="flex flex-wrap gap-1 rounded-xl border border-border bg-surface p-1"
            >
              {(['cards', 'table'] as const).map((mode) => (
                <Button
                  key={mode}
                  size="sm"
                  variant={mode === vue ? 'secondary' : 'ghost'}
                  aria-pressed={mode === vue}
                  onClick={() => setVue(mode)}
                >
                  <Icon d={mode === 'cards' ? ICONS.dashboard : ICONS.classes} size={16} />{' '}
                  {view(mode)}
                </Button>
              ))}
            </div>
          </div>
          <AdminResults
            key={JSON.stringify([query, statut, matiere, niveau, classe, tri])}
            rows={rows}
            total={list.length}
          >
            {(page) =>
              vue === 'table' ? (
                <Table
                  caption={t('courses')}
                  empty={filtered ? m('noResults') : c('empty')}
                  rows={page}
                  rowKey={(r) => r.id}
                  columns={[
                    {
                      header: t('courseTitle'),
                      cell: titreCours,
                    },
                    { header: s('subject'), cell: (r) => r.matiere },
                    { header: c('level'), cell: (r) => r.niveau },
                    { header: t('author'), cell: (r) => r.auteur },
                    {
                      header: t('status'),
                      cell: badgeStatut,
                    },
                    {
                      header: t('givenTo'),
                      cell: (r) => liensClasses(r),
                    },
                    {
                      header: c('actions'),
                      cell: actions,
                    },
                  ]}
                />
              ) : page.length ? (
                <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {page.map((co) => (
                    <li key={co.id} className="card flex min-w-0 flex-col overflow-hidden">
                      <div className="relative h-28 overflow-hidden border-b border-border bg-primary-soft">
                        <Image
                          src={couvertureMatiere(co.titre, co.matiere)}
                          alt=""
                          fill
                          sizes="(min-width: 1280px) 340px, (min-width: 640px) 50vw, 100vw"
                          className="object-cover"
                        />
                      </div>
                      <div className="flex flex-1 flex-col gap-3 p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="accent">{co.matiere}</Badge>
                          <Badge>{co.niveau}</Badge>
                          {badgeStatut(co)}
                        </div>
                        <div>
                          <h3 className="text-xl leading-tight">{titreCours(co)}</h3>
                          <p className="mt-1 flex items-center gap-1.5 break-words text-sm text-muted">
                            <Icon d={ICONS.users} size={16} /> {co.auteur}
                          </p>
                        </div>
                        <div className="mt-auto border-t border-border pt-3">
                          {liensClasses(co, 3)}
                        </div>
                        {actions(co)}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <Card>
                  <p className="text-center text-muted">{filtered ? m('noResults') : c('empty')}</p>
                </Card>
              )
            }
          </AdminResults>
        </section>
      )}

      <Modal
        open={acces !== null}
        title={acces ? `${t('teacherAccess')} : ${acces.titre}` : ''}
        onClose={() => setAcces(null)}
      >
        <p className="mb-4 text-sm text-muted">{t('teacherAccessHint')}</p>
        {acces && (detail.error || detail.data?.id !== acces.id) && (
          <AdminLoadState error={detail.error} reload={detail.reload} />
        )}
        {!detail.error && detail.data && acces && detail.data.id === acces.id && (
          <Partage cours={detail.data} onChange={detail.reload} />
        )}
      </Modal>

      <Modal
        open={edit !== null}
        title={edit ? `${t('chooseClasses')} : ${edit.titre}` : ''}
        onClose={() => setEdit(null)}
        closeDisabled={saving}
      >
        {edit && (classes.error || !classes.data) && (
          <AdminLoadState error={classes.error} reload={classes.reload} />
        )}
        {classes.data && (
          <>
            <AdminSearch
              value={queryClasses}
              onChange={setQueryClasses}
              placeholder={m('searchClasses')}
            />
            <fieldset disabled={saving} className="my-4 max-h-64 space-y-2 overflow-y-auto">
              <legend className="sr-only">{t('chooseClasses')}</legend>
              {visibleClasses.length === 0 && (
                <p className="text-sm text-muted">
                  {queryClasses.trim() ? m('noResults') : c('empty')}
                </p>
              )}
              {visibleClasses.map((k) => (
                <label
                  key={k.id}
                  className="flex min-h-11 items-center gap-3 rounded-xl border border-border px-4 py-2"
                >
                  <input
                    type="checkbox"
                    className="h-5 w-5"
                    checked={choisies.has(k.id)}
                    onChange={(e) => {
                      const next = new Set(choisies);
                      if (e.target.checked) next.add(k.id);
                      else next.delete(k.id);
                      setChoisies(next);
                    }}
                  />
                  <span className="flex-1 font-medium text-text">{k.nom}</span>
                  <Badge>{k.niveau.nom}</Badge>
                  {k.archivee && <Badge tone="warning">{t('archived')}</Badge>}
                </label>
              ))}
            </fieldset>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span role="status" className="text-sm text-muted">
                {m('selectedClasses', { count: choisies.size })}
              </span>
              <Button onClick={enregistrer} disabled={saving || classes.error}>
                {saving ? c('loading') : t('save')}
              </Button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
