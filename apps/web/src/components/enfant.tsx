'use client';

import { CSSProperties, useEffect } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Icon, ICON_PATHS } from './ui';
import { Link } from '@/i18n/navigation';
import { couvertureCoursEleve } from '@/lib/couverture-matiere';

/**
 * Espace élève (primaire) : couleurs par matière, en-têtes illustrés (formes SVG décoratives) et
 * cartes de cours « en relief ». Les illustrations sont purement décoratives (aria-hidden).
 */

export interface StyleMatiere {
  /** Dégradé de l'en-tête illustré. */
  fond: string;
  /** Couleurs des formes décoratives. */
  formes: [string, string, string];
  /** Couleur de la jauge de progression. */
  jauge: string;
  /** Glyphe dessiné au centre de l'en-tête. */
  glyphe: string;
  /** Teinte claire (fonds des titres, formules, encadrés du contenu des leçons). */
  doux: string;
}

const STYLES: Record<string, StyleMatiere> = {
  FR: {
    fond: 'linear-gradient(135deg, #9b4dff 0%, #6a1bd8 100%)',
    formes: ['#ff7ac6', '#ffd43b', '#c79bff'],
    jauge: '#7225e0',
    glyphe: 'Aa',
    doux: '#f3ebff',
  },
  MATH: {
    fond: 'linear-gradient(135deg, #1fc7c1 0%, #1479d6 100%)',
    formes: ['#ffd43b', '#7ef0d6', '#5aa7ff'],
    jauge: '#0b7471',
    glyphe: '1+2',
    doux: '#e2f7f5',
  },
  AR: {
    fond: 'linear-gradient(135deg, #f7bf5e 0%, #d97332 100%)',
    formes: ['#fff1ce', '#f6a878', '#ffe29d'],
    jauge: '#a84d22',
    glyphe: 'أ ب',
    doux: '#fff2df',
  },
  INFO: {
    fond: 'linear-gradient(135deg, #6e9cf5 0%, #315baf 100%)',
    formes: ['#9de6eb', '#c2d6ff', '#a9c4ff'],
    jauge: '#315baf',
    glyphe: '</>',
    doux: '#edf3ff',
  },
};
const AUTRES: StyleMatiere[] = [
  {
    fond: 'linear-gradient(135deg, #ffb703 0%, #fb6f24 100%)',
    formes: ['#ff4d6d', '#ffe066', '#ffd0a1'],
    jauge: '#c2410c',
    glyphe: '★',
    doux: '#fff1e3',
  },
  {
    fond: 'linear-gradient(135deg, #34c759 0%, #0f9d58 100%)',
    formes: ['#ffd43b', '#b9f6ca', '#2ed3b7'],
    jauge: '#15803d',
    glyphe: '✿',
    doux: '#e7f8ec',
  },
];

/** Variables CSS de la matière, lues par le contenu des leçons (`.rich`, globals.css). */
export function varsMatiere(s: StyleMatiere): CSSProperties {
  return { '--matiere': s.jauge, '--matiere-doux': s.doux } as CSSProperties;
}

/** Petite vignette carrée de la matière (dégradé + glyphe), décorative. */
export function VignetteMatiere({
  style,
  className = 'h-16 w-16',
}: {
  style: StyleMatiere;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-[20px] ${className}`}
      style={{ background: style.fond, boxShadow: '0 4px 0 rgba(0,0,0,0.18)' }}
    >
      <span
        className="absolute -end-3 -top-3 h-9 w-9 rounded-full opacity-90"
        style={{ background: style.formes[0] }}
      />
      <span
        className="absolute -bottom-3 -start-2 h-7 w-7 rounded-full opacity-85"
        style={{ background: style.formes[1] }}
      />
      <span className="relative rounded-xl bg-white/90 px-1.5 py-0.5 font-display text-lg font-bold text-[#24164a]">
        {style.glyphe}
      </span>
    </span>
  );
}

export function styleMatiere(code?: string | null, nom?: string | null): StyleMatiere {
  if (code && STYLES[code]) return STYLES[code]!;
  const n = (nom ?? '').toLowerCase();
  if (n.startsWith('fran')) return STYLES['FR']!;
  if (n.startsWith('math')) return STYLES['MATH']!;
  const h = [...(code ?? nom ?? '')].reduce((a, c) => a + c.charCodeAt(0), 0);
  return AUTRES[h % AUTRES.length]!;
}

/** En-tête illustré d'une matière : fond coloré, formes et grand glyphe (décoratif). */
export function EnTeteMatiere({
  style,
  className = 'h-28',
}: {
  style: StyleMatiere;
  className?: string;
}) {
  const [a, b, c] = style.formes;
  return (
    <div
      aria-hidden="true"
      className={`relative overflow-hidden ${className}`}
      style={{ background: style.fond }}
    >
      <svg
        viewBox="0 0 300 120"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
      >
        <circle cx="262" cy="18" r="46" fill={a} opacity="0.9" />
        <circle cx="24" cy="112" r="38" fill={b} opacity="0.85" />
        <rect x="200" y="78" width="34" height="34" rx="9" fill={c} transform="rotate(18 217 95)" />
        <path
          d="M18 26c10-10 20 10 30 0s20 10 30 0"
          stroke="#ffffff"
          strokeWidth="5"
          strokeLinecap="round"
          fill="none"
          opacity="0.7"
        />
        <circle cx="96" cy="92" r="6" fill="#ffffff" opacity="0.8" />
        <circle cx="236" cy="56" r="4" fill="#ffffff" opacity="0.8" />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="rounded-2xl bg-white/90 px-4 py-1.5 font-display text-3xl font-bold text-[#24164a] shadow-[0_4px_0_rgba(0,0,0,0.15)]">
          {style.glyphe}
        </span>
      </span>
    </div>
  );
}

/** Jauge épaisse (décorative : la valeur est écrite à côté). */
export function Jauge({ pct, couleur }: { pct: number; couleur: string }) {
  return (
    <span aria-hidden="true" className="jauge block">
      <span style={{ width: `${Math.max(pct, pct > 0 ? 6 : 0)}%`, background: couleur }} />
    </span>
  );
}

export interface CoursCarte {
  id: string;
  titre: string;
  matiere?: string;
  matiereCode?: string;
  niveau?: string;
  nbLecons: number;
  nbLeconsTerminees?: number;
  description?: string | null;
  leconsProgramme?: {
    id: string;
    titre: string;
    description: string | null;
    section: string;
    chapitre: string;
    chapitreId: string;
    termine: boolean;
  }[];
}

export function PhotoCours({
  titre,
  matiere,
  matiereCode,
  className = 'aspect-[2/1]',
}: Pick<CoursCarte, 'titre' | 'matiere' | 'matiereCode'> & { className?: string }) {
  return (
    <div className={`relative overflow-hidden bg-surface-2 ${className}`}>
      <Image
        src={couvertureCoursEleve(titre, matiere, matiereCode)}
        alt=""
        fill
        unoptimized
        className="object-cover"
      />
    </div>
  );
}

/** Carte d'un cours pour l'élève : en-tête illustré, matière, progression, bouton. */
export function CarteCours({
  c,
  matiere,
  dansCatalogue = false,
}: {
  c: CoursCarte;
  matiere?: string;
  dansCatalogue?: boolean;
}) {
  const t = useTranslations('enfant');
  const s = styleMatiere(c.matiereCode, c.matiere);
  const faites = c.nbLeconsTerminees ?? 0;
  const pct = c.nbLecons === 0 ? 0 : Math.round((faites / c.nbLecons) * 100);
  const action = faites === 0 ? t('go') : faites >= c.nbLecons ? t('review') : t('continue');
  const href = `/cours/${c.id}${matiere ? `?matiere=${encodeURIComponent(matiere)}` : ''}`;
  const photo = <PhotoCours titre={c.titre} matiere={c.matiere} matiereCode={c.matiereCode} />;
  if (dansCatalogue) {
    const TitreCours = matiere ? 'h2' : 'h3';
    return (
      <Link
        href={href}
        className="card card-hover group flex h-full min-w-0 flex-col overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
      >
        <div className="relative">
          {photo}
          {c.niveau && (
            <span className="absolute start-3 top-3 rounded-full bg-[#1d1530]/90 px-3 py-1 text-xs font-bold text-white">
              {t('level', { level: c.niveau })}
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-3 px-4 pb-3 pt-4 sm:px-5 sm:pt-5">
          <TitreCours className="break-words text-[1.25rem] leading-snug text-text">
            {c.titre}
          </TitreCours>
          <div className="mt-auto">
            {c.nbLecons > 0 && (
              <div className="flex flex-col gap-1.5 py-3">
                <span className="text-xs font-bold text-muted sm:text-sm">
                  {t('lessons', { done: faites, total: c.nbLecons })}
                </span>
                <Jauge pct={pct} couleur={s.jauge} />
              </div>
            )}
            <div className="flex items-center justify-between gap-3 border-t border-border pt-2">
              <span className="font-display text-lg font-semibold text-primary">{action}</span>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-soft-fg group-hover:bg-primary group-hover:text-primary-fg">
                <Icon d={ICON_PATHS.arrow} size={19} className="rtl:-scale-x-100" />
              </span>
            </div>
          </div>
        </div>
      </Link>
    );
  }
  return (
    <Link href={href} className="card card-hover group flex h-full flex-col overflow-hidden">
      {photo}
      <span className="flex flex-1 flex-col gap-3 p-5">
        <span className="flex flex-wrap gap-2">
          {c.matiere && (
            <span className="rounded-full bg-primary-soft px-3 py-0.5 text-sm font-bold text-primary-soft-fg">
              {c.matiere}
            </span>
          )}
          {c.niveau && (
            <span className="rounded-full bg-surface-2 px-3 py-0.5 text-sm font-bold text-body">
              {t('level', { level: c.niveau })}
            </span>
          )}
        </span>
        <span className="font-display text-xl font-semibold leading-snug text-text">{c.titre}</span>
        <span className="mt-auto flex flex-col gap-1.5">
          <Jauge pct={pct} couleur={s.jauge} />
          <span className="text-sm font-semibold text-muted">
            {t('lessons', { done: faites, total: c.nbLecons })}
          </span>
        </span>
        <span className="btn btn-primary w-full">
          <Icon d={ICON_PATHS.play} size={18} />
          {action}
        </span>
      </span>
    </Link>
  );
}

/** Active l'habillage « primaire » sur <html> pour les élèves (mémorisé pour éviter le flash). */
export function useEspaceEnfant(actif: boolean) {
  useEffect(() => {
    const html = document.documentElement;
    try {
      if (actif) localStorage.setItem('ikenas-espace', 'enfant');
      else localStorage.removeItem('ikenas-espace');
    } catch {
      // stockage indisponible : l'habillage s'applique quand même pour la session
    }
    if (actif) html.dataset['espace'] = 'enfant';
    else delete html.dataset['espace'];
    if (!actif) return;

    // Dissuasion (pas une protection) : pas de menu contextuel ni de raccourcis vers les outils
    // de développement / le code source dans l'espace élève. Les champs de saisie gardent le menu.
    const saisie = (t: EventTarget | null) =>
      t instanceof HTMLElement &&
      (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    const menu = (e: MouseEvent) => {
      if (!saisie(e.target)) e.preventDefault();
    };
    const touches = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      if (
        e.key === 'F12' ||
        (mod && (e.shiftKey || e.altKey) && ['i', 'j', 'c', 'k'].includes(k)) ||
        (mod && k === 'u')
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    document.addEventListener('contextmenu', menu);
    window.addEventListener('keydown', touches, true);
    return () => {
      document.removeEventListener('contextmenu', menu);
      window.removeEventListener('keydown', touches, true);
    };
  }, [actif]);
}
