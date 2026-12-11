'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { AlerteLacune } from '@lms/shared';
import { Alert, Badge, Button, Card, Modal } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';

export interface ExplicationIa {
  definition: string;
  explication_simple: string;
  methode: string[];
  exemples: { enonce: string; solution: string }[];
  erreurs_frequentes: string[];
  resume: string;
}

export interface RessourceIaEleve {
  id: string;
  competence: string;
  statut: string;
  modele: string | null;
  explication: ExplicationIa;
  exercices: {
    id: string;
    titre: string;
    difficulte: string;
    fait: boolean;
    score: number | null;
  }[];
  evaluation: {
    id: string;
    titre: string;
    difficulte: string;
    fait: boolean;
    score: number | null;
  }[];
  incertitudes: string[];
  avertissements: string[];
  programmeVerifie: boolean;
}

/** Message clair selon le code d'erreur renvoyé par le serveur (l'IA est toujours facultative). */
export function useErreurIa() {
  const t = useTranslations('adaptatif');
  return (e: unknown): string => {
    const code = e instanceof ApiError ? e.code : undefined;
    if (code === 'QUOTA_JOUR') return t('aiErrQuota');
    if (code === 'IA_BUDGET') return t('aiErrBudget');
    if (code === 'HORS_PROGRAMME') return t('aiErrProgram');
    if (code === 'REPONSE_INVALIDE') return t('aiErrInvalid');
    if (code === 'IA_INACTIVE' || code === 'IA_NON_CONFIGUREE' || code === 'IA_INJOIGNABLE')
      return t('aiErrOff');
    return t('aiErrOther');
  };
}

export function BadgeIa({ court = false }: { court?: boolean }) {
  const t = useTranslations('adaptatif');
  return <Badge tone="accent">✨ {t(court ? 'aiBadgeShort' : 'aiBadge')}</Badge>;
}

export function Explication({ e }: { e: ExplicationIa }) {
  const t = useTranslations('adaptatif');
  return (
    <div className="flex flex-col gap-3 text-text">
      <div>
        <h4 className="font-semibold">{t('aiDefinition')}</h4>
        <p className="whitespace-pre-line">{e.definition}</p>
      </div>
      <div className="rounded-2xl bg-primary-soft p-4">
        <h4 className="font-semibold">{t('aiSimple')}</h4>
        <p className="whitespace-pre-line">{e.explication_simple}</p>
      </div>
      {e.methode.length > 0 && (
        <div>
          <h4 className="font-semibold">{t('aiMethod')}</h4>
          <ol className="list-decimal space-y-1 ps-5">
            {e.methode.map((m, i) => (
              <li key={i}>{m.replace(/^\s*\d+\s*[.)]\s*/, '')}</li>
            ))}
          </ol>
        </div>
      )}
      {e.exemples.length > 0 && (
        <div>
          <h4 className="font-semibold">{t('aiExamples')}</h4>
          <ul className="flex flex-col gap-2">
            {e.exemples.map((x, i) => (
              <li key={i} className="rounded-2xl border border-border p-3">
                <p>{x.enonce}</p>
                <p className="mt-1 text-sm text-muted">
                  <strong>{t('aiSolution')} :</strong> {x.solution}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {e.erreurs_frequentes.length > 0 && (
        <div>
          <h4 className="font-semibold">{t('aiMistakes')}</h4>
          <ul className="list-disc space-y-1 ps-5">
            {e.erreurs_frequentes.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="rounded-2xl bg-surface-2 p-3">
        <strong>{t('aiSummary')} : </strong>
        {e.resume}
      </p>
    </div>
  );
}

function ListeExercices({ titre, items }: { titre: string; items: RessourceIaEleve['exercices'] }) {
  const t = useTranslations('adaptatif');
  if (items.length === 0) return null;
  return (
    <div>
      <h4 className="font-semibold text-text">{titre}</h4>
      <ul className="mt-2 flex flex-col gap-2">
        {items.map((x) => (
          <li
            key={x.id}
            className="flex flex-wrap items-center gap-3 rounded-2xl border border-border p-3"
          >
            <span className="min-w-0 flex-1 break-words text-text">{x.titre}</span>
            <Badge tone="neutral">{t(x.difficulte)}</Badge>
            {x.fait ? (
              <Badge tone="success">
                ✓ {t('aiDone')}
                {x.score !== null ? ` · ${Math.round(x.score * 100)} %` : ''}
              </Badge>
            ) : (
              <Link href={`/exercices/${x.id}/jouer`} className="btn btn-secondary btn-sm">
                {t('aiPlay')}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RessourceIaCarte({ r }: { r: RessourceIaEleve }) {
  const t = useTranslations('adaptatif');
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xl">{r.competence}</h3>
        <BadgeIa />
      </div>
      <p className="text-sm text-muted">{r.programmeVerifie ? t('aiProgram') : t('aiProgramNo')}</p>
      <Explication e={r.explication} />
      <ListeExercices titre={t('aiExercises')} items={r.exercices} />
      <ListeExercices titre={t('aiEvaluation')} items={r.evaluation} />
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
      {r.avertissements.length > 0 && (
        <details className="text-sm text-muted">
          <summary className="cursor-pointer">{t('aiWarnings')}</summary>
          <ul className="list-disc ps-5">
            {r.avertissements.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}

/** Bouton « Générer une remédiation personnalisée » d'une lacune. */
export function BoutonGenererIa({
  competenceId,
  onDone,
}: {
  competenceId: string;
  onDone: () => void;
}) {
  const t = useTranslations('adaptatif');
  const erreurIa = useErreurIa();
  const [attente, setAttente] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; texte: string } | null>(null);

  async function generer() {
    setAttente(true);
    setMsg(null);
    try {
      const r = await api<{ reutilisee: boolean }>('/parcours/ia/moi/remediations', {
        method: 'POST',
        body: { competenceId },
      });
      if (r.reutilisee) setMsg({ ok: true, texte: t('aiReused') });
      onDone();
    } catch (e) {
      setMsg({ ok: false, texte: erreurIa(e) });
    } finally {
      setAttente(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        size="sm"
        variant="secondary"
        className="self-start"
        disabled={attente}
        onClick={() => void generer()}
      >
        ✨ {attente ? t('aiGenerating') : t('aiGenerate')}
      </Button>
      {attente && (
        <p role="status" className="text-sm text-muted">
          {t('aiGenerating')}
        </p>
      )}
      {msg && (
        <Alert kind={msg.ok ? 'success' : 'error'} className="text-sm">
          {msg.texte}
        </Alert>
      )}
    </div>
  );
}

const CLE_IGNORE = 'lms-lacune-ignoree';
const DELAI_IGNORE_MS = 24 * 3600 * 1000;

function ignoree(competenceId: string): boolean {
  try {
    const t = Number(window.localStorage.getItem(`${CLE_IGNORE}:${competenceId}`));
    return t > 0 && Date.now() - t < DELAI_IGNORE_MS;
  } catch {
    return false;
  }
}

/**
 * Fenêtre affichée pendant un exercice quand l'élève cumule trop d'erreurs sur une compétence :
 * elle nomme la lacune et l'ancien cours concerné, puis l'élève choisit de créer un cours de
 * révision (IA), de voir ses lacunes ou de continuer (la question n'est pas reposée pendant 24 h).
 */
export function FenetreLacune({ alerte, onClose }: { alerte: AlerteLacune; onClose: () => void }) {
  const t = useTranslations('adaptatif');
  const erreurIa = useErreurIa();
  const [attente, setAttente] = useState(false);
  const [prete, setPrete] = useState(alerte.ressourceId !== null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [masquee] = useState(() => ignoree(alerte.competenceId));
  if (masquee) return null;

  function plusTard() {
    try {
      window.localStorage.setItem(`${CLE_IGNORE}:${alerte.competenceId}`, String(Date.now()));
    } catch {
      /* stockage indisponible : la fenêtre pourra revenir, sans gravité */
    }
    onClose();
  }

  async function creer() {
    setAttente(true);
    setErreur(null);
    try {
      await api('/parcours/ia/moi/remediations', {
        method: 'POST',
        body: { competenceId: alerte.competenceId },
      });
      setPrete(true);
    } catch (e) {
      setErreur(erreurIa(e));
    } finally {
      setAttente(false);
    }
  }

  return (
    <Modal open title={t('lacTitle')} onClose={plusTard}>
      <div className="flex flex-col gap-4 text-text">
        <p>
          {t('lacIntro', {
            competence: alerte.competence,
            matiere: alerte.matiere,
            niveau: alerte.niveau,
            taux: Math.round(alerte.taux * 100),
          })}
        </p>
        {alerte.ancienCours && (
          <p className="rounded-2xl bg-primary-soft p-3">
            {t('lacOldCourse', {
              titre: alerte.ancienCours.titre,
              niveau: alerte.ancienCours.niveau,
            })}{' '}
            <Link href={`/cours/${alerte.ancienCours.coursId}`} className="font-semibold underline">
              {t('lacOpenCourse')}
            </Link>
          </p>
        )}
        {prete ? (
          <p role="status" className="font-semibold">
            {t('lacReady')}
          </p>
        ) : (
          <p className="font-semibold">{t('lacAsk')}</p>
        )}
        {erreur && <Alert kind="error">{erreur}</Alert>}
        <div className="flex flex-wrap gap-2">
          {prete ? (
            <Link href="/parcours-intelligent#pi-ia" className="btn btn-primary">
              ✨ {t('lacOpenRevision')}
            </Link>
          ) : (
            <Button disabled={attente} onClick={() => void creer()}>
              ✨ {attente ? t('lacCreating') : t('lacCreate')}
            </Button>
          )}
          <Link href="/parcours-intelligent" className="btn btn-secondary">
            {t('lacSeeGaps')}
          </Link>
          <Button variant="ghost" disabled={attente} onClick={plusTard}>
            {t('lacSkip')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
