'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

type ElementSafari = HTMLElement & {
  webkitRequestFullscreen?: () => void;
};
type DocumentSafari = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void;
};

const cibleNative = () =>
  document.fullscreenElement ?? (document as DocumentSafari).webkitFullscreenElement;

export function usePleinEcran<T extends HTMLElement>(cadre?: RefObject<HTMLIFrameElement | null>) {
  const boite = useRef<T>(null);
  const secours = useRef<(() => void) | null>(null);
  const attente = useRef(false);
  const focus = useRef<HTMLElement | null>(null);
  const [actif, setActif] = useState(false);

  const fermerSecours = useCallback(() => {
    secours.current?.();
    secours.current = null;
    setActif(false);
    focus.current?.focus({ preventScroll: true });
    focus.current = null;
  }, []);

  const basculer = useCallback(async () => {
    const el = boite.current as ElementSafari | null;
    if (!el || attente.current) return;
    if (secours.current) {
      fermerSecours();
      return;
    }
    const doc = document as DocumentSafari;
    attente.current = true;
    try {
      if (cibleNative() === el) {
        const quitter = doc.exitFullscreen ?? doc.webkitExitFullscreen;
        await quitter?.call(doc);
        return;
      }
      focus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const ouvrir = el.requestFullscreen ?? el.webkitRequestFullscreen;
      if (ouvrir) {
        try {
          await ouvrir.call(el);
          return;
        } catch {
          // Certains navigateurs mobiles ne proposent le plein écran qu'aux vidéos natives.
        }
      }
      if (!el.isConnected) return;
      const overflow = doc.body.style.overflow;
      doc.body.style.overflow = 'hidden';
      if (typeof el.showPopover === 'function') {
        el.setAttribute('popover', 'manual');
        try {
          el.showPopover();
        } catch {
          el.removeAttribute('popover');
        }
      }
      secours.current = () => {
        if (el.hasAttribute('popover')) {
          if (el.matches(':popover-open')) el.hidePopover();
          el.removeAttribute('popover');
        }
        doc.body.style.overflow = overflow;
      };
      setActif(true);
    } finally {
      attente.current = false;
    }
  }, [fermerSecours]);

  useEffect(() => {
    function synchroniser() {
      const ouvert = cibleNative() === boite.current;
      if (!ouvert && !secours.current) {
        focus.current?.focus({ preventScroll: true });
        focus.current = null;
      }
      setActif(ouvert || Boolean(secours.current));
    }
    function raccourci(event: KeyboardEvent) {
      if (event.key === 'Escape' && secours.current) fermerSecours();
    }
    function recevoir(event: MessageEvent) {
      if (!cadre?.current || event.source !== cadre.current.contentWindow) return;
      if (event.data?.type === 'lms:plein-ecran-echap' && secours.current) fermerSecours();
      if (event.data?.type !== 'lms:plein-ecran') return;
      if (!actif && navigator.userActivation && !navigator.userActivation.isActive) return;
      void basculer();
    }
    document.addEventListener('fullscreenchange', synchroniser);
    document.addEventListener('webkitfullscreenchange', synchroniser);
    document.addEventListener('keydown', raccourci);
    window.addEventListener('message', recevoir);
    return () => {
      document.removeEventListener('fullscreenchange', synchroniser);
      document.removeEventListener('webkitfullscreenchange', synchroniser);
      document.removeEventListener('keydown', raccourci);
      window.removeEventListener('message', recevoir);
    };
  }, [actif, basculer, cadre, fermerSecours]);

  useEffect(
    () => () => {
      secours.current?.();
      secours.current = null;
    },
    [],
  );

  useEffect(() => {
    cadre?.current?.contentWindow?.postMessage({ type: 'lms:etat-plein-ecran', actif }, '*');
  }, [actif, cadre]);

  return { boite, actif, basculer };
}

/** Branche les anciennes commandes des livres et des jeux déjà enregistrés. */
export function injecterPleinEcran(html: string): string {
  const script = `<style data-lms-plein-ecran>#livre-app #lv-fullbtn{display:inline-flex}</style><script>
    var lmsBoutonPleinEcran = '#lv-fullbtn,#atl-fsBtn,#btn-plein,[data-lms-plein-ecran]';
    document.addEventListener('DOMContentLoaded', function () {
      var bouton = document.getElementById('btn-plein');
      if (bouton) bouton.hidden = false;
    });
    window.addEventListener('message', function (event) {
      if (event.source !== parent || event.data?.type !== 'lms:etat-plein-ecran') return;
      document.querySelectorAll(lmsBoutonPleinEcran).forEach(function (bouton) {
        if (bouton.matches('button,button3,[role="button"]')) {
          bouton.setAttribute('aria-pressed', String(Boolean(event.data.actif)));
        }
      });
    });
    document.addEventListener('click', function (event) {
      var bouton = event.target.closest && event.target.closest('button,button3,[role="button"]');
      if (!bouton || !(
        bouton.matches(lmsBoutonPleinEcran) ||
        /^(plein écran|fullscreen|full screen)$/i.test(bouton.getAttribute('aria-label') || bouton.title || '')
      )) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      parent.postMessage({type:'lms:plein-ecran'}, '*');
    }, true);
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') parent.postMessage({type:'lms:plein-ecran-echap'}, '*');
    });
  </script>`;
  const head = /<head[^>]*>/i.exec(html);
  if (!head) return script + html;
  const debut = head.index + head[0].length;
  return html.slice(0, debut) + script + html.slice(debut);
}
