'use client';

import { FormEvent, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { CorrectionIa, QuestionQcmIa } from '@lms/shared';
import { AppShell, RequireAuth } from '@/components/app-shell';
import {
  Alert,
  Button,
  Card,
  Icon,
  ICON_PATHS,
  Input,
  PageHeader,
  Select,
  Textarea,
} from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import { useLoad } from '@/lib/use-load';

interface Usage {
  modele: string;
  coutMicroUsd: number;
  dureeMs: number;
}
interface Exemple {
  niveau: string;
  bareme: string;
  consigne: string;
  attendu: string;
  reponse: string;
}
type Onglet = 'corriger' | 'generer';

const ETINCELLE =
  'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z';
const NIVEAUX = ['CP', 'CE1', 'CE2', 'CM1', 'CM2', '6e', '5e', '4e', '3e'];

/** Code d'erreur stable renvoyé par l'API (service IA). */
const codeErreur = (e: unknown) =>
  e instanceof ApiError ? ((e.details as { code?: string } | undefined)?.code ?? '') : '';

function PiedUsage({ u }: { u: Usage }) {
  const t = useTranslations('atelier');
  const locale = useLocale();
  return (
    <p className="mt-4 border-t border-border pt-3 text-xs text-muted">
      {t('usage', {
        modele: u.modele,
        duree: (u.dureeMs / 1000).toLocaleString(locale, { maximumFractionDigits: 1 }),
        cout: (u.coutMicroUsd / 1_000_000).toLocaleString(locale, {
          style: 'currency',
          currency: 'USD',
          currencyDisplay: 'narrowSymbol',
          maximumFractionDigits: 4,
        }),
      })}
    </p>
  );
}

function Reflexion() {
  const t = useTranslations('atelier');
  return (
    <div role="status" className="card flex items-center gap-4 p-5">
      <span
        aria-hidden="true"
        className="flex size-11 shrink-0 animate-pulse items-center justify-center rounded-2xl text-white motion-reduce:animate-none"
        style={{ background: 'linear-gradient(135deg, #7c3aed, #0ea5a0)' }}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
          <path d={ETINCELLE} />
        </svg>
      </span>
      <span>
        <span className="block font-semibold text-text">{t('thinking')}</span>
        <span className="block text-sm text-muted">{t('thinkingHint')}</span>
      </span>
    </div>
  );
}

// ----------------------------------------------------------------------------- correction
function Corriger({ onErreur }: { onErreur: (e: unknown) => void }) {
  const t = useTranslations('atelier');
  const locale = useLocale();
  const exemples = t.raw('examples') as Exemple[];
  const [k, setK] = useState(0);
  const [f, setF] = useState<Exemple>(exemples[0]!);
  const [occupe, setOccupe] = useState(false);
  const [res, setRes] = useState<{ resultat: CorrectionIa; usage: Usage; bareme: number } | null>(
    null,
  );
  const maj = (cle: keyof Exemple) => (v: string) => setF((x) => ({ ...x, [cle]: v }));

  function exempleSuivant() {
    const n = (k + 1) % exemples.length;
    setK(n);
    setF(exemples[n]!);
    setRes(null);
  }

  async function envoyer(e: FormEvent) {
    e.preventDefault();
    setOccupe(true);
    setRes(null);
    onErreur(null);
    try {
      const r = await api<{ resultat: CorrectionIa; usage: Usage }>('/ia/corriger', {
        method: 'POST',
        body: {
          consigne: f.consigne,
          ...(f.attendu.trim() ? { attendu: f.attendu } : {}),
          reponse: f.reponse,
          bareme: Number(f.bareme),
          niveau: f.niveau,
        },
      });
      setRes({ ...r, bareme: Number(f.bareme) });
    } catch (err) {
      onErreur(err);
    } finally {
      setOccupe(false);
    }
  }

  const ratio = res ? res.resultat.note / res.bareme : 0;
  const teinte =
    ratio >= 0.75
      ? { fg: 'var(--color-success)', bg: 'var(--color-success-bg)', label: t('levelGood') }
      : ratio >= 0.5
        ? { fg: 'var(--color-warning)', bg: 'var(--color-warning-bg)', label: t('levelMid') }
        : { fg: 'var(--color-danger)', bg: 'var(--color-danger-bg)', label: t('levelLow') };
  const note = res?.resultat.note.toLocaleString(locale, { maximumFractionDigits: 1 });

  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <Card>
        <form onSubmit={envoyer}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg">{t('correctTitle')}</h2>
            <Button type="button" variant="ghost" size="sm" onClick={exempleSuivant}>
              {t('otherExample', { n: k + 1, total: exemples.length })}
            </Button>
          </div>
          <div className="grid gap-x-4 sm:grid-cols-2">
            <Select
              label={t('level')}
              value={f.niveau}
              onChange={(e) => maj('niveau')(e.target.value)}
            >
              {NIVEAUX.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
            <Select
              label={t('scale')}
              value={f.bareme}
              onChange={(e) => maj('bareme')(e.target.value)}
            >
              {['5', '10', '20'].map((b) => (
                <option key={b} value={b}>
                  {t('outOf', { n: b })}
                </option>
              ))}
            </Select>
          </div>
          <Textarea
            label={t('question')}
            rows={2}
            maxLength={2000}
            required
            value={f.consigne}
            onChange={(e) => maj('consigne')(e.target.value)}
          />
          <Textarea
            label={t('expected')}
            hint={t('expectedHint')}
            rows={2}
            maxLength={2000}
            value={f.attendu}
            onChange={(e) => maj('attendu')(e.target.value)}
          />
          <Textarea
            label={t('answer')}
            hint={t('answerHint')}
            rows={4}
            maxLength={4000}
            value={f.reponse}
            onChange={(e) => maj('reponse')(e.target.value)}
          />
          <Button type="submit" disabled={occupe}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
              <path d={ETINCELLE} />
            </svg>
            {occupe ? t('working') : t('correctBtn')}
          </Button>
        </form>
      </Card>

      <div className="flex flex-col gap-4" aria-live="polite">
        {occupe && <Reflexion />}
        {!occupe && !res && <p className="card p-6 text-muted">{t('correctEmpty')}</p>}
        {res && (
          <Card>
            <h2 className="sr-only">{t('resultTitle')}</h2>
            <div className="flex flex-wrap items-center gap-5">
              <div
                className="flex size-28 shrink-0 flex-col items-center justify-center rounded-full border-[6px]"
                style={{ borderColor: teinte.fg, background: teinte.bg }}
              >
                <span className="font-display text-3xl font-extrabold leading-none text-text">
                  {note}
                </span>
                <span className="text-sm font-semibold text-muted">/ {res.bareme}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold" style={{ color: teinte.fg }}>
                  {t('proposedGrade', { note: note ?? '', bareme: res.bareme })} · {teinte.label}
                </p>
                <p className="mt-2 rounded-2xl rounded-ss-sm bg-primary-soft p-4 text-text">
                  {res.resultat.appreciation}
                </p>
              </div>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-success-bg p-4">
                <h3 className="mb-2 font-display font-bold text-success">{t('strengths')}</h3>
                {res.resultat.points_forts.length ? (
                  <ul className="flex flex-col gap-1.5 text-sm text-text">
                    {res.resultat.points_forts.map((p) => (
                      <li key={p} className="flex gap-2">
                        <Icon
                          d={ICON_PATHS.check}
                          size={16}
                          className="mt-0.5 shrink-0 text-success"
                        />
                        {p}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted">—</p>
                )}
              </div>
              <div className="rounded-2xl bg-warning-bg p-4">
                <h3 className="mb-2 font-display font-bold text-warning">{t('improve')}</h3>
                {res.resultat.a_ameliorer.length ? (
                  <ul className="flex list-disc flex-col gap-1.5 ps-5 text-sm text-text">
                    {res.resultat.a_ameliorer.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted">{t('nothingToImprove')}</p>
                )}
              </div>
            </div>
            <p className="mt-4 rounded-2xl border border-border p-4 text-sm">
              <span className="font-bold text-text">{t('advice')} </span>
              {res.resultat.conseil}
            </p>
            <p className="mt-3 text-xs text-muted">{t('disclaimer')}</p>
            <PiedUsage u={res.usage} />
          </Card>
        )}
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------------- génération
function Generer({ onErreur }: { onErreur: (e: unknown) => void }) {
  const t = useTranslations('atelier');
  const [sujet, setSujet] = useState(t('genExample'));
  const [niveau, setNiveau] = useState('CM1');
  const [nombre, setNombre] = useState('5');
  const [occupe, setOccupe] = useState(false);
  const [res, setRes] = useState<{ questions: QuestionQcmIa[]; usage: Usage } | null>(null);
  const [choix, setChoix] = useState<Record<number, number>>({});

  async function envoyer(e: FormEvent) {
    e.preventDefault();
    setOccupe(true);
    setRes(null);
    setChoix({});
    onErreur(null);
    try {
      const r = await api<{ resultat: { questions: QuestionQcmIa[] }; usage: Usage }>(
        '/ia/generer',
        { method: 'POST', body: { sujet, niveau, nombre: Number(nombre) } },
      );
      setRes({ questions: r.resultat.questions, usage: r.usage });
    } catch (err) {
      onErreur(err);
    } finally {
      setOccupe(false);
    }
  }

  const repondues = Object.keys(choix).length;
  const justes = res
    ? res.questions.filter((q, i) => choix[i] !== undefined && choix[i] === q.bonne).length
    : 0;

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <form onSubmit={envoyer}>
          <h2 className="mb-4 text-lg">{t('genTitle')}</h2>
          <Input
            label={t('topic')}
            hint={t('topicHint')}
            required
            minLength={3}
            maxLength={300}
            value={sujet}
            onChange={(e) => setSujet(e.target.value)}
          />
          <div className="grid gap-x-4 sm:grid-cols-2">
            <Select label={t('level')} value={niveau} onChange={(e) => setNiveau(e.target.value)}>
              {NIVEAUX.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
            <Select label={t('count')} value={nombre} onChange={(e) => setNombre(e.target.value)}>
              {['3', '5', '8', '10'].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </div>
          <Button type="submit" disabled={occupe}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
              <path d={ETINCELLE} />
            </svg>
            {occupe ? t('working') : t('genBtn')}
          </Button>
        </form>
      </Card>

      <div aria-live="polite" className="flex flex-col gap-4">
        {occupe && <Reflexion />}
        {res && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-semibold text-text">{t('genDone', { n: res.questions.length })}</p>
              {repondues > 0 && (
                <p className="rounded-full bg-primary-soft px-4 py-1.5 text-sm font-bold text-primary">
                  {t('score', { ok: justes, n: repondues })}
                </p>
              )}
            </div>
            <ol className="grid gap-4 lg:grid-cols-2">
              {res.questions.map((q, i) => {
                const c = choix[i];
                return (
                  <li key={i} className="card flex flex-col gap-3 p-5">
                    <fieldset>
                      <legend className="mb-3 font-semibold text-text">
                        <span className="me-2 inline-flex size-7 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary">
                          {i + 1}
                        </span>
                        {q.enonce}
                      </legend>
                      <div className="flex flex-col gap-2">
                        {q.options.map((o, j) => {
                          const bonne = c !== undefined && j === q.bonne;
                          const fausse = c === j && j !== q.bonne;
                          return (
                            <label
                              key={j}
                              className={`choice items-center ${bonne ? '!border-success !bg-success-bg' : ''} ${fausse ? '!border-danger !bg-danger-bg' : ''}`}
                            >
                              <input
                                type="radio"
                                name={`q${i}`}
                                checked={c === j}
                                disabled={c !== undefined}
                                onChange={() => setChoix((x) => ({ ...x, [i]: j }))}
                              />
                              <span className="flex-1">{o}</span>
                              {bonne && (
                                <span className="text-sm font-bold text-success">
                                  ✓ {t('right')}
                                </span>
                              )}
                              {fausse && (
                                <span className="text-sm font-bold text-danger">
                                  ✗ {t('wrong')}
                                </span>
                              )}
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                    {c !== undefined && (
                      <p className="rounded-xl bg-surface-2 p-3 text-sm text-body">
                        <span className="font-bold text-text">{t('why')} </span>
                        {q.explication}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
            <p className="text-xs text-muted">{t('genDisclaimer')}</p>
            <PiedUsage u={res.usage} />
            <DonnerEnDevoir questions={res.questions} sujet={sujet} />
          </>
        )}
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------------- devoir
interface Ref {
  id: string;
  nom: string;
}
const dansJours = (n: number) => {
  const d = new Date(Date.now() + n * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Transforme le QCM généré en devoir réel pour une classe (exercices publiés + devoir). */
function DonnerEnDevoir({ questions, sujet }: { questions: QuestionQcmIa[]; sujet: string }) {
  const t = useTranslations('atelier');
  const classes = useLoad<Ref[]>('/classes');
  const matieres = useLoad<Ref[]>('/matieres');
  const [titre, setTitre] = useState(t('hwDefaultTitle', { sujet: sujet.slice(0, 120) }));
  const [classeId, setClasseId] = useState('');
  const [matiereId, setMatiereId] = useState('');
  const [date, setDate] = useState(dansJours(7));
  const [occupe, setOccupe] = useState(false);
  const [fait, setFait] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const classe = classeId || classes.data?.[0]?.id || '';
  const matiere = matiereId || matieres.data?.[0]?.id || '';

  async function creer(e: FormEvent) {
    e.preventDefault();
    setOccupe(true);
    setErreur(null);
    try {
      const r = await api<{ devoirId: string }>('/ia/qcm/devoir', {
        method: 'POST',
        body: {
          titre,
          consigne: t('hwInstruction'),
          classeId: classe,
          matiereId: matiere,
          fermeLe: new Date(`${date}T23:59:00`).toISOString(),
          questions,
        },
      });
      setFait(r.devoirId);
    } catch (err) {
      setErreur(err instanceof ApiError && err.status === 403 ? t('hwForbidden') : t('hwError'));
    } finally {
      setOccupe(false);
    }
  }

  if (fait)
    return (
      <div className="card flex flex-wrap items-center justify-between gap-4 border-success p-5">
        <p role="status" className="font-semibold text-success">
          ✓ {t('hwDone')}
        </p>
        <Link href={`/devoirs/${fait}`} className="btn btn-primary">
          {t('hwOpen')}
        </Link>
      </div>
    );
  return (
    <Card>
      <form onSubmit={creer}>
        <h2 className="mb-1 text-lg">{t('hwTitle')}</h2>
        <p className="mb-4 text-sm text-muted">{t('hwHint')}</p>
        {erreur && <Alert kind="error">{erreur}</Alert>}
        <Input
          label={t('hwName')}
          required
          maxLength={200}
          value={titre}
          onChange={(e) => setTitre(e.target.value)}
        />
        <div className="grid gap-x-4 sm:grid-cols-3">
          <Select label={t('hwClass')} value={classe} onChange={(e) => setClasseId(e.target.value)}>
            {(classes.data ?? []).map((k) => (
              <option key={k.id} value={k.id}>
                {k.nom}
              </option>
            ))}
          </Select>
          <Select
            label={t('hwSubject')}
            value={matiere}
            onChange={(e) => setMatiereId(e.target.value)}
          >
            {(matieres.data ?? []).map((k) => (
              <option key={k.id} value={k.id}>
                {k.nom}
              </option>
            ))}
          </Select>
          <Input
            type="date"
            label={t('hwDue')}
            required
            min={dansJours(0)}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={occupe || !classe || !matiere}>
          <Icon d={ICON_PATHS.send} size={18} />
          {occupe ? t('working') : t('hwCreate', { n: questions.length })}
        </Button>
      </form>
    </Card>
  );
}

// ----------------------------------------------------------------------------- page
function Atelier() {
  const t = useTranslations('atelier');
  const etat = useLoad<{ operationnelle: boolean; modele: string | null }>('/ia/etat');
  const [onglet, setOnglet] = useState<Onglet>('corriger');
  const [erreur, setErreur] = useState<string | null>(null);
  const surErreur = (e: unknown) => {
    if (!e) return setErreur(null);
    const code = codeErreur(e);
    const connus = [
      'IA_INACTIVE',
      'IA_BUDGET',
      'LIMITE',
      'INDISPONIBLE',
      'REFUS',
      'IA_INJOIGNABLE',
    ];
    setErreur(t(`errors.${connus.includes(code) ? code : 'OTHER'}`));
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('title')} description={t('subtitle')} />
      {etat.data && !etat.data.operationnelle && (
        <p className="rounded-xl bg-warning-bg px-4 py-3 font-medium text-warning">{t('off')}</p>
      )}
      {etat.data?.operationnelle && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-success-bg px-3 py-1 font-semibold text-success">
            <span aria-hidden="true" className="size-2 rounded-full bg-current" />
            {t('on')}
          </span>
          {t('model', { m: etat.data.modele ?? '—' })} ·
          <Link href="/ia" className="font-semibold text-primary underline">
            {t('seeUsage')}
          </Link>
        </p>
      )}

      <div role="tablist" aria-label={t('tools')} className="flex flex-wrap gap-2">
        {(['corriger', 'generer'] as const).map((o) => (
          <button
            key={o}
            type="button"
            role="tab"
            id={`tab-${o}`}
            aria-selected={onglet === o}
            aria-controls={`panel-${o}`}
            onClick={() => {
              setOnglet(o);
              setErreur(null);
            }}
            className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-5 font-semibold transition-colors ${
              onglet === o
                ? 'border-primary bg-primary text-primary-fg'
                : 'border-border bg-surface text-body hover:border-primary'
            }`}
          >
            <Icon d={o === 'corriger' ? ICON_PATHS.check : ICON_PATHS.file} size={18} />
            {t(`tab.${o}`)}
          </button>
        ))}
      </div>

      {erreur && <Alert kind="error">{erreur}</Alert>}

      <div role="tabpanel" id={`panel-${onglet}`} aria-labelledby={`tab-${onglet}`}>
        {onglet === 'corriger' ? (
          <Corriger onErreur={surErreur} />
        ) : (
          <Generer onErreur={surErreur} />
        )}
      </div>
    </div>
  );
}

export default function AtelierIaPage() {
  return (
    <RequireAuth roles={['ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <AppShell>
        <Atelier />
      </AppShell>
    </RequireAuth>
  );
}
