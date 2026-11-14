'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { NoeudDoc } from '@lms/shared';
import { Alert, Button } from './ui';
import { ExerciceRef, RichContent } from './rich-content';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/use-load';

interface LeconLue {
  id: string;
  coursId: string;
  titre: string;
  contenu: NoeudDoc;
  exercices: ExerciceRef[];
  progression: { position: number; termine: boolean };
}
export interface ArbreEleve {
  id: string;
  titre: string;
  description: string | null;
  reprise: string | null;
  modules: {
    id: string;
    titre: string;
    chapitres: {
      id: string;
      titre: string;
      lecons: { id: string; titre: string; termine: boolean; position: number }[];
    }[];
  }[];
}

const ratioDefilement = (): number => {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max <= 0 ? 1 : Math.min(1, Math.max(0, window.scrollY / max));
};

export function LeconReader({ coursId, leconId }: { coursId: string; leconId: string }) {
  const t = useTranslations('cours.reader');
  const c = useTranslations('common');
  const lecon = useLoad<LeconLue>(`/lecons/${leconId}/lire`);
  const arbre = useLoad<ArbreEleve>(`/cours/${coursId}/lecture`);
  const [termine, setTermine] = useState(false);
  const secondes = useRef(0);
  const dernierEnvoi = useRef({ position: -1, termine: false });
  const restaure = useRef(false);

  const envoyer = useCallback(
    async (fin = false) => {
      const position = ratioDefilement();
      const finie = fin || position >= 0.95;
      const dejaEnvoye = dernierEnvoi.current;
      if (
        secondes.current === 0 &&
        Math.abs(position - dejaEnvoye.position) < 0.02 &&
        finie === dejaEnvoye.termine
      )
        return;
      const tempsSec = Math.min(3600, secondes.current);
      secondes.current = 0;
      dernierEnvoi.current = { position, termine: finie };
      try {
        await api(`/lecons/${leconId}/progression`, {
          method: 'PUT',
          body: { position, termine: finie, tempsSec },
        });
        if (finie) setTermine(true);
      } catch {
        secondes.current += tempsSec; // on retentera au prochain envoi
      }
    },
    [leconId],
  );

  // Reprise : revient à la position enregistrée une fois le contenu affiché.
  useEffect(() => {
    const d = lecon.data;
    if (!d || restaure.current) return;
    restaure.current = true;
    setTermine(d.progression.termine);
    if (!d.progression.termine && d.progression.position > 0.02) {
      requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo({ top: d.progression.position * max });
      });
    }
  }, [lecon.data]);

  // Temps de lecture (onglet visible) et envois périodiques de la position.
  useEffect(() => {
    if (!lecon.data) return;
    const tick = setInterval(() => {
      if (document.visibilityState === 'visible') secondes.current += 1;
    }, 1000);
    const envoi = setInterval(() => void envoyer(), 10_000);
    const masque = () => {
      if (document.visibilityState === 'hidden') void envoyer();
    };
    document.addEventListener('visibilitychange', masque);
    return () => {
      clearInterval(tick);
      clearInterval(envoi);
      document.removeEventListener('visibilitychange', masque);
    };
  }, [lecon.data, envoyer]);

  if (lecon.error) return <Alert kind="error">{t('notFound')}</Alert>;
  if (!lecon.data) return <p role="status">{c('loading')}</p>;
  const d = lecon.data;

  const plat = (arbre.data?.modules ?? []).flatMap((m) => m.chapitres.flatMap((ch) => ch.lecons));
  const i = plat.findIndex((l) => l.id === leconId);
  const precedente = i > 0 ? plat[i - 1] : undefined;
  const suivante = i >= 0 ? plat[i + 1] : undefined;

  return (
    <article>
      <p className="mb-4">
        <Link href={`/cours/${coursId}`} className="underline">
          {t('backToCourse', { title: arbre.data?.titre ?? '' })}
        </Link>
      </p>
      <h1 className="mb-4 text-2xl font-bold">{d.titre}</h1>
      <RichContent doc={d.contenu} exercices={d.exercices} leconId={d.id} />

      <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-border pt-4">
        {termine ? (
          <p role="status" data-testid="lecon-terminee" className="font-medium text-success">
            {t('done')}
          </p>
        ) : (
          <Button onClick={() => void envoyer(true)}>{t('markDone')}</Button>
        )}
        {precedente && (
          <Link href={`/cours/${coursId}/lecons/${precedente.id}`} className="underline">
            ← {precedente.titre}
          </Link>
        )}
        {suivante && (
          <Link href={`/cours/${coursId}/lecons/${suivante.id}`} className="underline">
            {suivante.titre} →
          </Link>
        )}
      </div>
    </article>
  );
}
