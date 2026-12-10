#!/usr/bin/env node
// Eleventy avec les prix publiés depuis Gestion, puis _site/prix-site.json (la liste des lignes que Gestion lit).
// Les fiches touchées sont réécrites le temps du build puis remises telles quelles : le dépôt reste la référence.
// Une publication illisible ou une base muette en production fait échouer le build : le site en ligne ne bouge pas.
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chargerFichiers, cheminDe } from "./prix-site/lignes.mjs";
import { appliquer } from "./prix-site/appliquer.mjs";
import { obtenir } from "./prix-site/publication.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "src", "_data");
const journal = (m) => console.log(`[prix du site] ${m}`);
const lireJson = (p) => JSON.parse(fs.readFileSync(p, "utf8"));

function eleventy() {
  // Le paquet n'exporte pas son package.json : lu par son chemin.
  const dossier = path.join(ROOT, "node_modules", "@11ty", "eleventy");
  const pkg = lireJson(path.join(dossier, "package.json"));
  const bin = path.join(dossier, typeof pkg.bin === "string" ? pkg.bin : pkg.bin.eleventy);
  return new Promise((resolve) => {
    const p = spawn(process.execPath, [bin, ...process.argv.slice(2)], { cwd: ROOT, stdio: "inherit" });
    p.on("close", (code) => resolve(code === null ? 1 : code));
  });
}

let publication;
try { publication = await obtenir({ journal }); }
catch (e) {
  console.error(`[prix du site] ÉCHEC : publication de Gestion illisible (${e.message}). Rien n'est mis en ligne, le site garde ses prix. STT_PRIX_GESTION=0 force les prix des fichiers.`);
  process.exit(1);
}

const originaux = chargerFichiers(DATA);
const { fichiers, site } = appliquer({
  originaux, publication, journal,
  keys: lireJson(path.join(DATA, "gestion-keys.json")),
  regles: lireJson(path.join(ROOT, "scripts", "prix-phrases.json"))
});

const sauvegardes = new Map();
const remettre = () => { for (const [chemin, texte] of sauvegardes) fs.writeFileSync(chemin, texte); sauvegardes.clear(); };
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => { remettre(); process.exit(1); });

let code = 1;
try {
  for (const [fiche, j] of Object.entries(fichiers)) {
    if (JSON.stringify(j) === JSON.stringify(originaux[fiche])) continue;
    const chemin = cheminDe(DATA, fiche);
    sauvegardes.set(chemin, fs.readFileSync(chemin, "utf8"));
    fs.writeFileSync(chemin, JSON.stringify(j, null, 2) + "\n");
  }
  if (site.publication) journal(`publication ${site.publication} appliquée, ${sauvegardes.size} fiches changées.`);
  code = await eleventy();
} finally { remettre(); }

if (code === 0) {
  fs.mkdirSync(path.join(ROOT, "_site"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "_site", "prix-site.json"), JSON.stringify(site, null, 1) + "\n");
}
process.exit(code);
