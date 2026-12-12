/*
 * Saffrica : fabrique les pages publiques confidentialite.html et mentions-legales.html.
 * Les conditions d'utilisation viennent de l'objet CGU de index.html (mêmes textes que dans l'appli) ;
 * la politique de confidentialité et les mentions légales sont écrites ci-dessous.
 * Lancer : node outils/pages-legales.js   (puis node outils/test.js)
 * Informations à compléter par l'éditeur : chercher « À COMPLÉTER » / « TO COMPLETE ».
 */
"use strict";
const fs = require("fs");
const path = require("path");
const RACINE = path.join(__dirname, "..");

const app = fs.readFileSync(path.join(RACINE, "index.html"), "utf8");
const CGU = new Function(app.slice(app.indexOf("  var CGU = "), app.indexOf("  var FLAGS = ")).replace("var CGU =", "return"))();

/* éditeur : nom et e-mail à ajouter avant le Play Store (décision de l'utilisateur, 30 nov. 2026) */
const NOM = { fr: "un particulier", en: "a private individual" };
const MAIL = { fr: "la page du projet (github.com/nauol/saffrica/issues), sans y écrire d’information personnelle ; nous conviendrons ensuite d’un échange privé", en: "the project page (github.com/nauol/saffrica/issues), without writing any personal information there; we will then agree on a private exchange" };
const MAJ = { fr: "30 novembre 2026", en: "30 November 2026" };

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/* paragraphe « Titre. Texte » → titre en gras (comme dans l'appli) */
const para = (t) => { const k = t.indexOf(". "); return "<p><strong>" + esc(t.slice(0, k + 1)) + "</strong> " + esc(t.slice(k + 2)) + "</p>"; };
const liste = (l) => "<ul>" + l.map((x) => "<li>" + x + "</li>").join("") + "</ul>";

/* ---------- politique de confidentialité : un bloc par traitement trouvé dans le code ---------- */
const TRAITEMENTS = {
  fr: [
    ["Compte (connexion Google)", "adresse e-mail, nom, identifiant Google, pseudo, liste des animaux vus, copie de vos observations, état de votre clé d’activation, empreinte de votre jeton de connexion",
      "créer votre compte et retrouver vos données sur un autre téléphone", "exécution des conditions d’utilisation (contrat)",
      "jusqu’à la suppression du compte ; la connexion expire après 90 jours", "Cloudflare (hébergement, États-Unis), Google (connexion, États-Unis)"],
    ["Photo à identifier", "la photo, réduite", "reconnaître l’animal", "exécution des conditions d’utilisation (vous le demandez)",
      "Saffrica ne la garde pas ; Google peut la conserver et l’utiliser selon ses propres conditions (offre gratuite de Gemini)", "Cloudflare (relais), Google Gemini (États-Unis)"],
    ["Observation", "animal, position, date, parc ; une copie dans votre compte", "carte partagée des observations",
      "exécution des conditions d’utilisation", "tant que le service existe ; effacée avec votre compte", "Cloudflare (hébergement) ; visible, sans nom, par les détenteurs d’une clé"],
    ["Position du téléphone", "coordonnées GPS", "noter une observation « sur place »", "votre action (vous touchez « Oui, je suis sur place »)",
      "seulement dans l’observation enregistrée", "aucun autre"],
    ["Pays d’une observation hors parc", "coordonnées de l’observation", "afficher le pays", "exécution des conditions d’utilisation",
      "gardé sur votre téléphone (cache)", "OpenStreetMap Foundation (Nominatim, Royaume-Uni)"],
    ["Clé d’activation", "empreinte de la clé (jamais la clé en clair), dates d’activation et de fin, date d’une éventuelle désactivation par précaution", "ouvrir l’accès aux observations",
      "exécution des conditions d’utilisation", "jusqu’à la suppression du compte (la clé reste alors inutilisable, sans lien avec vous)", "Cloudflare (hébergement)"],
    ["Nombre de photos", "votre compte, la date et le nombre de photos envoyées ce jour-là", "limiter à 100 photos par jour et par compte (protège le service contre les abus)",
      "intérêt légitime (sécurité)", "2 jours", "Cloudflare (hébergement)"],
    ["Nombre d’appareils connectés", "date de création et de dernière utilisation de chaque connexion (une par appareil)", "désactiver la clé par précaution si le compte est connecté sur plus de 6 appareils utilisés dans les 30 derniers jours (contre le partage de compte et le braconnage)",
      "intérêt légitime (sécurité)", "jusqu’à la déconnexion, ou 90 jours au plus", "Cloudflare (hébergement)"],
    ["Alerte de clé désactivée", "pseudo du compte, nombre d’appareils, date (jamais l’e-mail)", "prévenir l’éditeur, qui distribue les clés aux agences, qu’une clé a été désactivée par précaution",
      "intérêt légitime (sécurité)", "notification gardée 12 heures au plus par le service ntfy", "ntfy.sh (service de notification)"],
    ["Essais de clé ratés", "votre compte et votre adresse IP, nombre d’essais", "empêcher qu’on devine une clé (5 essais, puis pause d’une minute)",
      "intérêt légitime (sécurité)", "24 heures au plus", "Cloudflare (hébergement)"],
    ["Cartes", "adresse IP et zone de carte demandée", "afficher les cartes", "intérêt légitime (fonctionnement du service)",
      "selon ces prestataires", "OpenStreetMap Foundation (tuiles, Royaume-Uni), jsDelivr (bibliothèque Leaflet)"],
    ["Visite du site", "adresse IP et données techniques de connexion", "servir le site", "intérêt légitime (fonctionnement et sécurité)",
      "selon l’hébergeur", "GitHub (GitHub Pages, États-Unis), Cloudflare"],
    ["Agences partenaires", "coordonnées professionnelles des agences qui achètent des clés", "fournir les clés, comptabilité",
      "contrat ; obligation légale de conservation des pièces comptables", "10 ans pour les pièces comptables", "aucun"]
  ],
  en: [
    ["Account (Google sign-in)", "email address, name, Google identifier, nickname, list of animals seen, copy of your sightings, state of your activation key, fingerprint of your sign-in token",
      "create your account and find your data on another phone", "performance of the terms of use (contract)",
      "until the account is deleted; sign-in expires after 90 days", "Cloudflare (hosting, United States), Google (sign-in, United States)"],
    ["Photo to identify", "the photo, shrunk", "recognise the animal", "performance of the terms of use (you ask for it)",
      "Saffrica does not keep it; Google may keep and use it under its own terms (free Gemini offer)", "Cloudflare (relay), Google Gemini (United States)"],
    ["Sighting", "animal, position, date, park; a copy in your account", "shared map of sightings",
      "performance of the terms of use", "as long as the service exists; erased with your account", "Cloudflare (hosting); visible, without a name, to key holders"],
    ["Phone location", "GPS coordinates", "note a sighting “on the spot”", "your action (you tap “Yes, I am here”)",
      "only in the saved sighting", "nobody else"],
    ["Country of a sighting outside parks", "coordinates of the sighting", "show the country", "performance of the terms of use",
      "kept on your phone (cache)", "OpenStreetMap Foundation (Nominatim, United Kingdom)"],
    ["Activation key", "fingerprint of the key (never the key itself), activation and end dates, date of any precautionary deactivation", "give access to sightings",
      "performance of the terms of use", "until the account is deleted (the key then stays unusable, with no link to you)", "Cloudflare (hosting)"],
    ["Number of photos", "your account, the date and the number of photos sent that day", "limit to 100 photos per day and per account (protects the service from abuse)",
      "legitimate interest (security)", "2 days", "Cloudflare (hosting)"],
    ["Number of connected devices", "creation and last-use date of each sign-in (one per device)", "deactivate the key as a precaution if the account is signed in on more than 6 devices used in the last 30 days (against account sharing and poaching)",
      "legitimate interest (security)", "until sign-out, or 90 days at most", "Cloudflare (hosting)"],
    ["Deactivated key alert", "account nickname, number of devices, date (never the email)", "tell the publisher, who hands out keys to agencies, that a key has been deactivated as a precaution",
      "legitimate interest (security)", "notification kept for 12 hours at most by the ntfy service", "ntfy.sh (notification service)"],
    ["Failed key attempts", "your account and your IP address, number of attempts", "prevent anyone from guessing a key (5 attempts, then a one-minute pause)",
      "legitimate interest (security)", "24 hours at most", "Cloudflare (hosting)"],
    ["Maps", "IP address and requested map area", "display maps", "legitimate interest (running the service)",
      "according to these providers", "OpenStreetMap Foundation (tiles, United Kingdom), jsDelivr (Leaflet library)"],
    ["Visiting the site", "IP address and technical connection data", "serve the site", "legitimate interest (running and security)",
      "according to the host", "GitHub (GitHub Pages, United States), Cloudflare"],
    ["Partner agencies", "business contact details of agencies buying keys", "supply the keys, accounting",
      "contract; legal duty to keep accounting records", "10 years for accounting records", "nobody else"]
  ]
};
const ETIQ = {
  fr: ["Données", "But", "Base légale", "Durée", "Destinataires"],
  en: ["Data", "Purpose", "Legal basis", "Retention", "Recipients"]
};
const TEXTE = {
  fr: {
    titre: "Confidentialité et conditions d’utilisation",
    maj: "Mise à jour : " + MAJ.fr,
    pc: "Politique de confidentialité",
    resp: "Responsable : l’éditeur de Saffrica, un particulier en Suisse. Contact : " + MAIL.fr + ". Saffrica respecte la loi suisse sur la protection des données (LPD) et, pour les personnes dans l’Union européenne, le règlement général sur la protection des données (RGPD).",
    trait: "Les données traitées",
    transf: "Transferts hors de Suisse et de l’Union européenne. Cloudflare, Google et GitHub sont établis aux États-Unis. Les transferts s’appuient sur le Data Privacy Framework (UE–États-Unis et Suisse–États-Unis) auquel ces entreprises adhèrent, ou à défaut sur les clauses contractuelles types de la Commission européenne. L’OpenStreetMap Foundation est au Royaume-Uni, reconnu comme offrant une protection adéquate.",
    jamais: "Ce que Saffrica ne fait pas. Pas de publicité, pas d’outil de statistiques, pas de cookie de suivi, pas de vente de données, pas de décision automatique vous concernant. Votre nom, votre adresse e-mail et votre pseudo ne sont jamais montrés aux autres utilisateurs.",
    stock: "Stockage sur votre appareil. L’appli garde sur votre téléphone (stockage local du navigateur ou de l’appli) : la langue, le mode clair ou sombre, la version des conditions acceptées, votre connexion, vos animaux vus, vos observations en attente d’envoi, la dernière observation de chaque animal consultée, le pays des positions déjà cherchées, et les photos que vous gardez pour plus tard. Tout cela est nécessaire au fonctionnement demandé : aucun consentement n’est donc demandé, et il n’y a pas de bandeau cookies. Vous pouvez tout effacer en supprimant les données du site ou de l’appli.",
    droits: "Vos droits. Vous pouvez demander à consulter vos données, à les corriger, à les recevoir dans un format courant, à les effacer, à limiter leur utilisation ou à vous y opposer, en passant par " + MAIL.fr + ". Réponse sous 30 jours.",
    suppr: "Supprimer votre compte. Dans l’appli : menu ☰ → Mon compte → Supprimer mon compte. Sans l’appli : passez par " + MAIL.fr + " ; après vérification que le compte est bien le vôtre, tout est effacé sous 30 jours (compte, animaux vus, observations).",
    plainte: "Réclamation. Vous pouvez saisir le Préposé fédéral à la protection des données et à la transparence (PFPDT, www.edoeb.admin.ch) en Suisse, ou l’autorité de votre pays dans l’Union européenne (en France : la CNIL, www.cnil.fr).",
    cgu: "Conditions d’utilisation",
    autre: "English version",
    ml: "Mentions légales"
  },
  en: {
    titre: "Privacy and terms of use",
    maj: "Updated: " + MAJ.en,
    pc: "Privacy policy",
    resp: "Controller: Saffrica’s publisher, a private individual in Switzerland. Contact: " + MAIL.en + ". Saffrica complies with the Swiss Federal Act on Data Protection (FADP) and, for people in the European Union, the General Data Protection Regulation (GDPR).",
    trait: "The data processed",
    transf: "Transfers outside Switzerland and the European Union. Cloudflare, Google and GitHub are based in the United States. Transfers rely on the Data Privacy Framework (EU–US and Swiss–US) to which these companies adhere, or otherwise on the European Commission’s standard contractual clauses. The OpenStreetMap Foundation is in the United Kingdom, recognised as offering adequate protection.",
    jamais: "What Saffrica does not do. No advertising, no analytics tool, no tracking cookie, no sale of data, no automated decision about you. Your name, email address and nickname are never shown to other users.",
    stock: "Storage on your device. The app keeps on your phone (local storage of the browser or the app): the language, light or dark mode, the version of the accepted terms, your sign-in, your seen animals, sightings waiting to be sent, the last sighting of each animal you viewed, the country of positions already looked up, and the photos you keep for later. All of this is needed for the service you ask for: no consent is therefore requested, and there is no cookie banner. You can erase everything by deleting the site’s or the app’s data.",
    droits: "Your rights. You can ask to see your data, correct it, receive it in a common format, erase it, restrict its use or object to it, through " + MAIL.en + ". Answer within 30 days.",
    suppr: "Delete your account. In the app: menu ☰ → My account → Delete my account. Without the app: go through " + MAIL.en + "; once we have checked the account is yours, everything is erased within 30 days (account, seen animals, sightings).",
    plainte: "Complaints. You can contact the Swiss Federal Data Protection and Information Commissioner (FDPIC, www.edoeb.admin.ch), or the authority of your country in the European Union.",
    cgu: "Terms of use",
    autre: "Version française",
    ml: "Legal notice"
  }
};

const STYLE = `<style>
@font-face { font-family: "Inter"; src: url("inter.woff2") format("woff2"); font-weight: 400 800; font-display: swap; }
:root { --bg: #F2F2F0; --card: #FFFFFF; --ink: #16170F; --muted: #5F6158; --brand: #2F6B3B; --line: #E6E6E1; }
@media (prefers-color-scheme: dark) { :root { --bg: #121410; --card: #1C1F1A; --ink: #EEF0EA; --muted: #A4AA9C; --brand: #6FB07B; --line: #2B2F28; } }
body { margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.6 Inter, system-ui, -apple-system, "Segoe UI", sans-serif; }
main { max-width: 720px; margin: 0 auto; padding: 24px 16px 48px; display: grid; gap: 20px; }
.top { display: flex; gap: 12px; align-items: center; justify-content: space-between; flex-wrap: wrap; }
.top a { color: var(--brand); font-weight: 650; text-decoration: none; }
section { background: var(--card); border-radius: 18px; padding: 8px 20px 12px; box-shadow: 0 1px 3px rgba(0,0,0,.08); }
h1 { font-size: 1.5rem; margin: 0; }
h2 { font-size: 1.25rem; margin: 16px 0 8px; }
h3 { font-size: 1.05rem; margin: 22px 0 6px; }
.sum, .meta { color: var(--muted); }
.meta { font-size: .9rem; }
dl { margin: 0 0 14px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 12px; }
dt { font-weight: 650; margin-top: 4px; }
dd { margin: 0 0 4px; }
a { color: var(--brand); }
</style>`;

function page(lang, title, desc, corps) {
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<meta name="description" content="${desc}">
${STYLE}
</head>
<body>
<main>
${corps}
</main>
</body>
</html>
`;
}

/* ---------- confidentialite.html ---------- */
function sectionConf(l) {
  const t = TEXTE[l], c = CGU[l];
  const traits = TRAITEMENTS[l].map((x) => "<dl><dt>" + esc(x[0]) + "</dt>" +
    ETIQ[l].map((e, i) => "<dd><em>" + esc(e) + (l === "fr" ? " :" : ":") + "</em> " + esc(x[i + 1]) + "</dd>").join("") + "</dl>").join("");
  return `<section id="${l}" lang="${l}"><h2>${esc(t.titre)}</h2><p class="meta">${esc(t.maj)} · <a href="mentions-legales.html#${l}">${esc(t.ml)}</a></p>
<h3>${esc(t.pc)}</h3>
<p>${esc(t.resp)}</p>
<h3>${esc(t.trait)}</h3>
${traits}
${para(t.transf)}
${para(t.jamais)}
${para(t.stock)}
${para(t.droits)}
${para(t.suppr)}
${para(t.plainte)}
<h3>${esc(t.cgu)}</h3>
<p class="sum">${esc(c.sum)}</p>
${c.body.map(para).join("\n")}
</section>`;
}
const conf = page("fr", "Saffrica : confidentialité et conditions", "Confidentialité et conditions d’utilisation de Saffrica / Saffrica privacy and terms of use",
  `<div class="top"><h1>Saffrica</h1><span><a href="#fr">Français</a> · <a href="#en">English</a></span></div>\n${sectionConf("fr")}\n${sectionConf("en")}`);
fs.writeFileSync(path.join(RACINE, "confidentialite.html"), conf);

/* ---------- mentions-legales.html ---------- */
const ML = {
  fr: {
    titre: "Mentions légales",
    blocs: [
      ["Éditeur", "Saffrica est édité par " + NOM.fr + " en Suisse, qui est aussi responsable de la publication. Contact : " + MAIL.fr + "."],
      ["Hébergement", "Site : GitHub Pages, GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis (github.com). Données et services en ligne (comptes, observations, relais vers l’IA) : Cloudflare, Inc., 101 Townsend Street, San Francisco, CA 94107, États-Unis (cloudflare.com)."],
      ["Application Android", "L’application Android de Saffrica contient les mêmes pages que le site et utilise les mêmes services."],
      ["Propriété intellectuelle", "Les illustrations des animaux, les textes et le logo de Saffrica appartiennent à son éditeur. Toute reproduction sans accord est interdite. Les chiffres et informations citées restent à leurs sources, indiquées sur chaque fiche."],
      ["Crédits", "Cartes : © contributeurs OpenStreetMap (licence ODbL). Bibliothèque de cartes Leaflet (licence BSD). Police Inter (licence SIL Open Font License). Reconnaissance des photos : Google Gemini."],
      ["Données personnelles", "Voir la page « Confidentialité et conditions »."]
    ],
    lien: "Confidentialité et conditions", autre: "English version"
  },
  en: {
    titre: "Legal notice",
    blocs: [
      ["Publisher", "Saffrica is published by " + NOM.en + " in Switzerland, who is also the publication manager. Contact: " + MAIL.en + "."],
      ["Hosting", "Site: GitHub Pages, GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, United States (github.com). Data and online services (accounts, sightings, relay to the AI): Cloudflare, Inc., 101 Townsend Street, San Francisco, CA 94107, United States (cloudflare.com)."],
      ["Android app", "Saffrica’s Android app contains the same pages as the site and uses the same services."],
      ["Intellectual property", "Saffrica’s animal illustrations, texts and logo belong to its publisher. Any reproduction without permission is forbidden. The figures and information cited remain the property of their sources, shown on each page."],
      ["Credits", "Maps: © OpenStreetMap contributors (ODbL licence). Leaflet map library (BSD licence). Inter font (SIL Open Font License). Photo recognition: Google Gemini."],
      ["Personal data", "See the “Privacy and terms” page."]
    ],
    lien: "Privacy and terms", autre: "Version française"
  }
};
const secML = (l) => `<section id="${l}" lang="${l}"><h2>${esc(ML[l].titre)}</h2>
${ML[l].blocs.map((b) => "<h3>" + esc(b[0]) + "</h3><p>" + esc(b[1]) + "</p>").join("\n")}
<p class="meta"><a href="confidentialite.html#${l}">${esc(ML[l].lien)}</a></p>
</section>`;
fs.writeFileSync(path.join(RACINE, "mentions-legales.html"), page("fr", "Saffrica : mentions légales", "Mentions légales de Saffrica / Saffrica legal notice",
  `<div class="top"><h1>Saffrica</h1><span><a href="#fr">Français</a> · <a href="#en">English</a> · <a href="./">Saffrica</a></span></div>\n${secML("fr")}\n${secML("en")}`));

const reste = (s) => (s.match(/À COMPLÉTER|TO COMPLETE/g) || []).length;
console.log("confidentialite.html et mentions-legales.html écrites ; champs à compléter : " +
  (reste(conf) + reste(fs.readFileSync(path.join(RACINE, "mentions-legales.html"), "utf8"))));
