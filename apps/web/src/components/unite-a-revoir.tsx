'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CorrectionQuiz, EtatUniteARevoir, NoeudDoc, QuestionQuizEleve } from '@lms/shared';
import { Alert, Button, Card, Icon, ICON_PATHS } from './ui';
import { RichContent } from './rich-content';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/use-load';

interface LeconLue {
  id: string;
  titre: string;
  contenu: NoeudDoc;
}

/** Texte de la leçon sans les activités (on relit, on ne rejoue pas). */
const sansActivites = (doc: NoeudDoc): NoeudDoc => ({
  ...doc,
  content: (doc.content ?? []).filter((n) => n.type !== 'activite'),
});

/**
 * Rattrapage d'une unité dont l'activité a été ratée : 1) relire la leçon, 2) réussir un quiz
 * tiré des questions de ses activités. Tout est décidé et corrigé par le serveur.
 */
export function UniteARevoir({ coursId, leconId }: { coursId: string; leconId: string }) {
  const t = useTranslations('revision');
  const etat = useLoad<EtatUniteARevoir>(`/lecons/${leconId}/revision`);
  const lecon = useLoad<LeconLue>(`/lecons/${leconId}/lire`);
  const [reste, setReste] = useState(0);
  const [quiz, setQuiz] = useState<QuestionQuizEleve[] | null>(null);
  const [choix, setChoix] = useState<Record<string, number[]>>({});
  const [resultat, setResultat] = useState<CorrectionQuiz | null>(null);
  const [erreur, setErreur] = useState(false);
  const [occupe, setOccupe] = useState(false);

  const e = etat.data;
  useEffect(() => {
    if (!e) return;
    setReste(e.attenteSec);
    if (e.quiz) setQuiz(e.quiz);
  }, [e]);
  useEffect(() => {
    if (reste <= 0) return;
    const id = setTimeout(() => setReste((n) => Math.max(0, n - 1)), 1000);
    return () => clearTimeout(id);
  }, [reste]);

  const appeler = async <T,>(chemin: string, body?: object): Promise<T | null> => {
    setOccupe(true);
    setErreur(false);
    try {
      return await api<T>(`/lecons/${leconId}/revision${chemin}`, {
        method: 'POST',
        body: body ?? {},
      });
    } catch {
      setErreur(true);
      return null;
    } finally {
      setOccupe(false);
    }
  };

  const confirmer = async () => {
    if ((await appeler<EtatUniteARevoir>('/relu')) !== null) etat.reload();
  };
  const demarrer = async () => {
    const q = await appeler<QuestionQuizEleve[]>('/quiz');
    if (q) {
      setQuiz(q);
      setChoix({});
      setResultat(null);
    }
  };
  const valider = async () => {
    if (!quiz) return;
    const r = await appeler<CorrectionQuiz>('/quiz/reponses', {
      reponses: quiz.map((q) => ({ id: q.id, choix: choix[q.id] ?? [] })),
    });
    if (r) {
      setResultat(r);
      setQuiz(null);
      etat.reload();
    }
  };
  const basculer = (q: QuestionQuizEleve, i: number) =>
    setChoix((c) => {
      const actuel = c[q.id] ?? [];
      if (!q.multiple) return { ...c, [q.id]: [i] };
      return { ...c, [q.id]: actuel.includes(i) ? actuel.filter((x) => x !== i) : [...actuel, i] };
    });

  if (etat.error) return <Alert kind="error">{t('unavailable')}</Alert>;
  if (!e) return <p role="status">…</p>;
  const retour = `/cours/${coursId}/lecons/${leconId}`;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <Link href={retour} className="back-link">
        <Icon d={ICON_PATHS.back} size={16} className="rtl:-scale-x-100" />
        {t('backToLesson')}
      </Link>
      <h1 className="text-3xl">{t('title', { titre: e.titre })}</h1>

      {e.statut === 'REUSSIE' ? (
        <Card className="flex flex-col items-start gap-3">
          <h2 className="text-2xl">
            {resultat ? t('successTitle', { score: resultat.score }) : t('alreadyDone')}
          </h2>
          <p>{t('successBody')}</p>
          <Link href={retour} className="btn btn-primary">
            {t('continueCourse')}
          </Link>
        </Card>
      ) : (
        <>
          <p className="text-muted">
            {t('intro', { seuil: e.seuil, score: e.scoreActivite ?? 0 })}
          </p>

          {resultat && !resultat.reussi && (
            <Alert kind="error">
              <p className="font-bold">
                {t('failTitle', { score: resultat.score, seuil: resultat.seuil })}
              </p>
              <p>{t('failBody')}</p>
              {resultat.erreurs.length > 0 && (
                <ul className="mt-2 list-disc ps-5">
                  {resultat.erreurs.map((x) => (
                    <li key={x.id}>
                      {x.enonce}
                      {x.explication ? ` — ${x.explication}` : ''}
                    </li>
                  ))}
                </ul>
              )}
            </Alert>
          )}
          {erreur && <Alert kind="error">{t('error')}</Alert>}

          {!e.relue ? (
            <>
              <h2 className="text-xl">{t('step1')}</h2>
              <Card>
                {lecon.data ? (
                  <RichContent doc={sansActivites(lecon.data.contenu)} leconId={leconId} />
                ) : (
                  <p role="status">…</p>
                )}
              </Card>
              <div className="flex flex-wrap items-center gap-3">
                <Button onClick={() => void confirmer()} disabled={reste > 0 || occupe}>
                  <Icon d={ICON_PATHS.check} size={18} />
                  {t('reread')}
                </Button>
                {reste > 0 && (
                  <p role="status" className="text-sm text-muted">
                    {t('wait', { n: reste })}
                  </p>
                )}
              </div>
            </>
          ) : !quiz ? (
            <Card className="flex flex-col items-start gap-3">
              <h2 className="text-xl">{t('step2')}</h2>
              <p>{t('quizIntro', { seuil: e.seuil })}</p>
              <Button onClick={() => void demarrer()} disabled={occupe}>
                {t('startQuiz')}
              </Button>
            </Card>
          ) : (
            <form
              className="flex flex-col gap-4"
              onSubmit={(ev) => {
                ev.preventDefault();
                void valider();
              }}
            >
              <h2 className="text-xl">{t('step2')}</h2>
              {quiz.map((q, n) => (
                <fieldset key={q.id} className="card flex flex-col gap-2 p-4">
                  <legend className="px-1 font-bold">
                    {n + 1}. {q.enonce}
                  </legend>
                  {q.multiple && <p className="text-sm text-muted">{t('multiple')}</p>}
                  <div className="flex flex-col gap-2">
                    {q.choix.map((c, i) => (
                      <label key={i} className="choice">
                        <input
                          type={q.multiple ? 'checkbox' : 'radio'}
                          name={q.id}
                          checked={(choix[q.id] ?? []).includes(i)}
                          onChange={() => basculer(q, i)}
                        />
                        <span>{c}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
              <Button type="submit" disabled={occupe}>
                {t('submit')}
              </Button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
