# Oscilloscope — GBF et oscilloscope (PWA, Bac Pro CIEL)

Application web installable (PWA) qui reproduit, en plus simple, l'applet
GeoGebra « Oscilloscope » de Gilles Claudel (<https://www.geogebra.org/m/AXY9QRs5>),
avec un **mode entraînement** pour les élèves de Bac Pro CIEL.

## Ce que contient l'application

Repris de l'applet GeoGebra (mêmes commandes, mêmes plages) :

| Commande | Rôle | Plage |
|---|---|---|
| Écran | 10 × 8 DIV, graduations de 0,2 DIV sur les axes | — |
| SH (commutateur) | base de temps | 0,5 µs/DIV → 0,5 s/DIV |
| SV (commutateur) | sensibilité verticale | 5 mV/DIV → 10 V/DIV |
| Y<sub>POS</sub> | position verticale du 0 V | −5 → +5 DIV |
| GND | entrée à la masse | — |
| Intensité | épaisseur et éclat de la trace | 2 → 13 |
| RAZ | remet les réglages à zéro | — |
| GBF : gamme + réglage fin | f = a × 10ⁿ | 1 Hz → 9,95 MHz |
| GBF : u<sub>max</sub> | amplitude | 0 → 10 V |
| GBF : forme | sinusoïdal, carré, triangulaire | — |
| Valeur efficace | multimètre (valeur efficace vraie) | — |
| curseurs Δt / ΔU | deux curseurs déplaçables, lecture « DIV × calibre » | — |
| options avancées (lycée) | déclenchement Auto/Normal, front, niveau, couplage AC, décalage U₀, rapport cyclique α | — |

Ajouté pour l'entraînement : **Nouveau signal** tire un signal au hasard et
masque le GBF. Les calibres SH et SV de départ sont volontairement mal choisis :
l'élève les règle, mesure, puis saisit U<sub>max</sub>, U<sub>cc</sub>, T et f
(et U<sub>eff</sub> pour un signal sinusoïdal). Une réponse est juste à 5 % près.
La correction détaille le calcul (« nombre de DIV × calibre »). Le score est
conservé dans le navigateur de l'élève.

Les curseurs se déplacent par leur ligne (un seul axe) ou par leur poignée ronde
(qui déplace aussi la flèche de mesure) ; ils s'aimantent tous les 0,1 DIV.

## Lancer en local

Aucune installation de dépendance : il suffit de Node.js (ou de Python).

```bash
node serveur.mjs
```

Ouvrez <http://localhost:8080>. Le serveur affiche aussi l'adresse réseau du
poste (`http://192.168.x.x:8080`), utilisable depuis les tablettes ou
smartphones de la salle. Autre port : `node serveur.mjs 9000`.

Sans Node : `python -m http.server 8080` dans le dossier `html/`.

> L'ouverture directe de `index.html` par double-clic (`file://`) ne fonctionne
> pas : les modules JavaScript et le service worker exigent un serveur web.

## Installer l'application (PWA)

- **Ordinateur (Chrome, Edge)** : bouton « Installer l'application » sous le
  titre, ou icône d'installation dans la barre d'adresse.
- **Android** : menu ⋮ → « Installer l'application ».
- **iPhone / iPad (Safari)** : bouton Partager → « Sur l'écran d'accueil ».

Une fois ouverte une première fois, l'application fonctionne **hors connexion**
(service worker `sw.js`). Les navigateurs n'autorisent l'installation qu'en
**HTTPS** (ou sur `localhost`) : depuis une tablette en `http://192.168.x.x`,
l'application marche mais ne s'installe pas.

## Mettre en ligne

Le site est entièrement statique : copier le contenu du dossier `html/` sur
n'importe quel hébergement **HTTPS** :

- **GitHub Pages**, **Netlify** ou **Cloudflare Pages** : publier le dossier tel
  quel, sans étape de construction.
- **Serveur du lab** : un conteneur `nginx:alpine` sur docker-lab avec le
  dossier monté dans `/usr/share/nginx/html`, puis un hôte Nginx Proxy Manager
  (ex. `oscilloscope.jffagot.fr`) avec le certificat wildcard.

Après une mise à jour, les élèves en ligne reçoivent directement la nouvelle
version (stratégie « réseau d'abord »). Si vous ajoutez ou renommez un fichier,
complétez la liste `FICHIERS` et changez `VERSION` dans `sw.js`.

## Organisation

Le dépôt reprend la structure de `/var/www/simuoscillo/` sur SRV-WEB-CIEL (7.22.0.20, Apache) :

```
html/    ->  /var/www/simuoscillo/html/   DocumentRoot du vhost simuoscillo.eetaae.fr (contenu copié tel quel)
logs/    ->  /var/www/simuoscillo/logs/   error.log et access.log d'Apache (vide dans le dépôt)
```

Mettre à jour le serveur = remplacer le contenu de `html/` par celui du dépôt (propriétaire `www-data`).

```
html/index.html             page : applet, options avancées, entraînement
html/manifest.webmanifest   description de la PWA (nom, icônes, couleurs)
html/sw.js                  service worker (hors connexion)
html/css/style.css          apparence (inspirée de l'applet GeoGebra)
html/js/app.js              liaison des commandes, affichages, RAZ, installation
html/js/signal.js           calibres SH/SV, formes du GBF, déclenchement, valeur efficace
html/js/ecran.js            dessin de l'écran et curseurs déplaçables
html/js/dial.js             commutateurs rotatifs SH et SV (SVG)
html/js/exercice.js         mode entraînement et correction
html/js/format.js           nombres à la française
html/icons/                 icônes de l'application
logs/                       emplacement des journaux Apache sur le serveur (vide ici)
deploiement/                scripts de mise à jour (labo, et CIEL seulement sur demande)
```
