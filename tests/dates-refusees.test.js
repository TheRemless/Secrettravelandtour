// Demandes impossibles (audit du 15.12.2026) : sortie du jour après son heure, date hors saison, bateau saisonnier.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const B = require("../src/js/booking.js");

const SITE = path.join(__dirname, "..", "_site");
const sheet = (url) => {
  const html = fs.readFileSync(path.join(SITE, url, "index.html"), "utf8");
  return JSON.parse(/id="book-data">([\s\S]*?)<\/script>/.exec(html)[1]);
};
const catalog = () => JSON.parse(fs.readFileSync(path.join(SITE, "data", "catalog.json"), "utf8"));
const TODAY = "2026-12-15";
const who = { firstName: "A", lastName: "B", phoneCode: "FR", phone: "0612345678", pickup: "Hotel" };
const state = (extra) => Object.assign(B.emptyState({}), who, { today: TODAY, nowTime: "11:46", dateChoice: "today" }, extra);

test("séance passée : refusée, la suivante reste ouverte aujourd'hui", () => {
  const cfg = sheet("tours/elephant-sanctuary");
  const s = (v) => state({ option: "programme-a", choices: { "programme-a/session": v } });
  assert.match(B.validate(cfg, s("0900")).date, /passed for today/);
  assert.match(B.validate(cfg, s("1200")).date, /passed for today/);
  assert.equal(B.validate(cfg, s("1500")).date, undefined);
  assert.equal(B.todayClosed(cfg, "11:46", { option: "programme-a" }, false), false);
  assert.equal(B.todayClosed(cfg, "14:00", { option: "programme-a" }, false), true);
});

test("sorties sans fait « Hotel pickup » : l'heure du déroulé ferme la journée", () => {
  for (const [url, option] of [["tours/fishing-trip", "private-raft"], ["tours/around-koh-lanta", "private-longtail"], ["tours/kayak", "love-kayak-1-day"], ["tours/batik", "kayak-and-painting"]]) {
    const cfg = sheet(url);
    assert.match(B.validate(cfg, state({ option })).date || "", /today/, url);
    assert.equal(B.validate(cfg, state({ option, nowTime: "06:00" })).date, undefined, url);
  }
});

test("aucune heure écrite : rien n'est refusé (plongée, karting)", () => {
  for (const url of ["tours/scuba-diving", "tours/go-kart"]) {
    const cfg = sheet(url);
    assert.equal(B.todayClosed(cfg, "23:00", { option: cfg.options[0].id }, true), false, url);
  }
});

test("saisons : bornes lues dans le texte", () => {
  assert.deepEqual(B.seasonRange("Mid-October to mid-May"), { from: "10-15", to: "05-15" });
  assert.deepEqual(B.seasonRange("1 Nov – 4 May"), { from: "11-01", to: "05-04" });
  assert.deepEqual(B.seasonRange("Dec – Apr"), { from: "12-01", to: "04-31" });
  assert.deepEqual(B.seasonRange("1 November to 15 April"), { from: "11-01", to: "04-15" });
  assert.equal(B.inSeason("Mid-October to mid-May", "2027-07-14"), false);
  assert.equal(B.inSeason("Mid-October to mid-May", "2026-12-20"), true);
  assert.equal(B.inSeason("High season", "2027-07-14"), true);
});

test("Koh Rok en juillet : refusée par la feuille et par la liste", () => {
  const cfg = sheet("tours/koh-rok-koh-haa");
  assert.match(B.validate(cfg, state({ option: "join-in-speedboat", dateChoice: "other", dateOther: "2027-07-14" })).date, /mid-October to mid-May/);
  const list = Object.assign({}, who, { adults: 2, childAges: [], items: [{ id: "a", slug: "koh-rok-koh-haa", option: "join-in-speedboat", date: "2027-07-14" }] });
  assert.match(B.validateTripList(catalog(), list, TODAY, "11:46").items.a.date, /mid-October/);
});

test("liste de sorties : même heure limite que la feuille", () => {
  const list = Object.assign({}, who, { adults: 2, childAges: [], items: [
    { id: "a", slug: "4-islands", option: "join-in-longtail", date: TODAY },
    { id: "b", slug: "elephant-sanctuary", option: "programme-a", date: TODAY, choices: { "programme-a/session": "1500" } }
  ] });
  const v = B.validateTripList(catalog(), list, TODAY, "11:46");
  assert.match(v.items.a.date, /4 Islands have started today/);
  assert.equal(v.items.b, undefined);
});

test("bateau saisonnier : refusé hors saison, à l'aller et au retour", () => {
  const cfg = sheet("tours/speedboat");
  const base = { route: "to-koh-lipe", departure: "to-koh-lipe@1230", tripType: "one-way", dateChoice: "other", dateOther: "2027-07-15" };
  assert.match(B.validate(cfg, state(base)).date, /1 Nov/);
  assert.equal(B.validate(cfg, state(Object.assign({}, base, { dateOther: "2027-01-15" }))).date, undefined);
});

test("/tours/ : le choix des mangroves liste chaque sortie du groupe vers lequel le menu renvoie", () => {
  const hub = fs.readFileSync(path.join(SITE, "tours", "index.html"), "utf8");
  const choose = /<details class="choose" id="mangroves">([\s\S]*?)<\/details>/.exec(hub)[1];
  const group = [...hub.matchAll(/data-slug="([^"]+)"[^>]*data-group="mangrove"/g)].map((m) => m[1]);
  assert.ok(group.length >= 9, group.join());
  for (const slug of group) assert.ok(choose.includes("/tours/" + slug + "/"), slug);
});
