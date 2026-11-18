/**
 * Application : relie les commandes, l'écran, le multimètre et l'exercice.
 */
import { SH_LISTE, SV_LISTE, FORMES, frequence, efficace, libelleCalibre } from './signal.js';
import { Dial } from './dial.js';
import { Ecran } from './ecran.js';
import { Exercice } from './exercice.js';
import { nombre, propre, si, scientifique } from './format.js';

const $ = (s) => document.querySelector(s);

/** Réglages de départ (bouton RAZ). */
export function etatInitial() {
  return {
    shIndex: SH_LISTE.indexOf(5e-3), // 5 ms/DIV
    svIndex: SV_LISTE.indexOf(1), // 1 V/DIV
    ypos: 0,
    gnd: false,
    intensite: 5,
    gbf: { decade: 2, mantisse: 1, umax: 3, forme: 'sinus', U0: 0, alpha: 0.5 }, // 100 Hz, 3 V
    lycee: false,
    auto: true,
    montant: true,
    niveau: 0,
    ac: false,
    curT: false,
    curU: false,
    cur: { xA: -4, xB: 0, yT: 3.4, yD: 3, yE: -3, xV: 3.5 },
  };
}

const etat = etatInitial();
const ecran = new Ecran($('#ecran'), etat, () => {
  ecran.dessiner();
  afficherLectures();
});

// ---------------------------------------------------------------- SH et SV
const etiquettesSH = SH_LISTE.map((v) => {
  const m = v >= 0.1 ? v : v >= 1e-3 ? v * 1e3 : v * 1e6;
  return String(Number(m.toPrecision(2))).replace('.', ',');
});
const dialSH = new Dial($('#dialSH'), {
  nom: 'Base de temps SH',
  valeurs: SH_LISTE,
  etiquettes: etiquettesSH,
  zones: [
    { de: 0, a: 9, unite: 'µs', couleur: '#fde7d3' },
    { de: 10, a: 15, unite: 'ms', couleur: '#f9d5b5' },
    { de: 16, a: 18, unite: 's', couleur: '#efc49f' },
  ],
  index: etat.shIndex,
  texte: (i) => libelleCalibre(SH_LISTE[i], 's'),
  onChange: (i) => {
    etat.shIndex = i;
    majTout();
  },
});

const etiquettesSV = SV_LISTE.map((v) => String(v < 0.1 ? v * 1000 : v).replace('.', ','));
const dialSV = new Dial($('#dialSV'), {
  nom: 'Sensibilité verticale SV',
  valeurs: SV_LISTE,
  etiquettes: etiquettesSV,
  zones: [
    { de: 0, a: 3, unite: 'mV', couleur: '#ddd0ea' },
    { de: 4, a: 10, unite: 'V', couleur: '#fde3cc' },
  ],
  index: etat.svIndex,
  texte: (i) => libelleCalibre(SV_LISTE[i], 'V'),
  onChange: (i) => {
    etat.svIndex = i;
    majTout();
  },
});

// ---------------------------------------------------------------- liaisons des commandes
/** Relie un champ (range ou case) à une propriété de l'état. */
function lier(id, lire, ecrire, evenement = 'input') {
  const e = $(`#${id}`);
  e.addEventListener(evenement, () => {
    ecrire(e.type === 'checkbox' ? e.checked : Number(e.value));
    majTout();
  });
  return { e, lire };
}
const champs = [
  lier('intensite', () => etat.intensite, (v) => (etat.intensite = v)),
  lier('ypos', () => etat.ypos, (v) => (etat.ypos = v)),
  lier('gnd', () => etat.gnd, (v) => (etat.gnd = v), 'change'),
  lier('decade', () => etat.gbf.decade, (v) => (etat.gbf.decade = v)),
  lier('mantisse', () => etat.gbf.mantisse, (v) => (etat.gbf.mantisse = v)),
  lier('umax', () => etat.gbf.umax, (v) => (etat.gbf.umax = v)),
  lier('forme', () => FORMES.findIndex((f) => f.id === etat.gbf.forme), (v) => (etat.gbf.forme = FORMES[v].id)),
  lier('lycee', () => etat.lycee, (v) => (etat.lycee = v), 'change'),
  lier('curT', () => etat.curT, (v) => (etat.curT = v), 'change'),
  lier('curU', () => etat.curU, (v) => (etat.curU = v), 'change'),
  lier('auto', () => etat.auto, (v) => (etat.auto = v), 'change'),
  lier('montant', () => etat.montant, (v) => (etat.montant = v), 'change'),
  lier('niveau', () => etat.niveau, (v) => (etat.niveau = v)),
  lier('ac', () => etat.ac, (v) => (etat.ac = v), 'change'),
  lier('u0', () => etat.gbf.U0, (v) => (etat.gbf.U0 = v)),
  lier('alpha', () => etat.gbf.alpha, (v) => (etat.gbf.alpha = v)),
];

/** Recopie l'état dans les commandes (après RAZ ou nouvel exercice). */
function synchroniser() {
  for (const { e, lire } of champs) {
    if (e.type === 'checkbox') e.checked = lire();
    else e.value = String(lire());
  }
  dialSH.choisir(etat.shIndex, false);
  dialSV.choisir(etat.svIndex, false);
}

// ---------------------------------------------------------------- affichages
function afficherLectures() {
  const c = etat.cur;
  const sh = SH_LISTE[etat.shIndex];
  const sv = SV_LISTE[etat.svIndex];
  const nT = Math.abs(c.xB - c.xA);
  const nU = Math.abs(c.yD - c.yE);
  $('#lectureT').textContent = `Δt = ${nombre(nT, 1)} DIV × ${libelleCalibre(sh, 's')} = ${si(nT * sh, 's')}`;
  $('#lectureU').textContent = `ΔU = ${nombre(nU, 1)} DIV × ${libelleCalibre(sv, 'V')} = ${si(nU * sv, 'V')}`;
  $('#lectureT').hidden = !etat.curT;
  $('#lectureU').hidden = !etat.curU;
  $('#lectures').hidden = !etat.curT && !etat.curU;
}

function majTout() {
  const g = etat.gbf;
  $('#titreSH').textContent = `SH = ${libelleCalibre(SH_LISTE[etat.shIndex], 's')}`;
  $('#titreSV').textContent = `SV = ${libelleCalibre(SV_LISTE[etat.svIndex], 'V')}`;
  $('#yposVal').textContent = `${nombre(etat.ypos, 1)} DIV`;
  $('#fTexte').innerHTML = `<i>f</i> = ${scientifique(g.mantisse, g.decade)} Hz <small>(${si(frequence(g), 'Hz')})</small>`;
  $('#umaxTexte').innerHTML = `<i>u</i><sub>max</sub> = ${propre(g.umax)} V`;
  $('#formeTexte').textContent = FORMES.find((f) => f.id === g.forme).label;
  $('#niveauVal').textContent = `${nombre(etat.niveau, 1)} DIV`;
  $('#u0Val').textContent = `${nombre(g.U0, 1)} V`;
  $('#alphaVal').textContent = nombre(g.alpha, 2);
  $('#avance').hidden = !etat.lycee;
  $('#niveau').disabled = etat.auto;
  $('#montant').disabled = etat.auto;
  $('#ueff').textContent = exercice.actif && !exercice.revele ? '? V' : si(efficace(g), 'V');
  afficherLectures();
  ecran.dessiner();
}

// ---------------------------------------------------------------- RAZ et exercice
function raz() {
  const garde = exercice.actif ? { gbf: { ...etat.gbf } } : {};
  Object.assign(etat, etatInitial(), garde); // pendant un exercice, le GBF caché est conservé
  synchroniser();
  majTout();
}
$('#raz').addEventListener('click', raz);

const exercice = new Exercice(etat, {
  appliquer: () => {
    synchroniser();
    majTout();
  },
  masquerGBF: (oui) => {
    $('#gbfMasque').hidden = !oui;
    $('#gbf').classList.toggle('masque', oui);
    ['#decade', '#mantisse', '#umax', '#forme', '#lycee'].forEach((s) => ($(s).disabled = oui));
    majTout();
  },
});

// ---------------------------------------------------------------- mise en page
function dimensionner() {
  const cadre = $('#ecranCadre');
  const st = getComputedStyle(cadre);
  const largeur = cadre.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight);
  ecran.dimensionner(Math.max(240, largeur));
  ecran.dessiner();
}
let attente = false;
new ResizeObserver(() => {
  if (attente) return;
  attente = true;
  requestAnimationFrame(() => {
    attente = false;
    dimensionner();
  });
}).observe($('#ecranCadre'));

// ---------------------------------------------------------------- PWA
let invite = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  invite = e;
  $('#btnInstaller').hidden = false;
});
$('#btnInstaller').addEventListener('click', async () => {
  if (!invite) return;
  invite.prompt();
  await invite.userChoice;
  invite = null;
  $('#btnInstaller').hidden = true;
});
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

// ---------------------------------------------------------------- démarrage
synchroniser();
dimensionner();
majTout();
window.oscillo = { etat, ecran, exercice }; // pour le débogage
