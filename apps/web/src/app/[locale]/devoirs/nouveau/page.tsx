'use client';

import { FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { BackLink } from '@/components/back-link';
import { Alert, Button, Input, Select, useToast } from '@/components/ui';
import { useRouter } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import { ExerciceRow, Ref } from '@/lib/exercices';
import { useLoad } from '@/lib/use-load';

/** Valeur d'un <input type="datetime-local"> (heure locale) -> ISO UTC. */
const iso = (v: FormDataEntryValue | null): string => new Date(String(v)).toISOString();

function Content() {
  const t = useTranslations('devoirs');
  const c = useTranslations('common');
  const toast = useToast();
  const router = useRouter();
  const classes = useLoad<(Ref & { anneeScolaire: string })[]>('/classes');
  const matieres = useLoad<Ref[]>('/matieres');
  const exercices = useLoad<{ items: ExerciceRow[] }>('/exercices?statut=PUBLIE&limit=100');
  // exerciceId -> points saisis (présent = exercice choisi)
  const [choix, setChoix] = useState<Record<string, string>>({});
  const [erreur, setErreur] = useState<string | null>(null);

  async function onSubmit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const d = new FormData(ev.currentTarget);
    const items = Object.entries(choix).map(([exerciceId, p]) => ({
      exerciceId,
      points: Number(p.replace(',', '.')),
    }));
    if (items.length === 0 || items.some((i) => !(i.points > 0))) return setErreur(t('errItems'));
    setErreur(null);
    try {
      const res = await api<{ id: string }>('/devoirs', {
        method: 'POST',
        body: {
          titre: d.get('titre'),
          consigne: String(d.get('consigne') ?? '') || undefined,
          classeId: d.get('classeId'),
          matiereId: d.get('matiereId'),
          ouvreLe: iso(d.get('ouvreLe')),
          fermeLe: iso(d.get('fermeLe')),
          items,
        },
      });
      toast('success', t('created'));
      router.push(`/devoirs/${res.id}`);
    } catch (err) {
      setErreur(
        err instanceof ApiError && err.status === 403 ? t('errForbidden') : c('genericError'),
      );
    }
  }

  return (
    <AppShell>
      <BackLink href="/devoirs">{t('backToList')}</BackLink>
      <h1 className="mb-6 text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight">{t('newTitle')}</h1>
      <form onSubmit={onSubmit} className="card max-w-3xl p-6 sm:p-8" noValidate>
        {erreur && <Alert kind="error">{erreur}</Alert>}
        <Input name="titre" label={t('fields.title')} required maxLength={200} />
        <div className="mb-4">
          <label htmlFor="consigne" className="mb-1.5 block text-sm font-semibold text-text">
            {t('fields.instructions')}
          </label>
          <textarea id="consigne" name="consigne" className="field min-h-20" />
        </div>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Select name="classeId" label={c('class')} required>
            {(classes.data ?? []).map((x) => (
              <option key={x.id} value={x.id}>
                {x.nom}
              </option>
            ))}
          </Select>
          <Select name="matiereId" label={c('subject')} required>
            {(matieres.data ?? []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.nom}
              </option>
            ))}
          </Select>
          <Input name="ouvreLe" type="datetime-local" label={t('fields.opens')} required />
          <Input name="fermeLe" type="datetime-local" label={t('fields.closes')} required />
        </div>

        <fieldset className="mb-6">
          <legend className="mb-2 text-sm font-semibold text-text">{t('pickExercises')}</legend>
          {(exercices.data?.items ?? []).length === 0 && (
            <p className="rounded-xl bg-surface-2 p-4 text-sm text-muted">{t('noPublished')}</p>
          )}
          <div className="flex flex-col gap-2">
            {(exercices.data?.items ?? []).map((ex) => {
              const coche = ex.id in choix;
              return (
                <div key={ex.id} className="choice cursor-default flex-wrap py-1.5 pe-2">
                  <label className="flex min-h-10 flex-1 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      checked={coche}
                      onChange={() =>
                        setChoix((s) => {
                          const n = { ...s };
                          if (coche) delete n[ex.id];
                          else n[ex.id] = '1';
                          return n;
                        })
                      }
                    />
                    <span className="font-medium">{ex.titre}</span>
                  </label>
                  {coche && (
                    <label className="flex items-center gap-2">
                      <span className="text-sm text-muted">{t('fields.points')}</span>
                      <input
                        inputMode="decimal"
                        className="field min-h-10 w-20 py-1.5"
                        value={choix[ex.id]}
                        aria-label={t('pointsFor', { title: ex.titre })}
                        onChange={(e) => setChoix((s) => ({ ...s, [ex.id]: e.target.value }))}
                      />
                    </label>
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>
        <Button type="submit">{c('create')}</Button>
      </form>
    </AppShell>
  );
}

export default function NouveauDevoirPage() {
  return (
    <RequireAuth roles={['ENSEIGNANT', 'ADMINISTRATEUR']}>
      <Content />
    </RequireAuth>
  );
}
