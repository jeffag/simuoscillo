/**
 * Commutateur rotatif (SH, SV) dessiné en SVG, à la manière de l'applet GeoGebra :
 * une couronne de secteurs étiquetés et une aiguille.
 *  - clic ou glisser sur la couronne : choisit le calibre visé
 *  - molette, flèches du clavier : calibre suivant / précédent
 */
const NS = 'http://www.w3.org/2000/svg';
const DEBUT = -140; // angle du premier calibre (degrés, 0 = en haut, sens horaire)
const COURSE = 280; // course totale

const rad = (deg) => ((deg - 90) * Math.PI) / 180;
const pt = (r, deg) => [r * Math.cos(rad(deg)), r * Math.sin(rad(deg))];

function el(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.append(e);
  return e;
}

/** Secteur de couronne entre les rayons r1 < r2 et les angles a1 < a2. */
function secteur(r1, r2, a1, a2) {
  const [x1, y1] = pt(r2, a1);
  const [x2, y2] = pt(r2, a2);
  const [x3, y3] = pt(r1, a2);
  const [x4, y4] = pt(r1, a1);
  const large = a2 - a1 > 180 ? 1 : 0;
  return `M${x1} ${y1} A${r2} ${r2} 0 ${large} 1 ${x2} ${y2} L${x3} ${y3} A${r1} ${r1} 0 ${large} 0 ${x4} ${y4}Z`;
}

export class Dial {
  /**
   * @param {HTMLElement} conteneur
   * @param {{valeurs:number[], etiquettes:string[], zones:{de:number,a:number,unite:string,couleur:string}[],
   *          index:number, nom:string, texte:(i:number)=>string, onChange:(i:number)=>void}} o
   */
  constructor(conteneur, o) {
    this.o = o;
    this.index = o.index;
    this.n = o.valeurs.length;
    this.pas = COURSE / this.n;

    const svg = el('svg', { viewBox: '-114 -114 228 228', class: 'dial', role: 'slider', tabindex: '0' });
    svg.setAttribute('aria-label', o.nom);
    this.svg = svg;

    // zones d'unités (µs / ms / s, mV / V)
    for (const z of o.zones) {
      const a1 = this.angle(z.a);
      const a2 = this.angle(z.de) + this.pas;
      el('path', { d: secteur(58, 96, a1, a2), fill: z.couleur, class: 'dial-zone' }, svg);
      const [x, y] = pt(106, (a1 + a2) / 2);
      const t = el('text', { x: x.toFixed(1), y: y.toFixed(1), class: 'dial-unite' }, null);
      t.textContent = z.unite;
      this.unites = this.unites || [];
      this.unites.push(t);
    }
    // secteurs et étiquettes
    this.secteurs = o.valeurs.map((_, i) => {
      const a1 = this.angle(i);
      const p = el('path', { d: secteur(58, 96, a1, a1 + this.pas), class: 'dial-secteur' }, svg);
      const [x, y] = pt(80, a1 + this.pas / 2);
      const t = el('text', { x: x.toFixed(1), y: (y + 3.5).toFixed(1), class: 'dial-etiquette' }, svg);
      t.textContent = o.etiquettes[i];
      return p;
    });
    this.unites.forEach((t) => svg.append(t)); // unités au premier plan
    // bouton central et aiguille
    el('circle', { r: 50, class: 'dial-fond' }, svg);
    el('circle', { r: 38, class: 'dial-anneau' }, svg);
    this.aiguille = el('line', { x1: 0, y1: 0, x2: 0, y2: -46, class: 'dial-aiguille' }, svg);
    this.pointe = el('circle', { cx: 0, cy: -46, r: 6, class: 'dial-pointe' }, svg);
    el('circle', { r: 4, class: 'dial-axe' }, svg);
    conteneur.replaceChildren(svg);

    this.lier();
    this.rendre();
  }

  /** Angle de début du secteur i : petits calibres à droite, grands à gauche (comme GeoGebra). */
  angle(i) {
    return DEBUT + (this.n - 1 - i) * this.pas;
  }

  /** Calibre le plus proche d'un point cliqué. */
  indexDepuis(e) {
    const r = this.svg.getBoundingClientRect();
    const x = e.clientX - (r.left + r.width / 2);
    const y = e.clientY - (r.top + r.height / 2);
    let a = (Math.atan2(y, x) * 180) / Math.PI + 90; // 0 = haut
    if (a > 180) a -= 360;
    const i = this.n - 1 - Math.floor((a - DEBUT) / this.pas);
    return Math.min(this.n - 1, Math.max(0, i));
  }

  choisir(i, emettre = true) {
    i = Math.min(this.n - 1, Math.max(0, i));
    if (i === this.index) return;
    this.index = i;
    this.rendre();
    if (emettre) this.o.onChange(i);
  }

  rendre() {
    const a = this.angle(this.index) + this.pas / 2;
    const [x, y] = pt(46, a);
    this.aiguille.setAttribute('x2', x.toFixed(2));
    this.aiguille.setAttribute('y2', y.toFixed(2));
    this.pointe.setAttribute('cx', x.toFixed(2));
    this.pointe.setAttribute('cy', y.toFixed(2));
    this.secteurs.forEach((s, i) => s.classList.toggle('actif', i === this.index));
    this.svg.setAttribute('aria-valuenow', String(this.index));
    this.svg.setAttribute('aria-valuemin', '0');
    this.svg.setAttribute('aria-valuemax', String(this.n - 1));
    this.svg.setAttribute('aria-valuetext', this.o.texte(this.index));
  }

  lier() {
    let actif = false;
    this.svg.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      actif = true;
      this.svg.focus({ preventScroll: true });
      try {
        this.svg.setPointerCapture(e.pointerId);
      } catch {
        /* sans conséquence */
      }
      this.choisir(this.indexDepuis(e));
    });
    this.svg.addEventListener('pointermove', (e) => actif && this.choisir(this.indexDepuis(e)));
    const fin = () => (actif = false);
    this.svg.addEventListener('pointerup', fin);
    this.svg.addEventListener('pointercancel', fin);
    let cumul = 0;
    this.svg.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        cumul += e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
        while (Math.abs(cumul) >= 90) {
          const s = Math.sign(cumul);
          cumul -= s * 90;
          this.choisir(this.index + s); // molette vers soi : calibre plus grand
        }
      },
      { passive: false }
    );
    this.svg.addEventListener('keydown', (e) => {
      const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
      if (d === undefined) return;
      e.preventDefault();
      this.choisir(this.index + d);
    });
  }
}
