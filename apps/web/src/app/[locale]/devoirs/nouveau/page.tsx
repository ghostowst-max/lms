'use client';

import { FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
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
      <h1 className="text-2xl font-bold">{t('newTitle')}</h1>
      <form onSubmit={onSubmit} className="mt-4 max-w-3xl" noValidate>
        {erreur && <Alert kind="error">{erreur}</Alert>}
        <Input name="titre" label={t('fields.title')} required maxLength={200} />
        <div className="mb-4">
          <label htmlFor="consigne" className="mb-1 block font-medium">
            {t('fields.instructions')}
          </label>
          <textarea
            id="consigne"
            name="consigne"
            className="block min-h-20 w-full rounded border border-border bg-surface px-3 py-2"
          />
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

        <fieldset className="mb-4">
          <legend className="mb-2 font-medium">{t('pickExercises')}</legend>
          {(exercices.data?.items ?? []).length === 0 && (
            <p className="text-muted">{t('noPublished')}</p>
          )}
          {(exercices.data?.items ?? []).map((ex) => {
            const coche = ex.id in choix;
            return (
              <div key={ex.id} className="flex min-h-11 flex-wrap items-center gap-3">
                <label className="flex items-center gap-2">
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
                  {ex.titre}
                </label>
                {coche && (
                  <label className="flex items-center gap-2">
                    <span className="text-sm text-muted">{t('fields.points')}</span>
                    <input
                      inputMode="decimal"
                      className="min-h-11 w-20 rounded border border-border bg-surface px-2"
                      value={choix[ex.id]}
                      aria-label={t('pointsFor', { title: ex.titre })}
                      onChange={(e) => setChoix((s) => ({ ...s, [ex.id]: e.target.value }))}
                    />
                  </label>
                )}
              </div>
            );
          })}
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
