'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Alert, Button, Icon, ICON_PATHS, Modal, useToast } from './ui';
import { useRouter } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';

export function SuppressionContenu({
  type,
  id,
  titre,
  retour,
}: {
  type: 'cours' | 'exercices' | 'devoirs';
  id: string;
  titre: string;
  retour: string;
}) {
  const t = useTranslations('suppression');
  const c = useTranslations('common');
  const toast = useToast();
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function supprimer() {
    if (enCours) return;
    setEnCours(true);
    setErreur(null);
    try {
      await api(`/${type}/${id}`, { method: 'DELETE' });
      toast('success', t(`${type}.succes`));
      router.replace(retour);
    } catch (err) {
      setErreur(
        err instanceof ApiError && err.status === 409 && type === 'exercices'
          ? t('exercices.utilise')
          : c('genericError'),
      );
      setEnCours(false);
    }
  }

  return (
    <>
      <Button
        variant="secondary"
        className="text-danger"
        onClick={() => {
          setErreur(null);
          setOuvert(true);
        }}
      >
        <Icon d={ICON_PATHS.trash} size={18} />
        {t(`${type}.action`)}
      </Button>
      <Modal
        open={ouvert}
        title={t(`${type}.action`)}
        onClose={() => setOuvert(false)}
        closeDisabled={enCours}
        closeLabel={c('cancel')}
      >
        <p className="mb-4">{t(`${type}.confirmation`, { titre })}</p>
        {erreur && (
          <Alert kind="error" className="mb-3">
            {erreur}
          </Alert>
        )}
        <Button variant="danger" onClick={() => void supprimer()} disabled={enCours}>
          {enCours ? t('enCours') : c('delete')}
        </Button>
      </Modal>
    </>
  );
}
