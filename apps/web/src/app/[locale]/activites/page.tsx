'use client';

import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { LienActiviteResume } from '@lms/shared';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { PanneauLien } from '@/components/partage-activite';
import { ReponsesActivite } from '@/components/reponses-activite';
import { Button, Input, Modal, PageHeader, Select, useToast } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useLoad } from '@/lib/use-load';

function Content() {
  const t = useTranslations('activites');
  const c = useTranslations('common');
  const format = useFormatter();
  const toast = useToast();
  const { user } = useAuth();
  const eleve = user?.role === 'ELEVE';
  const liens = useLoad<LienActiviteResume[]>('/liens-activites');
  const [partage, setPartage] = useState<LienActiviteResume | null>(null);
  const [suivi, setSuivi] = useState<string | null>(null);
  const [recherche, setRecherche] = useState('');
  const [filtreClasse, setFiltreClasse] = useState('');
  const classesDesLiens = [
    ...new Map((liens.data ?? []).map((l) => [l.classe.id, l.classe.nom])).entries(),
  ];
  const visibles = (liens.data ?? []).filter(
    (l) =>
      (!filtreClasse || l.classe.id === filtreClasse) &&
      l.titre.toLowerCase().includes(recherche.trim().toLowerCase()),
  );

  async function desactiver(l: LienActiviteResume) {
    try {
      await api(`/liens-activites/${l.id}`, { method: 'DELETE' });
      toast('success', t('disabled'));
      if (suivi === l.id) setSuivi(null);
      liens.reload();
    } catch {
      toast('error', c('genericError'));
    }
  }

  return (
    <AppShell>
      <PageHeader
        title={eleve ? t('myTitle') : t('title')}
        description={eleve ? t('myIntro') : t('intro')}
        actions={
          !eleve && (
            <Link href="/activites/nouvelle" className="btn btn-primary">
              {t('new')}
            </Link>
          )
        }
      />
      {liens.error && <p role="alert">{c('genericError')}</p>}
      {liens.data && liens.data.length > 0 && (
        <div className="mb-4 grid items-end gap-x-4 sm:grid-cols-2">
          <Input
            label={t('search')}
            type="search"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
          />
          {classesDesLiens.length > 1 && (
            <Select
              label={c('class')}
              value={filtreClasse}
              onChange={(e) => setFiltreClasse(e.target.value)}
            >
              <option value="">{t('allClasses')}</option>
              {classesDesLiens.map(([id, nom]) => (
                <option key={id} value={id}>
                  {nom}
                </option>
              ))}
            </Select>
          )}
        </div>
      )}
      {liens.data?.length === 0 && <p className="card p-5 text-muted">{t('empty')}</p>}
      {liens.data && liens.data.length > 0 && visibles.length === 0 && (
        <p className="card p-5 text-muted">{t('noMatch')}</p>
      )}
      <ul className="grid gap-4">
        {visibles.map((l) => (
          <li key={l.id} className="card p-5">
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold text-text">{l.titre}</h2>
                <p className="text-sm text-muted">
                  {l.classe.nom} · {format.dateTime(new Date(l.createdAt), { dateStyle: 'medium' })}
                  {!eleve && l.envoyeLe && ` · ${t('alreadySent')}`}
                </p>
                {l.consigne && <p className="mt-1 text-sm">{l.consigne}</p>}
              </div>
              <Link
                href={`/a/${l.code}`}
                className="btn btn-primary btn-sm"
                aria-label={`${eleve ? t('play') : t('try')} — ${l.titre}`}
              >
                {eleve ? t('play') : t('try')}
              </Link>
              {!eleve && (
                <>
                  <Button size="sm" variant="secondary" onClick={() => setPartage(l)}>
                    {t('qrAndLink')}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    aria-expanded={suivi === l.id}
                    onClick={() => setSuivi(suivi === l.id ? null : l.id)}
                  >
                    {t('answers')}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => void desactiver(l)}>
                    {t('disable')}
                  </Button>
                </>
              )}
            </div>
            {suivi === l.id && <ReponsesActivite jeuId={l.jeuId} />}
          </li>
        ))}
      </ul>
      {partage && (
        <Modal
          open
          title={t('shareTitle', { title: partage.titre })}
          onClose={() => setPartage(null)}
        >
          <PanneauLien lien={partage} />
        </Modal>
      )}
    </AppShell>
  );
}

export default function Page() {
  return (
    <RequireAuth roles={['ELEVE', 'ENSEIGNANT', 'ADMINISTRATEUR']}>
      <Content />
    </RequireAuth>
  );
}
