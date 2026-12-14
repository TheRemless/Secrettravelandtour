const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const P = require("../src/js/v4-price.js");
const trip = require("../src/_data/products/activities/sunset-mangrove-kayak.json");

// Kayak de mangrove au coucher du soleil et plancton (demande de Jérémy du 13.12.2026) : 990 THB par adulte.
test("990 THB par adulte ; aucun tarif enfant donné, l'enfant n'est pas chiffré", () => {
  assert.equal(P.estimate(trip.options[0], 2, []).total, 1980);
  const family = P.estimate(trip.options[0], 2, [7]);
  assert.equal(family.total, 1980);
  assert.deepEqual(family.unpriced, [7]);
});

test("page : prix, lieu, plancton jamais promis", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "_site", "tours", "sunset-mangrove-kayak", "index.html"), "utf8");
  for (const s of ["990", "Thung", "plankton", "We cannot promise"]) assert.ok(html.includes(s), s);
});
