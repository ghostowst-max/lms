'use client';

import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from './ui';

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
        <Button
          variant="secondary"
          aria-label={`${t('rename')} — ${label}`}
          onClick={() => {
            setTexte(value);
            setEdition(true);
          }}
        >
          {t('rename')}
        </Button>
      </span>
    );
  }
  return (
    <form onSubmit={submit} className="inline-flex flex-wrap items-center gap-2">
      <input
        aria-label={label}
        className="min-h-11 rounded border border-border bg-surface px-3"
        value={texte}
        maxLength={200}
        onChange={(e) => setTexte(e.target.value)}
        ref={champ}
      />
      <Button type="submit">{c('save')}</Button>
      <Button variant="secondary" onClick={() => setEdition(false)}>
        {c('cancel')}
      </Button>
    </form>
  );
}
