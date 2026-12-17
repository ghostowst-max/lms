'use client';

import { ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Icon, ICON_PATHS } from './ui';
import { usePleinEcran } from '@/lib/plein-ecran';

const PLEIN_ECRAN = 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5';
const PAUSE = 'M8 5h3v14H8zM13 5h3v14h-3z';
const SON = 'M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11';
const MUET = 'M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6';

export const mmss = (s: number) => {
  const t = Math.max(0, Math.floor(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

/** État commun des lecteurs (YouTube ou fichier hébergé). */
export interface EtatLecteur {
  /** Le moteur a démarré (avant : écran d'accueil, rien de chargé). */
  demarre: boolean;
  /** Le moteur répond aux commandes. */
  pret: boolean;
  enLecture: boolean;
  fini: boolean;
  position: number;
  duree: number;
  /** 0 à 100 (0 = muet). */
  volume: number;
}
export interface ActionsLecteur {
  basculer: () => void;
  aller: (s: number) => void;
  regler: (v: number) => void;
}

/**
 * Coque des vidéos de leçon : écran (fourni par le moteur), couche transparente qui reçoit TOUS
 * les clics posés sur l'image (rien n'atteint le lecteur sous-jacent), barre de commandes maison
 * (lecture/pause, position, volume, plein écran), raccourcis clavier, clic droit désactivé.
 */
export function CoqueVideo({
  titre,
  etat,
  actions,
  children,
}: {
  titre?: string;
  etat: EtatLecteur;
  actions: ActionsLecteur;
  /** Écran : iframe ou élément <video> (sans pointeur : la couche est au-dessus). */
  children?: ReactNode;
}) {
  const t = useTranslations('video');
  const c = useTranslations('common');
  const { boite, actif, basculer } = usePleinEcran<HTMLDivElement>();
  const [glisse, setGlisse] = useState<number | null>(null);
  const { demarre, pret, enLecture, fini, duree, volume } = etat;
  const position = glisse ?? etat.position;
  const nom = titre || t('untitled');

  // Clavier et clic droit, branchés sur le conteneur (le gestionnaire courant est dans une ref).
  const clavierRef = useRef<(e: KeyboardEvent) => void>(() => undefined);
  clavierRef.current = (e: KeyboardEvent) => {
    const cible = e.target as HTMLElement;
    if (cible.tagName === 'INPUT' || (cible.tagName === 'BUTTON' && e.key === ' ')) return;
    if (e.key === ' ' || e.key === 'k') actions.basculer();
    else if (e.key === 'ArrowRight') actions.aller(position + 5);
    else if (e.key === 'ArrowLeft') actions.aller(position - 5);
    else if (e.key === 'ArrowUp') actions.regler(Math.min(100, volume + 10));
    else if (e.key === 'ArrowDown') actions.regler(Math.max(0, volume - 10));
    else return;
    e.preventDefault();
  };
  useEffect(() => {
    const el = boite.current;
    if (!el) return;
    const touche = (e: KeyboardEvent) => clavierRef.current(e);
    const menu = (e: MouseEvent) => e.preventDefault();
    el.addEventListener('keydown', touche);
    el.addEventListener('contextmenu', menu);
    return () => {
      el.removeEventListener('keydown', touche);
      el.removeEventListener('contextmenu', menu);
    };
  }, [boite]);

  const lacher = () => {
    if (glisse !== null) actions.aller(glisse);
    setGlisse(null);
  };

  return (
    // Largeur = toute la place disponible, sans dépasser la hauteur de l'écran (image 16/9 +
    // barre de commandes visibles ensemble) : la vidéo remplit l'écran une fois atteinte.
    <figure
      className="lecteur-video mx-auto my-6"
      style={{ width: 'min(100%, var(--lv-largeur))' }}
    >
      <div
        ref={boite}
        role="group"
        aria-label={t('player', { title: nom })}
        className="lecteur-plein-ecran overflow-hidden rounded-2xl border-2 border-border bg-black shadow-[0_5px_0_var(--relief,#e4e7f0)]"
        data-plein-ecran={actif ? '' : undefined}
      >
        <div
          className="image-lecteur-video relative aspect-video w-full"
          style={
            demarre
              ? undefined
              : { background: 'linear-gradient(135deg, #7d2ff0 0%, #3a0f8f 100%)' }
          }
        >
          {children}
          {/* Couche de protection : reçoit tous les clics posés sur la vidéo. */}
          <button
            type="button"
            onClick={actions.basculer}
            aria-label={enLecture ? t('pause') : t('play')}
            className="absolute inset-0 flex h-full w-full items-center justify-center bg-transparent"
            style={fini ? { background: '#14092e' } : undefined}
          >
            {(!enLecture || fini) && (
              <span className="flex flex-col items-center gap-3">
                <span
                  aria-hidden="true"
                  className="lv-gros-bouton flex h-20 w-20 items-center justify-center rounded-full bg-white text-[#7225e0] shadow-[0_5px_0_rgba(0,0,0,0.35)]"
                >
                  <Icon d={fini ? ICON_PATHS.history : ICON_PATHS.play} size={38} />
                </span>
                {fini && (
                  <span className="rounded-full bg-white px-4 py-1 font-bold text-[#24164a]">
                    {t('replay')}
                  </span>
                )}
              </span>
            )}
          </button>
        </div>

        <div className="lecteur-barre flex flex-wrap items-center gap-3 bg-[#1b1235] px-3 py-2.5 text-white sm:px-4">
          <button
            type="button"
            onClick={actions.basculer}
            disabled={demarre && !pret}
            aria-label={enLecture ? t('pause') : t('play')}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#7225e0] shadow-[0_3px_0_#4b0fa8] disabled:opacity-50"
          >
            <Icon d={enLecture ? PAUSE : ICON_PATHS.play} size={20} />
          </button>
          <span className="w-[5.5rem] shrink-0 text-sm font-bold tabular-nums">
            {mmss(position)} / {mmss(duree)}
          </span>
          <input
            type="range"
            min={0}
            max={Math.max(1, Math.round(duree))}
            step={1}
            value={Math.round(position)}
            disabled={!pret || duree === 0}
            aria-label={t('seek')}
            aria-valuetext={`${mmss(position)} / ${mmss(duree)}`}
            onChange={(e) => setGlisse(Number(e.target.value))}
            onPointerUp={lacher}
            onKeyUp={lacher}
            className="h-2 min-w-[8rem] flex-1 cursor-pointer accent-[#ffd43b]"
          />
          <span className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => actions.regler(volume === 0 ? 70 : 0)}
              disabled={!pret}
              aria-label={volume === 0 ? t('unmute') : t('mute')}
              className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/15 disabled:opacity-50"
            >
              <Icon d={volume === 0 ? MUET : SON} size={20} />
            </button>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={volume}
              disabled={!pret}
              aria-label={t('volume')}
              onChange={(e) => actions.regler(Number(e.target.value))}
              className="h-2 w-20 cursor-pointer accent-[#ffd43b] sm:w-24"
            />
          </span>
          <button
            type="button"
            onClick={() => void basculer()}
            aria-label={actif ? c('exitFullscreen') : t('fullscreen')}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-white/15"
          >
            <Icon d={actif ? 'M6 6l12 12M18 6L6 18' : PLEIN_ECRAN} size={20} />
          </button>
        </div>
      </div>
      {titre && (
        <figcaption className="mt-2 font-display text-lg font-semibold text-text">
          {titre}
        </figcaption>
      )}
    </figure>
  );
}
