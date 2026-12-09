'use client';

import { FormEvent, Suspense, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { BackLink } from '@/components/back-link';
import { DevoirEleve } from '@/components/devoir-eleve';
import { BoutonStudio } from '@/components/studio-shell';
import { SuppressionContenu } from '@/components/suppression-contenu';
import { HistoriqueExercice } from '@/components/historique-exercice';
import {
  Badge,
  Button,
  Icon,
  ICON_PATHS,
  Input,
  PageHeader,
  Select,
  Table,
  useToast,
} from '@/components/ui';
import { ModaleRemarquesIa } from '@/components/remarques-ia';
import type { CorrectionIa } from '@lms/shared';
import { api, apiText } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { type DetailDevoir, etatDevoir, TON_DEVOIR } from '@/lib/devoirs';
import { useLoad } from '@/lib/use-load';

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

function VueEnseignant({ d }: { d: DetailDevoir }) {
  const t = useTranslations('devoirs');
  const lib = useTranslations('devoirs.library');
  const c = useTranslations('common');
  const toast = useToast();
  const resultats = useLoad<LigneEleve[]>(`/devoirs/${d.id}/resultats`);
  const aCorriger = useLoad<ACorriger[]>(`/devoirs/${d.id}/a-corriger`);
  const [busy, setBusy] = useState(false);
  const [remarques, setRemarques] = useState<LigneEleve | null>(null);
  // Propositions de l'IA par réponse (pré-remplissent la note et le commentaire, non enregistrées).
  const [props, setProps] = useState<Record<string, Proposition | 'attente' | 'erreur'>>({});
  const [tout, setTout] = useState(false);
  const [revision, setRevision] = useState(0);
  const [nomRecherche, setNomRecherche] = useState('');
  const [remise, setRemise] = useState('');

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
      setRevision((n) => n + 1);
    } catch {
      toast('error', t('errPoints'));
    } finally {
      setBusy(false);
    }
  }

  const copies = aCorriger.data ?? [];
  const remises = { complet: 0, partiel: 0, absent: 0 };
  const normaliser = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
  const recherche = normaliser(nomRecherche);
  const lignes = (resultats.data ?? []).filter((r) => {
    const rendus = r.details.filter((x) => x.statut !== 'NON_RENDU').length;
    const etat = rendus === 0 ? 'absent' : rendus === d.items.length ? 'complet' : 'partiel';
    remises[etat]++;
    return (
      (!remise || etat === remise || (remise === 'correction' && r.enAttente)) &&
      recherche.split(/\s+/).every((mot) => normaliser(`${r.prenom} ${r.nom}`).includes(mot))
    );
  });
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
        {aCorriger.error ? (
          <p role="alert" className="text-danger">
            {c('genericError')}
          </p>
        ) : !aCorriger.data ? (
          <p role="status" className="text-muted">
            {c('loading')}
          </p>
        ) : (
          copies.length === 0 && (
            <p className="card flex items-center gap-3 p-5 text-muted">
              <Icon d={ICON_PATHS.check} size={20} className="text-success" />
              {t('nothingToGrade')}
            </p>
          )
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
        <h2 id="notes" className="mb-3 scroll-mt-5 text-xl">
          {t('results')}
        </h2>
        {resultats.error ? (
          <p role="alert" className="text-danger">
            {c('genericError')}
          </p>
        ) : !resultats.data ? (
          <p role="status" className="text-muted">
            {c('loading')}
          </p>
        ) : (
          <>
            <dl className="mb-4 grid gap-2 sm:grid-cols-3">
              {(['complet', 'partiel', 'absent'] as const).map((etat) => (
                <div key={etat} className="card p-3">
                  <dt>{lib(`submissions.${etat}`)}</dt>
                  <dd className="mt-1 text-2xl font-bold">{remises[etat]}</dd>
                </div>
              ))}
            </dl>
            <div className="grid gap-x-4 sm:grid-cols-2">
              <Input
                type="search"
                label={lib('findStudent')}
                value={nomRecherche}
                onChange={(e) => setNomRecherche(e.target.value)}
              />
              <Select
                label={lib('submission')}
                value={remise}
                onChange={(e) => setRemise(e.target.value)}
              >
                <option value="">{lib('allSubmissions')}</option>
                {(['complet', 'partiel', 'absent', 'correction'] as const).map((etat) => (
                  <option key={etat} value={etat}>
                    {lib(`submissions.${etat}`)}
                  </option>
                ))}
              </Select>
            </div>
            <Table
              caption={t('results')}
              empty={t('empty')}
              rows={lignes}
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
                    const ligne = r.details.find((y) => y.exerciceId === i.exerciceId);
                    if (!ligne || ligne.statut === 'NON_RENDU')
                      return <Badge>{t('notDone')}</Badge>;
                    const p = ligne.points;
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
          </>
        )}
      </section>
      <HistoriqueExercice devoirId={d.id} exercices={d.items} revision={revision} />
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
  const lib = useTranslations('devoirs.library');
  const c = useTranslations('common');
  const ex = useTranslations('exercices.detail');
  const format = useFormatter();
  const { id } = useParams<{ id: string }>();
  const retour = new URLSearchParams(useSearchParams().get('retour') ?? '').toString();
  const { user } = useAuth();
  const { data, error } = useLoad<DetailDevoir>(`/devoirs/${id}`);
  const eleve = user?.role === 'ELEVE';
  return (
    <AppShell>
      <BackLink href={`/devoirs${!eleve && retour ? `?${retour}` : ''}`}>
        {t('backToList')}
      </BackLink>
      {error && <p role="alert">{t('notFound')}</p>}
      {!error && !data && <p role="status">{c('loading')}</p>}
      {data && eleve && <DevoirEleve d={data} />}
      {data && !eleve && (
        <>
          <PageHeader
            title={data.titre}
            description={`${data.matiere.nom} · ${data.classe.nom} · ${data.classe.niveau.nom}`}
            actions={
              <>
                <BoutonStudio
                  href={`/devoirs/${id}/studio${retour ? `?retour=${encodeURIComponent(retour)}` : ''}`}
                  titre={data.titre}
                />
                <a className="btn btn-primary" href="#reponses">
                  {ex('attempts')}
                </a>
                <a className="btn btn-secondary" href="#notes">
                  {t('results')}
                </a>
                <ExportCsv devoirId={data.id} />
                {(user?.role === 'ADMINISTRATEUR' || user?.role === 'ENSEIGNANT') && (
                  <SuppressionContenu
                    type="devoirs"
                    id={id}
                    titre={data.titre}
                    retour={`/devoirs${retour ? `?${retour}` : ''}`}
                  />
                )}
              </>
            }
          />
          <section className="card mb-6 p-4 sm:p-5" aria-labelledby="fiche-devoir">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h2 id="fiche-devoir" className="text-xl">
                {lib('overview')}
              </h2>
              <Badge tone={TON_DEVOIR[etatDevoir(data)]}>{t(`state.${etatDevoir(data)}`)}</Badge>
            </div>
            <dl className="mb-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {(['ouvreLe', 'fermeLe'] as const).map((v) => (
                <div key={v}>
                  <dt className="text-muted">
                    {t(v === 'ouvreLe' ? 'fields.opens' : 'fields.closes')}
                  </dt>
                  <dd>
                    <time dateTime={data[v]}>
                      {format.dateTime(new Date(data[v]), {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </time>
                  </dd>
                </div>
              ))}
            </dl>
            {data.consigne && (
              <div className="mb-3">
                <h3 className="font-semibold">{t('fields.instructions')}</h3>
                <p className="whitespace-pre-wrap break-words text-body">{data.consigne}</p>
              </div>
            )}
            <h3 className="mb-2 font-semibold">{lib('rubric')}</h3>
            <ol className="list-decimal space-y-1 ps-5 text-sm">
              {data.items.map((item) => (
                <li key={item.exerciceId}>
                  {item.titre} · {lib('points', { points: item.points })}
                </li>
              ))}
            </ol>
          </section>
          <VueEnseignant d={data} />
        </>
      )}
    </AppShell>
  );
}

export default function DevoirPage() {
  const c = useTranslations('common');
  return (
    <RequireAuth roles={['ELEVE', 'ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <Suspense fallback={<p role="status">{c('loading')}</p>}>
        <Content />
      </Suspense>
    </RequireAuth>
  );
}
