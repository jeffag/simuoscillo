/**
 * Mise en forme des nombres en français (virgule décimale, préfixes SI).
 */

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

const PREFIXES = { '-9': 'n', '-6': 'µ', '-3': 'm', 0: '', 3: 'k', 6: 'M' };

/** Nombre avec virgule : nombre(2.5, 1) → « 2,5 ». */
export function nombre(v, decimales = 2) {
  if (!Number.isFinite(v)) return '—';
  let s = v.toFixed(decimales);
  if (/^-0(\.0*)?$/.test(s)) s = s.slice(1);
  return s.replace('.', ',').replace('-', '−');
}

/** Nombre sans zéros inutiles : propre(2.50) → « 2,5 ». */
export function propre(v, chiffres = 3) {
  if (!Number.isFinite(v)) return '—';
  if (v === 0) return '0';
  return String(Number(v.toPrecision(chiffres))).replace('.', ',').replace('-', '−');
}

/** Valeur avec préfixe SI : si(0.002, 's') → « 2 ms ». */
export function si(v, unite, chiffres = 3) {
  if (!Number.isFinite(v)) return '—';
  if (Math.abs(v) < 1e-15) return `0 ${unite}`;
  let e = clamp(Math.floor(Math.log10(Math.abs(v)) / 3) * 3, -9, 6);
  let m = Number((v / 10 ** e).toPrecision(chiffres));
  if (Math.abs(m) >= 1000 && e < 6) {
    e += 3;
    m = Number((v / 10 ** e).toPrecision(chiffres));
  }
  return `${String(m).replace('.', ',').replace('-', '−')} ${PREFIXES[e]}${unite}`;
}

/** Lit un nombre saisi par l'élève (« 2,5 », « 0.25 », « 1e3 »). NaN si invalide. */
export function lireNombre(texte) {
  const s = String(texte).trim().replace(/\s+/g, '').replace(',', '.').replace('−', '-');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return NaN;
  return parseFloat(s);
}

const EXPOSANTS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
/** Écriture scientifique : « 5,7 × 10⁴ ». */
export function scientifique(mantisse, exposant) {
  const exp = String(exposant)
    .split('')
    .map((c) => (c === '-' ? '⁻' : EXPOSANTS[c]))
    .join('');
  return `${propre(mantisse, 3)} × 10${exp}`;
}
