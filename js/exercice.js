/**
 * Mode entraînement : un signal aléatoire est produit par le GBF, dont les
 * réglages sont masqués. L'élève règle SH et SV, mesure, puis saisit Umax,
 * Ucc, T, f (et Ueff pour un signal sinusoïdal). Tolérance : 5 %.
 */
import { SH_LISTE, SV_LISTE, frequence, efficace, libelleCalibre } from './signal.js';
import { lireNombre, nombre, si, propre } from './format.js';

const $ = (s) => document.querySelector(s);
const hasard = (liste) => liste[Math.floor(Math.random() * liste.length)];
const entier = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const TOLERANCE = 0.05;
const CLE_SCORE = 'oscillo-ciel.score';

export class Exercice {
  constructor(etat, { appliquer, masquerGBF }) {
    this.etat = etat;
    this.appliquer = appliquer;
    this.masquerGBF = masquerGBF;
    this.actif = false;
    this.verifie = false;
    this.score = this.lireScore();

    $('#nouveau').addEventListener('click', () => this.nouveau());
    $('#quitter').addEventListener('click', () => this.quitter());
    $('#questions').addEventListener('submit', (e) => {
      e.preventDefault();
      this.verifier();
    });
    $('#correction').addEventListener('click', () => this.corriger());
    this.afficherScore();
  }

  lireScore() {
    try {
      const s = JSON.parse(localStorage.getItem(CLE_SCORE) || 'null');
      if (s && Number.isFinite(s.justes) && Number.isFinite(s.total)) return s;
    } catch {
      /* stockage indisponible */
    }
    return { justes: 0, total: 0 };
  }

  afficherScore() {
    const s = this.score;
    $('#score').textContent = s.total ? `Réponses justes : ${s.justes} / ${s.total}` : '';
  }

  /** Tire un signal lisible : un nombre « rond » de divisions pour T et Umax. */
  nouveau() {
    const e = this.etat;
    const formes = $('#toutesFormes').checked ? ['sinus', 'sinus', 'carre', 'triangle'] : ['sinus'];
    const iSH = entier(3, 16); // 5 µs/DIV à 0,1 s/DIV
    const divT = hasard([2, 2.5, 4, 5, 8]);
    const T = divT * SH_LISTE[iSH];
    const f = 1 / T;
    const decade = Math.floor(Math.log10(f) + 1e-9);
    let iSV;
    let divU;
    do {
      iSV = entier(2, 9); // 20 mV/DIV à 5 V/DIV
      divU = hasard([1, 1.5, 2, 2.5, 3, 3.5]);
    } while (divU * SV_LISTE[iSV] > 10);

    e.gbf = {
      decade,
      mantisse: Number((f / 10 ** decade).toPrecision(4)),
      umax: Number((divU * SV_LISTE[iSV]).toPrecision(3)),
      forme: hasard(formes),
      U0: 0,
      alpha: 0.5,
    };
    this.solution = { iSH, iSV, divT, divU };
    // réglages de l'oscilloscope volontairement mal choisis : à l'élève de les ajuster
    e.shIndex = Math.min(SH_LISTE.length - 1, Math.max(0, iSH + hasard([-3, -2, 2, 3])));
    e.svIndex = Math.min(SV_LISTE.length - 1, Math.max(0, iSV + hasard([-2, 2, 3])));
    Object.assign(e, { ypos: 0, gnd: false, lycee: false, auto: true, ac: false });

    this.actif = true;
    this.verifie = false;
    this.revele = false;
    $('#questions').hidden = false;
    $('#quitter').hidden = false;
    $('#questions').reset();
    $('#bilan').hidden = true;
    $('#corrige').hidden = true;
    document.querySelectorAll('.question').forEach((q) => {
      q.classList.remove('juste', 'faux');
      q.querySelector('.verdict').textContent = '';
    });
    $('.question[data-q="ueff"]').hidden = e.gbf.forme !== 'sinus';
    $('#consigne').textContent =
      'Le GBF est masqué. Réglez SH et SV pour voir au moins une période en grand, puis mesurez. ' +
      'Écrivez les nombres avec une virgule ou un point.';
    this.masquerGBF(true);
    this.appliquer();
    $('#rUmax').focus({ preventScroll: true });
  }

  /** Valeurs exactes attendues. */
  attendu() {
    const g = this.etat.gbf;
    const f = frequence(g);
    return { umax: g.umax, ucc: 2 * g.umax, T: 1 / f, f, ueff: efficace(g) };
  }

  verifier() {
    if (!this.actif) return;
    const a = this.attendu();
    const reponses = {
      umax: lireNombre($('#rUmax').value),
      ucc: lireNombre($('#rUcc').value),
      T: lireNombre($('#rT').value) * Number($('#uT').value),
      f: lireNombre($('#rF').value) * Number($('#uF').value),
      ueff: lireNombre($('#rUeff').value),
    };
    let justes = 0;
    let total = 0;
    document.querySelectorAll('.question').forEach((q) => {
      if (q.hidden) return;
      const k = q.dataset.q;
      const r = reponses[k];
      const ok = Number.isFinite(r) && Math.abs(r - a[k]) <= TOLERANCE * Math.abs(a[k]);
      total++;
      if (ok) justes++;
      q.classList.toggle('juste', ok);
      q.classList.toggle('faux', !ok);
      q.querySelector('.verdict').textContent = ok ? '✔ juste' : Number.isFinite(r) ? '✘ à revoir' : '✘ réponse manquante';
    });
    if (!this.verifie) {
      // seule la première vérification compte dans le score
      this.score.justes += justes;
      this.score.total += total;
      try {
        localStorage.setItem(CLE_SCORE, JSON.stringify(this.score));
      } catch {
        /* sans conséquence */
      }
      this.verifie = true;
      this.afficherScore();
    }
    const b = $('#bilan');
    b.hidden = false;
    b.className = `bilan ${justes === total ? 'bravo' : ''}`;
    b.textContent =
      justes === total
        ? `Bravo : ${justes} / ${total} ! Cliquez sur « Nouveau signal » pour continuer.`
        : `${justes} / ${total} réponses justes. Corrigez puis vérifiez à nouveau, ou consultez la correction.`;
  }

  corriger() {
    if (!this.actif) return;
    const { iSH, iSV, divT, divU } = this.solution;
    const a = this.attendu();
    const sh = libelleCalibre(SH_LISTE[iSH], 's');
    const sv = libelleCalibre(SV_LISTE[iSV], 'V');
    const lignes = [
      `Réglages conseillés : SH = ${sh} et SV = ${sv}.`,
      `Amplitude : U<sub>max</sub> = ${nombre(divU, 1)} DIV × ${sv} = <b>${si(a.umax, 'V')}</b>`,
      `Crête à crête : U<sub>cc</sub> = 2 × U<sub>max</sub> = <b>${si(a.ucc, 'V')}</b>`,
      `Période : T = ${nombre(divT, 1)} DIV × ${sh} = <b>${si(a.T, 's')}</b>`,
      `Fréquence : f = 1 / T = 1 / ${si(a.T, 's')} = <b>${si(a.f, 'Hz')}</b>`,
    ];
    if (this.etat.gbf.forme === 'sinus') {
      lignes.push(`Valeur efficace : U<sub>eff</sub> = U<sub>max</sub> / √2 = ${propre(a.umax)} / 1,414 = <b>${si(a.ueff, 'V')}</b>`);
    }
    const c = $('#corrige');
    c.innerHTML = `<h3>Correction</h3><ul>${lignes.map((l) => `<li>${l}</li>`).join('')}</ul>`;
    c.hidden = false;
    // on montre le GBF et le multimètre pour comparer
    this.revele = true;
    this.masquerGBF(false);
  }

  quitter() {
    this.actif = false;
    $('#questions').hidden = true;
    $('#quitter').hidden = true;
    $('#consigne').textContent =
      'Cliquez sur « Nouveau signal » : le GBF est masqué. Réglez SH et SV pour bien voir le signal, mesurez-le ' +
      '(en divisions ou avec les curseurs), puis saisissez vos résultats.';
    this.masquerGBF(false);
  }
}
