import { existsSync, readFileSync } from 'fs';
import {
  Anneau,
  Barres,
  C,
  Cellule,
  Colonne,
  composerClasse,
  composerEleve,
  composerEtablissement,
  Courbe,
  dateFr,
  duree,
  JourActivite,
  jourCourt,
  LECTURE,
  MetaRapport,
  Sortie,
  StatsClasse,
  StatsEleve,
  StatsEtablissement,
  Tuile,
  VIDEO,
} from './composition';
import { FILIGRANE } from './rendu-pdf';

/*
 * Rapport en page HTML autonome (un seul fichier : styles en ligne, graphiques SVG, filigrane en
 * image data:, AUCUN script) : il s'ouvre dans n'importe quel navigateur, s'imprime en A4 et peut
 * être joint à un e-mail. Toute donnée (noms, titres, message) est échappée. Même contenu que le
 * PDF (`composition.ts`).
 */

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
/** Couleurs : uniquement nos constantes, vérifiées malgré tout (#rgb / #rrggbb). */
const col = (c: string) => (/^#[0-9a-f]{3,8}$/i.test(c) ? c : C.violet);
const r1 = (x: number) => Math.round(x * 10) / 10;

let filigraneCache: string | null | undefined;
function filigrane(): string | null {
  if (filigraneCache === undefined)
    filigraneCache = existsSync(FILIGRANE)
      ? `data:image/png;base64,${readFileSync(FILIGRANE).toString('base64')}`
      : null;
  return filigraneCache;
}

const LOGO = `<svg width="38" height="38" viewBox="0 0 40 40" aria-hidden="true"><defs><linearGradient id="etg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c3aed"/><stop offset="1" stop-color="#0ea5a0"/></linearGradient></defs><rect width="40" height="40" rx="12" fill="url(#etg)"/><circle cx="11.5" cy="9.5" r="3.2" fill="#ffd43b"/><circle cx="28.5" cy="9.5" r="3.2" fill="#ffd43b"/><circle cx="20" cy="22" r="12" fill="#fff"/><circle cx="20" cy="12.6" r="1.1" fill="#c4b5fd"/><circle cx="29.4" cy="22" r="1.1" fill="#c4b5fd"/><circle cx="20" cy="31.4" r="1.1" fill="#c4b5fd"/><circle cx="10.6" cy="22" r="1.1" fill="#c4b5fd"/><path d="M14.6 22.4l4 4 7.4-8.6" stroke="#6d28d9" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M33.5 27.5c.3 2.2 1.5 3.7 4.3 4.3-2.8.6-4 2.1-4.3 4.3-.3-2.2-1.5-3.7-4.3-4.3 2.8-.6 4-2.1 4.3-4.3z" fill="#ffd43b"/></svg>`;

const CSS = `
*{box-sizing:border-box}
html{color-scheme:light}
body{margin:0;background:#eef0f7;color:${C.texte};font:14px/1.5 "Segoe UI",system-ui,-apple-system,Roboto,Helvetica,Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{position:relative;max-width:900px;margin:24px auto;background:#fff;border-radius:18px;box-shadow:0 20px 50px -20px rgba(30,27,75,.35);padding:28px 40px 24px;overflow:hidden}
.filigrane{position:absolute;left:50%;top:420px;width:520px;transform:translateX(-50%) rotate(-14deg);opacity:.08;pointer-events:none;z-index:0}
.page>*:not(.filigrane){position:relative;z-index:1}
header.tete{display:flex;align-items:center;justify-content:space-between;gap:16px;padding-bottom:14px}
.marque{display:flex;align-items:center;gap:10px;font-weight:700;font-size:23px;letter-spacing:-.01em;color:#172033}
.marque b{color:#7225e0}
.tete-droite{text-align:right;font-size:12px;color:${C.doux}}
.tete-droite strong{display:block;color:${C.violet};letter-spacing:.12em;font-size:11.5px}
.filet{height:4px;border-radius:2px;background:linear-gradient(90deg,#7c3aed,#0ea5a0 60%,#ffd43b);margin-bottom:22px}
.bandeau{display:flex;align-items:center;justify-content:space-between;gap:20px;border-radius:20px;padding:22px 26px;color:#fff;background:linear-gradient(120deg,#6d28d9,#4f46e5 55%,#0d9488);position:relative;overflow:hidden;margin-bottom:22px}
.bandeau::after{content:"";position:absolute;right:-40px;top:-60px;width:180px;height:180px;border-radius:50%;background:rgba(255,255,255,.1)}
.bandeau .sur{font-size:11.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#e9d5ff}
.bandeau h1{margin:4px 0 8px;font-size:28px;line-height:1.15}
.bandeau p{margin:0;font-size:13px;color:#ede9fe}
.pastille{flex:none;width:96px;height:96px;border-radius:50%;background:#fff;border:4px solid #ffd43b;display:flex;flex-direction:column;align-items:center;justify-content:center;color:${C.violet};position:relative;z-index:1}
.pastille strong{font-size:28px;line-height:1}
.pastille span{font-size:11px;color:${C.doux};max-width:80px;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
section{margin:0 0 22px;break-inside:avoid-page}
h2{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 10px;margin:0 0 12px;font-size:18px;color:${C.encre}}
h2::before{content:"";align-self:center;width:5px;height:20px;border-radius:3px;background:linear-gradient(${C.violet},${C.teal})}
h2 small{font-size:12px;font-weight:400;color:${C.doux}}
.tuiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.tuile{border:1px solid ${C.ligne};border-left:5px solid var(--c);border-radius:14px;padding:12px 14px;background:#fff}
.tuile .lab{display:flex;align-items:center;gap:7px;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:${C.doux}}
.tuile .lab i{width:10px;height:10px;border-radius:50%;background:var(--c);box-shadow:0 0 0 3px #fff inset}
.tuile .val{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:4px 0 2px;font-size:25px;font-weight:800;color:${C.encre}}
.tuile .sous{font-size:12px;color:${C.doux}}
.delta{font-size:11.5px;font-weight:700;border-radius:999px;padding:2px 8px;white-space:nowrap}
.delta.up{background:${C.vertPale};color:${C.vert}}.delta.down{background:${C.rougePale};color:${C.rouge}}
.cadre{background:${C.fond};border-radius:14px;padding:14px 16px}
.cadre h3{margin:0 0 8px;font-size:14px;color:${C.encre}}
.legende{display:flex;gap:16px;justify-content:flex-end;font-size:12px;margin-bottom:4px}
.legende span{display:inline-flex;align-items:center;gap:6px}
.legende i,.leg-anneau i{width:11px;height:11px;border-radius:3px;display:inline-block}
.graphe svg{display:block;width:100%;height:auto}.defile{overflow-x:auto}.defile svg{min-width:620px}
.graphe rect.barre:hover{opacity:.8}
details{margin-top:8px;font-size:12.5px}
summary{cursor:pointer;color:${C.violet};font-weight:600}
.duo{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.anneau{display:flex;align-items:center;gap:18px}
.anneau svg{flex:none}
.leg-anneau{list-style:none;margin:0;padding:0;flex:1;font-size:13px}
.leg-anneau li{display:flex;align-items:center;gap:8px;padding:4px 0}
.leg-anneau b{margin-left:auto;color:${C.encre}}
.barres{list-style:none;margin:0;padding:0}
.barres li{padding:5px 0}
.barres .l{display:flex;justify-content:space-between;gap:12px;font-size:13px}
.barres .l b{color:${C.encre};white-space:nowrap}
.piste{height:7px;border-radius:4px;background:${C.ligne};margin-top:4px;overflow:hidden}
.piste span{display:block;height:100%;border-radius:4px}
.vide{font-style:italic;color:${C.doux};text-align:center;padding:24px 0;margin:0}
table{width:100%;border-collapse:separate;border-spacing:0;font-size:13px}
caption{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
thead th{background:${C.violetPale};color:#4c1d95;font-size:12px;font-weight:700;padding:8px 10px;text-align:left}
thead th:first-child{border-radius:8px 0 0 8px}thead th:last-child{border-radius:0 8px 8px 0}
tbody td,tbody th{padding:7px 10px;border-bottom:1px solid ${C.ligne};font-weight:400}
tbody tr:nth-child(even)>*{background:${C.fond}}
tbody th{font-weight:700;color:${C.encre}}
.c{text-align:center}.r{text-align:right}
.puce{display:inline-block;border-radius:999px;padding:1px 9px;font-size:12px;font-weight:700;white-space:nowrap}
.encadre{border-radius:14px;padding:14px 18px 14px 22px;border-left:6px solid var(--c);background:var(--f);margin-bottom:16px;break-inside:avoid}
.encadre h3{margin:0 0 6px;font-size:15px;color:var(--c)}
.encadre ul{margin:0;padding-left:18px}
.encadre li{margin:3px 0}
.encadre li::marker{color:var(--c)}
footer{display:flex;justify-content:space-between;gap:12px;border-top:1px solid ${C.ligne};padding-top:10px;margin-top:8px;font-size:11.5px;color:${C.doux}}
@media (max-width:700px){.page{margin:0;border-radius:0;padding:20px 16px}.tuiles{grid-template-columns:1fr 1fr}.duo{grid-template-columns:1fr}.bandeau{flex-direction:column;align-items:flex-start}.anneau{flex-direction:column;align-items:flex-start}}
@media print{@page{size:A4;margin:12mm}body{background:#fff}.page{box-shadow:none;margin:0;max-width:none;padding:0;border-radius:0;overflow:visible}.filigrane{position:fixed;top:35%}details{display:none}}
`;

class RapportHtml implements Sortie {
  private corps: string[] = [];
  private derniereSection = '';

  constructor(
    private readonly titre: string,
    private readonly meta: MetaRapport,
  ) {}

  bandeau(surtitre: string, titre: string, lignes: string[], badge: { v: string; l: string }) {
    this.corps.push(
      `<div class="bandeau"><div><div class="sur">${esc(surtitre)}</div><h1>${esc(titre)}</h1>${lignes
        .filter(Boolean)
        .map((l) => `<p>${esc(l)}</p>`)
        .join(
          '',
        )}</div><div class="pastille"><strong>${esc(badge.v)}</strong><span>${esc(badge.l)}</span></div></div>`,
    );
  }

  section(titre: string, sous?: string) {
    this.derniereSection = titre;
    this.corps.push(
      `</section><section><h2>${esc(titre)}${sous ? ` <small>${esc(sous)}</small>` : ''}</h2>`,
    );
  }

  tuiles(ts: Tuile[]) {
    this.corps.push(
      `<div class="tuiles">${ts
        .map((t) => {
          const d =
            t.delta == null
              ? ''
              : `<span class="delta ${t.delta >= 0 ? 'up' : 'down'}" title="par rapport à la période précédente">${t.delta >= 0 ? '▲ +' : '▼ '}${Math.round(t.delta * 100)} %</span>`;
          return `<div class="tuile" style="--c:${col(t.couleur)}"><div class="lab"><i></i>${esc(t.label)}</div><div class="val"><span>${esc(t.valeur)}</span>${d}</div>${t.sous ? `<div class="sous">${esc(t.sous)}</div>` : ''}</div>`;
        })
        .join('')}</div>`,
    );
  }

  activite(jours: JourActivite[]) {
    const mins = jours.map((j) => (j.lectureSec + j.videoSec) / 60);
    const max = Math.max(...mins, 0);
    const legende = `<div class="legende" aria-hidden="true"><span><i style="background:${LECTURE}"></i>Lecture</span><span><i style="background:${VIDEO}"></i>Vidéo</span></div>`;
    if (max <= 0) {
      this.corps.push(
        `<div class="cadre graphe"><p class="vide">Aucune activité enregistrée sur la période.</p></div>`,
      );
      return;
    }
    const pas =
      [5, 10, 15, 30, 60, 120, 240, 480, 960].find((p) => p * 4 >= max) ?? Math.ceil(max / 4);
    const top = pas * 4;
    const Wv = 820;
    const Hv = 230;
    const x0 = 44;
    const y0 = 26;
    const pw = Wv - x0 - 8;
    const ph = Hv - y0 - 30;
    const parts: string[] = [];
    for (let k = 0; k <= 4; k++) {
      const gy = r1(y0 + ph - (ph * k) / 4);
      parts.push(
        `<line x1="${x0}" x2="${x0 + pw}" y1="${gy}" y2="${gy}" stroke="${k ? C.ligne : C.pale}" ${k ? 'stroke-dasharray="3 4"' : ''}/>`,
        `<text x="${x0 - 8}" y="${gy + 4}" text-anchor="end" font-size="11" fill="${C.pale}">${pas * k >= 60 ? `${(pas * k) / 60} h` : pas * k}</text>`,
      );
    }
    const n = jours.length;
    const slot = pw / n;
    const bw = Math.max(1.5, Math.min(22, slot * 0.68));
    const rr = Math.min(3, bw / 2);
    const tous = Math.ceil(n / 10);
    const base = y0 + ph;
    jours.forEach((j, i) => {
      const cx = x0 + slot * i + slot / 2;
      const hv = (ph * j.videoSec) / 60 / top;
      const hl = (ph * j.lectureSec) / 60 / top;
      const info = `${dateFr(j.jour)} : lecture ${duree(j.lectureSec)}, vidéo ${duree(j.videoSec)}`;
      parts.push(`<g><title>${esc(info)}</title>`);
      // zone de survol plus large que la barre
      parts.push(
        `<rect x="${r1(x0 + slot * i)}" y="${y0}" width="${r1(slot)}" height="${ph}" fill="transparent"/>`,
      );
      if (hv > 0.3)
        parts.push(
          `<rect class="barre" x="${r1(cx - bw / 2)}" y="${r1(base - hv)}" width="${r1(bw)}" height="${r1(hv)}" rx="${rr}" fill="${VIDEO}"/>`,
        );
      if (hl > 0.3) {
        const yb = base - hv - (hv > 0.3 ? 2 : 0);
        parts.push(
          `<rect class="barre" x="${r1(cx - bw / 2)}" y="${r1(yb - hl)}" width="${r1(bw)}" height="${r1(hl)}" rx="${rr}" fill="${LECTURE}"/>`,
        );
      }
      parts.push('</g>');
      if (i % tous === 0 || i === n - 1)
        parts.push(
          `<text x="${r1(cx)}" y="${base + 18}" text-anchor="middle" font-size="11" fill="${C.doux}">${jourCourt(j.jour)}</text>`,
        );
    });
    const total = jours.reduce((s, j) => s + j.lectureSec + j.videoSec, 0);
    const actifs = jours.filter((j) => j.lectureSec + j.videoSec > 0).length;
    const resume = `Graphique en barres : ${duree(total)} d'activité sur ${n} jours (${actifs} jour(s) actif(s)), maximum ${Math.round(max)} min en un jour.`;
    const tableau = `<details><summary>Voir les données jour par jour</summary><table><caption>Activité jour par jour</caption><thead><tr><th>Jour</th><th class="r">Lecture</th><th class="r">Vidéo</th></tr></thead><tbody>${jours
      .map(
        (j) =>
          `<tr><td>${dateFr(j.jour)}</td><td class="r">${duree(j.lectureSec)}</td><td class="r">${duree(j.videoSec)}</td></tr>`,
      )
      .join('')}</tbody></table></details>`;
    this.corps.push(
      `<div class="cadre graphe">${legende}<div class="defile"><svg viewBox="0 0 ${Wv} ${Hv}" role="img" aria-label="${esc(resume)}"><text x="${x0 - 8}" y="${y0 - 14}" text-anchor="end" font-size="10" fill="${C.doux}">min</text>${parts.join('')}</svg></div>${tableau}</div>`,
    );
  }

  private anneau(a: Anneau) {
    const R = 64;
    const ri = 47;
    const c = 68;
    const tot = a.segs.reduce((s, g) => s + g.v, 0);
    const arcs: string[] = [];
    if (tot <= 0)
      arcs.push(
        `<circle cx="${c}" cy="${c}" r="${(R + ri) / 2}" fill="none" stroke="${C.ligne}" stroke-width="${R - ri}"/>`,
      );
    let ang = -Math.PI / 2;
    const p = (r: number, t: number) => `${r1(c + r * Math.cos(t))} ${r1(c + r * Math.sin(t))}`;
    for (const s of a.segs) {
      if (s.v <= 0) continue;
      const da = (2 * Math.PI * s.v) / tot;
      if (da >= 2 * Math.PI - 1e-6)
        arcs.push(
          `<circle cx="${c}" cy="${c}" r="${(R + ri) / 2}" fill="none" stroke="${col(s.c)}" stroke-width="${R - ri}"><title>${esc(`${s.label} : ${s.v}`)}</title></circle>`,
        );
      else {
        const l = da > Math.PI ? 1 : 0;
        arcs.push(
          `<path d="M ${p(R, ang)} A ${R} ${R} 0 ${l} 1 ${p(R, ang + da)} L ${p(ri, ang + da)} A ${ri} ${ri} 0 ${l} 0 ${p(ri, ang)} Z" fill="${col(s.c)}" stroke="${C.fond}" stroke-width="2"><title>${esc(`${s.label} : ${s.v}`)}</title></path>`,
        );
      }
      ang += da;
    }
    const resume = `${a.titre} : ${a.segs.map((s) => `${s.label} ${s.v}`).join(', ')}.`;
    return `<div class="cadre"><h3>${esc(a.titre)}</h3><div class="anneau"><svg width="136" height="136" viewBox="0 0 136 136" role="img" aria-label="${esc(resume)}">${arcs.join('')}<text x="${c}" y="${c + 4}" text-anchor="middle" font-size="22" font-weight="800" fill="${C.encre}">${esc(a.centre)}</text><text x="${c}" y="${c + 20}" text-anchor="middle" font-size="8.5" fill="${C.doux}">${esc(a.centreSous)}</text></svg><ul class="leg-anneau">${a.segs
      .map((s) => `<li><i style="background:${col(s.c)}"></i>${esc(s.label)}<b>${s.v}</b></li>`)
      .join('')}</ul></div></div>`;
  }

  private barres(b: Barres) {
    const corps = b.lignes.length
      ? `<ul class="barres">${b.lignes
          .map((l) => {
            const v = Math.max(0, Math.min(1, l.v ?? 0));
            return `<li><div class="l"><span>${esc(l.label)}</span><b>${esc(l.txt)}</b></div><div class="piste" aria-hidden="true"><span style="width:${r1(v * 100)}%;background:${col(l.c ?? C.violet)}"></span></div></li>`;
          })
          .join('')}</ul>`
      : `<p class="vide">Aucune donnée sur la période.</p>`;
    return `<div class="cadre"><h3>${esc(b.titre)}</h3>${corps}</div>`;
  }

  duo(a: Anneau, b: Barres) {
    this.corps.push(`<div class="duo">${this.anneau(a)}${this.barres(b)}</div>`);
  }

  barresPleines(b: Barres) {
    this.corps.push(this.barres(b));
  }

  courbe(c: Courbe) {
    const Wv = 820;
    const Hv = 230;
    const x0 = 48;
    const y0 = 20;
    const pw = Wv - x0 - 16;
    const ph = Hv - y0 - 34;
    const n = c.etiquettes.length;
    const x = (i: number) => r1(x0 + (n <= 1 ? 0 : (i / (n - 1)) * pw));
    const y = (v: number) => r1(y0 + ph * (1 - v));
    const parts: string[] = [];
    for (const v of [0, 0.5, 1])
      parts.push(
        `<line x1="${x0}" x2="${x0 + pw}" y1="${y(v)}" y2="${y(v)}" stroke="${v ? C.ligne : C.pale}" ${v ? 'stroke-dasharray="3 4"' : ''}/>`,
        `<text x="${x0 - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="${C.pale}">${v * 100} %</text>`,
      );
    c.etiquettes.forEach((e, i) => {
      if (i % 2 === 0 || i === n - 1)
        parts.push(
          `<text x="${x(i)}" y="${y0 + ph + 20}" text-anchor="middle" font-size="11" fill="${C.doux}">${esc(e)}</text>`,
        );
    });
    for (const s of c.series) {
      let d = '';
      let ouvert = false;
      s.points.forEach((v, i) => {
        if (v === null) return void (ouvert = false);
        d += `${ouvert ? 'L' : 'M'}${x(i)},${y(v)}`;
        ouvert = true;
      });
      parts.push(
        `<path d="${d}" fill="none" stroke="${col(s.c)}" stroke-width="${s.pointilles ? 2 : 2.5}" ${s.pointilles ? 'stroke-dasharray="5 4"' : ''} stroke-linejoin="round"/>`,
      );
      if (!s.pointilles)
        s.points.forEach((v, i) => {
          if (v !== null)
            parts.push(
              `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="${col(s.c)}"><title>${esc(`${c.etiquettes[i]} : ${Math.round(v * 100)} %`)}</title></circle>`,
            );
        });
    }
    const legende = `<div class="legende" aria-hidden="true">${c.series
      .map(
        (s) =>
          `<span><svg width="22" height="8"><line x1="0" y1="4" x2="22" y2="4" stroke="${col(s.c)}" stroke-width="2.5" ${s.pointilles ? 'stroke-dasharray="4 3"' : ''}/></svg>${esc(s.label)}</span>`,
      )
      .join('')}</div>`;
    const tableau = `<details><summary>Voir les données semaine par semaine</summary><table><caption>${esc(c.titre)}</caption><thead><tr><th>Semaine</th>${c.series
      .map((s) => `<th class="r">${esc(s.label)}</th>`)
      .join('')}</tr></thead><tbody>${c.etiquettes
      .map(
        (e, i) =>
          `<tr><td>${esc(e)}</td>${c.series
            .map((s) => {
              const v = s.points[i];
              return `<td class="r">${v === null || v === undefined ? '—' : `${Math.round(v * 100)} %`}</td>`;
            })
            .join('')}</tr>`,
      )
      .join('')}</tbody></table></details>`;
    this.corps.push(
      `<div class="cadre graphe">${legende}<div class="defile"><svg viewBox="0 0 ${Wv} ${Hv}" role="img" aria-label="${esc(`${c.titre} (courbe, détail dans le tableau ci-dessous)`)}">${parts.join('')}</svg></div>${tableau}</div>`,
    );
  }

  tableau(cols: Colonne[], lignes: Cellule[][], vide = 'Aucune donnée.') {
    const cls = (c: Colonne) => (c.align === 'center' ? 'c' : c.align === 'right' ? 'r' : '');
    if (!lignes.length) {
      this.corps.push(`<div class="cadre"><p class="vide">${esc(vide)}</p></div>`);
      return;
    }
    const tete = cols.map((c) => `<th scope="col" class="${cls(c)}">${esc(c.titre)}</th>`).join('');
    const lignesHtml = lignes
      .map(
        (l) =>
          `<tr>${l
            .map((cell, i) => {
              const c = cols[i]!;
              const contenu =
                typeof cell === 'string'
                  ? esc(cell)
                  : `<span class="puce" style="color:${col(cell.c)};background:${col(cell.bg)}">${esc(cell.t)}</span>`;
              return i === 0
                ? `<th scope="row" class="${cls(c)}" style="text-align:left">${contenu}</th>`
                : `<td class="${cls(c)}">${contenu}</td>`;
            })
            .join('')}</tr>`,
      )
      .join('');
    this.corps.push(
      `<table><caption>${esc(this.derniereSection)}</caption><thead><tr>${tete}</tr></thead><tbody>${lignesHtml}</tbody></table>`,
    );
  }

  encadre(titre: string, points: string[], couleur: string, fond: string) {
    if (!points.length) return;
    this.corps.push(
      `</section><section><div class="encadre" style="--c:${col(couleur)};--f:${col(fond)}"><h3>${esc(titre)}</h3><ul>${points
        .map((p) => `<li>${esc(p)}</li>`)
        .join('')}</ul></div>`,
    );
  }

  fin(): string {
    const img = filigrane();
    const genere = dateFr(new Date());
    // Les sections sont ouvertes/fermées au fil des blocs : on retire les balises vides.
    const corps = `<section>${this.corps.join('')}</section>`.replace(/<section><\/section>/g, '');
    return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="Education Time">
<title>${esc(`${this.titre} — Education Time`)}</title>
<style>${CSS}</style>
</head>
<body>
<main class="page">
${img ? `<img class="filigrane" src="${img}" alt="">` : ''}
<header class="tete"><div class="marque">${LOGO}<span>education<b>time</b></span></div><div class="tete-droite"><strong>${esc(this.titre.toUpperCase())}</strong>${esc(this.meta.etablissement)}</div></header>
<div class="filet" aria-hidden="true"></div>
${corps}
<footer><span>Education Time — document pédagogique confidentiel, généré le ${genere}</span><span>${esc(this.meta.auteur)}</span></footer>
</main>
</body>
</html>
`;
  }
}

export function rendreClasseHtml(s: StatsClasse, meta: MetaRapport): string {
  const r = new RapportHtml('Rapport de classe', meta);
  composerClasse(r, s, meta);
  return r.fin();
}

export function rendreEleveHtml(s: StatsEleve, meta: MetaRapport): string {
  const r = new RapportHtml('Rapport individuel', meta);
  composerEleve(r, s, meta);
  return r.fin();
}

export function rendreEtablissementHtml(s: StatsEtablissement, meta: MetaRapport): string {
  const r = new RapportHtml('Rapport d’établissement', meta);
  composerEtablissement(r, s, meta);
  return r.fin();
}
