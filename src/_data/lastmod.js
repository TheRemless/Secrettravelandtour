// Date du dernier changement du contenu de chaque page, pour <lastmod> du sitemap (audit SEO du 15.12.2026).
// C'est la date du dernier commit qui a touché la fiche de la page (pas les gabarits ni le CSS).
// Sans historique complet (clone tronqué, pas de git) on n'écrit rien : une date fausse vaut moins que pas de date.
// Les guides gardent leur propre date (guides.js, « updated »).
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const ROOT = path.join(__dirname, "..", "..");
const git = (args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();

const PRODUCTS = path.join("src", "_data", "products");
const data = (f) => path.join("src", "_data", f);
const inDir = (d) => fs.readdirSync(path.join(ROOT, PRODUCTS, d)).filter((f) => f.endsWith(".json")).map((f) => path.join(PRODUCTS, d, f));

module.exports = () => {
  try {
    if (git(["rev-parse", "--is-shallow-repository"]) !== "false") return {};
    const date = (files) => git(["log", "-1", "--format=%cs", "--", ...files]) || undefined;
    const out = {
      "/": date([data("home.json")]),
      "/tours/": date(inDir("tours").concat(inDir("activities"))),
      "/taxi/": date([data("taxi.json"), data("taxiRoutes.json")]),
      "/taxi/songthaew/": date([data("songthaew.json")]),
      "/taxi/koh-lanta-krabi-day-trip/": date([data("krabiDayTrip.json")])
    };
    for (const d of ["tours", "activities", "secret-transfers", "taxi"]) {
      for (const f of inDir(d)) {
        const p = JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
        // Les trajets regroupés (southern-thailand.json) partagent la date de leur fichier.
        for (const url of [p.url].concat((p.routes || []).map((r) => `/taxi/${r.id}/`))) if (url) out[url] = date([f]);
      }
    }
    return out;
  } catch {
    return {};
  }
};
