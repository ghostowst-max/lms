'use client';

import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { Badge, buttonClass, Icon, ICON_PATHS, PageHeader, Table } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth-context';
import { useLoad } from '@/lib/use-load';

interface DevoirRow {
  id: string;
  titre: string;
  ouvreLe: string;
  fermeLe: string;
  nbExercices: number;
  totalPoints: number;
}

const fmt = (iso: string, locale: string) =>
  new Date(iso).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' });

/** Etat indicatif d'apres l'heure locale (l'acces reel est juge par le serveur, a son heure). */
function etat(r: DevoirRow): 'open' | 'upcoming' | 'closed' {
  const now = Date.now();
  if (now < new Date(r.ouvreLe).getTime()) return 'upcoming';
  return now > new Date(r.fermeLe).getTime() ? 'closed' : 'open';
}
const TON_ETAT = { open: 'success', upcoming: 'info', closed: 'neutral' } as const;

/** Couleurs de l'espace élève par état (pastille, ombre, étiquette). */
const COULEUR_ETAT = {
  open: { fond: 'linear-gradient(135deg, #34c759, #0f9d58)', ombre: '#0b6b3c', ton: 'success' },
  upcoming: { fond: 'linear-gradient(135deg, #5aa7ff, #1479d6)', ombre: '#0b4f94', ton: 'info' },
  closed: { fond: 'linear-gradient(135deg, #b9b0c9, #8a80a0)', ombre: '#5f5775', ton: 'neutral' },
} as const;

/** Élève (primaire) : ses devoirs en cartes, rangés par « à faire », « bientôt », « terminés ». */
function DevoirsEleve({ data, locale }: { data: DevoirRow[] | null; locale: string }) {
  const t = useTranslations('devoirs');
  const e = useTranslations('enfant');
  const groupes = (['open', 'upcoming', 'closed'] as const).map((k) => ({
    k,
    titre: { open: e('hwNow'), upcoming: e('hwSoon'), closed: e('hwDone') }[k],
    liste: (data ?? []).filter((r) => etat(r) === k),
  }));
  return (
    <AppShell>
      <header className="mb-8">
        <h1 className="text-[clamp(1.9rem,4vw,2.6rem)]">
          <span className="surligne">{t('myTitle')}</span>
        </h1>
      </header>
      {data && data.length === 0 && (
        <p className="card flex items-center gap-4 p-6 text-lg font-semibold">
          <span
            aria-hidden="true"
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white"
            style={{
              background: COULEUR_ETAT.open.fond,
              boxShadow: `0 4px 0 ${COULEUR_ETAT.open.ombre}`,
            }}
          >
            <Icon d={ICON_PATHS.check} size={28} />
          </span>
          {e('hwNone')}
        </p>
      )}
      <div className="flex flex-col gap-10">
        {groupes
          .filter((g) => g.liste.length > 0)
          .map((g) => (
            <section key={g.k} aria-labelledby={`hw-${g.k}`} className="flex flex-col gap-4">
              <h2 id={`hw-${g.k}`} className="flex items-center gap-3 text-2xl">
                {g.titre}
                <span className="rounded-full bg-surface-2 px-3 py-0.5 text-base font-bold text-body">
                  {g.liste.length}
                </span>
              </h2>
              <ul className="grid gap-4 md:grid-cols-2">
                {g.liste.map((r) => {
                  const c = COULEUR_ETAT[g.k];
                  const date =
                    g.k === 'open'
                      ? e('hwDue', { date: fmt(r.fermeLe, locale) })
                      : g.k === 'upcoming'
                        ? e('hwOpens', { date: fmt(r.ouvreLe, locale) })
                        : e('hwClosed', { date: fmt(r.fermeLe, locale) });
                  return (
                    <li key={r.id}>
                      <Link
                        href={`/devoirs/${r.id}`}
                        className="card card-hover flex h-full items-center gap-4 p-5"
                      >
                        <span
                          aria-hidden="true"
                          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-white"
                          style={{ background: c.fond, boxShadow: `0 4px 0 ${c.ombre}` }}
                        >
                          <Icon
                            d={g.k === 'closed' ? ICON_PATHS.check : ICON_PATHS.clipboard}
                            size={30}
                          />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="font-display text-xl font-semibold leading-snug text-text">
                            {r.titre}
                          </span>
                          <span className="font-bold text-body">{date}</span>
                          <span className="text-sm text-muted">
                            {e('hwCount', { n: r.nbExercices, points: r.totalPoints })}
                          </span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-2">
                          <Badge tone={c.ton}>{t(`state.${g.k}`)}</Badge>
                          <Icon
                            d={ICON_PATHS.arrow}
                            size={24}
                            className="text-primary rtl:-scale-x-100"
                          />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
      </div>
    </AppShell>
  );
}

function Content() {
  const t = useTranslations('devoirs');
  const { user } = useAuth();
  const { data } = useLoad<DevoirRow[]>('/devoirs');
  const peutCreer = user?.role === 'ENSEIGNANT' || user?.role === 'ADMINISTRATEUR';
  const locale = typeof document !== 'undefined' ? document.documentElement.lang || 'fr' : 'fr';
  if (user?.role === 'ELEVE') return <DevoirsEleve data={data} locale={locale} />;

  return (
    <AppShell>
      <PageHeader
        title={t('title')}
        actions={
          peutCreer && (
            <Link href="/devoirs/nouveau" className={buttonClass()}>
              <Icon d={ICON_PATHS.plus} size={18} />
              {t('new')}
            </Link>
          )
        }
      />
      <div>
        <Table
          caption={t('tableCaption')}
          empty={t('empty')}
          rows={data ?? []}
          rowKey={(r) => r.id}
          columns={[
            {
              header: t('fields.title'),
              cell: (r) => (
                <Link
                  href={`/devoirs/${r.id}`}
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                >
                  {r.titre}
                </Link>
              ),
            },
            {
              header: t('status'),
              cell: (r) => <Badge tone={TON_ETAT[etat(r)]}>{t(`state.${etat(r)}`)}</Badge>,
            },
            { header: t('fields.opens'), cell: (r) => fmt(r.ouvreLe, locale) },
            { header: t('fields.closes'), cell: (r) => fmt(r.fermeLe, locale) },
            { header: t('fields.exercises'), cell: (r) => r.nbExercices },
            { header: t('fields.points'), cell: (r) => r.totalPoints },
          ]}
        />
      </div>
    </AppShell>
  );
}

export default function DevoirsPage() {
  return (
    <RequireAuth roles={['ELEVE', 'ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <Content />
    </RequireAuth>
  );
}
