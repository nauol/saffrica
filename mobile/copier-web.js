/* Copie les fichiers de l'app web (racine du dépôt) dans mobile/www, que Capacitor met dans l'appli.
   L'app web reste la source : on modifie index.html à la racine, puis on relance « npm run sync ». */
"use strict";
const fs = require("fs"), path = require("path");
const RACINE = path.join(__dirname, ".."), WWW = path.join(__dirname, "www");
const FICHIERS = ["index.html", "donnees.js", "images.js", "inter.woff2", "icone.png", "icone-192.png", "manifest.webmanifest", "confidentialite.html", "mentions-legales.html"];
fs.rmSync(WWW, { recursive: true, force: true });
fs.mkdirSync(WWW, { recursive: true });
for (const f of FICHIERS) fs.copyFileSync(path.join(RACINE, f), path.join(WWW, f));
/* pas de service worker dans l'appli : les fichiers sont déjà dans le téléphone (sw.js n'est pas copié) */
console.log("www : " + FICHIERS.length + " fichiers copiés depuis l'app web");
