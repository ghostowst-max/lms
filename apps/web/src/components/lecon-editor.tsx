'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { EditorContent, useEditor, Editor } from '@tiptap/react';
import { mergeAttributes, Node } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import Table from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import { idYoutube, lienSur, MediaInfo, NoeudDoc } from '@lms/shared';
import { Alert, Button, Icon, ICON_PATHS, Input, Select, Textarea } from './ui';
import { formuleHtml } from './rich-content';
import { api, ApiError, apiEnvoi } from '@/lib/api';
import { ExerciceRow } from '@/lib/exercices';
import { useLoad } from '@/lib/use-load';
import { Link as NavigationLink } from '@/i18n/navigation';

/** Formule LaTeX en bloc (rendue par KaTeX, y compris dans l'éditeur). */
const MathNode = Node.create({
  name: 'math',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return { latex: { default: '' }, display: { default: true } };
  },
  parseHTML() {
    return [{ tag: 'div[data-math]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, { 'data-math': '' }),
      String(node.attrs['latex']),
    ];
  },
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('div');
      dom.className = 'math-bloc';
      dom.contentEditable = 'false';
      dom.innerHTML = formuleHtml(String(node.attrs['latex']), true);
      return { dom };
    };
  },
});

/** Exercice de la banque incrusté dans la leçon (l'élève le réalise depuis la leçon). */
const ExerciceNode = Node.create({
  name: 'exercice',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return { exerciceId: { default: '' }, titre: { default: '' } };
  },
  parseHTML() {
    return [{ tag: 'div[data-exercice]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-exercice': '' })];
  },
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('div');
      dom.className = 'exercice-bloc';
      dom.contentEditable = 'false';
      // La pastille « lecture » est dessinee en CSS (::before), rien de decoratif dans le texte.
      dom.textContent = String(node.attrs['titre'] || node.attrs['exerciceId']);
      return { dom };
    };
  },
});

/**
 * Activité HTML intégrée (livre interactif…) : affichée comme une pastille dans l'éditeur,
 * jouée dans un iframe isolé côté lecteur. Déclarée ici pour que l'enregistrement la conserve.
 */
const ActiviteNode = Node.create({
  name: 'activite',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return { jeuId: { default: '' }, titre: { default: '' }, pageLivre: { default: null } };
  },
  parseHTML() {
    return [{ tag: 'div[data-activite]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-activite': '' })];
  },
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('div');
      dom.className = 'exercice-bloc';
      dom.contentEditable = 'false';
      dom.textContent = String(node.attrs['titre'] || node.attrs['jeuId']);
      return { dom };
    };
  },
});

/** Saut de page (leçon « cahier ») : un trait pointillé dans l'éditeur, une page tournée côté élève. */
const SautNode = Node.create({
  name: 'saut',
  group: 'block',
  atom: true,
  selectable: true,
  parseHTML() {
    return [{ tag: 'div[data-saut]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-saut': '' })];
  },
  addNodeView() {
    return () => {
      const dom = document.createElement('div');
      dom.className = 'exercice-bloc';
      dom.contentEditable = 'false';
      dom.textContent = '- - - - Page suivante - - - -';
      return { dom };
    };
  },
});

/** Vidéo YouTube (identifiant seul) : pastille dans l'éditeur, lecteur protégé côté élève. */
const VideoNode = Node.create({
  name: 'video',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return { youtubeId: { default: '' }, titre: { default: '' } };
  },
  parseHTML() {
    return [{ tag: 'div[data-video]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-video': '' })];
  },
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('div');
      dom.className = 'exercice-bloc';
      dom.contentEditable = 'false';
      dom.textContent = `▶ ${String(node.attrs['titre'] || 'Vidéo')}`;
      return { dom };
    };
  },
});

/** Adresses signées déjà connues dans l'éditeur (fichiers envoyés pendant la séance). */
const adressesConnues = new Map<string, string>();
const PICTO: Record<string, string> = { AUDIO: '🔊', VIDEO: '🎬', PDF: '📄' };

/**
 * Fichier de la plateforme (image, audio, vidéo, PDF) : seul l'identifiant est stocké ; l'image
 * est prévisualisée dans l'éditeur grâce à une adresse signée demandée à l'API.
 */
const MediaNode = Node.create({
  name: 'media',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,
  addAttributes() {
    return {
      mediaId: { default: '' },
      genre: { default: 'IMAGE' },
      alt: { default: '' },
      legende: { default: '' },
      largeur: { default: 100 },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-media]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-media': '' })];
  },
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('div');
      dom.contentEditable = 'false';
      const id = String(node.attrs['mediaId']);
      const genre = String(node.attrs['genre']);
      const legende = String(node.attrs['legende'] || '');
      if (genre !== 'IMAGE') {
        dom.className = 'exercice-bloc';
        dom.textContent = `${PICTO[genre] ?? '📎'} ${legende || genre}`;
        return { dom };
      }
      dom.className = 'my-4 flex flex-col items-center';
      const img = document.createElement('img');
      img.alt = String(node.attrs['alt'] || '');
      img.className = 'h-auto max-w-full rounded-xl border border-border';
      img.style.width = `${Number(node.attrs['largeur']) || 100}%`;
      img.style.minHeight = '3rem';
      dom.appendChild(img);
      if (legende) {
        const c = document.createElement('p');
        c.className = 'mt-1 text-sm text-muted';
        c.textContent = legende;
        dom.appendChild(c);
      }
      const connue = adressesConnues.get(id);
      if (connue) img.src = connue;
      else
        void api<Record<string, MediaInfo>>('/medias/adresses', {
          method: 'POST',
          body: { ids: [id] },
        })
          .then((r) => {
            const m = r[id];
            if (m) {
              adressesConnues.set(id, m.url);
              img.src = m.url;
            }
          })
          .catch(() => undefined);
      return { dom };
    };
  },
});

type Etat = 'saved' | 'saving' | 'unsaved' | 'conflict' | 'error';
type Panneau = null | 'math' | 'link' | 'exercice' | 'video' | 'media' | 'ia';
const ACCEPTE =
  'image/png,image/jpeg,image/gif,image/webp,audio/mpeg,audio/ogg,audio/wav,audio/mp4,video/mp4,video/webm,application/pdf';
const NIVEAUX_IA = ['CP', 'CE1', 'CE2', 'CM1', 'CM2', '6e', '5e', '4e', '3e'];

export function LeconEditor({
  leconId,
  contenu,
  revision,
  onSaved,
  sujetInitial = '',
  cours = '',
  coursId,
}: {
  leconId: string;
  /** Cours de la leçon : les fichiers envoyés lui sont rattachés (mêmes droits). */
  coursId: string;
  contenu: NoeudDoc;
  revision: number;
  onSaved?: () => void;
  /** Titre de la leçon : sujet proposé à l'IA. */
  sujetInitial?: string;
  /** Titre du cours : contexte (matière) donné à l'IA. */
  cours?: string;
}) {
  const t = useTranslations('cours.editor');
  const st = useTranslations('cours.studio');
  const [etat, setEtat] = useState<Etat>('saved');
  const [panneau, setPanneau] = useState<Panneau>(null);
  const [latex, setLatex] = useState('');
  const [href, setHref] = useState('');
  const [exerciceId, setExerciceId] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoTitre, setVideoTitre] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [fichier, setFichier] = useState<File | null>(null);
  const [mediaAlt, setMediaAlt] = useState('');
  const [mediaLegende, setMediaLegende] = useState('');
  const [mediaLargeur, setMediaLargeur] = useState(100);
  const [envoi, setEnvoi] = useState<number | null>(null);
  const bibliotheque = useLoad<MediaInfo[]>(
    panneau === 'media' ? `/cours/${coursId}/medias` : null,
  );
  const [ia, setIa] = useState({
    sujet: sujetInitial,
    niveau: '6e',
    duree: 'moyenne',
    consignes: '',
  });
  const [iaEtat, setIaEtat] = useState<'repos' | 'attente' | 'fait'>('repos');
  const rev = useRef(revision);
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enCours = useRef(false);
  const aRepeter = useRef(false);
  const exercices = useLoad<{ items: ExerciceRow[] }>(
    panneau === 'exercice' ? '/exercices?statut=PUBLIE&limit=100' : null,
  );

  const editor = useEditor({
    immediatelyRender: false,
    content: contenu,
    extensions: [
      // `strike` n'est pas dans la liste blanche du serveur ; titres 2 à 4 (le 1 est le titre de la page).
      StarterKit.configure({ strike: false, heading: { levels: [2, 3, 4] } }),
      Underline,
      Link.configure({
        openOnClick: false,
        autolink: false,
        protocols: ['http', 'https', 'mailto'],
        HTMLAttributes: { rel: 'noopener noreferrer' },
      }),
      Table,
      TableRow,
      TableHeader,
      TableCell,
      MathNode,
      ExerciceNode,
      ActiviteNode,
      VideoNode,
      SautNode,
      MediaNode,
    ],
    editorProps: {
      attributes: {
        class: 'rich min-h-[22rem] px-5 py-5 sm:px-8 sm:py-7',
        role: 'textbox',
        'aria-label': t('label'),
        'aria-multiline': 'true',
      },
    },
  });

  const enregistrer = useCallback(async () => {
    if (!editor) return;
    if (enCours.current) {
      aRepeter.current = true; // une sauvegarde est en vol : on rejouera la dernière après
      return;
    }
    enCours.current = true;
    setEtat('saving');
    const documentEnvoye = editor.state.doc;
    try {
      const r = await api<{ revision: number }>(`/lecons/${leconId}/contenu`, {
        method: 'PUT',
        body: { contenu: editor.getJSON(), revision: rev.current },
      });
      rev.current = r.revision;
      setEtat(editor.state.doc.eq(documentEnvoye) ? 'saved' : 'unsaved');
      setErreur(null);
      onSaved?.();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setEtat('conflict');
      else {
        setEtat('error');
        const m = e instanceof ApiError ? (e.details as { message?: unknown })?.message : null;
        setErreur(typeof m === 'string' ? m : null);
      }
    } finally {
      enCours.current = false;
      if (aRepeter.current) {
        aRepeter.current = false;
        void enregistrer();
      }
    }
  }, [editor, leconId, onSaved]);

  const planifier = useCallback(() => {
    setEtat((e) => (e === 'conflict' ? e : 'unsaved'));
    if (minuteur.current) clearTimeout(minuteur.current);
    minuteur.current = setTimeout(() => void enregistrer(), 1500);
  }, [enregistrer]);

  // `onUpdate` capture la première version de `planifier` : on le réattache à chaque changement.
  useEffect(() => {
    if (!editor) return;
    editor.off('update');
    editor.on('update', planifier);
  }, [editor, planifier]);

  useEffect(
    () => () => {
      if (minuteur.current) clearTimeout(minuteur.current);
    },
    [],
  );

  // Avertit si l'on quitte avec des modifications non enregistrées.
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (etat === 'unsaved' || etat === 'saving') e.preventDefault();
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [etat]);

  function ouvrir(p: Exclude<Panneau, null>) {
    setPanneau(panneau === p ? null : p);
    if (p === 'link') setHref((editor?.getAttributes('link')['href'] as string | undefined) ?? '');
  }

  function insererFormule(ev: FormEvent) {
    ev.preventDefault();
    if (!editor || !latex.trim()) return;
    // Un paragraphe suit le bloc : le curseur y passe (on continue à écrire) et une insertion
    // suivante ne remplace pas le bloc, qui resterait sélectionné sinon.
    editor
      .chain()
      .focus()
      .insertContent([
        { type: 'math', attrs: { latex: latex.trim(), display: true } },
        { type: 'paragraph' },
      ])
      .run();
    setLatex('');
    setPanneau(null);
  }

  function appliquerLien(ev: FormEvent) {
    ev.preventDefault();
    if (!editor) return;
    if (!href.trim()) editor.chain().focus().unsetLink().run();
    else if (lienSur(href.trim())) editor.chain().focus().setLink({ href: href.trim() }).run();
    else return setErreur(t('badLink'));
    setErreur(null);
    setPanneau(null);
  }

  function insererExercice(ev: FormEvent) {
    ev.preventDefault();
    const ex = exercices.data?.items.find((x) => x.id === exerciceId);
    if (!editor || !ex) return;
    editor
      .chain()
      .focus()
      .insertContent([
        { type: 'exercice', attrs: { exerciceId: ex.id, titre: ex.titre } },
        { type: 'paragraph' },
      ])
      .run();
    setPanneau(null);
  }

  function insererVideo(ev: FormEvent) {
    ev.preventDefault();
    if (!editor) return;
    const id = idYoutube(videoUrl);
    if (!id) return setErreur(t('badVideo'));
    editor
      .chain()
      .focus()
      .insertContent([
        { type: 'video', attrs: { youtubeId: id, titre: videoTitre.trim().slice(0, 200) } },
        { type: 'paragraph' },
      ])
      .run();
    setErreur(null);
    setVideoUrl('');
    setVideoTitre('');
    setPanneau(null);
  }

  function insererMedia(m: MediaInfo) {
    if (!editor) return;
    adressesConnues.set(m.id, m.url);
    editor
      .chain()
      .focus()
      .insertContent([
        {
          type: 'media',
          attrs: {
            mediaId: m.id,
            genre: m.genre,
            alt: mediaAlt.trim().slice(0, 300),
            legende: mediaLegende.trim().slice(0, 300),
            largeur: mediaLargeur,
          },
        },
        { type: 'paragraph' },
      ])
      .run();
    setFichier(null);
    setMediaAlt('');
    setMediaLegende('');
    setMediaLargeur(100);
    setErreur(null);
    setPanneau(null);
  }

  async function envoyerMedia(ev: FormEvent) {
    ev.preventDefault();
    if (!fichier) return;
    const form = new FormData();
    form.append('fichier', fichier);
    setEnvoi(0);
    setErreur(null);
    try {
      insererMedia(await apiEnvoi<MediaInfo>(`/cours/${coursId}/medias`, form, setEnvoi));
      bibliotheque.reload();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : '';
      setErreur(
        t(
          code === 'TYPE_REFUSE'
            ? 'media.errType'
            : code === 'TROP_GROS' || (e instanceof ApiError && e.status === 413)
              ? 'media.errSize'
              : 'media.errOther',
        ),
      );
    } finally {
      setEnvoi(null);
    }
  }

  async function redigerAvecIa(ev: FormEvent) {
    ev.preventDefault();
    if (!editor) return;
    setIaEtat('attente');
    setErreur(null);
    try {
      const r = await api<{ contenu: NoeudDoc }>('/ia/lecon', {
        method: 'POST',
        body: {
          sujet: ia.sujet,
          niveau: ia.niveau,
          duree: ia.duree,
          ...(cours ? { matiere: cours.slice(0, 100) } : {}),
          ...(ia.consignes.trim() ? { consignes: ia.consignes } : {}),
        },
      });
      const blocs = r.contenu.content ?? [];
      // Document vide : on le remplace ; sinon la leçon de l'IA s'ajoute à la fin.
      if (editor.isEmpty) editor.chain().focus().setContent(r.contenu, true).run();
      else editor.chain().focus('end').insertContent(blocs).run();
      setIaEtat('fait');
      setPanneau(null);
    } catch (e) {
      setIaEtat('repos');
      const code = e instanceof ApiError ? (e.details as { code?: string } | undefined)?.code : '';
      setErreur(
        t(code === 'INDISPONIBLE' || code === 'IA_INACTIVE' ? `ia.err${code}` : 'ia.error'),
      );
    }
  }

  if (!editor) return <p role="status">…</p>;

  const PANNEAU = 'border-b border-border bg-surface-2 px-4 py-4 sm:px-5';
  const couleurEtat: Record<Etat, string> = {
    saved: 'bg-success',
    saving: 'bg-info animate-pulse',
    unsaved: 'bg-warning',
    conflict: 'bg-danger',
    error: 'bg-danger',
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        {etat === 'saved' ? (
          <NavigationLink
            href={`/cours/${coursId}/studio/lecons/${leconId}`}
            className="btn btn-primary"
            target="_blank"
            rel="noopener"
            aria-label={st('openLesson')}
          >
            <Icon d={ICON_PATHS.play} size={18} />
            {st('open')}
          </NavigationLink>
        ) : (
          <>
            <Button disabled>
              <Icon d={ICON_PATHS.play} size={18} />
              {st('open')}
            </Button>
            <p className="text-sm text-muted">{st('waitForSave')}</p>
          </>
        )}
      </div>
      <div className="card overflow-hidden">
        <Barre editor={editor} ouvrir={ouvrir} panneau={panneau} />
        {panneau === 'ia' && (
          <form onSubmit={redigerAvecIa} className={PANNEAU}>
            <p className="mb-3 text-sm text-muted">{t('ia.intro')}</p>
            {erreur && <Alert kind="error">{erreur}</Alert>}
            <Input
              label={t('ia.subject')}
              required
              minLength={3}
              maxLength={300}
              value={ia.sujet}
              onChange={(e) => setIa((x) => ({ ...x, sujet: e.target.value }))}
            />
            <div className="grid gap-x-4 sm:grid-cols-2">
              <Select
                label={t('ia.level')}
                value={ia.niveau}
                onChange={(e) => setIa((x) => ({ ...x, niveau: e.target.value }))}
              >
                {NIVEAUX_IA.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
              <Select
                label={t('ia.length')}
                value={ia.duree}
                onChange={(e) => setIa((x) => ({ ...x, duree: e.target.value }))}
              >
                {(['courte', 'moyenne', 'longue'] as const).map((d) => (
                  <option key={d} value={d}>
                    {t(`ia.lengths.${d}`)}
                  </option>
                ))}
              </Select>
            </div>
            <Textarea
              label={t('ia.instructions')}
              hint={t('ia.instructionsHint')}
              rows={2}
              maxLength={1000}
              value={ia.consignes}
              onChange={(e) => setIa((x) => ({ ...x, consignes: e.target.value }))}
            />
            <Button type="submit" size="sm" disabled={iaEtat === 'attente'}>
              {iaEtat === 'attente' ? t('ia.working') : t('ia.write')}
            </Button>
          </form>
        )}
        {iaEtat === 'fait' && panneau === null && (
          <p
            role="status"
            className="border-b border-border bg-primary-soft px-5 py-3 text-sm font-semibold text-text"
          >
            {t('ia.done')}
          </p>
        )}
        {panneau === 'math' && (
          <form onSubmit={insererFormule} className={PANNEAU}>
            <Input
              label={t('latex')}
              hint={t('latexHint')}
              value={latex}
              onChange={(e) => setLatex(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
            {latex.trim() && (
              <div
                className="mb-3 rounded-xl border border-border bg-surface p-3"
                aria-label={t('preview')}
                dangerouslySetInnerHTML={{ __html: formuleHtml(latex, true) }}
              />
            )}
            <Button type="submit" size="sm">
              {t('insert')}
            </Button>
          </form>
        )}
        {panneau === 'link' && (
          <form onSubmit={appliquerLien} className={PANNEAU}>
            <Input
              label={t('url')}
              hint={t('urlHint')}
              type="url"
              value={href}
              onChange={(e) => setHref(e.target.value)}
            />
            <Button type="submit" size="sm">
              {t('apply')}
            </Button>
          </form>
        )}
        {panneau === 'exercice' && (
          <form onSubmit={insererExercice} className={PANNEAU}>
            <Select
              label={t('pickExercise')}
              value={exerciceId}
              onChange={(e) => setExerciceId(e.target.value)}
            >
              <option value="">{t('choose')}</option>
              {(exercices.data?.items ?? []).map((x) => (
                <option key={x.id} value={x.id}>
                  {x.titre}
                </option>
              ))}
            </Select>
            <Button type="submit" size="sm" disabled={!exerciceId}>
              {t('insert')}
            </Button>
          </form>
        )}
        {panneau === 'video' && (
          <form onSubmit={insererVideo} className={PANNEAU}>
            {erreur && <Alert kind="error">{erreur}</Alert>}
            <Input
              label={t('videoUrl')}
              hint={t('videoHint')}
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
            <Input
              label={t('videoTitle')}
              value={videoTitre}
              maxLength={200}
              onChange={(e) => setVideoTitre(e.target.value)}
            />
            <Button type="submit" size="sm" disabled={!videoUrl.trim()}>
              {t('insert')}
            </Button>
          </form>
        )}
        {panneau === 'media' && (
          <div className={PANNEAU}>
            <form onSubmit={envoyerMedia}>
              <p className="mb-3 text-sm text-muted">{t('media.intro')}</p>
              {erreur && <Alert kind="error">{erreur}</Alert>}
              <label className="mb-3 flex flex-col gap-1.5 text-sm font-semibold text-text">
                {t('media.file')}
                <input
                  type="file"
                  accept={ACCEPTE}
                  className="field"
                  onChange={(e) => setFichier(e.target.files?.[0] ?? null)}
                />
              </label>
              {(fichier?.type.startsWith('image/') ?? true) && (
                <Input
                  label={t('media.alt')}
                  hint={t('media.altHint')}
                  value={mediaAlt}
                  maxLength={300}
                  onChange={(e) => setMediaAlt(e.target.value)}
                />
              )}
              <Input
                label={t('media.caption')}
                value={mediaLegende}
                maxLength={300}
                onChange={(e) => setMediaLegende(e.target.value)}
              />
              {(fichier?.type.startsWith('image/') ?? true) && (
                <Select
                  label={t('media.width')}
                  value={String(mediaLargeur)}
                  onChange={(e) => setMediaLargeur(Number(e.target.value))}
                >
                  {[100, 75, 50, 33].map((l) => (
                    <option key={l} value={l}>
                      {l} %
                    </option>
                  ))}
                </Select>
              )}
              {envoi !== null && (
                <p role="status" className="mb-3 text-sm font-semibold text-primary">
                  {t('media.sending', { pct: Math.round(envoi * 100) })}
                </p>
              )}
              <Button type="submit" size="sm" disabled={!fichier || envoi !== null}>
                {t('media.send')}
              </Button>
            </form>
            {(bibliotheque.data?.length ?? 0) > 0 && (
              <div className="mt-5 border-t border-border pt-4">
                <p className="mb-2 text-sm font-semibold text-text">{t('media.library')}</p>
                <ul className="flex flex-wrap gap-2">
                  {bibliotheque.data!.slice(0, 24).map((m) => (
                    <li key={m.id}>
                      <button
                        type="button"
                        className="flex h-20 w-28 flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border border-border bg-surface p-1 text-xs text-text hover:border-primary"
                        onClick={() => insererMedia(m)}
                        aria-label={t('media.reuse', { nom: m.nom })}
                        title={m.nom}
                      >
                        {m.genre === 'IMAGE' ? (
                          // eslint-disable-next-line @next/next/no-img-element -- vignette, adresse signée
                          <img src={m.url} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <>
                            <span aria-hidden="true" className="text-2xl">
                              {PICTO[m.genre]}
                            </span>
                            <span className="w-full truncate">{m.nom}</span>
                          </>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
        <EditorContent editor={editor} />
      </div>

      <p
        role="status"
        className="mt-2.5 flex items-center gap-2 text-sm text-muted"
        data-testid="save-status"
      >
        <span aria-hidden="true" className={`h-2 w-2 rounded-full ${couleurEtat[etat]}`} />
        {t(`status.${etat}`)}
      </p>
      {etat === 'conflict' && (
        <Alert kind="error">
          {t('conflict')}{' '}
          <Button variant="secondary" onClick={() => window.location.reload()}>
            {t('reload')}
          </Button>
        </Alert>
      )}
      {etat === 'error' && <Alert kind="error">{erreur ?? t('saveError')}</Alert>}
    </div>
  );
}

function Barre({
  editor,
  ouvrir,
  panneau,
}: {
  editor: Editor;
  ouvrir: (p: Exclude<Panneau, null>) => void;
  panneau: Panneau;
}) {
  const t = useTranslations('cours.editor.tools');
  // Re-rendu à chaque transaction pour tenir `aria-pressed` à jour.
  const [, force] = useState(0);
  useEffect(() => {
    const h = () => force((n) => n + 1);
    editor.on('transaction', h);
    return () => {
      editor.off('transaction', h);
    };
  }, [editor]);

  const c = () => editor.chain().focus();
  type Outil = { id: string; actif?: boolean; run: () => void };
  // Outils regroupes (texte, titres, blocs, insertions, historique) ; un separateur visuel entre groupes.
  const groupes: Outil[][] = [
    [
      { id: 'bold', actif: editor.isActive('bold'), run: () => c().toggleBold().run() },
      { id: 'italic', actif: editor.isActive('italic'), run: () => c().toggleItalic().run() },
      {
        id: 'underline',
        actif: editor.isActive('underline'),
        run: () => c().toggleUnderline().run(),
      },
      { id: 'code', actif: editor.isActive('code'), run: () => c().toggleCode().run() },
    ],
    [
      {
        id: 'h2',
        actif: editor.isActive('heading', { level: 2 }),
        run: () => c().toggleHeading({ level: 2 }).run(),
      },
      {
        id: 'h3',
        actif: editor.isActive('heading', { level: 3 }),
        run: () => c().toggleHeading({ level: 3 }).run(),
      },
    ],
    [
      {
        id: 'bullets',
        actif: editor.isActive('bulletList'),
        run: () => c().toggleBulletList().run(),
      },
      {
        id: 'numbers',
        actif: editor.isActive('orderedList'),
        run: () => c().toggleOrderedList().run(),
      },
      {
        id: 'quote',
        actif: editor.isActive('blockquote'),
        run: () => c().toggleBlockquote().run(),
      },
      {
        id: 'codeblock',
        actif: editor.isActive('codeBlock'),
        run: () => c().toggleCodeBlock().run(),
      },
    ],
    [
      {
        id: 'table',
        run: () => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
      },
      { id: 'math', actif: panneau === 'math', run: () => ouvrir('math') },
      {
        id: 'link',
        actif: editor.isActive('link') || panneau === 'link',
        run: () => ouvrir('link'),
      },
      { id: 'exercise', actif: panneau === 'exercice', run: () => ouvrir('exercice') },
      { id: 'video', actif: panneau === 'video', run: () => ouvrir('video') },
      { id: 'media', actif: panneau === 'media', run: () => ouvrir('media') },
      {
        id: 'pageBreak',
        run: () =>
          c()
            .insertContent([{ type: 'saut' }, { type: 'paragraph' }])
            .run(),
      },
      { id: 'ai', actif: panneau === 'ia', run: () => ouvrir('ia') },
    ],
    [
      { id: 'undo', run: () => c().undo().run() },
      { id: 'redo', run: () => c().redo().run() },
    ],
  ];
  const dansTableau = editor.isActive('table');
  const actionsTableau: Outil[] = [
    { id: 'addRow', run: () => c().addRowAfter().run() },
    { id: 'addColumn', run: () => c().addColumnAfter().run() },
    { id: 'deleteRow', run: () => c().deleteRow().run() },
    { id: 'deleteColumn', run: () => c().deleteColumn().run() },
    { id: 'deleteTable', run: () => c().deleteTable().run() },
  ];
  const bouton = (o: Outil) => (
    <button
      key={o.id}
      type="button"
      className="tool"
      aria-pressed={o.actif === undefined ? undefined : o.actif}
      onClick={o.run}
    >
      {t(o.id)}
    </button>
  );
  return (
    <div
      role="toolbar"
      aria-label={t('label')}
      className="flex flex-wrap items-center gap-1 border-b border-border bg-surface-2 p-2"
    >
      {groupes.map((g, i) => (
        <span key={i} className="contents">
          {i > 0 && <span aria-hidden="true" className="mx-1 h-6 w-px bg-border" />}
          {g.map(bouton)}
        </span>
      ))}
      {dansTableau && (
        <span className="flex w-full flex-wrap gap-1 border-t border-border pt-1">
          {actionsTableau.map(bouton)}
        </span>
      )}
    </div>
  );
}
