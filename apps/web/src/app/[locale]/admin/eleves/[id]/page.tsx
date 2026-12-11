'use client';

import { Suspense, use, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { AdminLoadState, AdminSelect } from '@/components/admin-management';
import { RequireAuth } from '@/components/app-shell';
import { BackLink } from '@/components/back-link';
import { Avatar } from '@/components/stats';
import { SuiviEleve } from '@/components/suivi-eleve';
import { Badge, Button, Card, Icon, ICON_PATHS, useToast } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/use-load';

interface Contact {
  id: string;
  prenom: string;
  nom: string;
  email: string;
}

interface ProfilEleve extends Contact {
  actif: boolean;
  archive: boolean;
  genre: string | null;
  mineur: boolean;
  createdAt: string;
  updatedAt: string;
  inscriptions: {
    id: string;
    active: boolean;
    debutLe: string;
    finLe: string | null;
    classe: {
      id: string;
      nom: string;
      anneeScolaire: string;
      archivee: boolean;
      niveau: { nom: string };
    };
  }[];
  groupes: { id: string; nom: string; classeId: string }[];
  parents: Contact[];
  consentements: {
    id: string;
    parentId: string;
    finalite: string;
    accorde: boolean;
    accordeLe: string;
    revoqueLe: string | null;
  }[];
}

function FicheEleve({ id }: { id: string }) {
  const t = useTranslations('admin.studentDetail');
  const side = useTranslations('admin.side');
  const users = useTranslations('admin.users');
  const school = useTranslations('admin.school');
  const c = useTranslations('common');
  const format = useFormatter();
  const params = useSearchParams();
  const toast = useToast();
  const { data, error, reload } = useLoad<ProfilEleve>(`/ecole/eleves/${id}`);
  const [classeChoisie, choisirClasse] = useState(params.get('classe') ?? '');
  const [reset, setReset] = useState<'ready' | 'pending' | 'requested'>('ready');
  const back = <BackLink href="/admin/eleves">{t('back')}</BackLink>;

  if (error || !data) {
    return (
      <div>
        {back}
        <AdminLoadState error={error} reload={reload} />
      </div>
    );
  }

  const date = (iso: string) => (
    <time dateTime={iso}>
      {format.dateTime(new Date(iso), { dateStyle: 'medium', timeZone: 'UTC' })}
    </time>
  );
  const genre = data.genre === 'F' ? 'genreF' : data.genre === 'M' ? 'genreM' : 'genreNone';
  const parents = new Map(data.parents.map((parent) => [parent.id, parent]));
  const classes = data.inscriptions
    .filter(({ active, classe }) => active && !classe.archivee)
    .map(({ classe }) => classe);
  const classe = classes.find(({ id }) => id === classeChoisie) ?? classes[0];
  const champs = [
    {
      label: school('email'),
      value: (
        <a href={`mailto:${data.email}`} className="break-all text-primary underline">
          {data.email}
        </a>
      ),
    },
    { label: side('genre'), value: side(genre) },
    { label: school('minor'), value: data.mineur ? t('yes') : t('no') },
    { label: t('created'), value: date(data.createdAt) },
    { label: t('updated'), value: date(data.updatedAt) },
  ];

  async function demanderReinitialisation(email: string) {
    setReset('pending');
    try {
      await api('/auth/forgot-password', { method: 'POST', body: { email } });
      setReset('requested');
      toast('success', t('resetRequested'));
    } catch {
      setReset('ready');
      toast('error', c('genericError'));
    }
  }

  return (
    <div>
      {back}
      <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,19rem)_minmax(0,1fr)]">
        <aside
          aria-label={t('profile')}
          className="card min-w-0 overflow-hidden xl:sticky xl:top-6 xl:max-h-[calc(100dvh-3rem)] xl:overflow-y-auto"
        >
          <header className="border-b border-border p-5 [background:var(--gradient-hero)]">
            <Avatar
              id={data.id}
              prenom={data.prenom}
              nom={data.nom}
              genre={data.genre}
              taille={72}
            />
            <h1 className="mt-3 break-words text-2xl leading-tight text-text">
              {data.prenom} {data.nom}
            </h1>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge tone={data.actif ? 'success' : 'warning'}>
                {data.actif ? users('active') : users('inactive')}
              </Badge>
              {data.archive && <Badge>{side('archived')}</Badge>}
            </div>
          </header>

          <div className="divide-y divide-border px-5">
            <section className="py-4">
              <h2 className="text-base">{t('profile')}</h2>
              <dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                {champs.map(({ label, value }) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-xs font-medium text-muted">{label}</dt>
                    <dd className="mt-0.5 break-words text-sm font-semibold text-text">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="py-4">
              <h2 className="flex items-center gap-2 text-base">
                <Icon d={ICON_PATHS.shield} size={18} className="text-primary" />
                {t('password')}
              </h2>
              <p className="mt-1.5 text-sm text-muted">{t('resetHint')}</p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-3"
                disabled={!data.actif || reset !== 'ready'}
                onClick={() => demanderReinitialisation(data.email)}
              >
                {reset === 'pending' ? c('loading') : t('resetPassword')}
              </Button>
              {!data.actif && <p className="mt-2 text-xs text-muted">{t('resetInactive')}</p>}
            </section>

            <section className="py-4">
              <h2 className="text-base">{t('enrolments')}</h2>
              {data.inscriptions.length === 0 ? (
                <p className="mt-2 text-sm text-muted">{t('noEnrolments')}</p>
              ) : (
                <ul className="mt-2 divide-y divide-border">
                  {data.inscriptions.map(({ id, classe, active, debutLe, finLe }) => {
                    const groupes = data.groupes.filter((group) => group.classeId === classe.id);
                    return (
                      <li key={id} className="space-y-1.5 py-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/admin/classes/${classe.id}`}
                            className="break-words text-sm font-semibold text-primary underline"
                          >
                            {classe.nom}
                          </Link>
                          <Badge tone={active && !classe.archivee ? 'success' : 'neutral'}>
                            {classe.archivee ? side('archived') : active ? t('current') : t('past')}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted">
                          {classe.niveau.nom} · {classe.anneeScolaire}
                        </p>
                        <p className="text-xs text-muted">
                          {date(debutLe)}
                          {finLe && <> – {date(finLe)}</>}
                        </p>
                        {groupes.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {groupes.map((group) => (
                              <Badge key={group.id} tone="accent">
                                {group.nom}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="py-4">
              <h2 className="text-base">{t('parents')}</h2>
              {data.parents.length === 0 ? (
                <p className="mt-2 text-sm text-muted">{t('noParents')}</p>
              ) : (
                <ul className="mt-2 divide-y divide-border">
                  {data.parents.map((parent) => (
                    <li key={parent.id} className="space-y-0.5 py-2.5">
                      <p className="text-sm font-semibold text-text">
                        {parent.prenom} {parent.nom}
                      </p>
                      <a
                        href={`mailto:${parent.email}`}
                        className="break-all text-sm text-primary underline"
                      >
                        {parent.email}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <details className="py-4">
              <summary className="cursor-pointer text-sm font-semibold text-text">
                {t('consents')}
              </summary>
              {data.consentements.length === 0 ? (
                <p className="mt-2 text-sm text-muted">{t('noConsents')}</p>
              ) : (
                <ul className="mt-2 divide-y divide-border">
                  {data.consentements.map((consent) => {
                    const parent = parents.get(consent.parentId);
                    return (
                      <li key={consent.id} className="space-y-1.5 py-2.5">
                        <p className="break-words text-sm font-semibold text-text">
                          {consent.finalite}
                        </p>
                        <Badge tone={consent.accorde && !consent.revoqueLe ? 'success' : 'neutral'}>
                          {consent.revoqueLe
                            ? t('revoked')
                            : consent.accorde
                              ? t('granted')
                              : t('refused')}
                        </Badge>
                        {parent && (
                          <p className="text-xs text-muted">
                            {parent.prenom} {parent.nom}
                          </p>
                        )}
                        <p className="text-xs text-muted">
                          {t('recorded')} {date(consent.accordeLe)}
                        </p>
                        {consent.revoqueLe && (
                          <p className="text-xs text-muted">
                            {t('revokedOn')} {date(consent.revoqueLe)}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </details>
          </div>
        </aside>

        <section aria-labelledby="student-progress" className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="student-progress" className="text-xl sm:text-2xl">
              {t('progress')}
            </h2>
            {classes.length > 1 && classe && (
              <div className="w-full max-w-72">
                <AdminSelect label={c('class')} value={classe.id} onChange={choisirClasse}>
                  {classes.map(({ id, nom, anneeScolaire }) => (
                    <option key={id} value={id}>
                      {nom} · {anneeScolaire}
                    </option>
                  ))}
                </AdminSelect>
              </div>
            )}
          </div>
          {classe ? (
            <SuiviEleve key={classe.id} eleveId={data.id} classe={classe.id} />
          ) : (
            <Card>
              <p className="text-sm text-muted">{t('noProgress')}</p>
            </Card>
          )}
        </section>
      </div>
    </div>
  );
}

export default function AdminElevePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const c = useTranslations('common');
  return (
    <RequireAuth roles={['ADMINISTRATEUR']}>
      <Suspense fallback={<p role="status">{c('loading')}</p>}>
        <FicheEleve key={id} id={id} />
      </Suspense>
    </RequireAuth>
  );
}
