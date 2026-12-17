'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { estCahier, NoeudDoc, pagesDuContenu } from '@lms/shared';
import { Alert, Button, Card, Icon, ICON_PATHS } from './ui';
import { CahierLecon } from './cahier-lecon';
import { BarreSequence, IconeUnite, PlanLateral, SectionArbre, sansNumero } from './courseware';
import { styleMatiere, varsMatiere } from './enfant';
import { ExerciceRef, RichContent } from './rich-content';
import { useMenuReplie } from './sidebar-shell';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { emplacementProgramme, rubriqueFr } from '@/lib/programme-cours';
import { estMatiereMaths } from '@/lib/unites-maths';
import { CoursVerrouille } from '@/components/parcours';
import { useLoad } from '@/lib/use-load';

interface LeconLue {
  id: string;
  coursId: string;
  titre: string;
  contenu: NoeudDoc;
  exercices: ExerciceRef[];
  progression: { position: number; termine: boolean };
  /** Activité ratée : EN_COURS = unités suivantes fermées jusqu'au quiz de rattrapage. */
  revision?: 'EN_COURS' | 'REUSSIE' | null;
}
export interface ArbreEleve {
  id: string;
  titre: string;
  description: string | null;
  matiere?: string;
  matiereCode?: string;
  niveau?: string;
  reprise: string | null;
  uniteARevoir?: { leconId: string; titre: string } | null;
  modules: {
    id: string;
    titre: string;
    chapitres: {
      id: string;
      titre: string;
      lecons: {
        id: string;
        titre: string;
        type?: 'texte' | 'video' | 'activite' | 'exercice' | 'jeu';
        termine: boolean;
        position: number;
        verrouillee?: boolean;
      }[];
    }[];
  }[];
}

/**
 * Une activité, une vidéo ou un son : faire défiler la page ne prouve pas qu'on l'a fait, seul le
 * bouton « Marquer comme terminée » termine alors l'unité.
 */
const estInteractive = (n: NoeudDoc): boolean =>
  n.type === 'activite' ||
  n.type === 'video' ||
  (n.type === 'media' && (n.attrs?.['genre'] === 'VIDEO' || n.attrs?.['genre'] === 'AUDIO')) ||
  (n.content ?? []).some(estInteractive);

const ratioDefilement = (): number => {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max <= 0 ? 1 : Math.min(1, Math.max(0, window.scrollY / max));
};

export function LeconReader({
  coursId,
  leconId,
  studio = false,
}: {
  coursId: string;
  leconId: string;
  studio?: boolean;
}) {
  const coursPath = `/cours/${coursId}${studio ? '/studio' : ''}`;
  const leconStudio = studio ? `${coursPath}/lecons/${leconId}` : undefined;
  const t = useTranslations('cours.reader');
  const e = useTranslations('enfant');
  const programme = useTranslations('cours.programme');
  const c = useTranslations('common');
  const r = useTranslations('revision');
  const lecon = useLoad<LeconLue>(leconStudio ?? `/lecons/${leconId}/lire`);
  const arbre = useLoad<ArbreEleve>(studio ? coursPath : `${coursPath}/lecture`);
  const [termine, setTermine] = useState(false);
  const types = useTranslations('cours.reader.types');
  const menuReplie = useMenuReplie();
  // Plan latéral : null = choix par défaut (replié pour un livre ou une vidéo).
  const [plan, setPlan] = useState<boolean | null>(null);
  const [planLectureEtendue, setPlanLectureEtendue] = useState(false);
  const secondes = useRef(0);
  const dernierEnvoi = useRef({ position: -1, termine: false });
  const restaure = useRef(false);
  const { user } = useAuth();
  // Leçon « cahier » : la position est le numéro de page, pas le défilement.
  const cahierPos = useRef<number | null>(null);
  const finAuDefilement =
    lecon.data !== null && !estCahier(lecon.data.contenu) && !estInteractive(lecon.data.contenu);
  const rechargerLecon = lecon.reload;
  const rechargerArbre = arbre.reload;
  // Accès refusé alors que le plan n'indique pas encore l'unité à revoir (détectée à l'instant) :
  // on recharge le plan une seule fois pour afficher le bon message.
  const planRecharge = useRef(false);
  useEffect(() => {
    if (lecon.status === 403 && arbre.data && !arbre.data.uniteARevoir && !planRecharge.current) {
      planRecharge.current = true;
      rechargerArbre();
    }
  }, [lecon.status, arbre.data, rechargerArbre]);
  // Une activité vient d'envoyer son score : l'unité a pu passer « à revoir » (ou non).
  useEffect(() => {
    if (studio) return;
    const maj = () => {
      rechargerLecon();
      rechargerArbre();
    };
    window.addEventListener('lms:unite-maj', maj);
    return () => window.removeEventListener('lms:unite-maj', maj);
  }, [studio, rechargerLecon, rechargerArbre]);

  const envoyer = useCallback(
    async (fin = false) => {
      if (studio) {
        if (fin) setTermine(true);
        return;
      }
      const position = cahierPos.current ?? ratioDefilement();
      const finie = fin || (finAuDefilement && position >= 0.95);
      const dejaEnvoye = dernierEnvoi.current;
      if (
        secondes.current === 0 &&
        Math.abs(position - dejaEnvoye.position) < 0.02 &&
        finie === dejaEnvoye.termine
      )
        return;
      const tempsSec = Math.min(3600, secondes.current);
      secondes.current = 0;
      dernierEnvoi.current = { position, termine: finie };
      try {
        await api(`/lecons/${leconId}/progression`, {
          method: 'PUT',
          body: { position, termine: finie, tempsSec },
        });
        if (finie) setTermine(true);
      } catch {
        secondes.current += tempsSec; // on retentera au prochain envoi
      }
    },
    [leconId, finAuDefilement, studio],
  );

  // Reprise : revient à la position enregistrée une fois le contenu affiché.
  useEffect(() => {
    const d = lecon.data;
    if (!d || restaure.current) return;
    restaure.current = true;
    setTermine(d.progression.termine);
    const ouvreLivre = d.contenu.content?.some(
      (n) => n.type === 'activite' && typeof n.attrs?.['pageLivre'] === 'number',
    );
    if (!ouvreLivre && !estCahier(d.contenu) && !d.progression.termine && d.progression.position > 0.02) {
      requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo({ top: d.progression.position * max });
      });
    }
  }, [lecon.data]);

  // Temps de lecture (onglet visible) et envois périodiques de la position.
  useEffect(() => {
    if (studio || !lecon.data) return;
    const tick = setInterval(() => {
      if (document.visibilityState === 'visible') secondes.current += 1;
    }, 1000);
    const envoi = setInterval(() => void envoyer(), 10_000);
    const masque = () => {
      if (document.visibilityState === 'hidden') void envoyer();
    };
    document.addEventListener('visibilitychange', masque);
    return () => {
      clearInterval(tick);
      clearInterval(envoi);
      document.removeEventListener('visibilitychange', masque);
    };
  }, [lecon.data, envoyer, studio]);

  if (lecon.status === 403 && arbre.data?.uniteARevoir)
    return (
      <Card className="mx-auto flex max-w-2xl flex-col items-start gap-3" padded>
        <h1 className="text-2xl">{r('blockedTitle')}</h1>
        <p>{r('blockedBody', { titre: arbre.data.uniteARevoir.titre })}</p>
        <Link
          href={`${coursPath}/lecons/${arbre.data.uniteARevoir.leconId}/revision`}
          className="btn btn-primary"
        >
          {r('reviseNow')}
        </Link>
      </Card>
    );
  if (lecon.status === 403 || arbre.status === 403) return <CoursVerrouille />;
  if (lecon.error) return <Alert kind="error">{t('notFound')}</Alert>;
  if (!lecon.data) return <p role="status">{c('loading')}</p>;
  const d = lecon.data;

  // Architecture Section (module) > Sous-section (chapitre) > Unité (leçon).
  const sections: SectionArbre[] = arbre.data?.modules ?? [];
  const plat = sections.flatMap((m) => m.chapitres.flatMap((ch) => ch.lecons));
  const i = plat.findIndex((l) => l.id === leconId);
  const precedente = i > 0 ? plat[i - 1] : undefined;
  const suivante = i >= 0 ? plat[i + 1] : undefined;
  const iSection = sections.findIndex((m) =>
    m.chapitres.some((c) => c.lecons.some((l) => l.id === leconId)),
  );
  const section = sections[iSection];
  const iSous = section
    ? section.chapitres.findIndex((c) => c.lecons.some((l) => l.id === leconId))
    : -1;
  const sousSection = section?.chapitres[iSous];
  const matiereProgramme =
    !studio && arbre.data
      ? estMatiereMaths(arbre.data.matiereCode, arbre.data.matiere)
        ? 'MATH'
        : /^(FR|FRA|FRANCAIS)$/i.test(arbre.data.matiereCode ?? '')
          ? 'FR'
          : null
      : null;
  const emplacement =
    matiereProgramme && arbre.data
      ? emplacementProgramme(matiereProgramme, arbre.data.titre, section?.titre, sousSection?.titre)
      : null;
  const rubrique =
    matiereProgramme === 'FR'
      ? rubriqueFr(d.titre, sousSection?.titre ?? '', arbre.data?.titre)
      : null;
  const retourProgramme = matiereProgramme
    ? `/cours?${new URLSearchParams({
        matiere: matiereProgramme,
        ...(emplacement
          ? { semestre: String(emplacement.semestre), unite: String(emplacement.unite) }
          : {}),
        ...(emplacement?.section ? { section: String(emplacement.section) } : {}),
        ...(rubrique ? { rubrique } : {}),
        ...(arbre.data?.niveau ? { niveau: arbre.data.niveau } : {}),
      })}`
    : null;
  const iUnite = sousSection ? sousSection.lecons.findIndex((l) => l.id === leconId) : -1;
  const unite = sousSection?.lecons[iUnite];

  const chevron = (
    <Icon d={ICON_PATHS.arrow} size={14} className="shrink-0 text-muted rtl:-scale-x-100" />
  );

  if (estCahier(d.contenu)) {
    const nbPages = pagesDuContenu(d.contenu).length;
    const repereInitial =
      d.progression.termine || d.progression.position <= 0.02
        ? 0
        : Math.round(d.progression.position * Math.max(1, nbPages - 1));
    return (
      <article
        className="w-full"
        data-large=""
        style={varsMatiere(styleMatiere(arbre.data?.matiereCode, arbre.data?.matiere))}
      >
        <nav
          aria-label={t('breadcrumb')}
          className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm"
        >
          <Link
            href={matiereProgramme ? `${coursPath}?matiere=${matiereProgramme}` : coursPath}
            aria-label={t('backToCourse', { title: arbre.data?.titre ?? '' })}
            className="back-link !mb-0"
          >
            <Icon d={ICON_PATHS.back} size={16} className="rtl:-scale-x-100" />
            {arbre.data?.titre}
          </Link>
          {chevron}
          <span aria-current="location" className="font-semibold text-text">
            {d.titre}
          </span>
        </nav>
        <h1 className="sr-only">{d.titre}</h1>
        {!studio && d.revision === 'EN_COURS' && (
          <FenetreARevoir href={`${coursPath}/lecons/${leconId}/revision`} />
        )}
        <CahierLecon
          doc={d.contenu}
          exercices={d.exercices}
          leconId={d.id}
          coursStudio={studio ? coursPath : undefined}
          titre={d.titre}
          matiere={arbre.data?.matiere}
          prenom={studio ? undefined : user?.prenom}
          couleur={styleMatiere(arbre.data?.matiereCode, arbre.data?.matiere).jauge}
          repereInitial={repereInitial}
          termine={termine}
          onRepere={(ratio) => {
            cahierPos.current = ratio;
          }}
          onFin={() => void envoyer(true)}
          suivante={
            suivante && !suivante.verrouillee
              ? { href: `${coursPath}/lecons/${suivante.id}`, titre: suivante.titre }
              : undefined
          }
        />
      </article>
    );
  }

  // Une activité intégrée (livre interactif…) ou une vidéo a besoin de largeur : le plan latéral
  // est alors replié par défaut.
  const large = (d.contenu.content ?? []).some((n) => n.type === 'activite' || n.type === 'video');
  const planVisible = menuReplie ? planLectureEtendue : (plan ?? !large);
  const s = styleMatiere(arbre.data?.matiereCode, arbre.data?.matiere);
  const fleche = (sens: 'back' | 'arrow') => (
    <span
      aria-hidden="true"
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white"
      style={{ background: s.jauge, boxShadow: '0 3px 0 rgba(0,0,0,0.25)' }}
    >
      <Icon d={ICON_PATHS[sens]} size={20} className="rtl:-scale-x-100" />
    </span>
  );
  return (
    // data-large : la zone principale perd sa largeur maximale (voir globals.css).
    <article className="w-full" data-large="" style={varsMatiere(s)}>
      <ProgressionLecture />
      <div
        className={`grid items-start gap-6 ${planVisible && sections.length ? 'lg:grid-cols-[290px_minmax(0,1fr)]' : ''}`}
      >
        {planVisible && sections.length > 0 && (
          <aside
            className={`card sticky hidden overflow-y-auto p-3 lg:block ${studio ? 'top-4 max-h-[calc(100dvh-2rem)]' : 'top-16 max-h-[calc(100dvh-5rem)]'}`}
          >
            <p className="px-2 pb-2 pt-1 font-display text-base font-bold leading-snug text-text">
              {arbre.data?.titre}
            </p>
            <PlanLateral coursPath={coursPath} sections={sections} courante={leconId} />
          </aside>
        )}

        <div
          className={`flex min-w-0 flex-col gap-4 ${large ? '' : 'mx-auto w-full max-w-4xl'} ${menuReplie ? 'lg:max-w-none' : ''}`}
        >
          {/* Fil d'Ariane : cours > section > sous-section */}
          <nav
            aria-label={t('breadcrumb')}
            className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm"
          >
            {retourProgramme && (
              <>
                <Link href={retourProgramme} className="back-link !mb-0">
                  <Icon d={ICON_PATHS.back} size={16} className="rtl:-scale-x-100" />
                  {programme('back')}
                </Link>
                {chevron}
              </>
            )}
            <Link
              href={matiereProgramme ? `${coursPath}?matiere=${matiereProgramme}` : coursPath}
              aria-label={t('backToCourse', { title: arbre.data?.titre ?? '' })}
              className="back-link !mb-0"
            >
              <Icon d={ICON_PATHS.back} size={16} className="rtl:-scale-x-100" />
              {arbre.data?.titre}
            </Link>
            {section && (
              <>
                {chevron}
                <span className="text-muted">
                  {t('section', { n: iSection + 1 })} · {sansNumero(section.titre)}
                </span>
              </>
            )}
            {sousSection && (
              <>
                {chevron}
                <span aria-current="location" className="font-semibold text-text">
                  {iSection + 1}.{iSous + 1} {sansNumero(sousSection.titre)}
                </span>
              </>
            )}
          </nav>

          {/* Barre de séquence + bouton du plan */}
          <div className="flex items-stretch gap-2">
            {sections.length > 0 && (
              <button
                type="button"
                onClick={() => (menuReplie ? setPlanLectureEtendue : setPlan)(!planVisible)}
                aria-pressed={planVisible}
                className="card hidden shrink-0 items-center gap-2 px-3 text-sm font-bold text-body hover:text-text lg:inline-flex"
              >
                <Icon d="M4 6h16M4 12h10M4 18h16" size={18} />
                {planVisible ? t('hideOutline') : t('showOutline')}
              </button>
            )}
            {sousSection && (
              <div className="min-w-0 flex-1">
                <BarreSequence
                  coursPath={coursPath}
                  sousSection={sousSection}
                  courante={leconId}
                  precedente={precedente}
                  suivante={suivante}
                  couleur={s.jauge}
                />
              </div>
            )}
          </div>

          {/* Plan sur petit écran */}
          {sections.length > 0 && (
            <details className="card lg:hidden">
              <summary className="flex cursor-pointer list-none items-center gap-2 p-4 font-bold text-text [&::-webkit-details-marker]:hidden">
                <Icon d="M4 6h16M4 12h10M4 18h16" size={18} />
                {t('outline')}
              </summary>
              <div className="px-2 pb-3">
                <PlanLateral coursPath={coursPath} sections={sections} courante={leconId} />
              </div>
            </details>
          )}

          <header className="flex flex-wrap items-center gap-4">
            <IconeUnite type={unite?.type} taille="h-14 w-14" icone={26} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="flex flex-wrap items-center gap-2 text-sm font-bold">
                {arbre.data?.matiere && (
                  <span
                    className="rounded-full px-3 py-0.5 text-white"
                    style={{ background: s.jauge }}
                  >
                    {arbre.data.matiere}
                  </span>
                )}
                {sousSection && (
                  <span className="text-muted">
                    {t('unitOf', { n: iUnite + 1, total: sousSection.lecons.length })} ·{' '}
                    {types(unite?.type ?? 'texte')}
                  </span>
                )}
              </p>
              <h1 className="text-[clamp(1.7rem,3.2vw,2.4rem)] leading-tight">{d.titre}</h1>
            </div>
          </header>

          {!studio && d.revision === 'EN_COURS' && (
            <FenetreARevoir href={`${coursPath}/lecons/${leconId}/revision`} />
          )}

          <div className="card overflow-hidden">
            <span aria-hidden="true" className="block h-2.5" style={{ background: s.fond }} />
            <div
              className={
                large
                  ? 'px-2 py-4 text-[1.08rem] sm:px-3 sm:py-5'
                  : 'px-5 py-7 text-[1.08rem] sm:px-10 sm:py-10'
              }
            >
              <RichContent
                doc={d.contenu}
                exercices={d.exercices}
                leconId={d.id}
                coursStudio={studio ? coursPath : undefined}
              />
            </div>
          </div>
          {termine ? (
            <section
              className="card flex flex-wrap items-center gap-5 p-5 sm:p-6"
              style={{ background: '#e8f9ee', borderColor: '#9fe0b6' }}
            >
              <span
                aria-hidden="true"
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-white"
                style={{ background: '#16a34a', boxShadow: '0 4px 0 #0f6b31' }}
              >
                <Icon d={ICON_PATHS.check} size={32} />
              </span>
              <div className="flex min-w-[12rem] flex-1 flex-col">
                <h2 className="text-2xl text-[#0f5130]">{e('lsBravo')}</h2>
                <p
                  role="status"
                  data-testid="lecon-terminee"
                  className="text-lg font-bold text-[#14532d]"
                >
                  {t('done')}
                </p>
                <p className="text-[#1f5136]">{e('lsBravoHint')}</p>
              </div>
            </section>
          ) : (
            <section
              className="card flex flex-wrap items-center gap-5 p-5 sm:p-6"
              style={{ background: '#fff4c2', borderColor: '#f5d76e' }}
            >
              <div className="flex min-w-[12rem] flex-1 flex-col">
                <h2 className="text-2xl text-[#24164a]">{e('lsReady')}</h2>
                <p className="text-[#4a3b1a]">{e('lsReadyHint')}</p>
              </div>
              <Button onClick={() => void envoyer(true)} className="w-full text-lg sm:w-auto">
                <Icon d={ICON_PATHS.check} size={20} />
                {t('markDone')}
              </Button>
            </section>
          )}

          {(precedente || suivante) && (
            <nav aria-label={t('lessonNav')} className="grid gap-4 sm:grid-cols-2">
              {precedente && (
                <Link
                  href={`${coursPath}/lecons/${precedente.id}`}
                  className="card card-hover flex items-center gap-3 p-4"
                >
                  {fleche('back')}
                  <span className="flex min-w-0 flex-col">
                    <span className="text-sm font-bold text-muted">{t('previous')}</span>
                    <span className="font-display text-lg font-semibold text-text">
                      {precedente.titre}
                    </span>
                  </span>
                </Link>
              )}
              {suivante?.verrouillee && (
                <div
                  aria-disabled="true"
                  className="card flex items-center justify-end gap-3 p-4 text-end opacity-70 sm:col-start-2"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="text-sm font-bold text-muted">{r('nextLocked')}</span>
                    <span className="font-display text-lg font-semibold text-text">
                      {suivante.titre}
                    </span>
                  </span>
                </div>
              )}
              {suivante && !suivante.verrouillee && (
                <Link
                  href={`${coursPath}/lecons/${suivante.id}`}
                  className="card card-hover flex items-center justify-end gap-3 p-4 text-end sm:col-start-2"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="text-sm font-bold text-muted">{t('next')}</span>
                    <span className="font-display text-lg font-semibold text-text">
                      {suivante.titre}
                    </span>
                  </span>
                  {fleche('arrow')}
                </Link>
              )}
            </nav>
          )}
        </div>
      </div>
    </article>
  );
}

/** Barre de progression de lecture en haut de l'ecran (decorative : la progression est aussi enregistree). */
function ProgressionLecture() {
  const [ratio, setRatio] = useState(0);
  useEffect(() => {
    let image = 0;
    const maj = () => {
      cancelAnimationFrame(image);
      image = requestAnimationFrame(() => setRatio(ratioDefilement()));
    };
    maj();
    window.addEventListener('scroll', maj, { passive: true });
    window.addEventListener('resize', maj);
    return () => {
      cancelAnimationFrame(image);
      window.removeEventListener('scroll', maj);
      window.removeEventListener('resize', maj);
    };
  }, []);
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-40 h-1">
      <div
        className="h-full origin-left transition-transform duration-150 rtl:origin-right"
        style={{ transform: `scaleX(${ratio})`, background: 'var(--gradient-primary)' }}
      />
    </div>
  );
}

/** Fenêtre qui s'ouvre au centre de l'écran quand l'unité vient de passer « à revoir ». */
function FenetreARevoir({ href }: { href: string }) {
  const r = useTranslations('revision');
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      data-testid="unite-a-revoir"
      aria-labelledby="revoir-titre"
      className="w-[calc(100%_-_2rem)] max-w-md rounded-3xl border border-border bg-surface p-0 text-body shadow-lg"
    >
      <div className="flex flex-col gap-4 p-6 sm:p-7">
        <h2 id="revoir-titre" className="text-xl">
          {r('bannerTitle')}
        </h2>
        <p>{r('bannerBody')}</p>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={() => ref.current?.close()}>
            {r('later')}
          </Button>
          <Link href={href} className="btn btn-primary">
            {r('bannerCta')}
          </Link>
        </div>
      </div>
    </dialog>
  );
}
