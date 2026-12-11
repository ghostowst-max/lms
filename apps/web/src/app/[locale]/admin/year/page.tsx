'use client';

import { FormEvent, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { AdminHeader, AdminLoadState, AdminSectionHeading } from '@/components/admin-management';
import {
  Alert,
  Badge,
  Button,
  Card,
  Icon,
  ICON_PATHS,
  Input,
  ProgressBar,
  Select,
} from '@/components/ui';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/use-load';

interface Classe {
  id: string;
  nom: string;
  anneeScolaire: string;
}

export default function YearPage() {
  const t = useTranslations('admin.year');
  const c = useTranslations('common');
  const f = useFormatter();
  const [source, setSource] = useState('2025-2026');
  const [target, setTarget] = useState('2026-2027');
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{
    classesArchivees: number;
    elevesReaffectes: number;
  } | null>(null);
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  const classes = useLoad<Classe[]>('/classes');

  const sources = (classes.data ?? []).filter((x) => x.anneeScolaire === source);
  const targets = (classes.data ?? []).filter((x) => x.anneeScolaire === target);
  const targetIds = new Set(targets.map(({ id }) => id));
  const correspondances = sources
    .filter(({ id }) => targetIds.has(mapping[id] ?? ''))
    .map(({ id }) => ({ classeSourceId: id, classeCibleId: mapping[id]! }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving || source === target || !sources.length) return;
    setError(false);
    setResult(null);
    setSaving(true);
    try {
      setResult(
        await api('/annee/passage', {
          method: 'POST',
          body: { anneeSource: source, anneeCible: target, correspondances },
        }),
      );
      setMapping({});
      classes.reload();
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <AdminHeader title={t('title')} description={t('intro')} icon={ICON_PATHS.calendar} />
      {(classes.error || !classes.data) && (
        <AdminLoadState error={classes.error} reload={classes.reload} />
      )}
      {error && <Alert kind="error">{c('genericError')}</Alert>}
      {result && (
        <Alert kind="success">
          {t('done', { archived: result.classesArchivees, moved: result.elevesReaffectes })}
        </Alert>
      )}
      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_17rem]">
        <form onSubmit={onSubmit} className="min-w-0 space-y-5">
          <fieldset disabled={saving} className="space-y-5">
            <Card>
              <AdminSectionHeading
                id="year-period"
                title={t('period')}
                icon={ICON_PATHS.calendar}
              />
              <div className="grid items-start gap-x-3 sm:grid-cols-[1fr_auto_1fr]">
                <Input
                  label={t('source')}
                  value={source}
                  onChange={(e) => {
                    setSource(e.target.value);
                    setMapping({});
                  }}
                  pattern="\d{4}-\d{4}"
                  required
                />
                <span
                  aria-hidden="true"
                  className="mx-auto hidden size-10 place-items-center rounded-full bg-primary-soft text-primary-soft-fg sm:mt-7 sm:grid"
                >
                  <Icon d={ICON_PATHS.arrow} size={18} className="rtl:rotate-180" />
                </span>
                <Input
                  label={t('target')}
                  value={target}
                  onChange={(e) => {
                    setTarget(e.target.value);
                    setMapping({});
                  }}
                  pattern="\d{4}-\d{4}"
                  required
                />
              </div>
              {source === target && <p className="text-sm text-danger">{t('sameYear')}</p>}
            </Card>
            <Card>
              <AdminSectionHeading
                id="year-mapping"
                title={t('classMappings')}
                icon={ICON_PATHS.layers}
                actions={classes.data && <Badge tone="accent">{f.number(sources.length)}</Badge>}
              />
              {classes.data && sources.length === 0 && (
                <p className="text-sm text-muted">{t('noSources')}</p>
              )}
              <div className="grid gap-x-4 sm:grid-cols-2">
                {sources.map((s) => (
                  <Select
                    key={s.id}
                    label={t('mapping', { name: s.nom })}
                    value={targetIds.has(mapping[s.id] ?? '') ? mapping[s.id] : ''}
                    onChange={(e) => setMapping((m) => ({ ...m, [s.id]: e.target.value }))}
                  >
                    <option value="">{t('noTarget')}</option>
                    {targets.map((tc) => (
                      <option key={tc.id} value={tc.id}>
                        {tc.nom}
                      </option>
                    ))}
                  </Select>
                ))}
              </div>
            </Card>
            <Button type="submit" disabled={classes.error || !sources.length || source === target}>
              <Icon d={ICON_PATHS.arrow} size={18} className="rtl:rotate-180" />
              {saving ? c('loading') : t('run')}
            </Button>
          </fieldset>
        </form>
        {classes.data && (
          <aside aria-labelledby="year-summary">
            <Card>
              <AdminSectionHeading
                id="year-summary"
                title={t('summary')}
                icon={ICON_PATHS.clipboard}
              />
              <dl className="divide-y divide-border">
                {[
                  { label: t('sourceClasses'), value: sources.length },
                  { label: t('targetClasses'), value: targets.length },
                  { label: t('mappedClasses'), value: correspondances.length },
                ].map(({ label, value }) => (
                  <div key={label} className="flex items-center justify-between gap-3 py-3">
                    <dt className="text-sm text-muted">{label}</dt>
                    <dd className="font-semibold tabular-nums text-text">{f.number(value)}</dd>
                  </div>
                ))}
              </dl>
              {sources.length > 0 && (
                <div className="mt-4">
                  <ProgressBar
                    value={Math.round((correspondances.length / sources.length) * 100)}
                    label={t('mappedClasses')}
                  />
                </div>
              )}
            </Card>
          </aside>
        )}
      </div>
    </div>
  );
}
