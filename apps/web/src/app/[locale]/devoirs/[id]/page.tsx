'use client';

import { FormEvent, useState } from 'react';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { BackLink } from '@/components/back-link';
import { Mascot } from '@/components/mascot';
import {
  Badge,
  Button,
  Icon,
  ICON_PATHS,
  Input,
  PageHeader,
  Table,
  useToast,
} from '@/components/ui';
import { ModaleRemarquesIa } from '@/components/remarques-ia';
import { Link } from '@/i18n/navigation';
import type { CorrectionIa } from '@lms/shared';
import { api, apiText } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useLoad } from '@/lib/use-load';

interface Detail {
  id: string;
  titre: string;
  consigne: string | null;
  ouvert: boolean;
  items: {
    exerciceId: string;
    points: number;
    titre: string;
    tentativesMax?: number | null;
  }[];
  mesResultats?: {
    total: number;
    sur: number;
    enAttente: boolean;
    details: {
      exerciceId: string;
      statut: string;
      points: number | null;
      tentatives: number;
      commentaire: string | null;
    }[];
  } | null;
}
interface LigneEleve {
  eleveId: string;
  prenom: string;
  nom: string;
  total: number;
  sur: number;
  enAttente: boolean;
  details: { exerciceId: string; points: number | null; statut: string }[];
}
interface ACorriger {
  traceId: string;
  prenom: string;
  nom: string;
  enonce: string;
  criteres: string[];
  sur: number;
  reponse: { texte?: string } | null;
}

/** Teinte du badge selon le resultat d'un exercice (le libelle reste ecrit). */
const TON_RESULTAT: Record<string, 'success' | 'warning' | 'danger' | 'info'> = {
  CORRECT: 'success',
  PARTIEL: 'warning',
  INCORRECT: 'danger',
  EN_ATTENTE: 'info',
};

/** Pastille de chaque exercice selon son résultat (couleur + ombre « en relief »). */
const PASTILLE: Record<string, { fond: string; ombre: string }> = {
  CORRECT: { fond: '#16a34a', ombre: '#0f6b31' },
  PARTIEL: { fond: '#ffb703', ombre: '#b26a00' },
  INCORRECT: { fond: '#e5484d', ombre: '#9b1c20' },
  EN_ATTENTE: { fond: '#1479d6', ombre: '#0b4f94' },
  NON_RENDU: { fond: 'var(--color-primary)', ombre: 'var(--relief-primary, #4b0fa8)' },
};

/** En-tête élève : titre et consigne de l'enseignant dans une bulle, à côté de la mascotte. */
function EnTeteEleve({ d }: { d: Detail }) {
  const e = useTranslations('enfant');
  const c = useTranslations('common');
  const points = d.items.reduce((s, i) => s + i.points, 0);
  return (
    <header className="mb-8 flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <h1 className="text-[clamp(1.8rem,3.6vw,2.6rem)] leading-tight">{d.titre}</h1>
        <p className="flex flex-wrap gap-2">
          <span className="rounded-full bg-primary-soft px-3 py-0.5 text-sm font-bold text-primary-soft-fg">
            {e('hwCount', { n: d.items.length, points })}
          </span>
        </p>
      </div>
      {d.consigne && (
        <div className="flex items-end gap-3">
          <span className="hidden shrink-0 sm:block">
            <Mascot size={72} mood="cheer" label={c('mascotAlt')} />
          </span>
          <div
            className="card relative flex-1 p-5"
            style={{ background: '#fff9db', borderColor: '#f5d76e' }}
          >
            <p className="mb-1 text-sm font-bold uppercase tracking-wide text-[#7a5b00]">
              {e('hwTeacher')}
            </p>
            <p className="whitespace-pre-wrap text-lg text-[#2b2140]">{d.consigne}</p>
          </div>
        </div>
      )}
    </header>
  );
}

function VueEleve({ d }: { d: Detail }) {
  const t = useTranslations('devoirs');
  const e = useTranslations('enfant');
  const x = useTranslations('exercices.player');
  const r = d.mesResultats;
  const pct = r && r.sur > 0 ? Math.round((r.total / r.sur) * 100) : 0;
  return (
    <div className="flex flex-col gap-8">
      {r && (
        <section
          aria-labelledby="mon-score"
          className="card flex flex-wrap items-center gap-5 p-5 sm:p-6"
          style={{ background: '#fff4c2', borderColor: '#f5d76e' }}
        >
          <span
            aria-hidden="true"
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-white"
            style={{
              background: 'linear-gradient(135deg, #ffb703, #fb6f24)',
              boxShadow: '0 4px 0 #c2410c',
            }}
          >
            <Icon d={ICON_PATHS.trophy} size={30} />
          </span>
          <div className="flex min-w-[12rem] flex-1 flex-col gap-2">
            <h2 id="mon-score" className="text-sm font-bold uppercase tracking-wide text-[#7a5b00]">
              {e('hwScore')}
            </h2>
            <p className="font-display text-3xl font-semibold text-[#24164a]" data-testid="ma-note">
              {t('myGrade', { total: r.total, sur: r.sur })}
              {r.enAttente ? ` — ${t('pendingGrading')}` : ''}
            </p>
            <span aria-hidden="true" className="jauge block max-w-md">
              <span style={{ width: `${pct}%`, background: '#fb6f24' }} />
            </span>
            {r.enAttente && <p className="text-[#4a3b1a]">{e('hwPending')}</p>}
          </div>
        </section>
      )}

      <section aria-labelledby="exos" className="flex flex-col gap-4">
        <h2 id="exos" className="text-2xl">
          <span className="surligne">{e('hwExercises')}</span>
        </h2>
        {!d.ouvert && <p className="font-semibold text-muted">{e('hwClosedHint')}</p>}
        <ol className="flex flex-col gap-3" aria-label={t('exercisesCaption')}>
          {d.items.map((i, n) => {
            const l = r?.details.find((y) => y.exerciceId === i.exerciceId);
            const statut = l?.statut ?? 'NON_RENDU';
            const p = PASTILLE[statut] ?? PASTILLE['NON_RENDU']!;
            const fait = statut === 'CORRECT';
            // Essais épuisés (ex. QCM de l'IA à un seul essai) : plus de lien vers le lecteur.
            const epuise = i.tentativesMax != null && (l?.tentatives ?? 0) >= i.tentativesMax;
            const jouable = d.ouvert && !epuise;
            return (
              <li
                key={i.exerciceId}
                className="relative flex min-h-20 items-center gap-4 rounded-2xl border-2 border-border bg-surface px-4 py-3 shadow-[0_3px_0_var(--relief)] transition-transform focus-within:-translate-y-0.5 hover:-translate-y-0.5 hover:border-primary"
              >
                <span
                  aria-hidden="true"
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-display text-xl font-bold text-white"
                  style={{ background: p.fond, boxShadow: `0 3px 0 ${p.ombre}` }}
                >
                  {fait ? <Icon d={ICON_PATHS.check} size={24} /> : n + 1}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2 text-sm font-bold text-muted">
                    {e('hwExercise', { n: n + 1 })}
                    <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs text-body">
                      {e('hwPoints', { n: i.points })}
                    </span>
                    {statut === 'NON_RENDU' ? (
                      <Badge>{t('notDone')}</Badge>
                    ) : (
                      <Badge tone={TON_RESULTAT[statut] ?? 'neutral'}>
                        {x(`result.${statut}`)}
                      </Badge>
                    )}
                  </span>
                  {jouable ? (
                    // Lien « étiré » : toute la ligne est cliquable, son nom reste le titre.
                    <Link
                      href={`/exercices/${i.exerciceId}/jouer?devoirId=${d.id}`}
                      className="font-display text-lg font-semibold text-text after:absolute after:inset-0 after:rounded-2xl after:content-['']"
                    >
                      {i.titre}
                    </Link>
                  ) : (
                    <span className="font-display text-lg font-semibold text-text">{i.titre}</span>
                  )}
                  {epuise && d.ouvert && (
                    <span className="text-sm font-semibold text-muted">{e('hwNoMoreTries')}</span>
                  )}
                  {l?.commentaire && <span className="text-sm text-body">« {l.commentaire} »</span>}
                </span>
                {jouable && (
                  <span
                    aria-hidden="true"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-white shadow-[0_3px_0_var(--relief-primary,#4b0fa8)]"
                  >
                    <Icon d={ICON_PATHS.play} size={20} />
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

function ExportCsv({ devoirId }: { devoirId: string }) {
  const t = useTranslations('devoirs');
  const c = useTranslations('common');
  const toast = useToast();
  async function exporter() {
    try {
      const csv = await apiText(`/devoirs/${devoirId}/notes.csv`);
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'notes.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast('error', c('genericError'));
    }
  }
  return (
    <Button variant="secondary" onClick={() => void exporter()}>
      <Icon d={ICON_PATHS.download} size={18} />
      {t('exportCsv')}
    </Button>
  );
}

const ETINCELLE =
  'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z';

type Proposition = CorrectionIa & { sur: number };

function VueEnseignant({ d }: { d: Detail }) {
  const t = useTranslations('devoirs');
  const c = useTranslations('common');
  const toast = useToast();
  const resultats = useLoad<LigneEleve[]>(`/devoirs/${d.id}/resultats`);
  const aCorriger = useLoad<ACorriger[]>(`/devoirs/${d.id}/a-corriger`);
  const [busy, setBusy] = useState(false);
  const [remarques, setRemarques] = useState<LigneEleve | null>(null);
  // Propositions de l'IA par réponse (pré-remplissent la note et le commentaire, non enregistrées).
  const [props, setProps] = useState<Record<string, Proposition | 'attente' | 'erreur'>>({});
  const [tout, setTout] = useState(false);

  async function proposer(traceId: string) {
    setProps((x) => ({ ...x, [traceId]: 'attente' }));
    try {
      const r = await api<{ resultat: CorrectionIa; sur: number }>(
        `/ia/traces/${traceId}/proposition`,
        { method: 'POST' },
      );
      setProps((x) => ({ ...x, [traceId]: { ...r.resultat, sur: r.sur } }));
    } catch {
      setProps((x) => ({ ...x, [traceId]: 'erreur' }));
    }
  }

  async function proposerTout() {
    setTout(true);
    // Une à la fois : respecte les limites du fournisseur et le budget.
    for (const a of aCorriger.data ?? []) {
      const p = props[a.traceId];
      if (!p || p === 'erreur') await proposer(a.traceId);
    }
    setTout(false);
  }

  async function noter(ev: FormEvent<HTMLFormElement>, traceId: string) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    setBusy(true);
    try {
      await api(`/traces/${traceId}/evaluation`, {
        method: 'POST',
        body: {
          points: Number(String(f.get('points')).replace(',', '.')),
          commentaire: String(f.get('commentaire') ?? '') || undefined,
        },
      });
      toast('success', t('graded'));
      resultats.reload();
      aCorriger.reload();
    } catch {
      toast('error', t('errPoints'));
    } finally {
      setBusy(false);
    }
  }

  const copies = aCorriger.data ?? [];
  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="a-corriger">
        <h2 id="a-corriger" className="mb-3 flex items-center gap-3 text-xl">
          {t('toGrade')}
          {copies.length > 0 && <Badge tone="warning">{copies.length}</Badge>}
          {copies.length > 0 && (
            <Button
              size="sm"
              variant="secondary"
              className="ms-auto"
              onClick={() => void proposerTout()}
              disabled={tout}
            >
              <svg
                viewBox="0 0 24 24"
                width="16"
                height="16"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d={ETINCELLE} />
              </svg>
              {tout ? t('aiProposing') : t('aiProposeAll')}
            </Button>
          )}
        </h2>
        {copies.length === 0 && (
          <p className="card flex items-center gap-3 p-5 text-muted">
            <Icon d={ICON_PATHS.check} size={20} className="text-success" />
            {t('nothingToGrade')}
          </p>
        )}
        <div className="flex flex-col gap-4">
          {copies.map((a) => {
            const p = props[a.traceId];
            const prop = p && typeof p === 'object' ? p : null;
            return (
              <form
                key={a.traceId}
                onSubmit={(ev) => void noter(ev, a.traceId)}
                aria-label={`${a.prenom} ${a.nom}`}
                className="card p-5 sm:p-6"
              >
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-sm font-bold text-primary-soft-fg"
                  >
                    {a.prenom[0]}
                    {a.nom[0]}
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-bold text-text">
                      {a.prenom} {a.nom}
                    </h3>
                    <p className="text-sm text-muted">{a.enonce}</p>
                  </div>
                </div>
                <blockquote className="my-4 whitespace-pre-wrap rounded-xl border-s-4 border-primary bg-surface-2 px-4 py-3 text-text">
                  {a.reponse?.texte}
                </blockquote>
                {a.criteres.length > 0 && (
                  <ul className="mb-4 list-disc ps-6 text-sm">
                    {a.criteres.map((cr) => (
                      <li key={cr}>{cr}</li>
                    ))}
                  </ul>
                )}
                {prop && (
                  <div
                    role="status"
                    className="mb-4 rounded-2xl border border-primary bg-primary-soft p-4 text-sm"
                  >
                    <p className="mb-1 flex items-center gap-2 font-bold text-text">
                      <svg
                        viewBox="0 0 24 24"
                        width="16"
                        height="16"
                        fill="currentColor"
                        aria-hidden="true"
                        className="text-primary"
                      >
                        <path d={ETINCELLE} />
                      </svg>
                      {t('aiProposal', {
                        note: prop.note.toLocaleString('fr-FR'),
                        sur: prop.sur.toLocaleString('fr-FR'),
                      })}
                    </p>
                    <p className="text-text">{prop.appreciation}</p>
                    {(prop.points_forts.length > 0 || prop.a_ameliorer.length > 0) && (
                      <ul className="mt-2 flex flex-col gap-0.5 text-body">
                        {prop.points_forts.map((x) => (
                          <li key={`f${x}`}>✓ {x}</li>
                        ))}
                        {prop.a_ameliorer.map((x) => (
                          <li key={`a${x}`}>→ {x}</li>
                        ))}
                      </ul>
                    )}
                    <p className="mt-2 text-xs text-muted">{t('aiProposalHint')}</p>
                  </div>
                )}
                {p === 'erreur' && (
                  <p role="alert" className="mb-4 rounded-xl bg-danger-bg p-3 text-sm text-danger">
                    {t('aiProposalError')}
                  </p>
                )}
                {/* La clé change avec la proposition : les champs sont pré-remplis, modifiables. */}
                <div
                  key={prop ? 'ia' : 'vide'}
                  className="grid gap-x-4 sm:grid-cols-[10rem_minmax(0,1fr)]"
                >
                  <Input
                    name="points"
                    label={t('pointsOutOf', { sur: a.sur })}
                    inputMode="decimal"
                    required
                    defaultValue={prop ? String(prop.note).replace('.', ',') : undefined}
                  />
                  <Input
                    name="commentaire"
                    label={t('comment')}
                    maxLength={2000}
                    defaultValue={
                      prop
                        ? `${prop.appreciation} ${t('aiAdviceShort')} ${prop.conseil}`.slice(
                            0,
                            2000,
                          )
                        : undefined
                    }
                  />
                </div>
                <div className="flex flex-wrap gap-3">
                  <Button type="submit" disabled={busy}>
                    <Icon d={ICON_PATHS.check} size={18} />
                    {prop ? t('aiValidate') : t('grade')}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={p === 'attente' || tout}
                    onClick={() => void proposer(a.traceId)}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      width="16"
                      height="16"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d={ETINCELLE} />
                    </svg>
                    {p === 'attente' ? t('aiProposing') : prop ? t('aiAgain') : t('aiPropose')}
                  </Button>
                </div>
              </form>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="notes">
        <h2 id="notes" className="sr-only">
          {t('results')}
        </h2>
        <Table
          caption={t('results')}
          empty={t('empty')}
          rows={resultats.data ?? []}
          rowKey={(r) => r.eleveId}
          columns={[
            {
              header: c('name'),
              cell: (r) => (
                <span className="font-semibold text-text">{`${r.nom} ${r.prenom}`}</span>
              ),
            },
            ...d.items.map((i) => ({
              header: i.titre,
              cell: (r: LigneEleve) => {
                const p = r.details.find((y) => y.exerciceId === i.exerciceId)?.points;
                return p === null || p === undefined ? (
                  <Badge tone="warning">{t('pendingShort')}</Badge>
                ) : (
                  `${p} / ${i.points}`
                );
              },
            })),
            {
              header: t('aiCol'),
              cell: (r: LigneEleve) =>
                r.details.every((x) => x.statut === 'NON_RENDU') ? (
                  <span className="text-sm text-muted">{t('aiNothing')}</span>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setRemarques(r)}
                    aria-label={t('aiBtnFor', { nom: `${r.prenom} ${r.nom}` })}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      width="16"
                      height="16"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d={ETINCELLE} />
                    </svg>
                    {t('aiBtn')}
                  </Button>
                ),
            },
            {
              header: t('total'),
              cell: (r) => (
                <span className="font-bold text-text">
                  {`${r.total} / ${r.sur}${r.enAttente ? ' *' : ''}`}
                </span>
              ),
            },
          ]}
        />
      </section>
      {remarques && (
        <ModaleRemarquesIa
          url={`/ia/devoirs/${d.id}/eleves/${remarques.eleveId}/remarques`}
          titre={t('aiTitle', { nom: `${remarques.prenom} ${remarques.nom}` })}
          onClose={() => setRemarques(null)}
        />
      )}
    </div>
  );
}

function Content() {
  const t = useTranslations('devoirs');
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { data, error } = useLoad<Detail>(`/devoirs/${id}`);
  const eleve = user?.role === 'ELEVE';
  return (
    <AppShell>
      <BackLink href="/devoirs">{t('backToList')}</BackLink>
      {error && <p role="alert">{t('notFound')}</p>}
      {data && eleve && (
        <>
          <EnTeteEleve d={data} />
          <VueEleve d={data} />
        </>
      )}
      {data && !eleve && (
        <>
          <PageHeader
            title={data.titre}
            description={
              data.consigne ? (
                <span className="whitespace-pre-wrap">{data.consigne}</span>
              ) : undefined
            }
            actions={<ExportCsv devoirId={data.id} />}
          />
          <VueEnseignant d={data} />
        </>
      )}
    </AppShell>
  );
}

export default function DevoirPage() {
  return (
    <RequireAuth roles={['ELEVE', 'ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <Content />
    </RequireAuth>
  );
}
