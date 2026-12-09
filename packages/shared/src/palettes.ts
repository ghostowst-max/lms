import { z } from 'zod';

/**
 * Palettes de couleurs des modèles d'exercices et de jeux. Les modèles HTML ont leurs couleurs
 * écrites en dur (#rrggbb, rgb()) : une palette REMPLACE ces couleurs par des couleurs choisies,
 * famille de teintes par famille de teintes. Les neutres (blanc, gris, noir) ne changent pas, ni
 * le rouge et le vert qui portent le sens « faux » et « juste » (sauf palette Forêt/Ardoise).
 */
export const PALETTES = [
  'original',
  'ocean',
  'foret',
  'coucher',
  'lavande',
  'bonbon',
  'menthe',
  'ardoise',
] as const;
export const paletteSchema = z.enum(PALETTES);
export type PaletteId = z.infer<typeof paletteSchema>;

type Bande = 'orange' | 'jaune' | 'cyan' | 'bleu' | 'violet' | 'rose';

interface DefinitionPalette {
  /** Quatre couleurs représentatives (pastille du sélecteur). */
  apercu: readonly [string, string, string, string];
  /** Teinte (0-360) de remplacement de chaque famille. */
  teintes: Partial<Record<Bande, number>>;
  /** Facteur de saturation (1 = inchangé) et décalage de clarté. */
  saturation: number;
  clarte: number;
}

export const DEFINITIONS_PALETTE: Record<PaletteId, DefinitionPalette> = {
  original: {
    apercu: ['#7048e8', '#ff6b9d', '#ffd43b', '#2f9e44'],
    teintes: {},
    saturation: 1,
    clarte: 0,
  },
  ocean: {
    apercu: ['#0b4f8a', '#1c9ad6', '#3cc7c2', '#f2c46d'],
    teintes: { orange: 38, jaune: 46, cyan: 180, bleu: 207, violet: 222, rose: 192 },
    saturation: 0.95,
    clarte: 0,
  },
  foret: {
    apercu: ['#1f6b3a', '#6bb04a', '#c9a227', '#b5651d'],
    teintes: { orange: 30, jaune: 52, cyan: 150, bleu: 160, violet: 105, rose: 18 },
    saturation: 0.85,
    clarte: -0.02,
  },
  coucher: {
    apercu: ['#d9480f', '#ff7a45', '#f59fb4', '#7b2d8e'],
    teintes: { orange: 18, jaune: 38, cyan: 330, bleu: 285, violet: 305, rose: 350 },
    saturation: 1,
    clarte: 0,
  },
  lavande: {
    apercu: ['#6741d9', '#9775fa', '#d0bfff', '#f783ac'],
    teintes: { orange: 335, jaune: 290, cyan: 245, bleu: 258, violet: 270, rose: 310 },
    saturation: 0.8,
    clarte: 0.03,
  },
  bonbon: {
    apercu: ['#ff8fab', '#ffc2d1', '#9ee6cf', '#a5d8ff'],
    teintes: { orange: 345, jaune: 48, cyan: 165, bleu: 205, violet: 275, rose: 330 },
    saturation: 0.8,
    clarte: 0.08,
  },
  menthe: {
    apercu: ['#0ca678', '#38d9a9', '#66d9e8', '#ffe066'],
    teintes: { orange: 40, jaune: 52, cyan: 172, bleu: 188, violet: 205, rose: 165 },
    saturation: 0.95,
    clarte: 0.02,
  },
  ardoise: {
    apercu: ['#364a63', '#5c7391', '#9fb3c8', '#e8a33d'],
    teintes: { cyan: 215, bleu: 215, violet: 215, rose: 215 },
    saturation: 0.4,
    clarte: 0,
  },
};

/** Familles de teintes d'origine : [début, fin[ en degrés. Rouge et vert sont conservés. */
const BANDES: readonly [Bande, number, number][] = [
  ['orange', 15, 40],
  ['jaune', 40, 65],
  ['cyan', 160, 200],
  ['bleu', 200, 260],
  ['violet', 260, 300],
  ['rose', 300, 345],
];

function rgbEnHsl(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  let h: number;
  if (max === rn) h = ((gn - bn) / d + 6) % 6;
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h * 60, s, l];
}

function hslEnRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x];
  return [r, g, b].map((v) => Math.round((v + m) * 255)) as [number, number, number];
}

const borne = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));

/** Couleur d'origine -> couleur de la palette. */
export function recolorer(
  rgb: readonly [number, number, number],
  palette: PaletteId,
): [number, number, number] {
  const def = DEFINITIONS_PALETTE[palette];
  const [h, s, l] = rgbEnHsl(...rgb);
  if (s < 0.1 || l > 0.96 || l < 0.06) return [...rgb];
  const bande = BANDES.find(([, a, b]) => h >= a && h < b);
  let teinte = h;
  let sat = s;
  if (bande) {
    const cible = def.teintes[bande[0]];
    if (cible !== undefined) {
      const centre = (bande[1] + bande[2]) / 2;
      teinte = (cible + (h - centre) * 0.4 + 360) % 360;
      sat = s * def.saturation;
    }
  } else if (palette === 'ardoise' || palette === 'bonbon') {
    sat = s * (palette === 'ardoise' ? 0.7 : 0.85); // rouge et vert : conservés mais adoucis
  }
  return hslEnRgb(teinte, borne(sat), borne(l + def.clarte, 0.04, 0.97));
}

const hex2 = (n: number) => n.toString(16).padStart(2, '0');

/** Remplace les couleurs #rrggbb et rgb()/rgba() d'un document HTML par celles de la palette. */
export function appliquerPaletteHtml(html: string, palette: PaletteId | undefined): string {
  if (!palette || palette === 'original') return html;
  return html
    .replace(/#([0-9a-fA-F]{6})\b/g, (_m, h: string) => {
      const [r, g, b] = recolorer(
        [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)],
        palette,
      );
      return `#${hex2(r)}${hex2(g)}${hex2(b)}`;
    })
    .replace(
      /rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/g,
      (m, r: string, g: string, b: string) => {
        const [nr, ng, nb] = recolorer([Number(r), Number(g), Number(b)], palette);
        return m.replace(/\(.*/, `(${nr},${ng},${nb}`);
      },
    );
}
