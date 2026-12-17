'use client';

import { CSSProperties, Suspense, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { CatalogueDevoirs } from '@/components/catalogue-devoirs';
import { Icon, ICON_PATHS } from '@/components/ui';
import { type DevoirResume, etatDevoir } from '@/lib/devoirs';
import { Link } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth-context';
import { useLoad } from '@/lib/use-load';

/** Nombre de devoirs affichés avant « Voir plus ». */
const PAGE = 6;
const ETATS = ['open', 'upcoming', 'closed'] as const;
type Etat = (typeof ETATS)[number];
const NEON: Record<Etat, string> = {
  open: 'var(--color-success)',
  upcoming: 'var(--color-info)',
  closed: 'var(--color-muted)',
};

/** Élève : filtres « à faire / bientôt / terminés », puis une ligne par devoir. */
function DevoirsEleve({ data, locale }: { data: DevoirResume[] | null; locale: string }) {
  const t = useTranslations('devoirs');
  const e = useTranslations('enfant');
  const [filtre, setFiltre] = useState<Etat | null>(null);
  const [visibles, setVisibles] = useState(PAGE);
  const tous = data ?? [];
  const titres = { open: e('hwNow'), upcoming: e('hwSoon'), closed: e('hwDone') };
  // Sans choix : le premier groupe qui contient des devoirs (« à faire » d'abord).
  const actif = filtre ?? ETATS.find((k) => tous.some((r) => etatDevoir(r) === k)) ?? 'open';
  // Le plus urgent d'abord ; pour les terminés, le plus récent d'abord.
  const date = (r: DevoirResume) => Date.parse(actif === 'upcoming' ? r.ouvreLe : r.fermeLe);
  const liste = tous
    .filter((r) => etatDevoir(r) === actif)
    .sort((x, y) => (actif === 'closed' ? date(y) - date(x) : date(x) - date(y)));

  return (
    <AppShell>
      <div
        className="radar flex flex-col gap-5 rounded-[2rem] p-3 sm:p-5"
        style={{ '--neon': NEON[actif] } as CSSProperties}
      >
        <header className="radar-verre flex flex-col gap-4 p-5 sm:p-6">
          <div>
            <h1 className="radar-titre text-[clamp(1.9rem,3.6vw,2.6rem)] leading-tight">
              {t('myTitle')}
            </h1>
            <p className="text-muted">{e('homeworkHint')}</p>
          </div>
          {tous.length > 0 && (
            <div role="group" aria-label={e('hwFilter')} className="grid gap-3 sm:grid-cols-3">
              {ETATS.map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={actif === k}
                  onClick={() => {
                    setFiltre(k);
                    setVisibles(PAGE);
                  }}
                  className="radar-compteur"
                  style={{ '--neon': NEON[k] } as CSSProperties}
                >
                  <span className="font-display text-3xl font-bold" style={{ color: NEON[k] }}>
                    {tous.filter((r) => etatDevoir(r) === k).length}
                  </span>
                  <span className="text-sm font-semibold text-text">{titres[k]}</span>
                </button>
              ))}
            </div>
          )}
        </header>

        {data && data.length === 0 && (
          <p className="radar-verre p-6 text-lg font-semibold">{e('hwNone')}</p>
        )}
        {tous.length > 0 && (
          <section aria-labelledby="groupe-devoirs">
            <h2 id="groupe-devoirs" className="mb-3 text-xl">
              {titres[actif]}
            </h2>
            {liste.length === 0 && <p className="text-muted">{e('hwEmpty')}</p>}
            <ul className="flex flex-col gap-2">
              {liste.slice(0, visibles).map((r) => {
                const jour = new Date(actif === 'upcoming' ? r.ouvreLe : r.fermeLe);
                const quand = jour.toLocaleString(locale, {
                  dateStyle: 'short',
                  timeStyle: 'short',
                });
                return (
                  <li key={r.id}>
                    <Link
                      href={`/devoirs/${r.id}`}
                      className="radar-carte flex items-center gap-4 p-3"
                    >
                      <span
                        aria-hidden="true"
                        className="flex size-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-surface-2 leading-none"
                        style={{ color: NEON[actif] }}
                      >
                        <span className="font-display text-2xl font-bold">
                          {jour.toLocaleDateString(locale, { day: 'numeric' })}
                        </span>
                        <span className="mt-0.5 text-xs font-bold uppercase">
                          {jour.toLocaleDateString(locale, { month: 'short' })}
                        </span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block break-words font-display text-lg font-semibold leading-snug text-text">
                          {r.titre}
                        </span>
                        <span className="block text-sm text-muted">
                          {r.matiere.nom} ·{' '}
                          {e('hwCount', { n: r.nbExercices, points: r.totalPoints })}
                        </span>
                        <span className="block text-sm font-semibold text-body">
                          {actif === 'open'
                            ? e('hwDue', { date: quand })
                            : actif === 'upcoming'
                              ? e('hwOpens', { date: quand })
                              : e('hwClosed', { date: quand })}
                        </span>
                      </span>
                      {actif === 'open' && (
                        <span className="hidden shrink-0 rounded-full bg-success-bg px-3 py-1 text-sm font-bold text-success sm:inline">
                          {e('hwDaysLeft', {
                            n: Math.floor((jour.getTime() - Date.now()) / 86_400_000),
                          })}
                        </span>
                      )}
                      <span className="reco-fleche" aria-hidden="true">
                        <Icon d={ICON_PATHS.arrow} size={18} />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            {liste.length > visibles && (
              <div className="mt-3 flex justify-center">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setVisibles((v) => v + PAGE)}
                >
                  {e('hwMore', { n: liste.length - visibles })}
                </button>
              </div>
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
}

function Content() {
  const c = useTranslations('common');
  const locale = useLocale();
  const { user } = useAuth();
  const eleve = user?.role === 'ELEVE';
  const { data } = useLoad<DevoirResume[]>(eleve ? '/devoirs' : null);
  if (eleve) return <DevoirsEleve data={data} locale={locale} />;

  return (
    <AppShell>
      <Suspense fallback={<p role="status">{c('loading')}</p>}>
        <CatalogueDevoirs
          peutCreer={user?.role === 'ENSEIGNANT' || user?.role === 'ADMINISTRATEUR'}
        />
      </Suspense>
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
