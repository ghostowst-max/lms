'use client';

import { FormEvent, use, useEffect, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { AdminClasseStatistiques } from '@/components/admin-classe-statistiques';
import {
  AdminFilters,
  AdminLoadState,
  AdminSearch,
  AdminSelect,
  matchesSearch,
} from '@/components/admin-management';
import { BackLink } from '@/components/back-link';
import { CreateUserModal } from '@/components/create-user-modal';
import { ICONS } from '@/components/sidebar-shell';
import { ChoixPeriode, type StatsClasse } from '@/components/stats';
import { Badge, Button, Card, Icon, Select, Table, useToast } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import { useLoad } from '@/lib/use-load';

interface Personne {
  id: string;
  prenom: string;
  nom: string;
  email: string;
}
interface Detail {
  classe: { id: string; nom: string; anneeScolaire: string; niveau: string; archivee: boolean };
  eleves: Personne[];
  affectations: { id: string; enseignant: Personne; matiere: { id: string; nom: string } }[];
  cours: {
    id: string;
    titre: string;
    donne: boolean;
    matiere: { nom: string };
    niveau: { nom: string };
  }[];
}
interface Matiere {
  id: string;
  nom: string;
}

export default function ClasseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const t = useTranslations('admin.school');
  const c = useTranslations('common');
  const m = useTranslations('admin.management');
  const side = useTranslations('admin.side');
  const classeT = useTranslations('admin.classDetail');
  const f = useFormatter();
  const toast = useToast();
  const detail = useLoad<Detail>(`/ecole/classes/${id}`);
  const eleves = useLoad<Personne[]>('/utilisateurs?role=ELEVE');
  const profs = useLoad<Personne[]>('/utilisateurs?role=ENSEIGNANT');
  const matieres = useLoad<Matiere[]>('/matieres');
  const [modal, setModal] = useState<'ELEVE' | 'ENSEIGNANT' | null>(null);
  const [studentQuery, setStudentQuery] = useState('');
  const [courseQuery, setCourseQuery] = useState('');
  const [distribution, setDistribution] = useState('');
  const [choisis, setChoisis] = useState<Set<string>>(new Set());
  const [jours, setJours] = useState(30);
  const d = detail.data;
  const stats = useLoad<StatsClasse>(
    d?.classe.id === id && !d.classe.archivee ? `/statistiques/classes/${id}?jours=${jours}` : null,
  );
  const s = stats.data?.classe.id === id && stats.data.periode.jours === jours ? stats.data : null;

  useEffect(() => {
    if (d) setChoisis(new Set(d.cours.filter((x) => x.donne).map((x) => x.id)));
  }, [d]);

  async function run(fn: () => Promise<unknown>, ok: string) {
    try {
      await fn();
      toast('success', ok);
      detail.reload();
      stats.reload();
      eleves.reload();
      profs.reload();
    } catch (err) {
      toast(
        'error',
        err instanceof ApiError && err.status === 409 ? c('genericError') : c('genericError'),
      );
    }
  }

  function onEnroll(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const eleveId = String(new FormData(form).get('eleveId') ?? '');
    if (!eleveId) return;
    void run(
      () => api('/inscriptions', { method: 'POST', body: { eleveId, classeId: id } }),
      t('enrolled'),
    ).then(() => form.reset());
  }

  function onAssign(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const enseignantId = String(f.get('enseignantId') ?? '');
    const matiereIds = f.getAll('matiereId').map(String).filter(Boolean);
    if (!enseignantId || matiereIds.length === 0) return;
    void run(async () => {
      // Un enseignant peut avoir plusieurs matières dans la même classe : une affectation par matière.
      for (const matiereId of matiereIds) {
        await api('/affectations', {
          method: 'POST',
          body: { enseignantId, matiereId, classeId: id },
        });
      }
    }, t('assigned')).then(() => form.reset());
  }

  const dejaInscrits = new Set((d?.eleves ?? []).map((x) => x.id));
  const disponibles = (eleves.data ?? []).filter((x) => !dejaInscrits.has(x.id));
  const visibleStudents = (d?.eleves ?? []).filter((x) =>
    matchesSearch(studentQuery, x.prenom, x.nom, x.email),
  );
  const visibleCourses = (d?.cours ?? []).filter(
    (x) =>
      matchesSearch(courseQuery, x.titre, x.matiere.nom, x.niveau.nom) &&
      (!distribution || x.donne === (distribution === 'assigned')),
  );
  const composition = d
    ? [
        { href: '#cl-students', label: t('students'), icon: ICONS.student, count: d.eleves.length },
        {
          href: '#cl-teachers',
          label: t('teachers'),
          icon: ICONS.users,
          count: new Set(d.affectations.map(({ enseignant }) => enseignant.id)).size,
        },
        {
          href: '#cl-courses',
          label: m('assignedCourses'),
          icon: ICONS.book,
          count: d.cours.filter(({ donne }) => donne).length,
        },
      ]
    : [];

  return (
    <div>
      <BackLink href="/admin/classes">{t('back')}</BackLink>
      {(detail.error || !d) && <AdminLoadState error={detail.error} reload={detail.reload} />}

      {d && (
        <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,19rem)_minmax(0,1fr)]">
          <aside
            aria-label={m('classDetails')}
            className="card min-w-0 overflow-hidden xl:sticky xl:top-6"
          >
            <header className="border-b border-border p-5 [background:var(--gradient-hero)]">
              <span className="grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary-soft-fg">
                <Icon d={ICONS.school} size={28} />
              </span>
              <h1 className="mt-3 break-words text-2xl leading-tight text-text">{d.classe.nom}</h1>
              <div className="mt-2 flex flex-wrap gap-2">
                <Badge tone="accent">{d.classe.niveau}</Badge>
                <Badge>{d.classe.anneeScolaire}</Badge>
                {d.classe.archivee && <Badge tone="warning">{side('archived')}</Badge>}
              </div>
            </header>
            <nav aria-label={m('classDetails')} className="space-y-2 p-4">
              {composition.map(({ href, icon, label, count }) => (
                <a
                  key={href}
                  href={href}
                  className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-text hover:bg-surface-2"
                >
                  <Icon d={icon} size={18} className="text-primary" />
                  <span className="flex-1">{label}</span>
                  <Badge>{f.number(count)}</Badge>
                </a>
              ))}
            </nav>
          </aside>
          <div className="min-w-0 space-y-10">
            <section aria-labelledby="cl-dashboard" className="space-y-4">
              <header className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="cl-dashboard" className="text-xl sm:text-2xl">
                  {classeT('dashboard')}
                </h2>
                {!d.classe.archivee && <ChoixPeriode valeur={jours} onChange={setJours} />}
              </header>
              {d.classe.archivee ? (
                <Card>
                  <p className="text-sm text-muted">{classeT('archivedStats')}</p>
                </Card>
              ) : stats.error || !s ? (
                <AdminLoadState error={stats.error} reload={stats.reload} />
              ) : (
                <AdminClasseStatistiques stats={s} />
              )}
            </section>
            <section aria-labelledby="cl-students" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="cl-students" className="text-xl font-bold">
                  {t('students')} {d ? `(${d.eleves.length})` : ''}
                </h2>
                <Button onClick={() => setModal('ELEVE')}>+ {t('addStudent')}</Button>
              </div>
              <form onSubmit={onEnroll} className="flex flex-wrap items-end gap-3">
                <div className="min-w-60 flex-1">
                  <Select name="eleveId" label={t('enroll')} defaultValue="">
                    <option value="">{t('enrollPick')}</option>
                    {disponibles.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.prenom} {x.nom} — {x.email}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="mb-4">
                  <Button type="submit" variant="secondary">
                    {t('enrollSubmit')}
                  </Button>
                </div>
              </form>
              {eleves.error && <AdminLoadState error reload={eleves.reload} />}
              {d.eleves.length > 0 && (
                <AdminFilters onReset={studentQuery.trim() ? () => setStudentQuery('') : undefined}>
                  <AdminSearch
                    value={studentQuery}
                    onChange={setStudentQuery}
                    placeholder={side('search')}
                  />
                </AdminFilters>
              )}
              <Table
                caption={t('students')}
                empty={studentQuery.trim() ? m('noResults') : t('noStudents')}
                rows={visibleStudents}
                rowKey={(r) => r.id}
                columns={[
                  {
                    header: c('name'),
                    cell: (r) => (
                      <Link
                        href={`/admin/eleves/${r.id}`}
                        className="font-semibold text-primary underline"
                      >
                        {r.prenom} {r.nom}
                      </Link>
                    ),
                  },
                  { header: t('email'), cell: (r) => r.email },
                  {
                    header: t('actions'),
                    cell: (r) => (
                      <Button
                        variant="secondary"
                        aria-label={`${t('remove')} : ${r.prenom} ${r.nom}`}
                        onClick={() =>
                          run(
                            () => api(`/ecole/classes/${id}/eleves/${r.id}`, { method: 'DELETE' }),
                            t('removed'),
                          )
                        }
                      >
                        {t('remove')}
                      </Button>
                    ),
                  },
                ]}
              />
            </section>

            <section aria-labelledby="cl-teachers" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="cl-teachers" className="text-xl font-bold">
                  {t('teachers')}
                </h2>
                <Button onClick={() => setModal('ENSEIGNANT')}>+ {t('addTeacher')}</Button>
              </div>
              <form onSubmit={onAssign} className="flex flex-wrap items-end gap-3">
                <div className="min-w-52 flex-1">
                  <Select name="enseignantId" label={t('assign')} defaultValue="">
                    <option value="">{t('teacherPick')}</option>
                    {(profs.data ?? []).map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.prenom} {x.nom}
                      </option>
                    ))}
                  </Select>
                </div>
                <fieldset className="mb-4 min-w-52 flex-1">
                  <legend className="mb-1 text-sm font-semibold">{t('subject')}</legend>
                  <div className="flex flex-wrap gap-2">
                    {(matieres.data ?? []).map((x) => (
                      <label
                        key={x.id}
                        className="flex min-h-11 items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2"
                      >
                        <input type="checkbox" name="matiereId" value={x.id} className="h-5 w-5" />
                        <span>{x.nom}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="mb-4">
                  <Button type="submit" variant="secondary">
                    {t('assignSubmit')}
                  </Button>
                </div>
              </form>
              {profs.error && <AdminLoadState error reload={profs.reload} />}
              {matieres.error && <AdminLoadState error reload={matieres.reload} />}
              <Table
                caption={t('teachers')}
                empty={t('noTeachers')}
                rows={d?.affectations ?? []}
                rowKey={(r) => r.id}
                columns={[
                  {
                    header: t('teacher'),
                    cell: (r) => `${r.enseignant.prenom} ${r.enseignant.nom}`,
                  },
                  { header: t('subject'), cell: (r) => r.matiere.nom },
                  {
                    header: t('actions'),
                    cell: (r) => (
                      <Button
                        variant="secondary"
                        aria-label={`${t('remove')} : ${r.enseignant.prenom} ${r.enseignant.nom} (${r.matiere.nom})`}
                        onClick={() =>
                          run(
                            () => api(`/ecole/affectations/${r.id}`, { method: 'DELETE' }),
                            t('removed'),
                          )
                        }
                      >
                        {t('remove')}
                      </Button>
                    ),
                  },
                ]}
              />
            </section>

            <section aria-labelledby="cl-courses" className="space-y-4">
              <h2 id="cl-courses" className="text-xl font-bold">
                {t('courses')}
              </h2>
              <p>{t('coursesIntro')}</p>
              {d.cours.length > 0 && (
                <AdminFilters
                  onReset={
                    courseQuery.trim() || distribution
                      ? () => {
                          setCourseQuery('');
                          setDistribution('');
                        }
                      : undefined
                  }
                >
                  <AdminSearch
                    value={courseQuery}
                    onChange={setCourseQuery}
                    placeholder={m('searchClassCourses')}
                  />
                  <AdminSelect
                    label={m('courseDistribution')}
                    value={distribution}
                    onChange={setDistribution}
                  >
                    <option value="">{m('allCourses')}</option>
                    <option value="assigned">{m('assignedCourses')}</option>
                    <option value="unassigned">{m('unassignedCourses')}</option>
                  </AdminSelect>
                </AdminFilters>
              )}
              {d.cours.length === 0 ? (
                <p className="rounded-xl border border-border bg-surface p-4">{t('noCourses')}</p>
              ) : (
                <fieldset className="space-y-2">
                  <legend className="sr-only">{t('courses')}</legend>
                  {visibleCourses.length === 0 && (
                    <p className="card p-4 text-muted">{m('noResults')}</p>
                  )}
                  {visibleCourses.map((x) => (
                    <label
                      key={x.id}
                      className="flex min-h-11 flex-wrap items-center gap-3 rounded-xl border border-border bg-surface px-4 py-2 shadow-card"
                    >
                      <input
                        type="checkbox"
                        className="h-5 w-5"
                        checked={choisis.has(x.id)}
                        onChange={(e) => {
                          const next = new Set(choisis);
                          if (e.target.checked) next.add(x.id);
                          else next.delete(x.id);
                          setChoisis(next);
                        }}
                      />
                      <span className="flex-1 font-medium text-text">{x.titre}</span>
                      <Badge>{x.matiere.nom}</Badge>
                      <Badge tone="accent">{x.niveau.nom}</Badge>
                    </label>
                  ))}
                </fieldset>
              )}
              {d && d.cours.length > 0 && (
                <Button
                  onClick={() =>
                    run(
                      () =>
                        api(`/ecole/classes/${id}/cours`, {
                          method: 'PUT',
                          body: { coursIds: [...choisis] },
                        }),
                      t('coursesSaved'),
                    )
                  }
                >
                  {t('saveCourses')}
                </Button>
              )}
            </section>

            <CreateUserModal
              open={modal !== null}
              fixedRole={modal ?? undefined}
              classeId={modal === 'ELEVE' ? id : undefined}
              onClose={() => setModal(null)}
              onCreated={() => {
                detail.reload();
                stats.reload();
                eleves.reload();
                profs.reload();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
