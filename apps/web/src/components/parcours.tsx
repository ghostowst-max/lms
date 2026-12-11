'use client';

import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Alert, Badge, Button, Card, ProgressBar } from '@/components/ui';
import { BoutonGenererIa, RessourceIaCarte, RessourceIaEleve } from '@/components/assistant-ia';
import { Link } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import type { EtapeParcours, ParcoursRemediation, Raison, VueParcours } from '@/lib/parcours-types';
import { useLoad } from '@/lib/use-load';

const pct = (x: number) => Math.round(x * 100);

/** Phrase lisible pour une raison de verrouillage (l'élève sait toujours pourquoi et quoi faire). */
export function TexteRaison({ r, seuil }: { r: Raison; seuil: number }) {
  const t = useTranslations('adaptatif');
  switch (r.code) {
    case 'PREREQUIS_NON_MAITRISE':
      return (
        <>
          {t('reasonPrereq', { titre: r.titre })}
          {r.details.length > 0 && (
            <ul className="ms-5 mt-1 list-disc space-y-0.5 text-sm text-muted">
              {r.details.map((d, i) => (
                <li key={i}>
                  <TexteRaison r={d} seuil={seuil} />
                </li>
              ))}
            </ul>
          )}
        </>
      );
    case 'SCORE_INSUFFISANT':
      return <>{t('reasonScore', { score: pct(r.score), seuil: pct(r.seuil) })}</>;
    case 'COMPETENCE_NON_MAITRISEE':
      return r.taux === null ? (
        <>{t('reasonSkillNone', { libelle: r.libelle })}</>
      ) : (
        <>{t('reasonSkill', { libelle: r.libelle, taux: pct(r.taux), seuil: pct(r.seuil) })}</>
      );
    case 'LECONS_NON_TERMINEES':
      return <>{t('reasonLessons', { n: r.restantes })}</>;
    default:
      return <>{t('reasonNone')}</>;
  }
}

/** Message affiché à la place d'un cours refusé par le serveur (403 COURS_VERROUILLE). */
export function CoursVerrouille() {
  const t = useTranslations('adaptatif');
  return (
    <Card className="flex flex-col items-start gap-3">
      <h1 className="text-2xl">🔒 {t('lockedPageTitle')}</h1>
      <p className="text-muted">{t('lockedPageBody')}</p>
      <Link href="/parcours-intelligent" className="btn btn-primary">
        {t('seeMyPath')}
      </Link>
    </Card>
  );
}

function lienEtape(e: EtapeParcours): string | null {
  if (e.leconId && e.coursId) return `/cours/${e.coursId}/lecons/${e.leconId}`;
  if (e.exerciceId) return `/exercices/${e.exerciceId}/jouer`;
  return null;
}

export function EtapeLigne({ e }: { e: EtapeParcours }) {
  const t = useTranslations('adaptatif');
  const href = lienEtape(e);
  return (
    <li className="flex flex-wrap items-start gap-3 rounded-2xl border border-border p-3">
      <span
        aria-hidden="true"
        className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${e.fait ? 'bg-success-bg text-success' : 'bg-surface-2 text-muted'}`}
      >
        {e.fait ? '✓' : e.type === 'COURS' ? '📖' : e.type === 'EVALUATION' ? '🎯' : '✏️'}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-semibold text-text">
          <span>{t(`step${e.type}`)}</span>
          {e.difficulte && <Badge tone="neutral">{t(e.difficulte)}</Badge>}
          {e.fait && <Badge tone="success">{t('stepDone')}</Badge>}
          {e.fait && e.score !== null && (
            <Badge tone="info">{t('stepScore', { score: pct(e.score) })}</Badge>
          )}
        </p>
        <p className="break-words text-text">{e.titre}</p>
        {e.cours && (
          <p className="text-sm text-muted">
            {t('from', { niveau: e.niveau ?? '', cours: e.cours })}
          </p>
        )}
        <p className="text-sm text-muted">{e.raison}</p>
      </div>
      {href && !e.fait && (
        <Link
          href={href}
          className="btn btn-secondary btn-sm"
          aria-label={`${t('open')} : ${e.titre}`}
        >
          {t('open')}
        </Link>
      )}
    </li>
  );
}

export function ParcoursCarte({ p, seuil }: { p: ParcoursRemediation; seuil: number }) {
  const t = useTranslations('adaptatif');
  const faites = p.etapes.filter((e) => e.fait).length;
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xl">
          {p.competence} <span className="text-base font-normal text-muted">· {p.matiere}</span>
        </h3>
        <Badge
          tone={p.statut === 'REUSSIE' ? 'success' : p.statut === 'ECHOUEE' ? 'danger' : 'info'}
        >
          {t('attempt', { n: p.tentative })}
        </Badge>
      </div>
      <ProgressBar
        value={p.etapes.length ? (faites / p.etapes.length) * 100 : 0}
        label={t('progressSteps', { done: faites, total: p.etapes.length })}
      />
      <p className="text-sm text-muted">
        {t('progressSteps', { done: faites, total: p.etapes.length })} ·{' '}
        {t('remediationHint', { seuil: pct(seuil) })}
      </p>
      <ol className="flex flex-col gap-2">
        {p.etapes.map((e) => (
          <EtapeLigne key={e.id} e={e} />
        ))}
      </ol>
    </Card>
  );
}

export function BarreCompetence({
  nom,
  detail,
  taux,
  seuil,
  statut,
}: {
  nom: string;
  detail: string;
  taux: number;
  seuil: number;
  statut: 'MAITRISEE' | 'A_RENFORCER' | 'EN_COURS';
}) {
  const t = useTranslations('adaptatif');
  return (
    <li className="py-3">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-text">{nom}</span>
        <span className="flex items-center gap-2 text-sm">
          <span className="text-muted">{detail}</span>
          <Badge
            tone={
              statut === 'MAITRISEE' ? 'success' : statut === 'A_RENFORCER' ? 'warning' : 'neutral'
            }
          >
            {statut === 'MAITRISEE'
              ? t('mastered')
              : statut === 'A_RENFORCER'
                ? t('toStrengthen')
                : t('inEvaluation')}
          </Badge>
          <strong className="tabular-nums text-text">{pct(taux)} %</strong>
        </span>
      </div>
      <div className="relative">
        <ProgressBar value={taux * 100} label={`${nom} : ${pct(taux)} %`} />
        <span
          aria-hidden="true"
          className="absolute -top-1 h-4 w-0.5 bg-text/60"
          style={{ insetInlineStart: `${pct(seuil)}%` }}
        />
      </div>
    </li>
  );
}

export function MonParcoursIntelligent() {
  const t = useTranslations('adaptatif');
  const f = useFormatter();
  const { data, error, reload } = useLoad<VueParcours>('/parcours/moi');
  const ia = useLoad<RessourceIaEleve[]>('/parcours/ia/moi/ressources');
  const [attente, setAttente] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  async function commencer(competenceId: string) {
    setAttente(competenceId);
    setErreur(null);
    try {
      await api('/parcours/moi/remediations', { method: 'POST', body: { competenceId } });
      reload();
    } catch (e) {
      setErreur(t(e instanceof ApiError && e.status === 409 ? 'errNoResource' : 'errOther'));
    } finally {
      setAttente(null);
    }
  }

  if (error) return <Alert kind="error">{t('errOther')}</Alert>;
  if (!data) return <p role="status">…</p>;
  const { progression: pg, seuil } = data;
  const verrouilles = data.cours.filter((c) => c.statut === 'VERROUILLE');
  const accessibles = data.cours.filter((c) => c.statut !== 'VERROUILLE');

  return (
    <div className="flex flex-col gap-8">
      <header className="bandeau-enfant px-6 py-8 sm:px-10">
        <div className="relative flex flex-col gap-2">
          <h1 className="text-[clamp(2rem,4.6vw,3rem)] leading-[1.1]">
            <span className="surligne">{t('title')}</span>
          </h1>
          <p className="max-w-xl text-lg font-semibold opacity-95">{t('subtitle')}</p>
        </div>
      </header>

      <section aria-labelledby="pi-progress" className="card flex flex-col gap-4 p-5 sm:p-6">
        <h2 id="pi-progress" className="text-2xl">
          {t('progressTitle')}
        </h2>
        {pg.competencesEvaluees === 0 ? (
          <p className="text-muted">{t('noData')}</p>
        ) : (
          <>
            <ProgressBar value={pg.pourcentage} label={t('progressLabel')} />
            <p className="text-muted">
              {t('masteredOf', { done: pg.competencesMaitrisees, total: pg.competencesEvaluees })} ·{' '}
              {pg.pourcentage} %
            </p>
          </>
        )}
        <dl className="grid gap-3 sm:grid-cols-3">
          {[
            ['openCourses', pg.coursOuverts],
            ['lockedCourses', pg.coursVerrouilles],
            ['masteredCourses', pg.coursMaitrises],
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-surface-2 p-4">
              <dt className="text-sm text-muted">{t(k as string)}</dt>
              <dd className="font-display text-3xl font-semibold text-text">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="pi-gaps" className="flex flex-col gap-4">
        <h2 id="pi-gaps" className="text-2xl">
          {t('gapsTitle')}
        </h2>
        {erreur && <Alert kind="error">{erreur}</Alert>}
        {data.lacunes.length === 0 ? (
          <p className="card p-5 text-muted">{t('gapsEmpty')}</p>
        ) : (
          <ul className="grid gap-4 lg:grid-cols-2">
            {data.lacunes.map((l) => (
              <li key={l.competenceId} className="card flex flex-col gap-3 p-5">
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                  <dt className="text-muted">{t('subject')}</dt>
                  <dd className="font-semibold text-text">{l.matiere}</dd>
                  <dt className="text-muted">{t('skill')}</dt>
                  <dd className="font-semibold text-text">
                    {l.competence} <span className="font-normal text-muted">({l.niveau})</span>
                  </dd>
                  <dt className="text-muted">{t('result')}</dt>
                  <dd className="font-semibold text-text">{pct(l.taux)} %</dd>
                  <dt className="text-muted">{t('status')}</dt>
                  <dd>
                    <Badge tone="warning">{t('toStrengthen')}</Badge>
                  </dd>
                </dl>
                <ProgressBar value={l.taux * 100} label={`${l.competence} : ${pct(l.taux)} %`} />
                {l.parcoursId ? (
                  <a href="#pi-remediation" className="btn btn-secondary btn-sm self-start">
                    {t('continueRemediation')}
                  </a>
                ) : (
                  <Button
                    size="sm"
                    className="self-start"
                    disabled={attente !== null}
                    onClick={() => void commencer(l.competenceId)}
                  >
                    {t('startRemediation')}
                  </Button>
                )}
                <BoutonGenererIa
                  competenceId={l.competenceId}
                  onDone={() => {
                    reload();
                    ia.reload();
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {data.remediations.length > 0 && (
        <section aria-labelledby="pi-remediation" className="flex flex-col gap-4">
          <h2 id="pi-remediation" className="text-2xl">
            {t('remediationTitle')}
          </h2>
          {data.remediations.map((p) => (
            <ParcoursCarte key={p.id} p={p} seuil={seuil} />
          ))}
        </section>
      )}

      <section aria-labelledby="pi-skills" className="card p-5 sm:p-6">
        <h2 id="pi-skills" className="text-2xl">
          {t('skillsTitle')}
        </h2>
        {data.competences.length === 0 ? (
          <p className="mt-2 text-muted">{t('skillsEmpty')}</p>
        ) : (
          <ul className="divide-y divide-border">
            {data.competences.map((c) => (
              <BarreCompetence
                key={c.id}
                nom={c.libelle}
                detail={`${c.matiere} · ${t('levelLabel', { niveau: c.niveau })} · ${t('answersCount', { n: c.reponses })}`}
                taux={c.taux}
                seuil={seuil}
                statut={c.statut}
              />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="pi-courses" className="flex flex-col gap-4">
        <h2 id="pi-courses" className="text-2xl">
          {t('coursesTitle')}
        </h2>
        <ul className="grid gap-4 md:grid-cols-2">
          {[...verrouilles, ...accessibles].map((c) => (
            <li key={c.id} className="card flex flex-col gap-3 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg">{c.titre}</h3>
                <Badge
                  tone={
                    c.statut === 'VERROUILLE'
                      ? 'danger'
                      : c.statut === 'MAITRISE'
                        ? 'success'
                        : 'info'
                  }
                >
                  {c.statut === 'VERROUILLE'
                    ? `🔒 ${t('locked')}`
                    : c.statut === 'MAITRISE'
                      ? `✓ ${t('courseMastered')}`
                      : t('inProgress')}
                </Badge>
              </div>
              <p className="text-sm text-muted">
                {c.matiere} · {c.niveau}
                {c.score !== null ? ` · ${t('courseScore', { score: pct(c.score) })}` : ''}
              </p>
              {c.deblocageManuel && (
                <p className="text-sm font-semibold text-info">{t('unlockedByTeacher')}</p>
              )}
              {c.statut === 'VERROUILLE' ? (
                <div className="rounded-2xl bg-danger-bg p-3 text-sm text-text">
                  <p className="mb-1 font-semibold text-danger">{t('whyLocked')}</p>
                  <ul className="list-disc space-y-1 ps-5">
                    {c.raisons.map((r, i) => (
                      <li key={i}>
                        <TexteRaison r={r} seuil={seuil} />
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <Link href={`/cours/${c.id}`} className="btn btn-secondary btn-sm self-start">
                  {t('openCourse')}
                </Link>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="pi-ia" className="flex flex-col gap-4">
        <h2 id="pi-ia" className="text-2xl">
          ✨ {t('aiTitle')}
        </h2>
        <p className="text-muted">{t('aiIntro')}</p>
        <h3 className="text-lg">{t('aiMyTitle')}</h3>
        {!ia.data || ia.data.length === 0 ? (
          <p className="card p-5 text-muted">{t('aiEmpty')}</p>
        ) : (
          ia.data.map((r) => <RessourceIaCarte key={r.id} r={r} />)
        )}
      </section>

      <section aria-labelledby="pi-old" className="card p-5 sm:p-6">
        <h2 id="pi-old" className="text-2xl">
          {t('oldTitle')}
        </h2>
        {data.anciennesLecons.length === 0 ? (
          <p className="mt-2 text-muted">{t('oldEmpty')}</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {data.anciennesLecons.map((e) => (
              <EtapeLigne key={e.id} e={e} />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="pi-rev" className="card p-5 sm:p-6">
        <h2 id="pi-rev" className="text-2xl">
          {t('revisionsTitle')}
        </h2>
        {data.revisions.length === 0 ? (
          <p className="mt-2 text-muted">{t('revisionsEmpty')}</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {data.revisions.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center gap-3 rounded-2xl border border-border p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-text">{r.competence}</p>
                  <p className="text-sm text-muted">
                    {t('revisionRank', { n: r.rang })} · {r.titre}
                  </p>
                </div>
                {r.disponible ? (
                  <>
                    <Badge tone="warning">{t('revisionNow')}</Badge>
                    <Link
                      href={`/exercices/${r.exerciceId}/jouer`}
                      className="btn btn-primary btn-sm"
                    >
                      {t('doRevision')}
                    </Link>
                  </>
                ) : (
                  <Badge tone="neutral">
                    {t('revisionOn', {
                      date: f.dateTime(new Date(r.dueLe), { dateStyle: 'medium' }),
                    })}
                  </Badge>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
