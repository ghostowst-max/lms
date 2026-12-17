/**
 * Pont entre une activité HTML (iframe `sandbox="allow-scripts"`, origine opaque) et
 * l'application. Le script est injecté en tête du document de l'activité ; il ne fait que
 * `parent.postMessage` (aucun accès à la session) :
 *  - remplace `localStorage` (indisponible en origine opaque) par une mémoire initialisée avec
 *    les réponses déjà enregistrées : les livres interactifs y gardent l'état de leurs zones
 *    (clés `lv-…`), chaque écriture est transmise au parent (`{lms:1, type:'etat'}`) ;
 *  - observe les pages d'exercices (boutons `.opt`, « Vérifier », « Je valide », Entrée) et
 *    transmet chaque réponse avec son résultat, lu dans les signaux visuels de la page
 *    (`{lms:1, type:'tentative', q, r, ok}`), ainsi que le score final.
 * Le parent vérifie la source du message, valide et borne tout avant l'envoi à l'API.
 */
const PONT = `
(function () {
  var ETAT = __ETAT__;
  function send(m) { m.lms = 1; try { parent.postMessage(m, '*'); } catch (e) {} }

  var mem = {};
  var store = {
    getItem: function (k) { k = String(k); return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : (k.indexOf('lv-') === 0 ? JSON.stringify(ETAT) : null); },
    setItem: function (k, v) { k = String(k); v = String(v); mem[k] = v; if (k.indexOf('lv-') === 0) { try { send({ type: 'etat', etat: JSON.parse(v) }); } catch (e) {} } },
    removeItem: function (k) { delete mem[String(k)]; },
    clear: function () { mem = {}; },
    key: function (i) { return Object.keys(mem)[i] || null; }
  };
  Object.defineProperty(store, 'length', { get: function () { return Object.keys(mem).length; } });
  try { Object.defineProperty(window, 'localStorage', { value: store, configurable: true }); } catch (e) {}

  function txt(n) { return n ? String(n.textContent || '').replace(/\\s+/g, ' ').trim() : ''; }
  function question(el) {
    var ex = el.closest('.ex-card');
    if (ex) {
      var n = txt(ex.querySelector('.ex-num')), t = txt(ex.querySelector('.ex-head h3')), e = enonce(ex.querySelector('.ex-txt'));
      return ((n ? n + '. ' : '') + t + (e ? ' — ' + e : '')).slice(0, 500);
    }
    var c = el.closest('#quizStage, .lesson-card, section') || document.body;
    return txt(c.querySelector('.q-text, .drill-q, h3, h2')).slice(0, 500);
  }
  /* Enonce lisible : champs -> « … », groupes de choix -> « […] », un espace entre elements. */
  function enonce(n) {
    if (!n) return '';
    var c = n.cloneNode(true);
    [].slice.call(c.querySelectorAll('.ex-in')).forEach(function (x) { x.replaceWith(' … '); });
    [].slice.call(c.querySelectorAll('.ex-ch, .ex-set, .ex-seq')).forEach(function (x) { x.replaceWith(' […] '); });
    [].slice.call(c.querySelectorAll('*')).forEach(function (x) { x.append(' '); });
    return txt(c).replace(/\\s+([:;,.!?])/g, '$1').replace(/([:;])(?=\\S)/g, '$1 ');
  }
  /* Reponse d'une carte d'exercice : champs, choix selectionnes, cases ordonnees. */
  function valeursCarte(card) {
    var v = [];
    [].slice.call(card.querySelectorAll('.ex-in, .ex-opt.on, .ex-slot.full')).forEach(function (x) {
      var s = x.tagName === 'INPUT' ? x.value.trim() : txt(x);
      if (s) v.push(s);
    });
    return v.join(' ; ');
  }
  function etatQuiz() {
    var s = document.getElementById('quizStage');
    return { gagne: !!(s && s.querySelector('.next-row')), bulle: txt(document.getElementById('catBubble')) };
  }
  function valeurs(c) {
    return [].slice.call(c.querySelectorAll('input[type="text"], input:not([type])')).map(function (i) { return i.value.trim(); }).join(' ; ');
  }
  function tentative(el, reponse) {
    var avant = etatQuiz(), q = question(el), carte = el.closest('.lesson-card'), quiz = el.closest('#quizStage');
    setTimeout(function () {
      var ok = null;
      if (el.classList && el.classList.contains('opt')) ok = el.classList.contains('good') ? true : (el.classList.contains('bad') || el.disabled ? false : null);
      else if (carte) { var m = carte.querySelector('.narr'); ok = m && m.classList.contains('good') ? true : (m && m.classList.contains('bad') ? false : null); }
      if (quiz && ok === null) { var ap = etatQuiz(); ok = ap.gagne && !avant.gagne ? true : (ap.bulle !== avant.bulle ? false : null); }
      if (ok === null) return;
      send({ type: 'tentative', q: q, r: String(reponse || '').slice(0, 300), ok: ok });
    }, 40);
  }
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('button') : null;
    if (!b || b.disabled) return;
    if (b.classList.contains('opt')) return tentative(b, txt(b));
    if (b.id === 'qCheck') return tentative(b, (document.getElementById('qInput') || {}).value);
    if (b.getAttribute('data-r') === 'go') { var z = b.closest('[data-r="z"]') || b.parentNode; return tentative(b, valeurs(z)); }
    if (b.getAttribute('data-a') === 'check' && b.closest('.ex-card')) return tentative(b, valeursCarte(b.closest('.ex-card')));
    if (b.closest('#customHost')) return tentative(b, txt(b));
  }, true);
  document.addEventListener('keydown', function (e) {
    var i = e.target;
    if (e.key !== 'Enter' || !i || i.tagName !== 'INPUT' || i.closest('.lv-page')) return;
    var z = i.closest('[data-r="z"]'), card = i.closest('.ex-card');
    tentative(i, card ? valeursCarte(card) : z ? valeurs(z) : i.value);
  }, true);
  document.addEventListener('DOMContentLoaded', function () {
    var fin = document.getElementById('final');
    if (!fin || !window.MutationObserver) return;
    new MutationObserver(function () {
      if (!fin.hidden) send({ type: 'tentative', q: 'Score final', r: txt(fin).slice(0, 300), ok: null });
    }).observe(fin, { attributes: true, attributeFilter: ['hidden'] });
  });
})();
`;

/** Insère le pont (avec l'état initial) au tout début du document de l'activité. */
export function injecterPont(
  html: string,
  etat: Record<string, string>,
  pageLivre?: number,
): string {
  // `<` échappé : le JSON ne peut pas fermer la balise <script>.
  const json = JSON.stringify(etat).replace(/</g, '\\u003c');
  const page =
    pageLivre !== undefined && Number.isSafeInteger(pageLivre) && pageLivre > 0 && pageLivre <= 10000
      ? `<meta name="lms-book-page" content="${pageLivre}">`
      : '';
  const balise = `${page}<script>${PONT.replace('__ETAT__', json)}</script>`;
  const head = /<head[^>]*>/i.exec(html);
  if (head)
    return (
      html.slice(0, head.index + head[0].length) + balise + html.slice(head.index + head[0].length)
    );
  return balise + html;
}

export interface MessageEtat {
  type: 'etat';
  etat: Record<string, string>;
}
export interface MessageTentative {
  type: 'tentative';
  q: string;
  r: string;
  ok: boolean | null;
}

/** Valide et borne un message reçu de l'activité (son contenu n'est pas digne de confiance). */
export function lireMessage(data: unknown): MessageEtat | MessageTentative | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  // Modèles de jeux (dossier `jeux/`) : un résultat final, sans donnée personnelle.
  if (
    d['type'] === 'edu-resultat' &&
    typeof d['score'] === 'number' &&
    typeof d['total'] === 'number' &&
    d['total'] > 0 &&
    Number.isFinite(d['score'])
  ) {
    const titre = typeof d['titre'] === 'string' ? d['titre'].trim().slice(0, 200) : 'Activité';
    const pct = Math.max(0, Math.min(100, Math.round((d['score'] / d['total']) * 100)));
    return {
      type: 'tentative',
      q: `Résultat : ${titre}`.slice(0, 500),
      r: `${Math.round(d['score'] * 100) / 100} / ${d['total']} (${pct} %)`,
      ok: pct >= 60,
    };
  }
  if (d['lms'] !== 1) return null;
  if (d['type'] === 'etat' && d['etat'] && typeof d['etat'] === 'object') {
    const etat: Record<string, string> = {};
    let n = 0;
    for (const [k, v] of Object.entries(d['etat'] as Record<string, unknown>)) {
      if (n >= 2000) break;
      if (k.length < 1 || k.length > 100 || (typeof v !== 'string' && typeof v !== 'number'))
        continue;
      const s = String(v).slice(0, 500);
      if (s === '') continue;
      etat[k] = s;
      n++;
    }
    return { type: 'etat', etat };
  }
  if (d['type'] === 'tentative' && typeof d['q'] === 'string' && typeof d['r'] === 'string') {
    const ok = d['ok'] === true ? true : d['ok'] === false ? false : null;
    return { type: 'tentative', q: d['q'].trim().slice(0, 500), r: d['r'].slice(0, 300), ok };
  }
  return null;
}
