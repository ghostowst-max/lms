'use client';

import { FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Alert, Button, Input, Select, useToast } from './ui';
import { EditableTitle } from './editable-title';
import { Link, useRouter } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import { Ref } from '@/lib/exercices';
import { useLoad } from '@/lib/use-load';

interface Lecon {
  id: string;
  titre: string;
  ordre: number;
  publiee: boolean;
}
interface Chapitre {
  id: string;
  titre: string;
  ordre: number;
  lecons: Lecon[];
}
interface Module {
  id: string;
  titre: string;
  ordre: number;
  chapitres: Chapitre[];
}
export interface CoursDetail {
  id: string;
  titre: string;
  description: string | null;
  statut: 'BROUILLON' | 'PUBLIE' | 'ARCHIVE';
  publieLe: string | null;
  droit: string;
  peutGerer: boolean;
  peutEcrire: boolean;
  classeIds: string[];
  partages: { enseignantId: string; droit: 'LECTURE' | 'EDITION'; nom: string }[];
  modules: Module[];
}

/** Échange l'ordre de deux frères (deux requêtes PUT). */
async function echanger(
  base: 'modules' | 'chapitres' | 'lecons',
  a: { id: string; ordre: number },
  b: { id: string; ordre: number },
): Promise<void> {
  await api(`/${base}/${a.id}`, { method: 'PUT', body: { ordre: b.ordre } });
  await api(`/${base}/${b.id}`, { method: 'PUT', body: { ordre: a.ordre } });
}

function Ajout({ label, onAdd }: { label: string; onAdd: (titre: string) => Promise<void> }) {
  const c = useTranslations('common');
  const [titre, setTitre] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!titre.trim()) return;
    await onAdd(titre.trim());
    setTitre('');
  }
  return (
    <form onSubmit={submit} className="mt-2 flex flex-wrap items-end gap-2">
      <div className="min-w-56 flex-1">
        <Input
          label={label}
          value={titre}
          maxLength={200}
          onChange={(e) => setTitre(e.target.value)}
        />
      </div>
      <div className="mb-4">
        <Button type="submit" variant="secondary">
          {c('create')}
        </Button>
      </div>
    </form>
  );
}

function Deplacer({
  onUp,
  onDown,
  first,
  last,
  nom,
}: {
  onUp: () => void;
  onDown: () => void;
  first: boolean;
  last: boolean;
  nom: string;
}) {
  const t = useTranslations('cours');
  return (
    <>
      <Button
        variant="secondary"
        disabled={first}
        aria-label={`${t('moveUp')} — ${nom}`}
        onClick={onUp}
      >
        ↑
      </Button>
      <Button
        variant="secondary"
        disabled={last}
        aria-label={`${t('moveDown')} — ${nom}`}
        onClick={onDown}
      >
        ↓
      </Button>
    </>
  );
}

export function CoursManager({ id }: { id: string }) {
  const t = useTranslations('cours');
  const c = useTranslations('common');
  const toast = useToast();
  const router = useRouter();
  const { data, reload, error } = useLoad<CoursDetail>(`/cours/${id}`);

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn();
      if (ok) toast('success', ok);
      reload();
    } catch (e) {
      const m = e instanceof ApiError ? (e.details as { message?: unknown })?.message : null;
      toast('error', typeof m === 'string' ? m : c('genericError'));
    }
  };

  if (error) return <Alert kind="error">{t('notFound')}</Alert>;
  if (!data) return <p role="status">{c('loading')}</p>;
  const ecrire = data.peutEcrire;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{data.titre}</h1>
        <span className="rounded border border-border bg-surface px-3 py-1" data-testid="statut">
          {t(`statuses.${data.statut}`)}
        </span>
      </div>
      {data.description && <p className="mt-1 text-muted">{data.description}</p>}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          variant="secondary"
          onClick={() =>
            run(async () => {
              const copie = await api<{ id: string }>(`/cours/${id}/dupliquer`, { method: 'POST' });
              router.push(`/cours/${copie.id}`);
            }, t('duplicated'))
          }
        >
          {t('duplicate')}
        </Button>
      </div>

      <section aria-labelledby="structure" className="mt-8">
        <h2 id="structure" className="mb-3 text-xl font-semibold">
          {t('structure')}
        </h2>
        {data.modules.length === 0 && <p className="text-muted">{t('noModules')}</p>}
        {data.modules.map((m, mi) => (
          <div key={m.id} className="mb-4 rounded border border-border bg-surface p-4">
            <h3 className="flex flex-wrap items-center gap-2 text-lg font-semibold">
              <span className="sr-only">{t('module')} : </span>
              {ecrire ? (
                <EditableTitle
                  value={m.titre}
                  label={`${t('module')} : ${m.titre}`}
                  onSave={(titre) =>
                    run(() => api(`/modules/${m.id}`, { method: 'PUT', body: { titre } }))
                  }
                />
              ) : (
                m.titre
              )}
              {ecrire && (
                <>
                  <Deplacer
                    nom={m.titre}
                    first={mi === 0}
                    last={mi === data.modules.length - 1}
                    onUp={() => run(() => echanger('modules', m, data.modules[mi - 1] as Module))}
                    onDown={() => run(() => echanger('modules', m, data.modules[mi + 1] as Module))}
                  />
                  <Button
                    variant="danger"
                    aria-label={`${c('delete')} — ${m.titre}`}
                    onClick={() => run(() => api(`/modules/${m.id}`, { method: 'DELETE' }))}
                  >
                    {c('delete')}
                  </Button>
                </>
              )}
            </h3>

            {m.chapitres.map((ch, ci) => (
              <div key={ch.id} className="ms-4 mt-3 border-s-2 border-border ps-4">
                <h4 className="flex flex-wrap items-center gap-2 font-semibold">
                  <span className="sr-only">{t('chapter')} : </span>
                  {ecrire ? (
                    <EditableTitle
                      value={ch.titre}
                      label={`${t('chapter')} : ${ch.titre}`}
                      onSave={(titre) =>
                        run(() => api(`/chapitres/${ch.id}`, { method: 'PUT', body: { titre } }))
                      }
                    />
                  ) : (
                    ch.titre
                  )}
                  {ecrire && (
                    <>
                      <Deplacer
                        nom={ch.titre}
                        first={ci === 0}
                        last={ci === m.chapitres.length - 1}
                        onUp={() =>
                          run(() => echanger('chapitres', ch, m.chapitres[ci - 1] as Chapitre))
                        }
                        onDown={() =>
                          run(() => echanger('chapitres', ch, m.chapitres[ci + 1] as Chapitre))
                        }
                      />
                      <Button
                        variant="danger"
                        aria-label={`${c('delete')} — ${ch.titre}`}
                        onClick={() => run(() => api(`/chapitres/${ch.id}`, { method: 'DELETE' }))}
                      >
                        {c('delete')}
                      </Button>
                    </>
                  )}
                </h4>
                <ul className="mt-2">
                  {ch.lecons.map((l, li) => (
                    <li key={l.id} className="flex flex-wrap items-center gap-2 py-1">
                      <Link
                        href={`/cours/${id}/lecons/${l.id}`}
                        className="font-medium text-primary underline"
                      >
                        {l.titre}
                      </Link>
                      <span className="text-sm text-muted">
                        {l.publiee ? t('inPublished') : t('notPublished')}
                      </span>
                      {ecrire && (
                        <>
                          <Deplacer
                            nom={l.titre}
                            first={li === 0}
                            last={li === ch.lecons.length - 1}
                            onUp={() =>
                              run(() => echanger('lecons', l, ch.lecons[li - 1] as Lecon))
                            }
                            onDown={() =>
                              run(() => echanger('lecons', l, ch.lecons[li + 1] as Lecon))
                            }
                          />
                          <Button
                            variant="danger"
                            aria-label={`${c('delete')} — ${l.titre}`}
                            onClick={() => run(() => api(`/lecons/${l.id}`, { method: 'DELETE' }))}
                          >
                            {c('delete')}
                          </Button>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
                {ecrire && (
                  <Ajout
                    label={t('newLesson', { chapter: ch.titre })}
                    onAdd={(titre) =>
                      run(() =>
                        api(`/chapitres/${ch.id}/lecons`, { method: 'POST', body: { titre } }),
                      )
                    }
                  />
                )}
              </div>
            ))}
            {ecrire && (
              <Ajout
                label={t('newChapter', { module: m.titre })}
                onAdd={(titre) =>
                  run(() => api(`/modules/${m.id}/chapitres`, { method: 'POST', body: { titre } }))
                }
              />
            )}
          </div>
        ))}
        {ecrire && (
          <Ajout
            label={t('newModule')}
            onAdd={(titre) =>
              run(() => api(`/cours/${id}/modules`, { method: 'POST', body: { titre } }))
            }
          />
        )}
      </section>

      {data.peutGerer && <Publication cours={data} onChange={reload} />}
      {data.peutGerer && <Partage cours={data} onChange={reload} />}
    </div>
  );
}

function Publication({ cours, onChange }: { cours: CoursDetail; onChange: () => void }) {
  const t = useTranslations('cours.publish');
  const c = useTranslations('common');
  const toast = useToast();
  const classes = useLoad<(Ref & { anneeScolaire: string })[]>('/classes');
  const [choix, setChoix] = useState<string[]>(cours.classeIds);
  const [quand, setQuand] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);

  async function publier(e: FormEvent) {
    e.preventDefault();
    setErreur(null);
    try {
      await api(`/cours/${cours.id}/publier`, {
        method: 'POST',
        body: { classeIds: choix, publieLe: quand ? new Date(quand).toISOString() : undefined },
      });
      toast('success', quand ? t('scheduled') : t('done'));
      onChange();
    } catch (err) {
      const m = err instanceof ApiError ? (err.details as { message?: unknown })?.message : null;
      setErreur(typeof m === 'string' ? m : c('genericError'));
    }
  }

  return (
    <section aria-labelledby="publication" className="mt-8">
      <h2 id="publication" className="mb-2 text-xl font-semibold">
        {t('title')}
      </h2>
      <p className="mb-3 text-muted">
        {cours.statut === 'PUBLIE' && cours.publieLe
          ? t('currentlyPublished', { date: new Date(cours.publieLe).toLocaleString() })
          : t('notPublished')}
      </p>
      <form onSubmit={publier} className="max-w-xl">
        {erreur && <Alert kind="error">{erreur}</Alert>}
        <fieldset className="mb-4">
          <legend className="mb-1 font-medium">{t('classes')}</legend>
          {(classes.data ?? []).map((cl) => (
            <label key={cl.id} className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={choix.includes(cl.id)}
                onChange={() =>
                  setChoix((s) =>
                    s.includes(cl.id) ? s.filter((x) => x !== cl.id) : [...s, cl.id],
                  )
                }
              />
              {cl.nom} ({cl.anneeScolaire})
            </label>
          ))}
        </fieldset>
        <Input
          type="datetime-local"
          label={t('when')}
          hint={t('whenHint')}
          value={quand}
          onChange={(e) => setQuand(e.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={choix.length === 0}>
            {cours.statut === 'PUBLIE' ? t('republish') : t('publish')}
          </Button>
          {cours.statut === 'PUBLIE' && (
            <Button
              variant="secondary"
              onClick={async () => {
                await api(`/cours/${cours.id}/depublier`, { method: 'POST' });
                onChange();
              }}
            >
              {t('unpublish')}
            </Button>
          )}
        </div>
      </form>
    </section>
  );
}

function Partage({ cours, onChange }: { cours: CoursDetail; onChange: () => void }) {
  const t = useTranslations('cours.share');
  const c = useTranslations('common');
  const toast = useToast();
  const enseignants = useLoad<{ id: string; prenom: string; nom: string }[]>('/cours/enseignants');
  const [droits, setDroits] = useState<Record<string, string>>(
    Object.fromEntries(cours.partages.map((p) => [p.enseignantId, p.droit])),
  );

  async function enregistrer(e: FormEvent) {
    e.preventDefault();
    try {
      await api(`/cours/${cours.id}/partages`, {
        method: 'PUT',
        body: {
          partages: Object.entries(droits)
            .filter(([, d]) => d)
            .map(([enseignantId, droit]) => ({ enseignantId, droit })),
        },
      });
      toast('success', t('saved'));
      onChange();
    } catch {
      toast('error', c('genericError'));
    }
  }

  return (
    <section aria-labelledby="partage" className="mt-8">
      <h2 id="partage" className="mb-2 text-xl font-semibold">
        {t('title')}
      </h2>
      <form onSubmit={enregistrer} className="max-w-xl">
        {(enseignants.data ?? []).length === 0 && <p className="text-muted">{t('none')}</p>}
        {(enseignants.data ?? []).map((e) => (
          <Select
            key={e.id}
            label={`${e.prenom} ${e.nom}`}
            value={droits[e.id] ?? ''}
            onChange={(ev) => setDroits((d) => ({ ...d, [e.id]: ev.target.value }))}
          >
            <option value="">{t('noAccess')}</option>
            <option value="LECTURE">{t('read')}</option>
            <option value="EDITION">{t('edit')}</option>
          </Select>
        ))}
        <Button type="submit">{c('save')}</Button>
      </form>
    </section>
  );
}
