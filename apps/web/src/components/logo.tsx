'use client';

import { useId } from 'react';

/**
 * Logo « Education Time » : pastille dégradée violet → turquoise portant une horloge dont les
 * aiguilles forment une coche (« c'est l'heure d'apprendre »), étincelle jaune, et mot-symbole
 * en deux tons (« education » + « time »). Le dessin seul est aussi l'icône du site (app/icon.svg).
 */
export function Logo({
  size = 40,
  textClass = 'text-[#172033]',
  accentClass = 'text-[#7225e0]',
  symbole = false,
}: {
  size?: number;
  textClass?: string;
  accentClass?: string;
  /** true : pictogramme seul (le nom doit alors être donné par ailleurs). */
  symbole?: boolean;
}) {
  // Identifiant unique : plusieurs logos dans la page ne doivent pas partager le dégradé.
  const gid = `etg-${useId().replace(/:/g, '')}`;
  return (
    <span className="inline-flex items-center gap-2.5" dir="ltr">
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="shrink-0">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#7c3aed" />
            <stop offset="1" stopColor="#0ea5a0" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="12" fill={`url(#${gid})`} />
        {/* boutons de réveil */}
        <circle cx="11.5" cy="9.5" r="3.2" fill="#ffd43b" />
        <circle cx="28.5" cy="9.5" r="3.2" fill="#ffd43b" />
        {/* cadran */}
        <circle cx="20" cy="22" r="12" fill="#ffffff" />
        <circle cx="20" cy="12.6" r="1.1" fill="#c4b5fd" />
        <circle cx="29.4" cy="22" r="1.1" fill="#c4b5fd" />
        <circle cx="20" cy="31.4" r="1.1" fill="#c4b5fd" />
        <circle cx="10.6" cy="22" r="1.1" fill="#c4b5fd" />
        {/* aiguilles en forme de coche */}
        <path
          d="M14.6 22.4l4 4 7.4-8.6"
          stroke="#6d28d9"
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        {/* étincelle */}
        <path
          d="M33.5 27.5c.3 2.2 1.5 3.7 4.3 4.3-2.8.6-4 2.1-4.3 4.3-.3-2.2-1.5-3.7-4.3-4.3 2.8-.6 4-2.1 4.3-4.3z"
          fill="#ffd43b"
        />
      </svg>
      {!symbole && (
        <span
          className="whitespace-nowrap text-[1.55rem] font-semibold leading-none tracking-tight"
          style={{ fontFamily: 'var(--font-fredoka), system-ui, sans-serif' }}
        >
          <span className={textClass}>education</span>
          <span className={`font-bold ${accentClass}`}>time</span>
        </span>
      )}
    </span>
  );
}
