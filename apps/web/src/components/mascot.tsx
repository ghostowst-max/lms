/** Ikko, la mascotte d'Ikenas : robot bleu au visage rond, yeux lumineux, etoile sur la poitrine. */
export function Mascot({
  size = 120,
  mood = 'happy',
  label,
}: {
  size?: number;
  mood?: 'happy' | 'cheer' | 'sad';
  label?: string;
}) {
  const eyes =
    mood === 'sad' ? (
      <path
        d="M44 52q6-6 12 0M64 52q6-6 12 0"
        stroke="#ffee88"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
    ) : (
      <>
        <circle cx="50" cy="54" r="11" fill="#ffee88" opacity=".25" />
        <circle cx="70" cy="54" r="11" fill="#ffee88" opacity=".25" />
        <circle cx="50" cy="54" r="7" fill="#ffee88" />
        <circle cx="70" cy="54" r="7" fill="#ffee88" />
      </>
    );
  const mouth =
    mood === 'sad' ? (
      <path
        d="M52 70q8-6 16 0"
        stroke="#ffee88"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
    ) : mood === 'cheer' ? (
      <path d="M50 66q10 12 20 0z" fill="#ffee88" />
    ) : (
      <path
        d="M52 67q8 7 16 0"
        stroke="#ffee88"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
    );
  return (
    <svg
      viewBox="0 0 120 130"
      width={size}
      height={(size * 130) / 120}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className="shrink-0"
    >
      <line x1="60" y1="14" x2="60" y2="26" stroke="#15376d" strokeWidth="4" />
      <circle cx="60" cy="11" r="6" fill="#ffee88" stroke="#15376d" strokeWidth="3" />
      <rect
        x="30"
        y="76"
        width="60"
        height="44"
        rx="18"
        fill="#00bbf9"
        stroke="#15376d"
        strokeWidth="3"
      />
      <path
        d="M60 85l3.4 7 7.6 1.1-5.5 5.4 1.3 7.5-6.8-3.6-6.8 3.6 1.3-7.5-5.5-5.4 7.6-1.1z"
        fill="#ffee88"
        stroke="#15376d"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <rect
        x="14"
        y="86"
        width="14"
        height="22"
        rx="7"
        fill="#00bbf9"
        stroke="#15376d"
        strokeWidth="3"
      />
      <rect
        x="92"
        y="86"
        width="14"
        height="22"
        rx="7"
        fill="#00bbf9"
        stroke="#15376d"
        strokeWidth="3"
      />
      <circle cx="60" cy="52" r="34" fill="#00bbf9" stroke="#15376d" strokeWidth="3" />
      <circle cx="60" cy="54" r="26" fill="#15376d" />
      {eyes}
      {mouth}
    </svg>
  );
}
