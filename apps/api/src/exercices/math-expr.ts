/**
 * Évaluateur d'expressions mathématiques (sans eval) pour la correction des exercices de
 * formules. Grammaire : + - * / ^, parenthèses, fonctions usuelles, constantes pi et e,
 * multiplication implicite (2x, 3(x+1)), virgule décimale.
 */

const MAX_LENGTH = 200;
const MAX_DEPTH = 40;

const FUNCTIONS: Record<string, (v: number) => number> = {
  sqrt: Math.sqrt,
  abs: Math.abs,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  ln: Math.log,
  log: Math.log10,
  exp: Math.exp,
};
const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E };

type Token =
  | { k: 'num'; v: number }
  | { k: 'id'; v: string }
  | { k: 'op'; v: '+' | '-' | '*' | '/' | '^' | '(' | ')' };

export type Node =
  | { t: 'num'; v: number }
  | { t: 'var'; name: string }
  | { t: 'neg'; a: Node }
  | { t: 'bin'; op: '+' | '-' | '*' | '/' | '^'; a: Node; b: Node }
  | { t: 'fn'; name: string; a: Node };

export class ExpressionError extends Error {}

function tokenize(src: string): Token[] {
  const s = src
    .replace(/[×·]/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–]/g, '-')
    .replace(/,/g, '.')
    .toLowerCase();
  const out: Token[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s.charAt(i);
    if (/\s/.test(c)) {
      i++;
    } else if (/[0-9.]/.test(c)) {
      const m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
      if (!m) throw new ExpressionError('nombre invalide');
      const v = Number(m[0]);
      if (!Number.isFinite(v)) throw new ExpressionError('nombre invalide');
      out.push({ k: 'num', v });
      i += m[0].length;
    } else if (/[a-z]/.test(c)) {
      const m = /^[a-z]+/.exec(s.slice(i));
      const word = m ? m[0] : c;
      // Un mot inconnu est découpé en variables d'une lettre (« xy » = x*y).
      if (word in FUNCTIONS || word in CONSTANTS) {
        out.push({ k: 'id', v: word });
      } else {
        for (const ch of word) out.push({ k: 'id', v: ch });
      }
      i += word.length;
    } else if ('+-*/^()'.includes(c)) {
      out.push({ k: 'op', v: c as '+' | '-' | '*' | '/' | '^' | '(' | ')' });
      i++;
    } else {
      throw new ExpressionError(`caractère inattendu « ${c} »`);
    }
  }
  return out;
}

export function parse(src: string): Node {
  if (src.length > MAX_LENGTH) throw new ExpressionError('expression trop longue');
  const tokens = tokenize(src);
  let pos = 0;
  const peek = (): Token | undefined => tokens[pos];
  const isOp = (t: Token | undefined, v: string): boolean => t?.k === 'op' && t.v === v;

  // expr := term (('+'|'-') term)*
  function expr(depth: number): Node {
    if (depth > MAX_DEPTH) throw new ExpressionError('expression trop imbriquée');
    let left = term(depth);
    for (;;) {
      const t = peek();
      if (t?.k === 'op' && (t.v === '+' || t.v === '-')) {
        pos++;
        left = { t: 'bin', op: t.v, a: left, b: term(depth) };
      } else return left;
    }
  }
  // term := unary (('*'|'/'|implicite) unary)*
  function term(depth: number): Node {
    let left = unary(depth);
    for (;;) {
      const t = peek();
      if (t?.k === 'op' && (t.v === '*' || t.v === '/')) {
        pos++;
        left = { t: 'bin', op: t.v, a: left, b: unary(depth) };
      } else if (t && (t.k === 'num' || t.k === 'id' || isOp(t, '('))) {
        left = { t: 'bin', op: '*', a: left, b: unary(depth) }; // multiplication implicite
      } else return left;
    }
  }
  // unary := '-' unary | '+' unary | power
  function unary(depth: number): Node {
    if (isOp(peek(), '-')) {
      pos++;
      return { t: 'neg', a: unary(depth + 1) };
    }
    if (isOp(peek(), '+')) {
      pos++;
      return unary(depth + 1);
    }
    return power(depth);
  }
  // power := atom ('^' unary)?   (associative à droite, -x^2 = -(x^2))
  function power(depth: number): Node {
    const base = atom(depth);
    if (isOp(peek(), '^')) {
      pos++;
      return { t: 'bin', op: '^', a: base, b: unary(depth + 1) };
    }
    return base;
  }
  function atom(depth: number): Node {
    const t = peek();
    if (!t) throw new ExpressionError('expression incomplète');
    pos++;
    if (t.k === 'num') return { t: 'num', v: t.v };
    if (t.k === 'id') {
      if (t.v in FUNCTIONS) {
        if (!isOp(peek(), '(')) throw new ExpressionError(`« ${t.v} » attend des parenthèses`);
        pos++;
        const a = expr(depth + 1);
        if (!isOp(peek(), ')')) throw new ExpressionError('parenthèse fermante manquante');
        pos++;
        return { t: 'fn', name: t.v, a };
      }
      if (t.v in CONSTANTS) return { t: 'num', v: CONSTANTS[t.v] as number };
      return { t: 'var', name: t.v };
    }
    if (t.v === '(') {
      const a = expr(depth + 1);
      if (!isOp(peek(), ')')) throw new ExpressionError('parenthèse fermante manquante');
      pos++;
      return a;
    }
    throw new ExpressionError(`symbole inattendu « ${t.v} »`);
  }

  const ast = expr(0);
  if (pos < tokens.length) throw new ExpressionError('expression invalide');
  return ast;
}

export function evaluate(n: Node, vars: Record<string, number>): number {
  switch (n.t) {
    case 'num':
      return n.v;
    case 'var': {
      const v = vars[n.name];
      if (v === undefined) throw new ExpressionError(`variable inconnue « ${n.name} »`);
      return v;
    }
    case 'neg':
      return -evaluate(n.a, vars);
    case 'fn':
      return (FUNCTIONS[n.name] as (v: number) => number)(evaluate(n.a, vars));
    case 'bin': {
      const a = evaluate(n.a, vars);
      const b = evaluate(n.b, vars);
      switch (n.op) {
        case '+':
          return a + b;
        case '-':
          return a - b;
        case '*':
          return a * b;
        case '/':
          return a / b;
        case '^':
          return Math.pow(a, b);
      }
    }
  }
}

function collectVars(n: Node, into: Set<string>): void {
  if (n.t === 'var') into.add(n.name);
  else if (n.t === 'neg' || n.t === 'fn') collectVars(n.a, into);
  else if (n.t === 'bin') {
    collectVars(n.a, into);
    collectVars(n.b, into);
  }
}

/** Points d'évaluation fixes (déterministes), choisis pour éviter 0 et les valeurs symétriques. */
const SAMPLES = [0.7, 1.3, 2.1, -0.9, 3.4, -2.6, 0.31, 5.2, -4.1, 1.77];

const close = (a: number, b: number, tol: number): boolean =>
  Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));

/**
 * Deux expressions sont jugées équivalentes si elles donnent la même valeur (à `tol` près)
 * en au moins 5 points communs où elles sont définies. Test numérique, pas symbolique :
 * « 2x+2 » et « 2(x+1) » sont équivalents, « x^2-1 » et « (x-1)(x+1) » aussi.
 */
export function equivalent(a: string, b: string, variables: string[], tol: number): boolean {
  const na = parse(a);
  const nb = parse(b);
  const used = new Set<string>();
  collectVars(na, used);
  collectVars(nb, used);
  for (const v of used) if (!variables.includes(v)) return false; // variable non autorisée
  const names = variables.length ? variables : [];
  let valid = 0;
  for (let i = 0; i < SAMPLES.length; i++) {
    const vars: Record<string, number> = {};
    names.forEach((name, j) => {
      vars[name] = SAMPLES[(i + j * 3) % SAMPLES.length] as number;
    });
    const va = evaluate(na, vars);
    const vb = evaluate(nb, vars);
    const fa = Number.isFinite(va);
    const fb = Number.isFinite(vb);
    if (!fa && !fb) continue;
    if (fa !== fb) return false;
    if (!close(va, vb, tol)) return false;
    valid++;
    if (names.length === 0) return true; // constante : un point suffit
  }
  return valid >= 5;
}

/** Valeur d'une expression sans variable (mode VALEUR). */
export function valueOf(src: string): number {
  return evaluate(parse(src), {});
}

export function closeEnough(a: number, b: number, tol: number): boolean {
  return close(a, b, tol);
}
