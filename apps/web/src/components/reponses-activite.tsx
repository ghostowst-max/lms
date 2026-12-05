'use client';

import { Fragment, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ModaleRemarquesIa } from './remarques-ia';
import { Badge, Button, Icon, ICON_PATHS } from './ui';
import { useLoad } from '@/lib/use-load';

interface Question {
  cle: string;
  page: number;
  type: 'texte' | 'choix';
  attendu: string[];
  options?: string[];
  libelle?: string;
}
interface Tentative {
  q: string;
  r: string;
  ok: boolean | null;
  t: string;
}
interface Ligne {
  id: string;
  prenom: string;
  nom: string;
  classe: string | null;
  majLe: string | null;
  etat: Record<string, string>;
  tentatives: Tentative[];
  score: { bonnes: number; corrigees: number; repondues: number } | null;
}
interface Donnees {
  jeu: { id: string; titre: string };
  questions: Question[] | null;
  eleves: Ligne[];
}

/** Normalisation identique au livre (et au serveur) pour colorer les réponses. */
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[.\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Réponses des élèves à une activité (vue enseignant, sous l'éditeur de la leçon). */
export function ReponsesActivite({ jeuId }: { jeuId: string }) {
  const t = useTranslations('activite.reponses');
  const c = useTranslations('common');
  const { data, error, reload } = useLoad<Donnees>(`/jeux/${jeuId}/reponses`);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [ia, setIa] = useState<{ id: string; nom: string } | null>(null);
  const d = useTranslations('devoirs');

  if (error) return null;
  if (!data) return <p role="status">{c('loading')}</p>;
  const total = data.questions?.length ?? null;

  return (
    <section className="card mt-6 p-5 sm:p-6" aria-labelledby={`rep-${jeuId}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id={`rep-${jeuId}`} className="flex items-center gap-2.5 text-lg">
          <Icon d={ICON_PATHS.clipboard} size={20} className="text-primary" />
          {t('title', { title: data.jeu.titre })}
        </h2>
        <Button variant="secondary" size="sm" onClick={reload}>
          {t('refresh')}
        </Button>
      </div>
      {data.eleves.length === 0 ? (
        <p className="text-sm text-muted">{t('noStudents')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">{t('caption', { title: data.jeu.titre })}</caption>
            <thead>
              <tr className="text-start text-muted">
                <th scope="col" className="py-2 text-start">
                  {t('student')}
                </th>
                <th scope="col" className="py-2 text-start">
                  {t('class')}
                </th>
                <th scope="col" className="py-2 text-start">
                  {t('answered')}
                </th>
                <th scope="col" className="py-2 text-start">
                  {t('correct')}
                </th>
                <th scope="col" className="py-2 text-start">
                  {t('last')}
                </th>
                <th scope="col" className="py-2 text-start">
                  <span className="sr-only">{t('details')}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.eleves.map((e) => (
                <Fragment key={e.id}>
                  <tr>
                    <td className="py-2 font-semibold text-text">
                      {e.nom} {e.prenom}
                    </td>
                    <td className="py-2">{e.classe ?? '—'}</td>
                    <td className="py-2">
                      {e.score
                        ? total !== null
                          ? `${e.score.repondues} / ${total}`
                          : e.score.repondues
                        : '—'}
                    </td>
                    <td className="py-2">
                      {e.score && e.score.corrigees > 0 ? (
                        <Badge tone={e.score.bonnes === e.score.corrigees ? 'success' : 'neutral'}>
                          {e.score.bonnes} / {e.score.corrigees}
                        </Badge>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-2">{e.majLe ? new Date(e.majLe).toLocaleString() : '—'}</td>
                    <td className="flex flex-wrap justify-end gap-2 py-2">
                      {e.majLe && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setIa({ id: e.id, nom: `${e.prenom} ${e.nom}` })}
                          aria-label={d('aiBtnFor', { nom: `${e.prenom} ${e.nom}` })}
                        >
                          {d('aiBtn')}
                        </Button>
                      )}
                      {e.majLe && (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-expanded={ouvert === e.id}
                          onClick={() => setOuvert(ouvert === e.id ? null : e.id)}
                        >
                          {ouvert === e.id ? t('hide') : t('details')}
                        </Button>
                      )}
                    </td>
                  </tr>
                  {ouvert === e.id && (
                    <tr>
                      <td colSpan={6} className="bg-surface-2 p-3">
                        {data.questions ? (
                          <DetailLivre questions={data.questions} etat={e.etat} />
                        ) : (
                          <DetailTentatives tentatives={e.tentatives} />
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {ia && (
        <ModaleRemarquesIa
          url={`/adaptation/jeux/${jeuId}/eleves/${ia.id}/remarques`}
          titre={d('aiTitle', { nom: ia.nom })}
          onClose={() => setIa(null)}
        />
      )}
    </section>
  );
}

function Resultat({ ok }: { ok: boolean | null }) {
  const t = useTranslations('activite.reponses');
  if (ok === null) return <span className="text-muted">{t('notGraded')}</span>;
  return ok ? <Badge tone="success">{t('ok')}</Badge> : <Badge tone="danger">{t('ko')}</Badge>;
}

function DetailLivre({ questions, etat }: { questions: Question[]; etat: Record<string, string> }) {
  const t = useTranslations('activite.reponses');
  const choix = (q: Question, id: string | undefined) => {
    const i = id ? (q.options ?? []).indexOf(id) : -1;
    return i >= 0 ? t('choice', { n: i + 1 }) : '';
  };
  const repondues = questions.filter((q) => etat[q.cle]);
  if (repondues.length === 0) return <p className="text-muted">{t('nothing')}</p>;
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">{t('detailCaption')}</caption>
      <thead>
        <tr className="text-muted">
          <th scope="col" className="py-1 text-start">
            {t('page')}
          </th>
          <th scope="col" className="py-1 text-start">
            {t('answer')}
          </th>
          <th scope="col" className="py-1 text-start">
            {t('expected')}
          </th>
          <th scope="col" className="py-1 text-start">
            {t('result')}
          </th>
        </tr>
      </thead>
      <tbody>
        {repondues.map((q) => {
          const v = etat[q.cle] ?? '';
          const ok =
            q.attendu.length === 0
              ? null
              : q.type === 'choix'
                ? q.attendu.includes(v)
                : q.attendu.some((a) => norm(a) === norm(v));
          return (
            <tr key={q.cle}>
              <td className="py-1">
                {q.page}
                {q.libelle ? ` · ${q.libelle}` : ''}
              </td>
              <td className="py-1 font-semibold text-text">
                {q.type === 'choix' ? choix(q, v) : v}
              </td>
              <td className="py-1">
                {q.attendu.length === 0
                  ? t('free')
                  : q.type === 'choix'
                    ? choix(q, q.attendu[0])
                    : q.attendu.join(' / ')}
              </td>
              <td className="py-1">
                <Resultat ok={ok} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function DetailTentatives({ tentatives }: { tentatives: Tentative[] }) {
  const t = useTranslations('activite.reponses');
  if (tentatives.length === 0) return <p className="text-muted">{t('nothing')}</p>;
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">{t('detailCaption')}</caption>
      <thead>
        <tr className="text-muted">
          <th scope="col" className="py-1 text-start">
            {t('when')}
          </th>
          <th scope="col" className="py-1 text-start">
            {t('question')}
          </th>
          <th scope="col" className="py-1 text-start">
            {t('answer')}
          </th>
          <th scope="col" className="py-1 text-start">
            {t('result')}
          </th>
        </tr>
      </thead>
      <tbody>
        {[...tentatives].reverse().map((x, i) => (
          <tr key={i}>
            <td className="whitespace-nowrap py-1">{new Date(x.t).toLocaleString()}</td>
            <td className="py-1">{x.q}</td>
            <td className="py-1 font-semibold text-text">{x.r}</td>
            <td className="py-1">
              <Resultat ok={x.ok} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
