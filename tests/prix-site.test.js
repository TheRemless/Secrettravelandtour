// Prix publiés depuis Gestion (scripts/prix-site/, 10.12.2026) : mêmes lignes que le contrôle mensuel, rien ne change sans
// publication, quatre modes, prix d'appel, phrases, calcul, pannes. Publication simulée : tests/fixtures/prix-publication.json.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const ROOT = path.join(__dirname, "..");
const DATA = path.join(ROOT, "src", "_data");
const lireJson = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const keys = lireJson(path.join(DATA, "gestion-keys.json"));
const regles = lireJson(path.join(ROOT, "scripts", "prix-phrases.json"));
const fixture = () => lireJson(path.join(__dirname, "fixtures", "prix-publication.json"));
const PRICE = require("../src/js/v4-price.js");
const booking = require("../src/js/booking.js");
const site = lireJson(path.join(DATA, "site.json"));
const view = require("../src/_includes/components/view.js");
const vp = require("../src/_includes/components/v4-product.js");

async function modules() {
  return {
    ...(await import("../scripts/prix-site/lignes.mjs")),
    ...(await import("../scripts/prix-site/appliquer.mjs")),
    ...(await import("../scripts/prix-site/phrases.mjs")),
    ...(await import("../scripts/prix-site/publication.mjs"))
  };
}
async function appliquee(publication = fixture()) {
  const M = await modules();
  const originaux = M.chargerFichiers(DATA);
  const journal = [];
  const r = M.appliquer({ originaux, publication, keys, regles, journal: (m) => journal.push(m) });
  return { M, originaux, journal: journal.join("\n"), ...r };
}
const ligne = (s, cle) => s.pages.flatMap((p) => p.lignes).find((l) => l.cle === cle);
const page = (s, id) => s.pages.find((p) => p.id === id);
const phrase = (s, id) => s.pages.flatMap((p) => p.phrases).find((p) => p.id === id);
const option = (j, label) => (j.options || []).find((o) => o.label === label);

test("mêmes lignes, mêmes clés et mêmes montants que le contrôle mensuel (prix-gestion.mjs)", async () => {
  const M = await modules();
  const { siteRows } = await import("../scripts/prix-gestion.mjs");
  const miennes = M.pagesDe(M.chargerFichiers(DATA)).flatMap((p) => p.lignes);
  assert.deepEqual(miennes.map((l) => [l.cle, l.montant_fichier, l.about_fichier]), siteRows().map((r) => [r.key, r.amount, r.approx]));
  assert.equal(new Set(miennes.map((l) => l.cle)).size, miennes.length, "clés uniques");
});

test("sans publication (ou publication vide) : aucune fiche ne change, prix-site.json dit les fichiers", async () => {
  for (const publication of [null, { version: 1, publication: null, lignes: {}, phrases: {} }]) {
    const { originaux, fichiers, site: s, journal } = await appliquee(publication);
    assert.deepEqual(fichiers, originaux);
    assert.equal(journal, "");
    assert.equal(s.version, 1);
    assert.equal(s.publication, null);
    assert.equal(s.monnaie, "THB");
    assert.match(s.construit_le, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
    for (const l of s.pages.flatMap((p) => p.lignes)) assert.deepEqual([l.mode, l.montant], ["fichier", l.montant_fichier], l.cle);
    for (const f of s.pages.flatMap((p) => p.phrases)) assert.equal(f.texte_publie, f.texte, f.id);
  }
});

test("prix-site.json : forme du contrat, prestation de gestion-keys, aucun libellé de partenaire ni net", async () => {
  const { site: s } = await appliquee(null);
  for (const p of s.pages) {
    assert.deepEqual(Object.keys(p), ["id", "marque", "nom", "url", "appel", "appel_fichier", "lignes", "phrases"]);
    assert.ok(["secret", "taxi"].includes(p.marque));
    assert.ok(p.appel === null || p.lignes.some((l) => l.cle === p.appel), p.id);
    for (const l of p.lignes) {
      assert.deepEqual(Object.keys(l).filter((x) => x !== "aussi"), ["cle", "option", "ligne", "montant", "montant_fichier", "about", "about_fichier", "mode", "appel_possible", "prestation"]);
      assert.equal(l.prestation, (keys[l.cle] && keys[l.cle].suivi !== false && keys[l.cle].prestation) || null);
    }
    for (const f of p.phrases) {
      assert.deepEqual(Object.keys(f), ["id", "ou", "texte", "texte_publie", "cles", "montants"]);
      assert.ok(["titre", "meta", "chapeau", "accroche", "faits", "faq", "option", "journee", "accueil", "texte"].includes(f.ou), f.ou);
      assert.ok(f.cles.every((c) => p.lignes.some((l) => l.cle === c)), f.id);
    }
  }
  const brut = JSON.stringify(s);
  for (const k of Object.values(keys)) if (k.gestion && k.gestion.includes(":")) assert.ok(!brut.includes(k.gestion), "aucun libellé de Gestion");
  assert.ok(!/commission|partenaire|"net"/i.test(brut));
});

test("rattachement des phrases : aucun montant ambigu ni oublié, règles à jour", async () => {
  const M = await modules();
  const fichiers = M.chargerFichiers(DATA);
  const phrases = M.phrasesDe(fichiers, regles);
  const ids = new Set(phrases.map((p) => p.id));
  for (const id of Object.keys(regles).filter((k) => k !== "_note")) assert.ok(ids.has(id), `règle sans texte : ${id}`);
  for (const p of phrases) {
    for (const o of p.montants) {
      assert.ok(!o.perimee, `${p.id} : règle périmée pour ${o.brut}`);
      assert.notEqual(o.source, "ambigu", `${p.id} : ${o.brut} peut venir de plusieurs lignes, à écrire dans scripts/prix-phrases.json`);
      // Sans ligne : seulement des frais payés sur place (parc national, village), jamais un prix du site.
      if (o.source === "aucune") assert.match(p.texte, /park fee|village|THB per (adult|child).*not included|in cash|paid on the spot/i, `${p.id} : ${o.brut} sans ligne`);
    }
  }
});

test("quatre modes : montants, « On request », lignes retirées, clé disparue", async () => {
  const { fichiers, site: s, journal } = await appliquee();
  const four = fichiers["tours/4-islands"];
  assert.equal(option(four, "Join-in longtail").prices[0].amount, 1150);
  assert.deepEqual(option(four, "Join-in longtail").prices[1], { label: "Child, 4 to 11", ages: { min: 4, max: 11 }, text: "On request" });
  assert.deepEqual([ligne(s, "4-islands|Join-in longtail|Adult").montant, ligne(s, "4-islands|Join-in longtail|Adult").mode], [1150, "gestion"]);
  assert.deepEqual([ligne(s, "4-islands|Join-in longtail|Child, 4 to 11").montant, ligne(s, "4-islands|Join-in longtail|Child, 4 to 11").mode], [null, "demande"]);
  // Option dont toutes les lignes sont retirées : elle disparaît, sa journée aussi ; les lignes restent dans la liste.
  const mangroves = fichiers["tours/mangroves"];
  assert.ok(!option(mangroves, "Longtail through the mangrove, then Old Town and a viewpoint"));
  assert.ok(!mangroves.day.some((d) => (d.options || []).includes("longtail-old-town-viewpoint")));
  assert.equal(page(s, "mangroves").lignes.length, 6);
  assert.match(journal, /clé publiée sans ligne sur le site, ignorée : 4-islands\|Join-in catamaran\|Adult/);
  // Dernière option réservable : la fiche reste, « Price on WhatsApp ».
  const raft = fichiers["tours/sunrise-raft"];
  assert.equal(raft.options.length, 1);
  assert.deepEqual([raft.options[0].prices, raft.options[0].priceOnRequest, raft.priceOnRequest, raft.price], [[], true, true, undefined]);
  assert.equal(view.price(raft), null);
});

test("prix d'appel : suit sa ligne ; ligne retirée ou sur demande, la première ligne adulte restante et son unité exacte", async () => {
  const { fichiers, site: s } = await appliquee();
  assert.deepEqual(fichiers["tours/4-islands"].price, { from: 1150, currency: "THB", unit: "per adult, join-in longtail" });
  assert.deepEqual(fichiers["activities/kayak"].price, { from: 1300, currency: "THB", unit: "per adult, sea cave kayaking and island hopping, 1 day" });
  assert.equal(page(s, "kayak").appel, "kayak|Sea cave kayaking and island hopping, 1 day|Adult");
  assert.equal(view.optionOfPrice(fichiers["activities/kayak"]), "sea-cave-island-hopping-1-day");
  assert.deepEqual([fichiers["tours/fishing-trip"].price.from, fichiers["tours/fishing-trip"].price.unit], [3900, "per raft, 1 to 2 people, fishing and seafood lunch"]);
  assert.deepEqual([fichiers["activities/atv"].price.from, fichiers["activities/atv"].price.unit], [900, "per adult passenger, 30 minutes on a closed track"]);
  assert.equal(page(s, "sunrise-raft").appel, null);
});

test("taxis : « from » avec About, sur demande, trajet à plusieurs points, excursion à Krabi", async () => {
  const { fichiers, site: s } = await appliquee();
  assert.deepEqual([fichiers["taxi/koh-lanta-ao-nang"].priceFrom.thb, fichiers["taxi/koh-lanta-ao-nang"].priceFrom.approx], [2950, true]);
  assert.deepEqual([ligne(s, "taxi|koh-lanta-ao-nang|from").montant, ligne(s, "taxi|koh-lanta-ao-nang|from").about], [2950, true]);
  assert.equal(fichiers["taxi/koh-lanta-trang"].priceFrom, undefined);
  const phuket = fichiers["taxi/koh-lanta-phuket"];
  assert.deepEqual(phuket.pricePoints.map((p) => [p.label, p.thb]), [["Patong, Kata and Karon", 5000]]);
  assert.equal(phuket.priceFrom.thb, 5000);
  const surat = fichiers["taxi/surat-thani-koh-lanta"];
  assert.deepEqual(surat.pricePoints.map((p) => p.thb), [4650, null]);
  assert.equal(surat.priceFrom.thb, 4650);
  assert.equal(fichiers.krabiDayTrip.priceFrom, undefined);
  assert.equal(page(s, "koh-lanta-krabi-day-trip").appel, null);
});

test("phrases : montant remplacé, total recalculé, phrase d'un montant disparu retirée, réécriture publiée ou écartée", async () => {
  const { fichiers, site: s, journal } = await appliquee();
  const longtail = fichiers["tours/sunset-longtail-half-day"];
  assert.match(longtail.options[0].note, /adds 1,550 THB and each extra child from 4 to 11 adds 700 THB, so 5 adults pay 9,050 THB\./);
  assert.match(longtail.seo.metaDescription, /7,500 THB for 1 to 4\.$/);
  assert.match(fichiers["tours/sunset-dinner-raft"].faq[0].a, /4,150 THB with it and 3,500 THB without/);
  // Sans réécriture, la phrase qui citait un montant disparu est retirée, jamais l'ancien montant.
  assert.ok(!fichiers["tours/fishing-trip"].faq.some((f) => /raft and the times/.test(f.a)));
  assert.deepEqual(fichiers.krabiDayTrip.sections[1].p, ["Tell us the stops you want and we reply with the price."]);
  assert.deepEqual(fichiers.krabiDayTrip.faq.map((f) => f.q), ["Which stops can I choose?"]);
  assert.equal(fichiers.krabiDayTrip.metaDescription, "Private day trip with a driver from Koh Lanta to Krabi. Choose your stops and we reply with the price.");
  assert.equal(phrase(s, "activities/kayak#seo.metaDescription").texte_publie, fichiers["activities/kayak"].seo.metaDescription);
  assert.match(phrase(s, "activities/kayak#seo.metaDescription").texte, /From 1,000 THB\.$/, "texte = celui des fichiers");
  assert.match(journal, /réécriture ignorée, tours\/4-islands#seo\.metaDescription|réécriture sans phrase sur le site, ignorée : tours\/4-islands#seo\.metaDescription/);
});

test("réécriture : écartée si le fichier a changé ou si le contrôle du site la refuserait", async () => {
  const M = await modules();
  const id = "activities/kayak#seo.metaDescription";
  const source = lireJson(path.join(DATA, "products", "activities", "kayak.json")).seo.metaDescription;
  for (const [texte, s, motif] of [
    ["New text.", "Old file text.", /le texte du fichier a changé/],
    ["Explore the sea cave.", source, /mot refusé/],
    ["<b>Cave</b>", source, /contient < ou >/],
    ["   ", source, /texte vide/]
  ]) {
    const journal = [];
    const originaux = M.chargerFichiers(DATA);
    const r = M.appliquer({ originaux, publication: { version: 1, publication: "x", lignes: {}, phrases: { [id]: { texte, source: s } } }, regles, journal: (m) => journal.push(m) });
    assert.equal(r.fichiers["activities/kayak"].seo.metaDescription, source);
    assert.match(journal.join("\n"), motif);
  }
});

test("formulaire et calculateur : « On request » et lignes retirées ne donnent jamais un faux total", async () => {
  const { fichiers } = await appliquee();
  const formulaire = (fiche, label) => { const b = vp.bookingOf(fichiers[fiche], site); return { config: b, o: b.options.find((x) => x.title === label) }; };
  // Enfant sur demande : adultes calculés, enfant à confirmer, jamais au tarif adulte.
  const four = formulaire("tours/4-islands", "Join-in longtail").o;
  assert.equal(PRICE.quote(four, { adults: 2, ages: [] }).total, 2300);
  assert.deepEqual([PRICE.quote(four, { adults: 2, ages: [7] }).total, PRICE.quote(four, { adults: 2, ages: [7] }).unpriced], [2300, [7]]);
  assert.equal(PRICE.quote(four, { adults: 2, ages: [2, 13] }).total, 3450, "bébé gratuit, adolescent au tarif adulte");
  assert.equal(PRICE.adultFrom([four]), 12);
  // Tarif enfant retiré à côté d'une ligne gratuite.
  const elephant = formulaire("activities/elephant-sanctuary", "Programme A, 1 hr 30 min to 2 hours with the elephants").o;
  assert.deepEqual([PRICE.quote(elephant, { adults: 1, ages: [7] }).total, PRICE.quote(elephant, { adults: 1, ages: [7] }).unpriced], [1800, [7]]);
  // Compteur sur demande : plus de total pour l'option.
  const atv = formulaire("activities/atv", "1 hour to Lung Sod Beach").o;
  assert.equal(atv.priceOnRequest, true);
  assert.equal(PRICE.quote(atv, { counts: { "Adult rider": 1, "Adult passenger": 1 } }), null);
  // Supplément sur demande : il ne se coche plus.
  const fun = formulaire("activities/scuba-diving", "Fun dives for certified divers").o;
  assert.ok(!(fun.extras || []).some((x) => /Extra dive/.test(x.label)));
  // Ligne désignée par un choix, retirée : le choix disparaît avec elle.
  const cours = formulaire("activities/scuba-diving", "Courses").o;
  assert.ok(!JSON.stringify(cours.choices).includes("Nitrox"));
  // Message WhatsApp : « On request » tel quel, aucun total inventé.
  const etat = (option, ages) => ({ ...booking.emptyState({}), option, adults: 2, childAges: ages, today: "2026-12-10", dateChoice: "tomorrow", firstName: "A", lastName: "B", phoneCode: "GB", phone: "7700900000", pickup: "Hotel" });
  const four2 = formulaire("tours/4-islands", "Join-in longtail");
  const message = booking.buildMessage(four2.config, etat(four2.o.id, [7]));
  assert.ok(!/NaN|undefined|null THB/.test(message), message);
  assert.match(message, /Child, 4 to 11: On request/);
  const raft = formulaire("tours/sunrise-raft", "Private raft at sunrise");
  const m2 = booking.buildMessage(raft.config, etat(raft.o.id, []));
  assert.ok(!/THB|NaN|undefined/.test(m2), m2);
});

test("compteurs : les options gardent les mêmes lignes dans le même ordre, jamais un total faux", async () => {
  const M = await modules();
  const publier = (lignes) => M.appliquer({ originaux: M.chargerFichiers(DATA), publication: { version: 1, publication: "x", lignes, phrases: {} }, regles }).fichiers["activities/atv"];
  const masque = { mode: "masque" };
  const brut = lireJson(path.join(DATA, "products", "activities", "atv.json"));
  const rangs = (j) => j.options.map((o) => o.counts.rows.join("|"));
  // Retirée d'une seule option : la case dit « – », son compteur est fermé, la grille reste alignée et additionne.
  let atv = publier({ "atv|1 hour to Lung Sod Beach|Adult passenger": masque });
  assert.deepEqual(rangs(atv), rangs(brut));
  const foret = option(atv, "1 hour to Lung Sod Beach");
  assert.deepEqual([foret.prices[1].label, foret.prices[1].text, foret.prices[1].amount, foret.counts.closed], ["Adult passenger", "–", undefined, [1]]);
  assert.ok(vp.pickOf(atv, site).matrix, "toujours une grille");
  assert.equal(vp.pickOf(atv, site).matrix.unit, "per person");
  // Retirée de toutes les options : la ligne quitte la grille, le compteur garde sa position, fermé.
  atv = publier(Object.fromEntries(brut.options.map((o) => [`atv|${o.label}|Adult passenger`, masque])));
  assert.deepEqual(rangs(atv), rangs(brut));
  assert.ok(atv.options.every((o) => !o.sansTotal && o.prices.length === 3 && o.counts.closed[0] === 1));
  assert.equal(PRICE.quote(vp.bookingOf(atv, site).options[0], { counts: { "Adult rider": 2 } }).total, 2400);
  // Première ligne de la première option sur demande : l'unité de la grille reste.
  atv = publier({ "atv|30 minutes on a closed track|Adult rider": { mode: "demande" } });
  assert.equal(vp.pickOf(atv, site).matrix.unit, "per person");
});

test("lecture : fonction absente → fichiers ; toute autre panne → erreur après trois essais", async () => {
  const M = await modules();
  const ok = { version: 1, publication: null, lignes: {}, phrases: {} };
  const rep = (status, body) => async () => ({ ok: status < 300, status, json: async () => { if (body instanceof Error) throw body; return body; } });
  const lire = (fetchFn, extra = {}) => M.lire({ fetchFn, pause: 0, ...extra });
  assert.equal(await lire(rep(404, { code: "PGRST202" })), null);
  assert.deepEqual(await lire(rep(200, ok)), ok);
  let n = 0;
  const compte = (f) => async (...a) => { n++; return f(...a); };
  for (const [nom, f, motif] of [
    ["404 d'une autre nature", rep(404, { code: "PGRST000" }), /HTTP 404/],
    ["404 sans JSON", rep(404, new SyntaxError("x")), /HTTP 404/],
    ["panne 500", rep(500, {}), /HTTP 500/],
    ["clé refusée", rep(401, {}), /HTTP 401/],
    ["réponse non JSON", rep(200, new SyntaxError("Unexpected token <")), /Unexpected token/],
    ["version inconnue", rep(200, { ...ok, version: 2 }), /illisible/],
    ["montant en texte", rep(200, { ...ok, publication: "p", lignes: { a: { mode: "gestion", montant: "1100" } } }), /illisible/],
    ["montant nul", rep(200, { ...ok, publication: "p", lignes: { a: { mode: "autre", montant: 0 } } }), /illisible/],
    ["mode inconnu", rep(200, { ...ok, publication: "p", lignes: { a: { mode: "solde" } } }), /illisible/],
    ["délai", async () => { throw Object.assign(new Error("t"), { name: "TimeoutError" }); }, /pas de réponse/],
    ["réseau", async () => { throw new Error("fetch failed"); }, /fetch failed/]
  ]) {
    n = 0;
    await assert.rejects(lire(compte(f)), motif, nom);
    assert.equal(n, 3, nom);
  }
  n = 0;
  assert.deepEqual(await lire(async () => (++n < 3 ? rep(502, {})() : rep(200, ok)())), ok, "troisième essai");
  const vu = {};
  await lire(async (url, opts) => { Object.assign(vu, { url, opts }); return rep(200, ok)(); });
  assert.match(vu.url, /\/rest\/v1\/rpc\/prix_site_publies$/);
  assert.equal(vu.opts.body, "{}");
  assert.equal(JSON.parse(Buffer.from(vu.opts.headers.apikey.split(".")[1], "base64url")).role, "anon", "jamais une clé de service");
});

test("appel seulement en production Netlify ou sur demande ; STT_PRIX_GESTION=0 force les fichiers", async () => {
  const M = await modules();
  let n = 0;
  const fetchFn = async (url) => { if (String(url).includes("prix_site_publies")) n++; return { ok: false, status: 404, json: async () => ({ code: "PGRST202" }) }; };
  for (const [env, appels] of [
    [{}, 0], [{ CI: "true" }, 0], [{ NETLIFY: "true", CONTEXT: "deploy-preview" }, 0], [{ CONTEXT: "production" }, 0],
    [{ NETLIFY: "true", CONTEXT: "production" }, 1], [{ STT_PRIX_GESTION: "1" }, 1], [{ NETLIFY: "true", CONTEXT: "production", STT_PRIX_GESTION: "0" }, 0]
  ]) {
    n = 0;
    assert.equal(await M.obtenir({ env, fetchFn, pause: 0 }), null);
    assert.equal(n, appels, JSON.stringify(env));
  }
  // Une publication simulée n'est jamais lue sur Netlify.
  n = 0;
  await M.obtenir({ env: { NETLIFY: "true", CONTEXT: "production", STT_PRIX_FICHIER: "/nexiste/pas.json" }, fetchFn, pause: 0 });
  assert.equal(n, 1);
});

test("build de production avec la base muette : code 1, aucune fiche touchée", () => {
  const avant = fs.readFileSync(path.join(DATA, "products", "tours", "4-islands.json"), "utf8");
  const p = spawnSync(process.execPath, [path.join(ROOT, "scripts", "build-site.mjs")], {
    env: { ...process.env, NETLIFY: "true", CONTEXT: "production", STT_PRIX_GESTION: "", GESTION_SUPABASE_URL: "http://127.0.0.1:9" }, encoding: "utf8", timeout: 60_000
  });
  assert.equal(p.status, 1);
  assert.match(p.stderr, /ÉCHEC : publication de Gestion illisible/);
  assert.equal(fs.readFileSync(path.join(DATA, "products", "tours", "4-islands.json"), "utf8"), avant);
});

test("Netlify : un build hook construit toujours ; en-têtes de prix-site.json ; npm run build passe par build-site", () => {
  const ignore = (env) => spawnSync("bash", [path.join(ROOT, "scripts", "netlify-ignore.sh")], { cwd: ROOT, env: { PATH: process.env.PATH, ...env }, encoding: "utf8" }).status;
  assert.equal(ignore({ CONTEXT: "production", INCOMING_HOOK_TITLE: "prix", CACHED_COMMIT_REF: "HEAD~1", COMMIT_REF: "HEAD" }), 1);
  assert.equal(ignore({ CONTEXT: "production", INCOMING_HOOK_URL: "https://api.netlify.com/build_hooks/x" }), 1);
  const toml = fs.readFileSync(path.join(ROOT, "netlify.toml"), "utf8");
  const bloc = toml.slice(toml.indexOf('for = "/prix-site.json"'), toml.indexOf('for = "/llms.txt"'));
  assert.match(bloc, /Access-Control-Allow-Origin = "https:\/\/gestion\.zwaldtravelplanner\.com"/);
  assert.match(bloc, /Cache-Control = "no-cache"/);
  assert.match(lireJson(path.join(ROOT, "package.json")).scripts.build, /^node scripts\/build-site\.mjs && /);
});

// Essai de bout en bout du 11.12.2026 (E-01, E-03, E-05, E-10).
test("un tarif partagé par deux montants différents n'en propose qu'un : la ligne par personne du cours à deux", async () => {
  const { site: s } = await appliquee(null);
  const lignes = s.pages.flatMap((p) => p.lignes);
  for (const l of lignes.filter((x) => x.prestation)) {
    const autres = lignes.filter((x) => x.prestation === l.prestation && x.montant !== l.montant);
    assert.deepEqual(autres.map((x) => x.cle), [], l.cle);
  }
  assert.equal(ligne(s, "cooking-class|Partner chef|Per person").prestation, null);
  assert.equal(ligne(s, "cooking-class|Partner chef|For 2 people").prestation, keys["cooking-class|Partner chef|For 2 people"].prestation);
  assert.deepEqual(ligne(s, "cooking-class|Single chef|Per person").aussi, keys["cooking-class|Single chef|Per person"].aussi);
});

test("prix-site.json dit les totaux de chaque phrase et les tournures refusées", async () => {
  const { site: s } = await appliquee(null);
  const { BANNED_TEXT } = await import("../scripts/mots-bannis.mjs");
  assert.equal(s.refus.length, BANNED_TEXT.length);
  assert.ok(s.refus.some(([nom, source, flags]) => nom === "in Koh Lanta" && new RegExp(source, flags).test("trips in Koh Lanta")));
  const f = phrase(s, "tours/sunset-longtail-half-day#options.0.note");
  assert.deepEqual(f.montants.map((m) => m.termes.length), [1, 1, 2]);
});

test("llms.txt garde le tarif enfant d'un autre programme quand celui du programme d'appel est retiré", async () => {
  const M = await modules();
  const originaux = M.chargerFichiers(DATA);
  const fiche = originaux["activities/elephant-sanctuary"];
  const enfant = fiche.options[0].prices.find((r) => /^Child,? \d/.test(r.label));
  const r = M.appliquer({ originaux, keys, regles, publication: { version: 1, publication: "x", lignes: { [`elephant-sanctuary|${fiche.options[0].label}|${enfant.label}`]: { mode: "masque" } }, phrases: {} } });
  assert.ok(r.fichiers["activities/elephant-sanctuary"].options[0].lignesRetirees);
});

// Refonte du 14.12.2026 : une publication extrême ne doit ni casser le build ni laisser un « from » vide.
// Le build réécrit les fiches le temps de tourner : il se fait dans une copie, les autres tests lisent le dépôt.
test("tout sur demande ou tout retiré : les guides et l'accueil se construisent sans montant retiré", async () => {
  const M = await modules();
  const cles = M.pagesDe(M.chargerFichiers(DATA)).flatMap((p) => p.lignes.map((l) => l.cle));
  const copie = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "prix-extreme-"));
  try {
    for (const x of ["src", "scripts", "assets", ".eleventy.js", "package.json", "docs/refonte/design-v4", "docs/refonte/taxi-v1"]) {
      if (fs.existsSync(path.join(ROOT, x))) fs.cpSync(path.join(ROOT, x), path.join(copie, x), { recursive: true });
    }
    fs.symlinkSync(path.join(ROOT, "node_modules"), path.join(copie, "node_modules"));
    for (const mode of ["demande", "masque"]) {
      const f = path.join(copie, `${mode}.json`);
      fs.writeFileSync(f, JSON.stringify({ version: 1, publication: mode, lignes: Object.fromEntries(cles.map((c) => [c, { mode }])), phrases: {} }));
      const r = spawnSync(process.execPath, ["scripts/build-site.mjs"], { cwd: copie, encoding: "utf8", env: { ...process.env, STT_PRIX_FICHIER: f, NETLIFY: "" }, maxBuffer: 1e8 });
      assert.equal(r.status, 0, (r.stdout + r.stderr).slice(-2000));
      const accueil = fs.readFileSync(path.join(copie, "_site", "index.html"), "utf8");
      assert.match(accueil, /<small>Price on WhatsApp<\/small>/);
      assert.ok(!/from <b><\/b>/.test(accueil), `${mode} : « from » sans montant`);
    }
  } finally {
    fs.rmSync(copie, { recursive: true, force: true });
  }
});
