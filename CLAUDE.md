# Saffrica — consignes pour Claude Code

Ce fichier est lu automatiquement par chaque session Claude Code. Il décrit le projet, ses règles et la méthode de travail.
⚠️ Il est **public** (dépôt et site GitHub Pages) : n'y mettre aucun secret (clé, mot de passe).

Répondre à l'utilisateur **en français**, simplement : il n'est pas développeur.

---

## 1. Le projet
Saffrica est une application web mobile (PWA), **bilingue français/anglais**, pour les **safaris en Afrique**. On choisit pays → parc → animal → fiche. On peut aussi identifier un animal par photo (IA en ligne), noter où on l'a vu (observations partagées entre tous les utilisateurs, avec carte) et cocher les animaux vus (page « Mes animaux », avec titres).

- Site : https://nauol.github.io/saffrica (GitHub Pages, publié depuis la branche `main`)
- Dépôt : github.com/nauol/saffrica
- Chaque chiffre affiché a une **source et une date**. Quand une info manque : « Non trouvé dans les sources utilisées ». Badges de confiance (`UI.conf`) : Chiffre officiel / Estimation / Scientifique / Source non officielle / Aucun chiffre récent (le test vérifie qu'aucun ne manque).
- Fiches et recherche marchent **hors ligne**.
- **Zéro coût mensuel** : GitHub Pages, Cloudflare gratuit, Gemini gratuit. Pas de carte bancaire. Ne rien proposer de payant.

## 2. Les fichiers
L'appli tient en 8 fichiers à la racine (ci-dessous). Il n'y a **pas de règle figée** sur le nombre de fichiers : on peut ajouter ce qui est utile (scripts de test, outils…). Tout ce qui est dans le dépôt est public sur le site : rien de secret. Si un nouveau fichier doit marcher hors ligne, l'ajouter à `FICHIERS` dans `sw.js`.

| Fichier | Rôle | Taille |
|---|---|---|
| `index.html` | toute l'appli : HTML + CSS + un seul `<script>` inline, sans framework | ~126 Ko |
| `donnees.js` | `window.APP_DATA` (toutes les données) | ~1,3 Mo |
| `images.js` | `window.APP_IMAGES` (illustrations en base64, clé `animal-<id>.jpg`) | ~5,7 Mo |
| `sw.js` | service worker (cache `saffrica-vNN`) | |
| `manifest.webmanifest` | manifeste PWA | |
| `icone.png`, `icone-192.png` | icônes | |
| `inter.woff2` | police Inter (latin, graisses 400–800, licence OFL), servie localement pour marcher hors ligne | 48 Ko |
| `CLAUDE.md` | ce fichier (pas mis en cache par `sw.js`, pas utilisé par l'appli) | |
| `outils/test.js` | test complet (voir §9) | |
| `outils/fonctions.js` | test des fonctionnalités une par une (appelé par `test.js`) | |
| `.claude/skills/` | skills de design pour Claude Code : `web-design-guidelines` (Vercel, règles de qualité UI) et 12 styles `style-*` (awesome-design-md). taste-skill volontairement non installé (fait pour des sites vitrines, 40 Mo, script automatique) | |

Les relais Cloudflare (`worker.js`, `worker-obs.js`) ne sont PAS dans le dépôt : l'utilisateur les colle lui-même dans Cloudflare. Si on les modifie, donner le code complet à coller.

## 3. Faire une nouvelle version
1. `donnees.js` → `meta.version` (ex. `"2.10.1"` → `"2.10.2"`), et ajouter une entrée **en tête** de `updates: [` (date, title {en,fr}, text {en,fr}, src []).
2. `sw.js` → incrémenter `const CACHE = "saffrica-vNN"` (sinon les utilisateurs gardent l'ancienne version).
3. Vérifier la syntaxe du `<script>` de `index.html` et que `donnees.js` / `images.js` se chargent dans Node.
4. Tester (voir §9).

## 4. Publier (Git)
- Travailler sur une **branche de travail**, jamais directement sur `main`.
- **Publier sur `main` (= mettre le site à jour) seulement quand l'utilisateur le demande** (« publie », « mets en ligne »).
- Un commit normal par version, message « Saffrica X.Y.Z : résumé ». ~~Plus de commit « Vide le dépôt avant la version X »~~ : Git enregistre déjà les différences, l'historique reste lisible et on peut revenir en arrière facilement.
- Avant de publier, vérifier `git ls-files` : aucun fichier de travail oublié (données temporaires, captures…).
- Après publication : GitHub Pages met ~1 à 10 min ; ouvrir l'appli deux fois pour que le cache se mette à jour.

## 5. Design (version 3.0, direction « App premium » choisie le 26 nov. 2026)
- Style clair et net façon app iPhone, police Inter, couleur principale vert `#2F6B3B`, fond `#F2F2F0`, cartes blanches arrondies (18 px), ombres légères. **Mode sombre automatique** (variables CSS redéfinies dans `@media (prefers-color-scheme: dark)`). Toutes les couleurs passent par les variables de `:root`.
- Accueil : « Guide de safari / Collectionnez la faune » (titre plus petit, classe `htitle`), recherche, 3 tuiles (Identifier par photo en vert, Observations avec épingle violette, Mes animaux avec étoile orange), puis **une grande carte image par pays** avec la **frontière du pays dessinée en blanc** et **un point par parc** (`countryCard`, `countryMap`), puis « Autres pays · bientôt » replié : **seulement les pays marqués `soon: true`** (§11).
- Page pays : même carte en en-tête, puis liste groupée des parcs. Page parc : surtitre pays, titre, carte d'infos, grille d'animaux (vignettes image + nom + statut ; vu = contour vert + coche).
- Fiche animal : illustration plein écran en haut, barre du haut transparente (elle reprend un fond quand on fait défiler : classe `scrolled`), puis une « feuille » arrondie (`.sheet`) : surtitre parc, nom, chiffres du parc et du monde, où le voir, à propos, etc. Bouton « vu » en bas sur toute la largeur. `body.is-fiche` est posé quand la vue renvoie `fiche: true`.
- Nouveau pays : ajouter dans `countries[]` `cover` (id de l'animal de la photo) et `outline` {viewBox, d, proj:[k, minx, miny, s], src} — frontière Nominatim simplifiée (`polygon_threshold=0.03`, îles lointaines retirées), projetée comme dans `outils`/l'historique (x = lng·k, y = −lat, mis à l'échelle sur 100).
- Avant de changer le design : maquettes et captures à 390 px (clair + sombre) montrées à l'utilisateur.
- **Parcours photo → observation** (3.0.1, voulu par l'utilisateur) : `recHandle` note d'où vient la photo (`ctx` = `"obs"` depuis les pages Observations, `"home"` sinon). Résultat : gros bouton « Noter l'observation » ; depuis l'accueil seulement, petit « Juste voir la fiche » ; si l'IA hésite, toucher un animal le choisit pour l'observation. **Aucun « Voir la fiche » pendant les étapes** (sur place ? → où et quand → Enregistrer) : la fiche et la carte ne sont proposées qu'à la fin (« Observation enregistrée »). « Où et quand » : coordonnées, « ou », bouton « Choisir sur la carte », puis date. Chaque étape a un petit « Annuler » et, **après le résultat de l'IA, une flèche retour ← en haut à gauche** (`recShow({back})`) qui revient à l'étape précédente sans perdre la photo ni l'animal (`REC.showResult` rouvre le résultat). La page « Photos à vérifier » garde l'ancien comportement (fiche directe).
- **Page Observations (3.2.0)** : on choisit **d'abord où l'on est** (cartes des pays + « Hors parc »), **pas de bouton photo sur `#/obs`**. Page pays `#/obs/c/<pays>` : liste des parcs, puis « Ailleurs dans ce pays ? » + bouton photo. Page parc `#/obs/<parc>` : carte des observations + bouton photo. `obsArea()` retient la zone au moment de la photo (`REC.area`) : « Choisir sur la carte » s'ouvre sur ce parc (`park.map`), ce pays (cadre calculé depuis `outline`) ou toute l'Afrique (hors parc, accueil).
- **Cartes Leaflet dans la page** : `.obsmap` a `position: relative; z-index: 0; isolation: isolate`, sinon les tuiles passent devant les fenêtres (`.recbox`). Le test simule des tuiles pour le vérifier.
- **Limites des parcs sur les cartes (3.3.0)** : `drawParks(map, parcCourant)` dessine tous les `shape` en gris foncé discret (`#1b1d18`, le parc affiché plus marqué), en pointillés pour un parc sans contour (rectangle `zone`, ex. Mapungubwe). Non cliquables (`interactive: false`) pour que toucher la carte place toujours le point. Sur la carte d'un parc (`#/obs/<parc>`) et sur « Choisir sur la carte ».
- **Carte unique des observations (3.4.0)** : la carte d'un parc et « Hors parc » chargent **toutes** les observations (`GET /?limit=1000`, sans `park`) ; seul le zoom de départ change (parc → `park.map`, hors parc → Afrique). Le filtre par animal porte sur toute la carte ; la bulle d'un point indique son parc. « Choisir sur la carte » **ne montre pas** les observations (voulu par l'utilisateur). Plus tard, si beaucoup de points : les regrouper en bulles. Vérifié par `outils/test.js`.

- **Fiche animal 4.0.0 (28 nov. 2026, voulue par l'utilisateur)** : chaque information **une seule fois**. En haut une grille de rectangles (`factCell`, `.factgrid`) : Dans ce parc, Dans le monde, Statut UICN (jauge), Poids, Durée de vie, Régime, puis pleine largeur Où et quand l'observer (si on est dans un parc) et **Sécurité** (une phrase courte tirée du texte de sécurité, `shortSafety`). **Pas de case « Parcs de Saffrica »** (liste jugée moche par l'utilisateur). **Dernière observation** (`#lsBody`, avec le lieu) : bloc séparé **juste avant les Sources**. Valeur courte en gras + détail en petit gris ; texte complet d'origine derrière « Détails ». Puis sections texte (`.tsec`) : Le reconnaître (mâle/femelle côte à côte, **jamais de barres de couleur**), Comportement, Sécurité, Où il vit (pays de l'appli + « Voir tous les pays » replié), Sources repliées. Textes courts : `D.animalBriefs[id]` {world, weight, life, diet} et `parkAnimals[p][a].short` {pop, spot}, chacun `{v:{en,fr}, x:{en,fr}}` ; vérifiés par script (aucun chiffre absent du texte d'origine). Le test exige qu'ils existent partout. Maquettes : https://claude.ai/artifact/MHTJyXkvdCrwmmaqDywX5Y (lion, version 2 retenue) et https://claude.ai/artifact/GWTkcRqmRkVMznkbaoKYeq (page parc proposée).
- **Règles de l'utilisateur pour la fiche (28 nov. 2026)** : dans les rectangles, **une seule phrase grise, très petite** (`firstSentence`), très visuel et compréhensible ; pas de pastille « Chiffre officiel » ni de « Détails » dans les cases ; tailles de texte harmonisées (les textes du bas ne dépassent pas ~.9rem). **Méthode : avant toute modification, repartir exactement de la version précédente et montrer l'aperçu avant de publier.** Une version 3.7.0 (fiche d'avant) a été remise en ligne le 28 nov. le temps de refaire ces rectangles ; la 4.0.0 retouchée est ensuite remise en ligne (cache v74).
- **PROCHAINE ÉTAPE (validée par l'utilisateur)** : appliquer la **même méthode aux pages des 30 parcs** : rectangles « En bref » identiques pour tous (Superficie, Création, Meilleure période, Oiseaux, Mammifères, Animaux dans Saffrica ; « Non trouvé » si absent), valeur courte + détail gris (réécrire les `facts` longs en version courte, sans inventer, vérifier par script), puis À propos (2–3 phrases), À savoir (infos propres au parc), bouton Observations, grille des animaux avec statut discret (point de couleur + texte, plus de grosse pastille), Sources repliées. Montrer captures 390 px clair + sombre avant publication.

## 6. Architecture de `index.html`
- **Routage par hash** (fonction `render()`) : `#/` (accueil, pays), `#/c/<pays>`, `#/p/<parc>`, `#/p/<parc>/a/<animal>`, `#/a/<animal>` (si l'animal n'est que dans un parc, on affiche directement la fiche du parc), `#/mine` (Mes animaux), `#/obs` (observations : pays), `#/obs/c/<pays>` (parcs du pays), `#/obs/<parc|none>` (carte), `#/news`, `#/verify` (photos gardées à vérifier), `#/id` puis `#/id/c/<pays>` (Identifier : pays → parc → photo ; toucher un parc ouvre la photo, `REC.forceArea`), `#/obs/<parc>/a/<animal>` (carte filtrée sur un animal, depuis sa fiche), `#/compte` (Mon compte). La flèche retour suit le chemin parcouru (`TRAIL`, sessionStorage) ; depuis une fiche ouverte après une photo, elle rouvre le résultat de la photo (`REC.ficheBack`).
- Fonctions clés : `viewCountries`, `viewCountry`, `viewPark`, `viewAnimal`, `viewMine`, `viewObs`, `viewObsCountry`, `viewNews`, `viewVerify`, `menuChain`/menu ☰, `photo()` + `window.saffFit` + `FOCUS` (cadrage des illustrations), `orderAnimals` (les Big Five d'abord : lion, léopard, éléphant, rhinocéros blanc, rhinocéros noir, buffle ; puis ordre alphabétique), `rankOf`/`RANKS` (titres), `lastSeenLoad` (dernière observation), `parkOf` (observation → parc : rectangle `zone` puis vrai contour `shape` avec `inRing` ; si plusieurs parcs contiennent le point, le plus petit gagne).
- **« Big Five » ne se traduit pas** (voulu par l'utilisateur) : en français, écrire « Big Five » (guillemets permis), jamais « Cinq Grands » / « 5 grands ». Le test le vérifie.
- Textes de l'interface : objet `UI` (fr/en), lu par `T()` ; `tr()` choisit la langue d'un objet `{en, fr}`.
- Menu ☰ : bloc fixe Accueil / Observations / Mes animaux (toujours dans cet ordre), puis « Vous êtes ici » (pays > parc > animal).
- Mes animaux : 63 animaux (les 3 pages de groupe ne comptent pas), rond pour cocher « vu », filtres Tous / Vus / Pas encore vus. « Vu » stocké dans `localStorage` (`saffrica-seen`). Titres : Bébé safari (0), Petit pisteur (5), Éclaireur de la savane (15), Chasseur de traces (25), Ranger (35), Maître pisteur (45), Légende du safari (55), Gardien de l'Afrique (tous).
- Illustrations : sur la fiche, image entière pour les images presque carrées ; dans les listes, cadre plus haut centré sur l'animal (`FOCUS` = centre vertical en % par image).
- Langue : bouton en haut à droite = menu déroulant Français / English (`langMenuOpen`, `setLang`). Textes d'explication (IA Google, OpenStreetMap, estimations) **seulement dans les conditions**, pas sur les écrans (voulu par l'utilisateur, vérifié par le test) ; sources repliées derrière une flèche. Pays disponibles **toujours dans cet ordre, voulu par l'utilisateur : Kenya, Afrique du Sud, Namibie, Tanzanie** (`COUNTRY_ORDER`, sur l'accueil, Observations et Identifier ; vérifié par le test).
- Autres clés `localStorage` : `awf-lang` (langue), `saffrica-cgu` (numéro de version des conditions acceptées : 3, ou 4 avec le compte), `saffrica-obsq` (observations en attente).

## 7. Données (`window.APP_DATA`)
- `meta` {version, lastChecked, nextUpdate}
- `countries[]` : `{ id, en, fr, available, soon?, cover?, outline? }` — disponibles : `za`, `tz`, `ke`, `na` (avec `cover` et `outline`, voir §5 ; couverture Namibie = `gemsbok`).
- `status`, `gauge` : statuts UICN (LC, NT, VU, EN, CR, + VAR pour les pages de groupe, NE).
- `sources` : `s1` … `s719` (des numéros manquent : les sources jamais citées ont été retirées en 2.10.2), chacune `{title, publisher, date:{en,fr}, url}`. Toujours ajouter les nouvelles sources à la suite (numéro max + 1).
- `parks[]` : `{id, country, name{en,fr}, region, facts[{label,value}], about, bestTime, sources[], map{lat,lng,zoom}, zone{south,north,west,east}, shape?, shapeSrc?, animals[ids]}`.
  - `shape` : vrai contour du parc, liste d'anneaux de points `[lat, lng]` (OpenStreetMap via Nominatim, simplifié à ~100 m, arrondi à 3 décimales, source `s719`). `zone` = rectangle qui englobe le contour (premier tri rapide). Mapungubwe n'a pas de `shape` (contour OSM incomplet) : on garde son rectangle. Kgalagadi : contour du seul côté sud-africain, comme la fiche. Les parcs ajoutés sont écrits une ligne JSON par parc.
- `animals[id]` : fiche (nom, nom scientifique, statut, population mondiale, régime, taille, comportement, reconnaissance, mâle/femelle, sécurité…). 66 entrées : 63 espèces + 3 pages de groupe (`pythons`, `baboons`, `gyps`, avec `group: true` et `types[]`).
- `parkAnimals[parc][animal]` : `{pop{en,fr}, asOf, conf: official|scientific|estimate|unofficial|none, src[], trend?, note{en,fr}, spot{en,fr}, spotSrc[]}`. Une ligne JSON par parc pour les parcs ajoutés.
- `ranges[id]` : pays où vit l'animal.
- `updates[]` : journal des nouveautés (le plus récent en premier).

### Parcs actuels (30)
- **Afrique du Sud (7)** : kruger, addo, pilanesberg, hluhluwe-imfolozi, kgalagadi, marakele, mapungubwe.
- **Tanzanie (8)** : serengeti, ngorongoro, tarangire, lake-manyara, ruaha, nyerere, mikumi, katavi (chiffres revérifiés une 2e fois).
- **Kenya (8)** : maasai-mara, amboseli, tsavo-east, tsavo-west, samburu, lake-nakuru, nairobi, meru.
- **Namibie (7, version 3.5.0)** : etosha, namib-naukluft, waterberg, khaudum, bwabwata, mudumu, nkasa-rupara. Les rhinocéros n'ont **pas de chiffre par parc** (la Namibie ne les publie pas, contre le braconnage) : seulement les totaux nationaux, et des « où le voir » génériques. Babouin chacma (`baboon`) présent ici (forme à pieds gris, *griseipes*). Exclus (pas de fiche) : zèbre de montagne de Hartmann, tsessebe, sitatunga, puku, bubale, otarie ; varan des savanes retiré à Waterberg (c'est le varan à gorge blanche). Babouin, hippopotame, crocodile, lechwe : comptages en bateau 2021–2024 du nord-est (NACSO/MEFT).
- Règle « uniquement les animaux déjà dans l'appli ». Exclus volontairement en Afrique de l'Est : babouin chacma, porc-épic du Cap, cobe des roseaux du Sud, autruche de Somalie, oryx beisa (espèces différentes de celles des fiches). La page de groupe **« Babouins »** est dans 15 parcs du Kenya et de Tanzanie (pas Katavi : aucune source).

## 8. Services en ligne
- **Reconnaissance photo** : Worker Cloudflare `saffrica-relais` → https://saffrica-relais.michel-elouan.workers.dev/ (`?test=1` pour tester). N'accepte que l'origine `https://nauol.github.io`, donc ne marche pas en local. Modèles Gemini gratuits en cascade, clé dans le secret Cloudflare `GEMINI_KEY`.
- **Observations** : Worker `saffrica-obs` → https://saffrica-obs.michel-elouan.workers.dev, base Cloudflare D1, table `observations(id PK, animal, lat, lng, ts, park, created)`. `POST /` {id, animal, lat, lng, ts, park|null}, `GET /?park=<id|none>&animal=&limit=`, `GET /latest`. File d'attente hors ligne côté appli (`localStorage` `saffrica-obsq`).
- **Carte** : Leaflet 1.9.4 + tuiles OpenStreetMap, chargés à la demande depuis jsdelivr (usage léger seulement ; prévoir un fournisseur si usage commercial ou fort trafic).
- **Comptes (3.7.0, connexion Google obligatoire, choix de l'utilisateur)** : Worker `saffrica-compte` → https://saffrica-compte.michel-elouan.workers.dev, **même base D1** que `saffrica-obs` (liaison `DB`), variable `GOOGLE_CLIENT_ID`. Vérifie le jeton Google (signature RS256, `aud`, `exp`), crée `users`, `sessions` (empreinte SHA-256 du jeton), `seen`, `user_obs` (tables créées automatiquement). Routes : `POST /login {credential}`, `GET /me`, `PUT /seen`, `POST /obs`, `POST /logout`, `DELETE /account` (efface aussi les observations publiques de la personne). Code du Worker : donné à l'utilisateur, pas dans le dépôt ; testé en local avec `node:sqlite` et de faux jetons. Côté appli : `GOOGLE_CLIENT_ID` dans `index.html` (vide = fonction désactivée, pas d'écran de connexion ; les tests le forcent avec `window.SAFFRICA_GOOGLE_CLIENT_ID`), `showLogin` (après les conditions, bouton Google via `accounts.google.com/gsi/client`), `acctSync` (envoie les observations pas encore copiées, fusionne les animaux vus : on n'efface jamais rien côté téléphone), page `#/compte` (« Mon compte » dans le menu : nom, e-mail, mes observations, se déconnecter, supprimer). Clés `localStorage` : `saffrica-compte` {token, email, name}, `saffrica-mesobs`, `saffrica-seen-dirty`. Conditions version 4 (paragraphe « Compte ») quand le compte est actif. **La carte publique reste anonyme** : l'observation envoyée à `saffrica-obs` ne contient ni nom ni compte.
- Pays déduit des coordonnées hors parc : Nominatim (OpenStreetMap), avec cache.
- Photos gardées pour plus tard : IndexedDB `saffrica`, magasin `pending`.

## 9. Tests (Node + Playwright)
**Lancer `node outils/test.js`** depuis la racine (≈ 1 min 30 ; `--rapide` saute les fiches parc par parc ; `--captures DIR` pour choisir le dossier des captures). Il fait tout ce qui suit et finit par « ✓ Aucun problème » ou la liste des problèmes (code de sortie 1). Il vérifie aussi que, si l'appli a changé par rapport à `origin/main`, la version et le cache ont bien été incrémentés. Compléter le script quand on ajoute une fonctionnalité.

**Règle (demandée par l'utilisateur après la 3.0.1, où « Choisir sur la carte » avait été cassé par erreur) : avant chaque publication, `node outils/test.js` complet doit finir par « ✓ Aucun problème ».** Il inclut `outils/fonctions.js`, qui rejoue ~30 fonctionnalités dans le navigateur : recherche (animal, parc, pays, pays « bientôt »), cartes pays (frontière + points), page pays, page parc (grille, recherche, sources, légende), fiche (vu, zoom, dernière observation, chiffres, sources, pays), retour, Mes animaux (cocher, titre, filtres), menu, langue, Nouveautés, conditions, Observations (pays, parcs, carte, filtre), tous les résultats photo (reconnu, hésitation, inconnu, aucun animal, panne, hors ligne), observation sur place (GPS → bon parc), photo ancienne (carte, coordonnées fausses), envoi hors ligne puis au retour du réseau, page À vérifier. **Quand on modifie un écran, mettre à jour ou ajouter la vérification correspondante ; quand on remplace un bloc de code, comparer la liste des fonctions avant/après** (`grep -oE 'function [A-Za-z0-9_]+'`).

Ce que fait le script :
- Servir le dossier en local, intercepter les relais avec des réponses simulées (`**saffrica-obs**`, `**saffrica-relais**`), forcer `localStorage.saffrica-cgu = "3"` pour sauter l'écran des conditions.
- Parcourir toutes les pages (pays, parcs, fiches de chaque parc, en fr et en) et vérifier : aucun « undefined », « NaN » ou « [object », aucune erreur JavaScript, toutes les sources citées existent dans `sources`.
- Regarder les écrans à 390 px de large (captures) pour la mise en page, et les montrer à l'utilisateur quand l'affichage change.

## 10. Ajouter un pays (méthode qui a marché)
1. Choisir les parcs principaux du pays (avec l'utilisateur).
2. Une recherche par parc (agents en parallèle), avec une consigne commune :
   - sources officielles d'abord (organismes gestionnaires, recensements nationaux, plans de gestion, études), avec la date et le périmètre de chaque chiffre ;
   - **rouvrir chaque source avant de retenir un chiffre** ;
   - utiliser seulement les ids de la liste des animaux, **pages de groupe comprises** (`pythons`, `baboons`, `gyps`) quand l'espèce exacte n'est pas celle de la fiche mais que le groupe est présent ;
   - sortie JSON : `{sources[], park{…, zone, zoneNote}, animals{id:{pop, asOf, conf, src[index], trend?, note, spot, spotSrc}}, doubts[]}`.
3. Intégrer par script : renuméroter les sources (max + 1), ajouter les parcs, les `parkAnimals`, mettre `available: true` au pays, version + nouveauté, cache +1.
4. Tester (§9), ajouter `cover` + `outline` au pays (§5), puis publier seulement si l'utilisateur le demande (§4).
5. Résumer honnêtement : chiffres anciens, chiffres d'écosystème, présences fragiles, exclusions.

L'utilisateur ajoute les pays lui-même, à son rythme (pas de tâche automatique). **En pause depuis le 27 nov. 2026 (voir §11).**

## 11. Liste des pays (décidée le 26 nov. 2026)
- **⚠ Décision du 27 nov. 2026 : on reste sur les 4 pays actuels (Afrique du Sud, Kenya, Tanzanie, Namibie). Pas de nouveau pays pour l'instant** : on améliore ce qui existe (bugs, qualité, fonctionnalités, accès agences). La liste ci-dessous reste le plan pour plus tard.
- **10 pays principaux** : Afrique du Sud ✅, Kenya ✅, Tanzanie ✅, Namibie ✅, Botswana, Zambie, Zimbabwe, Ouganda, Rwanda, et **Mozambique ou Malawi** (10e place à choisir).
- **Deuxième cercle** (plus tard, après vérification des conseils aux voyageurs) : Malawi, Eswatini, Éthiopie, Angola, Gabon, Congo (Odzala), Tchad (Zakouma), RDC (Virunga), Bénin (Pendjari), Sénégal (Niokolo-Koba), Ghana (Mole), Côte d'Ivoire (Comoé).
- **À enlever** : Maghreb, Sahel et Sahara, petits pays et îles sans vrai safari. Madagascar : cas à part.
- **Fait en 3.1.0** : « Autres pays · bientôt » n'affiche que les pays `soon: true` dans `countries[]` = les 6 principaux restants + Mozambique + le deuxième cercle (dont Malawi) + **Madagascar** (20 pays ; 19 depuis la 3.5.0, la Namibie étant disponible). Les autres restent dans les données (pour « Où vit-il » sur les fiches) mais n'apparaissent plus sur l'accueil. 10e pays principal (Mozambique ou Malawi) : encore à choisir.

## 12. Vérification mensuelle automatique
Une tâche planifiée « Vérification mensuelle saffrica » tourne le 1er de chaque mois (8 h 59, heure de Zurich). Elle lit le site publié, vérifie **un seul pays par mois** (roulement : pays ayant des parcs, triés par id ; index = (année × 12 + mois) mod nombre de pays → avec 4 pays (ke, na, tz, za) : déc. 2026 Kenya, janv. 2027 Namibie, févr. 2027 Tanzanie, mars 2027 Afrique du Sud…), produit un rapport et un e-mail. Elle ne modifie rien. Quand l'utilisateur demande d'appliquer un rapport : intégrer les corrections sourcées, mettre à jour `meta.lastChecked` / `nextUpdate`, version, nouveauté, cache.

## 13. À faire plus tard
1. ~~Limites des parcs~~ : fait en 2.10.2 (contours OSM pour 22 parcs). Restent : Mapungubwe (trouver un contour complet), Waterberg (contour OSM ~616 km² pour 405 officiels : rectangle seulement), Tsavo Ouest (contour OSM ~7 000 km² pour 9 065 officiels). Pour un nouveau parc : Nominatim `search?format=jsonv2&polygon_geojson=1&polygon_threshold=0.002`, vérifier que la surface correspond à la surface officielle, puis ajouter `shape` + `zone` englobante. Contours dessinés sur les cartes depuis la 3.3.0.
2. Prochaine mise à jour des données le **1er décembre 2026** (revérifier statuts UICN et chiffres ; vautours oricou et Gyps en particulier).
3. Sources non relues : environ 15 au Serengeti et 14 à Ruaha. Recensement national tanzanien 2024/2025 : chiffres par parc pas encore publiés.
**⚠ Avant la sortie publique — à RAPPELER à l'utilisateur :** supprimer les **observations de test** dans la base Cloudflare D1 (au moins 2 lions à Wellington, Nouvelle-Zélande, lat ≈ −41.29, lng ≈ 174.78 ; vérifier aussi les autres tests). L'appli ne sait pas supprimer : c'est à faire dans Cloudflare → D1 → `observations` (`DELETE FROM observations WHERE …`).
4. **Règles contre le braconnage** (cacher ou retarder les positions des espèces sensibles) avant la sortie publique.
5. Page « Mes observations » avec suppression par code secret : proposée, pas décidée.
6. Après les 10 pays : nouvelles fiches pour les espèces proches mais différentes (porc-épic à crête, cobe de Bohor…), avec les illustrations à fournir par l'utilisateur ; revoir les babouins de Katavi.
7. Système de récompenses : les titres sont faits, la suite est prévue tout à la fin.
8. ~~Refonte du design~~ : faite en 3.0.0 (§5).
10. **À se rappeler (demandé par l'utilisateur le 27 nov. 2026)** : (a) **modifier les listes des animaux** (détails à demander à l'utilisateur) ; (b) **clé (code) agence de voyage pour les observations** (voir §14 : la carte des observations réservée aux voyageurs ayant un code d'agence).
11. **Compte Google (3.7.0) à activer** : l'utilisateur doit créer l'ID client OAuth Google (application Web, origine https://nauol.github.io) et le Worker `saffrica-compte` (§8), puis donner l'ID client → le mettre dans `GOOGLE_CLIENT_ID` de `index.html`, tester, publier. La 3.7.0 a été publiée avec le compte **désactivé** (ID vide) et sans annonce : à l'activation, nouvelle version + nouveauté « Votre compte Saffrica » (texte : se connecter avec Google pour garder ses animaux vus et ses observations sur un autre téléphone ; « Mon compte » dans le menu ☰ ; carte toujours anonyme).
12. **À faire tout à la fin (demandé le 28 nov. 2026)** : un bouton dans l'appli pour passer en mode sombre / clair (sans dépendre du réglage du téléphone). À rappeler quand l'utilisateur redemande où on en est (avec le compte Google §13.11).
9. Commercialisation plus tard : les illustrations appartiennent à l'utilisateur ; conditions d'utilisation des données UICN à vérifier ; fond de carte OpenStreetMap à remplacer si usage commercial.

## 14. Modèle commercial envisagé (idée de l'utilisateur, 27 nov. 2026 — pas encore construit)
- **Vendre Saffrica aux agences de voyage qui organisent des safaris** (pas aux lodges) : l'agence paie et offre l'appli à ses clients comme compagnon de voyage (ados, passionnés de nature). L'utilisateur **choisit lui-même** les agences.
- **Accès par code** fourni par l'agence au voyageur. Effet voulu : seuls les voyageurs de ces agences voient les positions des animaux → règle le problème du **braconnage** (§13.4). Moins d'observations partagées : accepté.
- **Durée (décision de l'utilisateur)** : le code ne coupe pas tout après le voyage. **Après une période limitée, on perd seulement la carte des observations** ; on **garde les fiches des animaux** et **ses animaux vus / enregistrés** (« Mes animaux »). Durée exacte à fixer (ex. dates du voyage + marge).
- Pistes techniques proposées (à valider) : vérifier le code **côté serveur** (relais Cloudflare, gratuit) car le dépôt et `donnees.js` sont publics ; fiches gratuites pour tous en vitrine possible ; logo « Offert par <agence> » ; IA photo réservée aux codes (limite le coût Gemini) ; Google Play accepte une appli à code (donner un code de test à Google).
- **Prix indicatifs proposés (raisonnement, pas un prix de marché vérifié ; à confronter aux agences)** : par an et par agence — petite (≤ 50 voyageurs) 400–600 € ; moyenne (≤ 150) 900–1 500 € ; grande (illimité + logo) 2 000–3 000 € ; soit ~8–12 € par voyageur. Formule « par voyageur » (~10 € le code) pour les agences sans engagement. Objectif de l'utilisateur : ~10 agences × ~100 voyageurs = **~1 000 voyageurs/an max**, étalés sur l'année → ~8 000–12 000 €/an. Conseils : 2–3 premières agences en essai gratuit ou gros rabais contre un avis ; demander d'abord leur volume avant de donner un prix.
- **Coûts estimés pour 1 000 voyageurs/an** (vérifiés le 27 nov. 2026) : Google Play 25 $ une fois ; IA photo Gemini payant ≈ 20–60 $/an (30 photos/voyageur, modèle 3.5 Flash-Lite 0,30 $/M jetons entrée, 2,50 $/M sortie ; cas prudent Flash ≈ 180 $/an, prix doublés au 1er janv. 2027) ; Cloudflare gratuit (100 000 requêtes/jour) ; tuiles OpenStreetMap 0 $ mais sans garantie pour un service commercial (accès retirable, pas d'usage hors ligne) ; fond de carte payant (MapTiler/Stadia) ≈ 300 $/an, à confirmer (l'offre gratuite MapTiler interdit l'usage commercial). Total ≈ 25 $ + 50 à 350 $/an.
- **Gemini gratuit** : les conditions Google (23 mars 2026) disent « You may use only Paid Services when making API Clients available to users in the European Economic Area, Switzerland, or the United Kingdom ». Les voyageurs utilisent la photo surtout en Afrique, mais téléchargent l'appli en Europe → zone grise. Options : (1) recommandé : offre payante + alerte de budget + limite de photos par code dans le relais ; (2) compromis gratuit : le relais refuse la photo depuis EEE/Suisse/RU (pays de la requête Cloudflare), limite : l'itinérance avec une SIM européenne peut sortir par l'Europe ; (3) plus tard : IA dans le téléphone (hors ligne, gros chantier). Rien n'est décidé.
- **Anonymat** : une observation envoyée ne contient ni nom ni code ; le code sert seulement à **ouvrir** la carte. « Mes observations » (souvenir) serait gardé **sur le téléphone**, comme « Mes animaux ».
- **Documents faits le 27 nov. 2026** (pages privées de l'utilisateur sur claude.ai, à partager depuis leur menu « Partager ») : présentation d'une page pour les agences https://claude.ai/artifact/QDsndfCXV8fLptbzSpJGR9 (4 captures, voyageur / agence / fonctionnement du code) ; maquette de l'accès par code + étude des coûts + anonymat https://claude.ai/artifact/WLwNCTCCMfPBDCQV5fbYqL (3 écrans : saisie du code, pendant le voyage avec « Offert par… », après le voyage : fiches et Mes animaux gardés, carte fermée).
- **Pistes écartées** (proposées par ChatGPT, jugées mauvaises) : SDK Nodle, partage de bande passante, vente de statistiques (positions = braconnage), calcul distribué / minage (interdit par Google Play), sondages. Autres pistes possibles plus tard : liens partenaires (affiliation lodges), bouton « Soutenir », partenariats lodges.
- **Google Play** : faisable sans réécrire l'appli (PWA → Trusted Web Activity avec PWABuilder) ; compte 25 $ une fois ; fichier `assetlinks.json` à la racine de `nauol.github.io` (2e dépôt `nauol.github.io`) ; test fermé obligatoire 12 testeurs × 14 jours ; politique de confidentialité ; formulaire sécurité des données.
- À faire avant de coder : demander à 3–5 agences si elles paieraient, combien et comment (par voyageur ou forfait annuel). Passage en activité commerciale = revoir la règle « zéro coût » (§1), Gemini payant, conditions UICN, fond de carte (§13.9).
