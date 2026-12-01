import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--color-bg)',
        surface: { DEFAULT: 'var(--color-surface)', 2: 'var(--color-surface-2)' },
        border: 'var(--color-border)',
        text: 'var(--color-text)',
        muted: 'var(--color-muted)',
        body: 'var(--color-body)',
        control: 'var(--color-control)',
        accent: { DEFAULT: 'var(--color-accent)', fg: 'var(--color-accent-fg)' },
        highlight: 'var(--color-highlight)',
        info: { DEFAULT: 'var(--color-info)', bg: 'var(--color-info-bg)' },
        warning: { DEFAULT: 'var(--color-warning)', bg: 'var(--color-warning-bg)' },
        primary: {
          DEFAULT: 'var(--color-primary)',
          fg: 'var(--color-primary-fg)',
          hover: 'var(--color-primary-hover)',
          soft: 'var(--color-primary-soft)',
          'soft-fg': 'var(--color-primary-soft-fg)',
        },
        danger: { DEFAULT: 'var(--color-danger)', bg: 'var(--color-danger-bg)' },
        success: { DEFAULT: 'var(--color-success)', bg: 'var(--color-success-bg)' },
      },
      borderRadius: { DEFAULT: 'var(--radius)' },
      boxShadow: { card: 'var(--shadow)', lg: 'var(--shadow-lg)' },
      fontFamily: {
        sans: ['var(--font-outfit)', 'Noto Sans Arabic', 'system-ui', 'sans-serif'],
        display: ['var(--font-bricolage)', 'var(--font-outfit)', 'Noto Sans Arabic', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
export default config;
