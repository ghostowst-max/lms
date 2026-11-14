'use client';

import { FormEvent, useState } from 'react';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { Button, Input, Table, useToast } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { api, apiText } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useLoad } from '@/lib/use-load';

interface Detail {
  id: string;
  titre: string;
  consigne: string | null;
  ouvert: boolean;
  items: { exerciceId: string; points: number; titre: string }[];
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
  details: { exerciceId: string; points: number | null }[];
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

function VueEleve({ d }: { d: Detail }) {
  const t = useTranslations('devoirs');
  const x = useTranslations('exercices.player');
  const r = d.mesResultats;
  return (
    <>
      {d.consigne && <p className="mt-2 whitespace-pre-wrap">{d.consigne}</p>}
      {r && (
        <p className="mt-2 font-medium" data-testid="ma-note">
          {t('myGrade', { total: r.total, sur: r.sur })}
          {r.enAttente ? ` — ${t('pendingGrading')}` : ''}
        </p>
      )}
      <div className="mt-4">
        <Table
          caption={t('exercisesCaption')}
          empty={t('empty')}
          rows={d.items}
          rowKey={(i) => i.exerciceId}
          columns={[
            {
              header: t('fields.exercises'),
              cell: (i) =>
                d.ouvert ? (
                  <Link
                    href={`/exercices/${i.exerciceId}/jouer?devoirId=${d.id}`}
                    className="font-medium text-primary underline"
                  >
                    {i.titre}
                  </Link>
                ) : (
                  i.titre
                ),
            },
            { header: t('fields.points'), cell: (i) => i.points },
            {
              header: t('status'),
              cell: (i) => {
                const l = r?.details.find((y) => y.exerciceId === i.exerciceId);
                if (!l || l.statut === 'NON_RENDU') return t('notDone');
                return x(`result.${l.statut}`) + (l.commentaire ? ` — ${l.commentaire}` : '');
              },
            },
          ]}
        />
      </div>
    </>
  );
}

function VueEnseignant({ d }: { d: Detail }) {
  const t = useTranslations('devoirs');
  const c = useTranslations('common');
  const toast = useToast();
  const resultats = useLoad<LigneEleve[]>(`/devoirs/${d.id}/resultats`);
  const aCorriger = useLoad<ACorriger[]>(`/devoirs/${d.id}/a-corriger`);
  const [busy, setBusy] = useState(false);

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

  async function exporter() {
    try {
      const csv = await apiText(`/devoirs/${d.id}/notes.csv`);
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
    <>
      <div className="mt-4">
        <Button variant="secondary" onClick={() => void exporter()}>
          {t('exportCsv')}
        </Button>
      </div>

      <section aria-labelledby="a-corriger" className="mt-8">
        <h2 id="a-corriger" className="mb-2 text-xl font-semibold">
          {t('toGrade')}
        </h2>
        {(aCorriger.data ?? []).length === 0 && <p className="text-muted">{t('nothingToGrade')}</p>}
        {(aCorriger.data ?? []).map((a) => (
          <form
            key={a.traceId}
            onSubmit={(ev) => void noter(ev, a.traceId)}
            aria-label={`${a.prenom} ${a.nom}`}
            className="mb-4 rounded border border-border bg-surface p-4"
          >
            <h3 className="font-semibold">
              {a.prenom} {a.nom}
            </h3>
            <p className="mt-1 text-sm text-muted">{a.enonce}</p>
            <blockquote className="my-2 whitespace-pre-wrap border-s-4 border-border ps-3">
              {a.reponse?.texte}
            </blockquote>
            {a.criteres.length > 0 && (
              <ul className="mb-2 list-disc ps-6 text-sm">
                {a.criteres.map((cr) => (
                  <li key={cr}>{cr}</li>
                ))}
              </ul>
            )}
            <div className="grid gap-x-4 sm:grid-cols-2">
              <Input
                name="points"
                label={t('pointsOutOf', { sur: a.sur })}
                inputMode="decimal"
                required
              />
              <Input name="commentaire" label={t('comment')} />
            </div>
            <Button type="submit" disabled={busy}>
              {t('grade')}
            </Button>
          </form>
        ))}
      </section>

      <section aria-labelledby="notes" className="mt-8">
        <h2 id="notes" className="sr-only">
          {t('results')}
        </h2>
        <Table
          caption={t('results')}
          empty={t('empty')}
          rows={resultats.data ?? []}
          rowKey={(r) => r.eleveId}
          columns={[
            { header: c('name'), cell: (r) => `${r.nom} ${r.prenom}` },
            ...d.items.map((i) => ({
              header: i.titre,
              cell: (r: LigneEleve) => {
                const p = r.details.find((y) => y.exerciceId === i.exerciceId)?.points;
                return p === null || p === undefined ? t('pendingShort') : `${p} / ${i.points}`;
              },
            })),
            {
              header: t('total'),
              cell: (r) => `${r.total} / ${r.sur}${r.enAttente ? ' *' : ''}`,
            },
          ]}
        />
      </section>
    </>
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
      <p className="mb-4">
        <Link href="/devoirs" className="underline">
          {t('backToList')}
        </Link>
      </p>
      {error && <p role="alert">{t('notFound')}</p>}
      {data && (
        <>
          <h1 className="text-2xl font-bold">{data.titre}</h1>
          {eleve ? <VueEleve d={data} /> : <VueEnseignant d={data} />}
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
