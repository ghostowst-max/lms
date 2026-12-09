'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Alert } from './ui';
import { Link } from '@/i18n/navigation';
import { photoMatiere } from '@/lib/couverture-matiere';
import type { Ref } from '@/lib/exercices';
import { useLoad } from '@/lib/use-load';

type Cible = { pathname: string; query: Record<string, string> };

/** Cartes photo des matières (étape 1 des parcours exercices et cours). */
export function GrilleMatieres({ lien }: { lien: (matiereId: string) => Cible }) {
  const c = useTranslations('common');
  const matieres = useLoad<(Ref & { code?: string })[]>('/matieres');
  return (
    <>
      {matieres.error && <Alert kind="error">{c('genericError')}</Alert>}
      {!matieres.data && !matieres.error && <p role="status">{c('loading')}</p>}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(matieres.data ?? []).map((m) => (
          <li key={m.id}>
            <Link href={lien(m.id)} className="futur-carte">
              <Image
                src={photoMatiere(m.nom, m.code)}
                alt=""
                fill
                sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw"
                className="object-cover"
              />
              <span className="futur-nom">{m.nom}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
