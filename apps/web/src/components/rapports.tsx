'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { EnvoiRapport, FormatRapport } from '@lms/shared';
import { BackLink } from '@/components/back-link';
import { ChoixPeriode, ClasseResume, StatsClasse, StatsEleve } from '@/components/stats';
import {
  Alert,
  Button,
  Card,
  Icon,
  ICON_PATHS,
  Modal,
  PageHeader,
  Select,
  Textarea,
} from '@/components/ui';
import { useRouter } from '@/i18n/navigation';
import { api, apiBlob, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useLoad } from '@/lib/use-load';

type Portee = 'classe' | 'eleve';
const FORMATS: FormatRapport[] = ['PDF', 'HTML'];
type Dest = EnvoiRapport['destinataires'][number];
interface Resultat {
  envoyes: number;
  echecs: number;
  etablissement: number;
  parents: number;
  sansParent: string[];
}

/** Miniature décorative du rapport PDF (en-tête, bandeau, tuiles, graphique). */
function Miniature({ portee }: { portee: Portee }) {
  const barres = [34, 52, 28, 61, 45, 70, 38, 56, 66, 42, 74, 50];
  return (
    <svg viewBox="0 0 210 297" className="h-auto w-full max-w-[220px]" aria-hidden="true">
      <defs>
        <linearGradient id="rp-band" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6d28d9" />
          <stop offset=".55" stopColor="#4f46e5" />
          <stop offset="1" stopColor="#0d9488" />
        </linearGradient>
        <linearGradient id="rp-ligne" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7c3aed" />
          <stop offset=".6" stopColor="#0ea5a0" />
          <stop offset="1" stopColor="#ffd43b" />
        </linearGradient>
      </defs>
      <rect width="210" height="297" rx="8" fill="#fff" />
      <circle cx="105" cy="190" r="46" fill="#3b82f6" opacity=".07" />
      <ellipse
        cx="105"
        cy="190"
        rx="78"
        ry="18"
        fill="none"
        stroke="#7c3aed"
        strokeWidth="5"
        opacity=".07"
        transform="rotate(-14 105 190)"
      />
      <rect x="14" y="12" width="14" height="14" rx="4" fill="url(#rp-band)" />
      <rect x="32" y="15" width="34" height="4" rx="2" fill="#172033" />
      <rect x="67" y="15" width="16" height="4" rx="2" fill="#7225e0" />
      <rect x="150" y="14" width="46" height="3" rx="1.5" fill="#7c3aed" />
      <rect x="14" y="31" width="182" height="1.6" rx=".8" fill="url(#rp-ligne)" />
      <rect x="14" y="38" width="182" height="40" rx="6" fill="url(#rp-band)" />
      <rect x="22" y="46" width="40" height="2.5" rx="1" fill="#e9d5ff" />
      <rect x="22" y="52" width={portee === 'classe' ? 70 : 56} height="6" rx="2" fill="#fff" />
      <rect x="22" y="63" width="90" height="2.5" rx="1" fill="#ede9fe" />
      <circle cx="176" cy="58" r="13" fill="#fff" stroke="#ffd43b" strokeWidth="2" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <g key={i}>
          <rect
            x={14 + (i % 3) * 62}
            y={86 + Math.floor(i / 3) * 27}
            width="58"
            height="23"
            rx="4"
            fill="#fff"
            stroke="#e2e8f0"
          />
          <rect
            x={14 + (i % 3) * 62}
            y={86 + Math.floor(i / 3) * 27}
            width="2"
            height="23"
            fill={['#7c3aed', '#0d9488', '#0891b2', '#f59e0b', '#db2777', '#4f46e5'][i]}
          />
          <rect
            x={20 + (i % 3) * 62}
            y={92 + Math.floor(i / 3) * 27}
            width="22"
            height="2"
            rx="1"
            fill="#94a3b8"
          />
          <rect
            x={20 + (i % 3) * 62}
            y={97 + Math.floor(i / 3) * 27}
            width="28"
            height="5"
            rx="1.5"
            fill="#1e1b4b"
          />
        </g>
      ))}
      <rect x="14" y="146" width="182" height="62" rx="6" fill="#f8fafc" />
      {barres.map((h, i) => (
        <g key={i}>
          <rect
            x={24 + i * 14}
            y={200 - h * 0.62}
            width="8"
            height={h * 0.62}
            rx="1.5"
            fill="#7c3aed"
          />
          <rect x={24 + i * 14} y={200 - h * 0.18} width="8" height={h * 0.18} fill="#0d9488" />
        </g>
      ))}
      <rect x="14" y="216" width="88" height="56" rx="6" fill="#f8fafc" />
      <circle cx="40" cy="246" r="15" fill="none" stroke="#16a34a" strokeWidth="7" />
      <path d="M40 231a15 15 0 0 1 13 7.5" fill="none" stroke="#f97316" strokeWidth="7" />
      <rect x="108" y="216" width="88" height="56" rx="6" fill="#f8fafc" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x="114" y={228 + i * 14} width="76" height="3" rx="1.5" fill="#e2e8f0" />
          <rect
            x="114"
            y={228 + i * 14}
            width={[60, 38, 22][i]}
            height="3"
            rx="1.5"
            fill="#7c3aed"
          />
        </g>
      ))}
      <rect x="14" y="282" width="182" height=".6" fill="#e2e8f0" />
    </svg>
  );
}

export function Rapports({ eleveFixe }: { eleveFixe?: string }) {
  const t = useTranslations('rapports');
  const fiche = useTranslations('admin.studentDetail');
  const c = useTranslations('common');
  const { user } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const classes = useLoad<ClasseResume[]>(eleveFixe ? null : '/statistiques/classes');
  const [choixPortee, setPortee] = useState<Portee>(params.get('eleve') ? 'eleve' : 'classe');
  const [classeChoisie, setClasse] = useState<string | null>(params.get('classe'));
  const [eleveChoisi, setEleve] = useState<string>(params.get('eleve') ?? '');
  const [jours, setJours] = useState(Number(params.get('jours')) || 30);
  const [dest, setDest] = useState<Dest[]>(['PARENTS']);
  const [format, setFormat] = useState<FormatRapport>('PDF');
  const [joints, setJoints] = useState<FormatRapport[]>(['PDF']);
  const [message, setMessage] = useState('');
  const [occupe, setOccupe] = useState<'apercu' | 'fichier' | 'envoi' | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [resultat, setResultat] = useState<Resultat | null>(null);
  const [confirmer, setConfirmer] = useState(false);

  const portee = eleveFixe ? 'eleve' : choixPortee;
  const classeId = eleveFixe
    ? params.get('classe')
    : classeChoisie || classes.data?.[0]?.id || null;
  const eleveId = eleveFixe ?? eleveChoisi;
  const stats = useLoad<StatsClasse>(
    classeId && !eleveFixe ? `/statistiques/classes/${classeId}?jours=${jours}` : null,
  );
  const suivi = useLoad<Pick<StatsEleve, 'classe' | 'eleve'>>(
    classeId && eleveFixe
      ? `/statistiques/classes/${classeId}/eleves/${eleveFixe}?jours=${jours}`
      : null,
  );
  const eleves = stats.data?.eleves ?? [];
  const eleve =
    (eleveFixe
      ? suivi.data?.classe.id === classeId && suivi.data.eleve.id === eleveFixe
        ? suivi.data.eleve
        : null
      : eleves.find((e) => e.id === eleveId)) ?? null;
  const classe = eleveFixe ? suivi.data?.classe : classes.data?.find((c) => c.id === classeId);

  useEffect(() => {
    if (user && (user.role === 'ELEVE' || user.role === 'PARENT')) router.replace('/dashboard');
  }, [user, router]);
  useEffect(() => {
    if (!eleveFixe && portee === 'eleve' && eleves.length && !eleves.some((e) => e.id === eleveId))
      setEleve(eleves[0]!.id);
  }, [eleveFixe, portee, eleves, eleveId]);

  const pret = !!classeId && (portee === 'classe' || !!eleve) && (!eleveFixe || !suivi.error);
  const ext = format.toLowerCase();
  const chemin = () =>
    portee === 'eleve'
      ? `/rapports/classes/${classeId}/eleves/${eleveId}/${ext}?jours=${jours}`
      : `/rapports/classes/${classeId}/${ext}?jours=${jours}`;
  const nomFichier = () =>
    portee === 'eleve' && eleve
      ? `rapport-${eleve.prenom}-${eleve.nom}.${ext}`
      : `rapport-classe-${classe?.nom ?? ''}.${ext}`;

  async function generer(mode: 'apercu' | 'fichier') {
    setErreur(null);
    setOccupe(mode);
    // L'onglet est ouvert tout de suite (sinon bloqué par le navigateur), rempli ensuite.
    const onglet = mode === 'apercu' ? window.open('', '_blank') : null;
    try {
      const url = URL.createObjectURL(await apiBlob(chemin()));
      if (onglet) onglet.location.href = url;
      else {
        const a = document.createElement('a');
        a.href = url;
        a.download = nomFichier();
        a.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      onglet?.close();
      setErreur(t('fileError'));
    } finally {
      setOccupe(null);
    }
  }

  async function envoyer() {
    setConfirmer(false);
    setErreur(null);
    setResultat(null);
    setOccupe('envoi');
    try {
      const corps: EnvoiRapport = {
        classeId: classeId!,
        jours: jours as EnvoiRapport['jours'],
        destinataires: dest,
        formats: joints,
        ...(portee === 'eleve' ? { eleveId } : {}),
        ...(message.trim() ? { message: message.trim() } : {}),
      };
      setResultat(await api<Resultat>('/rapports/envoyer', { method: 'POST', body: corps }));
    } catch (e) {
      setErreur(e instanceof ApiError && e.status === 404 ? t('notFound') : t('sendError'));
    } finally {
      setOccupe(null);
    }
  }

  const cible =
    portee === 'eleve' && eleve ? `${eleve.prenom} ${eleve.nom}` : `${classe?.nom ?? ''}`;
  const basculerJoint = (f: FormatRapport) =>
    setJoints((s) => (s.includes(f) ? s.filter((x) => x !== f) : [...s, f]));
  const basculer = (d: Dest) =>
    setDest((s) => (s.includes(d) ? s.filter((x) => x !== d) : [...s, d]));

  return (
    <div className="flex flex-col gap-6">
      {eleveFixe && (
        <BackLink
          href={`/admin/eleves/${eleveFixe}?${new URLSearchParams({
            ...(classeId ? { classe: classeId } : {}),
            jours: String(jours),
          })}#student-progress`}
        >
          {fiche('backToProfile')}
        </BackLink>
      )}
      <PageHeader
        title={eleveFixe ? t('kinds.eleve') : t('title')}
        description={!eleveFixe ? t('subtitle') : undefined}
      />
      {classes.data && classes.data.length === 0 && <p className="card p-6">{t('noClass')}</p>}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-6">
          {/* 1. Quel rapport ? */}
          <Card>
            <h2 className="mb-4 flex items-center gap-2 text-lg">
              <span className="flex size-7 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary">
                1
              </span>
              {t('step1')}
            </h2>
            {eleveFixe ? (
              !classeId || suivi.error ? (
                <Alert kind="error">{t('notFound')}</Alert>
              ) : eleve && classe ? (
                <div className="rounded-xl bg-surface-2 px-4 py-3">
                  <p className="font-semibold text-text">{cible}</p>
                  <p className="mt-1 text-sm text-muted">
                    {classe.nom} · {classe.niveau}
                  </p>
                </div>
              ) : (
                <p role="status" className="text-sm text-muted">
                  {c('loading')}
                </p>
              )
            ) : (
              <fieldset>
                <legend className="sr-only">{t('kind')}</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(['classe', 'eleve'] as const).map((p) => (
                    <label key={p} className="choice items-start">
                      <input
                        type="radio"
                        name="portee"
                        checked={portee === p}
                        onChange={() => setPortee(p)}
                      />
                      <span className="font-semibold">
                        {t(`kinds.${p}`)}
                        <span className="block text-sm font-normal text-muted">
                          {t(`kinds.${p}Hint`)}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {!eleveFixe && (
                <Select
                  label={t('class')}
                  value={classeId ?? ''}
                  onChange={(e) => {
                    setClasse(e.target.value);
                    setEleve('');
                  }}
                >
                  {classes.data?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nom} · {t('nbStudents', { n: c.nbEleves })}
                    </option>
                  ))}
                </Select>
              )}
              {!eleveFixe && portee === 'eleve' && (
                <Select
                  label={t('student')}
                  value={eleveId}
                  onChange={(e) => setEleve(e.target.value)}
                  disabled={!eleves.length}
                >
                  {!eleves.length && <option value="">{t('noStudent')}</option>}
                  {eleves.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.nom.toUpperCase()} {e.prenom}
                    </option>
                  ))}
                </Select>
              )}
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold text-text" aria-hidden="true">
                  {t('period')}
                </span>
                <ChoixPeriode valeur={jours} onChange={setJours} />
              </div>
            </div>
          </Card>

          {/* 2. Télécharger */}
          <Card>
            <h2 className="mb-1 flex items-center gap-2 text-lg">
              <span className="flex size-7 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary">
                2
              </span>
              {t('step2')}
            </h2>
            <p className="mb-4 text-sm text-muted">{t('step2Hint')}</p>
            <fieldset className="mb-5">
              <legend className="mb-2 text-sm font-semibold">{t('format')}</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {FORMATS.map((f) => (
                  <label key={f} className="choice items-start">
                    <input
                      type="radio"
                      name="format"
                      checked={format === f}
                      onChange={() => setFormat(f)}
                    />
                    <span className="font-semibold">
                      {t(`formats.${f}`)}
                      <span className="block text-sm font-normal text-muted">
                        {t(`formats.${f}Hint`)}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <ul className="mb-5 grid gap-2 text-sm sm:grid-cols-2">
              {(t.raw(portee === 'classe' ? 'contentClasse' : 'contentEleve') as string[]).map(
                (c) => (
                  <li key={c} className="flex items-start gap-2">
                    <Icon d={ICON_PATHS.check} className="mt-0.5 size-4 shrink-0 text-success" />
                    {c}
                  </li>
                ),
              )}
            </ul>
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => generer('fichier')} disabled={!pret || !!occupe}>
                <Icon d={ICON_PATHS.download} className="size-4" />
                {occupe === 'fichier' ? t('generating') : t('download', { format })}
              </Button>
              <Button
                variant="secondary"
                onClick={() => generer('apercu')}
                disabled={!pret || !!occupe}
              >
                <Icon d={ICON_PATHS.file} className="size-4" />
                {occupe === 'apercu' ? t('generating') : t('preview')}
              </Button>
            </div>
          </Card>

          {/* 3. Envoyer */}
          <Card>
            <h2 className="mb-1 flex items-center gap-2 text-lg">
              <span className="flex size-7 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary">
                3
              </span>
              {t('step3')}
            </h2>
            <p className="mb-4 text-sm text-muted">{t('step3Hint')}</p>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">{t('recipients')}</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {(['PARENTS', 'ETABLISSEMENT'] as const).map((d) => (
                  <label key={d} className="choice items-start">
                    <input
                      type="checkbox"
                      checked={dest.includes(d)}
                      onChange={() => basculer(d)}
                    />
                    <span className="font-semibold">
                      {t(`dest.${d}`)}
                      <span className="block text-sm font-normal text-muted">
                        {t(
                          `dest.${d}Hint${d === 'PARENTS' && portee === 'classe' ? 'Classe' : ''}`,
                        )}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="mt-4">
              <legend className="mb-2 text-sm font-semibold">{t('attachments')}</legend>
              <div className="flex flex-wrap gap-3">
                {FORMATS.map((f) => (
                  <label key={f} className="choice min-w-40 items-center">
                    <input
                      type="checkbox"
                      checked={joints.includes(f)}
                      onChange={() => basculerJoint(f)}
                    />
                    <span className="font-semibold">{t(`formats.${f}`)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="mt-4">
              <Textarea
                label={t('message')}
                hint={t('messageHint')}
                rows={3}
                maxLength={1000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button
                onClick={() => setConfirmer(true)}
                disabled={!pret || !dest.length || !joints.length || !!occupe}
              >
                <Icon d={ICON_PATHS.send} className="size-4" />
                {occupe === 'envoi' ? t('sending') : t('send')}
              </Button>
              {(!dest.length || !joints.length) && (
                <span className="text-sm text-muted">
                  {!dest.length ? t('pickRecipient') : t('pickFormat')}
                </span>
              )}
            </div>
            {resultat && (
              <div className="mt-4 flex flex-col gap-2">
                <Alert kind={resultat.envoyes > 0 ? 'success' : 'error'}>
                  {resultat.envoyes > 0
                    ? t('sent', {
                        n: resultat.envoyes,
                        p: resultat.parents,
                        e: resultat.etablissement,
                      })
                    : t('nothingSent')}
                  {resultat.echecs > 0 && ` ${t('failures', { n: resultat.echecs })}`}
                </Alert>
                {resultat.sansParent.length > 0 && (
                  <p className="rounded-xl bg-warning-bg p-3 text-sm text-warning">
                    {t('noParent', { liste: resultat.sansParent.join(', ') })}
                  </p>
                )}
              </div>
            )}
          </Card>
          {erreur && <Alert kind="error">{erreur}</Alert>}
        </div>

        {/* Aperçu visuel */}
        <aside className="hidden xl:block">
          <div className="sticky top-6 flex flex-col items-center gap-3 rounded-3xl bg-gradient-to-br from-primary-soft to-[#ccfbf1] p-6">
            <div className="rounded-xl shadow-[0_18px_40px_-12px_rgba(76,29,149,.45)]">
              <Miniature portee={portee} />
            </div>
            <p className="text-center text-sm font-semibold text-text">
              {portee === 'classe' ? t('kinds.classe') : t('kinds.eleve')}
            </p>
            <p className="text-center text-sm text-muted">{cible}</p>
          </div>
        </aside>
      </div>

      <Modal open={confirmer} title={t('confirmTitle')} onClose={() => setConfirmer(false)}>
        <p className="mb-3">{t('confirmText', { cible })}</p>
        <ul className="mb-4 list-disc ps-6 text-sm">
          {dest.map((d) => (
            <li key={d}>
              {t(`dest.${d}`)} —{' '}
              {t(`dest.${d}Hint${d === 'PARENTS' && portee === 'classe' ? 'Classe' : ''}`)}
            </li>
          ))}
        </ul>
        <p className="mb-4 text-sm text-muted">
          {t('confirmFormats', { liste: joints.map((f) => t(`formats.${f}`)).join(' + ') })}
        </p>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setConfirmer(false)}>
            {t('cancel')}
          </Button>
          <Button onClick={envoyer}>
            <Icon d={ICON_PATHS.send} className="size-4" />
            {t('confirm')}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
