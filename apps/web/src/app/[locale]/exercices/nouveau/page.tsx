'use client';

import { FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { BackLink } from '@/components/back-link';
import { EditorValue, ExerciceEditor } from '@/components/exercice-editor';
import { Alert, Button, Input, Select, useToast } from '@/components/ui';
import { useRouter } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import { lignes, Ref, TYPES_EXERCICE } from '@/lib/exercices';
import { useLoad } from '@/lib/use-load';

const AREA = 'field';

/** Lignes « nom:min:max[:decimal] » -> paramètres de variante (null si une ligne est invalide). */
function lireParametres(texte: string) {
  const out = [];
  for (const l of lignes(texte)) {
    const m = /^([a-z][a-z0-9]{0,9}):(-?\d+(?:[.,]\d+)?):(-?\d+(?:[.,]\d+)?)(:decimal)?$/.exec(l);
    if (!m) return null;
    out.push({
      nom: m[1],
      min: Number((m[2] ?? '').replace(',', '.')),
      max: Number((m[3] ?? '').replace(',', '.')),
      entier: !m[4],
    });
  }
  return out;
}

function Content() {
  const t = useTranslations('exercices');
  const e = useTranslations('exercices.editor');
  const c = useTranslations('common');
  const toast = useToast();
  const router = useRouter();
  const matieres = useLoad<Ref[]>('/matieres');
  const niveaux = useLoad<Ref[]>('/niveaux');
  const [type, setType] = useState<string>(TYPES_EXERCICE[0]);
  const [editeur, setEditeur] = useState<EditorValue>({ type, contenu: null, erreur: null });
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  async function onSubmit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const d = new FormData(ev.currentTarget);
    const parametres = lireParametres(String(d.get('parametres') ?? ''));
    if (!editeur.contenu) return setErreur(editeur.erreur ?? e('errIncomplete'));
    if (!parametres) return setErreur(t('errParams'));
    const num = (k: string) => (d.get(k) ? Number(d.get(k)) : null);
    setEnvoi(true);
    setErreur(null);
    try {
      await api('/exercices', {
        method: 'POST',
        body: {
          titre: d.get('titre'),
          matiereId: d.get('matiereId'),
          niveauId: d.get('niveauId'),
          difficulte: d.get('difficulte'),
          tags: String(d.get('tags') ?? '')
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean),
          enonce: d.get('enonce'),
          contenu: editeur.contenu,
          indices: lignes(String(d.get('indices') ?? '')),
          explication: String(d.get('explication') ?? '') || undefined,
          tentativesMax: num('tentativesMax'),
          dureeMaxSec: num('dureeMaxSec'),
          parametres,
        },
      });
      toast('success', t('created'));
      router.push('/exercices');
    } catch (err) {
      const msgs = err instanceof ApiError ? (err.details as { message?: unknown })?.message : null;
      setErreur(Array.isArray(msgs) ? msgs.join(' · ') : c('genericError'));
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <AppShell>
      <BackLink href="/exercices">{t('title')}</BackLink>
      <h1 className="mb-6 text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight">{t('newTitle')}</h1>
      <form onSubmit={onSubmit} className="card max-w-3xl p-6 sm:p-8" noValidate>
        {erreur && <Alert kind="error">{erreur}</Alert>}
        <Input name="titre" label={t('fields.title')} required maxLength={200} />
        <div className="grid gap-x-4 sm:grid-cols-3">
          <Select name="matiereId" label={c('subject')} required>
            {(matieres.data ?? []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.nom}
              </option>
            ))}
          </Select>
          <Select name="niveauId" label={c('level')} required>
            {(niveaux.data ?? []).map((n) => (
              <option key={n.id} value={n.id}>
                {n.nom}
              </option>
            ))}
          </Select>
          <Select name="difficulte" label={t('fields.difficulty')} defaultValue="MOYEN">
            {(['FACILE', 'MOYEN', 'DIFFICILE'] as const).map((x) => (
              <option key={x} value={x}>
                {t(`difficulties.${x}`)}
              </option>
            ))}
          </Select>
        </div>
        <Input name="tags" label={t('fields.tags')} hint={t('fields.tagsHint')} />
        <Select
          label={t('fields.type')}
          value={type}
          onChange={(ev) => {
            setType(ev.target.value);
            setEditeur({ type: ev.target.value, contenu: null, erreur: null });
          }}
        >
          {TYPES_EXERCICE.map((x) => (
            <option key={x} value={x}>
              {t(`types.${x}`)}
            </option>
          ))}
        </Select>
        <div className="mb-4">
          <label htmlFor="enonce" className="mb-1.5 block text-sm font-semibold text-text">
            {t('fields.statement')}
          </label>
          <textarea id="enonce" name="enonce" required className={`${AREA} min-h-24`} />
        </div>

        <ExerciceEditor key={type} type={type} onChange={setEditeur} />

        <div className="mb-4">
          <label htmlFor="indices" className="mb-1.5 block text-sm font-semibold text-text">
            {t('fields.hints')}
          </label>
          <textarea
            id="indices"
            name="indices"
            aria-describedby="indices-hint"
            className={`${AREA} min-h-20`}
          />
          <p id="indices-hint" className="mt-1 text-sm text-muted">
            {t('fields.hintsHint')}
          </p>
        </div>
        <div className="mb-4">
          <label htmlFor="explication" className="mb-1.5 block text-sm font-semibold text-text">
            {t('fields.explanation')}
          </label>
          <textarea id="explication" name="explication" className={`${AREA} min-h-20`} />
        </div>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Input
            name="tentativesMax"
            type="number"
            min={1}
            label={t('fields.attempts')}
            hint={t('fields.attemptsHint')}
          />
          <Input
            name="dureeMaxSec"
            type="number"
            min={5}
            label={t('fields.duration')}
            hint={t('fields.durationHint')}
          />
        </div>
        <div className="mb-4">
          <label htmlFor="parametres" className="mb-1.5 block text-sm font-semibold text-text">
            {t('fields.params')}
          </label>
          <textarea
            id="parametres"
            name="parametres"
            aria-describedby="params-hint"
            className={`${AREA} min-h-16`}
          />
          <p id="params-hint" className="mt-1 text-sm text-muted">
            {t('fields.paramsHint')}
          </p>
        </div>
        <Button type="submit" disabled={envoi}>
          {c('create')}
        </Button>
      </form>
    </AppShell>
  );
}

export default function NouvelExercicePage() {
  return (
    <RequireAuth roles={['ENSEIGNANT', 'ADMINISTRATEUR']}>
      <Content />
    </RequireAuth>
  );
}
