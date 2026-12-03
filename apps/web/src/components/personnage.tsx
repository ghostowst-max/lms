'use client';

import { useId } from 'react';

export type Genre = 'F' | 'M';

const FONDS = ['#ede9fe', '#ccfbf1', '#fef3c7', '#fce7f3', '#e0f2fe', '#dcfce7'];
const PEAUX = ['#f6d0b1', '#eab78f', '#d39a6c', '#a8714a', '#7a4f33'];
const CHEVEUX = ['#2b1d14', '#3d2817', '#5a3a1f', '#1c1715', '#6b4423'];
const FOULARDS = ['#7c3aed', '#0d9488', '#db2777', '#2563eb', '#ea580c', '#0f766e'];
const HAUTS = ['#7c3aed', '#0ea5e9', '#f59e0b', '#10b981', '#ec4899', '#6366f1', '#ef4444'];

/** Graine stable tirée de l'identifiant : un utilisateur garde toujours le même personnage. */
function graineDe(texte: string): number {
  let h = 2166136261;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
const pioche = <T,>(liste: T[], g: number, decalage: number) =>
  liste[(g >>> decalage) % liste.length]!;

/**
 * Personnage dessiné (SVG, aucun fichier externe) pour l'avatar : fille (cheveux longs, chignon ou
 * foulard) ou garçon (cheveux courts, bouclés ou avec une mèche), couleurs de peau, de cheveux et
 * de vêtements variées, toujours les mêmes pour un même identifiant. Décoratif par défaut : le nom
 * de la personne doit être donné à côté (sinon passer `libelle`).
 */
export function Personnage({
  genre,
  graine,
  taille = 40,
  libelle,
  className = '',
}: {
  genre: Genre;
  /** Identifiant (ou nom) de l'utilisateur. */
  graine: string;
  taille?: number;
  libelle?: string;
  className?: string;
}) {
  const clip = `pc-${useId().replace(/:/g, '')}`;
  const g = graineDe(graine);
  const fond = pioche(FONDS, g, 0);
  const peau = pioche(PEAUX, g, 3);
  const cheveux = pioche(CHEVEUX, g, 6);
  const haut = pioche(HAUTS, g, 9);
  const style = (g >>> 12) % 3;
  const foulard = pioche(FOULARDS, g, 15);
  const hijab = genre === 'F' && style === 2;
  const visageY = hijab ? 29 : 27;
  const visageR = hijab ? 11.5 : 13;

  return (
    <svg
      viewBox="0 0 64 64"
      width={taille}
      height={taille}
      className={`shrink-0 rounded-full ${className}`}
      role={libelle ? 'img' : undefined}
      aria-label={libelle}
      aria-hidden={libelle ? undefined : true}
    >
      <defs>
        <clipPath id={clip}>
          <circle cx="32" cy="32" r="32" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <rect width="64" height="64" fill={fond} />
        {/* cheveux longs (derrière la tête) */}
        {genre === 'F' && style === 0 && (
          <path
            d="M17 27C17 11 47 11 47 27L49 47C45 50 41 48 40 43H24C23 48 19 50 15 47Z"
            fill={cheveux}
          />
        )}
        {/* chignon */}
        {genre === 'F' && style === 1 && <circle cx="32" cy="11" r="6.5" fill={cheveux} />}
        {/* foulard (derrière et autour du visage) */}
        {hijab && <path d="M15 31C15 11 49 11 49 31L52 53C45 60 19 60 12 53Z" fill={foulard} />}
        {/* haut (vêtement) */}
        <path d="M9 64C9 50 19 44 32 44C45 44 55 50 55 64Z" fill={hijab ? foulard : haut} />
        {!hijab && (
          <path
            d="M26 44.6C27.5 48 36.5 48 38 44.6"
            stroke="#fff"
            strokeOpacity=".55"
            strokeWidth="1.6"
            fill="none"
          />
        )}
        {/* cou et oreilles */}
        {!hijab && <rect x="28" y="36" width="8" height="9" rx="3" fill={peau} />}
        {!hijab && (
          <>
            <circle cx="19.2" cy="28.5" r="3" fill={peau} />
            <circle cx="44.8" cy="28.5" r="3" fill={peau} />
          </>
        )}
        {/* visage */}
        <circle cx="32" cy={visageY} r={visageR} fill={peau} />
        {/* cheveux (dessus) */}
        {genre === 'F' && style !== 2 && (
          <path
            d="M19 26C18.5 13 45.5 13 45 26C41 21 35 18.5 29 21C25.5 22.5 22 24 19 26Z"
            fill={cheveux}
          />
        )}
        {genre === 'F' && style === 1 && <path d="M37 13.5l4 -3 1.5 4.2z" fill="#f472b6" />}
        {genre === 'M' && style === 0 && (
          <path
            d="M18.4 27.5C16 9.5 48 9.5 45.6 27.5C44.6 23 42 21.2 38.5 21.6C35.5 22 33.5 20.2 31 21C27.5 22 25.5 20.6 23 21.8C20.6 23 19.2 25 18.4 27.5Z"
            fill={cheveux}
          />
        )}
        {genre === 'M' && style === 1 && (
          <g fill={cheveux}>
            <circle cx="21.5" cy="20" r="4.5" />
            <circle cx="27" cy="16" r="5" />
            <circle cx="33" cy="14.8" r="5.2" />
            <circle cx="39" cy="16.5" r="5" />
            <circle cx="43.5" cy="21" r="4.2" />
          </g>
        )}
        {genre === 'M' && style === 2 && (
          <path
            d="M18.5 26C17.5 14 26 11 33 12C41 13 47 17 46 26C43 21 38 19.5 31 20.5L27 17.5C24 20.5 21 22.5 18.5 26Z"
            fill={cheveux}
          />
        )}
        {/* yeux, joues, sourire */}
        <g>
          <ellipse cx="27" cy={visageY + 1} rx="1.7" ry="2.1" fill="#2b2340" />
          <ellipse cx="37" cy={visageY + 1} rx="1.7" ry="2.1" fill="#2b2340" />
          <circle cx="27.6" cy={visageY + 0.3} r=".6" fill="#fff" />
          <circle cx="37.6" cy={visageY + 0.3} r=".6" fill="#fff" />
          <circle cx="23.6" cy={visageY + 5} r="2.3" fill="#f472b6" opacity=".35" />
          <circle cx="40.4" cy={visageY + 5} r="2.3" fill="#f472b6" opacity=".35" />
          <path
            d={`M28.2 ${visageY + 5.5}Q32 ${visageY + 9} 35.8 ${visageY + 5.5}`}
            stroke="#2b2340"
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
          />
        </g>
      </g>
    </svg>
  );
}
