'use client';

import { ReactNode, useId } from 'react';

export type Genre = 'F' | 'M';

const FOND = '#f1f3f8';
const YEUX = '#2a1710';
/** Peau, ombre du cou et du nez, bouche. */
const PEAUX = [
  ['#f3cba5', '#e3b189', '#b5694f'],
  ['#e6b088', '#d49a70', '#9e5638'],
  ['#d29a6c', '#c08456', '#86452a'],
  ['#b97c48', '#ac6c36', '#74391e'],
  ['#9a623a', '#875230', '#56291a'],
  ['#74472c', '#653b23', '#3d1d12'],
] as const;
const CHEVEUX = ['#2f2b29', '#1d1b1d', '#3d261a', '#5b3820', '#8a4b25', '#b98446'];
const HAUTS = ['#579e94', '#4f7fb5', '#d9776a', '#d9a441', '#8169b5', '#6a9a5b', '#3f4a6b'];
const FOULARDS = ['#8169b5', '#579e94', '#c96f86', '#4f7fb5', '#3f4a6b'];

type Coiffure = 'ondule' | 'court' | 'raie' | 'boucle' | 'long' | 'carre' | 'queue' | 'foulard';
const COIFFURES: Record<Genre, Coiffure[]> = {
  F: ['long', 'carre', 'queue', 'foulard'],
  M: ['ondule', 'court', 'raie', 'boucle'],
};

/** Cheveux qui encadrent le visage (devant le front et les tempes). */
const DESSUS: Record<Exclude<Coiffure, 'foulard'>, string> = {
  ondule:
    'M120 212C116 188 104 158 92 118C84 98 86 90 93 90C82 76 92 54 114 42C106 34 112 27 128 31C128 16 142 6 145 24C162 0 196 0 212 9C232 12 250-3 264 13C278 10 292 17 290 29C318 22 330 40 333 62C348 78 350 90 345 108C340 140 334 164 319 198C316 182 318 172 316 160C310 134 302 126 299 115C282 100 264 105 259 93L266 103C252 92 252 97 236 99C205 104 184 98 175 94C166 108 152 107 138 107C142 128 132 134 126 150C120 172 124 192 120 212Z',
  court:
    'M119 200C103 150 97 108 114 74C134 34 176 24 220 24C274 24 316 44 326 88C334 122 328 160 319 198C314 160 310 134 297 116C262 100 224 98 190 104C166 108 148 112 138 120C127 140 122 168 119 200Z',
  raie: 'M119 204C100 154 90 96 118 62C142 34 180 18 232 24C292 28 334 62 330 118C329 148 325 172 319 196C313 158 308 134 296 116C262 112 226 98 206 70C190 98 162 112 136 118C126 140 121 172 119 204Z',
  boucle:
    'M120 200C96 190 88 160 102 144C78 134 78 98 102 88C92 60 116 36 142 44C148 14 188 6 208 26C224 2 270 6 280 34C308 24 338 48 328 76C354 86 356 124 336 136C350 158 338 188 319 196C314 162 312 142 300 126C290 134 272 128 268 114C254 128 228 124 222 110C208 126 180 124 174 110C164 126 142 126 138 118C128 136 134 152 124 162C122 176 122 188 120 200Z',
  long: 'M118 230C110 150 108 90 140 56C164 28 196 24 222 24C272 24 322 52 328 112C332 150 326 190 320 226C312 180 312 150 298 122C258 118 224 100 204 74C182 110 150 124 130 130C122 160 120 195 118 230Z',
  carre:
    'M116 204C104 150 100 100 128 66C152 36 188 28 222 28C268 28 314 50 326 100C334 134 328 172 321 202C314 168 314 144 306 122C270 128 170 128 132 122C122 146 118 172 116 204Z',
  queue:
    'M119 204C104 150 102 98 130 64C154 36 186 28 220 28C268 28 312 50 324 98C332 132 328 166 320 200C314 160 308 132 290 108C248 76 170 82 142 116C130 136 123 166 119 204Z',
};

/** Ce qui passe derrière la tête et les épaules. */
function derriere(coiffure: Coiffure, cheveux: string, foulard: string): ReactNode {
  switch (coiffure) {
    case 'long':
      return (
        <path
          d="M110 130C114 0 330 0 334 130C338 240 352 330 384 404C330 440 290 420 276 396H170C150 430 100 440 60 408C96 330 106 240 110 130Z"
          fill={cheveux}
        />
      );
    case 'carre':
      return (
        <path
          d="M98 150C96-12 346-12 346 150C346 230 362 292 376 322C340 350 300 340 286 322H160C142 342 100 350 68 322C86 290 98 230 98 150Z"
          fill={cheveux}
        />
      );
    case 'queue':
      return (
        <path
          d="M300 62C390 40 420 120 396 200C380 252 394 296 420 320C356 336 316 280 330 210C338 160 330 100 300 62Z"
          fill={cheveux}
        />
      );
    case 'boucle':
      return <ellipse cx="220" cy="120" rx="130" ry="112" fill={cheveux} />;
    case 'foulard':
      return (
        <path
          d="M74 200C60 70 130 4 220 4S380 70 366 200C360 300 380 350 420 420L380 470H60L24 420C64 350 80 300 74 200Z"
          fill={foulard}
        />
      );
    default:
      return null;
  }
}

/** Graine stable tirée de l'identifiant : un utilisateur garde toujours le même personnage. */
function graineDe(texte: string): number {
  let h = 2166136261;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // Brassage final : chaque trait doit varier d'un identifiant voisin à l'autre.
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}
const pioche = <T,>(liste: readonly T[], g: number, decalage: number) =>
  liste[(g >>> decalage) % liste.length]!;

/**
 * Portrait illustré à plat (SVG, aucun fichier externe), toujours le même pour un même identifiant.
 * Le genre choisit seulement la coiffure (fille : cheveux longs, carré, queue de cheval ou foulard ;
 * garçon : ondulés, courts, raie ou bouclés) ; sans genre, cheveux courts. Décoratif par défaut :
 * le nom de la personne doit être donné à côté (sinon passer `libelle`).
 */
export function Personnage({
  genre,
  graine,
  taille = 40,
  libelle,
  className = '',
}: {
  genre?: string | null;
  /** Identifiant (ou nom) de l'utilisateur. */
  graine: string;
  taille?: number;
  libelle?: string;
  className?: string;
}) {
  const clip = `pc-${useId().replace(/:/g, '')}`;
  const g = graineDe(graine);
  const fille = genre === 'F';
  const coiffure: Coiffure =
    genre === 'F' || genre === 'M' ? pioche(COIFFURES[genre], g, 0) : 'court';
  const voile = coiffure === 'foulard';
  const [peau, ombre, bouche] = pioche(PEAUX, g, 4);
  // Pas de blond sur les peaux foncées : il se confond avec le visage en petit.
  const clair = PEAUX.findIndex((p) => p[0] === peau) < 2;
  const cheveux = pioche(clair ? CHEVEUX : CHEVEUX.slice(0, -1), g, 9);
  const haut = pioche(HAUTS, g, 14);
  const foulard = pioche(FOULARDS, g, 19);

  return (
    <svg
      viewBox="0 -18 458 458"
      width={taille}
      height={taille}
      className={`shrink-0 rounded-full ${className}`}
      role={libelle ? 'img' : undefined}
      aria-label={libelle}
      aria-hidden={libelle ? undefined : true}
    >
      <defs>
        <clipPath id={clip}>
          <circle cx="229" cy="211" r="229" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <rect x="0" y="-18" width="458" height="458" fill={FOND} />
        {derriere(coiffure, cheveux, foulard)}
        {/* t-shirt puis cou */}
        <path d="M-6 500C0 440 45 394 140 373H307C408 394 458 444 466 500Z" fill={haut} />
        <path
          d="M164 270L162 340C160 362 152 369 140 374C162 398 190 412 222 412C262 412 292 396 307 369C292 364 284 354 283 336V270Z"
          fill={ombre}
        />
        {voile && (
          <path
            d="M122 270C140 340 190 372 222 372S306 340 322 270L340 420Q222 470 104 420Z"
            fill={foulard}
          />
        )}
        {!voile && (
          <>
            <path d="M124 196C112 174 88 180 89 206C90 232 106 252 128 248Z" fill={peau} />
            <path d="M314 190C326 168 349 176 348 202C346 228 332 246 312 244Z" fill={peau} />
          </>
        )}
        <path
          d="M118 150C118 60 320 60 320 146L318 196C312 268 266 332 220 332C174 332 128 272 121 204Z"
          fill={peau}
        />
        {coiffure === 'foulard' ? (
          <path
            d="M112 220C96 80 150 46 220 46S344 80 328 220C318 140 300 104 220 100S122 140 112 220Z"
            fill={foulard}
            stroke="#fff"
            strokeOpacity=".3"
            strokeWidth="6"
          />
        ) : (
          <path d={DESSUS[coiffure]} fill={cheveux} />
        )}
        {/* sourcils */}
        <g fill={voile ? YEUX : cheveux}>
          <path
            d={
              fille
                ? 'M140 170C152 156 178 154 196 162L195 168C178 163 158 164 140 170Z'
                : 'M135 172C138 153 172 150 196 156C198 164 196 168 192 167C172 163 154 165 135 172Z'
            }
          />
          <path
            d={
              fille
                ? 'M238 160C256 151 282 154 296 168C278 161 258 162 239 167Z'
                : 'M237 154C260 146 288 150 299 165C298 170 294 168 290 167C274 161 258 163 240 167C236 166 235 158 237 154Z'
            }
          />
        </g>
        {/* yeux */}
        {[0, 100].map((dx) => (
          <g key={dx} transform={`translate(${dx} ${dx ? -3 : 0})`}>
            <path d="M143 199C153 182 180 180 193 197C182 211 156 212 143 199Z" fill="#fff" />
            <circle cx="169" cy="196" r="11.500" fill={YEUX} />
            <circle cx="173" cy="192" r="3" fill="#fff" />
            <path
              d={fille ? 'M137 196C150 180 179 176 194 195' : 'M143 197C154 181 180 179 193 196'}
              fill="none"
              stroke={YEUX}
              strokeWidth={fille ? 6 : 4}
              strokeLinecap="round"
            />
          </g>
        ))}
        {/* nez et sourire */}
        <path
          d="M197 239C202 236 206 242 216 242S230 235 235 239C232 254 200 254 197 239Z"
          fill={ombre}
        />
        <path d="M182 269C200 279 232 279 255 265C244 290 200 295 182 269Z" fill={bouche} />
      </g>
    </svg>
  );
}
