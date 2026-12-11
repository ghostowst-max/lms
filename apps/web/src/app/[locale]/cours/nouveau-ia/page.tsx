'use client';

import { FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import type {
  ChoixJeuIa,
  EtapeCoursIa,
  GabaritJeuIa,
  ModeleExerciceIa,
  PlanCoursIa,
} from '@lms/shared';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { BackLink } from '@/components/back-link';
import {
  Alert,
  Button,
  Card,
  Icon,
  ICON_PATHS,
  Input,
  Modal,
  PageHeader,
  Select,
  Textarea,
} from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import { Ref } from '@/lib/exercices';
import { useAuth } from '@/lib/auth-context';
import { useLoad } from '@/lib/use-load';

const ETINCELLE =
  'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z';
const JEUX: (ChoixJeuIa | 'aucun')[] = [
  'auto',
  'fusee',
  'peche',
  'marmottes',
  'cartes',
  'mare',
  'chenille',
  'aucun',
];
const MODELES: ModeleExerciceIa[] = ['banque', 'qcm', 'quiz-chrono', 'relier', 'glisser'];
/** Clé de texte d'un modèle d'exercice (les clés i18n n'ont pas de tiret). */
const cleModele = (m: ModeleExerciceIa) => (m === 'quiz-chrono' ? 'chrono' : m);
/** Captures des modèles d'exercice (public/exercices-ia), prises en pleine activité. */
const APERCU_MODELE: Record<Exclude<ModeleExerciceIa, 'banque'>, string> = {
  qcm: 'qcm',
  'quiz-chrono': 'quiz-chrono',
  relier: 'relier',
  glisser: 'glisser',
};
/** Captures d'écran des gabarits (public/jeux-ia), prises en pleine partie. */
const APERCU: Record<GabaritJeuIa, string> = {
  fusee: 'fusee-quiz',
  peche: 'peche-quiz',
  marmottes: 'marmottes-quiz',
  cartes: 'cartes-paires',
  mare: 'mare-suites',
  chenille: 'chenille-suites',
};

type Statut = 'attente' | 'encours' | 'ok' | 'erreur';
interface Form {
  sujet: string;
  matiereId: string;
  niveauId: string;
  sections: string;
  notions: string;
  duree: 'courte' | 'moyenne' | 'longue';
  exercices: string;
  modele: ModeleExerciceIa;
  jeu: ChoixJeuIa | 'aucun';
  consignes: string;
}

function Etincelle({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d={ETINCELLE} />
    </svg>
  );
}

function Content() {
  const t = useTranslations('coursIa');
  const { user } = useAuth();
  const enseignant = user?.role === 'ENSEIGNANT';
  const toutesMatieres = useLoad<Ref[]>('/matieres');
  const tousNiveaux = useLoad<Ref[]>('/niveaux');
  // Un enseignant ne peut créer un cours que dans ses matières (et pour les niveaux de ses classes).
  const affectations = useLoad<{ matiereId: string; classe: { niveauId: string } }[]>(
    enseignant ? '/affectations' : null,
  );
  const [f, setF] = useState<Form>({
    sujet: '',
    matiereId: '',
    niveauId: '',
    sections: '2',
    notions: '2',
    duree: 'moyenne',
    exercices: '4',
    modele: 'banque',
    jeu: 'auto',
    consignes: '',
  });
  const [etape, setEtape] = useState<'form' | 'plan' | 'creation'>('form');
  const [apercu, setApercu] = useState<GabaritJeuIa | null>(null);
  const [apercuModele, setApercuModele] = useState<Exclude<ModeleExerciceIa, 'banque'> | null>(
    null,
  );
  const [jeuChoisi, setJeuChoisi] = useState<{ modele: string; raison: string | null } | null>(
    null,
  );
  const [plan, setPlan] = useState<PlanCoursIa | null>(null);
  const [noms, setNoms] = useState<{ matiere: string; niveau: string } | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [coursId, setCoursId] = useState<string | null>(null);
  const [etapes, setEtapes] = useState<(EtapeCoursIa & { statut: Statut })[]>([]);
  const maj = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const aff = affectations.data ?? [];
  const matieres = {
    data: enseignant
      ? toutesMatieres.data?.filter((m) => aff.some((a) => a.matiereId === m.id))
      : toutesMatieres.data,
  };
  const matiereId =
    (matieres.data?.some((m) => m.id === f.matiereId) ? f.matiereId : '') ||
    matieres.data?.[0]?.id ||
    '';
  const niveaux = {
    data: enseignant
      ? tousNiveaux.data?.filter((n) =>
          aff.some((a) => a.matiereId === matiereId && a.classe.niveauId === n.id),
        )
      : tousNiveaux.data,
  };
  const niveauId =
    (niveaux.data?.some((n) => n.id === f.niveauId) ? f.niveauId : '') ||
    niveaux.data?.[0]?.id ||
    '';

  const message = (e: unknown) => {
    const code = e instanceof ApiError ? (e.details as { code?: string } | undefined)?.code : '';
    if (e instanceof ApiError && e.status === 403) return t('errForbidden');
    return t(
      code === 'INDISPONIBLE' || code === 'IA_INACTIVE' || code === 'IA_BUDGET'
        ? `err.${code}`
        : 'err.OTHER',
    );
  };

  async function proposer(ev: FormEvent) {
    ev.preventDefault();
    setOccupe(true);
    setErreur(null);
    try {
      const r = await api<{ plan: PlanCoursIa; matiere: string; niveau: string }>(
        '/ia/cours/plan',
        {
          method: 'POST',
          body: {
            sujet: f.sujet,
            matiereId,
            niveauId,
            sections: Number(f.sections),
            notions: Number(f.notions),
            ...(f.consignes.trim() ? { consignes: f.consignes } : {}),
          },
        },
      );
      setPlan(r.plan);
      setNoms({ matiere: r.matiere, niveau: r.niveau });
      setEtape('plan');
    } catch (e) {
      setErreur(message(e));
    } finally {
      setOccupe(false);
    }
  }

  /** Exécute une étape de génération (chacune est un appel IA court). */
  async function executer(id: string, e: EtapeCoursIa, notions: string[]) {
    const niveau = noms?.niveau ?? '';
    if (e.type === 'lecon')
      await api(`/ia/cours/lecons/${e.leconId}/rediger`, {
        method: 'POST',
        body: {
          sujet: `${e.notion}${e.objectif ? ` : ${e.objectif}` : ''}`.slice(0, 300),
          niveau,
          ...(noms ? { matiere: noms.matiere } : {}),
          duree: f.duree,
        },
      });
    else if (e.type === 'exercices')
      await api(`/ia/cours/lecons/${e.leconId}/exercices`, {
        method: 'POST',
        body: {
          notion: e.notion,
          objectif: e.objectif ?? '',
          niveau,
          nombre: Number(f.exercices),
          modele: f.modele,
        },
      });
    else
      setJeuChoisi(
        await api<{ modele: string; raison: string | null }>(`/ia/cours/${id}/jeu`, {
          method: 'POST',
          body: {
            gabarit: f.jeu,
            sujet: plan?.titre ?? f.sujet,
            niveau,
            notions: notions.slice(0, 12),
            leconId: e.leconId,
          },
        }),
      );
  }

  async function lancer(liste: (EtapeCoursIa & { statut: Statut })[], id: string) {
    const notions = (plan?.sections ?? []).flatMap((s) => s.notions.map((n) => n.titre));
    const copie = [...liste];
    for (let i = 0; i < copie.length; i++) {
      if (copie[i]!.statut === 'ok') continue;
      copie[i] = { ...copie[i]!, statut: 'encours' };
      setEtapes([...copie]);
      try {
        await executer(id, copie[i]!, notions);
        copie[i] = { ...copie[i]!, statut: 'ok' };
      } catch {
        copie[i] = { ...copie[i]!, statut: 'erreur' };
      }
      setEtapes([...copie]);
    }
  }

  async function creer() {
    if (!plan) return;
    setOccupe(true);
    setErreur(null);
    try {
      const r = await api<{ coursId: string; etapes: EtapeCoursIa[] }>('/ia/cours', {
        method: 'POST',
        body: { plan, matiereId, niveauId, jeu: f.jeu === 'aucun' ? null : f.jeu },
      });
      setCoursId(r.coursId);
      const liste = r.etapes.map((e) => ({ ...e, statut: 'attente' as Statut }));
      setEtapes(liste);
      setEtape('creation');
      await lancer(liste, r.coursId);
    } catch (e) {
      setErreur(message(e));
    } finally {
      setOccupe(false);
    }
  }

  async function relancer() {
    if (!coursId) return;
    setOccupe(true);
    await lancer(etapes, coursId);
    setOccupe(false);
  }

  const majPlan = (fn: (p: PlanCoursIa) => void) =>
    setPlan((p) => {
      if (!p) return p;
      const c = structuredClone(p);
      fn(c);
      return c;
    });

  const faites = etapes.filter((e) => e.statut === 'ok').length;
  const echecs = etapes.filter((e) => e.statut === 'erreur').length;
  const fini =
    etape === 'creation' &&
    etapes.length > 0 &&
    etapes.every((e) => e.statut === 'ok' || e.statut === 'erreur');

  return (
    <AppShell>
      <BackLink href="/cours">{t('back')}</BackLink>
      <PageHeader title={t('title')} description={t('subtitle')} />
      <ol className="mb-6 flex flex-wrap gap-2 text-sm font-semibold" aria-label={t('stepsLabel')}>
        {(['form', 'plan', 'creation'] as const).map((s, i) => (
          <li
            key={s}
            aria-current={etape === s ? 'step' : undefined}
            className={`rounded-full px-4 py-1.5 ${etape === s ? 'bg-primary text-primary-fg' : 'bg-surface-2 text-muted'}`}
          >
            {i + 1}. {t(`steps.${s}`)}
          </li>
        ))}
      </ol>
      {erreur && <Alert kind="error">{erreur}</Alert>}

      {etape === 'form' && (
        <Card>
          <form onSubmit={proposer}>
            <Textarea
              label={t('subject')}
              hint={t('subjectHint')}
              rows={2}
              required
              minLength={3}
              maxLength={300}
              value={f.sujet}
              onChange={(e) => maj('sujet', e.target.value)}
            />
            <div className="grid gap-x-4 sm:grid-cols-2">
              <Select
                label={t('matiere')}
                value={matiereId}
                onChange={(e) => maj('matiereId', e.target.value)}
              >
                {(matieres.data ?? []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nom}
                  </option>
                ))}
              </Select>
              <Select
                label={t('niveau')}
                value={niveauId}
                onChange={(e) => maj('niveauId', e.target.value)}
              >
                {(niveaux.data ?? []).map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.nom}
                  </option>
                ))}
              </Select>
              <Select
                label={t('sections')}
                value={f.sections}
                onChange={(e) => maj('sections', e.target.value)}
              >
                {['1', '2', '3', '4'].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
              <Select
                label={t('notions')}
                value={f.notions}
                onChange={(e) => maj('notions', e.target.value)}
              >
                {['1', '2', '3', '4'].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
              <Select
                label={t('duree')}
                value={f.duree}
                onChange={(e) => maj('duree', e.target.value as Form['duree'])}
              >
                {(['courte', 'moyenne', 'longue'] as const).map((d) => (
                  <option key={d} value={d}>
                    {t(`durees.${d}`)}
                  </option>
                ))}
              </Select>
              <Select
                label={t('exercices')}
                value={f.exercices}
                onChange={(e) => maj('exercices', e.target.value)}
              >
                {['3', '4', '5', '6'].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
            </div>
            <fieldset className="mb-4">
              <legend className="mb-2 text-sm font-semibold text-text">{t('modele')}</legend>
              <p className="mb-2 text-sm text-muted">{t('modeleHint')}</p>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                {MODELES.map((m) => {
                  const choisi = f.modele === m;
                  return (
                    <div
                      key={m}
                      className={`flex flex-col overflow-hidden rounded-2xl border-2 bg-surface transition-colors ${
                        choisi ? 'border-primary shadow-card' : 'border-border hover:border-primary'
                      }`}
                    >
                      <label className="flex flex-1 cursor-pointer flex-col">
                        {m === 'banque' ? (
                          <span
                            aria-hidden="true"
                            className="flex aspect-video items-center justify-center bg-surface-2 text-muted"
                          >
                            <Icon d={ICON_PATHS.book} size={44} />
                          </span>
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element -- image statique locale, taille fixe
                          <img
                            src={`/exercices-ia/${APERCU_MODELE[m]}.png`}
                            alt=""
                            width={800}
                            height={450}
                            className="aspect-video w-full object-cover"
                          />
                        )}
                        <span className="flex items-start gap-3 p-3">
                          <input
                            type="radio"
                            name="modele"
                            checked={choisi}
                            onChange={() => maj('modele', m)}
                            className="mt-1 size-5 shrink-0 accent-[var(--color-primary)]"
                          />
                          <span className="font-semibold text-text">
                            {t(`modeles.${cleModele(m)}`)}
                            <span className="block text-sm font-normal text-muted">
                              {t(`modeles.${cleModele(m)}Hint`)}
                            </span>
                          </span>
                        </span>
                      </label>
                      {m !== 'banque' && (
                        <button
                          type="button"
                          onClick={() => setApercuModele(m)}
                          className="mx-3 mb-3 self-start text-sm font-semibold text-primary underline"
                          aria-label={t('previewFor', { jeu: t(`modeles.${cleModele(m)}`) })}
                        >
                          {t('preview')}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </fieldset>
            <fieldset className="mb-4">
              <legend className="mb-2 text-sm font-semibold text-text">{t('jeu')}</legend>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {JEUX.map((j) => {
                  const choisi = f.jeu === j;
                  return (
                    <div
                      key={j}
                      className={`flex flex-col overflow-hidden rounded-2xl border-2 bg-surface transition-colors ${
                        choisi ? 'border-primary shadow-card' : 'border-border hover:border-primary'
                      }`}
                    >
                      <label className="flex flex-1 cursor-pointer flex-col">
                        {j === 'aucun' || j === 'auto' ? (
                          <span
                            aria-hidden="true"
                            className="flex aspect-video items-center justify-center bg-surface-2 text-muted"
                          >
                            {j === 'auto' ? (
                              <Etincelle className="size-12 text-primary" />
                            ) : (
                              <Icon d={ICON_PATHS.book} size={44} />
                            )}
                          </span>
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element -- image statique locale, taille fixe
                          <img
                            src={`/jeux-ia/${APERCU[j]}.webp`}
                            alt=""
                            width={800}
                            height={450}
                            className="aspect-video w-full object-cover"
                          />
                        )}
                        <span className="flex items-start gap-3 p-3">
                          <input
                            type="radio"
                            name="jeu"
                            checked={choisi}
                            onChange={() => maj('jeu', j)}
                            className="mt-1 size-5 shrink-0 accent-[var(--color-primary)]"
                          />
                          <span className="font-semibold text-text">
                            {t(`jeux.${j}`)}
                            <span className="block text-sm font-normal text-muted">
                              {t(`jeux.${j}Hint`)}
                            </span>
                          </span>
                        </span>
                      </label>
                      {j !== 'aucun' && j !== 'auto' && (
                        <button
                          type="button"
                          onClick={() => setApercu(j)}
                          className="mx-3 mb-3 self-start text-sm font-semibold text-primary underline"
                          aria-label={t('previewFor', { jeu: t(`jeux.${j}`) })}
                        >
                          {t('preview')}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </fieldset>
            <Textarea
              label={t('consignes')}
              hint={t('consignesHint')}
              rows={2}
              maxLength={1000}
              value={f.consignes}
              onChange={(e) => maj('consignes', e.target.value)}
            />
            <Button type="submit" disabled={occupe || !matiereId || !niveauId}>
              <Etincelle />
              {occupe ? t('working') : t('proposePlan')}
            </Button>
          </form>
        </Card>
      )}

      {etape === 'plan' && plan && (
        <Card>
          <p className="mb-4 text-sm text-muted">{t('planHint')}</p>
          <Input
            label={t('courseTitle')}
            maxLength={200}
            value={plan.titre}
            onChange={(e) => majPlan((p) => void (p.titre = e.target.value))}
          />
          <Textarea
            label={t('description')}
            rows={2}
            maxLength={500}
            value={plan.description}
            onChange={(e) => majPlan((p) => void (p.description = e.target.value))}
          />
          <ol className="flex flex-col gap-4">
            {plan.sections.map((s, i) => (
              <li key={i} className="rounded-2xl border border-border p-4">
                <Input
                  label={t('sectionN', { n: i + 1 })}
                  maxLength={200}
                  value={s.titre}
                  onChange={(e) => majPlan((p) => void (p.sections[i]!.titre = e.target.value))}
                />
                <ul className="flex flex-col gap-3 ps-4">
                  {s.notions.map((n, j) => (
                    <li
                      key={j}
                      className="grid gap-x-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]"
                    >
                      <Input
                        label={t('notionN', { n: j + 1 })}
                        maxLength={120}
                        value={n.titre}
                        onChange={(e) =>
                          majPlan((p) => void (p.sections[i]!.notions[j]!.titre = e.target.value))
                        }
                      />
                      <Input
                        label={t('objectif')}
                        maxLength={300}
                        value={n.objectif}
                        onChange={(e) =>
                          majPlan(
                            (p) => void (p.sections[i]!.notions[j]!.objectif = e.target.value),
                          )
                        }
                      />
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm text-muted">
            {f.jeu === 'aucun'
              ? t('willCreate', {
                  lecons: plan.sections.reduce((s, x) => s + x.notions.length, 0) * 2,
                })
              : t('willCreateGame', {
                  lecons: plan.sections.reduce((s, x) => s + x.notions.length, 0) * 2,
                  jeu: t(`jeux.${f.jeu}`),
                })}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button onClick={() => void creer()} disabled={occupe}>
              <Etincelle />
              {occupe ? t('working') : t('create')}
            </Button>
            <Button variant="secondary" onClick={() => setEtape('form')} disabled={occupe}>
              {t('backToForm')}
            </Button>
          </div>
        </Card>
      )}

      {etape === 'creation' && (
        <Card>
          <p role="status" className="mb-4 font-semibold text-text">
            {fini
              ? echecs
                ? t('doneWithErrors', { n: echecs })
                : t('done')
              : t('progress', { n: faites, total: etapes.length })}
          </p>
          <div aria-hidden="true" className="mb-5 h-2 overflow-hidden rounded-full bg-surface-2">
            <span
              className="block h-full rounded-full bg-primary transition-all"
              style={{ width: `${etapes.length ? (faites / etapes.length) * 100 : 0}%` }}
            />
          </div>
          <ol className="flex flex-col gap-2">
            {etapes.map((e) => (
              <li
                key={e.leconId}
                className="flex items-center gap-3 rounded-xl bg-surface-2 px-4 py-2.5 text-sm"
              >
                <span
                  aria-hidden="true"
                  className={`flex size-7 shrink-0 items-center justify-center rounded-full font-bold ${
                    e.statut === 'ok'
                      ? 'bg-success text-white'
                      : e.statut === 'erreur'
                        ? 'bg-danger text-white'
                        : e.statut === 'encours'
                          ? 'animate-pulse bg-primary text-white motion-reduce:animate-none'
                          : 'bg-border text-muted'
                  }`}
                >
                  {e.statut === 'ok'
                    ? '✓'
                    : e.statut === 'erreur'
                      ? '!'
                      : e.statut === 'encours'
                        ? '…'
                        : '·'}
                </span>
                <span className="flex-1 text-text">
                  {t(`kind.${e.type}`)} — {e.titre}
                </span>
                <span className="text-muted">{t(`statut.${e.statut}`)}</span>
              </li>
            ))}
          </ol>
          {fini && (
            <div className="mt-5 flex flex-wrap gap-3">
              {coursId && (
                <Link href={`/cours/${coursId}/edition`} className="btn btn-primary">
                  {t('open')}
                </Link>
              )}
              {echecs > 0 && (
                <Button variant="secondary" onClick={() => void relancer()} disabled={occupe}>
                  {t('retry')}
                </Button>
              )}
            </div>
          )}
          {jeuChoisi && (
            <p className="mt-4 rounded-xl bg-primary-soft p-3 text-sm text-text">
              {t('gameChosen', { modele: jeuChoisi.modele })}
              {jeuChoisi.raison ? ` — ${jeuChoisi.raison}` : ''}
            </p>
          )}
          <p className="mt-4 text-sm text-muted">{t('draftNote')}</p>
        </Card>
      )}
      <Modal
        open={apercuModele !== null}
        title={apercuModele ? t(`modeles.${cleModele(apercuModele)}`) : ''}
        onClose={() => setApercuModele(null)}
      >
        {apercuModele && (
          <div className="flex flex-col gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- image statique locale */}
            <img
              src={`/exercices-ia/${APERCU_MODELE[apercuModele]}.png`}
              alt={t('previewAlt', { jeu: t(`modeles.${cleModele(apercuModele)}`) })}
              width={800}
              height={450}
              className="w-full rounded-xl border border-border"
            />
            <p className="text-muted">{t(`modeles.${cleModele(apercuModele)}Hint`)}</p>
            <p className="text-sm text-muted">{t('modelePreviewNote')}</p>
            <Button
              onClick={() => {
                maj('modele', apercuModele);
                setApercuModele(null);
              }}
            >
              {t('chooseModel')}
            </Button>
          </div>
        )}
      </Modal>
      <Modal
        open={apercu !== null}
        title={apercu ? t(`jeux.${apercu}`) : ''}
        onClose={() => setApercu(null)}
      >
        {apercu && (
          <div className="flex flex-col gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- image statique locale */}
            <img
              src={`/jeux-ia/${APERCU[apercu]}.webp`}
              alt={t('previewAlt', { jeu: t(`jeux.${apercu}`) })}
              width={800}
              height={450}
              className="w-full rounded-xl border border-border"
            />
            <p className="text-muted">{t(`jeux.${apercu}Hint`)}</p>
            <p className="text-sm text-muted">{t('previewNote')}</p>
            <Button
              onClick={() => {
                maj('jeu', apercu);
                setApercu(null);
              }}
            >
              {t('chooseGame')}
            </Button>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}

export default function CoursIaPage() {
  return (
    <RequireAuth roles={['ENSEIGNANT', 'ADMINISTRATEUR']}>
      <Content />
    </RequireAuth>
  );
}
