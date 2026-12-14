// Sortie au coucher du soleil en longtail privé puis kayak au plancton (brochure du 23.11.2026).
// Lancer `npm run build` avant (lecture de _site/).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const P = require("../src/js/v4-price.js");
const product = require("../src/_data/products/tours/sunset-plankton-kayak.json");
const { groupOf } = require("../src/_includes/components/groups.js");

const opt = product.options[0];
const total = (a, k) => (P.estimate(opt, a, k) || {}).total;

test("plancton : 6 000 pour 1 à 4, adulte en plus 1 200, enfant de 4 à 11 ans en plus 600", () => {
  assert.equal(total(1, []), 6000);
  assert.equal(total(4, []), 6000);
  assert.equal(total(2, [6, 8]), 6000);
  assert.equal(total(5, []), 7200);
  assert.equal(total(4, [6]), 6600);
  assert.equal(total(4, [13]), 7200, "un enfant de 12 ans ou plus paie l'adulte");
  assert.equal(total(2, [2]), 6000, "moins de 4 ans : gratuit (Jérémy, 26.11.2026)");
  assert.equal(P.estimate(opt, 3, [6, 8]), null, "qui est « en plus » n'est pas écrit : prix sur WhatsApp");
});

test("plancton : fiche du groupe mangrove, page avec prix, déroulé et galerie", () => {
  assert.equal((groupOf("sunset-plankton-kayak") || {}).id, "mangrove");
  const html = fs.readFileSync(path.join(__dirname, "..", "_site", "tours", "sunset-plankton-kayak", "index.html"), "utf8");
  for (const s of ["6,000", "1,200", "600", "16:30", "20:00", "Ko Kwang", "flower garlands", "flower garlands", "Children under 4 come free"]) assert.ok(html.includes(s), s);
});

// Demi-journée en longtail privé (prix de Jérémy du 26.11.2026, programme de la même brochure).
const half = require("../src/_data/products/tours/sunset-longtail-half-day.json");
const hopt = half.options[0];
const htotal = (a, k) => (P.estimate(hopt, a, k) || {}).total;

test("demi-journée : 7 000 pour 1 à 4, adulte en plus 1 400, enfant de 4 à 11 ans en plus 700, moins de 4 ans gratuits", () => {
  assert.equal(htotal(2, []), 7000);
  assert.equal(htotal(4, []), 7000);
  assert.equal(htotal(5, []), 8400);
  assert.equal(htotal(4, [6]), 7700);
  assert.equal(htotal(2, [2, 3]), 7000);
});

test("demi-journée : après la sortie plancton dans le groupe mangrove, page avec prix et déroulé", () => {
  const { GROUPS } = require("../src/_includes/components/groups.js");
  const slugs = GROUPS.find((g) => g.id === "mangrove").slugs;
  assert.equal(slugs.indexOf("sunset-longtail-half-day"), slugs.indexOf("sunset-plankton-kayak") + 1);
  const html = fs.readFileSync(path.join(__dirname, "..", "_site", "tours", "sunset-longtail-half-day", "index.html"), "utf8");
  for (const s of ["7,000", "1,400", "700", "13:00", "18:30", "Koh Talabeng", "Koh Por", "weather and the sea"]) assert.ok(html.includes(s), s);
});

// Tour de Koh Lanta en longtail privé (prix donné par Anaïs le 11.12.2026).
const around = require("../src/_data/products/tours/around-koh-lanta.json");
const atotal = (a, k) => (P.estimate(around.options[0], a, k) || {}).total;

test("tour de l'île : 6 900 pour 1 à 4, 500 par personne en plus, page avec prix et déroulé", () => {
  assert.equal(atotal(2, []), 6900);
  assert.equal(atotal(4, []), 6900);
  assert.equal(atotal(5, []), 7400);
  assert.equal(atotal(4, [6]), 7400);
  const html = fs.readFileSync(path.join(__dirname, "..", "_site", "tours", "around-koh-lanta", "index.html"), "utf8");
  for (const s of ["6,900", "500", "07:00", "15:00", "Lanta Old Town", "Kantiang", "Lung Sod", "Siri Lanta"]) assert.ok(html.includes(s), s);
});

test("tour de l'île : 10 personnes au plus, bébés compris, aucun total au-delà", () => {
  assert.equal(atotal(10, []), 9900);
  assert.equal(atotal(11, []), undefined);
  assert.equal(P.tooMany(around.options[0], 9, [2, 6]), 11);
  assert.equal(P.tooMany(around.options[0], 4, []), 0);
});
