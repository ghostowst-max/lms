'use client';

import { useTranslations } from 'next-intl';
import { Mascot } from './mascot';
import { Badge, Icon, ICON_PATHS } from './ui';
import { Link } from '@/i18n/navigation';
import type { DetailDevoir } from '@/lib/devoirs';

export function DevoirEleve({ d, studio }: { d: DetailDevoir; studio?: string }) {
  return (
    <>
      <EnTeteEleve d={d} />
      <VueEleve d={d} studio={studio} />
    </>
  );
}

/** Teinte du badge selon le resultat d'un exercice (le libelle reste ecrit). */
const TON_RESULTAT: Record<string, 'success' | 'warning' | 'danger' | 'info'> = {
  CORRECT: 'success',
  PARTIEL: 'warning',
  INCORRECT: 'danger',
  EN_ATTENTE: 'info',
};

/** Pastille de chaque exercice selon son résultat (couleur + ombre « en relief »). */
const PASTILLE: Record<string, { fond: string; ombre: string }> = {
  CORRECT: { fond: '#16a34a', ombre: '#0f6b31' },
  PARTIEL: { fond: '#ffb703', ombre: '#b26a00' },
  INCORRECT: { fond: '#e5484d', ombre: '#9b1c20' },
  EN_ATTENTE: { fond: '#1479d6', ombre: '#0b4f94' },
  NON_RENDU: { fond: 'var(--color-primary)', ombre: 'var(--relief-primary, #4b0fa8)' },
};

/** En-tête élève : titre et consigne de l'enseignant dans une bulle, à côté de la mascotte. */
function EnTeteEleve({ d }: { d: DetailDevoir }) {
  const e = useTranslations('enfant');
  const c = useTranslations('common');
  const points = d.items.reduce((s, i) => s + i.points, 0);
  return (
    <header className="mb-8 flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <h1 className="text-[clamp(1.8rem,3.6vw,2.6rem)] leading-tight">{d.titre}</h1>
        <p className="flex flex-wrap gap-2">
          <span className="rounded-full bg-primary-soft px-3 py-0.5 text-sm font-bold text-primary-soft-fg">
            {e('hwCount', { n: d.items.length, points })}
          </span>
        </p>
      </div>
      {d.consigne && (
        <div className="flex items-end gap-3">
          <span className="hidden shrink-0 sm:block">
            <Mascot size={72} mood="cheer" label={c('mascotAlt')} />
          </span>
          <div
            className="card relative flex-1 p-5"
            style={{ background: '#fff9db', borderColor: '#f5d76e' }}
          >
            <p className="mb-1 text-sm font-bold uppercase tracking-wide text-[#7a5b00]">
              {e('hwTeacher')}
            </p>
            <p className="whitespace-pre-wrap text-lg text-[#2b2140]">{d.consigne}</p>
          </div>
        </div>
      )}
    </header>
  );
}

function VueEleve({ d, studio }: { d: DetailDevoir; studio?: string }) {
  const t = useTranslations('devoirs');
  const e = useTranslations('enfant');
  const x = useTranslations('exercices.player');
  const r = d.mesResultats;
  const pct = r && r.sur > 0 ? Math.round((r.total / r.sur) * 100) : 0;
  return (
    <div className="flex flex-col gap-8">
      {r && (
        <section
          aria-labelledby="mon-score"
          className="card flex flex-wrap items-center gap-5 p-5 sm:p-6"
          style={{ background: '#fff4c2', borderColor: '#f5d76e' }}
        >
          <span
            aria-hidden="true"
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-white"
            style={{
              background: 'linear-gradient(135deg, #ffb703, #fb6f24)',
              boxShadow: '0 4px 0 #c2410c',
            }}
          >
            <Icon d={ICON_PATHS.trophy} size={30} />
          </span>
          <div className="flex min-w-[12rem] flex-1 flex-col gap-2">
            <h2 id="mon-score" className="text-sm font-bold uppercase tracking-wide text-[#7a5b00]">
              {e('hwScore')}
            </h2>
            <p className="font-display text-3xl font-semibold text-[#24164a]" data-testid="ma-note">
              {t('myGrade', { total: r.total, sur: r.sur })}
              {r.enAttente ? ` — ${t('pendingGrading')}` : ''}
            </p>
            <span aria-hidden="true" className="jauge block max-w-md">
              <span style={{ width: `${pct}%`, background: '#fb6f24' }} />
            </span>
            {r.enAttente && <p className="text-[#4a3b1a]">{e('hwPending')}</p>}
          </div>
        </section>
      )}

      <section aria-labelledby="exos" className="flex flex-col gap-4">
        <h2 id="exos" className="text-2xl">
          <span className="surligne">{e('hwExercises')}</span>
        </h2>
        {!d.ouvert && <p className="font-semibold text-muted">{e('hwClosedHint')}</p>}
        <ol className="flex flex-col gap-3" aria-label={t('exercisesCaption')}>
          {d.items.map((i, n) => {
            const l = r?.details.find((y) => y.exerciceId === i.exerciceId);
            const statut = l?.statut ?? 'NON_RENDU';
            const p = PASTILLE[statut] ?? PASTILLE['NON_RENDU']!;
            const fait = statut === 'CORRECT';
            // Essais épuisés (ex. QCM de l'IA à un seul essai) : plus de lien vers le lecteur.
            const epuise = i.tentativesMax != null && (l?.tentatives ?? 0) >= i.tentativesMax;
            const jouable = d.ouvert && !epuise;
            return (
              <li
                key={i.exerciceId}
                className="relative flex min-h-20 items-center gap-4 rounded-2xl border-2 border-border bg-surface px-4 py-3 shadow-[0_3px_0_var(--relief)] transition-transform focus-within:-translate-y-0.5 hover:-translate-y-0.5 hover:border-primary"
              >
                <span
                  aria-hidden="true"
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-display text-xl font-bold text-white"
                  style={{ background: p.fond, boxShadow: `0 3px 0 ${p.ombre}` }}
                >
                  {fait ? <Icon d={ICON_PATHS.check} size={24} /> : n + 1}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2 text-sm font-bold text-muted">
                    {e('hwExercise', { n: n + 1 })}
                    <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs text-body">
                      {e('hwPoints', { n: i.points })}
                    </span>
                    {statut === 'NON_RENDU' ? (
                      <Badge>{t('notDone')}</Badge>
                    ) : (
                      <Badge tone={TON_RESULTAT[statut] ?? 'neutral'}>
                        {x(`result.${statut}`)}
                      </Badge>
                    )}
                  </span>
                  {jouable ? (
                    // Lien « étiré » : toute la ligne est cliquable, son nom reste le titre.
                    <Link
                      href={
                        studio === undefined
                          ? `/exercices/${i.exerciceId}/jouer?devoirId=${d.id}`
                          : `/devoirs/${d.id}/studio/exercices/${i.exerciceId}${studio}`
                      }
                      className="font-display text-lg font-semibold text-text after:absolute after:inset-0 after:rounded-2xl after:content-['']"
                    >
                      {i.titre}
                    </Link>
                  ) : (
                    <span className="font-display text-lg font-semibold text-text">{i.titre}</span>
                  )}
                  {epuise && d.ouvert && (
                    <span className="text-sm font-semibold text-muted">{e('hwNoMoreTries')}</span>
                  )}
                  {l?.commentaire && <span className="text-sm text-body">« {l.commentaire} »</span>}
                </span>
                {jouable && (
                  <span
                    aria-hidden="true"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-white shadow-[0_3px_0_var(--relief-primary,#4b0fa8)]"
                  >
                    <Icon d={ICON_PATHS.play} size={20} />
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
