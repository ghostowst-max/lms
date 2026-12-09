'use client';

import { FormEvent, use, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CreateUserModal } from '@/components/create-user-modal';
import { Badge, Button, Select, Table, useToast } from '@/components/ui';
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
  classe: { id: string; nom: string; anneeScolaire: string; niveau: string };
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
  const toast = useToast();
  const detail = useLoad<Detail>(`/ecole/classes/${id}`);
  const eleves = useLoad<Personne[]>('/utilisateurs?role=ELEVE');
  const profs = useLoad<Personne[]>('/utilisateurs?role=ENSEIGNANT');
  const matieres = useLoad<Matiere[]>('/matieres');
  const [modal, setModal] = useState<'ELEVE' | 'ENSEIGNANT' | null>(null);
  const [choisis, setChoisis] = useState<Set<string>>(new Set());
  const d = detail.data;

  useEffect(() => {
    if (d) setChoisis(new Set(d.cours.filter((x) => x.donne).map((x) => x.id)));
  }, [d]);

  async function run(fn: () => Promise<unknown>, ok: string) {
    try {
      await fn();
      toast('success', ok);
      detail.reload();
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

  return (
    <div className="space-y-10">
      <header className="space-y-1">
        <Link href="/admin/classes" className="text-sm font-semibold text-primary underline">
          ← {t('back')}
        </Link>
        <h1 className="mb-6 text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight">
          {d ? d.classe.nom : '…'}
        </h1>
        {d && (
          <p className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">{d.classe.niveau}</Badge>
            <span>{d.classe.anneeScolaire}</span>
          </p>
        )}
      </header>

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
        <Table
          caption={t('students')}
          empty={t('noStudents')}
          rows={d?.eleves ?? []}
          rowKey={(r) => r.id}
          columns={[
            { header: c('name'), cell: (r) => `${r.prenom} ${r.nom}` },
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
        <Table
          caption={t('teachers')}
          empty={t('noTeachers')}
          rows={d?.affectations ?? []}
          rowKey={(r) => r.id}
          columns={[
            { header: t('teacher'), cell: (r) => `${r.enseignant.prenom} ${r.enseignant.nom}` },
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
        {d && d.cours.length === 0 ? (
          <p className="rounded-xl border border-border bg-surface p-4">{t('noCourses')}</p>
        ) : (
          <fieldset className="space-y-2">
            <legend className="sr-only">{t('courses')}</legend>
            {(d?.cours ?? []).map((x) => (
              <label
                key={x.id}
                className="flex min-h-11 items-center gap-3 rounded-xl border border-border bg-surface px-4 py-2 shadow-card"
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
          eleves.reload();
          profs.reload();
        }}
      />
    </div>
  );
}
