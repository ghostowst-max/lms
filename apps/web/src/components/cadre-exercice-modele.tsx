import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import {
  appliquerPaletteHtml,
  reponseExerciceSchema,
  type ModeleExercice,
  type PaletteId,
} from '@lms/shared';
import type { Jeu, ResultatTrace } from '@/lib/exercices';
import { injecterPleinEcran, usePleinEcran } from '@/lib/plein-ecran';
import { Alert, Icon } from './ui';

const CANAL = 'lms-exercice';

/** Adresse du modèle : modèles d'exercice (7) ou modèles de jeux (dossier `jeux/`). */
export const adresseModele = (modele: string, jeu: boolean, exemple: boolean) =>
  jeu
    ? `/api/modeles-jeux/${modele}`
    : `/api/modeles-exercices/${modele}${exemple ? '/apercu' : ''}`;

export function CadreModele({
  modele,
  titre,
  exemple = false,
  jeu = false,
  htmlDirect,
  palette,
  cadre,
  onLoad,
  classe,
  boutonPlein = false,
}: {
  modele: string;
  classe?: string;
  jeu?: boolean;
  /** Document déjà prêt (données injectées) : aucune requête. */
  htmlDirect?: string;
  palette?: PaletteId;
  titre: string;
  exemple?: boolean;
  cadre?: RefObject<HTMLIFrameElement | null>;
  onLoad?: () => void;
  boutonPlein?: boolean;
}) {
  const c = useTranslations('common');
  const player = useTranslations('activite');
  const cadreInterne = useRef<HTMLIFrameElement>(null);
  const iframe = cadre ?? cadreInterne;
  const { boite, actif, basculer } = usePleinEcran<HTMLDivElement>(iframe);
  const [html, setHtml] = useState<string | null>(null);
  const [erreur, setErreur] = useState(false);

  useEffect(() => {
    const controle = new AbortController();
    async function charger() {
      try {
        const r = await fetch(adresseModele(modele, jeu, exemple), {
          signal: controle.signal,
        });
        if (!r.ok) throw new Error('Modèle indisponible');
        setHtml(await r.text());
      } catch {
        if (!controle.signal.aborted) setErreur(true);
      }
    }
    if (htmlDirect === undefined) void charger();
    return () => controle.abort();
  }, [modele, exemple, jeu, htmlDirect]);

  const brut = htmlDirect ?? html;
  const document = useMemo(
    () => (brut ? injecterPleinEcran(appliquerPaletteHtml(brut, palette)) : null),
    [brut, palette],
  );
  if (erreur) return <Alert kind="error">{c('genericError')}</Alert>;
  if (!document) return <p role="status">{c('loading')}</p>;

  return (
    <div
      ref={boite}
      className="lecteur-plein-ecran relative"
      data-plein-ecran={actif ? '' : undefined}
    >
      <iframe
        ref={iframe}
        title={titre}
        data-modele={modele}
        className={classe ?? 'block aspect-[9/16] max-h-[90dvh] w-full border-0 sm:aspect-video'}
        sandbox="allow-scripts"
        allowFullScreen
        srcDoc={document}
        onLoad={onLoad}
      />
      {(boutonPlein || exemple || jeu || actif) && (
        <button
          type="button"
          className="cah-jeu-plein"
          aria-label={actif ? c('exitFullscreen') : player('fullscreen')}
          onClick={() => void basculer()}
        >
          <Icon
            d={actif ? 'M6 6l12 12M18 6L6 18' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'}
            size={18}
          />
        </button>
      )}
    </div>
  );
}

export function CadreExerciceModele({
  jeu,
  termine,
  onBrouillon,
  onReponse,
  cahier = false,
}: {
  cahier?: boolean;
  jeu: Jeu;
  termine: boolean;
  onBrouillon: (reponse: Record<string, unknown>) => void;
  onReponse: (
    reponse: Record<string, unknown>,
  ) => Promise<ResultatTrace['resultat']['statut'] | undefined>;
}) {
  const langue = useLocale();
  const cadre = useRef<HTMLIFrameElement>(null);
  const modele = jeu.modele;

  useEffect(() => {
    async function recevoir({ source, data }: MessageEvent) {
      const fenetre = cadre.current?.contentWindow;
      if (!fenetre || source !== fenetre || data?.canal !== CANAL) return;
      const reponse = reponseExerciceSchema.safeParse(data.reponse);
      if (data.action === 'brouillon' && reponse.success && reponse.data.type === jeu.type) {
        onBrouillon(reponse.data);
      }
      if (data.action !== 'repondre') return;
      const statut =
        reponse.success && reponse.data.type === jeu.type
          ? await onReponse(reponse.data)
          : undefined;
      fenetre.postMessage({ canal: CANAL, action: 'resultat', numero: data.numero, statut }, '*');
    }
    window.addEventListener('message', recevoir);
    return () => window.removeEventListener('message', recevoir);
  }, [jeu.type, onBrouillon, onReponse]);

  useEffect(() => {
    if (termine)
      cadre.current?.contentWindow?.postMessage({ canal: CANAL, action: 'terminer' }, '*');
  }, [termine]);

  if (!modele) return null;

  return (
    <CadreModele
      key={modele}
      cadre={cadre}
      titre={jeu.titre}
      modele={modele}
      palette={jeu.palette}
      classe={cahier ? 'cah-exo-cadre' : undefined}
      boutonPlein={cahier}
      onLoad={() =>
        cadre.current?.contentWindow?.postMessage(
          {
            canal: CANAL,
            action: 'initialiser',
            langue,
            jeu: { enonce: jeu.enonce, contenu: jeu.contenu },
          },
          '*',
        )
      }
    />
  );
}

/** Miniature vivante d'un modèle (exemple intégré), non interactive, mise à l'échelle de son conteneur. */
export function MiniatureModele({
  modele,
  jeu = false,
  palette,
}: {
  modele: string;
  jeu?: boolean;
  palette?: PaletteId;
}) {
  const [html, setHtml] = useState<string | null>(null);
  const [echelle, setEchelle] = useState(0.25);
  const boite = useRef<HTMLSpanElement>(null);
  const colore = useMemo(
    () => (html ? appliquerPaletteHtml(html, palette) : null),
    [html, palette],
  );

  useEffect(() => {
    const controle = new AbortController();
    fetch(adresseModele(modele, jeu, true), { signal: controle.signal })
      .then((r) => (r.ok ? r.text() : null))
      .then((t) => setHtml(t))
      .catch(() => undefined);
    return () => controle.abort();
  }, [modele, jeu]);

  useEffect(() => {
    const el = boite.current;
    if (!el) return;
    const mesurer = () => setEchelle(el.clientWidth / 1280);
    mesurer();
    const obs = new ResizeObserver(mesurer);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <span ref={boite} className="relative block aspect-video overflow-hidden bg-surface-2">
      {colore && (
        <iframe
          title={`Miniature ${modele}`}
          aria-hidden="true"
          tabIndex={-1}
          loading="lazy"
          sandbox="allow-scripts"
          srcDoc={colore}
          className="pointer-events-none absolute start-0 top-0 border-0"
          style={{
            width: 1280,
            height: 720,
            transform: `scale(${echelle})`,
            transformOrigin: 'top left',
          }}
        />
      )}
    </span>
  );
}

/** Modèle rempli avec les données proposées par l'IA (aperçu en lecture, sans envoi de réponse). */
export function ApercuBrouillon({
  modele,
  titre,
  enonce,
  contenu,
  palette,
}: {
  palette?: PaletteId;
  modele: ModeleExercice;
  titre: string;
  enonce: string;
  contenu: unknown;
}) {
  const langue = useLocale();
  const cadre = useRef<HTMLIFrameElement>(null);
  return (
    <CadreModele
      key={modele}
      cadre={cadre}
      modele={modele}
      palette={palette}
      titre={titre}
      onLoad={() =>
        cadre.current?.contentWindow?.postMessage(
          { canal: CANAL, action: 'initialiser', langue, jeu: { enonce, contenu } },
          '*',
        )
      }
    />
  );
}

/** Aperçu d'une activité : le modèle HTML avec les données proposées (injectées côté navigateur, isolé). */
export function ApercuActivite({
  modele,
  titre,
  html,
}: {
  modele: string;
  titre: string;
  html: string;
}) {
  return <CadreModele modele={modele} titre={titre} jeu htmlDirect={html} />;
}
