'use client';

import {
  ButtonHTMLAttributes,
  createContext,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { useTranslations } from 'next-intl';

/* ---------- Bouton ---------- */
type Variant = 'primary' | 'secondary' | 'accent' | 'danger' | 'ghost';
type Size = 'md' | 'sm';

const VARIANTS: Record<Variant, string> = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  accent: 'btn-primary',
  danger: 'btn-danger',
  ghost: 'btn-ghost',
};

/** Classes d'un bouton : aussi utilisables sur un lien (`<Link className={buttonClass()}>`). */
export function buttonClass(variant: Variant = 'primary', size: Size = 'md'): string {
  return `btn ${VARIANTS[variant]}${size === 'sm' ? ' btn-sm' : ''}`;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
};

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...rest
}: ButtonProps) {
  return <button type={type} className={`${buttonClass(variant, size)} ${className}`} {...rest} />;
}

/* ---------- Icone (trace SVG simple, decorative) ---------- */
export function Icon({
  d,
  size = 20,
  className = '',
}: {
  d: string;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path d={d} />
    </svg>
  );
}

export const ICON_PATHS = {
  plus: 'M12 5v14M5 12h14',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  book: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19a2 2 0 012-2h13',
  puzzle:
    'M10 4a2 2 0 114 0v2h4v4h-2a2 2 0 100 4h2v4h-4v-2a2 2 0 10-4 0v2H6v-4h2a2 2 0 100-4H6V6h4z',
  clipboard: 'M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h4',
  shield: 'M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  classes: 'M4 6h16M4 12h16M4 18h10',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4',
  back: 'M19 12H5M11 6l-6 6 6 6',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  pencil: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  play: 'M8 5.5v13l10.5-6.5z',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z',
  file: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h4',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  send: 'M21 3L10 14M21 3l-7 18-4-7-7-4z',
  share:
    'M18 8a3 3 0 100-6 3 3 0 000 6zM6 15a3 3 0 100-6 3 3 0 000 6zM18 22a3 3 0 100-6 3 3 0 000 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4',
  history: 'M3 12a9 9 0 103-6.7M3 4v5h5M12 8v4l3 2',
  target: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 16a4 4 0 100-8 4 4 0 000 8z',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  trophy: 'M8 4h8v5a4 4 0 01-8 0zM8 6H5a3 3 0 003 4M16 6h3a3 3 0 01-3 4M12 13v4M8 21h8M9 17h6',
};

/* ---------- En-tete de page ---------- */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ---------- Carte ---------- */
export function Card({
  children,
  className = '',
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return <div className={`card ${padded ? 'p-5 sm:p-6' : ''} ${className}`}>{children}</div>;
}

/* ---------- Champs ---------- */
interface FieldShellProps {
  label: string;
  hint?: string;
  error?: string;
  id: string;
  children: ReactNode;
}

function FieldShell({ label, hint, error, id, children }: FieldShellProps) {
  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-text">
        {label}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function describedBy(id: string, hint?: string, error?: string): string | undefined {
  const ids = [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ');
  return ids || undefined;
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  error?: string;
};

export function Input({ label, hint, error, ...rest }: InputProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <input
        id={id}
        className="field"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        {...rest}
      />
    </FieldShell>
  );
}

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  hint?: string;
  error?: string;
};

export function Textarea({ label, hint, error, className = '', ...rest }: TextareaProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <textarea
        id={id}
        className={`field ${className}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        {...rest}
      />
    </FieldShell>
  );
}

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  hint?: string;
  error?: string;
};

export function Select({ label, hint, error, children, ...rest }: SelectProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <select
        id={id}
        className="field"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        {...rest}
      >
        {children}
      </select>
    </FieldShell>
  );
}

/* ---------- Badge (statut : icone ou mot, jamais la couleur seule) ---------- */
const BADGES = {
  neutral: 'bg-surface-2 text-body',
  info: 'bg-info-bg text-info',
  success: 'bg-success-bg text-success',
  warning: 'bg-warning-bg text-warning',
  danger: 'bg-danger-bg text-danger',
  reward: 'bg-highlight text-[#3d2f00]',
  accent: 'bg-primary-soft text-primary-soft-fg',
} as const;

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: keyof typeof BADGES;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex min-h-6 items-center gap-1 rounded-full px-2.5 text-[13px] font-semibold ${BADGES[tone]}`}
    >
      {children}
    </span>
  );
}

/* ---------- Barre de progression ---------- */
export function ProgressBar({ value, label }: { value: number; label: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={v}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-2 overflow-hidden rounded-full bg-surface-2 ring-1 ring-inset ring-border"
    >
      <div
        className="h-full rounded-full transition-[width] duration-500"
        style={{ width: `${v}%`, background: 'var(--gradient-primary)' }}
      />
    </div>
  );
}

/* ---------- Alerte ---------- */
export function Alert({
  kind,
  children,
  className = '',
}: {
  kind: 'error' | 'success';
  children: ReactNode;
  className?: string;
}) {
  const style =
    kind === 'error'
      ? 'border-danger bg-danger-bg text-danger'
      : 'border-success bg-success-bg text-success';
  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      className={`mb-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 font-medium ${style} ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        width="20"
        height="20"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="mt-0.5 shrink-0"
      >
        {kind === 'error' ? (
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7.5v5M12 16h.01" />
          </>
        ) : (
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="M8 12.5l2.5 2.5L16 9.5" />
          </>
        )}
      </svg>
      <div>{children}</div>
    </div>
  );
}

/* ---------- Tableau ---------- */
export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
}

export function Table<T>({
  caption,
  columns,
  rows,
  rowKey,
  empty,
}: {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  empty: string;
}) {
  return (
    // Zone défilable : focalisable au clavier quand le tableau dépasse (WCAG 2.1.1).
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <div className="card overflow-x-auto" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full border-collapse text-start">
        <caption className="px-5 pb-3 pt-4 text-start font-display text-lg font-bold text-text">
          {caption}
        </caption>
        <thead>
          <tr className="border-y border-border bg-surface-2">
            {columns.map((c) => (
              <th
                key={c.header}
                scope="col"
                className="whitespace-nowrap px-5 py-2.5 text-start text-xs font-semibold uppercase tracking-wide text-muted"
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="px-5 py-10 text-center text-muted">
                {empty}
              </td>
            </tr>
          )}
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              className="border-b border-border transition-colors last:border-0 hover:bg-surface-2"
            >
              {columns.map((c) => (
                <td key={c.header} className="px-5 py-3 align-middle">
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- Modale (element <dialog> natif : piege de focus et Echap geres) ---------- */
export function Modal({
  open,
  title,
  onClose,
  children,
  large = false,
  closeDisabled = false,
  closeLabel,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  large?: boolean;
  closeDisabled?: boolean;
  closeLabel?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const t = useTranslations('common');

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => {
        if (closeDisabled) event.preventDefault();
      }}
      className={`${large ? 'w-[calc(100%_-_1rem)] max-w-5xl' : 'w-full max-w-lg'} rounded-3xl border border-border bg-surface p-0 text-body shadow-lg`}
    >
      <div className="p-6 sm:p-7">
        <h2 id={titleId} className="mb-5 text-xl">
          {title}
        </h2>
        {children}
        <div className="mt-5 flex justify-end">
          <Button variant="secondary" onClick={onClose} disabled={closeDisabled}>
            {closeLabel ?? t('close')}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

/* ---------- Notifications (region live annoncee par les lecteurs d'ecran) ---------- */
interface Toast {
  id: number;
  kind: 'error' | 'success';
  message: string;
}
const ToastContext = createContext<(kind: Toast['kind'], message: string) => void>(() => undefined);
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);
  const push = useCallback((kind: Toast['kind'], message: string) => {
    const id = ++counter.current;
    setToasts((prev) => [...prev, { id, kind, message }]);
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 6000);
  }, []);

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="fixed bottom-4 end-4 z-50 w-80 max-w-[calc(100vw-2rem)]">
        <div aria-live="polite" role="status">
          {toasts
            .filter((x) => x.kind === 'success')
            .map((x) => (
              <Alert key={x.id} kind="success" className="animate-fade-up shadow-lg">
                {x.message}
              </Alert>
            ))}
        </div>
        <div aria-live="assertive" role="alert">
          {toasts
            .filter((x) => x.kind === 'error')
            .map((x) => (
              <Alert key={x.id} kind="error" className="animate-fade-up shadow-lg">
                {x.message}
              </Alert>
            ))}
        </div>
      </div>
    </ToastContext.Provider>
  );
}
