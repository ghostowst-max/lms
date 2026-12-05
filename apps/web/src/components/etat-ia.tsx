'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ConsommationIA, LimitesIa } from '@/components/limites-ia';
import { Alert, Badge, Button, Card } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import { useLoad } from '@/lib/use-load';

interface EtatIA {
  configuree: boolean;
  joignable: boolean;
  active: boolean;
  cle: boolean;
  operationnelle: boolean;
  modele: string | null;
  effort: string | null;
  consommation: ConsommationIA;
}

const dollars = (micro: number) =>
  `${(micro / 1_000_000).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;

/**
 * Console d'administration : état du service IA (joignable, activé, clé présente, modèle),
 * consommation du mois face au budget et test réel de la configuration.
 */
export function EtatIa() {
  const t = useTranslations('admin.ia');
  const { data: e, error, reload } = useLoad<EtatIA>('/ia/etat');
  const [test, setTest] = useState<{ ok: boolean; texte: string } | null>(null);
  const [occupe, setOccupe] = useState(false);

  async function diagnostiquer() {
    setOccupe(true);
    setTest(null);
    try {
      const r = await api<{ message: string; usage: { coutMicroUsd: number; dureeMs: number } }>(
        '/ia/diagnostic',
        { method: 'POST' },
      );
      setTest({
        ok: true,
        texte: t('testOk', {
          message: r.message,
          cout: dollars(r.usage.coutMicroUsd),
          duree: (r.usage.dureeMs / 1000).toFixed(1),
        }),
      });
    } catch (err) {
      const code =
        err instanceof ApiError ? ((err.details as { code?: string } | undefined)?.code ?? '') : '';
      setTest({ ok: false, texte: t('testKo', { code: code || '—' }) });
    } finally {
      setOccupe(false);
      reload();
    }
  }

  const statut = !e
    ? null
    : e.operationnelle
      ? { tone: 'success' as const, texte: t('statusOn') }
      : !e.configuree || !e.joignable
        ? { tone: 'danger' as const, texte: t('statusDown') }
        : { tone: 'neutral' as const, texte: t('statusOff') };

  return (
    <section aria-labelledby="ad-ia">
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id="ad-ia" className="text-xl">
            {t('title')}
          </h2>
          {statut && <Badge tone={statut.tone}>{statut.texte}</Badge>}
        </div>
        {error && <Alert kind="error">{t('loadError')}</Alert>}
        {e && (
          <div className="grid gap-6 lg:grid-cols-2">
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              <dt className="text-muted">{t('service')}</dt>
              <dd className="font-semibold">{e.joignable ? t('reachable') : t('unreachable')}</dd>
              <dt className="text-muted">{t('switch')}</dt>
              <dd className="font-semibold">{e.active ? t('on') : t('off')}</dd>
              <dt className="text-muted">{t('key')}</dt>
              <dd className="font-semibold">{e.cle ? t('keyOk') : t('keyMissing')}</dd>
              <dt className="text-muted">{t('model')}</dt>
              <dd className="font-semibold">
                {e.modele ?? '—'}
                {e.effort ? ` · ${t('effort', { e: e.effort })}` : ''}
              </dd>
            </dl>
            <p className="text-sm text-muted lg:text-end">
              {t('calls', { n: e.consommation.appels })} ·{' '}
              <Link href="/admin/ia" className="font-semibold text-primary underline">
                {t('details')}
              </Link>
            </p>
          </div>
        )}
        {e && (
          <div className="mt-5 border-t border-border pt-4">
            <LimitesIa consommation={e.consommation} />
          </div>
        )}
        {e && !e.operationnelle && <p className="mt-4 text-sm text-muted">{t('howTo')}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            onClick={diagnostiquer}
            disabled={!e?.operationnelle || occupe}
          >
            {occupe ? t('testing') : t('test')}
          </Button>
          <Link href="/atelier-ia" className="btn btn-primary">
            {t('tryLab')}
          </Link>
          <span className="text-sm text-muted">{t('privacy')}</span>
        </div>
        {test && (
          <Alert kind={test.ok ? 'success' : 'error'} className="mt-4">
            {test.texte}
          </Alert>
        )}
      </Card>
    </section>
  );
}
