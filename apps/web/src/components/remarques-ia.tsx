'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { RemarquesIa } from '@lms/shared';
import { TexteGras } from './maitrise';
import { Modal } from './ui';
import { api, ApiError } from '@/lib/api';

const ETINCELLE =
  'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z';
interface ReponseRemarques {
  resultat: RemarquesIa;
  usage: { modele: string; dureeMs: number };
  total: number;
  sur: number;
  questions: { numero: number; enonce: string; resultat: string }[];
}

/**
 * Fenêtre « Remarques de l'IA » (devoir, activité, livre ou jeu ; personnel ou élève) : bilan,
 * points forts, à travailler, conseils, détail des erreurs. L'appel part à l'ouverture.
 */
export function ModaleRemarquesIa({
  url,
  titre,
  onClose,
  pourEleve = false,
}: {
  /** Route POST de l'API qui renvoie les remarques. */
  url: string;
  titre: string;
  onClose: () => void;
  /** Textes adressés à l'élève (bilan de ses propres réponses). */
  pourEleve?: boolean;
}) {
  const t = useTranslations('devoirs');
  const [res, setRes] = useState<ReponseRemarques | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    let actif = true;
    api<ReponseRemarques>(url, { method: 'POST' })
      .then((x) => actif && setRes(x))
      .catch((e: unknown) => {
        if (!actif) return;
        const code =
          e instanceof ApiError ? ((e.details as { code?: string } | undefined)?.code ?? '') : '';
        setErreur(
          ['IA_INACTIVE', 'IA_BUDGET', 'INDISPONIBLE', 'QUOTA_JOUR', 'RIEN_RENDU'].includes(code)
            ? t(`aiErr.${code}`)
            : t('aiErr.OTHER'),
        );
      });
    return () => {
      actif = false;
    };
  }, [url, t]);

  const r = res?.resultat;
  return (
    <Modal open title={titre} onClose={onClose}>
      {!res && !erreur && (
        <p role="status" className="flex items-center gap-3 py-6 text-muted">
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="currentColor"
            aria-hidden="true"
            className="animate-pulse text-primary motion-reduce:animate-none"
          >
            <path d={ETINCELLE} />
          </svg>
          {t('aiThinking')}
        </p>
      )}
      {erreur && (
        <p role="alert" className="rounded-xl bg-danger-bg p-4 text-danger">
          {erreur}
        </p>
      )}
      {res && r && (
        <div className="flex flex-col gap-4">
          <p className="text-sm font-semibold text-muted">
            {t(pourEleve ? 'aiScoreStudent' : 'aiScore', { total: res.total, sur: res.sur })}
          </p>
          <p className="rounded-2xl rounded-ss-sm bg-primary-soft p-4 text-text">
            <TexteGras texte={r.bilan} />
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-success-bg p-4">
              <h3 className="mb-2 font-display font-bold text-success">{t('aiStrengths')}</h3>
              {r.points_forts.length ? (
                <ul className="flex list-disc flex-col gap-1 ps-5 text-sm text-text">
                  {r.points_forts.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">—</p>
              )}
            </div>
            <div className="rounded-2xl bg-warning-bg p-4">
              <h3 className="mb-2 font-display font-bold text-warning">{t('aiWork')}</h3>
              {r.a_travailler.length ? (
                <ul className="flex list-disc flex-col gap-1 ps-5 text-sm text-text">
                  {r.a_travailler.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">—</p>
              )}
            </div>
          </div>
          {r.conseils.length > 0 && (
            <div className="rounded-2xl border border-border p-4">
              <h3 className="mb-2 font-display font-bold text-text">{t('aiAdvice')}</h3>
              <ul className="flex list-disc flex-col gap-1 ps-5 text-sm">
                {r.conseils.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          )}
          {r.par_question.length > 0 && (
            <div>
              <h3 className="mb-2 font-display font-bold text-text">{t('aiPerQuestion')}</h3>
              <ol className="flex flex-col gap-2">
                {r.par_question.map((q) => {
                  const info = res.questions.find((x) => x.numero === q.numero);
                  return (
                    <li key={q.numero} className="rounded-xl bg-surface-2 p-3 text-sm">
                      <p className="font-semibold text-text">
                        {t('aiQuestion', { n: q.numero })}
                        {info ? ` — ${info.enonce}` : ''}
                      </p>
                      <p className="mt-1 text-body">{q.remarque}</p>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
          <p className="text-xs text-muted">
            {t(pourEleve ? 'aiFooterStudent' : 'aiFooter', {
              modele: res.usage.modele,
              duree: (res.usage.dureeMs / 1000).toFixed(1),
            })}
          </p>
        </div>
      )}
    </Modal>
  );
}
