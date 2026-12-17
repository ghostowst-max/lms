'use client';

import { Fragment, ReactNode, useState } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { GenreMedia, lienSur, mediasDuContenu, NoeudDoc, videosDuContenu } from '@lms/shared';
import { useTranslations } from 'next-intl';
import { ActiviteIntegree } from './activite-integree';
import { ExercicePlayer } from './exercice-player';
import { MediaBloc, useMedias } from './media-lecon';
import { VideoYoutube } from './video-youtube';
import { Link } from '@/i18n/navigation';

/** Formule LaTeX -> HTML KaTeX (avec MathML pour les lecteurs d'écran). `trust: false` : pas de \href ni \url. */
export function formuleHtml(latex: string, display: boolean): string {
  return katex.renderToString(latex, {
    displayMode: display,
    throwOnError: false,
    trust: false,
    output: 'htmlAndMathml',
    maxExpand: 200,
    maxSize: 20,
  });
}

export interface ExerciceRef {
  id: string;
  titre: string;
}

/**
 * Rendu d'un document de leçon à partir de son JSON (liste blanche stricte, voir
 * `validerContenu` côté partagé). Aucun HTML brut n'est injecté, sauf la sortie de KaTeX.
 */
export function RichContent({
  doc,
  docComplet,
  exercices = [],
  leconId,
  coursStudio,
  cahier = false,
  apercu = false,
}: {
  doc: NoeudDoc;
  /** Leçon entière quand `doc` n'en est qu'une page (le rang d'une vidéo se compte sur la leçon). */
  docComplet?: NoeudDoc;
  exercices?: ExerciceRef[];
  leconId?: string;
  coursStudio?: string;
  /** Page de cahier : l'exercice se fait sur la page, le jeu remplit la page. */
  cahier?: boolean;
  /** Face de la feuille qui tourne : ni exercice ni jeu réels (une seule instance à la fois). */
  apercu?: boolean;
}) {
  const t = useTranslations('cours.reader');
  // Plusieurs activités dans une même leçon : une seule à l'écran, avec « Suivant ».
  const [rangActivite, setRangActivite] = useState(0);
  // Rang de chaque bloc vidéo (même parcours que l'API) pour le suivi du temps de visionnage.
  const videos = videosDuContenu(docComplet ?? doc);
  // Images, sons, vidéos et PDF : adresses signées demandées en une fois pour toute la leçon.
  const medias = useMedias(mediasDuContenu(doc));

  const marquer = (n: NoeudDoc, base: ReactNode): ReactNode =>
    (n.marks ?? []).reduce<ReactNode>((acc, m) => {
      switch (m.type) {
        case 'bold':
          return <strong>{acc}</strong>;
        case 'italic':
          return <em>{acc}</em>;
        case 'underline':
          return <u>{acc}</u>;
        case 'code':
          return <code>{acc}</code>;
        case 'link': {
          const href = m.attrs?.['href'];
          return lienSur(href) ? (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {acc}
            </a>
          ) : (
            acc
          );
        }
        default:
          return acc;
      }
    }, base);

  const enfants = (n: NoeudDoc): ReactNode =>
    (n.content ?? []).map((c, i) => <Fragment key={i}>{rendre(c)}</Fragment>);

  // Simple fonction, pas un composant : un composant défini ici changerait d'identité à chaque
  // rendu et React recréerait tout le contenu (iframe rechargé, plein écran quitté).
  function rendre(n: NoeudDoc): ReactNode {
    switch (n.type) {
      case 'text':
        return marquer(n, n.text ?? '');
      case 'paragraph':
        return <p>{enfants(n)}</p>;
      case 'heading': {
        const level = Math.min(4, Math.max(2, Number(n.attrs?.['level']) || 2));
        const H = `h${level}` as 'h2' | 'h3' | 'h4';
        return <H>{enfants(n)}</H>;
      }
      case 'bulletList':
        return <ul>{enfants(n)}</ul>;
      case 'orderedList':
        return <ol>{enfants(n)}</ol>;
      case 'listItem':
        return <li>{enfants(n)}</li>;
      case 'blockquote':
        return <blockquote>{enfants(n)}</blockquote>;
      case 'codeBlock':
        return (
          // Zone defilable : focus clavier requis (WCAG 2.1.1) pour pouvoir la faire defiler.
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          <pre tabIndex={0}>
            <code>{(n.content ?? []).map((c) => c.text ?? '').join('')}</code>
          </pre>
        );
      case 'hardBreak':
        return <br />;
      case 'horizontalRule':
        return <hr />;
      case 'table':
        return (
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- zone defilable focalisable
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t('table')}>
            <table>
              <tbody>{enfants(n)}</tbody>
            </table>
          </div>
        );
      case 'tableRow':
        return <tr>{enfants(n)}</tr>;
      case 'tableHeader':
        return (
          <th
            scope="col"
            colSpan={Number(n.attrs?.['colspan']) || 1}
            rowSpan={Number(n.attrs?.['rowspan']) || 1}
          >
            {enfants(n)}
          </th>
        );
      case 'tableCell':
        return (
          <td
            colSpan={Number(n.attrs?.['colspan']) || 1}
            rowSpan={Number(n.attrs?.['rowspan']) || 1}
          >
            {enfants(n)}
          </td>
        );
      case 'math': {
        const display = n.attrs?.['display'] !== false;
        const Tag = display ? 'div' : 'span';
        return (
          <Tag
            className="math"
            // KaTeX échappe son entrée ; trust:false désactive les commandes à risque.
            dangerouslySetInnerHTML={{
              __html: formuleHtml(String(n.attrs?.['latex'] ?? ''), display),
            }}
          />
        );
      }
      case 'exercice': {
        const id = String(n.attrs?.['exerciceId'] ?? '');
        const ex = exercices.find((e) => e.id === id);
        if (cahier && !coursStudio && leconId && id)
          return apercu ? (
            <div className="cah-vide" />
          ) : (
            <ExercicePlayer key={id} exerciceId={id} leconId={leconId} cahier />
          );
        if (!ex || !leconId) return <p className="exercice-carte">{t('exerciseUnavailable')}</p>;
        return (
          <p className="exercice-carte">
            <Link
              href={
                coursStudio
                  ? `${coursStudio}/lecons/${leconId}/exercices/${id}`
                  : `/exercices/${id}/jouer?leconId=${leconId}`
              }
            >
              {t('doExercise', { title: ex.titre })}
            </Link>
          </p>
        );
      }
      case 'activite': {
        const jeuId = String(n.attrs?.['jeuId'] ?? '');
        const titre = typeof n.attrs?.['titre'] === 'string' ? n.attrs['titre'] : undefined;
        const pageLivre = typeof n.attrs?.['pageLivre'] === 'number' ? n.attrs['pageLivre'] : undefined;
        if (cahier && apercu) return <div className="cah-vide" />;
        return (
          <ActiviteIntegree
            key={`${jeuId}:${pageLivre ?? ''}`}
            jeuId={jeuId}
            titre={titre}
            coursStudio={coursStudio}
            cahier={cahier}
            pageLivre={pageLivre}
          />
        );
      }
      case 'video': {
        const titre = typeof n.attrs?.['titre'] === 'string' ? n.attrs['titre'] : undefined;
        // Élève : identifiant brouillé (`v`), décodé avec l'identifiant de la leçon.
        const voile = typeof n.attrs?.['v'] === 'string' ? n.attrs['v'] : undefined;
        const clair = typeof n.attrs?.['youtubeId'] === 'string' ? n.attrs['youtubeId'] : undefined;
        const index = videos.indexOf(n);
        return (
          <VideoYoutube
            youtubeId={clair}
            voile={voile}
            sel={leconId}
            titre={titre}
            suivi={!coursStudio && voile && leconId && index >= 0 ? { leconId, index } : undefined}
          />
        );
      }
      case 'media': {
        const a = n.attrs ?? {};
        const txt = (k: string) => (typeof a[k] === 'string' ? (a[k] as string) : undefined);
        return (
          <MediaBloc
            mediaId={String(a['mediaId'] ?? '')}
            genre={(txt('genre') ?? 'IMAGE') as GenreMedia}
            alt={txt('alt')}
            legende={txt('legende')}
            largeur={typeof a['largeur'] === 'number' ? a['largeur'] : undefined}
            medias={medias}
          />
        );
      }
      default:
        return null;
    }
  }

  const activiteEnSequence = (c: NoeudDoc) =>
    c.type === 'activite' && typeof c.attrs?.['pageLivre'] !== 'number';
  const activites = (doc.content ?? []).filter(activiteEnSequence);
  if (activites.length < 2)
    return (
      <div className="rich" data-testid="rich-content">
        {enfants(doc)}
      </div>
    );
  const rang = Math.min(rangActivite, activites.length - 1);
  const premiere = activites[0];
  return (
    <div className="rich" data-testid="rich-content">
      {(doc.content ?? []).map((c, i) =>
        !activiteEnSequence(c) ? (
          <Fragment key={i}>{rendre(c)}</Fragment>
        ) : c === premiere ? (
          <div key={i} data-testid="activites-sequence">
            <p className="text-sm font-semibold" aria-live="polite">
              {t('activiteRang', { n: rang + 1, total: activites.length })}
            </p>
            <Fragment key={rang}>{rendre(activites[rang]!)}</Fragment>
            <div className="mt-3 flex flex-wrap gap-2">
              {rang > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setRangActivite(rang - 1)}
                >
                  {t('activitePrecedente')}
                </button>
              )}
              {rang < activites.length - 1 && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setRangActivite(rang + 1)}
                >
                  {t('activiteSuivante')}
                </button>
              )}
            </div>
          </div>
        ) : null,
      )}
    </div>
  );
}
