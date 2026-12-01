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
import { idYoutube, lienSur, NoeudDoc } from '@lms/shared';
import { Alert, Button, Input, Select } from './ui';
import { formuleHtml } from './rich-content';
import { api, ApiError } from '@/lib/api';
import { ExerciceRow } from '@/lib/exercices';
import { useLoad } from '@/lib/use-load';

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
    return { jeuId: { default: '' }, titre: { default: '' } };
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

type Etat = 'saved' | 'saving' | 'unsaved' | 'conflict' | 'error';
type Panneau = null | 'math' | 'link' | 'exercice' | 'video';

export function LeconEditor({
  leconId,
  contenu,
  revision,
  onSaved,
}: {
  leconId: string;
  contenu: NoeudDoc;
  revision: number;
  onSaved?: () => void;
}) {
  const t = useTranslations('cours.editor');
  const [etat, setEtat] = useState<Etat>('saved');
  const [panneau, setPanneau] = useState<Panneau>(null);
  const [latex, setLatex] = useState('');
  const [href, setHref] = useState('');
  const [exerciceId, setExerciceId] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoTitre, setVideoTitre] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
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
    try {
      const r = await api<{ revision: number }>(`/lecons/${leconId}/contenu`, {
        method: 'PUT',
        body: { contenu: editor.getJSON(), revision: rev.current },
      });
      rev.current = r.revision;
      setEtat('saved');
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
      <div className="card overflow-hidden">
        <Barre editor={editor} ouvrir={ouvrir} panneau={panneau} />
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
