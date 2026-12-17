'use client';

import {
  CSSProperties,
  PointerEvent as PointerReact,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { NoeudDoc, pagesDuContenu } from '@lms/shared';
import { useLocale, useTranslations } from 'next-intl';
import { Icon, ICON_PATHS } from './ui';
import { ExerciceRef, RichContent } from './rich-content';
import { Link } from '@/i18n/navigation';

/**
 * Leçon « cahier » : les pages (blocs séparés par des sauts de page) se lisent une à une, on les
 * tourne au lieu de faire défiler. Deux pages côte à côte quand la place le permet, une seule sur
 * petit écran. La géométrie du livre reste de gauche à droite (reliure au milieu) ; le texte des
 * pages suit la langue.
 */

const DUREE_MS = 760;
const SEUIL_DOUBLE = 720;
const ANNEAUX = 16;

interface Tour {
  sens: 'suivant' | 'precedent';
  avant: number;
  apres: number;
}

/** Pages visibles pour un repère de page : (gauche, droite), `null` = feuille sans page. */
function pagesDe(
  repere: number,
  n: number,
  double: boolean,
): { g: number | null; d: number | null } {
  if (!double) return { g: null, d: repere };
  const s = Math.ceil(repere / 2);
  return { g: s === 0 ? null : 2 * s - 1, d: 2 * s < n ? 2 * s : null };
}

/** Repère de page vers lequel mener une pagination (clampé, ramené à l'ouverture d'un double). */
const borne = (v: number, n: number) => Math.max(0, Math.min(n - 1, v));

function reduireMouvement(): boolean {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function CahierLecon({
  doc,
  exercices,
  leconId,
  coursStudio,
  titre,
  matiere,
  prenom,
  couleur,
  repereInitial,
  termine,
  onRepere,
  onFin,
  suivante,
}: {
  doc: NoeudDoc;
  exercices: ExerciceRef[];
  leconId: string;
  coursStudio?: string;
  titre: string;
  matiere?: string;
  prenom?: string;
  couleur: string;
  repereInitial: number;
  termine: boolean;
  /** Position de lecture (0-1) à chaque changement de page. */
  onRepere: (ratio: number) => void;
  /** Dernière page atteinte. */
  onFin: () => void;
  suivante?: { href: string; titre: string };
}) {
  const t = useTranslations('cours.cahier');
  const pages = useMemo(() => pagesDuContenu(doc), [doc]);
  const docs = useMemo<NoeudDoc[]>(
    () => pages.map((contenu) => ({ type: 'doc', content: contenu })),
    [pages],
  );
  const n = pages.length;
  const scene = useRef<HTMLDivElement>(null);
  const [double, setDouble] = useState(true);
  const [repere, setRepere] = useState(() => borne(repereInitial, n));
  const [tour, setTour] = useState<Tour | null>(null);
  const [annonce, setAnnonce] = useState('');
  const toucheX = useRef<number | null>(null);
  // Les rappels du parent ne relancent pas l'effet de suivi à chaque rendu.
  const rappels = useRef({ onRepere, onFin });
  rappels.current = { onRepere, onFin };

  useEffect(() => {
    const el = scene.current;
    if (!el) return;
    const maj = () => setDouble(el.clientWidth >= SEUIL_DOUBLE);
    maj();
    const obs = new ResizeObserver(maj);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const spreads = double ? Math.ceil((n + 1) / 2) : n;
  const courant = double ? Math.ceil(repere / 2) : repere;
  const derniere = courant >= spreads - 1;

  // Position et fin de lecture remontées au parent.
  useEffect(() => {
    rappels.current.onRepere(spreads > 1 ? courant / (spreads - 1) : 1);
    if (derniere) rappels.current.onFin();
    const p = pagesDe(repere, n, double);
    const visibles = [p.g, p.d].filter((v): v is number => v !== null).map((v) => v + 1);
    setAnnonce(
      visibles.length === 2
        ? t('pages', { a: visibles[0]!, b: visibles[1]!, total: n })
        : t('pageOne', { n: visibles[0] ?? n, total: n }),
    );
  }, [courant, derniere, repere, n, double, spreads, t]);

  const aller = useCallback(
    (cible: number) => {
      if (tour) return;
      const versSpread = double ? Math.ceil(borne(cible, n) / 2) : borne(cible, n);
      const depuis = double ? Math.ceil(repere / 2) : repere;
      if (versSpread === depuis) return;
      const apres = borne(double ? versSpread * 2 : versSpread, n);
      if (reduireMouvement()) {
        setRepere(apres);
        return;
      }
      setTour({ sens: versSpread > depuis ? 'suivant' : 'precedent', avant: repere, apres });
    },
    [tour, double, repere, n],
  );
  const suivant = useCallback(
    () => aller(double ? (Math.ceil(repere / 2) + 1) * 2 : repere + 1),
    [aller, double, repere],
  );
  const precedent = useCallback(
    () => aller(double ? (Math.ceil(repere / 2) - 1) * 2 : repere - 1),
    [aller, double, repere],
  );

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const cible = e.target;
      if (
        cible instanceof HTMLElement &&
        (/^(INPUT|TEXTAREA|SELECT)$/.test(cible.tagName) || cible.isContentEditable)
      )
        return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        suivant();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        precedent();
      } else if (e.key === 'Home') {
        e.preventDefault();
        aller(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        aller(n - 1);
      }
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [suivant, precedent, aller, n]);

  const finTour = () => {
    if (!tour) return;
    setRepere(tour.apres);
    setTour(null);
  };

  const apercu = tour ? pagesDe(tour.apres, n, double) : null;
  const depart = tour ? pagesDe(tour.avant, n, double) : null;
  const fixe = pagesDe(repere, n, double);
  // Pages « de base » sous la feuille qui tourne, et faces de la feuille.
  const baseG = tour ? (tour.sens === 'suivant' ? depart!.g : apercu!.g) : fixe.g;
  const baseD = tour ? (tour.sens === 'suivant' ? apercu!.d : depart!.d) : fixe.d;
  const rectoFeuille = tour ? (tour.sens === 'suivant' ? depart!.d : apercu!.d) : null;
  const versoFeuille = tour ? (tour.sens === 'suivant' ? apercu!.g : depart!.g) : null;
  const premierSpread = courant === 0;

  const page = (idx: number | null, cote: 'g' | 'd', fantome = false) => {
    if (idx !== null)
      return (
        <PageCahier
          key={idx}
          idx={idx}
          total={n}
          doc={docs[idx]!}
          docComplet={doc}
          cote={cote}
          exercices={exercices}
          leconId={leconId}
          coursStudio={coursStudio}
          fantome={fantome}
        />
      );
    if (cote === 'g' && premierSpread && !tour)
      return (
        <EtiquetteCouverture titre={titre} matiere={matiere} prenom={prenom} couleur={couleur} />
      );
    if (cote === 'g' && !double) return null;
    return cote === 'd' ? <PageFin /> : <div className="cah-page cah-page-vide" data-cote="g" />;
  };
  const verso = (
    <div className="cah-face cah-verso">
      {versoFeuille !== null ? (
        page(versoFeuille, 'g', true)
      ) : tour && premierSpread ? (
        <EtiquetteCouverture titre={titre} matiere={matiere} prenom={prenom} couleur={couleur} />
      ) : (
        <div className="cah-page cah-page-vide" data-cote="g" />
      )}
    </div>
  );

  const aPrecedent = courant > 0;
  const aSuivant = !derniere;

  return (
    <div className="cah-bureau" style={{ '--cah-couleur': couleur } as CSSProperties}>
      <div
        ref={scene}
        className="cah-scene"
        onPointerDown={(e: PointerReact) => {
          toucheX.current = e.pointerType === 'mouse' ? null : e.clientX;
        }}
        onPointerUp={(e: PointerReact) => {
          const x0 = toucheX.current;
          toucheX.current = null;
          if (x0 === null) return;
          const dx = e.clientX - x0;
          if (dx < -60) suivant();
          else if (dx > 60) precedent();
        }}
      >
        <div
          className="cah-livre"
          data-mode={double ? 'double' : 'simple'}
          data-tour={tour ? tour.sens : undefined}
          role="group"
          aria-roledescription={t('label')}
          aria-label={titre}
          dir="ltr"
        >
          {double && <div className="cah-demi cah-gauche">{page(baseG, 'g')}</div>}
          <div className="cah-demi cah-droite">
            {page(baseD, 'd')}
            {tour && (
              <div
                className="cah-feuille"
                data-sens={tour.sens}
                data-mode={double ? 'double' : 'simple'}
                aria-hidden="true"
                style={{ animationDuration: `${DUREE_MS}ms` }}
                onAnimationEnd={(e) => {
                  if (e.target === e.currentTarget) finTour();
                }}
              >
                <div className="cah-face cah-recto">{page(rectoFeuille, 'd', true)}</div>
                {double && verso}
              </div>
            )}
          </div>
          <Spirale double={double} />
          {aPrecedent && (
            <button
              type="button"
              className="cah-coin cah-coin-g"
              onClick={precedent}
              aria-label={t('prev')}
              tabIndex={-1}
            />
          )}
          {aSuivant && (
            <button
              type="button"
              className="cah-coin cah-coin-d"
              onClick={suivant}
              aria-label={t('next')}
              tabIndex={-1}
            />
          )}
        </div>
      </div>

      {/* Barre de pages : même sens que le livre (précédent à gauche), quelle que soit la langue. */}
      <div className="cah-barre" dir="ltr">
        <span aria-hidden="true" className="cah-cale" />
        <div className="cah-controles">
          <button
            type="button"
            className="cah-fleche"
            onClick={precedent}
            disabled={!aPrecedent || !!tour}
            aria-label={t('prev')}
          >
            <Icon d={ICON_PATHS.back} size={22} />
          </button>
          {spreads <= 9 ? (
            <div className="cah-points" role="group" aria-label={t('label')}>
              {Array.from({ length: spreads }, (_, k) => (
                <button
                  key={k}
                  type="button"
                  className="cah-point"
                  aria-current={k === courant ? 'page' : undefined}
                  aria-label={t('goTo', { n: double ? Math.max(1, 2 * k) : k + 1 })}
                  onClick={() => aller(double ? 2 * k : k)}
                  disabled={!!tour}
                />
              ))}
            </div>
          ) : (
            <span className="cah-piste" aria-hidden="true">
              <span style={{ width: `${spreads > 1 ? (courant / (spreads - 1)) * 100 : 100}%` }} />
            </span>
          )}
          <p className="cah-compteur" aria-hidden="true">
            {(() => {
              const p = pagesDe(repere, n, double);
              const v = [p.g, p.d].filter((x): x is number => x !== null).map((x) => x + 1);
              return v.length === 2 ? `${v[0]} – ${v[1]} / ${n}` : `${v[0] ?? n} / ${n}`;
            })()}
          </p>
          <button
            type="button"
            className="cah-fleche cah-fleche-suivante"
            onClick={suivant}
            disabled={!aSuivant || !!tour}
            aria-label={t('next')}
          >
            <Icon d={ICON_PATHS.arrow} size={22} />
          </button>
        </div>
        {termine && (
          <p role="status" data-testid="lecon-terminee" className="cah-fini">
            <Icon d={ICON_PATHS.check} size={18} /> {t('finished')}
            {suivante && (
              <Link href={suivante.href} className="cah-suite">
                {suivante.titre}
                <Icon d={ICON_PATHS.arrow} size={16} className="rtl:-scale-x-100" />
              </Link>
            )}
          </p>
        )}
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {annonce}
      </p>
    </div>
  );
}

/** Reliure à spirale : anneaux métalliques au milieu du livre (ou au bord en page seule). */
function Spirale({ double }: { double: boolean }) {
  return (
    <div className="cah-spirale" data-mode={double ? 'double' : 'simple'} aria-hidden="true">
      {Array.from({ length: ANNEAUX }, (_, i) => (
        <span key={i} className="cah-anneau" />
      ))}
    </div>
  );
}

/** Une page lignée : marge rouge, texte de la page, numéro en bas. */
function PageCahier({
  idx,
  total,
  doc,
  docComplet,
  cote,
  exercices,
  leconId,
  coursStudio,
  fantome,
}: {
  idx: number;
  total: number;
  doc: NoeudDoc;
  docComplet: NoeudDoc;
  cote: 'g' | 'd';
  exercices: ExerciceRef[];
  leconId: string;
  coursStudio?: string;
  fantome: boolean;
}) {
  const t = useTranslations('cours.cahier');
  const droiteVersGauche = useLocale() === 'ar';
  const zone = useRef<HTMLDivElement>(null);
  const [deborde, setDeborde] = useState(false);
  useEffect(() => {
    const el = zone.current;
    if (!el) return;
    const maj = () => setDeborde(el.scrollHeight > el.clientHeight + 2);
    maj();
    const obs = new ResizeObserver(maj);
    obs.observe(el);
    return () => obs.disconnect();
  }, [doc]);
  return (
    <section
      className="cah-page"
      data-cote={cote}
      data-premiere={idx === 0 ? '' : undefined}
      data-jeu={doc.content?.some((b) => b.type === 'activite') ? '' : undefined}
      dir={droiteVersGauche ? 'rtl' : 'ltr'}
      aria-label={t('page', { n: idx + 1 })}
      aria-hidden={fantome ? true : undefined}
    >
      <span className="cah-marge" aria-hidden="true" />
      {/* Zone défilable seulement si une page déborde : focalisable pour le clavier. */}
      <div
        ref={zone}
        className="cah-texte"
        {...(deborde && !fantome ? { tabIndex: 0, role: 'region' } : {})}
        aria-label={deborde && !fantome ? t('page', { n: idx + 1 }) : undefined}
      >
        <RichContent
          doc={doc}
          docComplet={docComplet}
          exercices={exercices}
          leconId={leconId}
          coursStudio={coursStudio}
          cahier
          apercu={fantome}
        />
      </div>
      <span className="cah-numero" aria-hidden="true">
        {idx + 1}
        <span className="sr-only"> / {total}</span>
      </span>
    </section>
  );
}

/** Page de gauche à l'ouverture : l'étiquette du cahier avec le prénom de l'élève. */
function EtiquetteCouverture({
  titre,
  matiere,
  prenom,
  couleur,
}: {
  titre: string;
  matiere?: string;
  prenom?: string;
  couleur: string;
}) {
  const t = useTranslations('cours.cahier');
  return (
    <section className="cah-page cah-couverture" data-cote="g" aria-label={t('cover')}>
      <div className="cah-etiquette" style={{ '--cah-couleur': couleur } as CSSProperties}>
        <span className="cah-etiquette-bande">{matiere ?? t('cover')}</span>
        <span className="cah-etiquette-titre">{titre}</span>
        {prenom && (
          <span className="cah-etiquette-nom">
            <span className="text-[0.62em] font-bold uppercase tracking-wider opacity-70">
              {t('owner')}
            </span>
            <span>{prenom}</span>
          </span>
        )}
      </div>
      <p className="cah-indice">{t('hint')}</p>
    </section>
  );
}

function PageFin() {
  const t = useTranslations('cours.cahier');
  return (
    <section className="cah-page cah-fin" data-cote="d" aria-label={t('end')}>
      <span className="cah-marge" aria-hidden="true" />
      <p className="cah-fin-texte">{t('end')}</p>
    </section>
  );
}
