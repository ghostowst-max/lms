'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CoqueVideo } from './lecteur-video';
import { Alert } from './ui';
import type { MediaInfo } from '@lms/shared';
import { api } from '@/lib/api';

/**
 * Vidéo hébergée par la plateforme (fichier MP4 stocké dans MinIO), dans la coque commune.
 * Aucune adresse dans la page avant le premier clic ; ensuite, une adresse temporaire de NOTRE
 * API (jeton signé de courte durée, propre à l'utilisateur). Lecteur natif sans ses contrôles :
 * pas de bouton de téléchargement, ni d'image dans l'image, ni de menu contextuel.
 */
export function VideoFichier({ fichierId, titre }: { fichierId: string; titre?: string }) {
  const t = useTranslations('video');
  const ecran = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState('');
  const [pret, setPret] = useState(false);
  const [enLecture, setEnLecture] = useState(false);
  const [fini, setFini] = useState(false);
  const [position, setPosition] = useState(0);
  const [duree, setDuree] = useState(0);
  const [volume, setVolume] = useState(100);
  const [erreur, setErreur] = useState(false);
  const reprise = useRef<number | null>(null);

  async function jeton(): Promise<string> {
    const r = await api<Record<string, MediaInfo>>('/medias/adresses', {
      method: 'POST',
      body: { ids: [fichierId] },
    });
    const m = r[fichierId];
    if (!m) throw new Error('média indisponible');
    return m.url;
  }

  async function demarrer() {
    try {
      setSrc(await jeton());
      setErreur(false);
    } catch {
      setErreur(true);
    }
  }

  // Adresse expirée pendant la lecture : on en redemande une et on reprend au même endroit.
  async function renouveler() {
    const v = ecran.current;
    if (!v || !src) return;
    reprise.current = v.currentTime;
    try {
      setSrc(await jeton());
    } catch {
      setErreur(true);
    }
  }

  useEffect(() => {
    const v = ecran.current;
    if (!v || !src) return;
    void v.play().catch(() => undefined);
  }, [src]);

  const v = () => ecran.current;
  return (
    <>
      {erreur && <Alert kind="error">{t('unavailable')}</Alert>}
      <CoqueVideo
        titre={titre}
        etat={{ demarre: !!src, pret, enLecture, fini, position, duree, volume }}
        actions={{
          basculer: () => {
            const el = v();
            if (!src || !el) return void demarrer();
            if (el.paused || el.ended) void el.play().catch(() => undefined);
            else el.pause();
          },
          aller: (s) => {
            const el = v();
            if (!el) return;
            el.currentTime = Math.min(Math.max(0, s), duree || s);
            setPosition(el.currentTime);
          },
          regler: (n) => {
            const el = v();
            if (!el) return;
            el.muted = n === 0;
            if (n > 0) el.volume = n / 100;
            setVolume(n);
          },
        }}
      >
        {src && (
          // Les fichiers envoyés par les enseignants n'ont pas (encore) de sous-titres associés.
          // eslint-disable-next-line jsx-a11y/media-has-caption
          <video
            ref={ecran}
            src={src}
            playsInline
            preload="metadata"
            disablePictureInPicture
            controlsList="nodownload noremoteplayback noplaybackrate"
            tabIndex={-1}
            className="pointer-events-none absolute inset-0 h-full w-full bg-black object-contain"
            onLoadedMetadata={(e) => {
              setDuree(e.currentTarget.duration || 0);
              setPret(true);
              if (reprise.current !== null) {
                e.currentTarget.currentTime = reprise.current;
                reprise.current = null;
                void e.currentTarget.play().catch(() => undefined);
              }
            }}
            onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
            onPlay={() => {
              setEnLecture(true);
              setFini(false);
            }}
            onPause={() => setEnLecture(false)}
            onEnded={() => {
              setEnLecture(false);
              setFini(true);
            }}
            onError={() => void renouveler()}
          />
        )}
      </CoqueVideo>
    </>
  );
}
