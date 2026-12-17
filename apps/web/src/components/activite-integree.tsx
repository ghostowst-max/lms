'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button, Icon, ICON_PATHS } from './ui';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { ModaleRemarquesIa } from './remarques-ia';
import { injecterPont, lireMessage, MessageTentative } from '@/lib/pont-activite';
import { useLoad } from '@/lib/use-load';
import { injecterPleinEcran, usePleinEcran } from '@/lib/plein-ecran';

interface Activite {
  id: string;
  coursId: string;
  titre: string;
  html: string;
}
type Statut = 'idle' | 'saving' | 'saved' | 'error';

const PLEIN_ECRAN = 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5';

/**
 * Activité HTML (modèle `Jeu`) : livre interactif, page d'exercices ou jeu. Le HTML est chargé
 * en JSON par l'API (droits du cours) puis exécuté dans un iframe `sandbox="allow-scripts"` sans
 * `allow-same-origin` : origine opaque, aucun accès à la session, aux cookies ni à l'API.
 * Pour un élève, un pont injecté (voir `lib/pont-activite.ts`) restaure ses réponses et transmet
 * chaque réponse par `postMessage` ; ce composant les valide puis les enregistre.
 */
const ETINCELLE =
  'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z';

export function ActiviteIntegree({
  jeuId,
  titre,
  plein = false,
  coursStudio,
  cahier = false,
  pageLivre,
}: {
  jeuId: string;
  titre?: string;
  /** Page dédiée : pas de lien « Ouvrir en grand ». */
  plein?: boolean;
  coursStudio?: string;
  /** Page de cahier : le jeu remplit la page, seul le plein écran est proposé. */
  cahier?: boolean;
  pageLivre?: number;
}) {
  const t = useTranslations('activite');
  const { user } = useAuth();
  const eleve = !coursStudio && user?.role === 'ELEVE';
  const jeu = useLoad<Activite>(`/jeux/${jeuId}`);
  const mienne = useLoad<{ etat: Record<string, string> }>(
    eleve ? `/jeux/${jeuId}/reponses/moi` : null,
  );
  const cadre = useRef<HTMLIFrameElement>(null);
  const { boite, actif, basculer } = usePleinEcran<HTMLDivElement>(cadre);
  const commun = useTranslations('common');
  const [statut, setStatut] = useState<Statut>('idle');
  const [bilan, setBilan] = useState(false);
  // N'enregistre que si l'état initial a pu être relu (sinon on écraserait les réponses).
  const enregistre = eleve && mienne.data !== null;
  const pret = jeu.data !== null && (!eleve || mienne.data !== null || mienne.error);

  // Calculé une seule fois par activité (dès que tout est chargé) : un nouveau srcDoc
  // rechargerait l'iframe. L'état initial n'est lu qu'à ce moment-là.
  const etatInitial = mienne.data?.etat;
  const srcDoc = useMemo(
    () =>
      jeu.data && pret
        ? injecterPleinEcran(injecterPont(jeu.data.html, etatInitial ?? {}, pageLivre))
        : '',
    [jeu.data, pret, etatInitial, pageLivre],
  );

  useEffect(() => {
    if (!enregistre) return;
    let etat: Record<string, string> | null = null;
    let file: Omit<MessageTentative, 'type'>[] = [];
    let minuteur: ReturnType<typeof setTimeout> | undefined;
    let enVol = false;

    const envoyer = async (): Promise<void> => {
      clearTimeout(minuteur);
      if (enVol || (!etat && file.length === 0)) return;
      const body: { etat?: Record<string, string>; tentatives?: typeof file } = {};
      if (etat) body.etat = etat;
      if (file.length) body.tentatives = file.slice(0, 50);
      etat = null;
      file = file.slice(50);
      enVol = true;
      setStatut('saving');
      try {
        await api(`/jeux/${jeuId}/reponses/moi`, { method: 'PUT', body });
        setStatut('saved');
        // Score final : l'unité a pu passer « à revoir » (ou le rester) côté serveur.
        if (body.tentatives?.some((x) => x.q.startsWith('Résultat :')))
          window.dispatchEvent(new Event('lms:unite-maj'));
      } catch {
        // On remet en file ce qui n'a pas été écrit ; le prochain message relance l'envoi.
        if (body.etat && !etat) etat = body.etat;
        file = [...(body.tentatives ?? []), ...file].slice(-200);
        setStatut('error');
      } finally {
        enVol = false;
      }
      if (etat || file.length) planifier();
    };
    const planifier = () => {
      clearTimeout(minuteur);
      minuteur = setTimeout(() => void envoyer(), 1200);
    };
    const recevoir = (e: MessageEvent) => {
      if (!cadre.current || e.source !== cadre.current.contentWindow) return;
      const m = lireMessage(e.data);
      if (!m) return;
      if (m.type === 'etat') etat = m.etat;
      else file = [...file, { q: m.q, r: m.r, ok: m.ok }].slice(-200);
      planifier();
    };
    const masquer = () => {
      if (document.visibilityState === 'hidden') void envoyer();
    };
    window.addEventListener('message', recevoir);
    document.addEventListener('visibilitychange', masquer);
    return () => {
      window.removeEventListener('message', recevoir);
      document.removeEventListener('visibilitychange', masquer);
      void envoyer();
    };
  }, [enregistre, jeuId]);

  if (jeu.error) return <p className="exercice-carte">{t('unavailable')}</p>;
  if (!jeu.data || !pret)
    return (
      <div
        role="status"
        className={`animate-pulse rounded-2xl bg-surface-2 ${cahier ? 'h-full min-h-40' : 'h-[70vh]'}`}
      />
    );
  const nom = jeu.data.titre || titre || '';
  const lecteur = (
    <div
      ref={boite}
      className={`lecteur-plein-ecran relative ${cahier ? 'h-full' : ''}`}
      data-plein-ecran={actif ? '' : undefined}
    >
      <iframe
        ref={cadre}
        title={t('frame', { title: nom })}
        srcDoc={srcDoc}
        sandbox="allow-scripts"
        allow="fullscreen; autoplay"
        referrerPolicy="no-referrer"
        className={
          cahier
            ? undefined
            : 'block h-[calc(100dvh-2rem)] min-h-[36rem] w-full rounded-2xl border border-border bg-black shadow-lg'
        }
      />
      {(cahier || actif) && (
        <button
          type="button"
          className="cah-jeu-plein"
          aria-label={actif ? commun('exitFullscreen') : t('fullscreen')}
          onClick={() => void basculer()}
        >
          <Icon d={actif ? 'M6 6l12 12M18 6L6 18' : PLEIN_ECRAN} size={18} />
        </button>
      )}
    </div>
  );

  if (cahier)
    return (
      <figure className="cah-jeu">
        {lecteur}
        {enregistre && (
          <span role="status" className="sr-only" data-testid="activite-statut">
            {statut !== 'idle' && t(`status.${statut}`)}
          </span>
        )}
      </figure>
    );

  return (
    <figure className="my-6">
      {lecteur}
      {bilan && (
        <ModaleRemarquesIa
          url={`/adaptation/moi/jeux/${jeuId}/bilan`}
          titre={t('aiReviewTitle', { title: jeu.data.titre || titre || '' })}
          pourEleve
          onClose={() => setBilan(false)}
        />
      )}
      <figcaption className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted">
        <span className="inline-flex items-center gap-2">
          <Icon d={ICON_PATHS.shield} size={16} />
          {t('sandbox')}
        </span>
        {enregistre && (
          <span
            role="status"
            className="inline-flex items-center gap-2"
            data-testid="activite-statut"
          >
            {statut !== 'idle' && t(`status.${statut}`)}
          </span>
        )}
        <span className="ms-auto flex flex-wrap gap-2">
          {eleve && (
            <Button size="sm" onClick={() => setBilan(true)}>
              <svg
                viewBox="0 0 24 24"
                width="16"
                height="16"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d={ETINCELLE} />
              </svg>
              {t('aiReview')}
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={() => void basculer()}>
            <Icon d={PLEIN_ECRAN} size={16} />
            {t('fullscreen')}
          </Button>
          {!plein && pageLivre === undefined && (
            <Link
              href={`${coursStudio ?? `/cours/${jeu.data.coursId}`}/jeux/${jeu.data.id}`}
              className="btn btn-ghost btn-sm"
            >
              {t('open')}
            </Link>
          )}
        </span>
      </figcaption>
    </figure>
  );
}
