// Radeaux privés de Thung Yee Peng : prix par radeau pour 1 à 2, 3 à 4, 5 à 6 et 7 à 8 personnes (grille du 27.11.2026 ; sans repas : affiches du 03.12.2026),
// enfants comptés comme une personne, rien au-delà de 8 (prix sur WhatsApp). Lancer `npm run build` avant (lecture de _site/).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const P = require("../src/js/v4-price.js");
const B = require("../src/js/booking.js");
const KEYS = require("../src/_data/gestion-keys.json");

const MEAL = [3900, 5900, 7900, 9900], NO_MEAL = [3500, 4500, 5500, 6500];
// Pêche et dîner : deux formules, avec puis sans repas (affiches du 03.12.2026). Le lever de soleil n'en a qu'une.
const GRID = {
  "sunrise-raft": [NO_MEAL],
  "fishing-trip": [MEAL, NO_MEAL],
  "sunset-dinner-raft": [MEAL, NO_MEAL]
};
const product = (slug) => require(`../src/_data/products/tours/${slug}.json`);

for (const [slug, grids] of Object.entries(GRID)) grids.forEach((amounts, n) => {
  const opt = product(slug).options[n];
  const total = (a, k) => (P.quote(opt, { adults: a, ages: k }) || {}).total;

  test(`${slug} (${opt.id}) : quatre tranches, ni supplément ni tarif enfant`, () => {
    assert.deepEqual(opt.prices.map((r) => [r.label, r.amount, r.group.min, r.group.max]), amounts.map((a, i) => [`${2 * i + 1} to ${2 * i + 2} people`, a, 2 * i + 1, 2 * i + 2]));
    assert.ok(opt.prices.every((r) => !r.supplement && !r.ages));
    assert.doesNotMatch(JSON.stringify(product(slug).beforeYouBook) + opt.note, /extra person|child rate|3 to 9|whatever their age|Under 3 free/i);
  });

  test(`${slug} (${opt.id}) : 2, 3, 5 et 8 personnes, enfants comptés, au-delà de 8 sur demande`, () => {
    assert.equal(total(2, []), amounts[0]);
    assert.equal(total(3, []), amounts[1]);
    assert.equal(total(5, []), amounts[2]);
    assert.equal(total(8, []), amounts[3]);
    assert.equal(opt.groupFrom, 3);
    assert.equal(total(2, [1]), amounts[0], "moins de 3 ans : gratuit, hors du groupe (Jérémy, 27.11.2026)");
    assert.equal(total(2, [3]), amounts[1], "dès 3 ans, l'enfant compte comme une personne");
    assert.equal(total(8, [0, 2]), amounts[3], "deux bébés ne font pas passer au-delà de 8");
    assert.equal(total(4, [2, 10]), amounts[2]);
    assert.equal(total(2, [""]), amounts[1], "un enfant compte dès qu'il est ajouté, âge pas encore choisi");
    assert.equal(P.overTiers(opt, 8, [""]), 9);
    assert.match(opt.note + product(slug).beforeYouBook.children, /Children under 3 are free\. From age 3, each child counts as one person\./);
    assert.equal(P.quote(opt, { adults: 9, ages: [] }), null);
    assert.equal(P.overTiers(opt, 7, [3, 5]), 9);
    assert.equal(P.overTiers(opt, 8, []), 0);
  });

  test(`${slug} (${opt.id}) : chaque tranche a sa prestation Gestion, plus d'anciennes clés`, () => {
    const mine = Object.keys(KEYS).filter((k) => k.startsWith(slug + "|"));
    assert.deepEqual(mine, product(slug).options.flatMap((o) => o.prices.map((r) => `${slug}|${o.label}|${r.label}`)));
    for (const k of mine) assert.match(KEYS[k].prestation, /^[0-9a-f-]{36}$/);
  });

  test(`${slug} (${opt.id}) : la page montre les quatre prix et plus l'ancien calcul`, () => {
    const html = fs.readFileSync(path.join(__dirname, "..", "_site", "tours", slug, "index.html"), "utf8");
    for (const a of amounts) assert.ok(html.includes(a.toLocaleString("en-US")), String(a));
    // La pêche a aussi un longtail privé (15.12.2026) : lui seul garde « Each extra person », jamais les radeaux.
    assert.doesNotMatch(html, /Child 3 to 9|child rate|candlelight/i);
    if (slug !== "fishing-trip") assert.doesNotMatch(html, /Each extra person/i);
  });
});

test("avec ou sans repas : deux formules, celle avec repas cochée, « from » au prix sans repas", () => {
  for (const slug of ["fishing-trip", "sunset-dinner-raft"]) {
    const p = product(slug);
    // Pêche : une troisième option, le longtail privé à la journée (15.12.2026), après les deux radeaux.
    assert.equal(p.options.length, slug === "fishing-trip" ? 3 : 2, slug);
    assert.equal(p.defaultOption, p.options[0].id, slug);
    assert.equal(p.price.from, 3500, slug);
    const html = fs.readFileSync(path.join(__dirname, "..", "_site", "tours", slug, "index.html"), "utf8");
    assert.match(html, new RegExp(`value="${p.options[0].id}" checked`), slug);
    assert.match(html, /Which trip should I choose\?/, slug);
    for (const o of p.options) assert.ok(html.includes(o.label), o.label);
  }
});

test("message de réservation : la tranche et le total, ou le prix sur demande au-delà de 8", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "_site", "tours", "fishing-trip", "index.html"), "utf8");
  const cfg = JSON.parse(html.match(/<script type="application\/json" id="book-data">([\s\S]*?)<\/script>/)[1]);
  const sansRepas = B.buildMessage(cfg, { option: cfg.options[1].id, today: "2026-12-03", dateChoice: "tomorrow", adults: 3, childAges: [], pickup: "Hotel", firstName: "A", lastName: "B", phoneCode: "TH", phone: "081 234 5678" });
  assert.match(sansRepas, /without lunch/);
  assert.match(sansRepas, /Estimated total: 4,500 THB \(3 to 4 people\)/);
  const base = { option: cfg.options[0].id, today: "2026-11-27", dateChoice: "tomorrow", childAges: [], pickup: "Hotel", firstName: "A", lastName: "B", phoneCode: "TH", phone: "081 234 5678" };
  assert.match(B.buildMessage(cfg, { ...base, adults: 3 }), /Estimated total: 5,900 THB \(3 to 4 people\)/);
  assert.match(B.buildMessage(cfg, { ...base, adults: 8 }), /Estimated total: 9,900 THB \(7 to 8 people\)/);
  assert.match(B.buildMessage(cfg, { ...base, adults: 9 }), /Price: on request, group of 9 people/);
  const bebe = B.buildMessage(cfg, { ...base, adults: 2, children: 1, childAges: [1] });
  assert.match(bebe, /Guests: 2 adults, 1 child \(age 1\)/);
  assert.match(bebe, /Estimated total: 3,900 THB \(1 to 2 people\)/);
});
