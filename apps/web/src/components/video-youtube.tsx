'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { devoilerVideo, YOUTUBE_ID } from '@lms/shared';
import { CoqueVideo } from './lecteur-video';
import { SuiviVideo, useSuiviVideo } from '@/lib/suivi-video';

const ORIGINE_YT = 'https://www.youtube-nocookie.com';

/** État renvoyé par le lecteur YouTube (playerState : 1 lecture, 2 pause, 0 fin, 3 chargement). */
interface Info {
  currentTime?: number;
  duration?: number;
  playerState?: number;
  volume?: number;
  muted?: boolean;
}

/**
 * Vidéo YouTube d'une leçon dans la coque commune (commandes maison, couche anti-clic). Lecteur
 * intégré sans ses contrôles (`controls=0`) en mode « confidentialité renforcée », piloté par le
 * protocole postMessage de l'API iframe (aucun script externe). Pour l'élève, l'identifiant arrive
 * brouillé et l'iframe n'est créée qu'au premier clic sur « Lecture ».
 */
export function VideoYoutube({
  youtubeId: idClair,
  voile,
  sel,
  titre,
  suivi,
}: {
  /** Identifiant en clair (enseignant) ou… */
  youtubeId?: string;
  /** …identifiant brouillé (élève), décodé seulement au premier clic sur « Lecture ». */
  voile?: string;
  sel?: string;
  titre?: string;
  /** Élève : envoi du temps réellement regardé (statistiques de l'enseignant). */
  suivi?: SuiviVideo;
}) {
  const t = useTranslations('video');
  const cadre = useRef<HTMLIFrameElement>(null);
  const [pret, setPret] = useState(false);
  const [info, setInfo] = useState<Info>({});
  const [origine, setOrigine] = useState('');
  const [youtubeId, setYoutubeId] = useState('');
  useEffect(() => setOrigine(window.location.origin), []);

  const commande = useCallback((func: string, args: unknown[] = []) => {
    cadre.current?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func, args }),
      ORIGINE_YT,
    );
  }, []);

  // Abonnement aux événements du lecteur : « listening » répété jusqu'à la première réponse,
  // puis lancement de la lecture (le premier clic a créé le lecteur).
  useEffect(() => {
    if (!youtubeId) return;
    let recu = false;
    const minuteur = setInterval(() => {
      if (!recu)
        cadre.current?.contentWindow?.postMessage(
          JSON.stringify({ event: 'listening', id: youtubeId, channel: 'widget' }),
          ORIGINE_YT,
        );
    }, 400);
    const recevoir = (e: MessageEvent) => {
      if (e.origin !== ORIGINE_YT || e.source !== cadre.current?.contentWindow) return;
      let d: { event?: string; info?: unknown };
      try {
        d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
      } catch {
        return;
      }
      if (!recu) commande('playVideo');
      recu = true;
      setPret(true);
      if (d.info && typeof d.info === 'object') setInfo((x) => ({ ...x, ...(d.info as Info) }));
      if (d.event === 'onStateChange' && typeof d.info === 'number')
        setInfo((x) => ({ ...x, playerState: d.info as number }));
    };
    window.addEventListener('message', recevoir);
    return () => {
      clearInterval(minuteur);
      window.removeEventListener('message', recevoir);
    };
  }, [youtubeId, commande]);

  const enLecture = info.playerState === 1 || info.playerState === 3;
  const fini = info.playerState === 0;
  const duree = info.duration ?? 0;
  useSuiviVideo(suivi, info.currentTime ?? 0, duree, info.playerState === 1);

  if (idClair ? !YOUTUBE_ID.test(idClair) : !voile) return null;
  const volume = info.muted ? 0 : (info.volume ?? 100);

  const params = new URLSearchParams({
    enablejsapi: '1',
    controls: '0',
    disablekb: '1',
    fs: '0',
    rel: '0',
    iv_load_policy: '3',
    modestbranding: '1',
    playsinline: '1',
    cc_load_policy: '0',
    autoplay: '1',
    ...(origine ? { origin: origine } : {}),
  });

  return (
    <CoqueVideo
      titre={titre}
      etat={{
        demarre: !!youtubeId,
        pret,
        enLecture,
        fini,
        position: info.currentTime ?? 0,
        duree,
        volume,
      }}
      actions={{
        basculer: () => {
          if (!youtubeId) {
            const id = idClair ?? (voile && sel ? devoilerVideo(voile, sel) : null);
            if (id && YOUTUBE_ID.test(id)) setYoutubeId(id);
            return;
          }
          if (fini) {
            commande('seekTo', [0, true]);
            commande('playVideo');
          } else commande(enLecture ? 'pauseVideo' : 'playVideo');
        },
        aller: (s) => {
          const v = Math.min(Math.max(0, s), duree || s);
          commande('seekTo', [v, true]);
          setInfo((x) => ({ ...x, currentTime: v }));
        },
        regler: (v) => {
          if (v === 0) commande('mute');
          else {
            commande('unMute');
            commande('setVolume', [v]);
          }
          setInfo((x) => ({ ...x, volume: v, muted: v === 0 }));
        },
      }}
    >
      {origine && youtubeId && (
        <iframe
          ref={cadre}
          src={`${ORIGINE_YT}/embed/${youtubeId}?${params.toString()}`}
          title={titre || t('untitled')}
          tabIndex={-1}
          allow="autoplay; encrypted-media; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          className="pointer-events-none absolute inset-0 h-full w-full"
        />
      )}
    </CoqueVideo>
  );
}
