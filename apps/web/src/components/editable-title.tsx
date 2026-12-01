'use client';

import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button, Icon, ICON_PATHS } from './ui';

/** Titre modifiable en place : texte + bouton « Renommer », ou champ + Enregistrer/Annuler. */
export function EditableTitle({
  value,
  onSave,
  children,
  label,
}: {
  value: string;
  onSave: (titre: string) => Promise<void>;
  /** Rendu du titre en lecture (par défaut : le texte brut). */
  children?: ReactNode;
  /** Nom accessible du champ et du bouton (ex. « Module : Fractions »). */
  label: string;
}) {
  const c = useTranslations('common');
  const t = useTranslations('cours');
  const [edition, setEdition] = useState(false);
  const [texte, setTexte] = useState(value);
  const champ = useRef<HTMLInputElement>(null);
  // Le focus suit l'action de l'utilisateur (clic sur « Renommer »), pas le chargement de la page.
  useEffect(() => {
    if (edition) champ.current?.focus();
  }, [edition]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const v = texte.trim();
    if (!v) return;
    await onSave(v);
    setEdition(false);
  }

  if (!edition) {
    return (
      <span className="inline-flex flex-wrap items-center gap-2">
        {children ?? value}
        <button
          type="button"
          className="btn btn-icon h-9 min-h-9 w-9 font-sans"
          aria-label={`${t('rename')} — ${label}`}
          title={t('rename')}
          onClick={() => {
            setTexte(value);
            setEdition(true);
          }}
        >
          <Icon d={ICON_PATHS.pencil} size={16} />
        </button>
      </span>
    );
  }
  return (
    <form onSubmit={submit} className="inline-flex flex-wrap items-center gap-2 font-sans">
      <input
        aria-label={label}
        className="field w-auto min-w-64 text-base font-normal"
        value={texte}
        maxLength={200}
        onChange={(e) => setTexte(e.target.value)}
        ref={champ}
      />
      <Button type="submit" size="sm">
        {c('save')}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setEdition(false)}>
        {c('cancel')}
      </Button>
    </form>
  );
}
