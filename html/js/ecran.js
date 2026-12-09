/**
 * Écran de l'oscilloscope (Canvas) : grille 10 × 8 DIV, graduations de
 * 0,2 DIV sur les axes centraux, trace, curseurs déplaçables.
 * Les positions sont en divisions : x de −5 à 5, y de −4 à 4.
 */
import { SH_LISTE, SV_LISTE, tensionAffichee, instantDepart } from './signal.js';
import { clamp, si } from './format.js';

/**
 * Couleurs de l'écran selon le thème de la page (html[data-theme]) :
 * clair = écran vert pâle et trace rouge (applet d'origine), sombre = écran à phosphore vert.
 */
const THEMES = {
  clair: {
    bord: '#ffffff',
    fond: '#e4efe1',
    grille: '#3c9a3c',
    axe: '#2d7d2d',
    trace: 'rgb(220, 20, 60)',
    halo: null,
    curT: '#1e5bd8',
    curU: '#8a2be2',
    niveau: '#e07b00',
    texte: '#123',
    etiquette: 'rgba(255,255,255,0.9)',
    contour: '#fff',
  },
  sombre: {
    bord: '#05090d',
    fond: '#061a10',
    grille: 'rgba(74, 222, 128, 0.26)',
    axe: 'rgba(134, 239, 172, 0.75)',
    trace: '#8dff7a',
    halo: 'rgba(141, 255, 122, 0.75)',
    curT: '#38bdf8',
    curU: '#e879f9',
    niveau: '#fb923c',
    texte: '#d1fae5',
    etiquette: 'rgba(3, 12, 8, 0.88)',
    contour: '#061a10',
  },
};
let COUL = THEMES.clair;
const themeCourant = () => (COUL = THEMES[document.documentElement.dataset.theme] || THEMES.clair);

export class Ecran {
  constructor(canvas, etat, onCurseur) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.etat = etat;
    this.onCurseur = onCurseur;
    this.prise = null; // élément en cours de déplacement
    this.lier();
  }

  /** Dimensionne : chaque subdivision vaut un nombre entier de pixels physiques. */
  dimensionner(largeurDispo) {
    const dpr = window.devicePixelRatio || 1;
    const marge = Math.round(2 * dpr);
    const sub = Math.max(4, Math.floor((largeurDispo * dpr - 2 * marge) / 50));
    const div = sub * 5;
    const W = 10 * div + 2 * marge;
    const H = 8 * div + 2 * marge;
    this.g = { dpr, marge, div, W, H };
    if (this.c.width !== W) this.c.width = W;
    if (this.c.height !== H) this.c.height = H;
    this.c.style.width = `${W / dpr}px`;
    this.c.style.height = `${H / dpr}px`;
  }

  x(d) {
    return this.g.marge + (d + 5) * this.g.div;
  }
  y(d) {
    return this.g.marge + (4 - d) * this.g.div;
  }

  dessiner() {
    const { ctx, g } = this;
    const e = this.etat;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    themeCourant();
    ctx.fillStyle = COUL.bord;
    ctx.fillRect(0, 0, g.W, g.H);
    ctx.fillStyle = COUL.fond;
    ctx.fillRect(this.x(-5), this.y(4), 10 * g.div, 8 * g.div);
    this.grille();
    this.trace();
    if (e.lycee && !e.auto) this.ligneNiveau();
    this.repereZero();
    if (e.curT) this.curseursTemps();
    if (e.curU) this.curseursTension();
  }

  grille() {
    const { ctx, g } = this;
    const px = (v) => Math.round(v) + 0.5;
    const ep = Math.max(1, Math.round(g.dpr));
    ctx.lineWidth = ep;
    ctx.strokeStyle = COUL.grille;
    ctx.beginPath();
    for (let i = -5; i <= 5; i++) {
      ctx.moveTo(px(this.x(i)), this.y(4));
      ctx.lineTo(px(this.x(i)), this.y(-4));
    }
    for (let j = -4; j <= 4; j++) {
      ctx.moveTo(this.x(-5), px(this.y(j)));
      ctx.lineTo(this.x(5), px(this.y(j)));
    }
    ctx.stroke();
    // axes centraux plus marqués, graduations tous les 0,2 DIV
    ctx.strokeStyle = COUL.axe;
    ctx.lineWidth = Math.max(2, Math.round(1.6 * g.dpr));
    ctx.beginPath();
    ctx.moveTo(this.x(0), this.y(4));
    ctx.lineTo(this.x(0), this.y(-4));
    ctx.moveTo(this.x(-5), this.y(0));
    ctx.lineTo(this.x(5), this.y(0));
    ctx.stroke();
    const t = Math.max(3, Math.round(g.div * 0.08));
    ctx.lineWidth = ep;
    ctx.beginPath();
    for (let k = -25; k <= 25; k++) {
      const X = px(this.x(k / 5));
      ctx.moveTo(X, this.y(0) - t);
      ctx.lineTo(X, this.y(0) + t);
    }
    for (let k = -20; k <= 20; k++) {
      const Y = px(this.y(k / 5));
      ctx.moveTo(this.x(0) - t, Y);
      ctx.lineTo(this.x(0) + t, Y);
    }
    ctx.stroke();
  }

  trace() {
    const { ctx, g } = this;
    const e = this.etat;
    const t0 = instantDepart(e);
    if (t0 === null) {
      this.message('Pas de déclenchement : ajustez le niveau');
      return;
    }
    const sh = SH_LISTE[e.shIndex];
    const sv = SV_LISTE[e.svIndex];
    const n = 10 * g.div * 4; // 4 points par pixel physique
    ctx.save();
    ctx.beginPath();
    ctx.rect(this.x(-5), this.y(4), 10 * g.div, 8 * g.div);
    ctx.clip();
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const xd = -5 + (10 * i) / n;
      const v = tensionAffichee(e, t0 + (xd + 5) * sh);
      const Y = clamp(this.y(v / sv + e.ypos), -g.H, 2 * g.H);
      if (i === 0) ctx.moveTo(this.x(xd), Y);
      else ctx.lineTo(this.x(xd), Y);
    }
    ctx.strokeStyle = COUL.trace;
    if (COUL.halo) {
      ctx.shadowColor = COUL.halo; // lueur du phosphore
      ctx.shadowBlur = 8 * g.dpr;
    }
    ctx.lineJoin = 'round';
    ctx.lineWidth = (0.35 * e.intensite + 0.4) * g.dpr; // réglage « Intensité » (2 à 13)
    ctx.globalAlpha = Math.min(1, 0.5 + e.intensite * 0.1);
    ctx.stroke();
    ctx.restore();
  }

  message(texte) {
    const { ctx, g } = this;
    ctx.fillStyle = COUL.niveau;
    ctx.font = `600 ${Math.round(14 * g.dpr)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(texte, this.x(0), this.y(2.5));
  }

  /** Petit repère du 0 V (position verticale Ypos) sur le bord gauche. */
  repereZero() {
    const { ctx, g } = this;
    const Y = this.y(clamp(this.etat.ypos, -4, 4));
    const h = 6 * g.dpr;
    ctx.fillStyle = COUL.axe;
    ctx.beginPath();
    ctx.moveTo(this.x(-5), Y - h);
    ctx.lineTo(this.x(-5) + 1.4 * h, Y);
    ctx.lineTo(this.x(-5), Y + h);
    ctx.closePath();
    ctx.fill();
  }

  ligneNiveau() {
    const { ctx, g } = this;
    ctx.save();
    ctx.strokeStyle = COUL.niveau;
    ctx.setLineDash([6 * g.dpr, 4 * g.dpr]);
    ctx.lineWidth = g.dpr;
    const Y = Math.round(this.y(this.etat.niveau)) + 0.5;
    ctx.beginPath();
    ctx.moveTo(this.x(-5), Y);
    ctx.lineTo(this.x(5), Y);
    ctx.stroke();
    ctx.restore();
  }

  etiquette(texte, X, Y, couleur) {
    const { ctx, g } = this;
    ctx.font = `600 ${Math.round(13 * g.dpr)}px system-ui, sans-serif`;
    const w = ctx.measureText(texte).width + 10 * g.dpr;
    const h = 20 * g.dpr;
    const bx = clamp(X - w / 2, this.x(-5) + 2, this.x(5) - w - 2);
    const by = clamp(Y - h / 2, this.y(4) + 2, this.y(-4) - h - 2);
    ctx.fillStyle = COUL.etiquette;
    ctx.strokeStyle = couleur;
    ctx.lineWidth = g.dpr;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, w, h, 4 * g.dpr);
    else ctx.rect(bx, by, w, h);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = couleur;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(texte, bx + w / 2, by + h / 2 + 0.5 * g.dpr);
  }

  poignee(X, Y, couleur) {
    const { ctx, g } = this;
    ctx.fillStyle = couleur;
    ctx.beginPath();
    ctx.arc(X, Y, 6 * g.dpr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COUL.contour;
    ctx.lineWidth = 2 * g.dpr;
    ctx.stroke();
  }

  fleche(x1, y1, x2, y2, couleur) {
    const { ctx, g } = this;
    const a = Math.atan2(y2 - y1, x2 - x1);
    const L = 8 * g.dpr;
    ctx.strokeStyle = couleur;
    ctx.fillStyle = couleur;
    ctx.lineWidth = 1.5 * g.dpr;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    for (const [x, y, s] of [
      [x2, y2, 0],
      [x1, y1, Math.PI],
    ]) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - L * Math.cos(a + s - 0.4), y - L * Math.sin(a + s - 0.4));
      ctx.lineTo(x - L * Math.cos(a + s + 0.4), y - L * Math.sin(a + s + 0.4));
      ctx.closePath();
      ctx.fill();
    }
  }

  ligne(x1, y1, x2, y2, couleur) {
    const { ctx, g } = this;
    ctx.save();
    ctx.strokeStyle = couleur;
    ctx.lineWidth = Math.max(1, Math.round(1.5 * g.dpr));
    ctx.setLineDash([7 * g.dpr, 4 * g.dpr]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  /** Deux curseurs verticaux : mesure d'une durée Δt. */
  curseursTemps() {
    const c = this.etat.cur;
    for (const xd of [c.xA, c.xB]) this.ligne(this.x(xd), this.y(4), this.x(xd), this.y(-4), COUL.curT);
    const Y = this.y(c.yT);
    if (Math.abs(c.xB - c.xA) > 0.05) this.fleche(this.x(c.xA), Y, this.x(c.xB), Y, COUL.curT);
    this.poignee(this.x(c.xA), Y, COUL.curT);
    this.poignee(this.x(c.xB), Y, COUL.curT);
    const dt = Math.abs(c.xB - c.xA) * SH_LISTE[this.etat.shIndex];
    this.etiquette(`Δt = ${si(dt, 's')}`, this.x((c.xA + c.xB) / 2), Y - 16 * this.g.dpr, COUL.curT);
  }

  /** Deux curseurs horizontaux : mesure d'une tension ΔU. */
  curseursTension() {
    const c = this.etat.cur;
    for (const yd of [c.yD, c.yE]) this.ligne(this.x(-5), this.y(yd), this.x(5), this.y(yd), COUL.curU);
    const X = this.x(c.xV);
    if (Math.abs(c.yD - c.yE) > 0.05) this.fleche(X, this.y(c.yD), X, this.y(c.yE), COUL.curU);
    this.poignee(X, this.y(c.yD), COUL.curU);
    this.poignee(X, this.y(c.yE), COUL.curU);
    const du = Math.abs(c.yD - c.yE) * SV_LISTE[this.etat.svIndex];
    this.etiquette(`ΔU = ${si(du, 'V')}`, X + 52 * this.g.dpr, this.y((c.yD + c.yE) / 2), COUL.curU);
  }

  /** Élément de curseur sous le pointeur (poignée d'abord, puis ligne). */
  saisir(px, py, tol) {
    const e = this.etat;
    const c = e.cur;
    const cand = [];
    if (e.curT) {
      for (const k of ['xA', 'xB']) {
        const d = Math.hypot(px - this.x(c[k]), py - this.y(c.yT));
        if (d < tol * 1.6) cand.push({ k, poignee: true, d: d - 1000 });
        const dl = Math.abs(px - this.x(c[k]));
        if (dl < tol) cand.push({ k, poignee: false, d: dl });
      }
    }
    if (e.curU) {
      for (const k of ['yD', 'yE']) {
        const d = Math.hypot(px - this.x(c.xV), py - this.y(c[k]));
        if (d < tol * 1.6) cand.push({ k, poignee: true, d: d - 1000 });
        const dl = Math.abs(py - this.y(c[k]));
        if (dl < tol) cand.push({ k, poignee: false, d: dl });
      }
    }
    cand.sort((a, b) => a.d - b.d);
    return cand[0] || null;
  }

  lier() {
    const pos = (ev) => {
      const r = this.c.getBoundingClientRect();
      return [((ev.clientX - r.left) * this.c.width) / r.width, ((ev.clientY - r.top) * this.c.height) / r.height];
    };
    const enDiv = (px, py) => [(px - this.g.marge) / this.g.div - 5, 4 - (py - this.g.marge) / this.g.div];
    const arrondi = (v) => Math.round(v * 10) / 10; // aimant : 0,1 DIV

    this.c.addEventListener('pointerdown', (ev) => {
      if (!this.g) return;
      const [px, py] = pos(ev);
      const tol = (ev.pointerType === 'touch' ? 20 : 9) * this.g.dpr;
      const p = this.saisir(px, py, tol);
      if (!p) return;
      ev.preventDefault();
      this.prise = { ...p, id: ev.pointerId };
      try {
        this.c.setPointerCapture(ev.pointerId);
      } catch {
        /* sans conséquence */
      }
    });
    this.c.addEventListener('pointermove', (ev) => {
      if (!this.g) return;
      const [px, py] = pos(ev);
      const [xd, yd] = enDiv(px, py);
      if (this.prise && this.prise.id === ev.pointerId) {
        const c = this.etat.cur;
        const k = this.prise.k;
        if (k[0] === 'x') {
          c[k] = clamp(arrondi(xd), -5, 5);
          if (this.prise.poignee) c.yT = clamp(arrondi(yd), -3.8, 3.8);
        } else {
          c[k] = clamp(arrondi(yd), -4, 4);
          if (this.prise.poignee) c.xV = clamp(arrondi(xd), -4.8, 4.8);
        }
        this.onCurseur();
        return;
      }
      if (ev.pointerType === 'mouse') {
        const p = this.saisir(px, py, 9 * this.g.dpr);
        this.c.style.cursor = !p ? '' : p.poignee ? 'move' : p.k[0] === 'x' ? 'ew-resize' : 'ns-resize';
      }
    });
    const fin = () => (this.prise = null);
    this.c.addEventListener('pointerup', fin);
    this.c.addEventListener('pointercancel', fin);
  }
}
