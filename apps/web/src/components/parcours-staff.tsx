'use client';

import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import {
  Alert,
  Badge,
  Button,
  buttonClass,
  Card,
  Modal,
  PageHeader,
  ProgressBar,
  Select,
  Table,
  Textarea,
} from '@/components/ui';
import { BarreCompetence, ParcoursCarte, TexteRaison } from '@/components/parcours';
import { Link } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import type { CompetenceEleve, VueParcours } from '@/lib/parcours-types';
import { useLoad } from '@/lib/use-load';

const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)} %`);

interface ClasseOption {
  id: string;
  nom: string;
  niveau: string;
}

interface TableauClasse {
  classe: { id: string; nom: string; niveau: string };
  seuil: number;
  effectif: number;
  eleves: {
    id: string;
    prenom: string;
    nom: string;
    competencesEvaluees: number;
    lacunes: number;
    maitriseMoyenne: number | null;
    remediationsActives: number;
    revisionsEnRetard: number;
    coursVerrouilles: number;
    enDifficulte: boolean;
  }[];
  competencesFaibles: {
    competenceId: string;
    libelle: string;
    matiere: string;
    niveau: string;
    tauxMoyen: number;
    elevesEvalues: number;
    elevesEnDifficulte: number;
  }[];
  erreursFrequentes: {
    exerciceId: string;
    titre: string;
    tauxEchec: number;
    reponses: number;
    eleves: number;
  }[];
  coursDifficiles: {
    coursId: string;
    titre: string;
    tauxEchec: number;
    reponses: number;
    eleveBloques: number;
  }[];
  evolution: { semaine: string; reponses: number; reussite: number | null }[];
  remediations: { enCours: number; reussies: number; echouees: number };
}

function Kpi({
  label,
  valeur,
  alerte = false,
}: {
  label: string;
  valeur: number | string;
  alerte?: boolean;
}) {
  return (
    <div className={`rounded-2xl p-4 ${alerte ? 'bg-warning-bg' : 'bg-surface-2'}`}>
      <p className="text-sm text-muted">{label}</p>
      <p className="font-display text-3xl font-semibold text-text">{valeur}</p>
    </div>
  );
}

/** Courbe de réussite hebdomadaire (SVG) ; les valeurs sont aussi écrites dans un tableau dessous. */
function Evolution({ points }: { points: TableauClasse['evolution'] }) {
  const t = useTranslations('adaptatif');
  const f = useFormatter();
  const W = 560;
  const H = 120;
  const xs = (i: number) => 20 + (i * (W - 40)) / Math.max(1, points.length - 1);
  const ys = (v: number) => H - 14 - v * (H - 28);
  const pts = points.flatMap((p, i) =>
    p.reussite === null ? [] : [{ x: xs(i), y: ys(p.reussite) }],
  );
  return (
    <figure>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={t('evolutionTitle')}
        className="h-auto w-full"
      >
        <line x1="20" x2={W - 20} y1={ys(0)} y2={ys(0)} stroke="var(--border)" />
        <line
          x1="20"
          x2={W - 20}
          y1={ys(1)}
          y2={ys(1)}
          stroke="var(--border)"
          strokeDasharray="3 4"
        />
        {pts.length > 1 && (
          <polyline
            fill="none"
            stroke="var(--serie-lecture)"
            strokeWidth="2.5"
            points={pts.map((s) => `${s.x},${s.y}`).join(' ')}
          />
        )}
        {pts.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r="4" fill="var(--serie-lecture)" />
        ))}
      </svg>
      <table className="mt-2 w-full text-center text-xs text-muted">
        <caption className="sr-only">{t('evolutionTitle')}</caption>
        <thead>
          <tr>
            {points.map((p) => (
              <th key={p.semaine} scope="col" className="font-normal">
                {f.dateTime(new Date(p.semaine), { day: 'numeric', month: 'short' })}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {points.map((p) => (
              <td
                key={p.semaine}
                className="font-semibold text-text"
                title={p.reussite === null ? t('evolutionNone') : undefined}
              >
                {pct(p.reussite)}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </figure>
  );
}

export function TableauAdaptatif() {
  const t = useTranslations('adaptatif');
  const classes = useLoad<ClasseOption[]>('/statistiques/classes');
  const [choix, setChoix] = useState('');
  const classeId = choix || classes.data?.[0]?.id || null;
  const { data, error } = useLoad<TableauClasse>(classeId ? `/parcours/classes/${classeId}` : null);
  const [analyse, setAnalyse] = useState<{ attente: boolean; msg: string | null }>({
    attente: false,
    msg: null,
  });

  async function analyser() {
    setAnalyse({ attente: true, msg: null });
    try {
      const r = await api<{ exercicesLies: number; leconsLiees: number; prerequisCrees: number }>(
        '/parcours/ia/analyser',
        { method: 'POST' },
      );
      setAnalyse({
        attente: false,
        msg: t('autoDone', { ex: r.exercicesLies, le: r.leconsLiees, pr: r.prerequisCrees }),
      });
    } catch {
      setAnalyse({ attente: false, msg: t('aiErrOther') });
    }
  }

  return (
    <div>
      <PageHeader
        title={t('staffTitle')}
        description={t('staffSubtitle')}
        actions={
          <>
            <Button variant="secondary" disabled={analyse.attente} onClick={() => void analyser()}>
              {analyse.attente ? t('autoAnalyzing') : t('autoAnalyze')}
            </Button>
            <Link
              href="/parcours-adaptatif/ressources-ia"
              className={buttonClass('secondary', 'md')}
            >
              ✨ {t('aiStaffLink')}
            </Link>
            <Link href="/parcours-adaptatif/reglages" className={buttonClass('secondary', 'md')}>
              {t('settings')}
            </Link>
          </>
        }
      />
      <p className="mb-4 text-sm text-muted">{t('autoHint')}</p>
      {analyse.msg && (
        <p role="status" className="mb-4 rounded-2xl bg-primary-soft p-3 text-text">
          {analyse.msg}
        </p>
      )}
      <div className="mb-6 max-w-xs">
        <Select
          label={t('class')}
          value={classeId ?? ''}
          onChange={(e) => setChoix(e.target.value)}
        >
          {(classes.data ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.nom}
            </option>
          ))}
        </Select>
      </div>
      {error && <Alert kind="error">{t('errGeneric')}</Alert>}
      {data && (
        <div className="flex flex-col gap-8">
          <p className="text-muted">
            {t('threshold', { seuil: Math.round(data.seuil * 100) })} ·{' '}
            {t('remediationsSummary', data.remediations)}
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi label={t('kpiStudents')} valeur={data.effectif} />
            <Kpi
              label={t('kpiInDifficulty')}
              valeur={data.eleves.filter((e) => e.enDifficulte).length}
              alerte
            />
            <Kpi label={t('kpiRemediation')} valeur={data.remediations.enCours} />
            <Kpi
              label={t('kpiLocked')}
              valeur={data.eleves.reduce((n, e) => n + e.coursVerrouilles, 0)}
            />
          </div>
          <Table
            caption={t('studentsTitle')}
            rows={[...data.eleves].sort(
              (a, b) => b.lacunes - a.lacunes || a.nom.localeCompare(b.nom, 'fr'),
            )}
            rowKey={(e) => e.id}
            empty={t('nothing')}
            columns={[
              {
                header: t('colStudent'),
                cell: (e) => (
                  <span className="font-semibold text-text">
                    {e.prenom} {e.nom}
                  </span>
                ),
              },
              { header: t('colMastery'), cell: (e) => pct(e.maitriseMoyenne) },
              {
                header: t('colGaps'),
                cell: (e) =>
                  e.lacunes ? (
                    <Badge tone="warning">{e.lacunes}</Badge>
                  ) : (
                    <Badge tone="success">0</Badge>
                  ),
              },
              { header: t('colRemediation'), cell: (e) => e.remediationsActives },
              { header: t('colRevisions'), cell: (e) => e.revisionsEnRetard },
              { header: t('colLocked'), cell: (e) => e.coursVerrouilles },
              {
                header: t('colSheet'),
                cell: (e) => (
                  <Link
                    href={`/parcours-adaptatif/eleves/${e.id}?classe=${data.classe.id}`}
                    className="font-semibold text-primary underline"
                    aria-label={`${t('seeSheet')} : ${e.prenom} ${e.nom}`}
                  >
                    {t('seeSheet')}
                  </Link>
                ),
              },
            ]}
          />
          <div className="grid gap-6 lg:grid-cols-2">
            <Table
              caption={t('weakSkills')}
              rows={data.competencesFaibles}
              rowKey={(c) => c.competenceId}
              empty={t('nothing')}
              columns={[
                {
                  header: t('colSkill'),
                  cell: (c) => (
                    <span>
                      {c.libelle} <span className="text-muted">({c.niveau})</span>
                    </span>
                  ),
                },
                { header: t('colAvg'), cell: (c) => pct(c.tauxMoyen) },
                {
                  header: t('colStruggling'),
                  cell: (c) => `${c.elevesEnDifficulte}/${c.elevesEvalues}`,
                },
              ]}
            />
            <Table
              caption={t('frequentErrors')}
              rows={data.erreursFrequentes}
              rowKey={(c) => c.exerciceId}
              empty={t('nothing')}
              columns={[
                { header: t('colExercise'), cell: (c) => c.titre },
                { header: t('colFailRate'), cell: (c) => pct(c.tauxEchec) },
                { header: t('colAnswers'), cell: (c) => c.reponses },
              ]}
            />
            <Table
              caption={t('hardCourses')}
              rows={data.coursDifficiles}
              rowKey={(c) => c.coursId}
              empty={t('nothing')}
              columns={[
                { header: t('colCourse'), cell: (c) => c.titre },
                { header: t('colFailRate'), cell: (c) => pct(c.tauxEchec) },
                { header: t('colBlocked'), cell: (c) => c.eleveBloques },
              ]}
            />
            <Card>
              <h2 className="mb-3 text-lg">{t('evolutionTitle')}</h2>
              <Evolution points={data.evolution} />
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------------------ fiche élève

interface FicheEleve extends VueParcours {
  eleve: { id: string; prenom: string; nom: string };
  deblocages: {
    id: string;
    cours: string;
    type: string;
    justification: string | null;
    auteur: string | null;
    date: string;
  }[];
}

const TYPE_EVENEMENT: Record<string, string> = {
  VERROUILLAGE_AUTO: 'evAuto',
  DEBLOCAGE_AUTO: 'evUnlockAuto',
  DEBLOCAGE_MANUEL: 'evUnlockManual',
  REVOCATION_MANUELLE: 'evRevoked',
};

export function FicheParcours({ eleveId, classeId }: { eleveId: string; classeId: string }) {
  const t = useTranslations('adaptatif');
  const f = useFormatter();
  const { data, error, reload } = useLoad<FicheEleve>(
    `/parcours/classes/${classeId}/eleves/${eleveId}`,
  );
  const [action, setAction] = useState<{
    coursId: string;
    titre: string;
    mode: 'deblocage' | 'revocation';
  } | null>(null);
  const [texte, setTexte] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  async function confirmer() {
    if (!action) return;
    setEnvoi(true);
    setMsg(null);
    try {
      await api(`/parcours/cours/${action.coursId}/eleves/${eleveId}/${action.mode}`, {
        method: 'POST',
        body: { justification: texte },
      });
      setAction(null);
      setTexte('');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiError && e.status === 400 ? t('justificationHint') : t('errSave'));
    } finally {
      setEnvoi(false);
    }
  }

  if (error) return <Alert kind="error">{t('errGeneric')}</Alert>;
  if (!data) return <p role="status">…</p>;
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={`${data.eleve.prenom} ${data.eleve.nom}`}
        description={t('masteredOf', {
          done: data.progression.competencesMaitrisees,
          total: data.progression.competencesEvaluees,
        })}
        actions={
          <>
            <Link href="/parcours-adaptatif" className={buttonClass('secondary', 'md')}>
              {t('sheetBack')}
            </Link>
            <Link
              href={`/parcours-adaptatif/eleves/${eleveId}/rapport?classe=${classeId}`}
              className={buttonClass('primary', 'md')}
            >
              {t('sheetReport')}
            </Link>
          </>
        }
      />
      <section aria-labelledby="f-skills" className="card p-5">
        <h2 id="f-skills" className="text-xl">
          {t('skillsTitle')}
        </h2>
        <ul className="divide-y divide-border">
          {data.competences.map((c: CompetenceEleve) => (
            <BarreCompetence
              key={c.id}
              nom={c.libelle}
              detail={`${c.matiere} · ${c.niveau} · ${t('answersCount', { n: c.reponses })}`}
              taux={c.taux}
              seuil={data.seuil}
              statut={c.statut}
            />
          ))}
        </ul>
      </section>
      <section aria-labelledby="f-courses" className="flex flex-col gap-3">
        <h2 id="f-courses" className="text-xl">
          {t('sheetCourses')}
        </h2>
        <ul className="grid gap-3 md:grid-cols-2">
          {data.cours.map((c) => (
            <li key={c.id} className="card flex flex-col gap-2 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-text">{c.titre}</strong>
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
                      ? t('courseMastered')
                      : t('inProgress')}
                </Badge>
              </div>
              {c.statut === 'VERROUILLE' && (
                <ul className="list-disc space-y-1 ps-5 text-sm text-body">
                  {c.raisons.map((r, i) => (
                    <li key={i}>
                      <TexteRaison r={r} seuil={data.seuil} />
                    </li>
                  ))}
                </ul>
              )}
              {c.deblocageManuel && (
                <p className="text-sm font-semibold text-info">{t('unlockedByTeacher')}</p>
              )}
              {c.statut === 'VERROUILLE' && (
                <Button
                  size="sm"
                  variant="secondary"
                  className="self-start"
                  onClick={() => setAction({ coursId: c.id, titre: c.titre, mode: 'deblocage' })}
                >
                  {t('unlock')}
                </Button>
              )}
              {c.deblocageManuel && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="self-start"
                  onClick={() => setAction({ coursId: c.id, titre: c.titre, mode: 'revocation' })}
                >
                  {t('relock')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      </section>
      {data.remediations.length > 0 && (
        <section aria-labelledby="f-rem" className="flex flex-col gap-4">
          <h2 id="f-rem" className="text-xl">
            {t('remediationTitle')}
          </h2>
          {data.remediations.map((p) => (
            <ParcoursCarte key={p.id} p={p} seuil={data.seuil} />
          ))}
        </section>
      )}
      {data.historique.length > 0 && (
        <section aria-labelledby="f-past" className="card p-5">
          <h2 id="f-past" className="text-xl">
            {t('pastRemediations')}
          </h2>
          <ul className="mt-2 flex flex-col gap-2">
            {data.historique.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-2">
                <strong className="text-text">{p.competence}</strong>
                <span className="text-muted">{t('attempt', { n: p.tentative })}</span>
                <Badge tone={p.statut === 'REUSSIE' ? 'success' : 'danger'}>
                  {t(`attemptStatus_${p.statut}`)}
                </Badge>
                <span className="text-sm text-muted">
                  {pct(p.tauxDebut)} → {pct(p.tauxFin)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="f-hist" className="card p-5">
        <h2 id="f-hist" className="text-xl">
          {t('historyTitle')}
        </h2>
        {data.deblocages.length === 0 ? (
          <p className="mt-2 text-muted">{t('historyEmpty')}</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {data.deblocages.map((d) => (
              <li key={d.id} className="border-s-4 border-primary ps-3">
                <p className="font-semibold text-text">
                  {t(TYPE_EVENEMENT[d.type] ?? 'evAuto')} · {d.cours}
                </p>
                <p className="text-sm text-muted">
                  {f.dateTime(new Date(d.date), { dateStyle: 'medium', timeStyle: 'short' })}
                  {d.auteur ? ` · ${t('by', { nom: d.auteur })}` : ''}
                </p>
                {d.justification && <p className="text-body">« {d.justification} »</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal
        open={action !== null}
        title={
          action
            ? t(action.mode === 'deblocage' ? 'unlockTitle' : 'relockTitle', {
                cours: action.titre,
              })
            : ''
        }
        onClose={() => {
          setAction(null);
          setMsg(null);
        }}
        closeLabel={t('cancel')}
      >
        <Textarea
          label={t('justification')}
          hint={t('justificationHint')}
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
          rows={4}
        />
        {msg && (
          <Alert kind="error" className="mt-3">
            {msg}
          </Alert>
        )}
        <div className="mt-3">
          <Button disabled={envoi || texte.trim().length < 10} onClick={() => void confirmer()}>
            {t('confirm')}
          </Button>
        </div>
      </Modal>
    </div>
  );
}

// ------------------------------------------------------------------------------ rapport imprimable

interface Rapport {
  genereLe: string;
  seuil: number;
  eleve: { prenom: string; nom: string };
  progression: VueParcours['progression'];
  competencesMaitrisees: CompetenceEleve[];
  competencesNonMaitrisees: CompetenceEleve[];
  evaluations: { competence: string; tentative: number; statut: string; score: number }[];
  erreursRepetitives: { exerciceId: string; titre: string; echecs: number }[];
  anciensCoursRecommandes: VueParcours['anciennesLecons'];
  activites: { reponses: number; leconsTerminees: number; remediationsActives: number };
  progres: { competence: string; avant: number; apres: number | null }[];
  prochaines: { competenceId: string; libelle: string; raison: string }[];
}

function Rubrique({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section className="break-inside-avoid">
      <h2 className="mb-2 border-b border-border pb-1 text-lg">{titre}</h2>
      {children}
    </section>
  );
}

export function RapportParcours({ eleveId, classeId }: { eleveId: string; classeId: string }) {
  const t = useTranslations('adaptatif');
  const f = useFormatter();
  const { data, error } = useLoad<Rapport>(
    `/parcours/classes/${classeId}/eleves/${eleveId}/rapport`,
  );
  if (error) return <Alert kind="error">{t('errGeneric')}</Alert>;
  if (!data) return <p role="status">…</p>;
  const vide = <p className="text-muted">{t('reportNone')}</p>;
  const nom = `${data.eleve.prenom} ${data.eleve.nom}`;
  const liste = (items: ReactNode[]) =>
    items.length ? <ul className="list-disc ps-5">{items}</ul> : vide;
  return (
    <article className="mx-auto flex max-w-3xl flex-col gap-6 p-6 print:p-0">
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <Link
          href={`/parcours-adaptatif/eleves/${eleveId}?classe=${classeId}`}
          className={buttonClass('secondary', 'md')}
        >
          {t('sheetBack')}
        </Link>
        <Button onClick={() => window.print()}>{t('print')}</Button>
      </div>
      <header>
        <h1 className="text-3xl">{t('reportTitle')}</h1>
        <p className="text-lg font-semibold text-text">{t('reportFor', { nom })}</p>
        <p className="text-muted">
          {t('reportDate', { date: f.dateTime(new Date(data.genereLe), { dateStyle: 'long' }) })} ·{' '}
          {t('threshold', { seuil: Math.round(data.seuil * 100) })}
        </p>
        <div className="mt-3 max-w-sm">
          <ProgressBar value={data.progression.pourcentage} label={t('progressLabel')} />
        </div>
        <p className="mt-1 text-sm text-muted">
          {t('masteredOf', {
            done: data.progression.competencesMaitrisees,
            total: data.progression.competencesEvaluees,
          })}
        </p>
      </header>
      <Rubrique titre={t('reportMastered')}>
        {liste(
          data.competencesMaitrisees.map((c) => (
            <li key={c.id}>
              {c.libelle} ({c.matiere}) : {pct(c.taux)}
            </li>
          )),
        )}
      </Rubrique>
      <Rubrique titre={t('reportNotMastered')}>
        {liste(
          data.competencesNonMaitrisees.map((c) => (
            <li key={c.id}>
              {c.libelle} ({c.matiere}) : {pct(c.taux)}
            </li>
          )),
        )}
      </Rubrique>
      <Rubrique titre={t('reportAssessments')}>
        {liste(
          data.evaluations.map((e, i) => (
            <li key={i}>
              {t('assessmentRow', {
                competence: e.competence,
                n: e.tentative,
                score: Math.round(e.score * 100),
                statut: t(`attemptStatus_${e.statut}`),
              })}
            </li>
          )),
        )}
      </Rubrique>
      <Rubrique titre={t('reportErrors')}>
        {liste(
          data.erreursRepetitives.map((e) => (
            <li key={e.exerciceId}>{t('reportErrorsRow', { titre: e.titre, n: e.echecs })}</li>
          )),
        )}
      </Rubrique>
      <Rubrique titre={t('reportOld')}>
        {liste(
          data.anciensCoursRecommandes.map((e) => (
            <li key={e.id}>
              {e.titre} — {e.cours} ({e.niveau}) · {t('oldFor', { competence: e.competenceVisee })}
            </li>
          )),
        )}
      </Rubrique>
      <Rubrique titre={t('reportActivities')}>
        <p>
          {t('reportActivitiesText', {
            reponses: data.activites.reponses,
            lecons: data.activites.leconsTerminees,
            parcours: data.activites.remediationsActives,
          })}
        </p>
      </Rubrique>
      <Rubrique titre={t('reportProgress')}>
        {liste(
          data.progres.map((p, i) => (
            <li key={i}>
              {t('reportProgressRow', {
                competence: p.competence,
                avant: Math.round(p.avant * 100),
                apres: Math.round((p.apres ?? 0) * 100),
              })}
            </li>
          )),
        )}
      </Rubrique>
      <Rubrique titre={t('reportNext')}>
        {liste(
          data.prochaines.map((p) => (
            <li key={p.competenceId}>
              {p.libelle} — <span className="text-muted">{p.raison}</span>
            </li>
          )),
        )}
      </Rubrique>
    </article>
  );
}

// ------------------------------------------------------------------------------ réglages et référentiel

interface Reglages {
  seuil: number;
  delais: number[];
  reponsesMin: number;
}
interface CompetenceRef {
  id: string;
  code: string;
  libelle: string;
  matiereId: string;
  matiere: string;
  niveauId: string;
  niveau: string;
  prerequisIds: string[];
  nbLecons: number;
  nbExercices: number;
  nbCours: number;
}
interface Ressources {
  lecons: { id: string; titre: string; cours: string; niveau: string }[];
  exercices: { id: string; titre: string; difficulte: string; niveau: string }[];
  liees: { leconIds: string[]; exerciceIds: string[] } | null;
}

function Cases<T extends { id: string }>({
  legende,
  items,
  choisis,
  onChange,
  libelle,
}: {
  legende: string;
  items: T[];
  choisis: string[];
  onChange: (ids: string[]) => void;
  libelle: (x: T) => string;
}) {
  return (
    <fieldset className="max-h-56 overflow-y-auto rounded-2xl border border-border p-3">
      <legend className="px-1 text-sm font-semibold text-text">{legende}</legend>
      {items.map((x) => (
        <label key={x.id} className="flex items-start gap-2 py-1 text-sm">
          <input
            type="checkbox"
            className="mt-1"
            checked={choisis.includes(x.id)}
            onChange={(e) =>
              onChange(e.target.checked ? [...choisis, x.id] : choisis.filter((i) => i !== x.id))
            }
          />
          <span>{libelle(x)}</span>
        </label>
      ))}
    </fieldset>
  );
}

function ReglagesForm() {
  const t = useTranslations('adaptatif');
  const { data } = useLoad<Reglages>('/parcours/reglages');
  const [seuil, setSeuil] = useState('70');
  const [delais, setDelais] = useState('2, 7, 15, 30');
  const [min, setMin] = useState('3');
  const [msg, setMsg] = useState<{ ok: boolean; texte: string } | null>(null);
  useEffect(() => {
    if (!data) return;
    setSeuil(String(Math.round(data.seuil * 100)));
    setDelais(data.delais.join(', '));
    setMin(String(data.reponsesMin));
  }, [data]);

  async function enregistrer(e: FormEvent) {
    e.preventDefault();
    try {
      await api('/parcours/reglages', {
        method: 'PUT',
        body: {
          seuilMaitrise: Number(seuil) / 100,
          delaisRevisionJours: delais
            .split(',')
            .map((x) => Number(x.trim()))
            .filter((x) => Number.isFinite(x) && x > 0),
          reponsesMin: Number(min),
        },
      });
      setMsg({ ok: true, texte: t('saved') });
    } catch {
      setMsg({ ok: false, texte: t('errSave') });
    }
  }

  return (
    <Card>
      <h2 className="mb-3 text-xl">{t('settingsTitle')}</h2>
      <form onSubmit={(e) => void enregistrer(e)} className="grid gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {t('thresholdPct')}
          <input
            className="field"
            type="number"
            min={50}
            max={95}
            value={seuil}
            onChange={(e) => setSeuil(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {t('revisionDelays')}
          <input className="field" value={delais} onChange={(e) => setDelais(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {t('minAnswers')}
          <input
            className="field"
            type="number"
            min={1}
            max={10}
            value={min}
            onChange={(e) => setMin(e.target.value)}
          />
        </label>
        <div className="sm:col-span-3">
          <Button type="submit">{t('save')}</Button>
        </div>
      </form>
      {msg && (
        <Alert kind={msg.ok ? 'success' : 'error'} className="mt-3">
          {msg.texte}
        </Alert>
      )}
    </Card>
  );
}

function Referentiel() {
  const t = useTranslations('adaptatif');
  const { data: competences, reload } = useLoad<CompetenceRef[]>('/parcours/referentiel');
  const matieres = useLoad<{ id: string; nom: string }[]>('/matieres');
  const [edition, setEdition] = useState<CompetenceRef | null>(null);
  const [prerequis, setPrerequis] = useState<string[]>([]);
  const [lecons, setLecons] = useState<string[]>([]);
  const [exos, setExos] = useState<string[]>([]);
  const ressources = useLoad<Ressources>(
    edition
      ? `/parcours/ressources?matiereId=${edition.matiereId}&competenceId=${edition.id}`
      : null,
  );
  const [msg, setMsg] = useState<{ ok: boolean; texte: string } | null>(null);
  const niveaux = Array.from(new Map((competences ?? []).map((c) => [c.niveauId, c.niveau])));
  const [nouveau, setNouveau] = useState({ matiereId: '', niveauId: '', code: '', libelle: '' });

  useEffect(() => {
    if (!edition) return;
    setPrerequis(edition.prerequisIds);
    setMsg(null);
  }, [edition]);
  useEffect(() => {
    if (ressources.data?.liees) {
      setLecons(ressources.data.liees.leconIds);
      setExos(ressources.data.liees.exerciceIds);
    }
  }, [ressources.data]);

  async function sauver() {
    if (!edition) return;
    try {
      await api(`/parcours/competences/${edition.id}/prerequis`, {
        method: 'PUT',
        body: { prerequisIds: prerequis },
      });
      await api(`/parcours/competences/${edition.id}/ressources`, {
        method: 'PUT',
        body: { leconIds: lecons, exerciceIds: exos },
      });
      setMsg({ ok: true, texte: t('saved') });
      reload();
    } catch (e) {
      setMsg({
        ok: false,
        texte: e instanceof ApiError && e.status === 409 ? t('errLoop') : t('errSave'),
      });
    }
  }

  async function ajouter(e: FormEvent) {
    e.preventDefault();
    try {
      await api('/parcours/competences', { method: 'POST', body: nouveau });
      setNouveau({ ...nouveau, code: '', libelle: '' });
      reload();
    } catch {
      setMsg({ ok: false, texte: t('errSave') });
    }
  }

  return (
    <Card className="flex flex-col gap-5">
      <h2 className="text-xl">{t('skillsConfigTitle')}</h2>
      <form
        onSubmit={(e) => void ajouter(e)}
        className="grid items-end gap-3 sm:grid-cols-5"
        aria-label={t('addSkill')}
      >
        <Select
          label={t('subjectField')}
          value={nouveau.matiereId}
          onChange={(e) => setNouveau({ ...nouveau, matiereId: e.target.value })}
          required
        >
          <option value="" />
          {(matieres.data ?? []).map((m) => (
            <option key={m.id} value={m.id}>
              {m.nom}
            </option>
          ))}
        </Select>
        <Select
          label={t('levelField')}
          value={nouveau.niveauId}
          onChange={(e) => setNouveau({ ...nouveau, niveauId: e.target.value })}
          required
        >
          <option value="" />
          {niveaux.map(([id, nom]) => (
            <option key={id} value={id}>
              {nom}
            </option>
          ))}
        </Select>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {t('codeLabel')}
          <input
            className="field"
            value={nouveau.code}
            onChange={(e) => setNouveau({ ...nouveau, code: e.target.value })}
            required
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {t('labelLabel')}
          <input
            className="field"
            value={nouveau.libelle}
            onChange={(e) => setNouveau({ ...nouveau, libelle: e.target.value })}
            required
          />
        </label>
        <Button type="submit">{t('add')}</Button>
      </form>
      <Table
        caption={t('skillsConfigTitle')}
        rows={competences ?? []}
        rowKey={(c) => c.id}
        empty={t('nothing')}
        columns={[
          {
            header: t('colSkill'),
            cell: (c) => (
              <span>
                <strong className="text-text">{c.libelle}</strong>{' '}
                <span className="text-muted">
                  ({c.code} · {c.niveau} · {c.matiere})
                </span>
              </span>
            ),
          },
          {
            header: t('lessonsLabel'),
            cell: (c) =>
              t('resourcesSummary', {
                lecons: c.nbLecons,
                exercices: c.nbExercices,
                prerequis: c.prerequisIds.length,
              }),
          },
          {
            header: t('edit'),
            cell: (c) => (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setEdition(c)}
                aria-label={`${t('edit')} : ${c.libelle}`}
              >
                {t('edit')}
              </Button>
            ),
          },
        ]}
      />
      <Modal
        open={edition !== null}
        title={edition ? t('prereqOf', { skill: edition.libelle }) : ''}
        onClose={() => setEdition(null)}
        large
        closeLabel={t('close')}
      >
        {edition && (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted">{t('prereqHint')}</p>
            <Cases
              legende={t('prereqOf', { skill: edition.libelle })}
              items={(competences ?? []).filter((c) => c.id !== edition.id)}
              choisis={prerequis}
              onChange={setPrerequis}
              libelle={(c) => `${c.libelle} (${c.niveau} · ${c.matiere})`}
            />
            {ressources.data && (
              <div className="grid gap-4 md:grid-cols-2">
                <Cases
                  legende={t('lessonsLabel')}
                  items={ressources.data.lecons}
                  choisis={lecons}
                  onChange={setLecons}
                  libelle={(l) => `${l.titre} — ${l.cours} (${l.niveau})`}
                />
                <Cases
                  legende={t('exercisesLabel')}
                  items={ressources.data.exercices}
                  choisis={exos}
                  onChange={setExos}
                  libelle={(x) => `${x.titre} · ${x.difficulte.toLowerCase()} (${x.niveau})`}
                />
              </div>
            )}
            {msg && <Alert kind={msg.ok ? 'success' : 'error'}>{msg.texte}</Alert>}
            <div>
              <Button onClick={() => void sauver()}>{t('save')}</Button>
            </div>
          </div>
        )}
      </Modal>
    </Card>
  );
}

function CoursConfig() {
  const t = useTranslations('adaptatif');
  const cours = useLoad<{ id: string; titre: string }[]>('/cours');
  const [id, setId] = useState('');
  const config = useLoad<{
    cours: { id: string; titre: string };
    prerequisIds: string[];
    competences: { competenceId: string; indispensable: boolean }[];
    coursPossibles: { id: string; titre: string; niveau: string }[];
  }>(id ? `/parcours/cours/${id}` : null);
  const competences = useLoad<CompetenceRef[]>('/parcours/referentiel');
  const [pre, setPre] = useState<string[]>([]);
  const [comp, setComp] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; texte: string } | null>(null);
  useEffect(() => {
    if (!config.data) return;
    setPre(config.data.prerequisIds);
    setComp(config.data.competences.filter((c) => c.indispensable).map((c) => c.competenceId));
    setMsg(null);
  }, [config.data]);

  async function sauver() {
    try {
      await api(`/parcours/cours/${id}/prerequis`, { method: 'PUT', body: { prerequisIds: pre } });
      await api(`/parcours/cours/${id}/competences`, {
        method: 'PUT',
        body: { competences: comp.map((competenceId) => ({ competenceId, indispensable: true })) },
      });
      setMsg({ ok: true, texte: t('saved') });
    } catch (e) {
      setMsg({
        ok: false,
        texte: e instanceof ApiError && e.status === 409 ? t('errLoop') : t('errSave'),
      });
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-xl">{t('courseConfigTitle')}</h2>
      <div className="max-w-md">
        <Select label={t('pickCourse')} value={id} onChange={(e) => setId(e.target.value)}>
          <option value="" />
          {(cours.data ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.titre}
            </option>
          ))}
        </Select>
      </div>
      {!id && <p className="text-muted">{t('noCourse')}</p>}
      {config.data && (
        <>
          <Cases
            legende={t('courseLockedBy')}
            items={config.data.coursPossibles}
            choisis={pre}
            onChange={setPre}
            libelle={(c) => `${c.titre} (${c.niveau})`}
          />
          <Cases
            legende={t('courseSkills')}
            items={competences.data ?? []}
            choisis={comp}
            onChange={setComp}
            libelle={(c) => `${c.libelle} (${c.niveau} · ${c.matiere})`}
          />
          {msg && <Alert kind={msg.ok ? 'success' : 'error'}>{msg.texte}</Alert>}
          <div>
            <Button onClick={() => void sauver()}>{t('save')}</Button>
          </div>
        </>
      )}
    </Card>
  );
}

export function ReglagesParcours() {
  const t = useTranslations('adaptatif');
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('configTitle')}
        description={t('configIntro')}
        actions={
          <Link href="/parcours-adaptatif" className={buttonClass('secondary', 'md')}>
            {t('sheetBack')}
          </Link>
        }
      />
      <ReglagesForm />
      <Referentiel />
      <CoursConfig />
    </div>
  );
}
