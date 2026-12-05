'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { GenreMedia, MediaInfo } from '@lms/shared';
import { VideoFichier } from './video-fichier';
import { api } from '@/lib/api';

/**
 * Adresses signées des médias d'une leçon, demandées en UNE requête (droits vérifiés par l'API).
 * `null` tant que la réponse n'est pas arrivée ; un média absent de la réponse est inaccessible.
 */
export function useMedias(ids: string[]): Record<string, MediaInfo> | null {
  const cle = [...ids].sort().join(',');
  const [medias, setMedias] = useState<Record<string, MediaInfo> | null>(ids.length ? null : {});
  useEffect(() => {
    if (!cle) return setMedias({});
    let actif = true;
    api<Record<string, MediaInfo>>('/medias/adresses', {
      method: 'POST',
      body: { ids: cle.split(',') },
    })
      .then((r) => actif && setMedias(r))
      .catch(() => actif && setMedias({}));
    return () => {
      actif = false;
    };
  }, [cle]);
  return medias;
}

const taille = (o: number) =>
  o >= 1048576 ? `${(o / 1048576).toFixed(1)} Mo` : `${Math.max(1, Math.round(o / 1024))} ko`;

/** Un bloc `media` d'une leçon (élève comme personnel). */
export function MediaBloc({
  mediaId,
  genre,
  alt,
  legende,
  largeur,
  medias,
}: {
  mediaId: string;
  genre: GenreMedia;
  alt?: string;
  legende?: string;
  largeur?: number;
  medias: Record<string, MediaInfo> | null;
}) {
  const t = useTranslations('cours.reader');
  const m = medias?.[mediaId];
  if (medias && !m) return <p className="exercice-carte">{t('mediaUnavailable')}</p>;
  const legendeEl = legende ? (
    <figcaption className="mt-2 text-center text-sm text-muted">{legende}</figcaption>
  ) : null;

  if (genre === 'VIDEO')
    return (
      <figure className="my-6">
        <VideoFichier fichierId={mediaId} titre={legende} />
      </figure>
    );
  if (!m)
    return (
      <div
        role="status"
        aria-label={t('mediaLoading')}
        className="my-6 h-40 animate-pulse rounded-2xl bg-surface-2 motion-reduce:animate-none"
      />
    );
  if (genre === 'IMAGE')
    return (
      <figure className="my-6 flex flex-col items-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- adresse signée servie par l'API */}
        <img
          src={m.url}
          alt={alt ?? ''}
          loading="lazy"
          draggable={false}
          className="h-auto max-w-full rounded-2xl border border-border"
          style={{ width: `${Math.min(100, Math.max(10, largeur ?? 100))}%` }}
        />
        {legendeEl}
      </figure>
    );
  if (genre === 'AUDIO')
    return (
      <figure className="my-6 rounded-2xl border border-border bg-surface-2 p-4">
        {legende && <figcaption className="mb-2 font-semibold text-text">🔊 {legende}</figcaption>}
        {/* Fichier audio envoyé par l'enseignant : la transcription peut être donnée dans la leçon. */}
        {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
        <audio
          src={m.url}
          controls
          preload="none"
          controlsList="nodownload"
          className="w-full"
          aria-label={legende || m.nom}
        />
      </figure>
    );
  return (
    <p className="exercice-carte">
      <a href={m.url} rel="noopener noreferrer" download={m.nom}>
        📄 {t('downloadPdf', { nom: legende || m.nom, taille: taille(m.taille) })}
      </a>
    </p>
  );
}
