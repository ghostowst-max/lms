'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { ApercuActivite, ApercuBrouillon } from '@/components/cadre-exercice-modele';
import { BackLink } from '@/components/back-link';
import { ChoixUniteExercice, type UniteChoisie } from '@/components/choix-unite-exercice';
import { EditorValue, ExerciceEditor } from '@/components/exercice-editor';
import {
  GenerateurExercice,
  type PropositionActivite,
  type PropositionExercice,
} from '@/components/generateur-exercice';
import { Alert, Badge, Button, Input, PageHeader, Select, useToast } from '@/components/ui';
import { useRouter } from '@/i18n/navigation';
import { appliquerPaletteHtml, DEFINITIONS_MODELES_JEU, injecterDonneesModele } from '@lms/shared';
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

function FormulaireExercice({ initial }: { initial?: PropositionExercice }) {
  const t = useTranslations('exercices');
  const e = useTranslations('exercices.editor');
  const g = useTranslations('exercices.generation');
  const p = useTranslations('exercices.emplacement');
  const c = useTranslations('common');
  const toast = useToast();
  const router = useRouter();
  const matieres = useLoad<Ref[]>('/matieres');
  const niveaux = useLoad<Ref[]>('/niveaux');
  const [type, setType] = useState<string>(initial?.brouillon.contenu.type ?? TYPES_EXERCICE[0]);
  const [editeur, setEditeur] = useState<EditorValue>({
    type,
    contenu: initial?.brouillon.contenu ?? null,
    erreur: null,
  });
  const brouillon = initial?.brouillon;
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [uniteManuelle, setUniteManuelle] = useState<UniteChoisie | null>(null);
  const emplacement = initial?.emplacement ?? uniteManuelle;

  async function onSubmit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (envoi) return;
    const d = new FormData(ev.currentTarget);
    if (d.get('coursEmplacement') && !emplacement) return setErreur(p('incomplete'));
    const parametres = lireParametres(String(d.get('parametres') ?? ''));
    if (!editeur.contenu) return setErreur(editeur.erreur ?? e('errIncomplete'));
    if (!parametres) return setErreur(t('errParams'));
    const num = (k: string) => (d.get(k) ? Number(d.get(k)) : null);
    setEnvoi(true);
    setErreur(null);
    try {
      const res = await api<{ id: string }>('/exercices', {
        method: 'POST',
        body: {
          titre: d.get('titre'),
          matiereId: emplacement?.cours.matiereId ?? d.get('matiereId'),
          niveauId: emplacement?.cours.niveauId ?? d.get('niveauId'),
          leconId: emplacement?.unite.id,
          difficulte: d.get('difficulte'),
          tags: String(d.get('tags') ?? '')
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean),
          enonce: d.get('enonce'),
          contenu: {
            ...editeur.contenu,
            ...(initial ? { modele: initial.modele, palette: initial.palette } : {}),
          },
          indices: lignes(String(d.get('indices') ?? '')),
          explication: String(d.get('explication') ?? '') || undefined,
          tentativesMax: num('tentativesMax'),
          dureeMaxSec: num('dureeMaxSec'),
          parametres,
        },
      });
      toast('success', t('created'));
      router.push(initial ? `/exercices/${res.id}` : '/exercices');
    } catch (err) {
      const msgs = err instanceof ApiError ? (err.details as { message?: unknown })?.message : null;
      setErreur(
        Array.isArray(msgs)
          ? msgs.join(' · ')
          : typeof msgs === 'string'
            ? msgs
            : c('genericError'),
      );
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card max-w-3xl p-6 sm:p-8" noValidate>
      {erreur && <Alert kind="error">{erreur}</Alert>}
      {initial && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Badge tone="accent">{g(`models.${initial.modele}.name`)}</Badge>
          <p className="text-sm text-muted">{g('reviewNote')}</p>
        </div>
      )}
      {initial ? (
        <p className="mb-4 rounded-xl bg-surface-2 p-3 text-sm">
          <strong>{p('title')}</strong>{' '}
          {[
            initial.emplacement.cours,
            initial.emplacement.section,
            initial.emplacement.sousSection,
            initial.emplacement.unite,
          ]
            .map((x) => x.titre)
            .join(' › ')}
        </p>
      ) : (
        <div className="mb-4">
          <ChoixUniteExercice onChange={setUniteManuelle} />
        </div>
      )}
      <Input
        name="titre"
        label={t('fields.title')}
        required
        maxLength={200}
        defaultValue={brouillon?.titre}
      />
      <div className="grid gap-x-4 sm:grid-cols-3">
        <Select
          key={`matieres-${matieres.data?.length}-${emplacement?.cours.matiereId ?? ''}`}
          name="matiereId"
          label={c('subject')}
          required
          defaultValue={emplacement?.cours.matiereId}
          disabled={!!emplacement}
        >
          {(matieres.data ?? []).map((m) => (
            <option key={m.id} value={m.id}>
              {m.nom}
            </option>
          ))}
        </Select>
        <Select
          key={`niveaux-${niveaux.data?.length}-${emplacement?.cours.niveauId ?? ''}`}
          name="niveauId"
          label={c('level')}
          required
          defaultValue={emplacement?.cours.niveauId}
          disabled={!!emplacement}
        >
          {(niveaux.data ?? []).map((n) => (
            <option key={n.id} value={n.id}>
              {n.nom}
            </option>
          ))}
        </Select>
        <Select
          name="difficulte"
          label={t('fields.difficulty')}
          defaultValue={initial?.difficulte ?? 'MOYEN'}
        >
          {(['FACILE', 'MOYEN', 'DIFFICILE'] as const).map((x) => (
            <option key={x} value={x}>
              {t(`difficulties.${x}`)}
            </option>
          ))}
        </Select>
      </div>
      <Input
        name="tags"
        label={t('fields.tags')}
        hint={t('fields.tagsHint')}
        defaultValue={initial ? 'ia' : undefined}
      />
      {!initial && (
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
      )}
      <div className="mb-4">
        <label htmlFor="enonce" className="mb-1.5 block text-sm font-semibold text-text">
          {t('fields.statement')}
        </label>
        <textarea
          id="enonce"
          name="enonce"
          required
          className={`${AREA} min-h-24`}
          defaultValue={brouillon?.enonce}
        />
      </div>

      <ExerciceEditor key={type} type={type} onChange={setEditeur} initial={brouillon?.contenu} />

      <div className="mb-4">
        <label htmlFor="indices" className="mb-1.5 block text-sm font-semibold text-text">
          {t('fields.hints')}
        </label>
        <textarea
          id="indices"
          name="indices"
          aria-describedby="indices-hint"
          className={`${AREA} min-h-20`}
          defaultValue={brouillon?.indices.join('\n')}
        />
        <p id="indices-hint" className="mt-1 text-sm text-muted">
          {t('fields.hintsHint')}
        </p>
      </div>
      <div className="mb-4">
        <label htmlFor="explication" className="mb-1.5 block text-sm font-semibold text-text">
          {t('fields.explanation')}
        </label>
        <textarea
          id="explication"
          name="explication"
          className={`${AREA} min-h-20`}
          defaultValue={brouillon?.explication}
        />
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
        {initial ? g('save') : c('create')}
      </Button>
    </form>
  );
}

/** Aperçu et création d'une activité (jeu) dont l'IA a proposé les données. */
function RevueActivite({
  proposition,
  onChange,
}: {
  proposition: PropositionActivite;
  onChange: () => void;
}) {
  const g = useTranslations('exercices.generation');
  const c = useTranslations('common');
  const toast = useToast();
  const router = useRouter();
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [modele, setModele] = useState<string | null>(null);
  const def = DEFINITIONS_MODELES_JEU[proposition.modele];

  useEffect(() => {
    const controle = new AbortController();
    fetch(`/api/modeles-jeux/${proposition.modele}`, { signal: controle.signal })
      .then((r) => (r.ok ? r.text() : null))
      .then(setModele)
      .catch(() => undefined);
    return () => controle.abort();
  }, [proposition.modele]);

  const html = modele
    ? appliquerPaletteHtml(
        injecterDonneesModele(modele, def.mode, proposition.donnees),
        proposition.palette,
      )
    : null;

  async function creer() {
    if (envoi) return;
    setEnvoi(true);
    setErreur(null);
    try {
      const r = await api<{ jeuId: string; coursId: string }>('/ia/activites/creer', {
        method: 'POST',
        body: {
          modele: proposition.modele,
          donnees: proposition.donnees,
          leconId: proposition.emplacement.unite.id,
          titre: proposition.titre,
          palette: proposition.palette,
        },
      });
      toast('success', g('activityCreated'));
      router.push(`/cours/${r.coursId}/jeux/${r.jeuId}`);
    } catch (err) {
      setErreur(err instanceof ApiError && err.status === 403 ? c('forbidden') : c('genericError'));
      setEnvoi(false);
    }
  }

  return (
    <section aria-labelledby="activite-apercu">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 id="activite-apercu" className="text-xl">
          {g('activityReview')}
        </h2>
        <Button variant="secondary" onClick={onChange}>
          {g('change')}
        </Button>
      </div>
      <p className="mb-3 text-sm text-muted">{g('activityNote')}</p>
      <div className="mb-5 overflow-hidden rounded-xl border border-border">
        {html && (
          <ApercuActivite modele={proposition.modele} titre={proposition.titre} html={html} />
        )}
        {!html && <p role="status">{c('loading')}</p>}
      </div>
      {erreur && <Alert kind="error">{erreur}</Alert>}
      <Button onClick={creer} disabled={envoi || !html}>
        {envoi ? c('loading') : g('createActivity')}
      </Button>
    </section>
  );
}

function Content() {
  const t = useTranslations('exercices');
  const g = useTranslations('exercices.generation');
  const [mode, setMode] = useState<'ia' | 'manuel'>('ia');
  const [proposition, setProposition] = useState<PropositionExercice | PropositionActivite | null>(
    null,
  );
  return (
    <AppShell>
      <BackLink href="/exercices">{t('title')}</BackLink>
      <PageHeader title={t('newTitle')} description={g('intro')} />
      <div role="group" aria-label={g('creationMethod')} className="mb-5 flex flex-wrap gap-2">
        <Button
          variant={mode === 'ia' ? 'primary' : 'secondary'}
          aria-pressed={mode === 'ia'}
          onClick={() => setMode('ia')}
        >
          {g('withAi')}
        </Button>
        <Button
          variant={mode === 'manuel' ? 'primary' : 'secondary'}
          aria-pressed={mode === 'manuel'}
          onClick={() => setMode('manuel')}
        >
          {g('manual')}
        </Button>
      </div>
      <GenerateurExercice
        visible={mode === 'ia' && proposition === null}
        onProposition={setProposition}
      />
      {mode === 'ia' && proposition && 'donnees' in proposition && (
        <RevueActivite proposition={proposition} onChange={() => setProposition(null)} />
      )}
      {mode === 'ia' && proposition && 'brouillon' in proposition && (
        <section aria-labelledby="exercice-brouillon">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 id="exercice-brouillon" className="text-xl">
              {g('review')}
            </h2>
            <Button variant="secondary" onClick={() => setProposition(null)}>
              {g('change')}
            </Button>
          </div>
          <div className="mb-5 overflow-hidden rounded-xl border border-border">
            <ApercuBrouillon
              modele={proposition.modele}
              titre={proposition.brouillon.titre}
              enonce={proposition.brouillon.enonce}
              contenu={proposition.brouillon.contenu}
              palette={proposition.palette}
            />
          </div>
          <FormulaireExercice initial={proposition} />
        </section>
      )}
      {mode === 'manuel' && <FormulaireExercice />}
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
