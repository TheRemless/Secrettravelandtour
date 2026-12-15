// Suppléments de plongée (audit du 15.12.2026) : un nombre de personnes par supplément, lignes séparées par « ; ».
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const B = require("../src/js/booking.js");

const html = fs.readFileSync(path.join(__dirname, "..", "_site", "tours", "scuba-diving", "index.html"), "utf8");
const cfg = JSON.parse(/id="book-data">([\s\S]*?)<\/script>/.exec(html)[1]);
const REF = "Refresher, added to a local trip, compulsory after a year without diving";
const EXTRA = "Extra dive, decided on the day";
const state = (qty) => Object.assign(B.emptyState({}), {
  option: "fun-dives", choices: { "fun-dives/sites": cfg.options.find((o) => o.id === "fun-dives").choices[0].values[0].id, "fun-dives/cert": "Advanced" },
  adults: 2, addons: [EXTRA, REF], addonQty: qty, dateChoice: "tomorrow", today: "2026-12-15", pickup: "Hotel", firstName: "A", lastName: "B", phoneCode: "FR", phone: "0612345678"
});

test("supplément pour une partie du groupe : total et message", () => {
  const all = B.buildMessage(cfg, state({}));
  assert.match(all, /Estimated total: 11,000 THB/);
  const one = B.buildMessage(cfg, state({ [REF]: 1 }));
  assert.match(one, /Estimated total: 10,000 THB/);
  assert.ok(one.includes("Extras: " + EXTRA + "; 1 × " + REF), one);
});

test("la feuille a un compteur par supplément au prix par personne", () => {
  assert.ok(html.includes('data-qty-box="' + REF + '"'));
  assert.ok(html.includes('data-qty="' + EXTRA + '"'));
});
