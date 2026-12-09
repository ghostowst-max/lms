'use client';

import { useTranslations } from 'next-intl';
import type { ContenuExercice, ReponseExercice } from '@lms/shared';
import { Badge, Table } from './ui';

interface Ligne {
  id: string;
  element: string;
  recue?: string;
  attendue?: string;
}

/** Compare des libellés lisibles, en conservant les identifiants pour le verdict du correcteur. */
export function CorrectionExercice({
  contenu,
  reponse,
  correction,
}: {
  contenu: ContenuExercice;
  reponse?: ReponseExercice;
  correction?: Record<string, boolean> | null;
}) {
  const t = useTranslations('exercices.detail');
  const j = useTranslations('exercices.player');
  const e = useTranslations('exercices.editor');
  const parId = (options: { id: string; texte: string }[], id?: string) =>
    id === undefined ? undefined : (options.find((o) => o.id === id)?.texte ?? t('unknownChoice'));
  const booleen = (v: boolean) => (v ? j('true') : j('false'));
  const selection = (v: boolean) => (v ? t('selected') : t('unselected'));
  const simple = (recue?: string, attendue?: string): Ligne[] => [
    { id: 'reponse', element: t('answer'), recue, attendue },
  ];

  function lignes(): Ligne[] {
    switch (contenu.type) {
      case 'QCM_UNIQUE':
        return reponse
          ? simple(
              parId(contenu.options, reponse.type === 'QCM_UNIQUE' ? reponse.choix : undefined),
              parId(contenu.options, contenu.bonne),
            )
          : contenu.options.map((o) => ({
              id: o.id,
              element: o.texte,
              attendue: selection(o.id === contenu.bonne),
            }));
      case 'QCM_MULTIPLE': {
        const choix = reponse?.type === 'QCM_MULTIPLE' ? reponse.choix : undefined;
        return contenu.options.map((o) => ({
          id: o.id,
          element: o.texte,
          recue: choix ? selection(choix.includes(o.id)) : undefined,
          attendue: selection(contenu.bonnes.includes(o.id)),
        }));
      }
      case 'VRAI_FAUX':
        return simple(
          reponse?.type === 'VRAI_FAUX' ? booleen(reponse.valeur) : undefined,
          booleen(contenu.reponse),
        );
      case 'TEXTE_A_TROUS':
        return contenu.trous.map((r) => ({
          id: r.id,
          element: j('gap', { id: r.id }),
          recue: reponse?.type === 'TEXTE_A_TROUS' ? reponse.trous[r.id] : undefined,
          attendue: r.acceptees.join(' / '),
        }));
      case 'ASSOCIATION': {
        const droite = contenu.paires.map((p) => ({ id: p.id, texte: p.droite }));
        return contenu.paires.map((p) => ({
          id: p.id,
          element: p.gauche,
          recue: parId(droite, reponse?.type === 'ASSOCIATION' ? reponse.liens[p.id] : undefined),
          attendue: p.droite,
        }));
      }
      case 'GLISSER_DEPOSER':
        return contenu.elements.map((r) => ({
          id: r.id,
          element: r.texte,
          recue: parId(
            contenu.zones,
            reponse?.type === 'GLISSER_DEPOSER' ? reponse.placements[r.id] : undefined,
          ),
          attendue: parId(contenu.zones, r.zoneId),
        }));
      case 'CLASSEMENT':
        return contenu.elements.map((r, i) => ({
          id: r.id,
          element: String(i + 1),
          recue: parId(
            contenu.elements,
            reponse?.type === 'CLASSEMENT' ? reponse.ordre[i] : undefined,
          ),
          attendue: r.texte,
        }));
      case 'REPONSE_COURTE':
        return simple(
          reponse?.type === 'REPONSE_COURTE' ? reponse.texte : undefined,
          contenu.numerique
            ? t('numericExpected', {
                value: contenu.numerique.valeur,
                tolerance: contenu.numerique.tolerance,
              })
            : contenu.acceptees.join(' / '),
        );
      case 'OUVERTE':
        return simple(
          reponse?.type === 'OUVERTE' ? reponse.texte : undefined,
          contenu.criteres.join('\n'),
        );
      case 'MATHS':
        return simple(reponse?.type === 'MATHS' ? reponse.formule : undefined, contenu.attendue);
    }
  }

  const texte = (valeur?: string) => (
    <span className="whitespace-pre-wrap break-words">
      {valeur?.trim() ? valeur : t('emptyValue')}
    </span>
  );

  return (
    <div className="min-w-0 space-y-3">
      {contenu.type === 'TEXTE_A_TROUS' && (
        <p className="whitespace-pre-wrap break-words text-body">{contenu.texte}</p>
      )}
      <Table
        caption={reponse ? t('comparison') : t('answerKey')}
        empty={t('emptyValue')}
        rows={lignes()}
        rowKey={(l) => l.id}
        columns={[
          { header: t('element'), cell: (l) => texte(l.element) },
          ...(reponse ? [{ header: t('submitted'), cell: (l: Ligne) => texte(l.recue) }] : []),
          {
            header: contenu.type === 'OUVERTE' ? e('criteria') : t('expected'),
            cell: (l) => texte(l.attendue),
          },
          ...(correction
            ? [
                {
                  header: t('verdict'),
                  cell: (l: Ligne) =>
                    typeof correction[l.id] === 'boolean' ? (
                      <Badge tone={correction[l.id] ? 'success' : 'danger'}>
                        {t(correction[l.id] ? 'results.CORRECT' : 'results.INCORRECT')}
                      </Badge>
                    ) : null,
                },
              ]
            : []),
        ]}
      />
    </div>
  );
}
