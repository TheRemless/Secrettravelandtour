// Transferts (audit du 15.12.2026) : heure du vol au départ, rappel du prix, retour en un appui, prix au hub.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const B = require("../src/js/booking.js");

const read = (url) => fs.readFileSync(path.join(__dirname, "..", "_site", url, "index.html"), "utf8");
const sheet = (url) => JSON.parse(/id="book-data">([\s\S]*?)<\/script>/.exec(read(url))[1]);
const state = (extra) => Object.assign(B.emptyState({}), { today: "2026-12-15", dateChoice: "tomorrow", firstName: "A", lastName: "B", phoneCode: "FR", phone: "0612345678" }, extra);

test("vers l'aéroport : l'heure du vol part dans le message ; à l'arrivée, non", () => {
  const cfg = sheet("taxi/krabi-airport-koh-lanta");
  const out = B.buildMessage(cfg, state({ direction: "back", pickupAt: "Lanta Sand", dropoffAt: "Krabi Airport (KBV)", time: "09:00", flightOut: "14:30" }));
  assert.match(out, /\nFlight departs: 14:30\n/);
  const arr = B.buildMessage(cfg, state({ pickupAt: "Krabi Airport (KBV)", dropoffAt: "Lanta Sand", time: "14:00", flight: "TG241", flightOut: "14:30" }));
  assert.doesNotMatch(arr, /Flight departs/);
});

test("feuille de trajet : champ du vol, rappel du prix et bouton du retour présents", () => {
  const html = read("taxi/krabi-airport-koh-lanta");
  for (const hook of ["data-flight-out", "data-sum", "data-return-leg", "data-way-back"]) assert.ok(html.includes(hook), hook);
});

test("hub taxi : la barre du bas donne un prix vers Koh Lanta", () => {
  assert.match(read("taxi"), /class="vbar"[^>]*><p>From 2,300\s*THB<small>Koh Lanta, per vehicle</);
});
