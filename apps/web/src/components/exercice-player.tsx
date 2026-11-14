'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Alert, Button, Input, Select } from './ui';
import { api, ApiError } from '@/lib/api';
import { Jeu, ResultatTrace, segmenterTrous } from '@/lib/exercices';

type Rep = Record<string, unknown>;
interface Item {
  id: string;
  texte: string;
}
const asItems = (v: unknown): Item[] => (Array.isArray(v) ? (v as Item[]) : []);

/** Réponse vide correspondant au type (garantit toujours un envoi valide). */
function initiale(jeu: Jeu): Rep {
  const c = jeu.contenu;
  switch (jeu.type) {
    case 'QCM_UNIQUE':
      return { type: jeu.type, choix: '' };
    case 'QCM_MULTIPLE':
      return { type: jeu.type, choix: [] };
    case 'VRAI_FAUX':
      return { type: jeu.type, valeur: true };
    case 'TEXTE_A_TROUS':
      return { type: jeu.type, trous: {} };
    case 'ASSOCIATION':
      return { type: jeu.type, liens: {} };
    case 'GLISSER_DEPOSER':
      return { type: jeu.type, placements: {} };
    case 'CLASSEMENT':
      return { type: jeu.type, ordre: asItems(c['elements']).map((e) => e.id) };
    case 'REPONSE_COURTE':
    case 'OUVERTE':
      return { type: jeu.type, texte: '' };
    default:
      return { type: jeu.type, formule: '' };
  }
}

export function ExercicePlayer({
  exerciceId,
  devoirId,
  leconId,
  onDone,
}: {
  exerciceId: string;
  devoirId?: string;
  leconId?: string;
  onDone?: () => void;
}) {
  const t = useTranslations('exercices.player');
  const c = useTranslations('common');
  const [jeu, setJeu] = useState<Jeu | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [rep, setRep] = useState<Rep>({});
  const [resultat, setResultat] = useState<ResultatTrace | null>(null);
  const [indices, setIndices] = useState<string[]>([]);
  const [envoi, setEnvoi] = useState(false);
  const [reste, setReste] = useState<number | null>(null);
  const debut = useRef(0);
  // Un identifiant par tentative : un renvoi apres coupure reseau reste sans effet (idempotence).
  const reponseId = useRef('');
  const qs = devoirId ? `?devoirId=${devoirId}` : leconId ? `?leconId=${leconId}` : '';

  const charger = useCallback(async () => {
    setJeu(null);
    setResultat(null);
    setIndices([]);
    setErreur(null);
    try {
      const j = await api<Jeu>(`/exercices/${exerciceId}/jouer${qs}`);
      setJeu(j);
      setRep(initiale(j));
      reponseId.current = crypto.randomUUID();
      debut.current = performance.now();
      setReste(j.dureeMaxSec);
    } catch (e) {
      setErreur(e instanceof ApiError && e.status === 403 ? t('unavailable') : c('genericError'));
    }
  }, [exerciceId, qs, t, c]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const envoyer = useCallback(
    async (donnees: Rep) => {
      if (!jeu || envoi || resultat) return;
      setEnvoi(true);
      try {
        const r = await api<ResultatTrace>('/traces', {
          method: 'POST',
          body: {
            reponseId: reponseId.current,
            exerciceId: jeu.exerciceId,
            exerciceVersionId: jeu.exerciceVersionId,
            devoirId: jeu.devoirId ?? undefined,
            leconId: jeu.leconId ?? undefined,
            reponse: donnees,
            dureeMs: Math.round(performance.now() - debut.current),
            indicesUtilises: indices.length,
            repondueLe: new Date().toISOString(),
          },
        });
        setResultat(r);
        onDone?.();
      } catch {
        setErreur(c('genericError'));
      } finally {
        setEnvoi(false);
      }
    },
    [jeu, envoi, resultat, indices.length, onDone, c],
  );

  // Minuteur : envoi automatique à l'échéance.
  const repRef = useRef(rep);
  repRef.current = rep;
  useEffect(() => {
    if (reste === null || resultat || !jeu) return;
    if (reste <= 0) {
      void envoyer(repRef.current);
      return;
    }
    const id = setTimeout(() => setReste((r) => (r === null ? r : r - 1)), 1000);
    return () => clearTimeout(id);
  }, [reste, resultat, jeu, envoyer]);

  async function indiceSuivant() {
    if (!jeu) return;
    try {
      const r = await api<{ texte: string }>(
        `/exercices/${jeu.exerciceId}/indices/${indices.length + 1}${qs}`,
      );
      setIndices((l) => [...l, r.texte]);
    } catch {
      setErreur(c('genericError'));
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    void envoyer(rep);
  }

  if (erreur && !jeu) return <Alert kind="error">{erreur}</Alert>;
  if (!jeu) return <p role="status">{c('loading')}</p>;

  const co = jeu.contenu;
  const set = (patch: Rep) => setRep((r) => ({ ...r, ...patch }));
  const fige = !!resultat;

  return (
    <form onSubmit={submit} aria-labelledby="ex-titre" data-testid="player">
      <h1 id="ex-titre" className="text-2xl font-bold">
        {jeu.titre}
      </h1>
      <p className="mt-1 text-sm text-muted">
        {t('attempt', { n: jeu.tentative })}
        {jeu.tentativesMax ? ` / ${jeu.tentativesMax}` : ''}
      </p>
      {reste !== null && !fige && (
        <p role="timer" className="mt-1 font-medium" data-testid="timer">
          {t('timeLeft', { s: reste })}
        </p>
      )}
      {erreur && <Alert kind="error">{erreur}</Alert>}

      <fieldset disabled={fige || envoi} className="mt-4 border-0 p-0">
        <legend className="mb-3 whitespace-pre-wrap text-lg" data-testid="enonce">
          {jeu.enonce}
        </legend>

        {jeu.type === 'QCM_UNIQUE' &&
          asItems(co['options']).map((o) => (
            <label key={o.id} className="flex min-h-11 items-center gap-2">
              <input
                type="radio"
                name="choix"
                checked={rep['choix'] === o.id}
                onChange={() => set({ choix: o.id })}
              />
              {o.texte}
            </label>
          ))}

        {jeu.type === 'QCM_MULTIPLE' &&
          asItems(co['options']).map((o) => {
            const choix = rep['choix'] as string[];
            return (
              <label key={o.id} className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  checked={choix.includes(o.id)}
                  onChange={() =>
                    set({
                      choix: choix.includes(o.id)
                        ? choix.filter((x) => x !== o.id)
                        : [...choix, o.id],
                    })
                  }
                />
                {o.texte}
              </label>
            );
          })}

        {jeu.type === 'VRAI_FAUX' &&
          [true, false].map((v) => (
            <label key={String(v)} className="flex min-h-11 items-center gap-2">
              <input
                type="radio"
                name="vf"
                checked={rep['valeur'] === v}
                onChange={() => set({ valeur: v })}
              />
              {v ? t('true') : t('false')}
            </label>
          ))}

        {jeu.type === 'TEXTE_A_TROUS' && (
          <p className="leading-12">
            {segmenterTrous(String(co['texte'] ?? '')).map((s, i) =>
              s.trou ? (
                <input
                  key={i}
                  aria-label={t('gap', { id: s.trou })}
                  className="mx-1 min-h-11 w-40 rounded border border-border bg-surface px-2"
                  value={(rep['trous'] as Record<string, string>)[s.trou] ?? ''}
                  onChange={(e) =>
                    set({
                      trous: { ...(rep['trous'] as object), [s.trou as string]: e.target.value },
                    })
                  }
                />
              ) : (
                <span key={i}>{s.texte}</span>
              ),
            )}
          </p>
        )}

        {jeu.type === 'ASSOCIATION' &&
          asItems(co['gauche']).map((g) => (
            <Select
              key={g.id}
              label={g.texte}
              value={(rep['liens'] as Record<string, string>)[g.id] ?? ''}
              onChange={(e) =>
                set({ liens: { ...(rep['liens'] as object), [g.id]: e.target.value } })
              }
            >
              <option value="">{t('choose')}</option>
              {asItems(co['droite']).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.texte}
                </option>
              ))}
            </Select>
          ))}

        {/* Alternative clavier au glisser-déposer : chaque élément se place via une liste. */}
        {jeu.type === 'GLISSER_DEPOSER' &&
          asItems(co['elements']).map((el) => (
            <Select
              key={el.id}
              label={t('placeItem', { item: el.texte })}
              value={(rep['placements'] as Record<string, string>)[el.id] ?? ''}
              onChange={(e) =>
                set({ placements: { ...(rep['placements'] as object), [el.id]: e.target.value } })
              }
            >
              <option value="">{t('choose')}</option>
              {asItems(co['zones']).map((z) => (
                <option key={z.id} value={z.id}>
                  {z.texte}
                </option>
              ))}
            </Select>
          ))}

        {jeu.type === 'CLASSEMENT' && (
          <ol className="list-decimal ps-6" aria-label={t('rankingList')}>
            {(rep['ordre'] as string[]).map((id, i, arr) => {
              const el = asItems(co['elements']).find((x) => x.id === id);
              const bouger = (d: number) => {
                const n = [...arr];
                const [x] = n.splice(i, 1);
                n.splice(i + d, 0, x as string);
                set({ ordre: n });
              };
              return (
                <li key={id} className="mb-2">
                  <span className="me-3">{el?.texte}</span>
                  <Button
                    variant="secondary"
                    disabled={i === 0}
                    aria-label={t('moveUp', { item: el?.texte ?? '' })}
                    onClick={() => bouger(-1)}
                  >
                    ↑
                  </Button>{' '}
                  <Button
                    variant="secondary"
                    disabled={i === arr.length - 1}
                    aria-label={t('moveDown', { item: el?.texte ?? '' })}
                    onClick={() => bouger(1)}
                  >
                    ↓
                  </Button>
                </li>
              );
            })}
          </ol>
        )}

        {jeu.type === 'REPONSE_COURTE' && (
          <Input
            label={t('yourAnswer')}
            value={String(rep['texte'] ?? '')}
            inputMode={co['numerique'] ? 'decimal' : 'text'}
            onChange={(e) => set({ texte: e.target.value })}
          />
        )}

        {jeu.type === 'OUVERTE' && (
          <div>
            <label htmlFor="ouverte" className="mb-1 block font-medium">
              {t('yourAnswer')}
            </label>
            <textarea
              id="ouverte"
              className="block min-h-40 w-full rounded border border-border bg-surface px-3 py-2"
              value={String(rep['texte'] ?? '')}
              onChange={(e) => set({ texte: e.target.value })}
            />
          </div>
        )}

        {jeu.type === 'MATHS' && (
          <Input
            label={t('yourFormula')}
            hint={t('formulaHint')}
            autoComplete="off"
            spellCheck={false}
            value={String(rep['formule'] ?? '')}
            onChange={(e) => set({ formule: e.target.value })}
          />
        )}
      </fieldset>

      {indices.length > 0 && (
        <section aria-label={t('hints')} className="mt-4">
          <ol className="list-decimal ps-6">
            {indices.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ol>
        </section>
      )}

      {!fige && (
        <div className="mt-4 flex flex-wrap gap-3">
          <Button type="submit" disabled={envoi}>
            {t('submit')}
          </Button>
          {indices.length < jeu.nbIndices && (
            <Button variant="secondary" onClick={() => void indiceSuivant()}>
              {t('hint', { n: indices.length + 1, total: jeu.nbIndices })}
            </Button>
          )}
        </div>
      )}

      {resultat && (
        <section className="mt-6" aria-live="polite">
          <Alert kind={resultat.resultat.statut === 'CORRECT' ? 'success' : 'error'}>
            <span data-testid="resultat">{t(`result.${resultat.resultat.statut}`)}</span>
          </Alert>
          {resultat.explication && (
            <p className="mb-4">
              <strong>{t('explanation')} </strong>
              {resultat.explication}
            </p>
          )}
          {jeu.tentativesMax === null || resultat.tentative < jeu.tentativesMax ? (
            <Button variant="secondary" onClick={() => void charger()}>
              {t('retry')}
            </Button>
          ) : null}
        </section>
      )}
    </form>
  );
}
