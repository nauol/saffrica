/*
 * Saffrica : test des fonctionnalités, une par une, dans un vrai navigateur.
 * Appelé par outils/test.js (section « Fonctionnalités »). Chaque vérification qui échoue
 * est signalée avec son nom ; rien n'est envoyé aux vrais relais (tout est simulé).
 *
 * But : qu'une fonctionnalité qui marchait avant ne puisse plus disparaître sans que le test le voie
 * (ex. 3.0.1 : le bouton « Choisir sur la carte » n'ouvrait plus rien).
 */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");

module.exports = async function fonctions({ browser, base, D, I, pb, log }) {
  const img = path.join(os.tmpdir(), "saffrica-test-lion.jpg");
  fs.writeFileSync(img, Buffer.from(I["animal-lion.jpg"].split(",")[1], "base64"));
  let relais = { result: { animal: true, sure: true, sci: "Panthera leo", name_fr: "Lion", name_en: "Lion" } }, relaisStatus = 200;
  const posts = [];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", permissions: ["geolocation"], geolocation: { latitude: -24.99, longitude: 31.59 } });
  await ctx.route("**/*saffrica-relais*/**", (r) => r.fulfill({ status: relaisStatus, json: relais }));
  await ctx.route("**/*saffrica-obs*/**", (r) => {
    /* comme le vrai relais : sans jeton de session → 401 ; sans clé d'activation valide → 403 */
    if (!/^Bearer .{20,}/.test(r.request().headers().authorization || "")) return r.fulfill({ status: 401, json: { error: "session" } });
    if (!(srv.act.active && srv.act.expires_at > Date.now())) return r.fulfill({ status: 403, json: { error: "cle" } });
    if (r.request().method() === "POST") { posts.push(JSON.parse(r.request().postData() || "{}")); return r.fulfill({ json: { ok: true } }); }
    const u = new URL(r.request().url()), animal = u.searchParams.get("animal");
    if (animal) return r.fulfill({ json: { observations: [{ id: "t1", animal, lat: -24.99, lng: 31.59, ts: Date.now() - 2 * 864e5, park: "kruger" }] } });
    /* carte : une observation au Kruger, une au Maasai Mara, une hors parc */
    return r.fulfill({ json: { observations: [
      { id: "t1", animal: "lion", lat: -24.99, lng: 31.59, ts: Date.now() - 2 * 864e5, park: "kruger" },
      { id: "t2", animal: "elephant", lat: -1.5, lng: 35.1, ts: Date.now() - 3 * 864e5, park: "maasai-mara" },
      { id: "t3", animal: "zebra", lat: -20.0, lng: 25.0, ts: Date.now() - 4 * 864e5, park: null }] } });
  });
  await ctx.route("**/nominatim.openstreetmap.org/**", (r) => r.fulfill({ json: { address: { country: "Afrique du Sud" } } }));
  await ctx.route("**/tile.openstreetmap.org/**", (r) => r.abort());
  /* compte : relais des comptes et connexion Google simulés ; srv = ce que « le serveur » connaît */
  const srv = { seen: [], obs: [], deleted: 0, logins: 0, pseudo: "Voya", act: { active: true, expires_at: Date.now() + 150 * 864e5 }, keyFails: 0, keyTries: [] };
  await ctx.route("**/*saffrica-compte*/**", (r) => {
    const q = r.request(), u = new URL(q.url()), body = JSON.parse(q.postData() || "{}");
    const prof = () => ({ email: "voyageur@example.com", name: "Voyageur Test", pseudo: srv.pseudo, seen: srv.seen.slice(), obs: srv.obs.slice(), activation: Object.assign({}, srv.act) });
    /* clé d'activation simulée : SAFF-BONN-ECLE-AAAA-AAAA = bonne clé, SAFF-PRIS-EAIL-LEUR-SAAA = déjà prise, le reste = mauvaise ; 5 échecs → pause */
    if (u.pathname === "/key") {
      srv.keyTries.push(body.key);
      if (srv.keyFails >= 5) return r.fulfill({ status: 429, json: { error: "pause", wait: 60 } });
      const k = String(body.key || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (k === "SAFFSUSPSUSPSUSPSUSP") return r.fulfill({ status: 403, json: { error: "suspendue", activation: srv.act } });
      if (k === "SAFFAVIEAVIEAVIEAVIE") { srv.act = { active: true, expires_at: Date.UTC(9999, 11, 31) }; return r.fulfill({ json: { ok: true, activation: srv.act } }); }
      if (k === "SAFFBONNECLEAAAAAAAA") { srv.act = { active: true, expires_at: Date.now() + 182 * 864e5 }; return r.fulfill({ json: { ok: true, activation: srv.act } }); }
      srv.keyFails++;
      if (k === "SAFFPRISEAILLEURSAAA") return r.fulfill({ status: 409, json: { error: "utilisee" } });
      return r.fulfill({ status: 400, json: { error: "cle" } });
    }
    if (u.pathname === "/login") { srv.logins++; return r.fulfill({ json: Object.assign({ token: "b".repeat(64) }, prof()) }); }
    if (u.pathname === "/me") return r.fulfill({ json: prof() });
    if (u.pathname === "/pseudo") { srv.pseudo = body.pseudo; return r.fulfill({ json: { ok: true, pseudo: body.pseudo } }); }
    if (u.pathname === "/seen") { srv.seen = body.seen || []; return r.fulfill({ json: { ok: true } }); }
    if (u.pathname === "/obs") { if (!srv.obs.some((o) => o.id === body.id)) srv.obs.push(body); return r.fulfill({ json: { ok: true } }); }
    if (u.pathname === "/account" && q.method() === "DELETE") { srv.deleted++; srv.seen = []; srv.obs = []; srv.pseudo = null; return r.fulfill({ json: { ok: true } }); }
    return r.fulfill({ json: { ok: true } });
  });
  await ctx.route("https://accounts.google.com/gsi/client", (r) => r.fulfill({ contentType: "application/javascript", body:
    "window.google={accounts:{id:{initialize:function(o){window.__gcb=o.callback;},renderButton:function(el){var b=document.createElement('button');b.id='fakeGoogle';b.type='button';b.textContent='Continuer avec Google';b.onclick=function(){window.__gcb({credential:'faux.jeton.google'});};el.appendChild(b);}}}};" }));
  await ctx.addInitScript(() => { try {
    window.SAFFRICA_GOOGLE_CLIENT_ID = "test-client.apps.googleusercontent.com";
    if (!sessionStorage.getItem("init")) { sessionStorage.setItem("init", "1"); localStorage.setItem("saffrica-cgu", "5"); localStorage.setItem("awf-lang", "fr");
      localStorage.setItem("saffrica-compte", JSON.stringify({ token: "b".repeat(64), email: "voyageur@example.com", name: "Voyageur Test", pseudo: "Voya", act: { active: true, expires_at: Date.now() + 150 * 864e5 } })); }
  } catch (e) {} });
  const page = await ctx.newPage();
  const erreurs = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  page.on("dialog", (d) => d.dismiss().catch(() => {}));

  const W = (ms) => page.waitForTimeout(ms || 250);
  const go = async (h) => { await page.evaluate((hh) => { location.hash = hh; }, h); await W(300); };
  const nb = (sel) => page.$$eval(sel, (els) => els.filter((e) => !e.closest("[hidden]") && e.offsetParent !== null).length);
  const txt = (sel) => page.$eval(sel, (e) => e.textContent).catch(() => "");
  const boutons = () => page.$$eval(".recbtns .rbtn", (bs) => bs.map((b) => b.textContent.trim()));
  const clicBouton = async (label) => { const b = await page.$(`.recbtns .rbtn:text-is("${label}")`); if (!b) throw new Error(`bouton « ${label} » introuvable (${(await boutons()).join(" | ")})`); await b.click(); await W(400); };
  const photo = async () => { await page.setInputFiles("#galInput", img); await page.waitForFunction(() => { const h = document.querySelector("#rec .recin h2"); return h && !/Analyse|Préparation|Analysing|Preparing/i.test(h.textContent); }, null, { timeout: 15000 }); await W(200); };
  const ok = [];
  async function verif(nom, fn) {
    if (process.env.SAFF_SEUL && !nom.includes(process.env.SAFF_SEUL)) return;   /* SAFF_SEUL="clé" : ne lancer que ces vérifications */
    if (process.env.SAFF_TRACE) console.log("→ " + nom);
    try { await fn(); ok.push(nom); }
    catch (e) { pb(`fonctionnalité « ${nom} » : ${String(e.message || e).split("\n")[0]}`); }
    await page.evaluate(() => { const r = document.getElementById("rec"); if (r) r.hidden = true; const p = document.getElementById("pick"); if (p) p.remove(); document.querySelectorAll(".zoomview").forEach((z) => z.remove()); }).catch(() => {});
  }
  const exige = (cond, msg) => { if (!cond) throw new Error(msg); };

  await page.goto(base + "#/"); await page.waitForSelector("#app *");
  const parcsDe = (c) => D.parks.filter((p) => p.country === c);

  /* ---------- accueil ---------- */
  await verif("accueil : cartes des pays avec frontière et un point par parc", async () => {
    await go("#/");
    const cartes = await page.$$eval("#items .ccard", (cs) => cs.map((c) => ({ href: c.getAttribute("href"), pts: c.querySelectorAll(".cmap circle").length, img: !!c.querySelector("img") })));
    const dispo = D.countries.filter((c) => c.available);
    exige(cartes.length === dispo.length, `${cartes.length} cartes au lieu de ${dispo.length}`);
    for (const c of dispo) {
      const k = cartes.find((x) => x.href === "#/c/" + c.id);
      exige(k, `carte ${c.id} absente`); exige(k.img, `carte ${c.id} sans image`);
      exige(k.pts === parcsDe(c.id).length, `carte ${c.id} : ${k.pts} points pour ${parcsDe(c.id).length} parcs`);
    }
  });
  await verif("accueil : recherche d'un animal", async () => {
    await go("#/"); await page.fill("#q", "lion"); await W();
    exige(await nb('#res a[href="#/a/lion"]') === 1, "le lion n'apparaît pas dans les résultats");
  });
  await verif("accueil : recherche d'un parc", async () => {
    await page.fill("#q", "kruger"); await W();
    exige(await nb('#res a[href="#/p/kruger"]') === 1, "le Kruger n'apparaît pas dans les résultats");
  });
  await verif("accueil : recherche d'un pays disponible", async () => {
    await page.fill("#q", "kenya"); await W();
    exige(await nb("#items > li") === 1, "le Kenya devrait être le seul pays affiché");
  });
  await verif("accueil : « bientôt » = principaux + 2e cercle + Madagascar seulement", async () => {
    await go("#/");
    const attendus = D.countries.filter((c) => !c.available && c.soon).length;
    exige(await page.$$eval("#soonList > li", (l) => l.length) === attendus, "nombre de pays « bientôt » faux");
    for (const [nom, la] of [["botswana", true], ["madagascar", true], ["malawi", true], ["maroc", false], ["mali", false]]) {
      await page.fill("#q", nom); await W(150);
      exige((await nb("#soonList > li")) === (la ? 1 : 0), `${nom} ${la ? "absent de" : "présent dans"} « bientôt »`);
    }
    await page.fill("#q", ""); await W();
  });
  await verif("accueil : recherche d'un pays « bientôt » (ouvre la liste repliée)", async () => {
    await page.fill("#q", "botswana"); await W();
    exige(await page.$eval("#soonBox", (d) => d.open && !d.hidden), "la liste « Autres pays » ne s'ouvre pas");
    exige(await nb("#soonList > li") === 1, "Botswana introuvable dans « Autres pays »");
    await page.fill("#q", ""); await W();
    exige(await nb("#items > li") === D.countries.filter((c) => c.available).length, "effacer la recherche ne réaffiche pas tous les pays");
  });
  await verif("accueil : tuiles Observations et Mes animaux", async () => {
    await go("#/");
    exige(await nb('.qa[href="#/obs"]') === 1, "tuile Observations absente");
    exige(await nb('.qa[href="#/mine"]') === 1, "tuile Mes animaux absente");
    exige(/0 \/ 63/.test(await txt('.qa[href="#/mine"]')), "compteur Mes animaux faux");
  });
  await verif("Identifier : d'abord le pays, puis le parc, puis la photo (centrée sur ce parc)", async () => {
    await go("#/");
    exige(/Explorer les parcs/.test(await txt("#cHead h2")) && /Choisissez un pays, puis un parc/.test(await txt(".csub")), "titre « Explorer les parcs » ou sa phrase d'explication absents");
    await page.click("#idTile"); await W();
    exige(await page.evaluate(() => location.hash) === "#/id", "la tuile Identifier n'ouvre pas le choix du pays");
    exige(await nb('.ccard[href="#/id/c/na"]') === 1 && await nb('.idpick[data-none]') === 1, "cartes des pays ou « Hors parc » absentes");
    await page.click('.ccard[href="#/id/c/na"]'); await W();
    exige(await nb(".idpick[data-park]") === D.parks.filter((p) => p.country === "na").length, "liste des parcs de Namibie incomplète");
    relais = { result: { animal: true, sure: true, sci: "Panthera leo", name_fr: "Lion", name_en: "Lion" } };
    const [fc] = await Promise.all([page.waitForEvent("filechooser", { timeout: 4000 }), page.click('.idpick[data-park="etosha"]')]);
    exige(fc, "toucher un parc n'ouvre pas le choix de photo");
    await fc.setFiles(img);
    await page.waitForFunction(() => { const h = document.querySelector("#rec .recin h2"); return h && /Lion/.test(h.textContent); }, null, { timeout: 15000 });
    exige(await page.evaluate(() => window.SAFFRICA_REC.area && window.SAFFRICA_REC.area.park) === "etosha", "le parc touché n'est pas retenu pour la carte");
    exige((await boutons()).includes("Juste voir la fiche"), "depuis Identifier, « Juste voir la fiche » devrait être proposé");
    await clicBouton("Annuler").catch(() => page.evaluate(() => { document.getElementById("rec").hidden = true; }));
  });
  await verif("accueil, Observations et Identifier : mêmes pays, même ordre, même présentation", async () => {
    const ordre = async (h) => { await go(h); return page.$$eval(".ccard", (cs) => cs.map((c) => c.getAttribute("href").split("/").pop())); };
    const a = await ordre("#/"), o = await ordre("#/obs"), i = await ordre("#/id");
    exige(a.join() === o.join() && a.join() === i.join(), `ordre des pays différent : accueil ${a} · observations ${o} · identifier ${i}`);
    exige(a.join() === "ke,za,na,tz", "ordre voulu : Kenya, Afrique du Sud, Namibie, Tanzanie — obtenu " + a);
    for (const h of ["#/obs", "#/id"]) {
      await go(h);
      exige(await nb("#app > .eyebrow") === 1 && /Où êtes-vous/.test(await txt("#app h1")), `${h} : présentation différente (surtitre + « Où êtes-vous ? »)`);
      exige((await txt("#app .lead")).length < 110, `${h} : texte d'introduction trop long`);
    }
  });
  await verif("compte : connexion Google obligatoire, récupération, synchro, Mon compte, suppression", async () => {
    const existe = async (sel) => (await page.$(sel)) !== null;
    srv.pseudo = null;
    srv.seen = ["giraffe"]; srv.obs = [{ id: "srv-obs-0001", animal: "lion", lat: -24.99, lng: 31.59, ts: Date.now() - 5 * 864e5, park: "kruger" }];
    /* nouveau téléphone : pas de compte, pas d'animaux vus */
    await page.evaluate(() => { localStorage.removeItem("saffrica-compte"); localStorage.removeItem("saffrica-seen"); localStorage.removeItem("saffrica-mesobs"); });
    await page.goto(base + "#/"); await page.reload(); await W(600);
    exige(await existe("#login"), "l'écran de connexion n'apparaît pas sans compte");
    await page.waitForSelector("#fakeGoogle", { timeout: 8000 });
    await page.click("#fakeGoogle"); await W(800);
    exige(!(await existe("#login")), "l'écran de connexion reste affiché après la connexion");
    /* pseudo obligatoire à la création du compte */
    exige(await existe("#pseudoBox") && !(await existe("#pseudoCancel")), "le pseudo n'est pas demandé (ou peut être évité) après la première connexion");
    await page.fill("#pseudoIn", "a"); await page.click("#pseudoOk"); await W(300);
    exige(/3 à 20/.test(await txt("#pseudoMsg")) && srv.pseudo === null && await existe("#pseudoBox"), "un pseudo trop court est accepté");
    await page.fill("#pseudoIn", "  Voya   Geur "); await page.click("#pseudoOk"); await W(800);
    exige(!(await existe("#pseudoBox")) && srv.pseudo === "Voya Geur", "le pseudo n'est pas enregistré (nettoyé) sur le compte : " + srv.pseudo);
    exige(await page.evaluate(() => JSON.parse(localStorage.getItem("saffrica-compte")).pseudo === "Voya Geur"), "le pseudo n'est pas gardé sur le téléphone");
    exige(await page.evaluate(() => JSON.parse(localStorage.getItem("saffrica-seen") || "[]").includes("giraffe")), "les animaux vus du compte ne sont pas récupérés");
    await go("#/compte"); await W(300);
    exige(/Voyageur Test/.test(await txt("#app h1")) && await nb("a.myobs") === 1 && /Lion/.test(await txt("a.myobs")), "« Mon compte » ne montre pas le nom ou l'observation récupérée");
    exige(/Pseudo : Voya Geur/.test(await txt("#app")), "« Mon compte » ne montre pas le pseudo");
    await page.click("#accPseudo"); await W(300);
    exige(await existe("#pseudoBox") && await existe("#pseudoCancel") && await page.$eval("#pseudoIn", (i) => i.value) === "Voya Geur", "changer le pseudo : fenêtre absente ou vide");
    await page.fill("#pseudoIn", "Lion-fan 7"); await page.click("#pseudoOk"); await W(800);
    exige(srv.pseudo === "Lion-fan 7" && /Pseudo : Lion-fan 7/.test(await txt("#app")), "le pseudo changé n'est pas enregistré ou affiché");
    await page.click("#accPseudo"); await W(300); await page.click("#pseudoCancel"); await W(200);
    exige(!(await existe("#pseudoBox")), "« Annuler » ne ferme pas la fenêtre du pseudo");
    await page.click("#menuBtn"); await W();
    exige(await nb('#menu a.mrow[href="#/compte"], #menu .mrow.cur') >= 1 && /Mon compte/.test(await txt("#menu")), "« Mon compte » absent du menu");
    await page.click("#menuOv").catch(() => {}); await W();
    /* cocher un animal → envoyé au compte */
    await go("#/p/kruger/a/leopard"); await page.click("#seenBtn"); await W(2200);
    exige(srv.seen.includes("leopard") && srv.seen.includes("giraffe"), "l'animal coché n'est pas enregistré sur le compte : " + srv.seen);
    await page.click("#seenBtn"); await W(2200);
    exige(!srv.seen.includes("leopard") && srv.seen.includes("giraffe"), "décocher un animal n'est pas enregistré sur le compte : " + srv.seen);
    exige(await page.evaluate(() => !JSON.parse(localStorage.getItem("saffrica-seen") || "[]").includes("leopard")), "l'animal décoché est revenu tout seul sur le téléphone");
    /* un autre téléphone décoche « giraffe » et coche « zebra » : ce téléphone suit le compte */
    srv.seen = ["zebra"];
    await page.evaluate(() => window.dispatchEvent(new Event("online"))); await W(1500);
    exige(await page.evaluate(() => { const l = JSON.parse(localStorage.getItem("saffrica-seen") || "[]"); return l.length === 1 && l[0] === "zebra"; }), "ce téléphone ne suit pas les changements faits ailleurs (décoché ou coché)");
    srv.seen = ["giraffe"]; await page.evaluate(() => window.dispatchEvent(new Event("online"))); await W(1500);
    /* suppression du compte */
    await go("#/compte"); await page.click("#accDelete"); await W();
    await clicBouton("Supprimer définitivement"); await W(600);
    exige(srv.deleted === 1, "la suppression n'a pas été demandée au serveur");
    exige(await page.evaluate(() => !localStorage.getItem("saffrica-compte") && !localStorage.getItem("saffrica-seen")), "les données du compte restent sur le téléphone");
    await clicBouton("Fermer"); await W(600);
    exige(await existe("#login"), "après suppression, l'écran de connexion devrait revenir");
    /* on se reconnecte pour la suite des tests */
    await page.waitForSelector("#fakeGoogle", { timeout: 8000 }); await page.click("#fakeGoogle"); await W(800);
    exige(!(await existe("#login")), "reconnexion impossible");
    exige(await existe("#pseudoBox"), "après suppression puis nouvelle connexion, le pseudo doit être redemandé");
    await page.fill("#pseudoIn", "Voya"); await page.click("#pseudoOk"); await W(800);
    exige(!(await existe("#pseudoBox")), "le pseudo n'a pas pu être saisi à nouveau");
  });
  await verif("mode clair / sombre : soleil et lune à côté du nom dans « Mon compte », choix gardé", async () => {
    const fond = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.evaluate(() => localStorage.removeItem("saffrica-theme"));
    await go("#/"); await go("#/compte"); await W(400);
    exige(await nb("#themeBtn") === 1 && await page.$eval("#themeBtn", (b) => b.closest(".acchead") !== null && !!b.closest(".acchead").querySelector("h1")), "le bouton soleil / lune n'est pas à côté du nom");
    await page.click("#themeBtn"); await W(250);
    exige(await nb("#themeMenu button") === 2, "le menu soleil / lune doit proposer 2 choix");
    await page.click('#themeMenu [data-t="dark"]'); await W(300);
    exige(await page.evaluate(() => document.documentElement.getAttribute("data-theme")) === "dark" && await fond() === "rgb(15, 17, 13)", "le mode sombre ne s'applique pas : " + await fond());
    exige(await nb("#themeMenu") === 0, "le menu reste ouvert après le choix");
    await page.reload(); await W(800); await go("#/compte"); await W(300);
    exige(await fond() === "rgb(15, 17, 13)", "le mode sombre n'est pas gardé après rechargement");
    await page.click("#themeBtn"); await W(250); await page.click('#themeMenu [data-t="light"]'); await W(300);
    exige(await fond() === "rgb(242, 242, 240)", "le mode clair ne s'applique pas : " + await fond());
    await page.click("#themeBtn"); await W(250); await page.keyboard.press("Escape"); await W(200);
    exige(await nb("#themeMenu") === 0, "Échap ne ferme pas le menu soleil / lune");
    await page.evaluate(() => localStorage.removeItem("saffrica-theme")); await page.reload(); await W(800);
    exige(await page.evaluate(() => !document.documentElement.hasAttribute("data-theme")), "sans choix, l'appli doit suivre le réglage du téléphone");
  });
  await verif("écrans sans textes d'explication (ils sont dans les conditions)", async () => {
    for (const h of ["#/", "#/id/c/za", "#/obs/c/za", "#/obs/kruger", "#/p/kruger/a/lion"]) {
      await go(h); await W(300);
      const t = await page.evaluate(() => document.getElementById("app").innerText);
      exige(!/intelligence artificielle \(Google\)|contributeurs OpenStreetMap|pas des comptages exacts/.test(t), `texte d'explication encore affiché sur ${h}`);
    }
  });

  /* ---------- pays, parc, fiche ---------- */
  await verif("page pays : carte et liste des parcs", async () => {
    await go("#/c/ke");
    exige(await nb(".ccard.static .cmap circle") === parcsDe("ke").length, "frontière ou points absents");
    exige(await nb('a.row[href^="#/p/"]') === parcsDe("ke").length, "liste des parcs incomplète");
  });
  await verif("page parc : animaux, recherche, observations, sources, légende", async () => {
    const k = D.parks.find((p) => p.id === "kruger");
    await go("#/p/kruger");
    exige(await nb("#items > a.tile") === k.animals.length, "grille d'animaux incomplète");
    await page.fill("#q", "lion"); await W();
    exige(await nb("#items > a.tile") >= 1 && await nb("#items > a.tile") < k.animals.length, "la recherche ne filtre pas");
    exige(await nb('a.obsbtn[href="#/obs/kruger"]') === 1, "lien vers la carte des observations absent");
    exige(await page.$$eval(".card.park details .sources li, .srcfold details .sources li", (l) => l.length) > 0, "sources du parc absentes");
    exige(await nb(".legend li") === 5, "légende des statuts absente");
  });
  await verif("page parc (version courte) : rectangles, à propos, à savoir, statut discret", async () => {
    for (const id of Object.keys(D.parkBriefs || {})) {
      const p = D.parks.find((x) => x.id === id);
      await go("#/"); /* repartir d'une page neuve : la recherche de la vérification précédente masquerait des tuiles */
      await go("#/p/" + id);
      exige(await nb(".factgrid .fc") === 6, id + " : il faut 6 rectangles « En bref »");
      exige(await nb(".tsec .krow") >= 1, id + " : rubrique « À savoir » absente");
      exige(await nb("#items > a.tile .badge") === 0, id + " : les grosses pastilles de statut devraient avoir disparu");
      exige(await nb("#items > a.tile .sdot") === p.animals.length, id + " : un point de couleur par animal attendu");
      exige(await nb(".seenline strong") === 0, id + " : pas de gras dans la ligne « vus »");
      exige(await nb(".card.park") === 0, id + " : l'ancienne carte du parc ne devrait plus être là");
    }
    await go("#/p/maasai-mara");
    const gm = await page.textContent(".factgrid");
    exige(/\d+\+ espèces/.test(gm) && await nb(".factgrid .scale") === 1, "Maasai Mara : « N+ espèces » et l'échelle attendus pour les mammifères");
    await go("#/"); await go("#/p/kruger");
    exige(await nb(".factgrid .scale") === 0 && (await page.textContent(".factgrid")).includes("148 espèces"), "Kruger : le vrai chiffre (148) doit rester, sans échelle");
  });
  await verif("page publique « Confidentialité et conditions » : même texte que les conditions de l'appli", async () => {
    const fs = require("fs"), path = require("path");
    const root = path.join(__dirname, "..");
    const app = fs.readFileSync(path.join(root, "index.html"), "utf8");
    const a = app.indexOf("  var CGU = "), z = app.indexOf("  var FLAGS = ");
    const conditions = new Function(app.slice(a, z).replace("var CGU =", "return"))();
    const doc = fs.readFileSync(path.join(root, "confidentialite.html"), "utf8");
    const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    for (const l of ["fr", "en"]) {
      exige(doc.includes(esc(conditions[l].sum)), "confidentialite.html (" + l + ") : résumé différent des conditions de l'appli (régénérer la page)");
      conditions[l].body.forEach((p, i) => {
        const m = p.match(/^([^.]{2,40})\. (.*)$/s), reste = m ? m[2] : p;
        exige(doc.includes(esc(reste)), "confidentialite.html (" + l + ") : le paragraphe " + (i + 1) + " diffère des conditions de l'appli (régénérer la page)");
      });
    }
    /* la page est servie et lisible */
    const ml = fs.readFileSync(path.join(root, "mentions-legales.html"), "utf8");
    for (const [nom, txt] of [["index.html", app], ["confidentialite.html", doc], ["mentions-legales.html", ml]]) exige(!/À COMPLÉTER|TO COMPLETE/.test(txt), nom + " : il reste un champ « À COMPLÉTER »");
    exige(/Éditeur/.test(ml) && /Publisher/.test(ml) && /GitHub, Inc\./.test(ml) && /Cloudflare, Inc\./.test(ml), "mentions-legales.html : éditeur ou hébergeurs absents (node outils/pages-legales.js)");
    exige(/Politique de confidentialité/.test(doc) && /Privacy policy/.test(doc) && /24 heures au plus/.test(doc) && /PFPDT/.test(doc), "confidentialite.html : politique de confidentialité incomplète (node outils/pages-legales.js)");
    await page.goto(base + "#/"); await W(400);
    exige(await nb('footer a[href^="confidentialite.html"]') === 1 && await nb('footer a[href^="mentions-legales.html"]') === 1, "pied de page : liens Confidentialité / Mentions légales absents");
    await page.goto(base + "confidentialite.html"); await W(300);
    exige(await nb("section h2") === 2 && /Confidentialité et conditions/.test(await txt("#fr h2")), "la page confidentialite.html ne s'affiche pas");
    await page.goto(base + "#/"); await W(500);
  });
  await verif("pages de parcs : aucune information perdue (chaque mot et chiffre d'origine est sur la page, fr + en)", async () => {
    const tok = (t) => (t.toLowerCase().replace(/[\u00a0\u202f]/g, " ").replace(/[’']/g, " ").match(/[\p{L}\p{N}]+/gu) || []);
    const notFound = (t) => /^Non trouvé|^Not found/.test(t);
    /* mots de qualification remplacés par « ≈ » ou « + » dans les rectangles (« Over 400 » devient « 400+ ») */
    /* + mots vides qui redisaient seulement « nombre d'espèces » déjà dans le rectangle */
    const signe = new Set(["over", "more", "than", "about", "approximately", "roughly", "environ", "près", "recensées", "recensé", "recensés", "observées", "notées", "identifiées", "recorded", "observed", "noted", "identified", "bird", "mammal", "find", "creation", "created", "larger", "highlight"]);
    const perdu = [];
    const passe = async (l) => {
      for (const id of Object.keys(D.parkBriefs || {})) {
        const p = D.parks.find((x) => x.id === id);
        await go("#/"); await go("#/p/" + id);
        const vu = new Set(tok(await page.evaluate(() => { document.querySelectorAll("details").forEach((d) => { d.open = true; }); return document.body.innerText; })));
        const origine = [p.about[l], p.bestTime[l]].concat(p.facts.filter((f) => !notFound(f.value[l])).map((f) => f.label[l] + " " + f.value[l]));
        const supprime = new Set((D.parkBriefs[id].dropped || []).flatMap((d) => tok(d[l] || ""))); /* passages retirés exprès : ils redisaient un rectangle */
        for (const t of origine) for (const w of tok(t)) if (!vu.has(w) && !signe.has(w) && !supprime.has(w)) perdu.push(l + " " + id + " : « " + w + " »");
      }
    };
    await passe("fr");
    await go("#/"); await page.click("#langBtn"); await W(); await page.click('#langMenu [data-l="en"]'); await W();
    await passe("en");
    await go("#/"); await page.click("#langBtn"); await W(); await page.click('#langMenu [data-l="fr"]'); await W();
    exige(perdu.length === 0, perdu.length + " mot(s) d'origine absents des pages de parcs, par exemple : " + perdu.slice(0, 8).join(" ; "));
  });
  await verif("fiche : bouton « vu » (marche, s'enregistre, s'annule)", async () => {
    await go("#/p/kruger/a/lion");
    await page.click("#seenBtn"); await W();
    exige(await page.$eval("#seenBtn", (b) => b.classList.contains("on")), "le bouton ne passe pas à « vu »");
    exige((await page.evaluate(() => localStorage.getItem("saffrica-seen") || "")).includes("lion"), "« vu » non mémorisé");
    await page.click("#seenBtn"); await W();
    exige(!(await page.evaluate(() => localStorage.getItem("saffrica-seen") || "")).includes("lion"), "« vu » ne s'annule pas");
  });
  await verif("fiche : zoom de l'illustration", async () => {
    await go("#/p/kruger/a/lion"); await page.click("#zoomBtn"); await W();
    exige(await nb(".zoomview img") === 1, "le zoom ne s'ouvre pas");
    await page.click(".zoomview button"); await W();
    exige(await nb(".zoomview") === 0, "le zoom ne se ferme pas");
  });
  await verif("fiche : dernière observation, chiffres, sources, pays", async () => {
    await go("#/p/kruger/a/lion"); await W(800);
    const ls = await txt("#lsBody");
    exige(ls && !/Chargement|Loading/i.test(ls), "la dernière observation ne s'affiche pas");
    exige(await nb(".factgrid .fc") >= 8 && /1 620/.test(await txt(".fc.pk .v")) && (await txt(".fc.world .v")).length > 0, "rectangles des chiffres absents ou incomplets");
    exige(!(await page.$$eval(".sx", (l) => l.some((e) => parseFloat(getComputedStyle(e).borderLeftWidth) > 1))), "les barres de couleur mâle/femelle sont revenues");
    const vides = await page.$$eval(".fc .v", (l) => l.filter((e) => !e.textContent.trim()).length);
    exige(vides === 0, vides + " rectangle(s) sans valeur");
    exige(await page.$$eval(".sheet .sources li", (l) => l.length) > 0, "sources absentes");
    exige(await nb('.range a.chip[href="#/c/za"]') >= 1, "lien vers le pays absent de « Où vit-il »");
    exige(await page.$eval(".srcfold details", (d) => !d.open).catch(() => false), "les sources de la fiche devraient être repliées");
    await page.click(".srcfold summary"); await W();
    exige(await page.$eval(".srcfold details", (d) => d.open), "la flèche ne déplie pas les sources");
  });
  await verif("fiche → « Voir toutes les observations » : carte filtrée sur cet animal", async () => {
    await go("#/p/kruger/a/lion"); await W(800);
    const href = await page.$eval("#lsBody a.obsbtn", (a) => a.getAttribute("href"));
    exige(/\/a\/lion$/.test(href), "le lien ne garde pas l'animal : " + href);
    await page.click("#lsBody a.obsbtn");
    await page.waitForFunction(() => { const s = document.getElementById("obsSel"); return s && s.options.length > 1; }, null, { timeout: 15000 });
    exige(await page.$eval("#obsSel", (s) => s.value) === "lion", "la carte ne s'ouvre pas filtrée sur le lion");
  });
  await verif("fiche d'un groupe : types et liens", async () => {
    await go("#/a/baboons");
    exige(await nb(".types .ty") > 0, "les types de babouins ne s'affichent pas");
  });
  await verif("bouton retour : fiche → parc → pays → accueil", async () => {
    await go("#/"); await go("#/c/za"); await go("#/p/kruger"); await go("#/p/kruger/a/lion"); await page.click("#backBtn"); await W();
    exige(await page.evaluate(() => location.hash) === "#/p/kruger", "fiche → parc");
    await page.click("#backBtn"); await W();
    exige(await page.evaluate(() => location.hash) === "#/c/za", "parc → pays");
    await page.click("#backBtn"); await W();
    exige(await page.evaluate(() => location.hash) === "#/", "pays → accueil");
    exige(await page.$eval("#backBtn", (b) => b.hidden), "le bouton retour reste visible à l'accueil");
  });

  await verif("bouton retour : revient à la page d'où l'on vient (parc → carte des observations → parc)", async () => {
    await go("#/"); await go("#/c/za"); await go("#/p/kruger");
    await page.click('a.obsbtn[href="#/obs/kruger"]'); await W(400);
    exige(await page.evaluate(() => location.hash) === "#/obs/kruger", "le bouton du parc n'ouvre pas sa carte des observations");
    exige(await nb('a.parklink[href="#/p/kruger"]') === 1, "pas de lien « Infos et animaux du parc » sur la carte du parc");
    await page.click("#backBtn"); await W();
    exige(await page.evaluate(() => location.hash) === "#/p/kruger", "retour depuis la carte ne ramène pas au parc");
    await page.click('a.obsbtn[href="#/obs/kruger"]'); await W(400);
    await page.click('a.parklink'); await W();
    exige(await page.evaluate(() => location.hash) === "#/p/kruger", "le lien « Infos et animaux du parc » ne mène pas au parc");
    await page.click("#backBtn"); await W();
    exige(await page.evaluate(() => location.hash) === "#/c/za", "après le lien, retour devrait mener au pays");
    await go("#/obs"); await go("#/obs/c/za"); await go("#/obs/kruger"); await page.click("#backBtn"); await W();
    exige(await page.evaluate(() => location.hash) === "#/obs/c/za", "depuis Observations, retour devrait rester dans Observations");
  });

  /* ---------- Mes animaux ---------- */
  await verif("Mes animaux : cocher, titre, filtres, recherche", async () => {
    await page.evaluate(() => localStorage.removeItem("saffrica-seen"));
    await go("#/mine");
    await page.click('.tilewrap[data-id="lion"] .chk'); await W();
    exige(/1 vu/.test(await txt("#rank")), "le compteur ne passe pas à 1");
    await page.click('#flt button[data-f="seen"]'); await W();
    exige(await nb("#items > .tilewrap") === 1, "filtre « Vus » faux");
    await page.click('#flt button[data-f="not"]'); await W();
    exige(await nb("#items > .tilewrap") === 62, "filtre « Pas encore vus » faux");
    await page.click('#flt button[data-f="all"]'); await page.fill("#q", "zèbre"); await W();
    exige(await nb("#items > .tilewrap") >= 1 && await nb("#items > .tilewrap") < 63, "la recherche ne filtre pas");
    await page.evaluate(() => localStorage.removeItem("saffrica-seen"));
  });

  /* ---------- menu, langue, pied de page, conditions ---------- */
  await verif("menu : bloc fixe, « vous êtes ici », navigation", async () => {
    await go("#/p/kruger/a/lion"); await page.click("#menuBtn"); await W();
    exige(await nb("#menu .mrow") >= 6, "menu incomplet (3 fixes + pays, parc, animal)");
    await page.click('#menu a.mrow[href="#/obs"]'); await W();
    exige(await page.evaluate(() => location.hash) === "#/obs" && await page.$eval("#menu", (m) => m.hidden), "le lien du menu ne navigue pas ou le menu reste ouvert");
  });
  await verif("langue : passer en anglais et revenir", async () => {
    await go("#/"); await page.click("#langBtn"); await W();
    exige(await nb("#langMenu button") === 2, "le bouton de langue n'ouvre pas le menu déroulant");
    await page.keyboard.press("Escape"); await W();
    exige(await nb("#langMenu") === 0, "Échap ne ferme pas le menu des langues");
    await page.click("#langBtn"); await W(); await page.click('#langMenu [data-l="en"]'); await W();
    exige(await page.evaluate(() => document.documentElement.lang) === "en" && /Collect the wildlife/.test(await txt("h1")), "le passage en anglais ne marche pas");
    exige(await nb("#langMenu") === 0, "le menu des langues reste ouvert après le choix");
    await page.click("#langBtn"); await W(); await page.click('#langMenu [data-l="fr"]'); await W();
    exige(await page.evaluate(() => document.documentElement.lang) === "fr", "le retour en français ne marche pas");
  });
  await verif("pied de page : Nouveautés et conditions", async () => {
    await go("#/"); await page.click('#footer a[href="#/news"]'); await W();
    exige(await nb("article.upd") === D.updates.length, "page Nouveautés incomplète");
    await page.click("#cguLink"); await W();
    exige(await nb("#cguOk") === 1, "les conditions ne s'ouvrent pas");
    await page.click("#cguOk"); await W();
  });
  await verif("conditions à la première ouverture", async () => {
    await page.evaluate(() => localStorage.removeItem("saffrica-cgu")); await page.reload(); await W(500);
    exige(await nb("#cguOk") === 1, "les conditions ne s'affichent pas au premier lancement");
    await page.click("#cguOk"); await W();
    exige(await page.evaluate(() => localStorage.getItem("saffrica-cgu")) === "5", "l'acceptation n'est pas mémorisée");
    /* conditions revues (version 5) : quelqu'un qui avait accepté la version 4 les revoit */
    await page.evaluate(() => localStorage.setItem("saffrica-cgu", "4")); await page.reload(); await W(500);
    exige(await nb("#cguOk") === 1, "les nouvelles conditions (version 5) ne sont pas présentées à qui avait accepté la version 4");
    await page.click("#cguOk"); await W();
  });

  /* ---------- observations ---------- */
  await verif("observations : pays, parcs, carte et filtre", async () => {
    await go("#/obs");
    exige(await nb('a.ccard[href^="#/obs/c/"]') === D.countries.filter((c) => D.parks.some((p) => p.country === c.id)).length, "cartes des pays incomplètes");
    exige(await nb('a.row[href="#/obs/none"]') === 1, "« Hors parc » absent");
    exige(await nb("#photoBtn") === 0, "la page Observations ne doit plus avoir de bouton photo (choisir d'abord où l'on est)");
    await go("#/obs/c/za");
    exige(await nb('a.row[href^="#/obs/"]') === parcsDe("za").length, "liste des parcs incomplète");
    exige(await nb("#photoBtn") === 1, "bouton photo absent sur la page du pays");
    await go("#/obs/kruger");
    await page.waitForFunction(() => document.querySelector("#obsMap.leaflet-container") || /réseau|connexion/i.test((document.getElementById("obsMsg") || {}).textContent || ""), null, { timeout: 15000 });
    if (await nb("#obsMap.leaflet-container")) {
      exige(await page.$$eval("#obsSel option", (o) => o.length) >= 2, "le filtre par animal n'est pas rempli");
      exige(await page.$$eval(".leaflet-interactive", (o) => o.length) >= 1, "aucun point d'observation sur la carte");
    } else log("  (carte Leaflet non téléchargeable ici : message « pas de réseau » vérifié à la place)");
  });

  /* ---------- photos : tous les résultats possibles ---------- */
  const photoDepuis = async (h) => { await go(h); await photo(); };
  await verif("photo : animal reconnu → noter sur place (position GPS) → enregistré dans le bon parc", async () => {
    relais = { result: { animal: true, sure: true, sci: "Panthera leo", name_fr: "Lion", name_en: "Lion" } };
    posts.length = 0;
    await photoDepuis("#/obs/kruger");
    await clicBouton("Noter l’observation"); await clicBouton("Oui, je suis sur place"); await W(800);
    exige(/Kruger/.test(await txt("#rec .recin")), "le parc Kruger n'est pas reconnu depuis la position");
    await clicBouton("Enregistrer"); await page.waitForSelector("#rec h2:has-text('enregistrée')", { timeout: 10000 });
    exige(posts.length === 1 && posts[0].animal === "lion" && posts[0].park === "kruger", "observation non envoyée ou mauvais parc : " + JSON.stringify(posts));
    await clicBouton("Voir la fiche");
    exige(/#\/a\/lion/.test(await page.evaluate(() => location.hash)), "« Voir la fiche » n'ouvre pas la fiche");
  });
  await verif("photo : photo ancienne → choisir sur la carte → revenir", async () => {
    await photoDepuis("#/obs/kruger");
    await clicBouton("Noter l’observation"); await clicBouton("Non, photo plus ancienne");
    await page.click("#obsMapBtn"); await W(400);
    exige(await nb("#pickMap") === 1, "« Choisir sur la carte » n'ouvre pas la carte");
    await page.click(".recback"); await W();
    exige(await nb("#obsCoord") === 1, "la flèche retour de la carte ne revient pas à « Où et quand »");
  });
  await verif("photo : flèches retour à chaque étape (sans perdre la photo ni l'animal)", async () => {
    relais = { result: { animal: true, sure: true, sci: "Panthera leo", name_fr: "Lion", name_en: "Lion" } };
    await photoDepuis("#/id");
    exige(await nb("#rec .recback") === 0, "le résultat de l'IA ne devrait pas avoir de flèche retour");
    await clicBouton("Noter l’observation");
    await page.click("#rec .recback"); await W();
    exige(/Lion/.test(await txt("#rec h2")) && (await boutons()).includes("Noter l’observation"), "« Noter où ? » ← ne revient pas au résultat");
    await clicBouton("Noter l’observation"); await clicBouton("Non, photo plus ancienne");
    await page.click("#rec .recback"); await W();
    exige(/Noter où/.test(await txt("#rec h2")), "« Où et quand » ← ne revient pas à « Noter où ? »");
    await clicBouton("Non, photo plus ancienne");
    await page.fill("#obsCoord", "-24.99, 31.59"); await clicBouton("Continuer");
    exige(/Enregistrer/.test(await txt("#rec h2")), "pas d'écran « Enregistrer »");
    await page.click("#rec .recback"); await W();
    exige(await nb("#obsCoord") === 1 && (await page.inputValue("#obsCoord")) === "-24.99, 31.59", "« Enregistrer » ← ne revient pas à « Où et quand » avec les coordonnées");
    await clicBouton("Annuler");
    await photoDepuis("#/id");
    await clicBouton("Noter l’observation"); await clicBouton("Oui, je suis sur place"); await W(800);
    exige(/Enregistrer/.test(await txt("#rec h2")), "pas d'écran « Enregistrer » après la position");
    await page.click("#rec .recback"); await W();
    exige(/Noter où/.test(await txt("#rec h2")), "« Enregistrer » (sur place) ← ne revient pas à « Noter où ? »");
  });
  await verif("photo : « Juste voir la fiche » puis flèche retour → revient à la photo", async () => {
    relais = { result: { animal: true, sure: true, sci: "Panthera leo", name_fr: "Lion", name_en: "Lion" } };
    await photoDepuis("#/id");
    await clicBouton("Juste voir la fiche");
    exige(/^#\/a\/lion/.test(await page.evaluate(() => location.hash)), "« Juste voir la fiche » n'ouvre pas la fiche");
    exige(await page.$eval("#rec", (r) => r.hidden), "la fenêtre photo reste ouverte sur la fiche");
    await page.click("#backBtn"); await W(400);
    exige(!(await page.$eval("#rec", (r) => r.hidden)) && (await boutons()).includes("Noter l’observation") && await nb("#rec .recin img") === 1, "la flèche retour ne rouvre pas le résultat avec la photo");
    await clicBouton("Noter l’observation");
    exige(/Noter où/.test(await txt("#rec h2")), "depuis la photo retrouvée, « Noter l'observation » ne marche pas");
    await clicBouton("Annuler"); await go("#/");
    await go("#/a/lion"); await page.click("#backBtn"); await W();
    exige(await page.$eval("#rec", (r) => r.hidden), "une fiche ouverte plus tard ne devrait plus rouvrir l'ancienne photo");
  });
  const centreCarte = async (depuis) => {
    relais = { result: { animal: true, sure: true, sci: "Panthera leo", name_fr: "Lion", name_en: "Lion" } };
    await photoDepuis(depuis);
    await clicBouton("Noter l’observation"); await clicBouton("Non, photo plus ancienne");
    await page.click("#obsMapBtn");
    await page.waitForFunction(() => window.SAFFRICA_REC && window.SAFFRICA_REC.pickMap && document.querySelector("#pickMap.leaflet-container"), null, { timeout: 15000 });
    await W(400);
    return page.evaluate(() => { const m = window.SAFFRICA_REC.pickMap, c = m.getCenter(); return { lat: c.lat, lng: c.lng, zoom: m.getZoom() }; });
  };
  await verif("photo : « Choisir sur la carte » centré sur le parc choisi", async () => {
    const k = D.parks.find((p) => p.id === "kruger"), c = await centreCarte("#/obs/kruger");
    exige(Math.abs(c.lat - k.map.lat) < 0.3 && Math.abs(c.lng - k.map.lng) < 0.3 && c.zoom === k.map.zoom, "carte non centrée sur le Kruger : " + JSON.stringify(c));
  });
  await verif("carte des observations : la même partout (tous les parcs + hors parc)", async () => {
    for (const [h, centre] of [["#/obs/kruger", D.parks.find((p) => p.id === "kruger").map], ["#/obs/maasai-mara", D.parks.find((p) => p.id === "maasai-mara").map], ["#/obs/none", null]]) {
      await go(h);
      await page.waitForFunction(() => window.SAFFRICA_REC && window.SAFFRICA_REC.obsMap && document.querySelectorAll("#obsMap .leaflet-interactive").length >= 3, null, { timeout: 15000 });
      exige(await page.$$eval("#obsMap .leaflet-interactive", (l) => l.length) === 3, `${h} : les 3 observations (2 parcs + hors parc) ne sont pas toutes sur la carte`);
      exige(await page.$$eval("#obsSel option", (o) => o.length) === 4, `${h} : le filtre ne liste pas les animaux de tous les parcs`);
      const c = await page.evaluate(() => { const m = window.SAFFRICA_REC.obsMap, x = m.getCenter(); return { lat: x.lat, lng: x.lng, zoom: m.getZoom() }; });
      if (centre) exige(Math.abs(c.lat - centre.lat) < 0.3 && Math.abs(c.lng - centre.lng) < 0.3 && c.zoom === centre.zoom, `${h} : la carte n'est pas centrée sur le parc ` + JSON.stringify(c));
      else exige(c.zoom <= 4, `${h} : la carte « hors parc » devrait montrer toute l'Afrique ` + JSON.stringify(c));
    }
    await page.selectOption("#obsSel", "elephant"); await W(300);
    exige(await page.$$eval("#obsMap .leaflet-interactive", (l) => l.length) === 1, "le filtre par animal ne marche pas sur la carte unique");
  });
  await verif("« Choisir sur la carte » ne montre pas les autres observations", async () => {
    await centreCarte("#/obs/kruger");
    exige(await page.$$eval("#pickMap .leaflet-interactive", (l) => l.length) === 0, "des observations apparaissent sur « Choisir sur la carte »");
  });
  await verif("cartes : limites des parcs dessinées, et toucher la carte marche toujours", async () => {
    const n = D.parks.filter((p) => p.shape || p.zone).length;
    await go("#/obs/kruger");
    await page.waitForFunction(() => window.SAFFRICA_REC && window.SAFFRICA_REC.obsMap && document.querySelector("#obsMap .leaflet-overlay-pane path"), null, { timeout: 15000 });
    exige(await page.$$eval("#obsMap .leaflet-overlay-pane path:not(.leaflet-interactive)", (l) => l.length) === n, "limites des parcs absentes de la carte d'un parc");
    await centreCarte("#/obs/kruger");
    exige(await page.$$eval("#pickMap .leaflet-overlay-pane path:not(.leaflet-interactive)", (l) => l.length) === n, "limites des parcs absentes de « Choisir sur la carte »");
    const box = await page.$eval("#pickMap", (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await page.mouse.click(box.x, box.y); await W(300);
    exige(/-?\d+\.\d{5}, -?\d+\.\d{5}/.test(await txt("#pickMsg")), "toucher la carte (dans un parc) ne place plus le point");
  });
  await verif("photo : « Choisir sur la carte » centré sur le pays choisi", async () => {
    const c = await centreCarte("#/obs/c/ke");
    exige(c.lat > -5 && c.lat < 5 && c.lng > 33 && c.lng < 42 && c.zoom >= 4, "carte non centrée sur le Kenya : " + JSON.stringify(c));
  });
  await verif("photo : « Choisir sur la carte » sur toute l'Afrique depuis « Hors parc » ou l'accueil", async () => {
    for (const h of ["#/obs/none", "#/id"]) { const c = await centreCarte(h); exige(c.zoom <= 4, `${h} : carte trop zoomée ` + JSON.stringify(c)); }
  });
  await verif("carte d'un parc : la fenêtre photo passe bien devant la carte", async () => {
    await go("#/obs/kruger");
    await page.waitForFunction(() => document.querySelector("#obsMap .leaflet-tile-pane"), null, { timeout: 15000 });
    /* tuiles simulées qui couvrent toute la carte (les vraies tuiles ne se chargent pas pendant le test) */
    await page.evaluate(() => { const t = document.createElement("div"); t.style.cssText = "position:absolute;left:-3000px;top:-3000px;width:7000px;height:7000px;background:#9c9"; document.querySelector("#obsMap .leaflet-tile-pane").appendChild(t); });
    await photo();
    const dessus = await page.evaluate(() => {
      const r = document.querySelector("#rec .recin").getBoundingClientRect(), pts = [[0.5, 0.5], [0.5, 0.9], [0.2, 0.8], [0.8, 0.95]];
      return pts.every(([x, y]) => { const e = document.elementFromPoint(r.left + r.width * x, r.top + r.height * y); return e && e.closest("#rec"); });
    });
    exige(dessus, "la carte du parc passe devant la fenêtre");
  });
  await verif("photo : coordonnées fausses → message d'erreur", async () => {
    await photoDepuis("#/obs/kruger");
    await clicBouton("Noter l’observation"); await clicBouton("Non, photo plus ancienne");
    await page.fill("#obsCoord", "n'importe quoi"); await clicBouton("Continuer");
    exige(await nb("#obsCoord") === 1 && /non valides|Invalid/i.test(await txt("#rec .recin")), "pas de message pour des coordonnées fausses");
  });
  await verif("photo : sans réseau à l'envoi → observation gardée puis envoyée", async () => {
    posts.length = 0;
    await photoDepuis("#/obs/kruger");
    await clicBouton("Noter l’observation"); await clicBouton("Non, photo plus ancienne");
    await page.fill("#obsCoord", "-2.33, 34.83"); await clicBouton("Continuer");
    await ctx.setOffline(true);
    await clicBouton("Enregistrer"); await page.waitForSelector("#rec h2:has-text('gardée')", { timeout: 10000 });
    exige((await page.evaluate(() => JSON.parse(localStorage.getItem("saffrica-obsq") || "[]").length)) === 1, "l'observation n'est pas gardée en attente");
    await ctx.setOffline(false); await page.evaluate(() => window.dispatchEvent(new Event("online"))); await go("#/obs"); await W(1500);
    exige(posts.length === 1 && posts[0].park === "serengeti", "l'observation gardée n'est pas envoyée au retour du réseau (ou mauvais parc) : " + JSON.stringify(posts));
  });
  await verif("photo : l'IA hésite → toucher un animal le choisit pour l'observation", async () => {
    relais = { result: { animal: true, sure: false, sci: "Panthera leo", name_fr: "Lion", name_en: "Lion" } };
    await photoDepuis("#/id");
    await clicBouton("Lion");
    exige(/Noter où/.test(await txt("#rec h2")), "toucher l'animal n'ouvre pas « Noter où vous l'avez vu ? »");
  });
  await verif("photo : animal pas dans Saffrica → « Voir sur internet »", async () => {
    relais = { result: { animal: true, sure: true, sci: "Lycaon fictus", name_fr: "Animal inconnu", name_en: "Unknown" } };
    await photoDepuis("#/id");
    exige((await boutons()).includes("Voir sur internet"), "bouton « Voir sur internet » absent");
  });
  await verif("photo : aucun animal → garder pour plus tard → page À vérifier", async () => {
    relais = { result: { animal: false } };
    await photoDepuis("#/id");
    await clicBouton("Garder pour vérifier plus tard"); await W(800);
    await clicBouton("Voir la liste"); await W(800);
    exige(await page.evaluate(() => location.hash) === "#/verify" && await nb(".pitem") >= 1, "la photo gardée n'apparaît pas dans « À vérifier »");
  });
  await verif("photo : le relais ne répond pas → réessayer / garder", async () => {
    relais = { error: "panne" }; relaisStatus = 500;
    await photoDepuis("#/id");
    const b = await boutons();
    exige(b.includes("Réessayer") && b.includes("Garder pour vérifier plus tard"), "boutons d'échec absents : " + b.join(" | "));
    /* boutons de même taille (4.6.6) : Réessayer + Fermer ensemble = largeur du bouton vert */
    const l = await page.evaluate(() => [...document.querySelectorAll("#rec .recbtns .rbtn")].map((x) => Math.round(x.getBoundingClientRect().width)));
    exige(l.length === 3 && Math.abs(l[1] + l[2] + 8 - l[0]) <= 2 && Math.abs(l[1] - l[2]) <= 1, "largeurs des boutons inégales : " + l.join(", "));
    relaisStatus = 200;
  });
  await verif("photo : hors ligne → garder pour plus tard", async () => {
    await go("#/id"); await ctx.setOffline(true);
    await photo();
    exige(/Pas de réseau|No network/i.test(await txt("#rec h2")) && (await boutons()).includes("Garder pour vérifier plus tard"), "écran hors ligne absent");
    await ctx.setOffline(false);
  });
  await verif("À vérifier : lien à l'accueil, choisir l'animal, supprimer", async () => {
    await go("#/"); await W(600);
    exige(await nb("#pendLink") === 1, "le lien « À vérifier » n'apparaît pas à l'accueil");
    await go("#/verify"); await W(600);
    const avant = await nb(".pitem");
    await page.click(`.pitem .rbtn:text-is("Choisir l’animal")`); await W();
    exige(await nb("#pick .pickrow") > 10, "la liste pour choisir l'animal ne s'ouvre pas");
    await page.fill("#pq", "léopard"); await W();
    exige(await nb("#pick .pickrow") === 1, "la recherche dans la liste ne filtre pas");
    await page.click("#pick .pickrow"); await W(600);
    exige(/leopard/.test(await page.evaluate(() => location.hash)), "choisir l'animal n'ouvre pas sa fiche");
    exige((await page.evaluate(() => localStorage.getItem("saffrica-seen") || "")).includes("leopard"), "l'animal choisi n'est pas coché « vu »");
    await go("#/verify"); await W(600);
    exige(await nb(".pitem") === avant - 1, "la photo n'est pas retirée de la liste");
  });
  await verif("À vérifier : l'IA reconnaît l'animal → noter l'observation", async () => {
    relais = { result: { animal: false } };
    await photoDepuis("#/id");
    await clicBouton("Garder pour vérifier plus tard"); await W(800);
    await clicBouton("Voir la liste"); await W(800);
    const avant = await nb(".pitem");
    if (process.env.SAFF_TRACE) console.log("   À vérifier :", avant, await page.$$eval(".pitem .rbtn", (l) => l.map((b) => b.textContent)), await txt("#rec h2").catch(() => ""));
    relais = { result: { animal: true, sure: true, sci: "Panthera leo", name_fr: "Lion", name_en: "Lion" } };
    await page.click(`.pitem .rbtn:text-is("Vérifier avec le détecteur intelligent")`);
    await page.waitForSelector("#rec h2:has-text('Lion')", { timeout: 10000 });
    exige((await boutons()).includes("Noter l’observation"), "pas de « Noter l’observation » après la vérification : " + (await boutons()).join(" | "));
    posts.length = 0;
    await clicBouton("Noter l’observation"); await clicBouton("Non, photo plus ancienne");
    await page.fill("#obsCoord", "-24.39, 31.78"); await clicBouton("Continuer");
    await clicBouton("Enregistrer"); await W(1500);
    exige(posts.length === 1 && posts[0].animal === "lion" && posts[0].park === "kruger", "l'observation n'est pas envoyée : " + JSON.stringify(posts));
    await page.evaluate(() => { const r = document.getElementById("rec"); if (r) r.hidden = true; });
    await go("#/verify"); await W(600);
    exige(await nb(".pitem") === avant - 1, "la photo vérifiée reste dans la liste après l'observation");
    exige((await page.evaluate(() => localStorage.getItem("saffrica-seen") || "")).includes("lion"), "le lion n'est pas coché « vu »");
  });

  /* ---------- clé d'activation (4.4.0) ---------- */
  const sansCle = async (act) => {
    srv.act = act; srv.keyFails = 0;
    await page.evaluate((a) => { const c = JSON.parse(localStorage.getItem("saffrica-compte")); c.act = a; delete c.keyAsked; delete c.expSeen; localStorage.setItem("saffrica-compte", JSON.stringify(c)); }, act);
    await page.goto(base + "#/"); await page.reload(); await page.waitForSelector("#app *"); await W(1200);   /* reload : un simple changement de « # » ne recharge pas la page */
    if (process.env.SAFF_TRACE) console.log("   compte :", await page.evaluate(() => localStorage.getItem("saffrica-compte")), "requêtes :", reqs.splice(0).join(" "));
  };
  const reqs = []; page.on("request", (q) => { if (/saffrica-(compte|obs)/.test(q.url())) reqs.push(q.method() + " " + new URL(q.url()).pathname); });
  await verif("clé d'activation : sans clé, Observations verrouillé, pas de « Dernière observation », pas d'ajout", async () => {
    await sansCle({ active: false, expires_at: null });
    exige(/Avez-vous une clé d’activation/.test(await txt("#rec h2")), "« Avez-vous une clé d’activation ? » n’est pas demandé");
    exige((await boutons()).join("|") === "Entrer ma clé|Plus tard", "boutons de la question : " + (await boutons()).join(" | "));
    await clicBouton("Plus tard");
    await page.reload(); await W(1200);
    exige(!(await page.$eval("#rec", (r) => !r.hidden).catch(() => false)), "la question de la clé revient à chaque ouverture");
    exige(await nb('.qa.obs.locked[href="#/cle"]') === 1 && await nb(".qa.obs svg rect") === 1 && /Entrez votre clé d’activation/.test(await txt(".qa.obs")), "tuile Observations pas verrouillée");
    for (const h of ["#/obs", "#/obs/c/za", "#/obs/kruger", "#/obs/none", "#/obs/kruger/a/lion"]) {
      await go(h); await W(300);
      exige(await nb("#keyIn") === 1 && await nb("#obsMap") === 0, h + " : la page devrait être verrouillée (saisie de la clé)");
    }
    await page.click("#menuBtn"); await W();
    const m = await txt("#menu");
    exige(/🔒 Observations : Entrez votre clé d’activation/.test(m) && /Clé d’activation/.test(m), "menu : Observations verrouillé ou « Clé d'activation » absent : " + m);
    await page.keyboard.press("Escape"); await W();
    await go("#/p/kruger/a/lion"); await W(600);
    exige(await nb("#lsBody") === 0 && !/Dernière observation/.test(await txt("#app")), "« Dernière observation » visible sans clé");
    await go("#/p/kruger"); await W(300);
    exige(await nb('a.obsbtn.locked[href="#/cle"]') === 1 && await nb('a.obsbtn[href="#/obs/kruger"]') === 0, "page parc : bouton Observations pas verrouillé");
    relaisStatus = 200; relais = { result: { animal: true, sure: true, sci: "Panthera leo", name_fr: "Lion", name_en: "Lion" } };
    await ctx.setOffline(false);
    await go("#/id"); await photo();
    const b = await boutons();
    exige(!b.includes("Noter l’observation") && b.includes("🔒 Observations : Entrez votre clé d’activation") && b.includes("Voir la fiche"), "résultat photo sans clé : " + b.join(" | "));
    await clicBouton("🔒 Observations : Entrez votre clé d’activation");
    exige(await page.evaluate(() => location.hash) === "#/cle", "le bouton verrouillé n'ouvre pas la page de la clé");
  });
  await verif("clé d'activation : mauvaise clé, déjà utilisée, 5 échecs → pause, bonne clé → tout s'ouvre", async () => {
    await go("#/cle"); await W(300);
    const essai = async (k, re, msg) => { await page.fill("#keyIn", k); await page.click("#keyOk"); await W(500); const t = await txt("#keyMsg"); exige(re.test(t), msg + " : « " + t + " »"); };
    await essai("SAFF-ZZZZ-ZZZZ-ZZZZ-ZZZZ", /Cette clé n’est pas valable\./, "mauvaise clé");
    await essai("SAFF-PRIS-EAIL-LEUR-SAAA", /Cette clé est déjà utilisée par un autre compte\./, "clé déjà utilisée");
    await essai("abc", /pas valable/, "3e échec");
    await essai("abcd", /pas valable/, "4e échec");
    await essai("abcde", /pas valable/, "5e échec");
    await essai("SAFF-BONN-ECLE-AAAA-AAAA", /Trop d’essais\. Réessayez dans 1 minute\./, "pause après 5 échecs");
    srv.keyFails = 0;
    await page.press("#keyIn", "Enter"); await W(600);
    exige(/Clé activée\. Valable jusqu’au \d+ \S+ 20\d\d\./.test(await txt("#keyMsg")), "message de clé activée : « " + await txt("#keyMsg") + " »");
    exige(await nb("#keyIn") === 0, "la saisie reste affichée après l'activation");
    await go("#/"); await W(300);
    exige(await nb('.qa.obs[href="#/obs"]') === 1 && await nb(".qa.locked") === 0, "tuile Observations toujours verrouillée après la clé");
    await go("#/obs/kruger"); await page.waitForFunction(() => { const s = document.getElementById("obsSel"); return s && s.options.length > 1; }, null, { timeout: 15000 });
    await go("#/p/kruger/a/lion"); await W(800);
    exige(await nb("#lsBody") === 1, "« Dernière observation » absente avec une clé");
    await go("#/cle"); await W(300);
    exige(/Votre clé est active jusqu’au/.test(await txt("#app")), "page de la clé : état actif absent");
  });
  await verif("clé d'activation : expirée → message, Observations verrouillé, rien d'effacé", async () => {
    await page.evaluate(() => localStorage.setItem("saffrica-seen", JSON.stringify(["lion"])));
    srv.seen = ["lion"];
    await sansCle({ active: false, expires_at: Date.now() - 864e5 });
    exige(/Votre clé a expiré\./.test(await txt("#rec h2")), "le message « Votre clé a expiré » n'apparaît pas");
    await clicBouton("Fermer"); await page.reload(); await W(1200);
    exige(!(await page.$eval("#rec", (r) => !r.hidden).catch(() => false)), "le message d'expiration revient à chaque ouverture");
    exige(await nb('.qa.obs.locked') === 1, "Observations pas verrouillé après expiration");
    await go("#/cle"); await W(300);
    exige(/Votre clé a expiré\./.test(await txt("#app")) && await nb("#keyIn") === 1, "page de la clé : expirée ou saisie absente");
    exige(await page.evaluate(() => { const c = JSON.parse(localStorage.getItem("saffrica-compte") || "null"); return c && c.pseudo && JSON.parse(localStorage.getItem("saffrica-seen")).includes("lion"); }), "compte, pseudo ou animaux vus effacés à l'expiration");
    /* une observation en attente n'est pas envoyée ni perdue quand la clé est expirée ; elle part dès qu'une clé est valide */
    const n0 = posts.length;
    await page.evaluate(() => localStorage.setItem("saffrica-obsq", JSON.stringify([{ data: { id: "attente-0001", animal: "lion", lat: -24.99, lng: 31.59, ts: Date.now() - 3600e3, park: "kruger" } }])));
    await page.reload(); await W(1200);
    exige(posts.length === n0 && await page.evaluate(() => JSON.parse(localStorage.getItem("saffrica-obsq")).length === 1 && !JSON.parse(localStorage.getItem("saffrica-obsq"))[0].bad), "sans clé, l'observation en attente est envoyée ou perdue");
    await sansCle({ active: true, expires_at: Date.now() + 150 * 864e5 });
    exige(posts.some((p) => p.id === "attente-0001") && await page.evaluate(() => JSON.parse(localStorage.getItem("saffrica-obsq")).length === 0), "avec une clé valide, l'observation en attente n'est pas envoyée");
  });
  await verif("clé d'activation : désactivée par précaution (plus de 6 appareils) → message, Observations verrouillé", async () => {
    await sansCle({ active: false, expires_at: Date.now() - 60e3, suspended: true });
    exige(/désactivée par précaution : votre compte est connecté sur plus de 6 appareils/.test(await txt("#rec h2")), "message de clé désactivée absent : « " + await txt("#rec h2") + " »");
    await clicBouton("Fermer");
    exige(await nb('.qa.obs.locked') === 1, "Observations pas verrouillé avec une clé désactivée");
    await go("#/cle"); await W(300);
    exige(/désactivée par précaution/.test(await txt("#keyState")) && await nb("#keyIn") === 1, "page de la clé : état désactivé absent");
    await page.fill("#keyIn", "SAFF-SUSP-SUSP-SUSP-SUSP"); await page.click("#keyOk"); await W(500);
    exige(/désactivée par précaution/.test(await txt("#keyMsg")), "clé désactivée retapée : « " + await txt("#keyMsg") + " »");
  });
  await verif("clé d'activation : clé à vie → « Valable à vie »", async () => {
    await sansCle({ active: false, expires_at: null });
    await page.evaluate(() => { const r = document.getElementById("rec"); if (r) r.hidden = true; });
    await go("#/cle"); await page.fill("#keyIn", "SAFF-AVIE-AVIE-AVIE-AVIE"); await page.click("#keyOk"); await W(600);
    exige(/Clé activée\. Valable à vie\./.test(await txt("#keyMsg")), "message de la clé à vie : « " + await txt("#keyMsg") + " »");
    await go("#/"); await go("#/cle");
    exige(/Votre clé est valable à vie\./.test(await txt("#app")) && !/9999/.test(await txt("#app")), "page de la clé à vie : « " + await txt("#app") + " »");
    await sansCle({ active: true, expires_at: Date.now() + 150 * 864e5 });
  });
  await verif("clé d'activation : en anglais", async () => {
    srv.act = { active: false, expires_at: null };
    await page.evaluate(() => { localStorage.setItem("awf-lang", "en"); const c = JSON.parse(localStorage.getItem("saffrica-compte")); c.act = { active: false, expires_at: null }; c.keyAsked = 1; localStorage.setItem("saffrica-compte", JSON.stringify(c)); });
    await page.goto(base + "#/cle"); await page.reload(); await W(1000);
    exige(/Activation key/.test(await txt("#app h1")) && /Activate/.test(await txt("#keyOk")), "page de la clé en anglais");
    await go("#/"); exige(/Enter your activation key/.test(await txt(".qa.obs")), "tuile verrouillée en anglais");
    await page.fill("#q", "").catch(() => {});
    await page.evaluate(() => localStorage.setItem("awf-lang", "fr"));
    await sansCle({ active: true, expires_at: Date.now() + 150 * 864e5 });
  });

  await verif("photo : jeton de connexion envoyé au relais, limite de photos du jour", async () => {
    const corps = [];
    const ecoute = (q) => { if (/saffrica-relais/.test(q.url()) && q.method() === "POST") corps.push(JSON.parse(q.postData() || "{}")); };
    page.on("request", ecoute);
    relaisStatus = 200; relais = { result: { animal: true, sure: true, sci: "Panthera leo", name_fr: "Lion", name_en: "Lion" } };
    await go("#/id"); await photo();
    exige(corps.length === 1 && typeof corps[0].token === "string" && corps[0].token.length >= 20, "le jeton de connexion n'est pas envoyé avec la photo");
    await page.evaluate(() => { const r = document.getElementById("rec"); if (r) r.hidden = true; });
    relaisStatus = 429; relais = { error: "quota_jour" };
    await go("#/id"); await photo();
    exige(/limite de photos pour aujourd’hui/.test(await txt("#rec h2")), "message de limite du jour absent : « " + await txt("#rec h2") + " »");
    page.off("request", ecoute);
    relaisStatus = 200; relais = { result: { animal: true, sure: true, sci: "Panthera leo", name_fr: "Lion", name_en: "Lion" } };
  });
  await verif("menu : Accueil, ses 3 parties décalées (Identifier, Observations, Mes animaux), puis compte à part", async () => {
    await go("#/"); await page.click("#menuBtn"); await W();
    const rows = await page.$$eval("#menu .mrow", (x) => x.map((r) => ({ t: r.textContent.trim(), sub: r.classList.contains("msub"), gap: r.classList.contains("mgap"), left: Math.round(r.getBoundingClientRect().left) })));
    exige(/^Accueil$/.test(rows[0].t) && !rows[0].sub, "1re ligne du menu : Accueil");
    exige(/^Identifier par photo$/.test(rows[1].t) && /^Observations/.test(rows[2].t) && /^Mes animaux/.test(rows[3].t), "ordre du menu : " + rows.slice(0, 4).map((r) => r.t).join(" | "));
    exige(rows[1].sub && rows[2].sub && rows[3].sub && rows[1].left > rows[0].left, "les 3 parties de l'accueil ne sont pas décalées à droite");
    exige(/^Mon compte$/.test(rows[4].t) && rows[4].gap && !rows[4].sub && /^Clé d’activation$/.test(rows[5].t), "Mon compte / Clé d'activation pas à part : " + rows.slice(4, 6).map((r) => r.t).join(" | "));
    await page.click('#menu a.mrow[href="#/id"]'); await W();
    exige(await page.evaluate(() => location.hash) === "#/id", "« Identifier par photo » n'ouvre pas la page Identifier");
  });
  /* ---------- appli Android (Capacitor), simulée : window.Capacitor + faux module de connexion Google ---------- */
  await verif("appli Android : connexion Google du téléphone, photo ou galerie", async () => {
    const actx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
    for (const [motif, fn] of [["**/*saffrica-relais*/**", (r) => r.fulfill({ json: relais })], ["**/*saffrica-obs*/**", (r) => r.fulfill({ json: { observations: [] } })], ["**/tile.openstreetmap.org/**", (r) => r.abort()]]) await actx.route(motif, fn);
    const recu = [];
    await actx.route("**/*saffrica-compte*/**", (r) => {
      const u = new URL(r.request().url()), body = JSON.parse(r.request().postData() || "{}");
      if (u.pathname === "/login") recu.push(body.credential);
      return r.fulfill({ json: { token: "c".repeat(64), email: "a@example.com", name: "Android", pseudo: "Andro", seen: [], obs: [], activation: { active: true, expires_at: Date.now() + 864e5 } } });
    });
    await actx.addInitScript(() => {
      window.SAFFRICA_GOOGLE_CLIENT_ID = "test-client.apps.googleusercontent.com";
      localStorage.setItem("saffrica-cgu", "5"); localStorage.setItem("awf-lang", "fr");
      window.__sl = [];
      window.Capacitor = { isNativePlatform: () => true, Plugins: { SocialLogin: {
        initialize: (o) => { window.__sl.push(["init", o.google.webClientId]); return Promise.resolve(); },
        login: (o) => { window.__sl.push(["login", o.provider]); return Promise.resolve({ provider: "google", result: { idToken: "faux.jeton.android" } }); } } } };
    });
    const ap = await actx.newPage();
    const errs = []; ap.on("pageerror", (e) => errs.push(e.message));
    await ap.goto(base + "#/"); await ap.waitForTimeout(800);
    exige(await ap.$("#gNative") && !(await ap.$("#fakeGoogle")), "dans l'appli, le bouton « Continuer avec Google » du téléphone n'apparaît pas");
    exige(/Continuer avec Google/.test(await ap.$eval("#gNative", (b) => b.textContent)), "texte du bouton Google de l'appli");
    await ap.click("#gNative"); await ap.waitForTimeout(800);
    const sl = await ap.evaluate(() => window.__sl);
    exige(sl.length === 2 && sl[0][1] === "test-client.apps.googleusercontent.com" && sl[1][1] === "google", "le module de connexion n'est pas appelé avec l'ID client web : " + JSON.stringify(sl));
    exige(recu[0] === "faux.jeton.android" && !(await ap.$("#login")), "le jeton Google du téléphone n'est pas envoyé au relais des comptes");
    await ap.evaluate(() => { location.hash = "#/obs/c/za"; }); await ap.waitForTimeout(500);
    await ap.click("#photoBtn"); await ap.waitForTimeout(300);
    const bs = await ap.$$eval("#rec .recbtns .rbtn", (x) => x.map((b) => b.textContent.trim()));
    exige(bs.join("|") === "Prendre une photo|Choisir dans la galerie|Annuler", "choix photo / galerie : " + bs.join(" | "));
    /* les 2 boutons ont la même largeur et leurs icônes sont l'une au-dessus de l'autre */
    const geo = await ap.$$eval("#rec .rbtn.wide", (x) => x.map((b) => { const r = b.getBoundingClientRect(), i = b.querySelector("svg").getBoundingClientRect(); return [Math.round(r.width), Math.round(i.left)]; }));
    exige(geo.length === 2 && geo[0][0] === geo[1][0] && geo[0][1] === geo[1][1], "boutons photo / galerie : largeurs ou icônes pas alignées " + JSON.stringify(geo));
    const [fc] = await Promise.all([ap.waitForEvent("filechooser"), ap.click('#rec .rbtn:has-text("Prendre une photo")')]);
    exige(await ap.$eval("#galInput", (i) => i.getAttribute("capture")) === "environment", "« Prendre une photo » n'ouvre pas l'appareil photo");
    await fc.setFiles(img);
    await ap.waitForFunction(() => { const h = document.querySelector("#rec .recin h2"); return h && /Lion/.test(h.textContent); }, null, { timeout: 15000 });
    await ap.click('#rec .rbtn:text-is("Fermer")').catch(() => {});
    await ap.click("#photoBtn"); await ap.waitForTimeout(300);
    const [fc2] = await Promise.all([ap.waitForEvent("filechooser"), ap.click('#rec .rbtn:has-text("Choisir dans la galerie")')]);
    exige(!(await ap.$eval("#galInput", (i) => i.hasAttribute("capture"))), "« Choisir dans la galerie » ouvre l'appareil photo");
    await fc2.setFiles([]);
    exige(!errs.length, "erreur JavaScript dans l'appli : " + errs.join(" / "));
    await actx.close();
  });
  await verif("tirer pour actualiser : rond vert tout en haut, la page se recharge", async () => {
    await go("#/mine"); await W(300);
    const tire = (dist, sel) => page.evaluate(async ([dist, sel]) => {
      const el = document.querySelector(sel || "#app"), r = el.getBoundingClientRect(), x = r.left + 60, y = Math.max(r.top, 0) + 40;
      const tp = (yy) => new Touch({ identifier: 1, target: el, clientX: x, clientY: yy });
      const ev = (type, yy) => el.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === "touchend" ? [] : [tp(yy)], changedTouches: [tp(yy)] }));
      document.getElementById("app").insertAdjacentHTML("beforeend", '<i id="ptrMark"></i>');
      ev("touchstart", y);
      for (let i = 1; i <= 10; i++) { ev("touchmove", y + dist * i / 10); await new Promise((ok) => setTimeout(ok, 16)); }
      const p = document.querySelector(".ptr"), vu = p ? getComputedStyle(p).opacity : "0", pret = p ? p.classList.contains("ready") : false;
      ev("touchend", y + dist);
      return { vu: Number(vu), pret };
    }, [dist, sel]);
    let r = await tire(60);
    exige(r.vu > 0.3 && !r.pret, "petit geste : le rond n'apparaît pas ou se dit déjà prêt " + JSON.stringify(r));
    await W(500);
    exige(await page.$("#ptrMark"), "petit geste : la page a été rechargée alors qu'on n'a pas tiré assez");
    r = await tire(220);
    exige(r.pret, "grand geste : le rond ne passe pas au vert " + JSON.stringify(r));
    await W(150);
    exige(await page.$(".ptr.spin"), "après avoir lâché, le rond ne tourne pas");
    await W(1200);
    exige(!(await page.$("#ptrMark")) && !(await page.$(".ptr.spin")), "après avoir tiré, la page n'est pas rechargée ou le rond reste affiché");
    exige(/Mes animaux/.test(await txt("#app")), "la page rechargée n'est plus « Mes animaux »");
    await page.evaluate(() => window.scrollTo(0, 400)); await W(100);
    r = await tire(220);
    exige(!r.pret && r.vu === 0, "le rond apparaît alors que la page n'est pas tout en haut");
    await W(300);
    await go("#/obs/kruger"); await W(600);
    r = await tire(220, ".obsmap");
    exige(!r.pret && r.vu === 0, "tirer sur la carte des observations déclenche l'actualisation (la carte doit pouvoir bouger)");
  });
  await verif("site : pas de choix photo / galerie (le navigateur le propose déjà)", async () => {
    await go("#/obs/c/za"); await W(300);
    const [fc] = await Promise.all([page.waitForEvent("filechooser", { timeout: 5000 }), page.click("#photoBtn")]);
    await fc.setFiles([]);
  });

  if (erreurs.length) for (const e of [...new Set(erreurs)]) pb("fonctionnalités : erreur JavaScript : " + e);
  log(`${ok.length} fonctionnalités vérifiées`);
  await ctx.close();
};
