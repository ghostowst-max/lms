'use client';

import {
  CSSProperties,
  PointerEvent,
  ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { BarreAnnonce, DefiDuJour, OffreRentree } from './accroches';
import { styleMatiere } from './enfant';
import { Logo } from './logo';
import { LanguagePills } from './language-pills';
import { Link } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth-context';

/**
 * Page d'entrée publique de la plateforme (vitrine) : présentation, matières, fonctionnalités, FAQ.
 * Pas d'inscription : les comptes sont créés par l'établissement ; le seul appel à l'action est
 * « Se connecter » (ou « Mon espace » pour une session déjà ouverte).
 *
 * Animations (toutes coupées si `prefers-reduced-motion`, voir globals.css « accueil ») :
 * apparition au défilement (`data-reveal`), titre mot à mot, parallaxe du héros à la souris,
 * cartes inclinables (`data-tilt`) avec halo qui suit le pointeur, bandeau défilant.
 */

const TITRES: CSSProperties = { fontFamily: 'var(--font-fredoka), system-ui, sans-serif' };
const TEXTE: CSSProperties = { fontFamily: 'var(--font-nunito), system-ui, sans-serif' };
const VIOLET = '#7225e0';
const ENCRE = '#24164a';
const v = (vars: Record<string, string | number>) => vars as CSSProperties;

/* ---------- Icônes dessinées (traits arrondis, 24×24) ---------- */
const ICONES = {
  livre:
    'M4 5.5C4 4.7 4.7 4 5.5 4H10a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 5.5c0-.8-.7-1.5-1.5-1.5H14a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z',
  lecture: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM10 8.6v6.8l5.6-3.4z',
  coche: 'M5 12.5l4.5 4.5L19 7.5',
  ampoule:
    'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z',
  courbe: 'M4 20h16M4 16l5-5 4 3 7-8M16 6h4v4',
  globe:
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3.5 9h17M3.5 15h17M12 3c2.4 2.5 3.5 5.6 3.5 9s-1.1 6.5-3.5 9c-2.4-2.5-3.5-5.6-3.5-9s1.1-6.5 3.5-9z',
  cartable:
    'M6 10a6 6 0 0 1 12 0v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zM9 5V4a3 3 0 0 1 6 0v1M9 14h6v3H9z',
  tableau: 'M3 4h18v11H3zM8 20l4-5 4 5M7 8h6M7 11h4',
  maison:
    'M3 11l9-7 9 7M5 9.5V20h14V9.5M12 17.5s-3-1.8-3-3.6a1.6 1.6 0 0 1 3-.8 1.6 1.6 0 0 1 3 .8c0 1.8-3 3.6-3 3.6z',
  cle: 'M15 3a6 6 0 1 1-4.5 10L4 19.5V21h3v-2h2v-2h2l1-1A6 6 0 0 1 15 3zM16.5 7.5h.01',
  fleche: 'M5 12h14M13 6l6 6-6 6',
  bas: 'M12 5v14M6 13l6 6 6-6',
  plus: 'M12 5v14M5 12h14',
} as const;
type NomIcone = keyof typeof ICONES;

function Ico({
  nom,
  taille = 24,
  epaisseur = 2.2,
  className = '',
}: {
  nom: NomIcone;
  taille?: number;
  epaisseur?: number;
  className?: string;
}) {
  return (
    <svg
      width={taille}
      height={taille}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={epaisseur}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d={ICONES[nom]} />
    </svg>
  );
}

/** Étoile à quatre branches pleine (décor). */
function Etincelle({
  className = '',
  couleur = '#ffd43b',
  style,
}: {
  className?: string;
  couleur?: string;
  style?: CSSProperties;
}) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} style={style}>
      <path
        d="M12 1.5c.7 5.4 3.6 9.1 10.5 10.5-6.9 1.4-9.8 5.1-10.5 10.5C11.3 17.1 8.4 13.4 1.5 12 8.4 10.6 11.3 6.9 12 1.5z"
        fill={couleur}
      />
    </svg>
  );
}

/** Pastille d'icône bicolore : fond doux, forme d'accent, trait foncé. */
function Pastille({ nom, doux, fort }: { nom: NomIcone; doux: string; fort: string }) {
  return (
    <span
      aria-hidden="true"
      className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[22px]"
      style={{ background: doux, color: fort }}
    >
      <span
        className="absolute -bottom-3 -end-3 h-9 w-9 rounded-full opacity-25"
        style={{ background: fort }}
      />
      <Ico nom={nom} taille={30} className="relative" />
    </span>
  );
}

const NIVEAUX = [
  { n: 'CP', bg: '#ff8fd0', ombre: '#c2448f', fonce: '#a3296f' },
  { n: 'CE1', bg: '#ffc433', ombre: '#b26a00', fonce: '#8a5200' },
  { n: 'CE2', bg: '#5fd97e', ombre: '#1d7f37', fonce: '#1d7f37' },
  { n: 'CM1', bg: '#4fd6d1', ombre: '#0b7471', fonce: '#0b7471' },
  { n: 'CM2', bg: '#7db9ff', ombre: '#1f5fb8', fonce: '#1f5fb8' },
  { n: '6e', bg: '#c79bff', ombre: '#7c3aed', fonce: '#5a17b8' },
];

const MATIERES = [
  { style: styleMatiere('FR'), image: '/cours/couverture-mots.webp' },
  { style: styleMatiere('MATH'), image: '/cours/couverture-maths.webp' },
  { style: styleMatiere(null, 'jeux'), image: '/jeux/couverture-evasion-du-manoir.webp' },
] as const;

const FONCTIONS: { icone: NomIcone; doux: string; fort: string }[] = [
  { icone: 'livre', doux: '#f3ebff', fort: '#6a1bd8' },
  { icone: 'lecture', doux: '#e2f7f5', fort: '#0b7471' },
  { icone: 'coche', doux: '#e7f8ec', fort: '#15803d' },
  { icone: 'ampoule', doux: '#fff3c4', fort: '#a16207' },
  { icone: 'courbe', doux: '#ffe9f4', fort: '#be185d' },
  { icone: 'globe', doux: '#e6f0ff', fort: '#1d4ed8' },
];
const PUBLICS: { icone: NomIcone; fort: string; doux: string }[] = [
  { icone: 'cartable', fort: '#7225e0', doux: '#f3ebff' },
  { icone: 'tableau', fort: '#0b7471', doux: '#e2f7f5' },
  { icone: 'maison', fort: '#c2410c', doux: '#fff1e3' },
];

export function Accueil() {
  const t = useTranslations('accueil');
  const { status } = useAuth();
  const connecte = status === 'authenticated';
  const racine = useRef<HTMLDivElement>(null);
  const [defile, setDefile] = useState(false);

  // Apparition au défilement : les blocs `data-reveal` reçoivent `data-vu` en entrant à l'écran.
  // La classe `reveal-actif` n'est posée qu'avec JavaScript (sans JS, tout reste visible).
  useLayoutEffect(() => {
    const r = racine.current;
    if (!r) return;
    r.classList.add('reveal-actif');
    const obs = new IntersectionObserver(
      (entrees) =>
        entrees.forEach((e) => {
          if (e.isIntersecting) {
            (e.target as HTMLElement).dataset['vu'] = '';
            obs.unobserve(e.target);
          }
        }),
      { threshold: 0.15, rootMargin: '0px 0px -40px 0px' },
    );
    r.querySelectorAll('[data-reveal]').forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  // Ombre de l'en-tête une fois la page défilée.
  useEffect(() => {
    const maj = () => setDefile(window.scrollY > 8);
    maj();
    window.addEventListener('scroll', maj, { passive: true });
    return () => window.removeEventListener('scroll', maj);
  }, []);

  // Cartes inclinables + halo qui suit le pointeur (souris uniquement, mouvement non réduit).
  const actif = useRef<HTMLElement | null>(null);
  const bouge = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-tilt]');
    if (actif.current && actif.current !== el) actif.current.style.removeProperty('transform');
    actif.current = el;
    if (!el) return;
    const b = el.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width;
    const y = (e.clientY - b.top) / b.height;
    el.style.setProperty('--mx', `${x * 100}%`);
    el.style.setProperty('--my', `${y * 100}%`);
    const force = Number(el.dataset['tilt'] || 8);
    el.style.transform = `perspective(900px) rotateX(${(0.5 - y) * force}deg) rotateY(${(x - 0.5) * force}deg) translateY(-4px)`;
  };
  const sort = () => {
    actif.current?.style.removeProperty('transform');
    actif.current = null;
  };

  // Parallaxe du héros : variables --px / --py entre -1 et 1.
  const parallaxe = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return;
    const b = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty(
      '--px',
      (((e.clientX - b.left) / b.width) * 2 - 1).toFixed(3),
    );
    e.currentTarget.style.setProperty(
      '--py',
      (((e.clientY - b.top) / b.height) * 2 - 1).toFixed(3),
    );
  };

  const cible = connecte ? '/dashboard' : '/login';
  const libelle = connecte ? t('mySpace') : t('login');

  const matieres = t.raw('subjects.items') as { name: string; text: string; tag: string }[];
  const fonctions = t.raw('features.items') as { t: string; d: string }[];
  const publics = t.raw('audiences.items') as { name: string; points: string[] }[];
  const etapes = t.raw('steps.items') as { t: string; d: string }[];
  const faq = t.raw('faq.items') as { q: string; a: string }[];
  const bandeau = t.raw('marquee') as string[];
  const mots = [t('hero.title1'), t('hero.titleAccent'), t('hero.title2')];

  return (
    <div
      ref={racine}
      onPointerMove={bouge}
      onPointerLeave={sort}
      className="accueil theme-light min-h-dvh overflow-x-clip bg-[#fbf7f0] text-[#3b3155]"
      style={TEXTE}
    >
      <BarreAnnonce />
      {/* ---------- En-tête ---------- */}
      <header
        className={`sticky top-0 z-30 border-b transition-[background-color,box-shadow,border-color] duration-300 ${
          defile
            ? 'border-[#efe6d6] bg-[#fbf7f0]/85 shadow-[0_10px_30px_-18px_rgba(36,22,74,0.45)] backdrop-blur-md'
            : 'border-transparent bg-transparent'
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6">
          <Link
            href="/"
            aria-label={t('home')}
            className="shrink-0 transition-transform hover:-rotate-3 hover:scale-105"
          >
            <Logo size={42} />
          </Link>
          <nav aria-label={t('nav.label')} className="ms-6 hidden lg:block">
            <ul className="flex gap-1 text-[15px] font-bold">
              {(['subjects', 'features', 'how', 'faq'] as const).map((k) => (
                <li key={k}>
                  <a
                    href={`#${k}`}
                    className="accueil-lien relative block rounded-full px-4 py-2 text-[#3b3155] hover:text-[#5a17b8]"
                  >
                    {t(`nav.${k}`)}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="ms-auto flex items-center gap-3">
            <span className="hidden sm:block">
              <LanguagePills />
            </span>
            <Link
              href={cible}
              className="accueil-brille inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-[15px] font-extrabold text-white transition-transform hover:-translate-y-0.5"
              style={{ background: VIOLET, boxShadow: '0 4px 0 #4b1597' }}
            >
              {libelle}
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="outline-none">
        {/* ---------- Héros ---------- */}
        <section className="relative -mt-[69px] pt-[69px]" onPointerMove={parallaxe}>
          <Formes />
          <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pb-20 pt-10 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pb-28 lg:pt-14">
            <div className="flex flex-col items-start gap-6">
              <span
                className="accueil-entree inline-flex items-center gap-2 rounded-full border-2 border-[#efe2c4] bg-white py-1.5 pe-4 ps-2 text-sm font-extrabold text-[#5a17b8] shadow-[0_3px_0_#efe2c4]"
                style={v({ '--i': 0 })}
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#f3ebff]">
                  <Etincelle className="accueil-tourne h-4 w-4" couleur={VIOLET} />
                </span>
                {t('hero.badge')}
              </span>
              <h1
                className="text-[clamp(2.4rem,5.4vw,4.3rem)] font-bold leading-[1.1] tracking-[-0.01em]"
                style={{ ...TITRES, color: ENCRE }}
              >
                {mots.map((m, k) => (
                  <span key={k}>
                    <span className="accueil-mot-cadre">
                      <span
                        className={`accueil-mot ${k === 1 ? 'accueil-surligne' : ''}`}
                        style={v({ '--i': k + 1, color: k === 2 ? VIOLET : ENCRE })}
                      >
                        {m}
                      </span>
                    </span>{' '}
                  </span>
                ))}
              </h1>
              <p
                className="accueil-entree max-w-xl text-[clamp(1.05rem,1.6vw,1.3rem)] leading-relaxed text-[#4a3f63]"
                style={v({ '--i': 4 })}
              >
                {t('hero.text')}
              </p>
              <div className="accueil-entree flex flex-wrap gap-3" style={v({ '--i': 5 })}>
                <a
                  href="#subjects"
                  className="accueil-brille group inline-flex min-h-14 items-center gap-2 rounded-full px-7 text-lg font-extrabold text-white transition-transform hover:-translate-y-0.5"
                  style={{ background: VIOLET, boxShadow: '0 5px 0 #4b1597' }}
                >
                  {t('hero.discover')}
                  <Ico
                    nom="bas"
                    taille={20}
                    epaisseur={2.6}
                    className="transition-transform group-hover:translate-y-1"
                  />
                </a>
                <BoutonJaune href={cible}>{libelle}</BoutonJaune>
              </div>
              <div className="accueil-entree flex flex-col gap-2" style={v({ '--i': 6 })}>
                <p className="text-sm font-extrabold uppercase tracking-wider text-[#6b5f86]">
                  {t('hero.levels')}
                </p>
                <ul className="flex flex-wrap gap-2">
                  {NIVEAUX.map((n, k) => (
                    <li
                      key={n.n}
                      className="accueil-pop rounded-full px-3.5 py-1 text-sm font-extrabold text-white"
                      style={v({ background: n.fonce, '--i': k })}
                    >
                      {n.n}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div
              className="accueil-entree relative mx-auto w-full max-w-[560px]"
              style={v({ '--i': 2 })}
            >
              <span
                aria-hidden="true"
                className="accueil-orbite absolute inset-[-1%] rounded-full border-2 border-dashed border-[#d9c7ff]"
              >
                <span className="absolute -top-2 start-1/2 h-4 w-4 rounded-full bg-[#ff7ac6]" />
                <span className="absolute -bottom-1.5 start-[30%] h-3 w-3 rounded-full bg-[#1fc7c1]" />
                <span className="absolute -start-1.5 top-[45%] h-3 w-3 rounded-full bg-[#ffd43b]" />
              </span>
              <span
                aria-hidden="true"
                className="accueil-para absolute end-[4%] top-[2%]"
                style={v({ '--f': 26 })}
              >
                <Etincelle className="accueil-scintille h-10 w-10" />
              </span>
              <span
                aria-hidden="true"
                className="accueil-para absolute bottom-[20%] start-0"
                style={v({ '--f': -22 })}
              >
                <Etincelle
                  className="accueil-scintille h-7 w-7"
                  couleur="#9b4dff"
                  style={{ animationDelay: '1.2s' }}
                />
              </span>
              <span
                className="accueil-para relative block drop-shadow-[0_26px_26px_rgba(36,22,74,0.16)]"
                style={v({ '--f': 8 })}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/accueil-eleve.webp"
                  alt={t('heroAlt')}
                  width={1000}
                  height={796}
                  className="block h-auto w-full"
                />
              </span>
              <Bulle
                pos="-start-6 top-[6%]"
                anim="accueil-flotte"
                icone="coche"
                fond="#16a34a"
                f={22}
              >
                {t('floats.exercise')}
              </Bulle>
              <Bulle
                pos="-end-6 top-[44%]"
                anim="accueil-flotte-2"
                icone="livre"
                fond={VIOLET}
                f={-18}
              >
                {t('floats.book')}
              </Bulle>
              <Bulle
                pos="-bottom-5 start-[8%]"
                anim="accueil-flotte-3"
                icone="courbe"
                fond="#d97706"
                f={14}
              >
                {t('floats.progress')}
              </Bulle>
            </div>
          </div>
        </section>

        {/* ---------- Bandeau défilant (décoratif : les mêmes idées sont écrites plus bas) ---------- */}
        <div
          aria-hidden="true"
          dir="ltr"
          className="relative z-10 -my-3 -rotate-[1.5deg] overflow-hidden border-y-4 border-[#24164a] bg-[#ffd43b] py-3"
        >
          <div className="accueil-defile flex w-max">
            {[0, 1].map((copie) => (
              <span key={copie} className="flex shrink-0 items-center">
                {[...bandeau, ...bandeau].map((m, k) => (
                  <span
                    key={k}
                    className="flex items-center gap-6 px-6 text-2xl font-bold text-[#24164a]"
                    style={TITRES}
                  >
                    {m}
                    <Etincelle
                      className="h-6 w-6"
                      couleur={[VIOLET, '#ff4fa8', '#0b7471'][k % 3]}
                    />
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>

        {/* ---------- Niveaux ---------- */}
        <section className="bg-white pb-16 pt-24" aria-labelledby="titre-niveaux">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <EnTete id="titre-niveaux" kicker={t('levels.kicker')} titre={t('levels.title')}>
              {t('levels.text')}
            </EnTete>
            <ul className="mt-12 grid grid-cols-3 gap-4 sm:grid-cols-6 sm:gap-5">
              {NIVEAUX.map((n, i) => (
                <li
                  key={n.n}
                  data-reveal
                  data-tilt="16"
                  className="accueil-carte relative flex aspect-square flex-col items-center justify-center gap-1 overflow-hidden rounded-[30px] text-[#24164a]"
                  style={v({
                    background: n.bg,
                    boxShadow: `0 7px 0 ${n.ombre}`,
                    '--d': `${i * 80}ms`,
                  })}
                >
                  <span
                    aria-hidden="true"
                    className="absolute -end-5 -top-5 h-16 w-16 rounded-full bg-white/30"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-6 -start-4 h-14 w-14 rounded-full bg-black/5"
                  />
                  <span
                    className="relative text-[clamp(1.6rem,3.4vw,2.6rem)] font-bold"
                    style={TITRES}
                  >
                    {n.n}
                  </span>
                  <span className="relative rounded-full bg-white/70 px-2.5 py-0.5 text-xs font-extrabold sm:text-sm">
                    {t('levels.age', { age: i + 6 })}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ---------- Matières ---------- */}
        <section id="subjects" className="scroll-mt-20 bg-white pb-24 pt-6">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <EnTete kicker={t('subjects.kicker')} titre={t('subjects.title')}>
              {t('subjects.text')}
            </EnTete>
            <ul className="mt-12 grid gap-7 md:grid-cols-3">
              {matieres.map((m, i) => {
                const { style, image } = MATIERES[i] ?? MATIERES[0];
                return (
                  <li
                    key={m.name}
                    data-reveal
                    data-tilt="7"
                    className="accueil-carte group flex flex-col overflow-hidden rounded-[30px] border-2 border-[#efe6d6] bg-white shadow-[0_7px_0_#efe2c4]"
                    style={v({ '--d': `${i * 120}ms` })}
                  >
                    <span
                      className="relative block aspect-[2/1] overflow-hidden"
                      style={{ background: style.fond }}
                    >
                      <Image
                        src={image}
                        alt=""
                        fill
                        unoptimized
                        className="object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
                      />
                    </span>
                    <div className="flex flex-1 flex-col gap-3 p-6">
                      <span
                        className="w-fit rounded-full px-3 py-0.5 text-sm font-extrabold text-white"
                        style={{ background: style.jauge }}
                      >
                        {m.tag}
                      </span>
                      <h3 className="text-2xl font-semibold" style={{ ...TITRES, color: ENCRE }}>
                        {m.name}
                      </h3>
                      <p className="text-[1.05rem] leading-relaxed">{m.text}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* ---------- Fonctionnalités ---------- */}
        <section id="features" className="relative scroll-mt-20 bg-[#fbf7f0]">
          <Vague couleur="#ffffff" />
          <Grille />
          <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6">
            <EnTete kicker={t('features.kicker')} titre={t('features.title')}>
              {t('features.text')}
            </EnTete>
            <ul className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {fonctions.map((f, i) => {
                const c = FONCTIONS[i % FONCTIONS.length]!;
                return (
                  <li
                    key={f.t}
                    data-reveal
                    data-tilt="6"
                    className="accueil-carte accueil-halo group relative flex flex-col gap-4 overflow-hidden rounded-[28px] border-2 border-[#efe6d6] bg-white p-7 shadow-[0_6px_0_#efe2c4]"
                    style={v({ '--d': `${(i % 3) * 110}ms`, '--halo': c.doux })}
                  >
                    <span className="relative w-fit transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
                      <Pastille nom={c.icone} doux={c.doux} fort={c.fort} />
                    </span>
                    <h3
                      className="relative text-xl font-semibold"
                      style={{ ...TITRES, color: ENCRE }}
                    >
                      {f.t}
                    </h3>
                    <p className="relative leading-relaxed">{f.d}</p>
                    <span
                      aria-hidden="true"
                      className="relative mt-auto block h-1.5 w-12 rounded-full transition-[width] duration-500 group-hover:w-24"
                      style={{ background: c.fort }}
                    />
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* ---------- Pour qui ---------- */}
        <section className="relative bg-[#fbf7f0] pb-24" aria-labelledby="titre-publics">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <EnTete
              id="titre-publics"
              kicker={t('audiences.kicker')}
              titre={t('audiences.title')}
            />
            <ul className="mt-14 grid gap-6 lg:grid-cols-3">
              {publics.map((p, i) => {
                const c = PUBLICS[i % PUBLICS.length]!;
                return (
                  <li
                    key={p.name}
                    data-reveal
                    data-tilt="5"
                    className="accueil-carte relative flex flex-col gap-5 overflow-hidden rounded-[30px] p-7"
                    style={v({
                      background: c.doux,
                      boxShadow: `inset 0 0 0 2px ${c.fort}22, 0 7px 0 ${c.fort}33`,
                      '--d': `${i * 120}ms`,
                    })}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute -end-10 -top-10 h-36 w-36 rounded-full opacity-10"
                      style={{ background: c.fort }}
                    />
                    <span className="relative flex items-center gap-4">
                      <span
                        aria-hidden="true"
                        className="flex h-14 w-14 items-center justify-center rounded-[18px] text-white"
                        style={{ background: c.fort, boxShadow: '0 4px 0 rgba(0,0,0,0.22)' }}
                      >
                        <Ico nom={c.icone} taille={28} />
                      </span>
                      <h3 className="text-2xl font-semibold" style={{ ...TITRES, color: ENCRE }}>
                        {p.name}
                      </h3>
                    </span>
                    <ul className="relative flex flex-col gap-3">
                      {p.points.map((pt) => (
                        <li key={pt} className="flex gap-3 text-[1.05rem] leading-snug">
                          <span
                            aria-hidden="true"
                            className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white"
                            style={{ color: c.fort, boxShadow: `inset 0 0 0 2px ${c.fort}` }}
                          >
                            <Ico nom="coche" taille={14} epaisseur={3} />
                          </span>
                          {pt}
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* ---------- Comment ça marche ---------- */}
        <section id="how" className="scroll-mt-20 bg-white py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <EnTete kicker={t('steps.kicker')} titre={t('steps.title')} />
            <ol data-reveal className="accueil-etapes relative mt-14 grid gap-10 md:grid-cols-3">
              <span
                aria-hidden="true"
                className="accueil-trait absolute inset-x-[16%] top-9 hidden h-1 rounded-full md:block"
              />
              {etapes.map((e, i) => (
                <li
                  key={e.t}
                  className="accueil-etape relative flex flex-col items-center gap-3 text-center"
                  style={v({ '--d': `${300 + i * 250}ms` })}
                >
                  <span
                    aria-hidden="true"
                    className="flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full text-3xl font-bold text-white"
                    style={{
                      ...TITRES,
                      background: [VIOLET, '#0b7471', '#b45309'][i % 3],
                      boxShadow: '0 5px 0 rgba(0,0,0,0.22), 0 0 0 8px #ffffff',
                    }}
                  >
                    {i + 1}
                  </span>
                  <h3 className="text-xl font-semibold" style={{ ...TITRES, color: ENCRE }}>
                    {e.t}
                  </h3>
                  <p className="max-w-xs leading-relaxed">{e.d}</p>
                </li>
              ))}
            </ol>
            <p
              data-reveal
              className="mx-auto mt-12 flex max-w-2xl items-center gap-4 rounded-[24px] border-2 border-[#f5d76e] bg-[#fff6c7] px-5 py-4 font-bold text-[#4a3b1a] shadow-[0_5px_0_#ecd27a]"
            >
              <span
                aria-hidden="true"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#ffd43b] text-[#5c3d00]"
              >
                <Ico nom="cle" taille={22} />
              </span>
              {t('steps.note')}
            </p>
          </div>
        </section>

        {/* ---------- FAQ ---------- */}
        <section id="faq" className="scroll-mt-20 bg-[#fbf7f0] py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <EnTete kicker={t('faq.kicker')} titre={t('faq.title')} />
            <div className="mt-12 flex flex-col gap-4">
              {faq.map((f, i) => (
                <details
                  key={f.q}
                  data-reveal
                  style={v({ '--d': `${i * 80}ms` })}
                  className="group rounded-[24px] border-2 border-[#efe6d6] bg-white shadow-[0_4px_0_#efe2c4] transition-colors open:border-[#c79bff] open:shadow-[0_4px_0_#d9c7ff]"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 text-lg font-extrabold text-[#24164a] [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span
                      aria-hidden="true"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f3ebff] text-[#5a17b8] transition-[transform,background-color,color] duration-300 group-open:rotate-[135deg] group-open:bg-[#7225e0] group-open:text-white"
                    >
                      <Ico nom="plus" taille={18} epaisseur={2.8} />
                    </span>
                  </summary>
                  <p className="accueil-reponse px-6 pb-5 leading-relaxed">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- Appel final ---------- */}
        <section className="bg-[#fbf7f0] px-4 pb-24 sm:px-6">
          <div
            data-reveal
            className="accueil-cta relative mx-auto flex max-w-6xl flex-col items-center gap-5 overflow-hidden rounded-[40px] px-6 py-16 text-center text-white"
          >
            <span
              aria-hidden="true"
              className="accueil-blob absolute -end-16 -top-20 h-64 w-64 opacity-50"
              style={v({ '--blob': '#ff7ac6' })}
            />
            <span
              aria-hidden="true"
              className="accueil-blob absolute -bottom-24 -start-16 h-64 w-64 opacity-60"
              style={v({ '--blob': '#ffd43b', animationDelay: '-4s' })}
            />
            <Etincelle
              className="accueil-scintille absolute start-[12%] top-[22%] h-8 w-8"
              couleur="#ffffff"
            />
            <Etincelle
              className="accueil-scintille absolute bottom-[20%] end-[14%] h-6 w-6"
              style={{ animationDelay: '1s' }}
            />
            <h2
              className="relative text-[clamp(2rem,4vw,3.2rem)] font-bold leading-tight !text-white"
              style={TITRES}
            >
              {t('cta.title')}
            </h2>
            <p className="relative max-w-xl text-lg text-white/90">{t('cta.text')}</p>
            <span className="relative">
              <BoutonJaune href={cible}>{libelle}</BoutonJaune>
            </span>
          </div>
        </section>
      </main>

      {/* ---------- Pied de page ---------- */}
      <footer className="relative overflow-hidden bg-[#24164a] text-[#d9d0f0]">
        <span
          aria-hidden="true"
          className="absolute -end-20 -top-24 h-64 w-64 rounded-full bg-[#7225e0] opacity-30 blur-3xl"
        />
        <div className="relative mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-2">
            <Link href="/" aria-label={t('home')} className="w-fit shrink-0 rounded-xl">
              <Logo size={38} fond="sombre" />
            </Link>
            <p className="max-w-sm text-sm">{t('footer.tagline')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
            <span className="sm:hidden">
              <LanguagePills compact />
            </span>
            <span>{t('footer.privacy')}</span>
            <span>{t('footer.terms')}</span>
            <span>© {new Date().getFullYear()} Education Time</span>
          </div>
        </div>
      </footer>
      <OffreRentree cible={cible} libelle={libelle} />
      <DefiDuJour cible={cible} />
    </div>
  );
}

function BoutonJaune({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="accueil-brille group inline-flex min-h-14 items-center gap-2 rounded-full bg-[#ffd43b] px-7 text-lg font-extrabold text-[#24164a] transition-transform hover:-translate-y-0.5"
      style={{ boxShadow: '0 5px 0 #d9a900' }}
    >
      {children}
      <Ico
        nom="fleche"
        taille={20}
        epaisseur={2.6}
        className="transition-transform group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1"
      />
    </Link>
  );
}

function EnTete({
  id,
  kicker,
  titre,
  children,
}: {
  id?: string;
  kicker: string;
  titre: string;
  children?: ReactNode;
}) {
  return (
    <div data-reveal className="mx-auto flex max-w-3xl flex-col items-center gap-3 text-center">
      <span className="inline-flex items-center gap-2 rounded-full bg-[#f3ebff] px-4 py-1 text-sm font-extrabold uppercase tracking-wider text-[#5a17b8]">
        <Etincelle className="h-3.5 w-3.5" couleur={VIOLET} />
        {kicker}
      </span>
      <h2
        id={id}
        className="accueil-titre text-[clamp(1.9rem,3.6vw,2.8rem)] font-bold leading-tight"
        style={{ ...TITRES, color: ENCRE }}
      >
        {titre}
      </h2>
      {children && <p className="text-lg leading-relaxed text-[#4a3f63]">{children}</p>}
    </div>
  );
}

/** Petite carte flottante autour de l'illustration (décorative) : parallaxe + flottement. */
function Bulle({
  pos,
  anim,
  icone,
  fond,
  f,
  children,
}: {
  pos: string;
  anim: string;
  icone: NomIcone;
  fond: string;
  f: number;
  children: ReactNode;
}) {
  return (
    <span
      aria-hidden="true"
      className={`accueil-para absolute hidden sm:block ${pos}`}
      style={v({ '--f': f })}
    >
      <span
        className={`flex items-center gap-2.5 rounded-2xl border-2 border-[#efe6d6] bg-white/95 py-2 pe-4 ps-2 text-[15px] font-extrabold text-[#24164a] shadow-[0_6px_0_#efe2c4,0_18px_30px_-12px_rgba(36,22,74,0.3)] backdrop-blur ${anim}`}
      >
        <span
          className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
          style={{ background: fond }}
        >
          <Ico nom={icone} taille={20} epaisseur={2.6} />
        </span>
        {children}
      </span>
    </span>
  );
}

function Vague({ couleur }: { couleur: string }) {
  return (
    <svg
      viewBox="0 0 1440 80"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="relative block h-[50px] w-full rotate-180 sm:h-[80px]"
    >
      <path
        d="M0 40c120-30 240-30 360 0s240 30 360 0 240-30 360 0 240 30 360 0v40H0z"
        fill={couleur}
      />
    </svg>
  );
}

/** Quadrillage de cahier, très léger, derrière les fonctionnalités. */
function Grille() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      style={{
        backgroundImage:
          'linear-gradient(rgba(114,37,224,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(114,37,224,0.06) 1px, transparent 1px)',
        backgroundSize: '32px 32px',
        maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 75%)',
        WebkitMaskImage: 'radial-gradient(ellipse at center, black 30%, transparent 75%)',
      }}
    />
  );
}

/** Formes décoratives du fond du héros (parallaxe). */
function Formes() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <span
        className="accueil-para absolute -start-16 top-24 h-56 w-56 rounded-full bg-[#ffe1f1]"
        style={v({ '--f': 20 })}
      />
      <span
        className="accueil-para absolute -end-24 bottom-0 h-72 w-72 rounded-full bg-[#dcf6f3]"
        style={v({ '--f': -16 })}
      />
      <span
        className="accueil-para absolute start-[46%] top-28 h-7 w-7 rotate-12 rounded-lg bg-[#7ef0d6]"
        style={v({ '--f': 30 })}
      />
      <span
        className="accueil-para absolute bottom-24 start-[48%] h-4 w-4 rounded-full bg-[#ffd43b]"
        style={v({ '--f': -26 })}
      />
      <svg
        viewBox="0 0 120 30"
        className="accueil-para absolute bottom-20 start-[4%] w-28"
        style={v({ '--f': 18 })}
      >
        <path
          className="accueil-gribouille"
          d="M5 15c10-14 20 14 30 0s20 14 30 0 20 14 30 0 10 7 20 0"
          stroke="#ff7ac6"
          strokeWidth="6"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
      <span className="accueil-para absolute end-[6%] top-24" style={v({ '--f': -24 })}>
        <svg viewBox="0 0 60 60" className="accueil-tourne w-10">
          <circle
            cx="30"
            cy="30"
            r="22"
            stroke="#9b4dff"
            strokeWidth="5"
            strokeDasharray="8 9"
            fill="none"
          />
        </svg>
      </span>
    </span>
  );
}
