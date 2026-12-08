'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import QRCode from 'qrcode';
import { LienActiviteResume } from '@lms/shared';
import { Alert, Button, Modal, Select, Textarea, useToast } from './ui';
import { api, ApiError } from '@/lib/api';
import { useLoad } from '@/lib/use-load';

export interface Destination {
  id: string;
  nom: string;
  matieres: { id: string; nom: string }[];
}

/** Lien, QR code et envoi à la classe d'une activité déjà donnée. */
export function PanneauLien({ lien }: { lien: LienActiviteResume }) {
  const t = useTranslations('activites');
  const c = useTranslations('common');
  const locale = useLocale();
  const toast = useToast();
  const [qr, setQr] = useState<string | null>(null);
  const [adresse, setAdresse] = useState('');
  const [message, setMessage] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [bilan, setBilan] = useState<{ envoyes: number; echecs: number } | null>(null);

  useEffect(() => {
    const url = `${window.location.origin}/${locale}/a/${lien.code}`;
    setAdresse(url);
    QRCode.toDataURL(url, { width: 480, margin: 2 })
      .then(setQr)
      .catch(() => setQr(null));
  }, [lien.code, locale]);

  async function copier() {
    try {
      await navigator.clipboard.writeText(adresse);
      toast('success', t('copied'));
    } catch {
      toast('error', c('genericError'));
    }
  }

  async function envoyer() {
    setEnvoi(true);
    try {
      setBilan(
        await api(`/liens-activites/${lien.id}/envoyer`, {
          method: 'POST',
          body: { message: message.trim() || undefined },
        }),
      );
    } catch {
      toast('error', c('genericError'));
    } finally {
      setEnvoi(false);
    }
  }

  const local = /\/\/(localhost|127\.0\.0\.1)[:/]/.test(adresse);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">{t('forClass', { classe: lien.classe.nom })}</p>
      {qr && (
        <div className="flex flex-col items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qr}
            alt={t('qrAlt', { title: lien.titre })}
            width={240}
            height={240}
            className="rounded-xl border border-border bg-white"
          />
          <a href={qr} download={`qr-${lien.code}.png`} className="btn btn-ghost btn-sm">
            {t('downloadQr')}
          </a>
        </div>
      )}
      <div>
        <label htmlFor={`lien-${lien.id}`} className="mb-1.5 block text-sm font-semibold text-text">
          {t('link')}
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id={`lien-${lien.id}`}
            className="field min-w-0 flex-1"
            readOnly
            value={adresse}
            onFocus={(e) => e.currentTarget.select()}
          />
          <Button variant="secondary" onClick={() => void copier()}>
            {t('copy')}
          </Button>
        </div>
        {local && <p className="mt-2 text-sm text-warning">{t('localWarning')}</p>}
      </div>
      <div className="border-t border-border pt-4">
        <Textarea
          label={t('message')}
          value={message}
          maxLength={500}
          onChange={(e) => setMessage(e.target.value)}
        />
        {bilan && (
          <Alert kind={bilan.echecs ? 'error' : 'success'}>
            {t('sent', { envoyes: bilan.envoyes, echecs: bilan.echecs })}
          </Alert>
        )}
        <Button onClick={() => void envoyer()} disabled={envoi}>
          {envoi ? t('sending') : t('send', { classe: lien.classe.nom })}
        </Button>
      </div>
    </div>
  );
}

/** Donne un jeu existant à une classe, puis affiche son lien et son QR code. */
export function ModalePartager({
  jeuId,
  titre,
  onClose,
}: {
  jeuId: string;
  titre: string;
  onClose: () => void;
}) {
  const t = useTranslations('activites');
  const c = useTranslations('common');
  const classes = useLoad<Destination[]>('/liens-activites/destinations');
  const [lien, setLien] = useState<LienActiviteResume | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  async function creer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    setErreur(null);
    try {
      setLien(
        await api<LienActiviteResume>('/liens-activites', {
          method: 'POST',
          body: { jeuId, classeId: d.get('classeId') },
        }),
      );
    } catch (err) {
      setErreur(err instanceof ApiError && err.status === 403 ? t('errClass') : c('genericError'));
    }
  }

  return (
    <Modal open title={t('shareTitle', { title: titre })} onClose={onClose}>
      {erreur && <Alert kind="error">{erreur}</Alert>}
      {lien ? (
        <PanneauLien lien={lien} />
      ) : (
        <form onSubmit={(e) => void creer(e)}>
          <Select name="classeId" label={c('class')} required>
            {(classes.data ?? []).map((x) => (
              <option key={x.id} value={x.id}>
                {x.nom}
              </option>
            ))}
          </Select>
          <Button type="submit" disabled={!classes.data?.length}>
            {t('generate')}
          </Button>
        </form>
      )}
    </Modal>
  );
}
