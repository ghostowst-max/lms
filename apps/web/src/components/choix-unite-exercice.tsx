'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Alert, Select } from './ui';
import { useLoad } from '@/lib/use-load';
import type { EmplacementExercice } from '@/lib/exercices';
import type { CoursDetail } from './cours-manager';

type Cours = EmplacementExercice['cours'] & {
  matiereId: string;
  niveauId: string;
};

export type UniteChoisie = EmplacementExercice & { cours: Cours };

export function ChoixUniteExercice({
  onChange,
  obligatoire = false,
  visible = true,
  matiereId,
  niveauId,
}: {
  onChange: (unite: UniteChoisie | null) => void;
  obligatoire?: boolean;
  visible?: boolean;
  matiereId?: string;
  niveauId?: string;
}) {
  const t = useTranslations('exercices.emplacement');
  const c = useTranslations('common');
  const [coursId, setCoursId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [sousSectionId, setSousSectionId] = useState('');
  const [uniteId, setUniteId] = useState('');
  const liste = useLoad<(Cours & { droit: string; statut: string })[]>(visible ? '/cours' : null);
  const detail = useLoad<CoursDetail>(visible && coursId ? `/cours/${coursId}` : null);
  const cours = (liste.data ?? []).filter(
    (x) =>
      x.statut !== 'ARCHIVE' &&
      ['AUTEUR', 'EDITION', 'AJOUT', 'ADMIN', 'ADMINISTRATEUR'].includes(x.droit) &&
      (!matiereId || x.matiereId === matiereId) &&
      (!niveauId || x.niveauId === niveauId),
  );
  const selection = cours.find((x) => x.id === coursId);
  const sections =
    detail.data?.id === coursId && (detail.data.peutAjouter ?? detail.data.peutEcrire)
      ? detail.data.modules
      : [];
  const section = sections.find((x) => x.id === sectionId);
  const sousSection = section?.chapitres.find((x) => x.id === sousSectionId);

  return (
    <fieldset className="rounded-xl border border-border p-3 sm:p-4">
      <legend className="px-1 font-semibold text-text">{t('title')}</legend>
      <div className="grid gap-x-4 sm:grid-cols-2 xl:grid-cols-4">
        <Select
          name="coursEmplacement"
          label={t('course')}
          value={coursId}
          required={obligatoire}
          onChange={(ev) => {
            setCoursId(ev.target.value);
            setSectionId('');
            setSousSectionId('');
            setUniteId('');
            onChange(null);
          }}
        >
          <option value="">{t(obligatoire ? 'choose' : 'none')}</option>
          {cours.map((x) => (
            <option key={x.id} value={x.id}>
              {x.titre}
            </option>
          ))}
        </Select>
        <Select
          label={t('section')}
          value={sectionId}
          disabled={!sections.length}
          required={!!coursId}
          onChange={(ev) => {
            setSectionId(ev.target.value);
            setSousSectionId('');
            setUniteId('');
            onChange(null);
          }}
        >
          <option value="">{t('choose')}</option>
          {sections.map((x) => (
            <option key={x.id} value={x.id}>
              {x.titre}
            </option>
          ))}
        </Select>
        <Select
          label={t('subsection')}
          value={sousSectionId}
          disabled={!section?.chapitres.length}
          required={!!section}
          onChange={(ev) => {
            setSousSectionId(ev.target.value);
            setUniteId('');
            onChange(null);
          }}
        >
          <option value="">{t('choose')}</option>
          {section?.chapitres.map((x) => (
            <option key={x.id} value={x.id}>
              {x.titre}
            </option>
          ))}
        </Select>
        <Select
          label={t('unit')}
          value={uniteId}
          disabled={!sousSection?.lecons.length}
          required={!!sousSection}
          onChange={(ev) => {
            setUniteId(ev.target.value);
            const unite = sousSection?.lecons.find((x) => x.id === ev.target.value);
            onChange(
              selection && section && sousSection && unite
                ? {
                    cours: selection,
                    section,
                    sousSection,
                    unite,
                  }
                : null,
            );
          }}
        >
          <option value="">{t('choose')}</option>
          {sousSection?.lecons.map((x) => (
            <option key={x.id} value={x.id}>
              {x.titre}
            </option>
          ))}
        </Select>
      </div>
      {(liste.error || (coursId && detail.error && detail.data?.id !== coursId)) && (
        <Alert kind="error">{c('genericError')}</Alert>
      )}
      {obligatoire && liste.data && !cours.length && <p role="status">{t('noCourses')}</p>}
      {coursId &&
        detail.data?.id === coursId &&
        !sections.some((x) => x.chapitres.some((s) => s.lecons.length)) && (
          <p role="status">{t('noUnits')}</p>
        )}
    </fieldset>
  );
}
