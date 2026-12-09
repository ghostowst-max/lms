'use client';

import { Suspense, useState, type FormEvent } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { BackLink } from '@/components/back-link';
import { ChoixUniteExercice, type UniteChoisie } from '@/components/choix-unite-exercice';
import { CorrectionExercice } from '@/components/correction-exercice';
import { HistoriqueExercice } from '@/components/historique-exercice';
import { BoutonStudio } from '@/components/studio-shell';
import { SuppressionContenu } from '@/components/suppression-contenu';
import { Alert, Badge, Button, Icon, ICON_PATHS, PageHeader, useToast } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { ExerciceDetail } from '@/lib/exercices';
import { useLoad } from '@/lib/use-load';

function Emplacements({ exercice, recharge }: { exercice: ExerciceDetail; recharge: () => void }) {
  const t = useTranslations('exercices.emplacement');
  const c = useTranslations('common');
  const { user } = useAuth();
  const toast = useToast();
  const [ouvert, setOuvert] = useState(false);
  const [unite, setUnite] = useState<UniteChoisie | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const editable =
    exercice.statut !== 'ARCHIVE' &&
    (user?.role === 'ADMINISTRATEUR' || user?.id === exercice.auteurId);

  async function rattacher(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!unite || envoi) return;
    setEnvoi(true);
    setErreur(null);
    try {
      await api(`/exercices/${exercice.id}/unites/${unite.unite.id}`, { method: 'PUT' });
      toast('success', t('attached'));
      setUnite(null);
      setOuvert(false);
      recharge();
    } catch (err) {
      const message =
        err instanceof ApiError ? (err.details as { message?: unknown })?.message : null;
      setErreur(typeof message === 'string' ? message : c('genericError'));
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <section className="card mb-4 space-y-3 p-4 sm:p-5" aria-labelledby="titre-emplacements">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="titre-emplacements" className="text-xl">
          {t('title')}
        </h2>
        {editable && !ouvert && (
          <Button variant="secondary" onClick={() => setOuvert(true)}>
            {t('attach')}
          </Button>
        )}
      </div>
      {exercice.emplacements.length ? (
        <ul className="space-y-2">
          {exercice.emplacements.map(({ cours, section, sousSection, unite }) => (
            <li key={unite.id} className="text-sm">
              <Link
                className="font-semibold text-primary underline"
                href={`/cours/${cours.id}/lecons/${unite.id}`}
              >
                {[cours, section, sousSection, unite].map((x) => x.titre).join(' › ')}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">{t('noneLinked')}</p>
      )}
      {ouvert && (
        <form onSubmit={rattacher} className="space-y-3">
          <fieldset disabled={envoi} className="space-y-3">
            <ChoixUniteExercice
              obligatoire
              onChange={setUnite}
              matiereId={exercice.matiereId}
              niveauId={exercice.niveauId}
            />
            {erreur && <Alert kind="error">{erreur}</Alert>}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={!unite || envoi}>
                {t('attach')}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setOuvert(false);
                  setUnite(null);
                  setErreur(null);
                }}
              >
                {c('cancel')}
              </Button>
            </div>
          </fieldset>
        </form>
      )}
    </section>
  );
}

function Detail({ id, retour }: { id: string; retour: string }) {
  const t = useTranslations('exercices');
  const d = useTranslations('exercices.detail');
  const c = useTranslations('common');
  const format = useFormatter();
  const { user } = useAuth();
  const { data, error, reload } = useLoad<ExerciceDetail>(`/exercices/${id}`);

  if (error) return <Alert kind="error">{d('notFound')}</Alert>;
  if (!data) return <p role="status">{c('loading')}</p>;
  const v = data.version;
  return (
    <>
      <PageHeader
        title={data.titre}
        description={`${data.matiere.nom} · ${data.niveau.nom} · ${t(`types.${data.type}`)}`}
        actions={
          <>
            <BoutonStudio
              href={`/exercices/${id}/studio${retour ? `?retour=${encodeURIComponent(retour)}` : ''}`}
              titre={data.titre}
            />
            <a href="#reponses" className="btn btn-primary">
              <Icon d={ICON_PATHS.clipboard} size={18} />
              {d('attempts')}
            </a>
            {(user?.role === 'ADMINISTRATEUR' ||
              (user?.role === 'ENSEIGNANT' && user.id === data.auteurId)) && (
              <SuppressionContenu
                type="exercices"
                id={id}
                titre={data.titre}
                retour={`/exercices${retour ? `?${retour}` : ''}`}
              />
            )}
          </>
        }
      />
      <Emplacements exercice={data} recharge={reload} />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <section className="card min-w-0 space-y-4 p-4 sm:p-6" aria-labelledby="titre-enonce">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="titre-enonce" className="text-xl">
              {t('fields.statement')}
            </h2>
            <Badge tone="neutral">{d('version', { n: v.numero })}</Badge>
          </div>
          <p className="whitespace-pre-wrap break-words rounded-xl bg-surface-2 p-4 font-semibold text-text">
            {v.enonce}
          </p>
          <h3 className="text-lg">{d('answerKey')}</h3>
          <CorrectionExercice contenu={v.contenu} />
          {v.explication && (
            <div>
              <h3 className="font-semibold">{t('fields.explanation')}</h3>
              <p className="mt-1 whitespace-pre-wrap break-words text-body">{v.explication}</p>
            </div>
          )}
          {v.indices.length > 0 && (
            <div>
              <h3 className="font-semibold">{t('fields.hints')}</h3>
              <ol className="mt-1 list-decimal space-y-1 ps-6 text-body">
                {v.indices.map((indice, i) => (
                  <li key={i} className="break-words">
                    {indice}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>
        <section className="card min-w-0 p-4 sm:p-5" aria-labelledby="titre-infos">
          <h2 id="titre-infos" className="mb-3 text-xl">
            {d('settings')}
          </h2>
          <dl className="divide-y divide-border text-sm [&>div]:flex [&>div]:items-start [&>div]:justify-between [&>div]:gap-3 [&>div]:py-2 [&>div>dd]:text-end [&>div>dd]:font-semibold">
            <div>
              <dt>{t('fields.status')}</dt>
              <dd>{t(`statuses.${data.statut}`)}</dd>
            </div>
            <div>
              <dt>{t('fields.difficulty')}</dt>
              <dd>{t(`difficulties.${data.difficulte}`)}</dd>
            </div>
            <div>
              <dt>{t('practice')}</dt>
              <dd>{d(data.entrainement ? 'enabled' : 'disabled')}</dd>
            </div>
            <div>
              <dt>{t('fields.attempts')}</dt>
              <dd>{v.tentativesMax ?? d('unlimited')}</dd>
            </div>
            <div>
              <dt>{t('fields.duration')}</dt>
              <dd>{v.dureeMaxSec ?? d('unlimited')}</dd>
            </div>
            <div>
              <dt>{d('created')}</dt>
              <dd>{format.dateTime(new Date(data.createdAt), { dateStyle: 'medium' })}</dd>
            </div>
            <div>
              <dt>{d('updated')}</dt>
              <dd>{format.dateTime(new Date(data.updatedAt), { dateStyle: 'medium' })}</dd>
            </div>
          </dl>
          {data.tags.length > 0 && (
            <div className="mt-4">
              <h3 className="font-semibold">{t('fields.tags')}</h3>
              <ul className="mt-2 flex flex-wrap gap-1">
                {data.tags.map((tag) => (
                  <li key={tag}>
                    <Badge tone="neutral">{tag}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {data.competences.length > 0 && (
            <div className="mt-4">
              <h3 className="font-semibold">{d('skills')}</h3>
              <ul className="mt-2 space-y-1 text-sm text-body">
                {data.competences.map((competence) => (
                  <li key={competence.id}>
                    {competence.code} · {competence.libelle}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {v.parametres.length > 0 && (
            <div className="mt-4">
              <h3 className="font-semibold">{t('fields.params')}</h3>
              <ul className="mt-2 space-y-1 text-sm text-body">
                {v.parametres.map((param) => (
                  <li key={param.nom}>
                    {d('parameter', { name: param.nom, min: param.min, max: param.max })} ·{' '}
                    {d(param.entier ? 'integer' : 'decimal')}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
      <HistoriqueExercice exerciceId={id} />
    </>
  );
}

function Content() {
  const t = useTranslations('exercices');
  const { id } = useParams<{ id: string }>();
  const retour = new URLSearchParams(useSearchParams().get('retour') ?? '').toString();
  return (
    <>
      <BackLink href={`/exercices${retour ? `?${retour}` : ''}`}>{t('title')}</BackLink>
      <Detail key={id} id={id} retour={retour} />
    </>
  );
}

export default function ExercicePage() {
  const c = useTranslations('common');
  return (
    <RequireAuth roles={['ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <AppShell>
        <Suspense fallback={<p role="status">{c('loading')}</p>}>
          <Content />
        </Suspense>
      </AppShell>
    </RequireAuth>
  );
}
