'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { ContenuExercice } from '@lms/shared';
import { Input, Select } from './ui';
import { lignes, segmenterTrous } from '@/lib/exercices';

type Contenu = Record<string, unknown>;

export interface EditorValue {
  type: string;
  contenu: Contenu | null;
  /** Message d'erreur localisé (clé de traduction) si la saisie est incomplète. */
  erreur: string | null;
}

const TEXTAREA = 'field min-h-24';

function Area({
  label,
  hint,
  value,
  onChange,
  name,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  name: string;
}) {
  const id = `f-${name}`;
  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-text">
        {label}
      </label>
      <textarea
        id={id}
        name={name}
        className={TEXTAREA}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={hint ? `${id}-hint` : undefined}
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

/** Une ligne « gauche = droite » -> [gauche, droite] (null si mal formée). */
const paire = (l: string): [string, string] | null => {
  const i = l.indexOf('=');
  if (i < 1) return null;
  const g = l.slice(0, i).trim();
  const d = l.slice(i + 1).trim();
  return g && d ? [g, d] : null;
};

const ids = (n: number, prefix: string): string[] =>
  Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`);

export function ExerciceEditor({
  type,
  onChange,
  initial,
}: {
  type: string;
  onChange: (v: EditorValue) => void;
  initial?: ContenuExercice;
}) {
  const t = useTranslations('exercices.editor');
  // Un seul état « texte » par champ : le contenu est recalculé à chaque frappe.
  const [f, setF] = useState<F>(() => ({
    options: '',
    bonnes: [] as string[],
    vf: 'true',
    texteTrous: '',
    trous: {} as Record<string, string>,
    paires: '',
    zones: '',
    elements: '',
    ordre: '',
    acceptees: '',
    numerique: '',
    tolerance: '0',
    criteres: '',
    attendue: '',
    mode: 'EQUIVALENT',
    variables: 'x',
    ...lireBrouillon(initial),
  }));

  function maj(patch: Partial<typeof f>) {
    const n = { ...f, ...patch };
    setF(n);
    onChange(construire(type, n, t));
  }

  const opts = lignes(f.options);
  const marqueurs = segmenterTrous(f.texteTrous)
    .map((s) => s.trou)
    .filter((x): x is string => !!x);

  return (
    <div>
      {(type === 'QCM_UNIQUE' || type === 'QCM_MULTIPLE') && (
        <>
          <Area
            name="options"
            label={t('options')}
            hint={t('optionsHint')}
            value={f.options}
            onChange={(v) => maj({ options: v, bonnes: [] })}
          />
          <fieldset className="mb-4 flex flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold text-text">{t('correctOptions')}</legend>
            {opts.map((o, i) => {
              const id = `o${i + 1}`;
              const checked = f.bonnes.includes(id);
              return (
                <label key={id} className="choice">
                  <input
                    type={type === 'QCM_UNIQUE' ? 'radio' : 'checkbox'}
                    name="bonne"
                    checked={checked}
                    onChange={() =>
                      maj({
                        bonnes:
                          type === 'QCM_UNIQUE'
                            ? [id]
                            : checked
                              ? f.bonnes.filter((b) => b !== id)
                              : [...f.bonnes, id],
                      })
                    }
                  />
                  {o}
                </label>
              );
            })}
          </fieldset>
        </>
      )}

      {type === 'VRAI_FAUX' && (
        <Select
          label={t('correctAnswer')}
          value={f.vf}
          onChange={(e) => maj({ vf: e.target.value })}
        >
          <option value="true">{t('true')}</option>
          <option value="false">{t('false')}</option>
        </Select>
      )}

      {type === 'TEXTE_A_TROUS' && (
        <>
          <Area
            name="texteTrous"
            label={t('gapText')}
            hint={t('gapTextHint')}
            value={f.texteTrous}
            onChange={(v) => maj({ texteTrous: v })}
          />
          {marqueurs.map((m) => (
            <Input
              key={m}
              label={t('gapAnswers', { id: m })}
              hint={t('gapAnswersHint')}
              value={f.trous[m] ?? ''}
              onChange={(e) => maj({ trous: { ...f.trous, [m]: e.target.value } })}
            />
          ))}
        </>
      )}

      {type === 'ASSOCIATION' && (
        <Area
          name="paires"
          label={t('pairs')}
          hint={t('pairsHint')}
          value={f.paires}
          onChange={(v) => maj({ paires: v })}
        />
      )}

      {type === 'GLISSER_DEPOSER' && (
        <>
          <Area
            name="zones"
            label={t('zones')}
            hint={t('zonesHint')}
            value={f.zones}
            onChange={(v) => maj({ zones: v })}
          />
          <Area
            name="elements"
            label={t('items')}
            hint={t('itemsHint')}
            value={f.elements}
            onChange={(v) => maj({ elements: v })}
          />
        </>
      )}

      {type === 'CLASSEMENT' && (
        <Area
          name="ordre"
          label={t('ranking')}
          hint={t('rankingHint')}
          value={f.ordre}
          onChange={(v) => maj({ ordre: v })}
        />
      )}

      {type === 'REPONSE_COURTE' && (
        <>
          <Input
            label={t('accepted')}
            hint={t('acceptedHint')}
            value={f.acceptees}
            onChange={(e) => maj({ acceptees: e.target.value })}
          />
          <Input
            label={t('numeric')}
            hint={t('numericHint')}
            inputMode="decimal"
            value={f.numerique}
            onChange={(e) => maj({ numerique: e.target.value })}
          />
          {f.numerique.trim() !== '' && (
            <Input
              label={t('tolerance')}
              inputMode="decimal"
              value={f.tolerance}
              onChange={(e) => maj({ tolerance: e.target.value })}
            />
          )}
        </>
      )}

      {type === 'OUVERTE' && (
        <Area
          name="criteres"
          label={t('criteria')}
          hint={t('criteriaHint')}
          value={f.criteres}
          onChange={(v) => maj({ criteres: v })}
        />
      )}

      {type === 'MATHS' && (
        <>
          <Input
            label={t('expected')}
            hint={t('expectedHint')}
            value={f.attendue}
            onChange={(e) => maj({ attendue: e.target.value })}
          />
          <Select label={t('mode')} value={f.mode} onChange={(e) => maj({ mode: e.target.value })}>
            <option value="EQUIVALENT">{t('modeEquivalent')}</option>
            <option value="VALEUR">{t('modeValue')}</option>
          </Select>
          {f.mode === 'EQUIVALENT' && (
            <Input
              label={t('variables')}
              hint={t('variablesHint')}
              value={f.variables}
              onChange={(e) => maj({ variables: e.target.value })}
            />
          )}
        </>
      )}
    </div>
  );
}

type F = {
  options: string;
  bonnes: string[];
  vf: string;
  texteTrous: string;
  trous: Record<string, string>;
  paires: string;
  zones: string;
  elements: string;
  ordre: string;
  acceptees: string;
  numerique: string;
  tolerance: string;
  criteres: string;
  attendue: string;
  mode: string;
  variables: string;
};

function lireBrouillon(c?: ContenuExercice): Partial<F> {
  if (!c) return {};
  switch (c.type) {
    case 'QCM_UNIQUE':
    case 'QCM_MULTIPLE': {
      const bonnes = new Set(c.type === 'QCM_UNIQUE' ? [c.bonne] : c.bonnes);
      return {
        options: c.options.map((o) => o.texte).join('\n'),
        bonnes: c.options.flatMap((o, i) => (bonnes.has(o.id) ? [`o${i + 1}`] : [])),
      };
    }
    case 'ASSOCIATION':
      return { paires: c.paires.map((p) => `${p.gauche} = ${p.droite}`).join('\n') };
    case 'GLISSER_DEPOSER': {
      const zones = new Map(c.zones.map((z) => [z.id, z.texte]));
      return {
        zones: c.zones.map((z) => z.texte).join('\n'),
        elements: c.elements.map((e) => `${e.texte} = ${zones.get(e.zoneId) ?? ''}`).join('\n'),
      };
    }
    case 'CLASSEMENT':
      return { ordre: c.elements.map((e) => e.texte).join('\n') };
    case 'OUVERTE':
      return { criteres: c.criteres.join('\n') };
    default:
      return {};
  }
}

function construire(type: string, f: F, t: (k: string) => string): EditorValue {
  const ko = (cle: string): EditorValue => ({ type, contenu: null, erreur: t(cle) });
  const ok = (contenu: Contenu): EditorValue => ({
    type,
    contenu: { type, ...contenu },
    erreur: null,
  });

  switch (type) {
    case 'QCM_UNIQUE':
    case 'QCM_MULTIPLE': {
      const o = lignes(f.options);
      if (o.length < 2) return ko('errOptions');
      if (f.bonnes.length === 0) return ko('errCorrect');
      const options = o.map((texte, i) => ({ id: `o${i + 1}`, texte }));
      return type === 'QCM_UNIQUE'
        ? ok({ options, bonne: f.bonnes[0] })
        : ok({ options, bonnes: f.bonnes });
    }
    case 'VRAI_FAUX':
      return ok({ reponse: f.vf === 'true' });
    case 'TEXTE_A_TROUS': {
      const m = segmenterTrous(f.texteTrous)
        .map((s) => s.trou)
        .filter((x): x is string => !!x);
      if (m.length === 0) return ko('errGaps');
      const trous = m.map((id) => ({
        id,
        acceptees: (f.trous[id] ?? '')
          .split('|')
          .map((x) => x.trim())
          .filter(Boolean),
        sensibleCasse: false,
      }));
      if (trous.some((x) => x.acceptees.length === 0)) return ko('errGapAnswers');
      return ok({ texte: f.texteTrous, trous });
    }
    case 'ASSOCIATION': {
      const ps = lignes(f.paires).map(paire);
      if (ps.length < 2 || ps.some((p) => !p)) return ko('errPairs');
      const idp = ids(ps.length, 'p');
      return ok({
        paires: ps.map((p, i) => ({ id: idp[i], gauche: p?.[0], droite: p?.[1] })),
      });
    }
    case 'GLISSER_DEPOSER': {
      const zs = lignes(f.zones);
      const els = lignes(f.elements).map(paire);
      if (zs.length < 2 || els.length < 1 || els.some((e) => !e || !zs.includes(e[1])))
        return ko('errZones');
      return ok({
        zones: zs.map((texte, i) => ({ id: `z${i + 1}`, texte })),
        elements: els.map((e, i) => ({
          id: `e${i + 1}`,
          texte: e?.[0],
          zoneId: `z${zs.indexOf(e?.[1] ?? '') + 1}`,
        })),
      });
    }
    case 'CLASSEMENT': {
      const els = lignes(f.ordre);
      if (els.length < 2) return ko('errRanking');
      return ok({ elements: els.map((texte, i) => ({ id: `c${i + 1}`, texte })) });
    }
    case 'REPONSE_COURTE': {
      const acc = f.acceptees
        .split('|')
        .map((x) => x.trim())
        .filter(Boolean);
      if (f.numerique.trim() !== '') {
        const v = Number(f.numerique.replace(',', '.'));
        const tol = Number(f.tolerance.replace(',', '.') || '0');
        if (!Number.isFinite(v) || !Number.isFinite(tol) || tol < 0) return ko('errNumeric');
        return ok({
          acceptees: acc,
          sensibleCasse: false,
          numerique: { valeur: v, tolerance: tol },
        });
      }
      if (acc.length === 0) return ko('errAccepted');
      return ok({ acceptees: acc, sensibleCasse: false });
    }
    case 'OUVERTE':
      return ok({ criteres: lignes(f.criteres) });
    case 'MATHS': {
      if (!f.attendue.trim()) return ko('errExpected');
      const variables = f.variables
        .split(/[,\s]+/)
        .map((v) => v.trim())
        .filter(Boolean);
      return ok({
        attendue: f.attendue.trim(),
        mode: f.mode,
        variables: f.mode === 'VALEUR' ? [] : variables,
        tolerance: f.mode === 'VALEUR' ? 0.001 : 1e-9,
      });
    }
    default:
      return ko('errType');
  }
}
