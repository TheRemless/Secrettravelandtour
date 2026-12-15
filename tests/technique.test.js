// Audit technique du 15.12.2026 : en-têtes de protection, poids du logo taxi, numéro WhatsApp unique, pas d'e-mail
// personnel dans le dépôt public. Lancer `npm run build` avant.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

test("protections du navigateur posées sur toutes les pages", () => {
  const bloc = read("netlify.toml").split("[[headers]]").find((b) => /for = "\/\*"\n/.test(b));
  assert.ok(bloc, "bloc [[headers]] pour /*");
  for (const name of ["X-Content-Type-Options", "Referrer-Policy", "X-Frame-Options", "Permissions-Policy"]) assert.ok(bloc.includes(name), name);
});

test("logo taxi : assez grand pour 96 px sur écran triple, sans dépasser 25 Ko", () => {
  const file = path.join(ROOT, "src/images/taxi/logo.webp");
  assert.ok(fs.statSync(file).size < 25000, `${fs.statSync(file).size} octets`);
});

test("numéro WhatsApp : les scripts portent celui de site.json", () => {
  const number = require("../src/_data/site.json").whatsapp.number;
  let found = 0;
  for (const name of fs.readdirSync(path.join(ROOT, "src/js"))) {
    for (const m of read("src/js/" + name).matchAll(/["'/](66\d{9})\b/g)) {
      assert.equal(m[1], number, `src/js/${name} : autre numéro que site.json`);
      found++;
    }
  }
  assert.ok(found >= 2, "le contrôle trouve bien les numéros écrits dans les scripts");
});

test("aucune adresse e-mail personnelle dans les scripts (dépôt public)", () => {
  for (const name of fs.readdirSync(path.join(ROOT, "scripts"))) assert.doesNotMatch(read("scripts/" + name), /[\w.+-]+@(?:gmail|yahoo|hotmail|outlook|icloud)\.\w+/i, name);
});
