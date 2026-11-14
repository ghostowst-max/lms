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
import { lienSur, NoeudDoc } from '@lms/shared';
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
      dom.textContent = `▶ ${String(node.attrs['titre'] || node.attrs['exerciceId'])}`;
      return { dom };
    };
  },
});

type Etat = 'saved' | 'saving' | 'unsaved' | 'conflict' | 'error';
type Panneau = null | 'math' | 'link' | 'exercice';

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
    ],
    editorProps: {
      attributes: {
        class: 'rich min-h-64 px-3 py-2',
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

  if (!editor) return <p role="status">…</p>;

  return (
    <div>
      <Barre editor={editor} ouvrir={ouvrir} panneau={panneau} />
      {panneau === 'math' && (
        <form
          onSubmit={insererFormule}
          className="mb-3 rounded border border-border bg-surface p-3"
        >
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
              className="mb-3"
              aria-label={t('preview')}
              dangerouslySetInnerHTML={{ __html: formuleHtml(latex, true) }}
            />
          )}
          <Button type="submit">{t('insert')}</Button>
        </form>
      )}
      {panneau === 'link' && (
        <form onSubmit={appliquerLien} className="mb-3 rounded border border-border bg-surface p-3">
          <Input
            label={t('url')}
            hint={t('urlHint')}
            type="url"
            value={href}
            onChange={(e) => setHref(e.target.value)}
          />
          <Button type="submit">{t('apply')}</Button>
        </form>
      )}
      {panneau === 'exercice' && (
        <form
          onSubmit={insererExercice}
          className="mb-3 rounded border border-border bg-surface p-3"
        >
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
          <Button type="submit" disabled={!exerciceId}>
            {t('insert')}
          </Button>
        </form>
      )}

      <div className="rounded border border-border bg-surface">
        <EditorContent editor={editor} />
      </div>

      <p role="status" className="mt-2 text-sm text-muted" data-testid="save-status">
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
  const outils: { id: string; actif?: boolean; run: () => void }[] = [
    { id: 'bold', actif: editor.isActive('bold'), run: () => c().toggleBold().run() },
    { id: 'italic', actif: editor.isActive('italic'), run: () => c().toggleItalic().run() },
    {
      id: 'underline',
      actif: editor.isActive('underline'),
      run: () => c().toggleUnderline().run(),
    },
    { id: 'code', actif: editor.isActive('code'), run: () => c().toggleCode().run() },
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
    { id: 'quote', actif: editor.isActive('blockquote'), run: () => c().toggleBlockquote().run() },
    {
      id: 'codeblock',
      actif: editor.isActive('codeBlock'),
      run: () => c().toggleCodeBlock().run(),
    },
    {
      id: 'table',
      run: () => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
    },
    { id: 'math', actif: panneau === 'math', run: () => ouvrir('math') },
    { id: 'link', actif: editor.isActive('link') || panneau === 'link', run: () => ouvrir('link') },
    { id: 'exercise', actif: panneau === 'exercice', run: () => ouvrir('exercice') },
    { id: 'undo', run: () => c().undo().run() },
    { id: 'redo', run: () => c().redo().run() },
  ];
  const dansTableau = editor.isActive('table');
  return (
    <div role="toolbar" aria-label={t('label')} className="mb-3 flex flex-wrap gap-1">
      {outils.map((o) => (
        <Button
          key={o.id}
          variant="secondary"
          aria-pressed={o.actif === undefined ? undefined : o.actif}
          onClick={o.run}
          className="px-3"
        >
          {t(o.id)}
        </Button>
      ))}
      {dansTableau && (
        <>
          <Button variant="secondary" onClick={() => c().addRowAfter().run()}>
            {t('addRow')}
          </Button>
          <Button variant="secondary" onClick={() => c().addColumnAfter().run()}>
            {t('addColumn')}
          </Button>
          <Button variant="secondary" onClick={() => c().deleteRow().run()}>
            {t('deleteRow')}
          </Button>
          <Button variant="secondary" onClick={() => c().deleteColumn().run()}>
            {t('deleteColumn')}
          </Button>
          <Button variant="secondary" onClick={() => c().deleteTable().run()}>
            {t('deleteTable')}
          </Button>
        </>
      )}
    </div>
  );
}
