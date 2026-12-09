'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Partage, type CoursDetail } from '@/components/cours-manager';
import { Badge, Button, Modal, Table, useToast } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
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
  const toast = useToast();
  const cours = useLoad<Cours[]>('/ecole/cours');
  const classes = useLoad<{ id: string; nom: string; niveau: { nom: string } }[]>('/classes');
  const [edit, setEdit] = useState<Cours | null>(null);
  const [acces, setAcces] = useState<Cours | null>(null);
  const detail = useLoad<CoursDetail>(acces ? `/cours/${acces.id}` : null);
  const [choisies, setChoisies] = useState<Set<string>>(new Set());

  function ouvrir(co: Cours) {
    setChoisies(new Set(co.classes.map((k) => k.id)));
    setEdit(co);
  }

  async function enregistrer() {
    if (!edit) return;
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
    }
  }

  const STATUT = { BROUILLON: t('draft'), PUBLIE: t('published'), ARCHIVE: t('archived') } as const;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight">{t('courses')}</h1>
        <p className="mt-1.5 text-muted">{t('coursesIntro')}</p>
      </header>

      <Table
        caption={t('courses')}
        empty={c('empty')}
        rows={cours.data ?? []}
        rowKey={(r) => r.id}
        columns={[
          {
            header: t('courseTitle'),
            cell: (r) => <span className="font-medium text-text">{r.titre}</span>,
          },
          { header: s('subject'), cell: (r) => r.matiere },
          { header: c('level'), cell: (r) => r.niveau },
          { header: t('author'), cell: (r) => r.auteur },
          {
            header: t('status'),
            cell: (r) => (
              <Badge
                tone={
                  r.statut === 'PUBLIE'
                    ? 'success'
                    : r.statut === 'BROUILLON'
                      ? 'warning'
                      : 'neutral'
                }
              >
                {STATUT[r.statut]}
              </Badge>
            ),
          },
          {
            header: t('givenTo'),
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
            header: c('actions'),
            cell: (r) => (
              <span className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setAcces(r)}>
                  {t('teacherAccess')}
                </Button>
                {r.statut === 'PUBLIE' ? (
                  <button
                    type="button"
                    onClick={() => ouvrir(r)}
                    aria-label={`${t('chooseClasses')} : ${r.titre}`}
                    title={t('chooseClasses')}
                    className="btn btn-icon"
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
                      <path d="M4 6h16M4 12h16M4 18h10M18 15v6M15 18h6" />
                    </svg>
                  </button>
                ) : (
                  <span className="text-sm text-muted">{t('publishFirst')}</span>
                )}
              </span>
            ),
          },
        ]}
      />

      <Modal
        open={acces !== null}
        title={acces ? `${t('teacherAccess')} : ${acces.titre}` : ''}
        onClose={() => setAcces(null)}
      >
        <p className="mb-4 text-sm text-muted">{t('teacherAccessHint')}</p>
        {detail.data && acces && detail.data.id === acces.id && (
          <Partage cours={detail.data} onChange={detail.reload} />
        )}
      </Modal>

      <Modal
        open={edit !== null}
        title={edit ? `${t('chooseClasses')} : ${edit.titre}` : ''}
        onClose={() => setEdit(null)}
      >
        <fieldset className="mb-4 space-y-2">
          <legend className="sr-only">{t('chooseClasses')}</legend>
          {(classes.data ?? []).map((k) => (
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
            </label>
          ))}
        </fieldset>
        <Button onClick={enregistrer}>{t('save')}</Button>
      </Modal>
    </div>
  );
}
