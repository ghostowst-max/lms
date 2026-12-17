'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Alert, Button, Icon, ICON_PATHS, Input, Select } from './ui';
import { Mascot } from './mascot';
import { CadreExerciceModele } from './cadre-exercice-modele';
import { api, ApiError } from '@/lib/api';
import { TexteGras } from './maitrise';
import { Jeu, ResultatTrace, segmenterTrous } from '@/lib/exercices';
import type { AlerteLacune } from '@lms/shared';
import { FenetreLacune } from './assistant-ia';
import { useAuth } from '@/lib/auth-context';

/**
 * Exercices d'un cahier : on tourne les pages, la page se remonte à chaque retour. Pour qu'une
 * réponse (ou la correction) ne disparaisse pas, l'état est gardé en mémoire le temps de la
 * séance (jamais écrit sur disque ; la vraie trace est enregistrée par le serveur).
 */
interface MemoCahier {
  jeu: Jeu & { indicesStudio?: string[] };
  rep: Record<string, unknown>;
  resultat: Pick<ResultatTrace, 'resultat' | 'tentative' | 'explication'> | null;
  traceId: string | null;
  reponseId: string;
}
const memoCahier = new Map<string, MemoCahier>();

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
      return { type: jeu.type, ordre: jeu.modele ? [] : asItems(c['elements']).map((e) => e.id) };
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
  studioPath,
  cahier = false,
}: {
  exerciceId: string;
  devoirId?: string;
  leconId?: string;
  onDone?: () => void;
  studioPath?: string;
  /** Mise en page « cahier » : zones de réponse écrites à la main, correction en marge. */
  cahier?: boolean;
}) {
  const t = useTranslations('exercices.player');
  const g = useTranslations('exercices.generation');
  const e = useTranslations('enfant');
  const c = useTranslations('common');
  const { user } = useAuth();
  const cle = `${user?.id ?? ''}:${exerciceId}:${leconId ?? ''}`;
  const [jeu, setJeu] = useState<(Jeu & { indicesStudio?: string[] }) | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [rep, setRep] = useState<Rep>({});
  const [resultat, setResultat] = useState<Pick<
    ResultatTrace,
    'resultat' | 'tentative' | 'explication'
  > | null>(null);
  // Identifiant de la trace = reponseId envoyé (clé primaire côté serveur) : pour l'aide de l'IA.
  const [traceId, setTraceId] = useState<string | null>(null);
  const [alerte, setAlerte] = useState<AlerteLacune | null>(null);
  const [indices, setIndices] = useState<string[]>([]);
  const [envoi, setEnvoi] = useState(false);
  const [reste, setReste] = useState<number | null>(null);
  const debut = useRef(0);
  const expirationEnvoyee = useRef(false);
  // Un identifiant par tentative : un renvoi apres coupure reseau reste sans effet (idempotence).
  const reponseId = useRef('');
  const qs = devoirId ? `?devoirId=${devoirId}` : leconId ? `?leconId=${leconId}` : '';

  const charger = useCallback(
    async (forcer = false) => {
      if (cahier && !studioPath) {
        const memo = forcer ? undefined : memoCahier.get(cle);
        if (forcer) memoCahier.delete(cle);
        if (memo) {
          setJeu(memo.jeu);
          setRep(memo.rep);
          setResultat(memo.resultat);
          setTraceId(memo.traceId);
          setIndices([]);
          setAlerte(null);
          setErreur(null);
          reponseId.current = memo.reponseId;
          debut.current = performance.now();
          expirationEnvoyee.current = true;
          setReste(null);
          return;
        }
      }
      setJeu(null);
      setResultat(null);
      setIndices([]);
      setTraceId(null);
      setAlerte(null);
      setErreur(null);
      try {
        const j = await api<Jeu & { indicesStudio?: string[] }>(
          studioPath ?? `/exercices/${exerciceId}/jouer${qs}`,
        );
        setJeu(j);
        setRep(initiale(j));
        reponseId.current = crypto.randomUUID();
        debut.current = performance.now();
        expirationEnvoyee.current = false;
        setReste(j.dureeMaxSec);
      } catch (e) {
        setErreur(e instanceof ApiError && e.status === 403 ? t('unavailable') : c('genericError'));
      }
    },
    [exerciceId, qs, studioPath, t, c, cahier, cle],
  );

  // Cahier : garde la réponse et la correction pendant la séance (voir `memoCahier`).
  useEffect(() => {
    if (!cahier || studioPath || !jeu) return;
    memoCahier.set(cle, { jeu, rep, resultat, traceId, reponseId: reponseId.current });
  }, [cahier, studioPath, cle, jeu, rep, resultat, traceId]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const envoyer = useCallback(
    async (donnees: Rep) => {
      if (!jeu || envoi || resultat) return;
      setEnvoi(true);
      try {
        const dureeMs = Math.round(performance.now() - debut.current);
        if (studioPath) {
          const r = await api<Pick<ResultatTrace, 'resultat' | 'tentative' | 'explication'>>(
            studioPath,
            {
              method: 'POST',
              body: { exerciceVersionId: jeu.exerciceVersionId, reponse: donnees, dureeMs },
            },
          );
          setResultat(r);
          return r.resultat.statut;
        }
        const r = await api<ResultatTrace>('/traces', {
          method: 'POST',
          body: {
            reponseId: reponseId.current,
            exerciceId: jeu.exerciceId,
            exerciceVersionId: jeu.exerciceVersionId,
            devoirId: jeu.devoirId ?? undefined,
            leconId: jeu.leconId ?? undefined,
            reponse: donnees,
            dureeMs,
            indicesUtilises: indices.length,
            repondueLe: new Date().toISOString(),
          },
        });
        setTraceId(reponseId.current);
        setResultat(r);
        setAlerte(r.alerteLacune ?? null);
        onDone?.();
        return r.resultat.statut;
      } catch {
        setErreur(c('genericError'));
      } finally {
        setEnvoi(false);
      }
    },
    [jeu, envoi, resultat, indices.length, onDone, studioPath, c],
  );

  // Minuteur : envoi automatique à l'échéance.
  const repRef = useRef(rep);
  repRef.current = rep;
  useEffect(() => {
    if (reste === null || resultat || !jeu) return;
    if (reste <= 0) {
      if (!envoi && !expirationEnvoyee.current) {
        expirationEnvoyee.current = true;
        void envoyer(repRef.current);
      }
      return;
    }
    const id = setTimeout(() => setReste((r) => (r === null ? r : r - 1)), 1000);
    return () => clearTimeout(id);
  }, [reste, resultat, jeu, envoi, envoyer]);

  async function indiceSuivant() {
    if (!jeu) return;
    if (studioPath) {
      setIndices((l) => {
        const indice = jeu.indicesStudio?.[l.length];
        return indice === undefined ? l : [...l, indice];
      });
      return;
    }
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
  const modele = jeu.modele;
  const statut = resultat?.resultat.statut ?? 'INCORRECT';
  /** Carte de résultat : couleurs « en relief » et humeur de la mascotte selon le statut. */
  const ton = {
    CORRECT: { fond: '#e8f9ee', bord: '#9fe0b6', texte: '#0f5130', humeur: 'cheer' as const },
    PARTIEL: { fond: '#fff4c2', bord: '#f5d76e', texte: '#5c4300', humeur: 'happy' as const },
    EN_ATTENTE: { fond: '#e6f1ff', bord: '#a9cdf5', texte: '#0b3f78', humeur: 'happy' as const },
    INCORRECT: { fond: '#fff0f0', bord: '#f6b4b6', texte: '#8a1c20', humeur: 'sad' as const },
  }[statut] ?? { fond: '#fff0f0', bord: '#f6b4b6', texte: '#8a1c20', humeur: 'sad' as const };

  return (
    <form
      onSubmit={submit}
      aria-labelledby="ex-titre"
      data-testid="player"
      data-modele={modele}
      className={cahier ? 'cah-exo' : 'card overflow-hidden'}
    >
      <div
        className={
          cahier
            ? 'cah-exo-tete'
            : `relative flex flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-8 ${modele ? '' : 'bandeau-enfant'}`
        }
        style={cahier ? undefined : { borderRadius: 0, boxShadow: 'none' }}
      >
        {!modele && !cahier && (
          <svg
            viewBox="0 0 600 120"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <circle cx="570" cy="10" r="70" fill="var(--hero-blob-1)" />
            <circle cx="20" cy="120" r="45" fill="var(--hero-blob-2)" />
            <circle cx="470" cy="95" r="8" fill="#ffd43b" />
          </svg>
        )}
        {cahier ? (
          <h3 id="ex-titre" className="cah-exo-titre">
            {jeu.titre}
          </h3>
        ) : (
          <h1 id="ex-titre" className="relative text-[clamp(1.5rem,2.6vw,2rem)] leading-tight">
            {jeu.titre}
          </h1>
        )}
        <div className="relative flex flex-wrap items-center gap-2">
          {jeu.modele && (
            <span className="rounded-full bg-white px-3 py-1 text-sm font-bold text-[#51289d]">
              {g(`models.${jeu.modele}.name`)}
            </span>
          )}
          <span className="inline-flex min-h-7 items-center rounded-full bg-white px-3 text-sm font-bold text-[#51289d]">
            {t('attempt', { n: jeu.tentative })}
            {jeu.tentativesMax ? ` / ${jeu.tentativesMax}` : ''}
          </span>
          {reste !== null && !fige && (
            <p
              role="timer"
              data-testid="timer"
              className="inline-flex min-h-7 items-center gap-1.5 rounded-full px-3 text-sm font-bold tabular-nums"
              style={
                reste <= 10
                  ? { background: '#fff0f0', color: '#a3161b' }
                  : { background: '#ffffff', color: '#0b3f78' }
              }
            >
              <Icon d={ICON_PATHS.clock} size={15} />
              {t('timeLeft', { s: reste })}
            </p>
          )}
        </div>
      </div>

      <div className={cahier ? 'cah-exo-corps' : 'px-5 py-6 sm:px-8 sm:py-8'}>
        {erreur && <Alert kind="error">{erreur}</Alert>}

        {modele && (
          <CadreExerciceModele
            key={reponseId.current}
            jeu={jeu}
            termine={fige}
            cahier={cahier}
            onBrouillon={setRep}
            onReponse={envoyer}
          />
        )}
        {!modele && (
          <>
            {!cahier && (
              <p className="mb-3 flex items-center gap-3 font-bold text-muted">
                <Mascot size={48} mood="happy" />
                {e('exRead')}
              </p>
            )}

            <fieldset disabled={fige || envoi} className="border-0 p-0">
              <legend
                className={
                  cahier
                    ? 'cah-enonce'
                    : 'mb-6 w-full whitespace-pre-wrap rounded-3xl border-2 border-border bg-surface-2 px-5 py-4 font-display text-xl font-semibold leading-relaxed text-text shadow-[0_4px_0_var(--relief)] sm:text-2xl'
                }
                data-testid="enonce"
              >
                {jeu.enonce}
              </legend>

              {jeu.type === 'QCM_UNIQUE' && (
                <div className="grid gap-2.5">
                  {asItems(co['options']).map((o, i) => (
                    <label key={o.id} className="choice">
                      <input
                        type="radio"
                        name="choix"
                        checked={rep['choix'] === o.id}
                        onChange={() => set({ choix: o.id })}
                      />
                      <Lettre i={i} />
                      {o.texte}
                    </label>
                  ))}
                </div>
              )}

              {jeu.type === 'QCM_MULTIPLE' && (
                <div className="grid gap-2.5">
                  {asItems(co['options']).map((o, i) => {
                    const choix = rep['choix'] as string[];
                    return (
                      <label key={o.id} className="choice">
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
                        <Lettre i={i} />
                        {o.texte}
                      </label>
                    );
                  })}
                </div>
              )}

              {jeu.type === 'VRAI_FAUX' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {[true, false].map((v) => (
                    <label key={String(v)} className="choice">
                      <input
                        type="radio"
                        name="vf"
                        checked={rep['valeur'] === v}
                        onChange={() => set({ valeur: v })}
                      />
                      <span
                        aria-hidden="true"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white"
                        style={{ background: v ? '#16a34a' : '#e5484d' }}
                      >
                        <Icon d={v ? ICON_PATHS.check : 'M6 6l12 12M18 6L6 18'} size={18} />
                      </span>
                      {v ? t('true') : t('false')}
                    </label>
                  ))}
                </div>
              )}

              {jeu.type === 'TEXTE_A_TROUS' && (
                <p className="text-xl font-semibold leading-[3.6rem] text-text">
                  {segmenterTrous(String(co['texte'] ?? '')).map((s, i) =>
                    s.trou ? (
                      <input
                        key={i}
                        aria-label={t('gap', { id: s.trou })}
                        className="field mx-1 inline-block w-40"
                        value={(rep['trous'] as Record<string, string>)[s.trou] ?? ''}
                        onChange={(e) =>
                          set({
                            trous: {
                              ...(rep['trous'] as object),
                              [s.trou as string]: e.target.value,
                            },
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
              {jeu.type === 'GLISSER_DEPOSER' && (
                <div>
                  {asItems(co['elements']).map((el) => (
                    <Select
                      key={el.id}
                      label={t('placeItem', { item: el.texte })}
                      value={(rep['placements'] as Record<string, string>)[el.id] ?? ''}
                      onChange={(e) =>
                        set({
                          placements: { ...(rep['placements'] as object), [el.id]: e.target.value },
                        })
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
                </div>
              )}

              {jeu.type === 'CLASSEMENT' && (
                <ol className="flex flex-col gap-2" aria-label={t('rankingList')}>
                  {(rep['ordre'] as string[]).map((id, i, arr) => {
                    const el = asItems(co['elements']).find((x) => x.id === id);
                    const bouger = (d: number) => {
                      const n = [...arr];
                      const [x] = n.splice(i, 1);
                      n.splice(i + d, 0, x as string);
                      set({ ordre: n });
                    };
                    return (
                      <li
                        key={id}
                        className="flex items-center gap-3 rounded-xl border-[1.5px] border-border bg-surface px-3 py-2"
                      >
                        <span
                          aria-hidden="true"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-sm font-bold text-primary-soft-fg"
                        >
                          {i + 1}
                        </span>
                        <span className="min-w-0 flex-1 font-medium text-text">{el?.texte}</span>
                        <button
                          type="button"
                          className="btn btn-icon h-9 min-h-9 w-9"
                          disabled={i === 0}
                          aria-label={t('moveUp', { item: el?.texte ?? '' })}
                          onClick={() => bouger(-1)}
                        >
                          <Icon d={ICON_PATHS.up} size={18} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-icon h-9 min-h-9 w-9"
                          disabled={i === arr.length - 1}
                          aria-label={t('moveDown', { item: el?.texte ?? '' })}
                          onClick={() => bouger(1)}
                        >
                          <Icon d={ICON_PATHS.down} size={18} />
                        </button>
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
                  <label htmlFor="ouverte" className="mb-1.5 block text-sm font-semibold text-text">
                    {t('yourAnswer')}
                  </label>
                  <textarea
                    id="ouverte"
                    className="field min-h-40"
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
          </>
        )}

        {indices.length > 0 && (
          <section
            aria-label={t('hints')}
            className="mt-6 flex gap-4 rounded-3xl border-2 p-5 shadow-[0_4px_0_#ecd27a]"
            style={{ background: '#fff9db', borderColor: '#f5d76e', color: '#2b2140' }}
          >
            <span
              aria-hidden="true"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white"
              style={{ background: 'linear-gradient(135deg, #ffb703, #fb6f24)' }}
            >
              <Icon d={ICON_PATHS.bulb} size={22} />
            </span>
            <div>
              <p className="font-display text-lg font-semibold text-[#5c4300]">{e('exHelp')}</p>
              <ol className="flex list-decimal flex-col gap-1 ps-5 text-lg">
                {indices.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ol>
            </div>
          </section>
        )}

        {!fige && (
          <div className="mt-8 flex flex-wrap gap-3">
            {!modele && (
              <Button type="submit" disabled={envoi} className="w-full text-lg sm:w-auto">
                <Icon d={ICON_PATHS.check} size={20} />
                {t('submit')}
              </Button>
            )}
            {indices.length < jeu.nbIndices && (
              <Button
                variant="secondary"
                className="w-full sm:w-auto"
                onClick={() => void indiceSuivant()}
              >
                <Icon d={ICON_PATHS.bulb} size={18} />
                {t('hint', { n: indices.length + 1, total: jeu.nbIndices })}
              </Button>
            )}
          </div>
        )}

        {/* Region toujours presente : le resultat qui s'y insere est annonce par les lecteurs d'ecran. */}
        <div aria-live="polite">
          {resultat && (
            <section className="mt-8">
              {cahier && (
                <div className="cah-correction" data-statut={statut}>
                  <p className="cah-correction-titre">
                    <Icon
                      d={statut === 'CORRECT' ? ICON_PATHS.check : 'M6 6l12 12M18 6L6 18'}
                      size={20}
                    />
                    <span data-testid="resultat">{t(`result.${statut}`)}</span>
                  </p>
                </div>
              )}
              <div
                hidden={cahier}
                className="relative flex items-center gap-4 overflow-hidden rounded-3xl border-2 p-5 sm:p-6"
                style={{
                  background: ton.fond,
                  borderColor: ton.bord,
                  boxShadow: `0 5px 0 ${ton.bord}`,
                  color: ton.texte,
                }}
              >
                {statut === 'CORRECT' && (
                  <svg
                    viewBox="0 0 400 120"
                    preserveAspectRatio="xMidYMid slice"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                  >
                    <circle cx="330" cy="20" r="6" fill="#ffd43b" />
                    <circle cx="370" cy="70" r="5" fill="#7225e0" />
                    <circle cx="300" cy="100" r="4" fill="#ff7ac6" />
                    <rect
                      x="350"
                      y="35"
                      width="9"
                      height="9"
                      rx="2"
                      fill="#1fc7c1"
                      transform="rotate(20 354 39)"
                    />
                    <rect
                      x="260"
                      y="15"
                      width="8"
                      height="8"
                      rx="2"
                      fill="#fb6f24"
                      transform="rotate(-15 264 19)"
                    />
                  </svg>
                )}
                <span className="relative shrink-0 rounded-full bg-white p-1.5">
                  <Mascot size={64} mood={ton.humeur} />
                </span>
                <div className="relative flex flex-col gap-1">
                  <p className="font-display text-2xl font-semibold">
                    {!cahier && <span data-testid="resultat">{t(`result.${statut}`)}</span>}
                  </p>
                  <p className="text-lg">{e(`ex${statut}`)}</p>
                </div>
              </div>
              {resultat.explication && (
                <p
                  className={
                    cahier
                      ? 'cah-explication'
                      : 'mt-5 rounded-2xl border-2 border-border bg-surface-2 p-5 text-lg'
                  }
                >
                  <strong>{t('explanation')} </strong>
                  {resultat.explication}
                </p>
              )}
              {traceId && statut !== 'CORRECT' && <AideIa traceId={traceId} statut={statut} />}
              {alerte && <FenetreLacune alerte={alerte} onClose={() => setAlerte(null)} />}
              {studioPath ||
              jeu.tentativesMax === null ||
              resultat.tentative < jeu.tentativesMax ? (
                <Button
                  variant={statut === 'CORRECT' ? 'secondary' : 'primary'}
                  className="mt-5 w-full text-lg sm:w-auto"
                  onClick={() => void charger(true)}
                >
                  <Icon d={ICON_PATHS.history} size={20} />
                  {t('retry')}
                </Button>
              ) : null}
            </section>
          )}
        </div>
      </div>
    </form>
  );
}

/** Couleurs des pastilles A, B, C, D (texte blanc lisible sur chacune). */
const COULEURS_LETTRE = ['#7225e0', '#0b7471', '#c2410c', '#be185d'];

/** Lettre d'une option (A, B, C…) : reperage visuel seulement, ignoree par les lecteurs d'ecran. */
function Lettre({ i }: { i: number }) {
  return (
    <span
      aria-hidden="true"
      className="lettre flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-base font-bold text-white"
      style={{ background: COULEURS_LETTRE[i % COULEURS_LETTRE.length] }}
    >
      {String.fromCharCode(65 + (i % 26))}
    </span>
  );
}

const ETINCELLE =
  'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z';

/**
 * Aide de l'IA après une réponse fausse ou partielle (« Comprendre mon erreur ») ou en attente de
 * correction (« Avis de l'IA », sans note). Une demande par réponse, quota quotidien côté serveur.
 */
function AideIa({ traceId, statut }: { traceId: string; statut: string }) {
  const t = useTranslations('exercices.player');
  const [etat, setEtat] = useState<'repos' | 'attente' | 'erreur'>('repos');
  const [aide, setAide] = useState<{
    explication: string;
    astuce: string;
    encouragement: string;
  } | null>(null);
  const [code, setCode] = useState('');

  async function demander() {
    setEtat('attente');
    try {
      setAide(await api(`/adaptation/moi/traces/${traceId}/explication`, { method: 'POST' }));
      setEtat('repos');
    } catch (e) {
      setCode(
        e instanceof ApiError ? ((e.details as { code?: string } | undefined)?.code ?? '') : '',
      );
      setEtat('erreur');
    }
  }

  if (aide)
    return (
      <div className="mt-5 flex flex-col gap-3 rounded-3xl border-2 border-primary bg-primary-soft p-5 text-lg text-text">
        <p className="flex items-center gap-2 font-display text-xl font-semibold">
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="currentColor"
            aria-hidden="true"
            className="text-primary"
          >
            <path d={ETINCELLE} />
          </svg>
          {statut === 'EN_ATTENTE' ? t('aiOpinionTitle') : t('aiExplainTitle')}
        </p>
        <p>
          <TexteGras texte={aide.explication} />
        </p>
        {aide.astuce && (
          <p className="rounded-2xl bg-white/70 p-3">
            <strong>{t('aiTip')} </strong>
            <TexteGras texte={aide.astuce} />
          </p>
        )}
        {aide.encouragement && <p className="font-semibold">{aide.encouragement}</p>}
        <p className="text-sm text-muted">{t('aiNote')}</p>
      </div>
    );
  return (
    <div className="mt-5">
      <Button
        type="button"
        variant="secondary"
        className="w-full text-lg sm:w-auto"
        disabled={etat === 'attente'}
        onClick={() => void demander()}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
          <path d={ETINCELLE} />
        </svg>
        {etat === 'attente'
          ? t('aiWorking')
          : statut === 'EN_ATTENTE'
            ? t('aiOpinion')
            : t('aiExplain')}
      </Button>
      {etat === 'erreur' && (
        <p role="alert" className="mt-3 rounded-2xl bg-danger-bg p-3 text-danger">
          {code === 'QUOTA_JOUR' ? t('aiQuota') : t('aiError')}
        </p>
      )}
    </div>
  );
}
