'use client';

import { useTranslations } from 'next-intl';
import { Alert, Icon, ICON_PATHS } from './ui';
import { EnTeteMatiere, Jauge, styleMatiere } from './enfant';
import { JeuxCours } from './jeux';
import { ArbreEleve } from './lecon-reader';
import { Link } from '@/i18n/navigation';
import { useLoad } from '@/lib/use-load';

type Etat = 'fait' | 'enCours' | 'aFaire';

/** Plan d'un cours publié pour l'élève (espace primaire) : bandeau illustré, progression, leçons. */
export function CoursEleve({ id }: { id: string }) {
  const t = useTranslations('cours.reader');
  const e = useTranslations('enfant');
  const c = useTranslations('common');
  const { data, error } = useLoad<
    ArbreEleve & { matiere?: string; matiereCode?: string; niveau?: string }
  >(`/cours/${id}/lecture`);
  if (error) return <Alert kind="error">{t('notFound')}</Alert>;
  if (!data) return <p role="status">{c('loading')}</p>;

  const s = styleMatiere(data.matiereCode, data.matiere);
  const plat = data.modules.flatMap((m) => m.chapitres.flatMap((ch) => ch.lecons));
  const faites = plat.filter((l) => l.termine).length;
  const reprise = plat.find((l) => l.id === data.reprise);
  const pourcent = plat.length === 0 ? 0 : Math.round((faites / plat.length) * 100);
  let numero = 0;

  return (
    <div className="flex flex-col gap-8">
      <header className="card overflow-hidden">
        <EnTeteMatiere style={s} className="h-32 sm:h-40" />
        <div className="flex flex-col gap-4 p-6 sm:p-8">
          <span className="flex flex-wrap gap-2">
            {data.matiere && (
              <span className="rounded-full bg-primary-soft px-3 py-0.5 text-sm font-bold text-primary-soft-fg">
                {data.matiere}
              </span>
            )}
            {data.niveau && (
              <span className="rounded-full bg-surface-2 px-3 py-0.5 text-sm font-bold text-body">
                {e('level', { level: data.niveau })}
              </span>
            )}
          </span>
          <h1 className="text-[clamp(1.8rem,3.6vw,2.6rem)] leading-tight">{data.titre}</h1>
          {data.description && <p className="max-w-2xl text-lg text-body">{data.description}</p>}
          <div className={`flex max-w-lg flex-col gap-2 ${plat.length === 0 ? 'hidden' : ''}`}>
            <Jauge pct={pourcent} couleur={s.jauge} />
            <p className="font-bold text-text" data-testid="avancement">
              {t('progress', { done: faites, total: plat.length })}
            </p>
            <p className="text-muted">
              {faites === 0
                ? e('stepsStart')
                : e('stepsDone', { done: faites, total: plat.length })}
            </p>
          </div>
          {reprise && (
            <p>
              <Link href={`/cours/${id}/lecons/${reprise.id}`} className="btn btn-primary text-lg">
                <Icon d={ICON_PATHS.play} size={20} />
                {faites === 0 && reprise.position === 0
                  ? t('start')
                  : t('resume', { title: reprise.titre })}
              </Link>
            </p>
          )}
        </div>
      </header>

      <JeuxCours coursId={id} editable={false} />

      <nav aria-label={t('outline')} className="flex flex-col gap-8">
        {data.modules.map((m) => (
          <section key={m.id} className="flex flex-col gap-4">
            <h2 className="w-fit text-2xl sm:text-3xl">
              <span className="surligne">{m.titre}</span>
            </h2>
            {m.chapitres.map((ch) => (
              <div key={ch.id} className="card p-5 sm:p-6">
                <h3 className="mb-4 text-xl text-text">{ch.titre}</h3>
                <ul className="flex flex-col gap-3">
                  {ch.lecons.map((l) => {
                    numero += 1;
                    const etat: Etat = l.termine
                      ? 'fait'
                      : l.position > 0.02
                        ? 'enCours'
                        : 'aFaire';
                    const pastille = {
                      fait: { bg: '#16a34a', ombre: '#0f6b31' },
                      enCours: { bg: '#ffb703', ombre: '#b26a00' },
                      aFaire: { bg: s.jauge, ombre: 'rgba(0,0,0,0.28)' },
                    }[etat];
                    return (
                      <li key={l.id}>
                        <Link
                          href={`/cours/${id}/lecons/${l.id}`}
                          className="group flex min-h-16 items-center gap-4 rounded-2xl border-2 border-border bg-surface px-3 py-2.5 shadow-[0_3px_0_var(--relief)] transition-transform hover:-translate-y-0.5 hover:border-primary"
                        >
                          <span
                            aria-hidden="true"
                            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-display text-xl font-bold text-white"
                            style={{
                              background: pastille.bg,
                              boxShadow: `0 3px 0 ${pastille.ombre}`,
                            }}
                          >
                            {etat === 'fait' ? <Icon d={ICON_PATHS.check} size={24} /> : numero}
                          </span>
                          <span className="flex min-w-0 flex-1 flex-col">
                            <span className="flex flex-wrap items-center gap-2 text-sm font-bold text-muted">
                              {e('lesson', { n: numero })}
                              <Statut etat={etat} />
                            </span>
                            <span className="font-display text-lg font-semibold text-text">
                              {l.titre}
                            </span>
                          </span>
                          <Icon
                            d={ICON_PATHS.arrow}
                            size={22}
                            className="shrink-0 text-primary transition-transform group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1"
                          />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </section>
        ))}
      </nav>
    </div>
  );
}

/** Étiquette d'état d'une leçon (écrite en toutes lettres). */
function Statut({ etat }: { etat: Etat }) {
  const t = useTranslations('cours.reader');
  const e = useTranslations('enfant');
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
        etat === 'fait'
          ? 'bg-success-bg text-success'
          : etat === 'enCours'
            ? 'bg-warning-bg text-warning'
            : 'bg-surface-2 text-body'
      }`}
    >
      {etat === 'fait' ? t('lessonDone') : etat === 'enCours' ? t('inProgress') : e('todo')}
    </span>
  );
}
