'use client';

import { ChangeEvent, FormEvent, useState } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { JEU_HTML_MAX } from '@lms/shared';
import { Alert, Button, Icon, ICON_PATHS, Input, useToast } from './ui';
import { Link } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { ModalePartager } from './partage-activite';
import { useLoad } from '@/lib/use-load';

export interface JeuResume {
  id: string;
  titre: string;
  description: string | null;
}

/** Teintes des vignettes (decoratives), reprises du tableau de bord. */
const TEINTES = [
  'linear-gradient(135deg, #f59e0b, #ef4444)',
  'linear-gradient(135deg, #10b981, #0ea5e9)',
  'linear-gradient(135deg, #8b5cf6, #d946ef)',
  'linear-gradient(135deg, #3b4fd8, #6d28d9)',
];

/** Section « Let's play » d'un cours : vignettes des jeux, ajout et suppression pour l'equipe. */
export function JeuxCours({
  coursId,
  editable,
  studio = false,
}: {
  coursId: string;
  editable: boolean;
  studio?: boolean;
}) {
  const t = useTranslations('jeux');
  const c = useTranslations('common');
  const toast = useToast();
  const { user } = useAuth();
  const partageur = !studio && (user?.role === 'ENSEIGNANT' || user?.role === 'ADMINISTRATEUR');
  const a = useTranslations('activites');
  const [partage, setPartage] = useState<JeuResume | null>(null);
  const { data, reload } = useLoad<JeuResume[]>(`/cours/${coursId}/jeux`);
  const jeux = data ?? [];
  if (!editable && jeux.length === 0) return null;

  async function supprimer(j: JeuResume) {
    try {
      await api(`/jeux/${j.id}`, { method: 'DELETE' });
      toast('success', t('deleted'));
      reload();
    } catch {
      toast('error', c('genericError'));
    }
  }

  return (
    <section aria-labelledby="lets-play">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="lets-play" className="flex items-center gap-2.5 text-xl">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
            style={{ background: TEINTES[0] }}
          >
            <Icon d={ICON_PATHS.play} size={18} />
          </span>
          {t('title')}
        </h2>
        <p className="text-sm text-muted">{t('intro')}</p>
      </div>
      {jeux.length === 0 && <p className="card p-5 text-sm text-muted">{t('empty')}</p>}
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {jeux.map((j, i) => {
          const titre = j.titre.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
          const couverture = titre.startsWith('evasion du manoir')
            ? '/jeux/couverture-evasion-du-manoir.webp'
            : null;
          return (
            <li key={j.id} className="card card-hover flex flex-col overflow-hidden">
              <div
                aria-hidden="true"
                className={`relative flex items-center justify-center overflow-hidden text-white ${couverture ? 'aspect-video' : 'h-24'}`}
                style={{ background: TEINTES[i % TEINTES.length] }}
              >
                {couverture ? (
                  <Image src={couverture} alt="" fill unoptimized className="object-cover" />
                ) : (
                  <Icon d={ICON_PATHS.play} size={36} />
                )}
              </div>
              <div className="flex flex-1 flex-col gap-1.5 p-4">
                <h3 className="font-display text-lg font-bold text-text">{j.titre}</h3>
                {j.description && <p className="flex-1 text-sm text-muted">{j.description}</p>}
                <div className="mt-2 flex items-center gap-2">
                  <Link
                    href={`/cours/${coursId}${studio ? '/studio' : ''}/jeux/${j.id}`}
                    className="btn btn-primary btn-sm"
                    aria-label={t('playTitle', { title: j.titre })}
                  >
                    <Icon d={ICON_PATHS.play} size={16} />
                    {t('play')}
                  </Link>
                  {partageur && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      aria-label={a('shareTitle', { title: j.titre })}
                      onClick={() => setPartage(j)}
                    >
                      {a('qrAndLink')}
                    </button>
                  )}
                  {editable && (
                    <button
                      type="button"
                      className="btn btn-icon is-danger ms-auto h-9 min-h-9 w-9"
                      aria-label={`${c('delete')} — ${j.titre}`}
                      title={c('delete')}
                      onClick={() => void supprimer(j)}
                    >
                      <Icon d={ICON_PATHS.trash} size={18} />
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {editable && <AjoutJeu coursId={coursId} onAdded={reload} />}
      {partage && (
        <ModalePartager jeuId={partage.id} titre={partage.titre} onClose={() => setPartage(null)} />
      )}
    </section>
  );
}

/** Formulaire d'ajout : le fichier est lu dans le navigateur puis envoye en JSON. */
function AjoutJeu({ coursId, onAdded }: { coursId: string; onAdded: () => void }) {
  const t = useTranslations('jeux');
  const c = useTranslations('common');
  const toast = useToast();
  const [html, setHtml] = useState('');
  const [titre, setTitre] = useState('');
  const [description, setDescription] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  async function lireFichier(e: ChangeEvent<HTMLInputElement>) {
    setErreur(null);
    const f = e.target.files?.[0];
    if (!f) return setHtml('');
    const texte = await f.text();
    if (texte.length > JEU_HTML_MAX || !/<html[\s>]|<!doctype html>/i.test(texte)) {
      setHtml('');
      return setErreur(t('errFile'));
    }
    setHtml(texte);
    // Nom propose : le <title> de la page, sinon le nom du fichier.
    const m = /<title>([^<]{1,200})<\/title>/i.exec(texte);
    if (!titre) setTitre((m?.[1] ?? f.name.replace(/\.html?$/i, '')).trim());
  }

  async function envoyer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formulaire = e.currentTarget; // l'evenement n'est plus utilisable apres un await
    if (!html || !titre.trim()) return setErreur(t('errFile'));
    setEnvoi(true);
    try {
      await api(`/cours/${coursId}/jeux`, {
        method: 'POST',
        body: { titre: titre.trim(), description: description.trim() || undefined, html },
      });
      toast('success', t('added'));
      setHtml('');
      setTitre('');
      setDescription('');
      formulaire.reset();
      onAdded();
    } catch (err) {
      setErreur(err instanceof ApiError && err.status === 400 ? t('errFile') : c('genericError'));
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <form onSubmit={(e) => void envoyer(e)} className="card mt-4 p-5">
      <h3 className="mb-4 flex items-center gap-2 font-bold text-text">
        <Icon d={ICON_PATHS.plus} size={18} className="text-primary" />
        {t('add')}
      </h3>
      {erreur && <Alert kind="error">{erreur}</Alert>}
      <div className="mb-4">
        <label htmlFor="jeu-fichier" className="mb-1.5 block text-sm font-semibold text-text">
          {t('file')}
        </label>
        <input
          id="jeu-fichier"
          type="file"
          accept=".html,.htm,text/html"
          aria-describedby="jeu-fichier-aide"
          onChange={(e) => void lireFichier(e)}
        />
        <p id="jeu-fichier-aide" className="mt-1.5 text-sm text-muted">
          {t('fileHint')}
        </p>
      </div>
      <div className="grid gap-x-4 sm:grid-cols-2">
        <Input
          label={t('name')}
          value={titre}
          maxLength={200}
          onChange={(e) => setTitre(e.target.value)}
        />
        <Input
          label={t('description')}
          value={description}
          maxLength={500}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      <Button type="submit" variant="secondary" disabled={envoi || !html}>
        <Icon d={ICON_PATHS.plus} size={18} />
        {t('add')}
      </Button>
    </form>
  );
}
