'use client';

import { useTranslations } from 'next-intl';
import { Icon, ICON_PATHS } from './ui';
import { Link } from '@/i18n/navigation';

/**
 * Navigation « Open edX » d'un cours : Section (module) > Sous-section (chapitre) > Unité (leçon).
 * Briques partagées par le plan du cours (`cours-eleve.tsx`) et la page d'une unité
 * (`lecon-reader.tsx`) : icône par type d'unité, plan latéral, barre de séquence.
 */

export type TypeUnite = 'texte' | 'video' | 'activite' | 'exercice' | 'jeu';

export interface UniteArbre {
  id: string;
  titre: string;
  type?: TypeUnite;
  termine: boolean;
  position: number;
  /** Unité située après une unité à revoir : fermée tant que le quiz de rattrapage n'est pas réussi. */
  verrouillee?: boolean;
}
export interface SousSectionArbre {
  id: string;
  titre: string;
  lecons: UniteArbre[];
}
export interface SectionArbre {
  id: string;
  titre: string;
  chapitres: SousSectionArbre[];
}

/** Cadenas des unités fermées. */
const CADENAS = 'M7 11V8a5 5 0 0110 0v3M6 11h12v9H6z';

export const ICONES_UNITE: Record<TypeUnite, string> = {
  texte: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  video: 'M4 6h11a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V7a1 1 0 011-1zM16 10l5-3v10l-5-3',
  activite:
    'M10 4a2 2 0 114 0v2h4v4h-2a2 2 0 100 4h2v4h-4v-2a2 2 0 10-4 0v2H6v-4h2a2 2 0 100-4H6V6h4z',
  exercice: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  jeu: 'M6 9h12a4 4 0 014 4v1a3 3 0 01-5.4 1.8L15 14H9l-1.6 1.8A3 3 0 012 14v-1a4 4 0 014-4zM8 11v4M6 13h4M16 12h.01M18 14h.01',
};
/** Couleurs des types (pastilles), contrastées pour une icône blanche. */
export const COULEURS_UNITE: Record<TypeUnite, string> = {
  texte: '#6d28d9',
  video: '#0f766e',
  activite: '#c2410c',
  exercice: '#be185d',
  jeu: '#1d4ed8',
};

/** Titre sans numérotation manuelle (« Section 1 – », « 1.2 ») : la numérotation est générée. */
export const sansNumero = (titre: string) =>
  titre.replace(/^Section\s*\d+\s*[–—:-]\s*/i, '').replace(/^\d+(\.\d+)*\s+/, '');

export function IconeUnite({
  type = 'texte',
  taille = 'h-9 w-9',
  icone = 18,
}: {
  type?: TypeUnite;
  taille?: string;
  icone?: number;
}) {
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-xl text-white ${taille}`}
      style={{ background: COULEURS_UNITE[type], boxShadow: '0 3px 0 rgba(0,0,0,0.2)' }}
    >
      <Icon d={ICONES_UNITE[type]} size={icone} />
    </span>
  );
}

/** Plan latéral d'un cours (page d'une unité) : sections dépliables, unité courante en évidence. */
export function PlanLateral({
  coursPath,
  sections,
  courante,
}: {
  coursPath: string;
  sections: SectionArbre[];
  courante: string;
}) {
  const t = useTranslations('cours.reader');
  return (
    <nav aria-label={t('outline')} className="flex flex-col gap-2">
      {sections.map((s, i) => {
        const unites = s.chapitres.flatMap((c) => c.lecons);
        const faites = unites.filter((u) => u.termine).length;
        const ouverte = unites.some((u) => u.id === courante);
        return (
          <details key={s.id} open={ouverte} className="group/sec rounded-2xl">
            <summary className="flex cursor-pointer list-none items-start gap-2.5 rounded-2xl px-2 py-2 hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
              <span
                aria-hidden="true"
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${
                  faites === unites.length && unites.length
                    ? 'bg-success text-white'
                    : 'bg-primary-soft text-primary-soft-fg'
                }`}
              >
                {faites === unites.length && unites.length ? (
                  <Icon d={ICON_PATHS.check} size={15} />
                ) : (
                  i + 1
                )}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[11px] font-bold uppercase tracking-wide text-muted">
                  {t('section', { n: i + 1 })} · {faites}/{unites.length}
                </span>
                <span className="text-sm font-bold leading-snug text-text">
                  {sansNumero(s.titre)}
                </span>
              </span>
              <Icon
                d="M6 9l6 6 6-6"
                size={16}
                className="mt-1 shrink-0 text-muted transition-transform group-open/sec:rotate-180"
              />
            </summary>
            <div className="flex flex-col gap-1 pb-2 ps-3">
              {s.chapitres.map((c, k) => (
                <div key={c.id} className="flex flex-col border-s-2 border-border ps-3">
                  <span className="px-1 pb-1 pt-2 text-xs font-bold text-muted">
                    {i + 1}.{k + 1} {sansNumero(c.titre)}
                  </span>
                  <ul className="flex flex-col gap-0.5">
                    {c.lecons.map((u) => {
                      const actif = u.id === courante;
                      if (u.verrouillee)
                        return (
                          <li key={u.id}>
                            <span
                              aria-disabled="true"
                              className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm text-muted opacity-70"
                            >
                              <Icon d={CADENAS} size={15} className="shrink-0" />
                              <span className="min-w-0 flex-1 leading-snug">{u.titre}</span>
                              <span className="sr-only">{t('lockedUnit')}</span>
                            </span>
                          </li>
                        );
                      return (
                        <li key={u.id}>
                          <Link
                            href={`${coursPath}/lecons/${u.id}`}
                            aria-current={actif ? 'page' : undefined}
                            className={`flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm transition-colors ${
                              actif
                                ? 'bg-primary-soft font-bold text-primary-soft-fg'
                                : 'text-body hover:bg-surface-2 hover:text-text'
                            }`}
                          >
                            <Icon
                              d={ICONES_UNITE[u.type ?? 'texte']}
                              size={15}
                              className="shrink-0 opacity-80"
                            />
                            <span className="min-w-0 flex-1 leading-snug">{u.titre}</span>
                            {u.termine && (
                              <span className="shrink-0 text-success">
                                <Icon d={ICON_PATHS.check} size={15} />
                                <span className="sr-only">{t('lessonDone')}</span>
                              </span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </details>
        );
      })}
    </nav>
  );
}

/**
 * Barre de séquence (comme Open edX) : précédent, une pastille par unité de la sous-section
 * (icône du type, coche si terminée, unité courante soulignée), suivant.
 */
export function BarreSequence({
  coursPath,
  sousSection,
  courante,
  precedente,
  suivante,
  couleur,
}: {
  coursPath: string;
  sousSection: SousSectionArbre;
  courante: string;
  precedente?: UniteArbre;
  suivante?: UniteArbre;
  couleur: string;
}) {
  const t = useTranslations('cours.reader');
  const types = useTranslations('cours.reader.types');
  const fleche = (sens: 'back' | 'arrow', u: UniteArbre | undefined, label: string) =>
    u && !u.verrouillee ? (
      <Link
        href={`${coursPath}/lecons/${u.id}`}
        className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-bold text-body hover:bg-surface-2 hover:text-text"
      >
        {sens === 'back' && <Icon d={ICON_PATHS.back} size={18} className="rtl:-scale-x-100" />}
        <span className="hidden sm:inline">{label}</span>
        <span className="sr-only sm:hidden">{label}</span>
        {sens === 'arrow' && <Icon d={ICON_PATHS.arrow} size={18} className="rtl:-scale-x-100" />}
      </Link>
    ) : (
      <span
        aria-hidden="true"
        className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-bold text-muted opacity-40"
      >
        {sens === 'back' && <Icon d={ICON_PATHS.back} size={18} className="rtl:-scale-x-100" />}
        <span className="hidden sm:inline">{label}</span>
        {sens === 'arrow' && <Icon d={ICON_PATHS.arrow} size={18} className="rtl:-scale-x-100" />}
      </span>
    );
  return (
    <nav
      aria-label={t('sequence', { title: sansNumero(sousSection.titre) })}
      className="card flex items-stretch gap-1 overflow-hidden p-1.5"
    >
      {fleche('back', precedente, t('previousUnit'))}
      <ol className="flex min-w-0 flex-1 items-stretch justify-center gap-1.5 overflow-x-auto px-1">
        {sousSection.lecons.map((u, i) => {
          const actif = u.id === courante;
          const type = u.type ?? 'texte';
          if (u.verrouillee)
            return (
              <li key={u.id} className="flex">
                <span
                  aria-disabled="true"
                  title={`${t('lockedUnit')} — ${u.titre}`}
                  className="flex min-h-12 min-w-12 items-center justify-center rounded-xl px-3 text-muted opacity-60"
                >
                  <Icon d={CADENAS} size={20} />
                  <span className="sr-only">
                    {u.titre} — {t('lockedUnit')}
                  </span>
                </span>
              </li>
            );
          return (
            <li key={u.id} className="flex">
              <Link
                href={`${coursPath}/lecons/${u.id}`}
                aria-current={actif ? 'page' : undefined}
                title={`${types(type)} — ${u.titre}`}
                className={`relative flex min-h-12 min-w-12 flex-col items-center justify-center rounded-xl border-b-4 px-3 transition-colors ${
                  actif
                    ? 'bg-surface-2 text-text'
                    : 'border-transparent text-muted hover:bg-surface-2 hover:text-text'
                }`}
                style={actif ? { borderColor: couleur } : undefined}
              >
                <Icon d={ICONES_UNITE[type]} size={20} />
                <span className="sr-only">
                  {t('unitOf', { n: i + 1, total: sousSection.lecons.length })} : {u.titre} (
                  {types(type)}){u.termine ? ` — ${t('lessonDone')}` : ''}
                </span>
                {u.termine && (
                  <span
                    aria-hidden="true"
                    className="absolute end-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-success text-white"
                  >
                    <Icon d={ICON_PATHS.check} size={11} />
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ol>
      {fleche('arrow', suivante, t('nextUnit'))}
    </nav>
  );
}
