// Feuille de réservation au téléphone : « Next » ne doit pas bouger entre l'appui et le relâchement.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const css = fs.readFileSync(path.join(__dirname, "..", "src", "css", "v4.css"), "utf8");

// Pied d'une ligne (total à gauche, bouton à droite) : retirer le total pendant la saisie glisse le bouton à gauche, et son
// retour au moment de l'appui (le champ perd le focus) le renvoie à droite avant le relâchement : l'appui est perdu.
test("pendant la saisie, le total ne disparaît jamais du pied d'une ligne", () => {
  const regles = css.replace(/\/\*[\s\S]*?\*\//g, "").split("}").filter((r) => /:focus\)/.test(r) && /\.sheet-total/.test(r) && /display:\s*none/.test(r));
  assert.ok(regles.length >= 1, "le total s'efface toujours dans le pied empilé de la liste de sorties");
  for (const r of regles) assert.match(r, /\.sheet-foot:not\(\.sheet-foot--row\)\s+\.sheet-total/, r.trim());
});
