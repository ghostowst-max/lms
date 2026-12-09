'use client';

import { FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Alert, Badge, Button, Icon, ICON_PATHS, Input, Select, useToast } from './ui';
import { EditableTitle } from './editable-title';
import { SuppressionContenu } from './suppression-contenu';
import { JeuxCours } from './jeux';
import { Link, useRouter } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { TON_STATUT_COURS } from '@/lib/cours';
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
  peutAjouter?: boolean;
  auteurId?: string;
  classeIds: string[];
  partages: { enseignantId: string; droit: 'LECTURE' | 'AJOUT' | 'EDITION'; nom: string }[];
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
    <form onSubmit={submit} className="mt-3 flex flex-wrap items-end gap-2">
      <div className="min-w-56 flex-1 [&>div]:mb-0">
        <Input
          label={label}
          value={titre}
          maxLength={200}
          onChange={(e) => setTitre(e.target.value)}
        />
      </div>
      <Button type="submit" variant="secondary">
        <Icon d={ICON_PATHS.plus} size={18} />
        {c('create')}
      </Button>
    </form>
  );
}

/** Actions d'un element de la structure : monter, descendre, supprimer (boutons icones nommes). */
function Actions({
  onUp,
  onDown,
  onDelete,
  first,
  last,
  nom,
}: {
  onUp: () => void;
  onDown: () => void;
  onDelete: () => void;
  first: boolean;
  last: boolean;
  nom: string;
}) {
  const t = useTranslations('cours');
  const c = useTranslations('common');
  return (
    <span className="ms-auto flex shrink-0 items-center gap-1">
      <button
        type="button"
        className="btn btn-icon h-9 min-h-9 w-9"
        disabled={first}
        aria-label={`${t('moveUp')} — ${nom}`}
        title={t('moveUp')}
        onClick={onUp}
      >
        <Icon d={ICON_PATHS.up} size={18} />
      </button>
      <button
        type="button"
        className="btn btn-icon h-9 min-h-9 w-9"
        disabled={last}
        aria-label={`${t('moveDown')} — ${nom}`}
        title={t('moveDown')}
        onClick={onDown}
      >
        <Icon d={ICON_PATHS.down} size={18} />
      </button>
      <button
        type="button"
        className="btn btn-icon is-danger h-9 min-h-9 w-9"
        aria-label={`${c('delete')} — ${nom}`}
        title={c('delete')}
        onClick={onDelete}
      >
        <Icon d={ICON_PATHS.trash} size={18} />
      </button>
    </span>
  );
}

export function CoursManager({ id }: { id: string }) {
  const t = useTranslations('cours');
  const c = useTranslations('common');
  const toast = useToast();
  const router = useRouter();
  const { user } = useAuth();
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
      <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight">{data.titre}</h1>
            <span data-testid="statut">
              <Badge tone={TON_STATUT_COURS[data.statut]}>{t(`statuses.${data.statut}`)}</Badge>
            </span>
          </div>
          {data.description && <p className="mt-1.5 max-w-2xl text-muted">{data.description}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/cours/${id}`} className="btn btn-primary">
            <Icon d={ICON_PATHS.play} size={18} />
            {t('studio.viewAsStudent')}
          </Link>
          <Button
            variant="secondary"
            onClick={() =>
              run(async () => {
                const copie = await api<{ id: string }>(`/cours/${id}/dupliquer`, {
                  method: 'POST',
                });
                router.push(`/cours/${copie.id}/edition`);
              }, t('duplicated'))
            }
          >
            <Icon d={ICON_PATHS.copy} size={18} />
            {t('duplicate')}
          </Button>
          {data.peutGerer && (
            <SuppressionContenu type="cours" id={id} titre={data.titre} retour="/cours" />
          )}
        </div>
      </header>

      <div className={`grid gap-6 ${data.peutGerer ? 'xl:grid-cols-[minmax(0,1fr)_340px]' : ''}`}>
        <section aria-labelledby="structure" className="min-w-0">
          <div className="mb-8">
            <JeuxCours coursId={id} editable={ecrire} />
          </div>
          <h2 id="structure" className="mb-3 text-xl">
            {t('structure')}
          </h2>
          {data.modules.length === 0 && (
            <div className="card flex flex-col items-center gap-2 px-6 py-10 text-center text-muted">
              <Icon d={ICON_PATHS.layers} size={28} />
              <p>{t('noModules')}</p>
            </div>
          )}
          {data.modules.map((m, mi) => (
            <div key={m.id} className="card mb-4 overflow-hidden">
              <div className="flex flex-wrap items-center gap-3 border-b border-border bg-surface-2 px-4 py-3 sm:px-5">
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-display text-sm font-extrabold text-white"
                  style={{ background: 'var(--gradient-primary)' }}
                >
                  {mi + 1}
                </span>
                <h3 className="min-w-0 text-lg font-bold">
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
                </h3>
                {ecrire && (
                  <Actions
                    nom={m.titre}
                    first={mi === 0}
                    last={mi === data.modules.length - 1}
                    onUp={() => run(() => echanger('modules', m, data.modules[mi - 1] as Module))}
                    onDown={() => run(() => echanger('modules', m, data.modules[mi + 1] as Module))}
                    onDelete={() => run(() => api(`/modules/${m.id}`, { method: 'DELETE' }))}
                  />
                )}
              </div>

              <div className="flex flex-col gap-4 p-4 sm:p-5">
                {m.chapitres.map((ch, ci) => (
                  <div key={ch.id} className="rounded-2xl border border-border p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="min-w-0 font-bold text-text">
                        <span className="sr-only">{t('chapter')} : </span>
                        {ecrire ? (
                          <EditableTitle
                            value={ch.titre}
                            label={`${t('chapter')} : ${ch.titre}`}
                            onSave={(titre) =>
                              run(() =>
                                api(`/chapitres/${ch.id}`, { method: 'PUT', body: { titre } }),
                              )
                            }
                          />
                        ) : (
                          ch.titre
                        )}
                      </h4>
                      {ecrire && (
                        <Actions
                          nom={ch.titre}
                          first={ci === 0}
                          last={ci === m.chapitres.length - 1}
                          onUp={() =>
                            run(() => echanger('chapitres', ch, m.chapitres[ci - 1] as Chapitre))
                          }
                          onDown={() =>
                            run(() => echanger('chapitres', ch, m.chapitres[ci + 1] as Chapitre))
                          }
                          onDelete={() =>
                            run(() => api(`/chapitres/${ch.id}`, { method: 'DELETE' }))
                          }
                        />
                      )}
                    </div>
                    {ch.lecons.length > 0 && (
                      <ul className="mt-3 flex flex-col gap-1.5">
                        {ch.lecons.map((l, li) => (
                          <li
                            key={l.id}
                            className="flex flex-wrap items-center gap-3 rounded-xl bg-surface-2 px-3 py-2"
                          >
                            <Icon d={ICON_PATHS.file} size={18} className="text-muted" />
                            <Link
                              href={`/cours/${id}/lecons/${l.id}`}
                              className="min-w-0 font-semibold text-primary underline-offset-4 hover:underline"
                            >
                              {l.titre}
                            </Link>
                            <Badge tone={l.publiee ? 'success' : 'neutral'}>
                              {l.publiee ? t('inPublished') : t('notPublished')}
                            </Badge>
                            {ecrire && (
                              <Actions
                                nom={l.titre}
                                first={li === 0}
                                last={li === ch.lecons.length - 1}
                                onUp={() =>
                                  run(() => echanger('lecons', l, ch.lecons[li - 1] as Lecon))
                                }
                                onDown={() =>
                                  run(() => echanger('lecons', l, ch.lecons[li + 1] as Lecon))
                                }
                                onDelete={() =>
                                  run(() => api(`/lecons/${l.id}`, { method: 'DELETE' }))
                                }
                              />
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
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
                      run(() =>
                        api(`/modules/${m.id}/chapitres`, { method: 'POST', body: { titre } }),
                      )
                    }
                  />
                )}
              </div>
            </div>
          ))}
          {ecrire && (
            <div className="card p-4 sm:p-5">
              <Ajout
                label={t('newModule')}
                onAdd={(titre) =>
                  run(() => api(`/cours/${id}/modules`, { method: 'POST', body: { titre } }))
                }
              />
            </div>
          )}
        </section>

        {data.peutGerer && (
          <aside className="flex flex-col gap-6">
            <Publication cours={data} onChange={reload} />
            {user?.role === 'ADMINISTRATEUR' && <Partage cours={data} onChange={reload} />}
          </aside>
        )}
      </div>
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
    <section aria-labelledby="publication" className="card p-5 sm:p-6">
      <h2 id="publication" className="flex items-center gap-2.5 text-lg">
        <Icon d={ICON_PATHS.send} size={20} className="text-primary" />
        {t('title')}
      </h2>
      <p className="mb-4 mt-1 text-sm text-muted">
        {cours.statut === 'PUBLIE' && cours.publieLe
          ? t('currentlyPublished', { date: new Date(cours.publieLe).toLocaleString() })
          : t('notPublished')}
      </p>
      <form onSubmit={publier}>
        {erreur && <Alert kind="error">{erreur}</Alert>}
        <fieldset className="mb-4">
          <legend className="mb-2 text-sm font-semibold text-text">{t('classes')}</legend>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
            {(classes.data ?? []).map((cl) => (
              <label key={cl.id} className="choice">
                <input
                  type="checkbox"
                  checked={choix.includes(cl.id)}
                  onChange={() =>
                    setChoix((s) =>
                      s.includes(cl.id) ? s.filter((x) => x !== cl.id) : [...s, cl.id],
                    )
                  }
                />
                <span className="font-semibold">{cl.nom}</span>
                <span className="text-sm text-muted">({cl.anneeScolaire})</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Input
          type="datetime-local"
          label={t('when')}
          hint={t('whenHint')}
          value={quand}
          onChange={(e) => setQuand(e.target.value)}
        />
        <div className="flex flex-col gap-2">
          <Button type="submit" disabled={choix.length === 0}>
            {cours.statut === 'PUBLIE' ? t('republish') : t('publish')}
          </Button>
          {cours.statut === 'PUBLIE' && (
            <Button
              variant="ghost"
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

export function Partage({ cours, onChange }: { cours: CoursDetail; onChange: () => void }) {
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

  const liste = (enseignants.data ?? []).filter((e) => e.id !== cours.auteurId);
  return (
    <section aria-labelledby="partage" className="card p-5 sm:p-6">
      <h2 id="partage" className="mb-4 flex items-center gap-2.5 text-lg">
        <Icon d={ICON_PATHS.share} size={20} className="text-primary" />
        {t('title')}
      </h2>
      <form onSubmit={enregistrer}>
        {liste.length === 0 && <p className="mb-4 text-sm text-muted">{t('none')}</p>}
        {liste.map((e) => (
          <Select
            key={e.id}
            label={`${e.prenom} ${e.nom}`}
            value={droits[e.id] ?? ''}
            onChange={(ev) => setDroits((d) => ({ ...d, [e.id]: ev.target.value }))}
          >
            <option value="">{t('noAccess')}</option>
            <option value="LECTURE">{t('read')}</option>
            <option value="AJOUT">{t('add')}</option>
            <option value="EDITION">{t('edit')}</option>
          </Select>
        ))}
        {liste.length > 0 && (
          <Button type="submit" variant="secondary" className="w-full">
            {c('save')}
          </Button>
        )}
      </form>
    </section>
  );
}
