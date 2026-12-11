'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Alert, Icon, ICON_PATHS } from './ui';
import { IconeUnite, sansNumero, UniteArbre } from './courseware';
import { Jauge, PhotoCours, styleMatiere } from './enfant';
import { JeuxCours } from './jeux';
import { ArbreEleve } from './lecon-reader';
import { Link } from '@/i18n/navigation';
import { CoursVerrouille } from '@/components/parcours';
import { useLoad } from '@/lib/use-load';

type Etat = 'fait' | 'enCours' | 'aFaire';
const etatDe = (l: UniteArbre): Etat =>
  l.termine ? 'fait' : l.position > 0.02 ? 'enCours' : 'aFaire';

/**
 * Plan d'un cours publié pour l'élève, façon Open edX : bandeau, progression, puis le plan en
 * accordéons — Section > Sous-section > Unités (icône du type, état, « Reprendre ici »).
 */
export function CoursEleve({ id, studio = false }: { id: string; studio?: boolean }) {
  const coursPath = `/cours/${id}${studio ? '/studio' : ''}`;
  const st = useTranslations('cours.studio');
  const t = useTranslations('cours.reader');
  const types = useTranslations('cours.reader.types');
  const e = useTranslations('enfant');
  const c = useTranslations('common');
  const { data, error, status } = useLoad<ArbreEleve>(studio ? coursPath : `${coursPath}/lecture`);
  const [ouvertes, setOuvertes] = useState<Set<string>>(new Set());

  // Ouvre par défaut la section qui contient l'unité à reprendre.
  useEffect(() => {
    if (!data) return;
    const sec =
      data.modules.find((m) =>
        m.chapitres.some((ch) => ch.lecons.some((l) => l.id === data.reprise)),
      ) ?? data.modules[0];
    if (sec) setOuvertes(new Set([sec.id]));
  }, [data]);

  if (status === 403) return <CoursVerrouille />;
  if (error) return <Alert kind="error">{t('notFound')}</Alert>;
  if (!data) return <p role="status">{c('loading')}</p>;

  const s = styleMatiere(data.matiereCode, data.matiere);
  const plat = data.modules.flatMap((m) => m.chapitres.flatMap((ch) => ch.lecons));
  const faites = plat.filter((l) => l.termine).length;
  const reprise = plat.find((l) => l.id === data.reprise);
  const pourcent = plat.length === 0 ? 0 : Math.round((faites / plat.length) * 100);
  const toutOuvert = data.modules.every((m) => ouvertes.has(m.id));
  const basculer = (sid: string) =>
    setOuvertes((o) => {
      const n = new Set(o);
      if (n.has(sid)) n.delete(sid);
      else n.add(sid);
      return n;
    });

  return (
    <div className="flex flex-col gap-8">
      <header className="card overflow-hidden md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <PhotoCours
          titre={data.titre}
          matiere={data.matiere}
          matiereCode={data.matiereCode}
          className="aspect-[2/1] md:aspect-auto md:min-h-48"
        />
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
            <span className="rounded-full bg-surface-2 px-3 py-0.5 text-sm font-bold text-body">
              {t('structureLine', {
                sections: data.modules.length,
                units: plat.length,
              })}
            </span>
          </span>
          <h1 className="text-[clamp(1.8rem,3.6vw,2.6rem)] leading-tight">{data.titre}</h1>
          {data.description && <p className="max-w-2xl text-lg text-body">{data.description}</p>}
          <div className={`flex max-w-lg flex-col gap-2 ${plat.length === 0 ? 'hidden' : ''}`}>
            <Jauge pct={pourcent} couleur={s.jauge} />
            <p className="font-bold text-text" data-testid="avancement">
              {t('progress', { done: faites, total: plat.length })}
            </p>
          </div>
          {reprise && (
            <p>
              <Link href={`${coursPath}/lecons/${reprise.id}`} className="btn btn-primary text-lg">
                <Icon d={ICON_PATHS.play} size={20} />
                {faites === 0 && reprise.position === 0
                  ? t('start')
                  : t('resume', { title: reprise.titre })}
              </Link>
            </p>
          )}
        </div>
      </header>

      <JeuxCours coursId={id} editable={false} studio={studio} />

      <section aria-labelledby="plan-cours" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="plan-cours" className="w-fit text-2xl sm:text-3xl">
            <span className="surligne">{t('outline')}</span>
          </h2>
          {data.modules.length > 1 && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                setOuvertes(toutOuvert ? new Set() : new Set(data.modules.map((m) => m.id)))
              }
            >
              {toutOuvert ? t('collapseAll') : t('expandAll')}
            </button>
          )}
        </div>

        {studio && plat.length === 0 && <p className="card p-5 text-muted">{st('empty')}</p>}
        <nav aria-label={t('outline')} className="flex flex-col gap-4">
          {data.modules.map((m, i) => {
            const unites = m.chapitres.flatMap((ch) => ch.lecons);
            const fait = unites.filter((l) => l.termine).length;
            const complete = unites.length > 0 && fait === unites.length;
            const ouverte = ouvertes.has(m.id);
            const panneau = `section-${m.id}`;
            return (
              <section key={m.id} className="card overflow-hidden">
                <h3>
                  <button
                    type="button"
                    aria-expanded={ouverte}
                    aria-controls={panneau}
                    onClick={() => basculer(m.id)}
                    className="flex w-full items-center gap-4 p-4 text-start sm:p-5"
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl font-display text-xl font-bold text-white"
                      style={{
                        background: complete ? '#16a34a' : s.jauge,
                        boxShadow: `0 3px 0 ${complete ? '#0f6b31' : 'rgba(0,0,0,0.28)'}`,
                      }}
                    >
                      {complete ? <Icon d={ICON_PATHS.check} size={24} /> : i + 1}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="text-xs font-bold uppercase tracking-wide text-muted">
                        {t('section', { n: i + 1 })}
                      </span>
                      <span className="font-display text-xl font-semibold leading-snug text-text">
                        {sansNumero(m.titre)}
                      </span>
                    </span>
                    <span className="hidden w-40 flex-col gap-1.5 sm:flex">
                      <Jauge
                        pct={unites.length ? Math.round((fait / unites.length) * 100) : 0}
                        couleur={complete ? '#16a34a' : s.jauge}
                      />
                      <span className="text-sm font-semibold text-muted">
                        {t('unitsDone', { done: fait, total: unites.length })}
                      </span>
                    </span>
                    <Icon
                      d="M6 9l6 6 6-6"
                      size={22}
                      className={`shrink-0 text-muted transition-transform ${ouverte ? 'rotate-180' : ''}`}
                    />
                  </button>
                </h3>
                <div id={panneau} hidden={!ouverte} className="border-t-2 border-border">
                  {m.chapitres.map((ch, k) => {
                    const sf = ch.lecons.filter((l) => l.termine).length;
                    return (
                      <div
                        key={ch.id}
                        className="border-b border-border px-4 py-4 last:border-b-0 sm:px-6"
                      >
                        <h4 className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span
                            className="rounded-lg px-2 py-0.5 font-display text-sm font-bold"
                            style={{ background: s.doux, color: s.jauge }}
                          >
                            {i + 1}.{k + 1}
                          </span>
                          <span className="font-display text-lg font-semibold text-text">
                            {sansNumero(ch.titre)}
                          </span>
                          <span className="text-sm font-semibold text-muted">
                            {sf === ch.lecons.length ? (
                              <span className="inline-flex items-center gap-1 text-success">
                                <Icon d={ICON_PATHS.check} size={14} />
                                {t('subsectionDone')}
                              </span>
                            ) : (
                              t('unitsDone', { done: sf, total: ch.lecons.length })
                            )}
                          </span>
                        </h4>
                        <ul className="flex flex-col gap-2">
                          {ch.lecons.map((l) => {
                            const etat = etatDe(l);
                            const ici = l.id === data.reprise && !l.termine;
                            return (
                              <li key={l.id}>
                                <Link
                                  href={`${coursPath}/lecons/${l.id}`}
                                  className={`group flex min-h-14 items-center gap-3 rounded-2xl border-2 bg-surface px-3 py-2 shadow-[0_3px_0_var(--relief)] transition-transform hover:-translate-y-0.5 hover:border-primary ${
                                    ici ? 'border-primary' : 'border-border'
                                  }`}
                                >
                                  <IconeUnite type={l.type} />
                                  <span className="flex min-w-0 flex-1 flex-col">
                                    <span className="text-xs font-bold text-muted">
                                      {types(l.type ?? 'texte')}
                                    </span>
                                    <span className="font-semibold leading-snug text-text">
                                      {l.titre}
                                    </span>
                                  </span>
                                  {ici && (
                                    <span className="hidden rounded-full bg-primary px-2.5 py-0.5 text-xs font-bold text-primary-fg sm:inline">
                                      {t('resumeHere')}
                                    </span>
                                  )}
                                  <Statut etat={etat} />
                                  <Icon
                                    d={ICON_PATHS.arrow}
                                    size={20}
                                    className="shrink-0 text-primary transition-transform group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1"
                                  />
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </nav>
      </section>
    </div>
  );
}

/** État d'une unité : pastille ronde + mot (jamais la couleur seule). */
function Statut({ etat }: { etat: Etat }) {
  const t = useTranslations('cours.reader');
  const e = useTranslations('enfant');
  if (etat === 'fait')
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success-bg px-2.5 py-1 text-xs font-bold text-success">
        <Icon d={ICON_PATHS.check} size={13} />
        {t('lessonDone')}
      </span>
    );
  return (
    <span
      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
        etat === 'enCours' ? 'bg-warning-bg text-warning' : 'bg-surface-2 text-body'
      }`}
    >
      {etat === 'enCours' ? t('inProgress') : e('todo')}
    </span>
  );
}
