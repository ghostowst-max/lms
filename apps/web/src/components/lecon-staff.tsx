'use client';

import dynamic from 'next/dynamic';
import { FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import { NoeudDoc } from '@lms/shared';
import { Alert, Badge, Button, Icon, ICON_PATHS, Input, useToast } from './ui';
import { BackLink } from './back-link';
import { EditableTitle } from './editable-title';
import { ReponsesActivite } from './reponses-activite';
import { RichContent } from './rich-content';
import { CoursDetail } from './cours-manager';
import { api } from '@/lib/api';

/** L'éditeur riche (TipTap + ProseMirror) est lourd : chargé seulement à l'ouverture de l'éditeur. */
const LeconEditor = dynamic(() => import('./lecon-editor').then((m) => m.LeconEditor), {
  ssr: false,
  loading: () => <p className="p-6 text-muted">…</p>,
});
import { useLoad } from '@/lib/use-load';

interface LeconStaffData {
  id: string;
  coursId: string;
  titre: string;
  contenu: NoeudDoc;
  revision: number;
  competenceIds: string[];
  publiee: boolean;
  peutEcrire: boolean;
}
interface Version {
  numero: number;
  libelle: string | null;
  createdAt: string;
  auteur: string;
  publiee: boolean;
}
interface Competence {
  id: string;
  code: string;
  libelle: string;
}

export function LeconStaff({ coursId, leconId }: { coursId: string; leconId: string }) {
  const t = useTranslations('cours');
  const c = useTranslations('common');
  const lecon = useLoad<LeconStaffData>(`/lecons/${leconId}`);
  const cours = useLoad<CoursDetail & { matiereId: string; niveauId: string }>(`/cours/${coursId}`);
  const [majVersions, setMajVersions] = useState(0);

  if (lecon.error) return <Alert kind="error">{t('notFound')}</Alert>;
  if (!lecon.data || !cours.data) return <p role="status">{c('loading')}</p>;
  const l = lecon.data;

  return (
    <div>
      <BackLink href={`/cours/${coursId}/edition`}>
        {t('backToCourse', { title: cours.data.titre })}
      </BackLink>
      <h1 className="mb-6 text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight">
        {l.peutEcrire ? (
          <EditableTitle
            value={l.titre}
            label={`${t('lesson')} : ${l.titre}`}
            onSave={async (titre) => {
              await api(`/lecons/${l.id}`, { method: 'PUT', body: { titre } });
              lecon.reload();
            }}
          />
        ) : (
          l.titre
        )}
      </h1>

      {l.peutEcrire ? (
        <LeconEditor
          key={`${l.id}`}
          leconId={l.id}
          coursId={coursId}
          contenu={l.contenu}
          revision={l.revision}
          sujetInitial={l.titre}
          cours={cours.data.titre}
          onSaved={() => setMajVersions((n) => n + 1)}
        />
      ) : (
        <>
          <p className="mb-3 text-muted">{t('readOnly')}</p>
          <div className="card px-5 py-6 sm:px-8">
            <RichContent doc={l.contenu} />
          </div>
        </>
      )}

      {/* Réponses des élèves aux activités intégrées (livres, pages d'exercices). */}
      {(l.contenu.content ?? [])
        .filter((n) => n.type === 'activite' && typeof n.attrs?.['jeuId'] === 'string')
        .map((n) => (
          <ReponsesActivite key={String(n.attrs?.['jeuId'])} jeuId={String(n.attrs?.['jeuId'])} />
        ))}

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-2">
        <Competences
          leconId={l.id}
          initial={l.competenceIds}
          matiereId={cours.data.matiereId}
          niveauId={cours.data.niveauId}
          editable={l.peutEcrire}
        />
        <Versions leconId={l.id} peutEcrire={l.peutEcrire} refresh={majVersions} />
      </div>
    </div>
  );
}

function Competences({
  leconId,
  initial,
  matiereId,
  niveauId,
  editable,
}: {
  leconId: string;
  initial: string[];
  matiereId: string;
  niveauId: string;
  editable: boolean;
}) {
  const t = useTranslations('cours.skills');
  const c = useTranslations('common');
  const toast = useToast();
  const liste = useLoad<Competence[]>(`/competences?matiereId=${matiereId}&niveauId=${niveauId}`);
  const [choix, setChoix] = useState<string[]>(initial);

  async function enregistrer(e: FormEvent) {
    e.preventDefault();
    try {
      await api(`/lecons/${leconId}`, { method: 'PUT', body: { competenceIds: choix } });
      toast('success', t('saved'));
    } catch {
      toast('error', c('genericError'));
    }
  }

  return (
    <section aria-labelledby="competences" className="card p-5 sm:p-6">
      <h2 id="competences" className="mb-4 flex items-center gap-2.5 text-lg">
        <Icon d={ICON_PATHS.target} size={20} className="text-primary" />
        {t('title')}
      </h2>
      <form onSubmit={enregistrer}>
        {(liste.data ?? []).length === 0 && <p className="text-sm text-muted">{t('none')}</p>}
        <fieldset disabled={!editable} className="flex flex-col gap-2 border-0 p-0">
          <legend className="sr-only">{t('title')}</legend>
          {(liste.data ?? []).map((k) => (
            <label key={k.id} className="choice">
              <input
                type="checkbox"
                checked={choix.includes(k.id)}
                onChange={() =>
                  setChoix((s) => (s.includes(k.id) ? s.filter((x) => x !== k.id) : [...s, k.id]))
                }
              />
              <span>
                <span className="font-semibold">{k.code}</span> — {k.libelle}
              </span>
            </label>
          ))}
        </fieldset>
        {editable && (liste.data ?? []).length > 0 && (
          <Button type="submit" variant="secondary" className="mt-4">
            {c('save')}
          </Button>
        )}
      </form>
    </section>
  );
}

function Versions({
  leconId,
  peutEcrire,
  refresh,
}: {
  leconId: string;
  peutEcrire: boolean;
  refresh: number;
}) {
  const t = useTranslations('cours.history');
  const c = useTranslations('common');
  const toast = useToast();
  const [tick, setTick] = useState(0);
  const { data } = useLoad<Version[]>(`/lecons/${leconId}/versions?r=${refresh}-${tick}`);
  const [libelle, setLibelle] = useState('');

  async function creer(e: FormEvent) {
    e.preventDefault();
    try {
      await api(`/lecons/${leconId}/versions`, {
        method: 'POST',
        body: { libelle: libelle || undefined },
      });
      setLibelle('');
      setTick((n) => n + 1);
      toast('success', t('created'));
    } catch {
      toast('error', c('genericError'));
    }
  }

  async function restaurer(numero: number) {
    try {
      await api(`/lecons/${leconId}/versions/${numero}/restaurer`, { method: 'POST' });
      window.location.reload();
    } catch {
      toast('error', c('genericError'));
    }
  }

  return (
    <section aria-labelledby="historique" className="card p-5 sm:p-6">
      <h2 id="historique" className="mb-4 flex items-center gap-2.5 text-lg">
        <Icon d={ICON_PATHS.history} size={20} className="text-primary" />
        {t('title')}
      </h2>
      {peutEcrire && (
        <form onSubmit={creer} className="mb-4 flex flex-wrap items-end gap-2">
          <div className="min-w-48 flex-1 [&>div]:mb-0">
            <Input
              label={t('label')}
              value={libelle}
              maxLength={100}
              onChange={(e) => setLibelle(e.target.value)}
            />
          </div>
          <Button type="submit" variant="secondary">
            {t('create')}
          </Button>
        </form>
      )}
      {(data ?? []).length === 0 && <p className="text-sm text-muted">{t('empty')}</p>}
      <ul className="divide-y divide-border">
        {(data ?? []).map((v) => (
          <li key={v.numero} className="flex flex-wrap items-center gap-3 py-2.5">
            <span className="min-w-0 flex-1 text-sm">
              {t('version', { n: v.numero })}
              {v.libelle ? ` — ${v.libelle}` : ''} · {new Date(v.createdAt).toLocaleString()} ·{' '}
              {v.auteur}
            </span>
            {v.publiee && <Badge tone="success">{t('published')}</Badge>}
            {peutEcrire && (
              <Button
                variant="secondary"
                size="sm"
                aria-label={t('restoreN', { n: v.numero })}
                onClick={() => void restaurer(v.numero)}
              >
                {t('restore')}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
