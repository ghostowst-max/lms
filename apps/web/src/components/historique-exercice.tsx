'use client';

import { FormEvent, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import {
  RESULTATS_HISTORIQUE,
  type HistoriqueExercice as Historique,
  type TentativeExercice,
} from '@lms/shared';
import { Alert, Badge, Button, Input, Select } from './ui';
import { CorrectionExercice } from './correction-exercice';
import { bornesDates } from '@/lib/exercices';
import { useLoad } from '@/lib/use-load';

const PAR_PAGE = 12;
const TEINTES = {
  CORRECT: 'success',
  PARTIEL: 'warning',
  INCORRECT: 'danger',
  EN_ATTENTE: 'neutral',
  EVALUE: 'info',
} as const;

type Source =
  | { exerciceId: string }
  | {
      devoirId: string;
      exercices: { exerciceId: string; titre: string }[];
      revision?: number;
    };

export function HistoriqueExercice(source: Source) {
  const t = useTranslations('exercices.detail');
  const c = useTranslations('exercices');
  const commun = useTranslations('common');
  const p = useTranslations('cours.library');
  const [filtres, setFiltres] = useState('');
  const [page, setPage] = useState(1);
  const [datesInvalides, setDatesInvalides] = useState(false);
  const params = new URLSearchParams(filtres);
  params.set('limit', String(PAR_PAGE));
  params.set('page', String(page));
  bornesDates(params);
  const devoir = 'devoirId' in source ? source : null;
  if (devoir?.revision) params.set('r', String(devoir.revision));
  const endpoint =
    'devoirId' in source ? `/devoirs/${source.devoirId}` : `/exercices/${source.exerciceId}`;
  const { data, error } = useLoad<Historique>(`${endpoint}/reponses?${params.toString()}`);
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PAR_PAGE));

  function filtrer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formulaire = new FormData(event.currentTarget);
    const depuis = String(formulaire.get('depuis') ?? '');
    const jusqua = String(formulaire.get('jusqua') ?? '');
    if (depuis && jusqua && depuis > jusqua) {
      setDatesInvalides(true);
      return;
    }
    const valeurs = new URLSearchParams();
    for (const [cle, valeur] of formulaire) {
      const texte = String(valeur).trim();
      if (texte) valeurs.set(cle, texte);
    }
    setDatesInvalides(false);
    setPage(1);
    setFiltres(valeurs.toString());
  }

  return (
    <section id="reponses" aria-labelledby="titre-reponses" className="mt-8 scroll-mt-5">
      <h2 id="titre-reponses" tabIndex={-1} className="text-2xl">
        {t('attempts')}
      </h2>
      <p className="mb-4 mt-1 text-muted">{t('scope')}</p>
      <form
        role="search"
        aria-label={t('filterAttempts')}
        onSubmit={filtrer}
        className="card mb-4 p-4 sm:p-5"
      >
        <div className="grid gap-x-4 sm:grid-cols-2 xl:grid-cols-3 [&>div]:min-w-0">
          <Input type="search" name="q" label={t('findStudent')} maxLength={100} />
          <Select name="resultat" label={t('verdict')}>
            <option value="">{c('all')}</option>
            <option value="ERREURS">{t('errorsOnly')}</option>
            {RESULTATS_HISTORIQUE.map((v) => (
              <option key={v} value={v}>
                {t(`results.${v}`)}
              </option>
            ))}
          </Select>
          {devoir ? (
            <Select name="exerciceId" label={t('exercise')}>
              <option value="">{c('all')}</option>
              {devoir.exercices.map((e) => (
                <option key={e.exerciceId} value={e.exerciceId}>
                  {e.titre}
                </option>
              ))}
            </Select>
          ) : (
            <Select name="contexte" label={t('context')}>
              <option value="">{c('all')}</option>
              {(['DEVOIR', 'LECON', 'ENTRAINEMENT'] as const).map((v) => (
                <option key={v} value={v}>
                  {t(`contexts.${v}`)}
                </option>
              ))}
            </Select>
          )}
          <Input type="date" name="depuis" label={t('answeredFrom')} />
          <Input
            type="date"
            name="jusqua"
            label={t('answeredUntil')}
            error={datesInvalides ? p('invalidDates') : undefined}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="secondary">
            {c('searchButton')}
          </Button>
          <Button
            type="reset"
            variant="ghost"
            onClick={() => {
              setDatesInvalides(false);
              setPage(1);
              setFiltres('');
            }}
          >
            {p('reset')}
          </Button>
        </div>
      </form>
      {error ? (
        <Alert kind="error">{commun('genericError')}</Alert>
      ) : !data ? (
        <p role="status" className="text-muted">
          {commun('loading')}
        </p>
      ) : (
        <>
          <dl className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
            {RESULTATS_HISTORIQUE.map((v) => (
              <div key={v} className="card p-3">
                <dt>
                  <Badge tone={TEINTES[v]}>{t(`results.${v}`)}</Badge>
                </dt>
                <dd className="mt-2 font-display text-2xl font-bold tabular-nums">
                  {data.bilan[v]}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mb-3 text-sm text-muted" role="status">
            {t('attemptCount', { count: data.total })}
          </p>
          {data.items.length === 0 && (
            <p className="card p-5 text-body">
              {filtres ? t('noMatchingAttempts') : t('noAttempts')}
            </p>
          )}
          <ul className="flex flex-col gap-3">
            {data.items.map((item) => (
              <li key={item.id}>
                <Tentative item={item} afficherExercice={Boolean(devoir)} />
              </li>
            ))}
          </ul>
          {pages > 1 && (
            <nav
              className="mt-4 flex flex-wrap items-center justify-between gap-3"
              aria-label={p('pagination')}
            >
              <span className="text-sm text-muted">{p('page', { page, pages })}</span>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  {p('previous')}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page >= pages}
                  onClick={() => setPage(page + 1)}
                >
                  {p('next')}
                </Button>
              </div>
            </nav>
          )}
        </>
      )}
    </section>
  );
}

function Tentative({
  item,
  afficherExercice,
}: {
  item: TentativeExercice;
  afficherExercice: boolean;
}) {
  const t = useTranslations('exercices.detail');
  const j = useTranslations('exercices.player');
  const format = useFormatter();
  const eleve = item.eleve ? `${item.eleve.prenom} ${item.eleve.nom}` : t('formerStudent');
  const contexte = item.devoir
    ? `${t('contexts.DEVOIR')} · ${item.devoir.titre} · ${item.devoir.classe}`
    : item.lecon
      ? `${t('contexts.LECON')} · ${item.lecon.titre}`
      : t('contexts.ENTRAINEMENT');

  return (
    <details className="card group">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 rounded-xl p-4 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block break-words font-bold text-text">{eleve}</span>
          <span className="block break-words text-sm text-muted">
            {afficherExercice ? item.exercice?.titre || t('exercise') : contexte}
          </span>
          <span className="text-sm text-muted">
            <time dateTime={item.repondueLe}>
              {format.dateTime(new Date(item.repondueLe), {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </time>
            {' · '}
            {j('attempt', { n: item.tentative })}
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-2">
          <Badge tone={TEINTES[item.resultat]}>{t(`results.${item.resultat}`)}</Badge>
          {item.score !== null && (
            <strong className="text-sm">
              {format.number(item.score, { style: 'percent', maximumFractionDigits: 1 })}
            </strong>
          )}
          <span
            aria-hidden="true"
            className="grid h-7 w-7 place-content-center rounded-full bg-primary-soft font-bold text-primary transition-transform group-open:rotate-45"
          >
            +
          </span>
        </span>
      </summary>
      <div className="min-w-0 space-y-3 border-t border-border px-4 py-4">
        <p className="text-sm text-muted">
          {t('version', { n: item.sujet.numero })} ·{' '}
          {t('duration', { seconds: Math.round(item.dureeMs / 1000) })} ·{' '}
          {t('hintsUsed', { count: item.indicesUtilises })}
        </p>
        {item.horsDelai && (
          <p className="rounded-xl bg-warning-bg p-3 font-semibold text-warning">
            {t('timeExceeded')}
          </p>
        )}
        <p className="whitespace-pre-wrap break-words font-semibold text-text">
          {item.sujet.enonce}
        </p>
        {item.sujet.contenu && item.reponse ? (
          <CorrectionExercice
            contenu={item.sujet.contenu}
            reponse={item.reponse}
            correction={item.correction}
          />
        ) : (
          <p className="text-muted">{t('responseUnavailable')}</p>
        )}
        {item.evaluation && (
          <div className="rounded-xl bg-surface-2 p-3 text-body">
            <p className="font-semibold text-text">
              {t('manualGrade')} · {item.evaluation.points}
              {item.evaluation.sur === null ? '' : ` / ${item.evaluation.sur}`}
            </p>
            {item.evaluation.commentaire && (
              <p className="mt-1 whitespace-pre-wrap break-words">{item.evaluation.commentaire}</p>
            )}
          </div>
        )}
      </div>
    </details>
  );
}
