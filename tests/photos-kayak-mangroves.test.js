// Photos reçues de Jérémy le 15.12.2026 pour le kayak (grotte et mangrove) et le longtail de la mangrove :
// seize photos en galerie sur trois fiches. Seule la photo où le maillot du guide porte le nom du prestataire n'est pas reprise (Jérémy, 15.12.2026). Lancer `npm run build` avant.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const PHOTOS = require("../src/_data/photos-v3.json").photos;

const root = path.join(__dirname, "..");
const PAGES = {
  kayak: ["gal-kayak-cave-overhang", "gal-kayak-cave-looking-out", "gal-kayak-cave-beach", "gal-kayak-green-lagoon", "gal-kayak-cave-wall", "gal-kayak-longtail-bow", "gal-kayak-longtail-beach", "gal-kayak-longtail-rock-gap", "gal-kayak-longtail-cliff"],
  "mangrove-kayaking": ["gal-mangrove-kayak-guide", "gal-mangrove-kayak-channel", "gal-mangrove-kayak-macaque", "gal-mangrove-kayak-tunnel"],
  mangroves: ["gal-mangroves-longtail-bow", "gal-mangroves-longtail-traveller", "gal-mangroves-longtail-macaque"]
};

for (const [slug, ids] of Object.entries(PAGES)) {
  test(`/tours/${slug}/ : ${ids.length} photos en galerie, déclarées, fichiers présents, sans nom de partenaire`, () => {
    const html = fs.readFileSync(path.join(root, "_site/tours", slug, "index.html"), "utf8");
    for (const id of ids) {
      const p = PHOTOS.find((x) => x.id === id);
      assert.ok(p, `${id} dans photos-v3.json`);
      assert.equal(p.placeholder, false);
      assert.ok(fs.existsSync(path.join(root, "src/images", p.file)), p.file);
      assert.doesNotMatch(p.file + " " + p.alt, /lanta kayaking|green group/i);
      assert.ok(html.includes(p.alt.replace(/'/g, "&#39;")), `${id} sur la page`);
    }
  });
}
