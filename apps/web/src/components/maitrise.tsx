'use client';

import { Fragment, ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type {
  MaitriseNotion,
  NiveauMaitrise,
  RecommandationContenu,
  RecommandationsNotion,
} from '@lms/shared';
import { Link } from '@/i18n/navigation';
import { useLoad } from '@/lib/use-load';

/** Couleurs des niveaux (le libellé est toujours écrit : jamais la couleur seule). */
export const TEINTE_MAITRISE: Record<NiveauMaitrise, { fg: string; bg: string; barre: string }> = {
  A_REVOIR: { fg: 'var(--color-danger)', bg: 'var(--color-danger-bg)', barre: '#e5484d' },
  EN_COURS: { fg: 'var(--color-warning)', bg: 'var(--color-warning-bg)', barre: '#f59e0b' },
  MAITRISE: { fg: 'var(--color-success)', bg: 'var(--color-success-bg)', barre: '#16a34a' },
};

/** `**gras**` -> <strong> (textes produits par l'IA ; aucun HTML interprété). */
export function TexteGras({ texte }: { texte: string }) {
  return (
    <>
      {texte
        .split(/(\*\*[^*]+\*\*)/)
        .map((x, i) =>
          x.startsWith('**') && x.endsWith('**') && x.length > 4 ? (
            <strong key={i}>{x.slice(2, -2)}</strong>
          ) : (
            <Fragment key={i}>{x.replace(/\/\//g, '')}</Fragment>
          ),
        )}
    </>
  );
}

export function PastilleMaitrise({ niveau }: { niveau: NiveauMaitrise }) {
  const t = useTranslations('maitrise');
  const c = TEINTE_MAITRISE[niveau];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold"
      style={{ color: c.fg, background: c.bg }}
    >
      <span aria-hidden="true" className="size-2 rounded-full" style={{ background: c.barre }} />
      {t(`level.${niveau}`)}
    </span>
  );
}

/** Recommandations d'une notion dans la réponse de l'API (clé : matière + notion). */
export function suggestionsDe(liste: RecommandationsNotion[] | undefined, n: MaitriseNotion) {
  return liste?.find((r) => r.matiere === n.matiere && r.notion === n.notion)?.contenus;
}

/** Pictogrammes des contenus recommandés (tracés SVG). */
const PICTO: Record<RecommandationContenu['type'], string> = {
  LECON: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19a2 2 0 012-2h13',
  EXERCICE: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  ACTIVITE:
    'M7 8h10a5 5 0 015 5v1a3 3 0 01-5.4 1.8L15 14H9l-1.6 1.8A3 3 0 012 14v-1a5 5 0 015-5zM7 10v4M5 12h4M16 11h.01M18 13h.01',
};

function lienDe(c: RecommandationContenu): string | null {
  if (c.type === 'LECON' && c.coursId && c.leconId)
    return `/cours/${c.coursId}/lecons/${c.leconId}`;
  if (c.type === 'EXERCICE' && c.exerciceId)
    return `/exercices/${c.exerciceId}/jouer${c.leconId ? `?leconId=${c.leconId}` : ''}`;
  if (c.type === 'ACTIVITE' && c.coursId && c.jeuId) return `/cours/${c.coursId}/jeux/${c.jeuId}`;
  return null;
}

/**
 * Leçons, exercices et activités de la plateforme pour retravailler une notion. Élève : liens
 * directs ; personnel : liste (ce que l'élève peut ouvrir), sans lien vers l'espace élève.
 */
export function Suggestions({
  contenus,
  pourEleve,
}: {
  contenus: RecommandationContenu[] | undefined;
  pourEleve: boolean;
}) {
  const t = useTranslations('maitrise');
  if (!contenus) return null;
  if (!contenus.length)
    return pourEleve ? null : <p className="w-full text-xs text-muted">{t('sugNone')}</p>;
  const action = (c: RecommandationContenu) =>
    c.type === 'LECON'
      ? t('sugLesson')
      : c.type === 'ACTIVITE'
        ? t('sugActivity')
        : c.dernier === 'INCORRECT' || c.dernier === 'PARTIEL'
          ? t('sugRedo')
          : t('sugExercise');
  return (
    <div className="w-full rounded-xl bg-surface-2 px-3 py-2">
      <p className="text-xs font-bold uppercase tracking-wide text-muted">
        {t(pourEleve ? 'sugTitle' : 'sugTitleStaff')}
      </p>
      <ul className={`mt-1 flex flex-col ${pourEleve ? 'gap-2' : 'gap-1'}`}>
        {contenus.map((c) => {
          const href = lienDe(c);
          const texte = (
            <span className="min-w-0 flex-1">
              <svg
                viewBox="0 0 24 24"
                width="15"
                height="15"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="me-1.5 inline-block align-[-2px] text-primary"
              >
                <path d={PICTO[c.type]} />
              </svg>
              <span className="font-semibold">{action(c)} :</span> {c.titre}
              {c.contexte && <span className="text-muted"> · {c.contexte}</span>}
              {c.deja && (
                <span className="text-muted">
                  {' '}
                  · {t(c.type === 'LECON' ? 'sugRead' : 'sugDone')}
                </span>
              )}
            </span>
          );
          return (
            <li key={`${c.type}-${c.id}`} className="text-sm text-text">
              {pourEleve && href ? (
                <Link href={href} className="reco-lien">
                  {texte}
                  <span className="reco-fleche" aria-hidden="true">
                    <svg
                      viewBox="0 0 24 24"
                      width="16"
                      height="16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                  </span>
                </Link>
              ) : (
                texte
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Une ligne « notion » : nom, matière, jauge, niveau, nombre de réponses, action éventuelle. */
export function LigneMaitrise({
  n,
  action,
  suggestions,
}: {
  n: MaitriseNotion;
  action?: ReactNode;
  suggestions?: ReactNode;
}) {
  const t = useTranslations('maitrise');
  const locale = useLocale();
  const pct = Math.round(n.maitrise * 100);
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <span className="flex min-w-[12rem] flex-1 flex-col">
        <span className="font-semibold text-text">{n.notion}</span>
        <span className="text-xs text-muted">
          {n.matiere} · {t('answers', { n: n.reponses })} ·{' '}
          {new Date(n.derniere).toLocaleDateString(locale, { day: 'numeric', month: 'short' })}
        </span>
      </span>
      <span className="flex w-44 items-center gap-2">
        <span
          aria-hidden="true"
          className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2 ring-1 ring-inset ring-border"
        >
          <span
            className="block h-full rounded-full"
            style={{ width: `${pct}%`, background: TEINTE_MAITRISE[n.niveau].barre }}
          />
        </span>
        <span className="w-12 whitespace-nowrap text-end text-sm font-bold text-text">{pct} %</span>
      </span>
      <PastilleMaitrise niveau={n.niveau} />
      {action}
      {suggestions}
    </li>
  );
}

/** Carte « Maîtrise par notion » de la fiche élève (personnel). */
export function MaitriseEleve({ classeId, eleveId }: { classeId: string; eleveId: string }) {
  const t = useTranslations('maitrise');
  const { data, error } = useLoad<{
    notions: MaitriseNotion[];
    recommandations: RecommandationsNotion[];
  }>(`/adaptation/classes/${classeId}/eleves/${eleveId}`);
  const aRevoir = data?.notions.filter((n) => n.niveau === 'A_REVOIR') ?? [];
  return (
    <section aria-labelledby="maitrise-eleve" className="card p-5 sm:p-6">
      <h2 id="maitrise-eleve" className="font-display text-xl font-bold">
        {t('staffTitle')}
      </h2>
      <p className="mb-3 text-sm text-muted">{t('staffHint')}</p>
      {error && <p className="text-danger">{t('loadError')}</p>}
      {data && data.notions.length === 0 && <p className="text-muted">{t('staffEmpty')}</p>}
      {aRevoir.length > 0 && (
        <p className="mb-2 rounded-xl bg-warning-bg px-4 py-3 text-sm text-warning">
          <strong>{t('recoTitle')} </strong>
          {t('reco', { liste: aRevoir.map((n) => `« ${n.notion} »`).join(', ') })}
        </p>
      )}
      {data && data.notions.length > 0 && (
        <ul className="divide-y divide-border">
          {data.notions.map((n) => (
            <LigneMaitrise
              key={`${n.matiere}-${n.notion}`}
              n={n}
              suggestions={
                <Suggestions contenus={suggestionsDe(data.recommandations, n)} pourEleve={false} />
              }
            />
          ))}
        </ul>
      )}
    </section>
  );
}
