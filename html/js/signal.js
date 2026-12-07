/**
 * GBF simulé et calibres de l'oscilloscope.
 * Calibres et formes repris de l'applet GeoGebra « Oscilloscope » (G. Claudel).
 */

/** Base de temps SH (s/DIV) : 0,5 µs → 0,5 s. */
export const SH_LISTE = [
  5e-7, 1e-6, 2e-6, 5e-6, 1e-5, 2e-5, 5e-5, 1e-4, 2e-4, 5e-4, 1e-3, 2e-3, 5e-3, 1e-2, 2e-2, 5e-2, 0.1, 0.2, 0.5,
];

/** Sensibilité verticale SV (V/DIV) : 5 mV → 10 V. */
export const SV_LISTE = [0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10];

export const FORMES = [
  { id: 'sinus', label: 'sinusoïdal' },
  { id: 'carre', label: 'carré' },
  { id: 'triangle', label: 'triangulaire' },
];

/** Libellé d'un calibre : 0.002 → « 2 ms/DIV ». */
export function libelleCalibre(v, unite) {
  const [m, p] = v >= 1 ? [v, ''] : v >= 1e-3 ? [v * 1e3, 'm'] : [v * 1e6, 'µ'];
  return `${String(Number(m.toPrecision(3))).replace('.', ',')} ${p}${unite}/DIV`;
}

/** Fréquence réglée sur le GBF : f = a × 10^n. */
export const frequence = (g) => g.mantisse * 10 ** g.decade;

/**
 * Forme normalisée entre −1 et +1.
 * p : temps en nombre de périodes ; alpha : rapport cyclique (carré) ou symétrie (triangle).
 */
export function forme(id, p, alpha = 0.5) {
  p -= Math.floor(p);
  if (id === 'sinus') return Math.sin(2 * Math.PI * p);
  if (id === 'carre') return p < alpha ? 1 : -1;
  // triangle : passe par 0 en montant à p = 0
  const a = Math.min(Math.max(alpha, 0.01), 0.99);
  let q = p + a / 2;
  q -= Math.floor(q);
  return q < a ? -1 + (2 * q) / a : 1 - (2 * (q - a)) / (1 - a);
}

/** Tension délivrée par le GBF à l'instant t. */
export function tensionGBF(g, t) {
  return g.U0 + g.umax * forme(g.forme, frequence(g) * t, g.alpha);
}

/** Valeur moyenne du signal du GBF. */
export function moyenne(g) {
  if (g.forme === 'carre') return g.U0 + (2 * g.alpha - 1) * g.umax;
  return g.U0;
}

/** Valeur efficace vraie (composante continue comprise), calculée sur une période. */
export function efficace(g) {
  const N = 2000;
  let s = 0;
  for (let i = 0; i < N; i++) {
    const u = g.U0 + g.umax * forme(g.forme, (i + 0.5) / N, g.alpha);
    s += u * u;
  }
  return Math.sqrt(s / N);
}

/** Tension vue par l'oscilloscope (GND : 0 V ; AC : composante continue retirée). */
export function tensionAffichee(etat, t) {
  if (etat.gnd) return 0;
  const g = etat.gbf;
  const u = tensionGBF(g, t);
  return etat.lycee && etat.ac ? u - moyenne(g) : u;
}

/**
 * Instant affiché au bord gauche de l'écran.
 * Mode « Auto » : le signal commence au début de sa période.
 * Déclenchement « Normal » (options lycée) : premier passage par le niveau
 * choisi sur le front choisi ; null si le niveau n'est jamais atteint.
 */
export function instantDepart(etat) {
  if (!etat.lycee || etat.auto || etat.gnd) return 0;
  const T = 1 / frequence(etat.gbf);
  const sv = SV_LISTE[etat.svIndex];
  const niveau = sv * (etat.niveau - etat.ypos); // en volts
  const dessus = (t) => tensionAffichee(etat, t) >= niveau;
  const N = 2000;
  let t0 = 0;
  let a0 = dessus(0);
  for (let i = 1; i <= N; i++) {
    const t1 = (T * 1.001 * i) / N;
    const a1 = dessus(t1);
    if (etat.montant ? !a0 && a1 : a0 && !a1) {
      let lo = t0;
      let hi = t1;
      for (let k = 0; k < 40; k++) {
        const mid = (lo + hi) / 2;
        if (dessus(mid) === etat.montant) hi = mid;
        else lo = mid;
      }
      return hi;
    }
    t0 = t1;
    a0 = a1;
  }
  return null;
}
