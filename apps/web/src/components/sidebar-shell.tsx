'use client';

import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Logo } from '@/components/logo';
import { Personnage } from '@/components/personnage';
import { LanguagePills } from '@/components/language-pills';
import { ThemeToggle } from '@/components/theme-toggle';
import { Icon } from '@/components/ui';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth-context';

export interface SideItem {
  href: string;
  label: string;
  icon: string;
  /** Actif seulement sur l'URL exacte (page d'accueil de la section). */
  exact?: boolean;
}
export interface SideLink {
  href: string;
  label: string;
}

export const ICONS = {
  dashboard: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  school: 'M4 21V5l8-2v18M12 9h8v12M7 9h2M7 13h2M7 17h2M15 13h2M15 17h2',
  users: 'M9 11a3 3 0 100-6 3 3 0 000 6zM3 20a6 6 0 0112 0M17 11a3 3 0 100-6M21 20a6 6 0 00-4-5.6',
  student: 'M2 9l10-5 10 5-10 5zM6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5',
  classes: 'M4 6h16M4 12h16M4 18h10',
  book: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19a2 2 0 012-2h13',
  target: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 16a4 4 0 100-8 4 4 0 000 8z',
  puzzle:
    'M10 4a2 2 0 114 0v2h4v4h-2a2 2 0 100 4h2v4h-4v-2a2 2 0 10-4 0v2H6v-4h2a2 2 0 100-4H6V6h4z',
  clipboard: 'M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h4',
  settings:
    'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z',
  chart: 'M4 20h16M7 16v-5M12 16V7M17 16v-8',
  report: 'M7 3h7l5 5v13H7zM14 3v5h5M10 17v-3M13 17v-5M16 17v-2',
  sparkle:
    'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z',
  dot: 'M12 12h.01',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2',
  micro: 'M12 3a3 3 0 013 3v6a3 3 0 01-6 0V6a3 3 0 013-3zM5 11a7 7 0 0014 0M12 18v3M9 21h6',
};

const MENU = 'M4 7h16M4 12h16M4 17h16';
const CLOSE = 'M6 6l12 12M18 6L6 18';
const LOGOUT = 'M9 4H5v16h4M16 8l4 4-4 4M20 12H9';
const PANNEAU = 'M4 5h16v14H4zM9 5v14';
const PREF_MENU_ELEVE = 'ikenas-menu-eleve-replie';
const MenuReplie = createContext(false);

export function useMenuReplie() {
  return useContext(MenuReplie);
}

function isCurrent(pathname: string, i: { href: string; exact?: boolean }) {
  return i.exact ? pathname === i.href : pathname === i.href || pathname.startsWith(`${i.href}/`);
}

function NavLinks({
  items,
  more,
  moreLabel,
  ariaLabel,
  vedette,
}: {
  items: SideItem[];
  more?: SideLink[];
  moreLabel?: string;
  ariaLabel: string;
  vedette?: ReactNode;
}) {
  const pathname = usePathname();
  return (
    <nav aria-label={ariaLabel} className="flex flex-col gap-6">
      <ul className="flex flex-col gap-1">
        {items.map((i) => {
          const current = isCurrent(pathname, i);
          return (
            <li key={i.href}>
              <Link
                href={i.href}
                aria-current={current ? 'page' : undefined}
                className={`group relative flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-[15px] font-medium transition-colors ${
                  current
                    ? 'bg-primary-soft font-semibold text-primary-soft-fg'
                    : 'text-body hover:bg-surface-2 hover:text-text'
                }`}
              >
                {current && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-2 start-0 w-1 rounded-full"
                    style={{ background: 'var(--gradient-primary)' }}
                  />
                )}
                <Icon d={i.icon} className={current ? '' : 'text-muted group-hover:text-text'} />
                {i.label}
              </Link>
            </li>
          );
        })}
      </ul>
      {vedette}
      {more && more.length > 0 && (
        <div>
          <p className="mb-1.5 px-3.5 text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
            {moreLabel}
          </p>
          <ul className="flex flex-col gap-0.5">
            {more.map((m) => {
              const current = isCurrent(pathname, m);
              return (
                <li key={m.href}>
                  <Link
                    href={m.href}
                    aria-current={current ? 'page' : undefined}
                    className={`flex min-h-10 items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors ${
                      current
                        ? 'bg-primary-soft font-semibold text-primary-soft-fg'
                        : 'text-body hover:bg-surface-2 hover:text-text'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 rounded-full ${current ? 'bg-primary' : 'bg-control'}`}
                    />
                    {m.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </nav>
  );
}

function AccountCard() {
  const t = useTranslations('common');
  const roles = useTranslations('roles');
  const { user, logout } = useAuth();
  const router = useRouter();
  if (!user) return null;
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface-2 p-2.5">
      {user.genre ? (
        <Personnage
          genre={user.genre}
          graine={user.id}
          taille={44}
          className="ring-2 ring-surface"
        />
      ) : (
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white"
          style={{ background: 'linear-gradient(135deg, #3b4fd8, #6d28d9)' }}
        >
          {user.prenom[0]}
          {user.nom[0]}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold leading-tight text-text">
          {user.prenom} {user.nom}
        </p>
        <p className="truncate text-xs leading-tight text-muted">{roles(user.role)}</p>
      </div>
      <button
        type="button"
        onClick={async () => {
          await logout();
          router.replace('/login');
        }}
        aria-label={t('logout')}
        title={t('logout')}
        className="btn btn-icon h-10 shrink-0"
      >
        <Icon d={LOGOUT} size={18} className="rtl:-scale-x-100" />
      </button>
    </div>
  );
}

function SidebarFooter() {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <LanguagePills compact />
        <ThemeToggle />
      </div>
      <AccountCard />
    </div>
  );
}

/** Coquille a barre laterale commune a tous les espaces connectes. */
export function SidebarShell({
  homeHref,
  items,
  more,
  moreLabel,
  ariaLabel,
  vedette,
  menuRepliable = false,
  pleineLargeur = false,
  children,
}: {
  homeHref: string;
  items: SideItem[];
  more?: SideLink[];
  moreLabel?: string;
  ariaLabel: string;
  /** Bouton mis en avant sous les entrées principales (ex. consommation IA). */
  vedette?: ReactNode;
  menuRepliable?: boolean;
  pleineLargeur?: boolean;
  children: ReactNode;
}) {
  const t = useTranslations('common');
  const nav = useTranslations('nav');
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [replie, setReplie] = useState(false);
  const menuReplie = menuRepliable && replie;

  // Referme le menu mobile apres navigation.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!menuRepliable) return;
    try {
      setReplie(sessionStorage.getItem(PREF_MENU_ELEVE) === '1');
    } catch {
      // Le menu reste utilisable lorsque le stockage est désactivé.
    }
  }, [menuRepliable]);

  function basculerMenu() {
    const suivant = !menuReplie;
    setReplie(suivant);
    try {
      sessionStorage.setItem(PREF_MENU_ELEVE, suivant ? '1' : '0');
    } catch {
      // Le choix reste actif sur la page courante.
    }
  }

  return (
    <div className="flex min-h-dvh">
      <aside
        id="desktop-nav"
        className={`sticky top-0 hidden h-dvh w-[268px] shrink-0 flex-col gap-8 overflow-y-auto border-e border-border bg-surface px-4 py-6 ${menuReplie ? '' : 'lg:flex'}`}
      >
        <Link href={homeHref} aria-label={t('appName')} className="w-fit rounded-xl px-2">
          <Logo size={36} textClass="text-text" />
        </Link>
        <NavLinks
          items={items}
          more={more}
          moreLabel={moreLabel}
          ariaLabel={ariaLabel}
          vedette={vedette}
        />
        <div className="mt-auto">
          <SidebarFooter />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-surface lg:hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <Link href={homeHref} aria-label={t('appName')} className="rounded-xl">
              <Logo size={32} textClass="text-text" />
            </Link>
            <button
              type="button"
              aria-expanded={open}
              aria-controls="mobile-nav"
              aria-label={t('menu')}
              onClick={() => setOpen((v) => !v)}
              className="btn btn-icon h-11 w-11"
            >
              <Icon d={open ? CLOSE : MENU} />
            </button>
          </div>
          <div
            id="mobile-nav"
            hidden={!open}
            className="max-h-[calc(100dvh-4.5rem)] overflow-y-auto border-t border-border px-4 pb-4 pt-3"
          >
            <NavLinks
              items={items}
              more={more}
              moreLabel={moreLabel}
              ariaLabel={ariaLabel}
              vedette={vedette}
            />
            <div className="mt-6">
              <SidebarFooter />
            </div>
          </div>
        </header>
        {menuRepliable && (
          <div className="sticky top-0 z-20 hidden border-b border-border bg-surface px-4 py-1.5 lg:block">
            <button
              type="button"
              aria-expanded={!menuReplie}
              aria-controls="desktop-nav"
              className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2.5 text-sm font-semibold text-body hover:bg-surface-2 hover:text-text"
              onClick={basculerMenu}
            >
              <Icon d={PANNEAU} size={20} className="rtl:-scale-x-100" />
              {nav(menuReplie ? 'showMenu' : 'hideMenu')}
            </button>
          </div>
        )}
        <main
          id="main-content"
          tabIndex={-1}
          className={`mx-auto w-full max-w-6xl flex-1 animate-fade-up px-4 py-6 outline-none sm:px-8 lg:px-10 ${menuRepliable ? 'lg:py-6' : 'lg:py-10'} ${pleineLargeur || menuReplie ? 'lg:max-w-none' : ''}`}
        >
          <MenuReplie.Provider value={menuReplie}>{children}</MenuReplie.Provider>
        </main>
      </div>
    </div>
  );
}
