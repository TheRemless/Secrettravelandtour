// Audit SEO du 15.12.2026 : balisage conforme à la page, catalogue complet, liens « Read also », dates du sitemap.
// Lancer `npm run build` avant les tests.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const SITE = path.join(__dirname, "..", "_site");
const read = (f) => fs.readFileSync(path.join(SITE, f), "utf8");
const page = (url) => read(path.join(url, "index.html"));
const blocks = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

test("speedboat : le FAQPage ne porte que des questions visibles sur la page", () => {
  const html = page("tours/speedboat");
  const plain = (t) => t.replace(/&nbsp;|\u00a0/g, " ").replace(/&#39;/g, "'");
  const shown = [...html.matchAll(/<summary[^>]*>([\s\S]*?)<\/summary>/g)].map((m) => plain(m[1].replace(/<[^>]+>/g, "")).trim());
  const faq = blocks(html).find((b) => b["@type"] === "FAQPage");
  for (const q of (faq || { mainEntity: [] }).mainEntity) assert.ok(shown.includes(plain(q.name)), q.name);
});

test("accueil : aucune section de catalogue vide, les deux transferts de Secret y sont", () => {
  const agency = blocks(page("")).find((b) => b["@type"] === "TravelAgency");
  const sections = agency.hasOfferCatalog.itemListElement;
  for (const s of sections) assert.ok((s.itemListElement || []).length > 0, s.name);
  const urls = JSON.stringify(sections);
  assert.match(urls, /\/tours\/speedboat\/#service/);
  assert.match(urls, /\/transfers\/#service/);
  assert.doesNotMatch(urls, /scooter|rental/i);
});

test("pages trajet : lien vers le guide ou l'excursion qui les prolonge", () => {
  assert.match(page("taxi/krabi-airport-koh-lanta"), /class="read-also"[\s\S]*?href="\/guides\/krabi-airport-to-koh-lanta\/"/);
  assert.match(page("taxi/phuket-airport-koh-lanta"), /class="read-also"[\s\S]*?href="\/guides\/phuket-to-koh-lanta\/"/);
  assert.match(page("taxi/koh-lanta-ao-nang"), /class="read-also"[\s\S]*?href="\/taxi\/koh-lanta-krabi-day-trip\/"/);
});

test("sitemap : les dates sont des jours valides, jamais dans le futur", () => {
  const today = new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10);
  for (const [, d] of read("sitemap.xml").matchAll(/<lastmod>([^<]*)<\/lastmod>/g)) {
    assert.match(d, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(d <= today, d);
  }
});
