// Défauts trouvés à la relecture de la PR 73 (S73-01 à S73-11).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const DATA = path.join(ROOT, "src", "_data");
const lireJson = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const regles = lireJson(path.join(ROOT, "scripts", "prix-phrases.json"));
const site = lireJson(path.join(DATA, "site.json"));
const booking = require("../src/js/booking.js");
const vp = require("../src/_includes/components/v4-product.js");
const view = require("../src/_includes/components/view.js");

const M = async () => ({ ...(await import("../scripts/prix-site/lignes.mjs")), ...(await import("../scripts/prix-site/appliquer.mjs")), ...(await import("../scripts/prix-site/publication.mjs")) });
async function publier(lignes, phrases = {}) {
  const m = await M();
  const journal = [];
  const r = m.appliquer({ originaux: m.chargerFichiers(DATA), publication: { version: 1, publication: "p", lignes, phrases }, regles, journal: (x) => journal.push(x) });
  return { ...r, journal: journal.join("\n") };
}
const D = { mode: "demande" }, X = { mode: "masque" }, A = (montant) => ({ mode: "autre", montant });
const LT = "sunset-longtail-half-day|Private longtail, mangrove, Koh Talabeng and sunset at Koh Por|";
const source = (fiche, f) => f(lireJson(path.join(DATA, "products", fiche + ".json")));
const phrase = (r, id) => r.site.pages.flatMap((p) => p.phrases).find((p) => p.id === id);
const labels = ["30 minutes on a closed track", "1 hour to Lung Sod Beach", "2 hours, beach and bridge", "1 hour of ATV and 1 hour of kayak"];

test("S73-01 : une réécriture qui cite un montant qui n'est plus publié est refusée", async () => {
  const id = "tours/sunset-longtail-half-day#faq.0.a";
  const src = source("tours/sunset-longtail-half-day", (j) => j.faq[0].a);
  const reec = { [id]: { texte: "Ask us for the boat price. Each extra adult adds 1,400 THB.", source: src } };
  const r = await publier({ [LT + "1 to 4 people, the boat"]: D, [LT + "Each extra adult"]: A(1600) }, reec);
  assert.ok(!/1,400 THB/.test(r.fichiers["tours/sunset-longtail-half-day"].faq.map((f) => f.a).join(" ")));
  assert.match(r.journal, /réécriture ignorée.*1,400/);
  for (const t of ["From THB 1400 each.", "1400 baht each.", "1,400 or 1,600 THB each."]) {
    const k = await publier({ [LT + "Each extra adult"]: A(1600) }, { [id]: { texte: t, source: src } });
    assert.match(k.journal, /réécriture ignorée/, t);
  }
  // Montants publiés, total recalculé et frais hors ligne du texte d'origine : acceptés.
  const note = "tours/sunset-longtail-half-day#options.0.note";
  const ok = await publier({ [LT + "Each extra adult"]: A(1600) }, { [note]: { texte: "7,000 THB the boat, 1,600 THB more per adult, 8,600 THB for 5.", source: source("tours/sunset-longtail-half-day", (j) => j.options[0].note) } });
  assert.equal(phrase(ok, note).texte_publie, "7,000 THB the boat, 1,600 THB more per adult, 8,600 THB for 5.");
});

test("S73-02 : les espaces d'une réécriture sont réduits avant le contrôle et à l'écriture", async () => {
  const id = "activities/kayak#seo.metaDescription";
  const src = source("activities/kayak", (j) => j.seo.metaDescription);
  const r = await publier({}, { [id]: { texte: "Both trips in  Koh Lanta by kayak.", source: src } });
  assert.equal(r.fichiers["activities/kayak"].seo.metaDescription, src);
  assert.match(r.journal, /in Koh Lanta/);
  const ok = await publier({}, { [id]: { texte: "Kayak   trips\n by the cave. ", source: src } });
  assert.equal(ok.fichiers["activities/kayak"].seo.metaDescription, "Kayak trips by the cave.");
});

test("S73-03 : une ligne retirée d'une option n'y est plus réservable, ni écrite dans le message", async () => {
  const r = await publier({ "go-kart|10 minutes|Large single seat": X });
  const b = vp.bookingOf(r.fichiers["activities/go-kart"], site);
  const o = b.options[0];
  assert.deepEqual(o.counts.closed, [2]);
  assert.ok(!o.rows.some((x) => x.label === "Large single seat"));
  assert.equal(b.options[1].counts.closed, undefined);
  const etat = { ...booking.emptyState({}), option: o.id, today: "2026-12-11", dateChoice: "tomorrow", firstName: "A", lastName: "B", phoneCode: "GB", phone: "7700900000", counts: { [o.id + "/0"]: 1, [o.id + "/2"]: 2 } };
  const msg = booking.buildMessage(b, etat);
  assert.ok(!/Large single seat|: –/.test(msg), msg);
  assert.match(msg, /Estimated total: 399 THB/);
});

test("S73-04 : les compteurs gardent leur position, même une ligne retirée de toutes les options", async () => {
  const r = await publier(Object.fromEntries(labels.map((l) => [`atv|${l}|Adult passenger`, X])));
  for (const o of vp.bookingOf(r.fichiers["activities/atv"], site).options) {
    assert.deepEqual(o.counts.rows, ["Adult rider", "Adult passenger", "Child rider", "Child passenger"]);
    assert.deepEqual(o.counts.closed, [1]);
  }
});

test("S73-05 : le guide des trois îles ne garde pas la colonne d'une sortie retirée", () => {
  const src = fs.readFileSync(path.join(DATA, "guides.js"), "utf8");
  const { colonnes } = require("../src/_data/guides.js").testables;
  assert.deepEqual(colonnes([{ nom: "4 Islands", offert: false }, { nom: "Koh Rok", offert: true }], [["", "4 Islands", "Koh Rok"], ["Adult", "a", "b"]]), [["", "Koh Rok"], ["Adult", "b"]]);
  assert.match(src, /The trips side by side/);
});

test("S73-07 : question de FAQ entière retirée ; meta trop courte remplacée par le chapeau de la page", async () => {
  const r = await publier({ "scuba-diving|Fun dives for certified divers|2 dives, Koh Haa": D, "fishing-trip|Private raft, fishing and seafood lunch|1 to 2 people": D });
  assert.ok(!r.fichiers["tours/fishing-trip"].faq.some((f) => f.a === "The raft and the times are the same."));
  const scuba = r.fichiers["activities/scuba-diving"];
  assert.equal(scuba.seo.metaDescription, scuba.lead);
});

test("S73-08 : deux montants d'une phrase qui deviennent égaux ou changent d'ordre retirent la phrase", async () => {
  const egal = await publier({ [LT + "Each extra child, 4 to 11"]: A(1400) });
  assert.ok(!/1,400 THB instead of 1,400/.test(JSON.stringify(egal.fichiers["tours/sunset-longtail-half-day"])));
  const inverse = await publier({ "fishing-trip|Private raft, fishing and seafood lunch|1 to 2 people": A(3000) });
  assert.ok(!/3,000 THB with it/.test(JSON.stringify(inverse.fichiers["tours/fishing-trip"].faq)));
});

test("S73-09 : toute une page retirée, les choix sans prix restent", async () => {
  const lignes = {};
  const m = await M();
  for (const p of m.pagesDe(m.chargerFichiers(DATA))) if (p.id === "cooking-class" || p.id === "mangrove-kayaking") p.lignes.forEach((l) => { lignes[l.cle] = X; });
  const r = await publier(lignes);
  const kayak = r.fichiers["activities/mangrove-kayaking"].options[0];
  assert.deepEqual(kayak.choices.map((c) => c.id), ["slot"]);
  assert.ok(r.fichiers["activities/cooking-class"].options.every((o) => (o.choices || []).some((c) => c.id === "class")));
});

test("S73-10 : fonction absente alors que le site en ligne porte une publication : échec", async () => {
  const m = await M();
  const env = { NETLIFY: "true", CONTEXT: "production" };
  const absente = { ok: false, status: 404, json: async () => ({ code: "PGRST202" }) };
  const enLigne = (rep) => async (url) => (String(url).endsWith("prix-site.json") ? rep : absente);
  const json = (b, status = 200) => ({ ok: status < 300, status, json: async () => b });
  await assert.rejects(m.obtenir({ env, pause: 0, fetchFn: enLigne(json({ publication: "abc" })) }), /porte la publication abc/);
  await assert.rejects(m.obtenir({ env, pause: 0, fetchFn: enLigne(json({}, 503)) }), /HTTP 503/);
  assert.equal(await m.obtenir({ env, pause: 0, fetchFn: enLigne(json({ publication: null })) }), null);
  assert.equal(await m.obtenir({ env, pause: 0, fetchFn: enLigne(json({}, 404)) }), null);
});

test("S73-11 : un trajet d'exemple sans prix dit « Price on WhatsApp »", () => {
  for (const f of ["src/pages/transfers.njk", "src/_includes/components/taxi-home.njk"]) assert.match(fs.readFileSync(path.join(ROOT, f), "utf8"), /\{% else %\}(<b>|<span class="(pr|card__price)">(<b>)?)Price on WhatsApp</, f);
});

test("prix-site.json porte about_fichier par ligne", async () => {
  const r = await publier({ "taxi|koh-lanta-khao-lak|from": { mode: "autre", montant: 5100, about: false } });
  const l = r.site.pages.flatMap((p) => p.lignes).find((x) => x.cle === "taxi|koh-lanta-khao-lak|from");
  assert.deepEqual([l.about, l.about_fichier], [false, true]);
});

test("option entièrement vidée : llms dit « price on WhatsApp », jamais une liste vide", () => {
  assert.match(fs.readFileSync(path.join(DATA, "llms.js"), "utf8"), /videe/);
  assert.ok(view);
});
