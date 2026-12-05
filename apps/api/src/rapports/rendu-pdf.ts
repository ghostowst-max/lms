import { existsSync } from 'fs';
import { join } from 'path';
import PDFDocument from 'pdfkit';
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

export { dateFr, duree } from './composition';
export type { MetaRapport } from './composition';

/*
 * Rapports PDF (A4) dessinés avec pdfkit : en-tête « education time » en haut à gauche, filigrane
 * (planète du logo de l'établissement, `assets/rapport-filigrane.png`), bandeau titre, tuiles
 * d'indicateurs, graphiques (barres empilées jour par jour, anneau, barres horizontales), tableaux
 * et encadrés. Police standard Helvetica (jeu WinAnsi : pas d'emoji ni de flèches Unicode).
 * Le contenu vient de `composition.ts` (le même que le rapport HTML).
 */

const W = 595.28;
const H = 841.89;
const M = 40;
const CW = W - 2 * M;
const BAS = H - 62;
export const FILIGRANE = join(process.cwd(), 'assets', 'rapport-filigrane.png');

class Rapport implements Sortie {
  readonly doc: PDFKit.PDFDocument;
  y = 0;

  constructor(
    private readonly titre: string,
    private readonly meta: MetaRapport,
  ) {
    this.doc = new PDFDocument({
      size: 'A4',
      margin: 0,
      bufferPages: true,
      info: { Title: titre, Author: 'Education Time', Creator: 'Education Time' },
    });
    this.page(true);
  }

  // ---------- page ----------
  private page(premiere = false) {
    if (!premiere) this.doc.addPage({ size: 'A4', margin: 0 });
    const d = this.doc;
    d.rect(0, 0, W, H).fill('#ffffff');
    if (existsSync(FILIGRANE)) {
      d.save();
      d.opacity(0.1);
      d.rotate(-14, { origin: [W / 2, H / 2 + 40] });
      d.image(FILIGRANE, W / 2 - 220, H / 2 - 70, { width: 440 });
      d.restore();
    }
    this.entete();
    this.y = 92;
  }

  private entete() {
    const d = this.doc;
    // Pictogramme « Education Time » (même dessin que components/logo.tsx, viewBox 40).
    d.save();
    d.translate(M, 24);
    d.scale(0.9);
    const g = d.linearGradient(0, 0, 40, 40);
    g.stop(0, '#7c3aed').stop(1, '#0ea5a0');
    d.roundedRect(0, 0, 40, 40, 12).fill(g);
    d.circle(11.5, 9.5, 3.2).fill('#ffd43b');
    d.circle(28.5, 9.5, 3.2).fill('#ffd43b');
    d.circle(20, 22, 12).fill('#ffffff');
    for (const [x, y] of [
      [20, 12.6],
      [29.4, 22],
      [20, 31.4],
      [10.6, 22],
    ] as const)
      d.circle(x, y, 1.1).fill('#c4b5fd');
    d.path('M14.6 22.4l4 4 7.4-8.6')
      .lineWidth(3.4)
      .lineCap('round')
      .lineJoin('round')
      .stroke('#6d28d9');
    d.path(
      'M33.5 27.5c.3 2.2 1.5 3.7 4.3 4.3-2.8.6-4 2.1-4.3 4.3-.3-2.2-1.5-3.7-4.3-4.3 2.8-.6 4-2.1 4.3-4.3z',
    ).fill('#ffd43b');
    d.restore();
    d.font('Helvetica-Bold').fontSize(19);
    const x0 = M + 44;
    d.fillColor('#172033').text('education', x0, 33, { lineBreak: false });
    const w = d.widthOfString('education');
    d.fillColor('#7225e0').text('time', x0 + w, 33, { lineBreak: false });
    d.font('Helvetica-Bold')
      .fontSize(8.5)
      .fillColor(C.violet)
      .text(this.titre.toUpperCase(), M, 30, { width: CW, align: 'right', characterSpacing: 1.2 });
    d.font('Helvetica')
      .fontSize(8.5)
      .fillColor(C.doux)
      .text(this.meta.etablissement, M, 43, { width: CW, align: 'right' });
    const gl = d.linearGradient(M, 0, W - M, 0);
    gl.stop(0, '#7c3aed').stop(0.6, '#0ea5a0').stop(1, '#ffd43b');
    d.roundedRect(M, 72, CW, 3, 1.5).fill(gl);
  }

  /** Pied de page sur toutes les pages (à appeler à la fin). */
  private pieds() {
    const d = this.doc;
    const { start, count } = d.bufferedPageRange();
    for (let i = start; i < start + count; i++) {
      d.switchToPage(i);
      d.moveTo(M, H - 42)
        .lineTo(W - M, H - 42)
        .lineWidth(0.6)
        .stroke(C.ligne);
      d.font('Helvetica')
        .fontSize(7.5)
        .fillColor(C.pale)
        .text(
          `Education Time — document pédagogique confidentiel, généré le ${dateFr(new Date())}`,
          M,
          H - 34,
          { width: CW - 80, lineBreak: false },
        );
      d.font('Helvetica-Bold')
        .fontSize(7.5)
        .fillColor(C.doux)
        .text(`Page ${i - start + 1} / ${count}`, M, H - 34, { width: CW, align: 'right' });
    }
  }

  assurer(h: number) {
    if (this.y + h > BAS) this.page();
  }

  fin(): Promise<Buffer> {
    this.pieds();
    const d = this.doc;
    return new Promise((resolve, reject) => {
      const parts: Buffer[] = [];
      d.on('data', (b: Buffer) => parts.push(b));
      d.on('end', () => resolve(Buffer.concat(parts)));
      d.on('error', reject);
      d.end();
    });
  }

  // ---------- blocs ----------
  bandeau(surtitre: string, titre: string, lignes: string[], badge: { v: string; l: string }) {
    const d = this.doc;
    const y = this.y;
    const h = 112;
    const g = d.linearGradient(M, y, M + CW, y + h);
    g.stop(0, '#6d28d9').stop(0.55, '#4f46e5').stop(1, '#0d9488');
    d.roundedRect(M, y, CW, h, 16).fill(g);
    d.save();
    d.roundedRect(M, y, CW, h, 16).clip();
    d.opacity(0.1);
    d.circle(M + CW - 40, y + 10, 70).fill('#ffffff');
    d.circle(M + CW - 150, y + h + 20, 50).fill('#ffffff');
    d.opacity(0.18);
    d.circle(M + 30, y + h - 6, 14).fill('#ffd43b');
    d.restore();
    d.font('Helvetica-Bold')
      .fontSize(8.5)
      .fillColor('#e9d5ff')
      .text(surtitre.toUpperCase(), M + 22, y + 18, { characterSpacing: 1.4, lineBreak: false });
    d.font('Helvetica-Bold')
      .fontSize(22)
      .fillColor('#ffffff')
      .text(titre, M + 22, y + 32, {
        width: CW - 150,
        lineBreak: false,
        ellipsis: true,
        height: 28,
      });
    d.font('Helvetica').fontSize(9.5).fillColor('#ede9fe');
    lignes.forEach((l, i) =>
      d.text(l, M + 22, y + 64 + i * 14, {
        width: CW - 150,
        lineBreak: false,
        ellipsis: true,
        height: 13,
      }),
    );
    // pastille à droite
    const cx = M + CW - 62;
    const cy = y + h / 2;
    d.circle(cx, cy, 38).fill('#ffffff');
    d.circle(cx, cy, 38).lineWidth(4).stroke('#ffd43b');
    d.font('Helvetica-Bold')
      .fontSize(badge.v.length > 3 ? 17 : 24)
      .fillColor(C.violet)
      .text(badge.v, cx - 36, cy - (badge.v.length > 3 ? 13 : 17), { width: 72, align: 'center' });
    d.font('Helvetica')
      .fontSize(8)
      .fillColor(C.doux)
      .text(badge.l, cx - 36, cy + 9, { width: 72, align: 'center' });
    this.y += h + 16;
  }

  /** Titre de section ; `besoin` = hauteur du bloc qui suit (le titre ne reste pas seul en bas). */
  section(titre: string, sous?: string, besoin = 60) {
    this.assurer(besoin + 28);
    const d = this.doc;
    const g = d.linearGradient(M, this.y, M, this.y + 16);
    g.stop(0, C.violet).stop(1, C.teal);
    d.roundedRect(M, this.y + 1, 4.5, 16, 2).fill(g);
    d.font('Helvetica-Bold')
      .fontSize(13.5)
      .fillColor(C.encre)
      .text(titre, M + 13, this.y + 2, {
        lineBreak: false,
      });
    if (sous) {
      const w = d.widthOfString(titre);
      d.font('Helvetica')
        .fontSize(8.5)
        .fillColor(C.doux)
        .text(sous, M + 22 + w, this.y + 6, {
          lineBreak: false,
          width: CW - w - 30,
          ellipsis: true,
          height: 13,
        });
    }
    this.y += 28;
  }

  tuiles(ts: Tuile[]) {
    const d = this.doc;
    const col = 3;
    const gap = 10;
    const tw = (CW - gap * (col - 1)) / col;
    const th = 72;
    this.assurer(Math.ceil(ts.length / col) * (th + gap));
    ts.forEach((t, i) => {
      const x = M + (i % col) * (tw + gap);
      const y = this.y + Math.floor(i / col) * (th + gap);
      d.roundedRect(x, y, tw, th, 10).fill('#ffffff');
      d.roundedRect(x, y, tw, th, 10).lineWidth(0.8).stroke(C.ligne);
      d.save();
      d.roundedRect(x, y, tw, th, 10).clip();
      d.rect(x, y, 4, th).fill(t.couleur);
      d.restore();
      d.circle(x + 20, y + 19, 6).fill(t.couleur);
      d.circle(x + 20, y + 19, 2.4).fill('#ffffff');
      d.font('Helvetica-Bold')
        .fontSize(7.5)
        .fillColor(C.doux)
        .text(t.label.toUpperCase(), x + 32, y + 15.5, {
          width: tw - 40,
          lineBreak: false,
          ellipsis: true,
          height: 13,
          characterSpacing: 0.5,
        });
      d.font('Helvetica-Bold')
        .fontSize(19)
        .fillColor(C.encre)
        .text(t.valeur, x + 14, y + 31, {
          width: tw - 20,
          lineBreak: false,
          ellipsis: true,
          height: 24,
        });
      if (t.sous)
        d.font('Helvetica')
          .fontSize(7.8)
          .fillColor(C.doux)
          .text(t.sous, x + 14, y + 55, {
            width: tw - 22,
            lineBreak: false,
            ellipsis: true,
            height: 13,
          });
      if (t.delta != null) {
        const up = t.delta >= 0;
        const txt = `${up ? '+' : ''}${Math.round(t.delta * 100)} %`;
        d.font('Helvetica-Bold').fontSize(7.5);
        const pw = d.widthOfString(txt) + 20;
        const px = x + tw - pw - 8;
        const py = y + 34;
        d.roundedRect(px, py, pw, 15, 7.5).fill(up ? C.vertPale : C.rougePale);
        const c = up ? C.vert : C.rouge;
        if (up) d.polygon([px + 6, py + 10], [px + 12, py + 10], [px + 9, py + 5]).fill(c);
        else d.polygon([px + 6, py + 5], [px + 12, py + 5], [px + 9, py + 10]).fill(c);
        d.fillColor(c).text(txt, px + 14, py + 4, { lineBreak: false });
      }
    });
    this.y += Math.ceil(ts.length / col) * (th + gap) + 8;
  }

  /** Barres empilées jour par jour : vidéo (en bas) + lecture, en minutes. */
  activite(jours: { jour: string; lectureSec: number; videoSec: number }[]) {
    const d = this.doc;
    const h = 170;
    this.assurer(h + 10);
    const x0 = M + 34;
    const y0 = this.y + 22;
    const pw = CW - 40;
    const ph = h - 50;
    d.roundedRect(M, this.y, CW, h, 12).fill(C.fond);
    // légende
    let lx = M + CW - 170;
    for (const [lab, col] of [
      ['Lecture', LECTURE],
      ['Vidéo', VIDEO],
    ] as const) {
      d.roundedRect(lx, this.y + 9, 9, 9, 2).fill(col);
      d.font('Helvetica')
        .fontSize(8)
        .fillColor(C.texte)
        .text(lab, lx + 13, this.y + 9.5, {
          lineBreak: false,
        });
      lx += 70;
    }
    const mins = jours.map((j) => (j.lectureSec + j.videoSec) / 60);
    const max = Math.max(...mins, 0);
    if (max <= 0) {
      d.font('Helvetica-Oblique')
        .fontSize(10)
        .fillColor(C.pale)
        .text('Aucune activité enregistrée sur la période.', M, this.y + h / 2 - 5, {
          width: CW,
          align: 'center',
        });
      this.y += h + 14;
      return;
    }
    const pas =
      [5, 10, 15, 30, 60, 120, 240, 480, 960].find((p) => p * 4 >= max) ?? Math.ceil(max / 4);
    const top = pas * 4;
    for (let k = 0; k <= 4; k++) {
      const gy = y0 + ph - (ph * k) / 4;
      d.moveTo(x0, gy)
        .lineTo(x0 + pw, gy)
        .lineWidth(0.5);
      if (k) d.dash(2, { space: 3 });
      d.stroke(k ? C.ligne : C.pale);
      d.undash();
      d.font('Helvetica')
        .fontSize(7)
        .fillColor(C.pale)
        .text(pas * k >= 60 ? `${(pas * k) / 60} h` : `${pas * k}`, M + 2, gy - 3.5, {
          width: 28,
          align: 'right',
        });
    }
    const n = jours.length;
    const slot = pw / n;
    const bw = Math.max(1.2, Math.min(18, slot * 0.68));
    const r = Math.min(2.5, bw / 2);
    const tous = Math.ceil(n / 10);
    jours.forEach((j, i) => {
      const cx = x0 + slot * i + slot / 2;
      const hv = (ph * j.videoSec) / 60 / top;
      const hl = (ph * Math.max(0, j.lectureSec)) / 60 / top;
      const base = y0 + ph;
      if (hv > 0.3) {
        d.roundedRect(cx - bw / 2, base - hv, bw, hv, r).fill(VIDEO);
        d.rect(cx - bw / 2, base - Math.min(hv, r), bw, Math.min(hv, r)).fill(VIDEO);
      }
      if (hl > 0.3) {
        const yb = base - hv - (hv > 0.3 ? 1 : 0);
        d.roundedRect(cx - bw / 2, yb - hl, bw, hl, r).fill(LECTURE);
        d.rect(cx - bw / 2, yb - Math.min(hl, r), bw, Math.min(hl, r)).fill(LECTURE);
      }
      if (i % tous === 0 || i === n - 1)
        d.font('Helvetica')
          .fontSize(6.8)
          .fillColor(C.doux)
          .text(jourCourt(j.jour), cx - 15, base + 5, { width: 30, align: 'center' });
    });
    d.font('Helvetica')
      .fontSize(7)
      .fillColor(C.pale)
      .text('minutes', M + 2, y0 - 14, {
        lineBreak: false,
      });
    this.y += h + 14;
  }

  /** Anneau avec légende, dans un cadre de largeur `w` à partir de `x`. */
  anneau(
    x: number,
    y: number,
    w: number,
    titre: string,
    segs: { label: string; v: number; c: string }[],
    centre: string,
    centreSous: string,
  ) {
    const d = this.doc;
    const h = 170;
    d.roundedRect(x, y, w, h, 12).fill(C.fond);
    d.font('Helvetica-Bold')
      .fontSize(10)
      .fillColor(C.encre)
      .text(titre, x + 14, y + 12, {
        width: w - 28,
        lineBreak: false,
        ellipsis: true,
        height: 13,
      });
    const cx = x + 66;
    const cy = y + 98;
    const R = 48;
    const ri = 32;
    const tot = segs.reduce((s, g) => s + g.v, 0);
    if (tot <= 0)
      d.circle(cx, cy, R)
        .lineWidth(R - ri)
        .stroke(C.ligne);
    let a = -Math.PI / 2;
    for (const s of segs) {
      if (s.v <= 0) continue;
      const da = (2 * Math.PI * s.v) / tot;
      if (da >= 2 * Math.PI - 1e-6) {
        d.circle(cx, cy, (R + ri) / 2)
          .lineWidth(R - ri)
          .stroke(s.c);
      } else {
        const p = (rr: number, t: number) => `${cx + rr * Math.cos(t)} ${cy + rr * Math.sin(t)}`;
        const large = da > Math.PI ? 1 : 0;
        d.path(
          `M ${p(R, a)} A ${R} ${R} 0 ${large} 1 ${p(R, a + da)} L ${p(ri, a + da)} A ${ri} ${ri} 0 ${large} 0 ${p(ri, a)} Z`,
        ).fill(s.c);
        d.moveTo(cx + ri * Math.cos(a), cy + ri * Math.sin(a))
          .lineTo(cx + R * Math.cos(a), cy + R * Math.sin(a))
          .lineWidth(2)
          .stroke(C.fond);
      }
      a += da;
    }
    d.font('Helvetica-Bold')
      .fontSize(16)
      .fillColor(C.encre)
      .text(centre, cx - 30, cy - 11, { width: 60, align: 'center' });
    d.font('Helvetica')
      .fontSize(6.8)
      .fillColor(C.doux)
      .text(centreSous, cx - 30, cy + 7, { width: 60, align: 'center' });
    let ly = y + 50;
    for (const s of segs) {
      d.roundedRect(x + 128, ly, 10, 10, 3).fill(s.c);
      d.font('Helvetica')
        .fontSize(8.2)
        .fillColor(C.texte)
        .text(s.label, x + 143, ly + 1, {
          width: w - 143 - 30,
          lineBreak: false,
          ellipsis: true,
          height: 13,
        });
      d.font('Helvetica-Bold')
        .fontSize(8.5)
        .fillColor(C.encre)
        .text(String(s.v), x + w - 34, ly + 1, { width: 20, align: 'right' });
      ly += 22;
    }
    return h;
  }

  /** Barres horizontales (valeur 0-1) dans un cadre. */
  barres(
    x: number,
    y: number,
    w: number,
    titre: string,
    lignes: { label: string; v: number | null; txt: string; c?: string }[],
    hMin = 170,
  ) {
    const d = this.doc;
    const h = Math.max(hMin, 40 + lignes.length * 24);
    d.roundedRect(x, y, w, h, 12).fill(C.fond);
    d.font('Helvetica-Bold')
      .fontSize(10)
      .fillColor(C.encre)
      .text(titre, x + 14, y + 12, {
        width: w - 28,
        lineBreak: false,
        ellipsis: true,
        height: 13,
      });
    if (!lignes.length)
      d.font('Helvetica-Oblique')
        .fontSize(9)
        .fillColor(C.pale)
        .text('Aucune donnée sur la période.', x, y + h / 2 - 5, { width: w, align: 'center' });
    lignes.forEach((l, i) => {
      const ly = y + 36 + i * 24;
      d.font('Helvetica')
        .fontSize(8.3)
        .fillColor(C.texte)
        .text(l.label, x + 14, ly, {
          width: w - 90,
          lineBreak: false,
          ellipsis: true,
          height: 13,
        });
      d.font('Helvetica-Bold')
        .fontSize(8.3)
        .fillColor(C.encre)
        .text(l.txt, x + w - 84, ly, { width: 70, align: 'right', lineBreak: false });
      const bx = x + 14;
      const bw = w - 28;
      d.roundedRect(bx, ly + 11, bw, 6, 3).fill(C.ligne);
      const v = Math.max(0, Math.min(1, l.v ?? 0));
      if (v > 0) d.roundedRect(bx, ly + 11, Math.max(6, bw * v), 6, 3).fill(l.c ?? C.violet);
    });
    return h;
  }

  tableau(cols: Colonne[], lignes: Cellule[][], vide = 'Aucune donnée.') {
    const d = this.doc;
    const tot = cols.reduce((s, c) => s + c.w, 0);
    const ws = cols.map((c) => (c.w * CW) / tot);
    const rh = 21;
    const tete = () => {
      d.roundedRect(M, this.y, CW, rh, 6).fill(C.violetPale);
      let x = M;
      cols.forEach((c, i) => {
        d.font('Helvetica-Bold')
          .fontSize(7.8)
          .fillColor('#4c1d95')
          .text(c.titre, x + 8, this.y + 7, {
            width: ws[i]! - 16,
            align: c.align ?? 'left',
            lineBreak: false,
            ellipsis: true,
            height: 13,
          });
        x += ws[i]!;
      });
      this.y += rh;
    };
    this.assurer(rh * 3);
    tete();
    if (!lignes.length) {
      d.font('Helvetica-Oblique')
        .fontSize(8.5)
        .fillColor(C.pale)
        .text(vide, M + 8, this.y + 7, { width: CW - 16 });
      this.y += rh + 12;
      return;
    }
    lignes.forEach((l, k) => {
      if (this.y + rh > BAS) {
        this.page();
        tete();
      }
      if (k % 2) d.rect(M, this.y, CW, rh).fill(C.fond);
      let x = M;
      l.forEach((cell, i) => {
        const c = cols[i]!;
        const cw = ws[i]!;
        if (typeof cell === 'string') {
          d.font(i === 0 ? 'Helvetica-Bold' : 'Helvetica')
            .fontSize(8.2)
            .fillColor(i === 0 ? C.encre : C.texte)
            .text(cell, x + 8, this.y + 7, {
              width: cw - 16,
              align: c.align ?? 'left',
              lineBreak: false,
              ellipsis: true,
              height: 13,
            });
        } else {
          d.font('Helvetica-Bold').fontSize(7.3);
          const tw = Math.min(cw - 12, d.widthOfString(cell.t) + 18);
          const cx =
            c.align === 'center'
              ? x + (cw - tw) / 2
              : c.align === 'right'
                ? x + cw - tw - 6
                : x + 6;
          d.roundedRect(cx, this.y + 4, tw, 13, 6.5).fill(cell.bg);
          d.fillColor(cell.c).text(cell.t, cx + 7, this.y + 7.4, {
            width: tw - 14,
            lineBreak: false,
            ellipsis: true,
            height: 13,
          });
        }
        x += cw;
      });
      d.moveTo(M, this.y + rh)
        .lineTo(M + CW, this.y + rh)
        .lineWidth(0.4)
        .stroke(C.ligne);
      this.y += rh;
    });
    this.y += 14;
  }

  encadre(titre: string, points: string[], couleur: string, fond: string) {
    const d = this.doc;
    if (!points.length) return;
    d.font('Helvetica').fontSize(9);
    const hs = points.map((p) => d.heightOfString(p, { width: CW - 52 }));
    const h = 38 + hs.reduce((s, x) => s + x + 6, 0);
    this.assurer(h + 10);
    d.roundedRect(M, this.y, CW, h, 12).fill(fond);
    d.roundedRect(M, this.y, 5, h, 2.5).fill(couleur);
    d.font('Helvetica-Bold')
      .fontSize(10.5)
      .fillColor(couleur)
      .text(titre, M + 20, this.y + 13);
    let py = this.y + 32;
    points.forEach((p, i) => {
      d.circle(M + 25, py + 4.5, 2.4).fill(couleur);
      d.font('Helvetica')
        .fontSize(9)
        .fillColor(C.texte)
        .text(p, M + 34, py, { width: CW - 52 });
      py += hs[i]! + 6;
    });
    this.y += h + 14;
  }

  espace(h: number) {
    this.y += h;
  }

  duo(a: Anneau, b: Barres) {
    const demi = (CW - 12) / 2;
    const h1 = this.anneau(M, this.y, demi, a.titre, a.segs, a.centre, a.centreSous);
    const h2 = this.barres(M + demi + 12, this.y, demi, b.titre, b.lignes, b.hMin);
    this.espace(Math.max(h1, h2) + 16);
  }

  barresPleines(b: Barres) {
    this.assurer(40 + b.lignes.length * 24);
    const h = this.barres(M, this.y, CW, b.titre, b.lignes, b.hMin ?? 0);
    this.espace(h + 16);
  }

  /** Courbes d'un taux (0-100 %) semaine par semaine ; les semaines sans donnée coupent le trait. */
  courbe(c: Courbe) {
    const d = this.doc;
    const h = 170;
    this.assurer(h + 10);
    const x0 = M + 34;
    const y0 = this.y + 26;
    const pw = CW - 48;
    const ph = h - 56;
    d.roundedRect(M, this.y, CW, h, 12).fill(C.fond);
    d.font('Helvetica-Bold')
      .fontSize(9)
      .fillColor(C.encre)
      .text(c.titre, M + 12, this.y + 9, {
        lineBreak: false,
      });
    let lx = M + CW - 12 - c.series.length * 90;
    for (const s of c.series) {
      d.moveTo(lx, this.y + 13)
        .lineTo(lx + 16, this.y + 13)
        .lineWidth(s.pointilles ? 1.5 : 2.2);
      if (s.pointilles) d.dash(3, { space: 2 });
      d.stroke(s.c);
      d.undash();
      d.font('Helvetica')
        .fontSize(8)
        .fillColor(C.texte)
        .text(s.label, lx + 20, this.y + 9.5, {
          lineBreak: false,
        });
      lx += 90;
    }
    for (const v of [0, 0.5, 1]) {
      const gy = y0 + ph * (1 - v);
      d.moveTo(x0, gy)
        .lineTo(x0 + pw, gy)
        .lineWidth(0.5);
      if (v) d.dash(2, { space: 3 });
      d.stroke(v ? C.ligne : C.pale);
      d.undash();
      d.font('Helvetica')
        .fontSize(7)
        .fillColor(C.pale)
        .text(`${v * 100} %`, M + 2, gy - 3.5, { width: 28, align: 'right' });
    }
    const n = c.etiquettes.length;
    const x = (i: number) => x0 + (n <= 1 ? 0 : (i / (n - 1)) * pw);
    const y = (v: number) => y0 + ph * (1 - v);
    for (const s of c.series) {
      let ouvert = false;
      s.points.forEach((v, i) => {
        if (v === null) {
          ouvert = false;
          return;
        }
        if (!ouvert) d.moveTo(x(i), y(v));
        else d.lineTo(x(i), y(v));
        ouvert = true;
      });
      d.lineWidth(s.pointilles ? 1.5 : 2.2);
      if (s.pointilles) d.dash(3, { space: 2 });
      d.stroke(s.c);
      d.undash();
      if (!s.pointilles)
        s.points.forEach((v, i) => {
          if (v !== null) d.circle(x(i), y(v), 2.6).fill(s.c);
        });
    }
    c.etiquettes.forEach((e, i) => {
      if (i % 2 === 0 || i === n - 1)
        d.font('Helvetica')
          .fontSize(6.8)
          .fillColor(C.doux)
          .text(e, x(i) - 15, y0 + ph + 6, { width: 30, align: 'center' });
    });
    this.y += h + 14;
  }
}

// =====================================================================================
export async function rendreClasse(s: StatsClasse, meta: MetaRapport): Promise<Buffer> {
  const r = new Rapport('Rapport de classe', meta);
  composerClasse(r, s, meta);
  return r.fin();
}

export async function rendreEleve(s: StatsEleve, meta: MetaRapport): Promise<Buffer> {
  const r = new Rapport('Rapport individuel', meta);
  composerEleve(r, s, meta);
  return r.fin();
}

export async function rendreEtablissement(
  s: StatsEtablissement,
  meta: MetaRapport,
): Promise<Buffer> {
  const r = new Rapport('Rapport d’établissement', meta);
  composerEtablissement(r, s, meta);
  return r.fin();
}
