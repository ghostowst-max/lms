/** Anneau de progression lumineux ; `pct` de 0 à 100. La valeur est écrite au centre. */
export function Anneau({ pct, couleur, taille }: { pct: number; couleur: string; taille: number }) {
  const C = 2 * Math.PI * 42;
  return (
    <span className="relative block shrink-0" style={{ width: taille, height: taille }}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
        <circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          stroke="var(--color-surface-2)"
          strokeWidth="9"
        />
        {pct > 0 && (
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke={couleur}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={`${(C * pct) / 100} ${C}`}
            style={{ filter: `drop-shadow(0 0 5px ${couleur})` }}
          />
        )}
      </svg>
      <span
        className="absolute inset-0 flex items-center justify-center font-display font-bold tabular-nums text-text"
        style={{ fontSize: taille * 0.22 }}
      >
        {pct}%
      </span>
    </span>
  );
}
