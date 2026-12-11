'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Badge, Table } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth-context';
import { useLoad } from '@/lib/use-load';

interface Stats {
  ecoles: number;
  utilisateurs: number;
  actifs: number;
  parRole: Record<string, number>;
  recents: { id: string; action: string; createdAt: string; etablissement: string | null }[];
}
interface Etab {
  id: string;
  nom: string;
  slug: string;
  _count: { utilisateurs: number };
}

const ICONS = {
  school: 'M4 21V5l8-2v18M12 9h8v12M7 9h2M7 13h2M7 17h2M15 13h2M15 17h2',
  users: 'M9 11a3 3 0 100-6 3 3 0 000 6zM3 20a6 6 0 0112 0M17 11a3 3 0 100-6M21 20a6 6 0 00-4-5.6',
  check: 'M12 21a9 9 0 100-18 9 9 0 000 18zM8 12l3 3 5-6',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
};

function Kpi({
  label,
  value,
  icon,
  tint,
}: {
  label: string;
  value: number | string;
  icon: string;
  tint: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-[22px] border border-border bg-surface p-5 shadow-card">
      <span
        aria-hidden="true"
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-card"
        style={{ background: tint }}
      >
        <svg
          viewBox="0 0 24 24"
          width="24"
          height="24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={icon} />
        </svg>
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-muted">{label}</p>
        <p
          className="text-[34px] font-extrabold leading-none tabular-nums text-text"
          style={{ fontFamily: 'var(--font-bricolage), sans-serif' }}
        >
          {value}
        </p>
      </div>
    </div>
  );
}

function Card({ title, id, children }: { title: string; id: string; children: React.ReactNode }) {
  return (
    <section
      aria-labelledby={id}
      className="rounded-[22px] border border-border bg-surface p-6 shadow-card"
    >
      <h2 id={id} className="mb-4 text-xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function SuperAdminDashboard() {
  const t = useTranslations('superAdmin');
  const c = useTranslations('common');
  const roles = useTranslations('roles');
  const locale = useLocale();
  const { user } = useAuth();
  const stats = useLoad<Stats>('/super-admin/stats');
  const etabs = useLoad<Etab[]>('/super-admin/etablissements');
  const s = stats.data;
  const maxRole = Math.max(1, ...Object.values(s?.parRole ?? {}));

  return (
    <div className="space-y-8">
      <header className="hero px-6 py-8 sm:px-10">
        <svg
          viewBox="0 0 700 300"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          className="absolute inset-0 h-full w-full"
        >
          <circle cx="620" cy="40" r="170" fill="var(--hero-blob-1)" />
          <circle cx="40" cy="260" r="120" fill="var(--hero-blob-2)" />
          <circle cx="420" cy="170" r="150" fill="var(--color-surface)" fillOpacity=".45" />
          <circle
            cx="40"
            cy="260"
            r="80"
            fill="none"
            stroke="var(--color-accent)"
            strokeOpacity=".35"
            strokeWidth="2"
          />
        </svg>
        <div className="relative flex items-center justify-between gap-6">
          <div className="flex max-w-xl flex-col gap-4">
            <span className="w-fit rounded-full bg-surface px-3 py-1 text-sm font-semibold text-primary-soft-fg shadow-card">
              {user ? roles(user.role) : ''}
            </span>
            <h1 className="text-[clamp(30px,4vw,44px)] leading-[1.05] text-text">
              {t('hello')} <span className="text-gradient">{user?.prenom}</span>
            </h1>
            <p className="text-lg text-body">{t('intro')}</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/super-admin/utilisateurs" className="btn btn-primary min-h-12 px-5">
                {t('addAdmin')}
              </Link>
              <Link href="/super-admin/ecoles" className="btn btn-secondary min-h-12 px-5">
                {t('addEtab')}
              </Link>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/login-hero.webp"
            alt=""
            width={1120}
            height={952}
            className="hidden h-auto max-h-[230px] w-auto shrink-0 object-contain md:block"
          />
        </div>
      </header>

      <section aria-label={t('kpis')} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label={t('kpiSchools')}
          value={s?.ecoles ?? '–'}
          icon={ICONS.school}
          tint="linear-gradient(135deg, #3b4fd8, #6d28d9)"
        />
        <Kpi
          label={t('kpiUsers')}
          value={s?.utilisateurs ?? '–'}
          icon={ICONS.users}
          tint="linear-gradient(135deg, #8b5cf6, #d946ef)"
        />
        <Kpi
          label={t('kpiActive')}
          value={s?.actifs ?? '–'}
          icon={ICONS.check}
          tint="linear-gradient(135deg, #0ea5e9, #3b4fd8)"
        />
        <Kpi
          label={t('kpiAdmins')}
          value={s?.parRole['ADMINISTRATEUR'] ?? 0}
          icon={ICONS.shield}
          tint="linear-gradient(135deg, #0d9488, #0284c7)"
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card id="sa-roles" title={t('byRole')}>
          <ul className="space-y-4">
            {Object.entries(s?.parRole ?? {}).map(([role, n]) => (
              <li key={role}>
                <div className="mb-1.5 flex justify-between text-sm">
                  <span>{roles(role)}</span>
                  <span className="font-semibold tabular-nums text-text">{n}</span>
                </div>
                <div
                  role="progressbar"
                  aria-label={roles(role)}
                  aria-valuenow={n}
                  aria-valuemin={0}
                  aria-valuemax={maxRole}
                  className="h-2.5 overflow-hidden rounded-full bg-surface-2"
                >
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${(n / maxRole) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card id="sa-recent" title={t('recent')}>
          {s && s.recents.length === 0 ? (
            <p>{t('recentEmpty')}</p>
          ) : (
            <ul className="space-y-3">
              {(s?.recents ?? []).map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-2">
                  <Badge tone="accent">{t(`actions.${r.action}`)}</Badge>
                  <span>{r.etablissement}</span>
                  <span className="ms-auto text-sm text-muted">
                    {new Date(r.createdAt).toLocaleString(locale)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <section aria-labelledby="sa-schools">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="sa-schools" className="text-xl">
            {t('nav.schools')}
          </h2>
          <Link href="/super-admin/ecoles" className="font-semibold text-primary underline">
            {t('manage')}
          </Link>
        </div>
        <Table
          caption={t('nav.schools')}
          empty={c('empty')}
          rows={(etabs.data ?? []).filter((e) => e.slug !== 'plateforme-ikenas')}
          rowKey={(r) => r.id}
          columns={[
            { header: c('name'), cell: (r) => r.nom },
            { header: t('etabCode'), cell: (r) => r.slug },
            { header: t('accounts'), cell: (r) => r._count.utilisateurs },
          ]}
        />
      </section>
    </div>
  );
}
