'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { BadgeIa, Explication, ExplicationIa, useErreurIa } from '@/components/assistant-ia';
import {
  Alert,
  Badge,
  Button,
  buttonClass,
  Card,
  PageHeader,
  Select,
  Textarea,
} from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/use-load';

interface QuestionStaff {
  id: string;
  difficulte: string;
  enonce: string;
  options: string[];
  bonne: number;
  explication: string | null;
}
interface RessourceStaff {
  id: string;
  competence: string;
  matiere: string;
  statut: 'EN_ATTENTE' | 'VALIDEE' | 'REFUSEE';
  modele: string | null;
  explication: ExplicationIa;
  exercices: QuestionStaff[];
  evaluation: QuestionStaff[];
  incertitudes: string[];
  controles: { calculsVerifies?: number; rejets?: string[]; avertissements?: string[] } | null;
}

function Questions({ titre, qs }: { titre: string; qs: QuestionStaff[] }) {
  const t = useTranslations('adaptatif');
  if (qs.length === 0) return null;
  return (
    <div>
      <h4 className="font-semibold text-text">{titre}</h4>
      <ol className="mt-2 flex flex-col gap-2">
        {qs.map((q) => (
          <li key={q.id} className="rounded-2xl border border-border p-3">
            <p className="flex flex-wrap items-center gap-2 font-semibold text-text">
              <Badge tone="neutral">{t(q.difficulte)}</Badge>
              {q.enonce}
            </p>
            <ul className="mt-1 list-disc ps-5 text-sm">
              {q.options.map((o, i) => (
                <li key={i} className={i === q.bonne ? 'font-semibold text-success' : ''}>
                  {o}
                  {i === q.bonne ? ` ✓ (${t('aiAnswers', { n: i + 1 })})` : ''}
                </li>
              ))}
            </ul>
            {q.explication && <p className="mt-1 text-sm text-muted">{q.explication}</p>}
          </li>
        ))}
      </ol>
    </div>
  );
}

function Carte({ r, onChange }: { r: RessourceStaff; onChange: () => void }) {
  const t = useTranslations('adaptatif');
  const erreurIa = useErreurIa();
  const [edition, setEdition] = useState(false);
  const [texte, setTexte] = useState(r.explication.explication_simple);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  async function agir(chemin: string, method: 'POST' | 'PUT', body?: unknown) {
    setEnvoi(true);
    setErreur(null);
    try {
      await api(`/parcours/ia/ressources/${r.id}${chemin}`, { method, body });
      setEdition(false);
      onChange();
    } catch (e) {
      setErreur(erreurIa(e));
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xl">
          {r.competence} <span className="text-base font-normal text-muted">· {r.matiere}</span>
        </h3>
        <span className="flex items-center gap-2">
          <BadgeIa court />
          <Badge
            tone={
              r.statut === 'VALIDEE' ? 'success' : r.statut === 'REFUSEE' ? 'danger' : 'warning'
            }
          >
            {t(`aiStatus_${r.statut}`)}
          </Badge>
        </span>
      </div>
      {edition ? (
        <Textarea
          label={t('aiEditSummary')}
          value={texte}
          rows={5}
          onChange={(e) => setTexte(e.target.value)}
        />
      ) : (
        <Explication e={r.explication} />
      )}
      <Questions titre={t('aiExercises')} qs={r.exercices} />
      <Questions titre={t('aiEvaluation')} qs={r.evaluation} />
      {r.incertitudes.length > 0 && (
        <div
          role="note"
          className="rounded-2xl border-2 border-dashed border-[#f5d76e] bg-[#fff8db] p-3 text-[#4a3b1a]"
        >
          <p className="font-semibold">⚠ {t('aiUncertain')}</p>
          <ul className="list-disc ps-5">
            {r.incertitudes.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
        </div>
      )}
      {r.controles && (
        <p className="text-sm text-muted">
          {t('aiChecks', {
            calculs: r.controles.calculsVerifies ?? 0,
            rejets: r.controles.rejets?.length ?? 0,
          })}
          {r.controles.rejets?.length ? ` — ${r.controles.rejets.join(' ; ')}` : ''}
        </p>
      )}
      {erreur && <Alert kind="error">{erreur}</Alert>}
      {r.statut === 'EN_ATTENTE' && (
        <div className="flex flex-wrap gap-2">
          <Button disabled={envoi} onClick={() => void agir('/valider', 'POST')}>
            {t('aiValidate')}
          </Button>
          {edition ? (
            <Button
              variant="secondary"
              disabled={envoi || texte.trim().length === 0}
              onClick={() =>
                void agir('', 'PUT', {
                  explication: { ...r.explication, explication_simple: texte },
                })
              }
            >
              {t('save')}
            </Button>
          ) : (
            <Button variant="secondary" onClick={() => setEdition(true)}>
              {t('edit')}
            </Button>
          )}
          <Button variant="danger" disabled={envoi} onClick={() => void agir('/refuser', 'POST')}>
            {t('aiRefuse')}
          </Button>
        </div>
      )}
    </Card>
  );
}

export function RessourcesIaStaff() {
  const t = useTranslations('adaptatif');
  const erreurIa = useErreurIa();
  const liste = useLoad<RessourceStaff[]>('/parcours/ia/ressources');
  const competences =
    useLoad<{ id: string; libelle: string; niveau: string; matiere: string }[]>(
      '/parcours/referentiel',
    );
  const [competenceId, setCompetenceId] = useState('');
  const [attente, setAttente] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function generer() {
    setAttente(true);
    setErreur(null);
    try {
      await api('/parcours/ia/ressources', { method: 'POST', body: { competenceId } });
      liste.reload();
    } catch (e) {
      setErreur(erreurIa(e));
    } finally {
      setAttente(false);
    }
  }

  const groupe = (statut: RessourceStaff['statut']) =>
    (liste.data ?? []).filter((r) => r.statut === statut);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`✨ ${t('aiStaffTitle')}`}
        description={t('aiStaffIntro')}
        actions={
          <Link href="/parcours-adaptatif" className={buttonClass('secondary', 'md')}>
            {t('sheetBack')}
          </Link>
        }
      />
      <Card className="flex flex-wrap items-end gap-3">
        <div className="min-w-64 flex-1">
          <Select
            label={t('aiStaffPick')}
            value={competenceId}
            onChange={(e) => setCompetenceId(e.target.value)}
          >
            <option value="" />
            {(competences.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.libelle} ({c.niveau} · {c.matiere})
              </option>
            ))}
          </Select>
        </div>
        <Button disabled={!competenceId || attente} onClick={() => void generer()}>
          ✨ {attente ? t('aiGenerating') : t('aiStaffGenerate')}
        </Button>
      </Card>
      {erreur && <Alert kind="error">{erreur}</Alert>}
      {(['EN_ATTENTE', 'VALIDEE', 'REFUSEE'] as const).map((s) => (
        <section key={s} aria-labelledby={`ri-${s}`} className="flex flex-col gap-4">
          <h2 id={`ri-${s}`} className="text-xl">
            {t(
              s === 'EN_ATTENTE'
                ? 'aiStaffPending'
                : s === 'VALIDEE'
                  ? 'aiStaffValidated'
                  : 'aiStaffRefused',
            )}
          </h2>
          {groupe(s).length === 0 ? (
            <p className="text-muted">{t('aiStaffNone')}</p>
          ) : (
            groupe(s).map((r) => <Carte key={r.id} r={r} onChange={liste.reload} />)
          )}
        </section>
      ))}
    </div>
  );
}
