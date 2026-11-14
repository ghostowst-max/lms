import { createHash } from 'crypto';
import type { ParametreVariante } from '@lms/shared';

/** PRNG déterministe (mulberry32) initialisé par un hachage de la graine. */
function prng(seed: string): () => number {
  let a = createHash('sha256').update(seed).digest().readUInt32LE(0);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Valeurs des paramètres pour une graine (élève + version + tentative) : reproductibles. */
export function genererValeurs(
  parametres: ParametreVariante[],
  seed: string,
): Record<string, number> {
  const rnd = prng(seed);
  const out: Record<string, number> = {};
  for (const p of parametres) {
    out[p.nom] = p.entier
      ? p.min + Math.floor(rnd() * (Math.floor(p.max) - Math.ceil(p.min) + 1))
      : Math.round((p.min + rnd() * (p.max - p.min)) * 100) / 100;
    if (p.entier)
      out[p.nom] = Math.max(Math.ceil(p.min), Math.min(Math.floor(p.max), out[p.nom] as number));
  }
  return out;
}

const litteral = (v: number): string => (v < 0 ? `(${v})` : String(v));

/** Remplace `{nom}` dans toutes les chaînes d'une valeur JSON (récursif). */
export function substituer<T>(valeur: T, valeurs: Record<string, number>): T {
  if (Object.keys(valeurs).length === 0) return valeur;
  const rec = (v: unknown): unknown => {
    if (typeof v === 'string') {
      return v.replace(/\{([a-z][a-z0-9]{0,9})\}/g, (m, nom: string) =>
        nom in valeurs ? litteral(valeurs[nom] as number) : m,
      );
    }
    if (Array.isArray(v)) return v.map(rec);
    if (v && typeof v === 'object') {
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, rec(x)]));
    }
    return v;
  };
  return rec(valeur) as T;
}

/** Mélange déterministe (Fisher-Yates) : l'ordre affiché ne dépend que de la graine. */
export function melanger<T>(liste: readonly T[], seed: string): T[] {
  const rnd = prng(`melange:${seed}`);
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j] as T, a[i] as T];
  }
  return a;
}
