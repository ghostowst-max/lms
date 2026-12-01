'use client';

import { useCallback, useEffect, useRef } from 'react';
import { api } from './api';

export interface SuiviVideo {
  leconId: string;
  /** Rang du bloc vidéo dans la leçon (parcours en profondeur, voir `videosDuContenu`). */
  index: number;
}

/** Envoi au plus toutes les 15 s pendant la lecture, et à la pause, à la fin, en quittant. */
const INTERVALLE_MS = 15_000;
/** Un saut de plus de 3 s entre deux positions est un déplacement, pas du visionnage. */
const SAUT_MAX_S = 3;

/**
 * Temps réellement regardé par l'élève (`PUT /lecons/:id/videos/:index`) : seules les avancées
 * continues de la position pendant la lecture comptent ; avancer ou reculer avec la barre ne
 * compte pas. Sans `suivi` (personnel, aperçu), rien n'est envoyé.
 */
export function useSuiviVideo(
  suivi: SuiviVideo | undefined,
  position: number,
  duree: number,
  enLecture: boolean,
) {
  const cumul = useRef(0);
  const derniere = useRef<number | null>(null);
  const etat = useRef({ position, duree });
  etat.current = { position, duree };
  const cle = suivi ? `${suivi.leconId}/${suivi.index}` : '';

  const envoyer = useCallback(() => {
    if (!cle) return;
    const secondes = Math.min(120, Math.floor(cumul.current));
    if (secondes < 1) return;
    cumul.current -= secondes;
    const [leconId, index] = cle.split('/');
    api(`/lecons/${leconId}/videos/${index}`, {
      method: 'PUT',
      body: {
        secondes,
        position: Math.max(0, etat.current.position),
        duree: Math.max(0, etat.current.duree),
      },
    }).catch(() => {
      cumul.current += secondes; // nouvel essai au prochain envoi
    });
  }, [cle]);

  // Cumul des avancées continues pendant la lecture.
  useEffect(() => {
    const avant = derniere.current;
    derniere.current = position;
    if (!cle || !enLecture || avant === null) return;
    const delta = position - avant;
    if (delta > 0 && delta <= SAUT_MAX_S) cumul.current += delta;
  }, [position, enLecture, cle]);

  // Envoi périodique pendant la lecture, puis à l'arrêt.
  useEffect(() => {
    if (!cle) return;
    if (!enLecture) {
      envoyer();
      return;
    }
    const minuteur = setInterval(envoyer, INTERVALLE_MS);
    return () => clearInterval(minuteur);
  }, [enLecture, envoyer, cle]);

  // Onglet masqué ou composant retiré (changement de leçon) : on envoie ce qui reste.
  useEffect(() => {
    if (!cle) return;
    const masque = () => {
      if (document.visibilityState === 'hidden') envoyer();
    };
    document.addEventListener('visibilitychange', masque);
    return () => {
      document.removeEventListener('visibilitychange', masque);
      envoyer();
    };
  }, [envoyer, cle]);
}
