'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ORAL_DUREE_MAX_S, type LangueOral, type ModeOral, type OralIa } from '@lms/shared';
import { AppShell, RequireAuth } from '@/components/app-shell';
import { TexteGras } from '@/components/maitrise';
import { Mascot } from '@/components/mascot';
import { ICONS } from '@/components/sidebar-shell';
import { Button, Input, Select, Textarea } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useLoad } from '@/lib/use-load';

/** Voix de synthèse du navigateur par langue d'entraînement (rien n'est envoyé ailleurs). */
const VOIX: Record<LangueOral, string> = { fr: 'fr-FR', en: 'en-GB', ar: 'ar-SA' };
const FORMATS = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm', 'audio/mp4'];

type Tour =
  { role: 'eleve'; texte: string; comprise: boolean } | { role: 'ia'; texte: string; r: OralIa };

function parler(texte: string, langue: LangueOral) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const s = window.speechSynthesis;
  s.cancel();
  const u = new SpeechSynthesisUtterance(texte);
  u.lang = VOIX[langue];
  const v = s.getVoices().find((x) => x.lang.replace('_', '-').startsWith(langue));
  if (v) u.voice = v;
  u.rate = 0.95;
  s.speak(u);
}

function enBase64(b: Blob): Promise<string> {
  return new Promise((ok, ko) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1] ?? '');
    r.onerror = () => ko(r.error);
    r.readAsDataURL(b);
  });
}

function Micro({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="34"
      height="34"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

function Oral() {
  const t = useTranslations('oral');
  const { data: quota, reload } = useLoad<{ restants: number | null }>('/adaptation/moi/oral');
  const [mode, setMode] = useState<ModeOral>('CONVERSATION');
  const [langue, setLangue] = useState<LangueOral>('fr');
  const [sujet, setSujet] = useState('');
  const textes = t.raw(`samples.${langue}`) as string[];
  const [rang, setRang] = useState(0);
  const [texte, setTexte] = useState(textes[0] ?? '');
  const [voix, setVoix] = useState(true);
  const [tours, setTours] = useState<Tour[]>([]);
  const [etat, setEtat] = useState<'pret' | 'enregistre' | 'envoi'>('pret');
  const [secondes, setSecondes] = useState(0);
  const [erreur, setErreur] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const morceaux = useRef<Blob[]>([]);
  const minuteur = useRef<ReturnType<typeof setInterval> | null>(null);
  const fin = useRef<HTMLDivElement>(null);

  const supporte =
    typeof window !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia &&
    typeof MediaRecorder !== 'undefined';

  // Changer de langue propose un texte de lecture dans cette langue.
  useEffect(() => {
    const liste = t.raw(`samples.${langue}`) as string[];
    setRang(0);
    setTexte(liste[0] ?? '');
  }, [langue, t]);

  useEffect(() => {
    fin.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [tours, etat]);

  useEffect(
    () => () => {
      if (minuteur.current) clearInterval(minuteur.current);
      rec.current?.stream.getTracks().forEach((p) => p.stop());
      if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
    },
    [],
  );

  const envoyer = useCallback(
    async (blob: Blob, mime: string) => {
      setEtat('envoi');
      try {
        const historique = tours
          .slice(-12)
          .map((x) => ({ role: x.role, texte: x.texte.slice(0, 1000) }));
        const r = await api<OralIa & { restants: number | null }>('/adaptation/moi/oral', {
          method: 'POST',
          body: {
            mode,
            langue,
            audio: await enBase64(blob),
            mime,
            ...(mode === 'CONVERSATION' && sujet.trim() ? { sujet: sujet.trim() } : {}),
            ...(mode === 'LECTURE' ? { texte } : {}),
            historique,
          },
        });
        setTours((x) => [
          ...x,
          { role: 'eleve', texte: r.transcription, comprise: r.comprise },
          { role: 'ia', texte: r.reponse, r },
        ]);
        if (voix) parler(r.reponse, langue);
      } catch (e) {
        const code =
          e instanceof ApiError ? (e.details as { code?: string } | undefined)?.code : '';
        const cles: Record<string, string> = {
          QUOTA_JOUR: 'errQuota',
          IA_INACTIVE: 'errOff',
          AUDIO_NON_SUPPORTE: 'errProvider',
          AUDIO_TROP_LONG: 'errLong',
          AUDIO_VIDE: 'errEmpty',
        };
        setErreur(t(cles[code ?? ''] ?? 'errOther'));
      } finally {
        setEtat('pret');
        reload();
      }
    },
    [tours, mode, langue, sujet, texte, voix, t, reload],
  );

  async function demarrer() {
    setErreur(null);
    window.speechSynthesis?.cancel();
    let flux: MediaStream;
    try {
      flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true } });
    } catch (e) {
      setErreur(
        t(e instanceof DOMException && e.name === 'NotAllowedError' ? 'errDenied' : 'errNoMic'),
      );
      return;
    }
    const mime = FORMATS.find((f) => MediaRecorder.isTypeSupported(f)) ?? '';
    const r = new MediaRecorder(flux, {
      ...(mime ? { mimeType: mime } : {}),
      audioBitsPerSecond: 32_000,
    });
    morceaux.current = [];
    r.ondataavailable = (ev) => ev.data.size && morceaux.current.push(ev.data);
    r.onstop = () => {
      flux.getTracks().forEach((p) => p.stop());
      if (minuteur.current) clearInterval(minuteur.current);
      const type = r.mimeType || mime || 'audio/webm';
      void envoyer(new Blob(morceaux.current, { type }), type);
    };
    rec.current = r;
    r.start();
    setSecondes(0);
    setEtat('enregistre');
    const debut = Date.now();
    minuteur.current = setInterval(() => {
      const s = Math.floor((Date.now() - debut) / 1000);
      setSecondes(s);
      if (s >= ORAL_DUREE_MAX_S && r.state === 'recording') r.stop();
    }, 250);
  }

  function arreter() {
    if (rec.current?.state === 'recording') rec.current.stop();
  }

  const epuise = quota?.restants === 0;
  const verrou = etat !== 'pret' || tours.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <header className="bandeau-enfant px-6 py-8 sm:px-10">
        <div className="relative flex items-center justify-between gap-6">
          <div className="flex max-w-xl flex-col gap-2">
            <h1 className="text-[clamp(2rem,4.6vw,3rem)] leading-[1.1]">
              <span className="surligne">{t('title')}</span>
            </h1>
            <p className="text-lg font-semibold opacity-95">{t('subtitle')}</p>
          </div>
          <div className="hidden shrink-0 rounded-full bg-white/95 p-3 md:block">
            <Mascot size={110} mood="happy" label="" />
          </div>
        </div>
      </header>

      <section aria-labelledby="reglages" className="card flex flex-col gap-4 p-5 sm:p-6">
        <h2 id="reglages" className="text-xl">
          {t('setup')}
        </h2>
        <fieldset disabled={verrou}>
          <legend className="mb-2 font-semibold text-text">{t('modeLabel')}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {(['CONVERSATION', 'LECTURE'] as const).map((m) => (
              <label key={m} className="choice items-start">
                <input type="radio" name="mode" checked={mode === m} onChange={() => setMode(m)} />
                <span className="flex flex-col font-semibold">
                  {t(`mode.${m}`)}
                  <span className="text-sm font-normal text-muted">{t(`modeHint.${m}`)}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label={t('language')}
            value={langue}
            disabled={verrou}
            onChange={(e) => setLangue(e.target.value as LangueOral)}
          >
            {(['fr', 'en', 'ar'] as const).map((l) => (
              <option key={l} value={l}>
                {t(`lang.${l}`)}
              </option>
            ))}
          </Select>
          {mode === 'CONVERSATION' && (
            <Input
              label={t('topic')}
              hint={t('topicHint')}
              value={sujet}
              maxLength={200}
              disabled={verrou}
              onChange={(e) => setSujet(e.target.value)}
            />
          )}
        </div>
        {mode === 'LECTURE' && (
          <div className="flex flex-col gap-2">
            <Textarea
              label={t('textToRead')}
              hint={t('textHint')}
              rows={4}
              maxLength={2000}
              value={texte}
              dir={langue === 'ar' ? 'rtl' : 'ltr'}
              lang={langue}
              className="text-lg leading-relaxed"
              onChange={(e) => setTexte(e.target.value)}
            />
            <div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  const n = (rang + 1) % textes.length;
                  setRang(n);
                  setTexte(textes[n] ?? '');
                }}
              >
                {t('otherText')}
              </Button>
            </div>
          </div>
        )}
        <label className="flex items-center gap-2 text-body">
          <input type="checkbox" checked={voix} onChange={(e) => setVoix(e.target.checked)} />
          {t('readAloud')}
        </label>
      </section>

      <section aria-labelledby="echanges" className="card flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="echanges" className="text-xl">
            {t(mode === 'LECTURE' ? 'readingTitle' : 'chatTitle')}
          </h2>
          {tours.length > 0 && (
            <Button
              size="sm"
              variant="ghost"
              disabled={etat !== 'pret'}
              onClick={() => {
                window.speechSynthesis?.cancel();
                setTours([]);
              }}
            >
              {t('restart')}
            </Button>
          )}
        </div>

        {tours.length === 0 && (
          <p className="rounded-2xl bg-primary-soft p-4 text-lg text-text">
            {t(mode === 'LECTURE' ? 'introReading' : 'introChat')}
          </p>
        )}

        <ol className="flex flex-col gap-3" aria-live="polite">
          {tours.map((x, i) =>
            x.role === 'eleve' ? (
              <li key={i} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-ee-sm bg-primary px-4 py-3 text-white">
                  <span className="sr-only">{t('you')} : </span>
                  <span lang={langue} dir="auto">
                    {x.comprise && x.texte ? x.texte : t('notHeard')}
                  </span>
                </div>
              </li>
            ) : (
              <li key={i} className="flex flex-col items-start gap-2">
                <div className="flex max-w-[85%] items-start gap-2 rounded-2xl rounded-es-sm border-2 border-border bg-surface px-4 py-3 text-text">
                  <span className="sr-only">{t('tutor')} : </span>
                  <span lang={langue} dir="auto" className="flex-1 text-lg">
                    {x.texte}
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon btn-sm shrink-0"
                    onClick={() => parler(x.texte, langue)}
                    aria-label={t('replay')}
                    title={t('replay')}
                  >
                    🔊
                  </button>
                </div>
                {x.r.remarque_langue && (
                  <p className="max-w-[85%] rounded-2xl border-2 border-dashed border-[#f5d76e] bg-[#fff8db] px-4 py-2 text-[#4a3b1a]">
                    <strong>💡 {t('langTip')} </strong>
                    <TexteGras texte={x.r.remarque_langue} />
                  </p>
                )}
                {x.r.score_lecture !== null && (
                  <div className="w-full max-w-[85%] rounded-2xl bg-success-bg p-4 text-text">
                    <p className="font-display text-2xl font-semibold">
                      {t('score', { n: x.r.score_lecture })}
                    </p>
                    {x.r.passages_oublies.length > 0 && (
                      <div className="mt-2">
                        <strong>{t('skipped')}</strong>
                        <ul className="ms-5 list-disc" lang={langue} dir="auto">
                          {x.r.passages_oublies.map((p, j) => (
                            <li key={j}>{p}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {x.r.mots_a_travailler.length > 0 && (
                      <p className="mt-2">
                        <strong>{t('words')} </strong>
                        <span lang={langue} dir="auto">
                          {x.r.mots_a_travailler.join(' · ')}
                        </span>
                      </p>
                    )}
                    {x.r.conseil_lecture && (
                      <p className="mt-2">
                        <strong>{t('advice')} </strong>
                        {x.r.conseil_lecture}
                      </p>
                    )}
                  </div>
                )}
              </li>
            ),
          )}
        </ol>

        {etat === 'envoi' && (
          <p role="status" className="flex items-center gap-3 font-semibold text-primary">
            <span
              aria-hidden="true"
              className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-primary motion-reduce:animate-none"
            />
            {t('listening')}
          </p>
        )}
        {erreur && (
          <p role="alert" className="rounded-2xl bg-danger-bg p-4 font-semibold text-danger">
            {erreur}
          </p>
        )}

        <div ref={fin} className="flex flex-col items-center gap-3 pt-2">
          {!supporte ? (
            <p className="text-danger">{t('errBrowser')}</p>
          ) : etat === 'enregistre' ? (
            <>
              <button
                type="button"
                onClick={arreter}
                className="flex size-24 items-center justify-center rounded-full bg-danger text-white shadow-lg ring-8 ring-danger-bg motion-safe:animate-pulse"
                aria-label={t('stop')}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="34"
                  height="34"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <rect x="6" y="6" width="12" height="12" rx="2" />
                </svg>
              </button>
              <p role="status" className="font-semibold text-text">
                {t('recording', { s: secondes, max: ORAL_DUREE_MAX_S })}
              </p>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void demarrer()}
                disabled={etat !== 'pret' || epuise || (mode === 'LECTURE' && !texte.trim())}
                className="flex size-24 items-center justify-center rounded-full bg-primary text-white shadow-lg ring-8 ring-primary-soft transition hover:scale-105 disabled:cursor-not-allowed disabled:opacity-50"
                aria-label={t(mode === 'LECTURE' ? 'startReading' : 'start')}
              >
                <Micro d={ICONS.micro} />
              </button>
              <p className="font-semibold text-text">
                {t(mode === 'LECTURE' ? 'startReading' : 'start')}
              </p>
            </>
          )}
          {quota && quota.restants !== null && (
            <p className="text-sm text-muted">{t('left', { n: quota.restants })}</p>
          )}
        </div>
        <p className="text-xs text-muted">{t('privacy')}</p>
      </section>
    </div>
  );
}

export default function OralPage() {
  return (
    <RequireAuth roles={['ELEVE', 'ENSEIGNANT', 'ADMINISTRATEUR', 'RESPONSABLE_PEDAGOGIQUE']}>
      <AppShell>
        <Oral />
      </AppShell>
    </RequireAuth>
  );
}
