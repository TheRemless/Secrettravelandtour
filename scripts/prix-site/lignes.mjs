// Les fichiers qui portent des prix et leurs lignes. Clés identiques à src/_data/gestion-keys.json et à
// scripts/prix-gestion.mjs (tests/prix-site.test.js le vérifie).
import fs from "node:fs";
import path from "node:path";

const lireJson = (p) => JSON.parse(fs.readFileSync(p, "utf8"));

export const cheminDe = (data, fiche) => (fiche === "krabiDayTrip" ? path.join(data, "krabiDayTrip.json") : path.join(data, "products", `${fiche}.json`));

// { "tours/4-islands": {…}, "activities/atv": {…}, "taxi/southern-thailand": {…}, "krabiDayTrip": {…} }
export function chargerFichiers(data) {
  const f = {};
  for (const dossier of ["tours", "activities", "taxi"]) {
    for (const n of fs.readdirSync(path.join(data, "products", dossier)).filter((x) => x.endsWith(".json")).sort()) {
      f[`${dossier}/${n.slice(0, -5)}`] = lireJson(path.join(data, "products", dossier, n));
    }
  }
  f.krabiDayTrip = lireJson(path.join(data, "krabiDayTrip.json"));
  return f;
}

export const montantValide = (n) => Number.isInteger(n) && n > 0;

// Une page par fiche d'excursion ou d'activité, une page par trajet taxi. `objet` est la fiche (ou l'entrée de
// southern-thailand.json), `prefixe` le chemin de cet objet dans son fichier.
export function pagesDe(fichiers) {
  const pages = [];
  for (const [fiche, j] of Object.entries(fichiers)) {
    if (fiche.startsWith("tours/") || fiche.startsWith("activities/")) {
      const lignes = [];
      for (const o of j.options || []) {
        for (const r of o.prices || []) {
          if (!montantValide(r.amount)) continue;
          lignes.push({ cle: `${j.slug}|${o.label}|${r.label}`, option: o.label, ligne: r.label, montant_fichier: r.amount, about_fichier: false });
        }
      }
      pages.push({ id: j.slug, marque: "secret", nom: j.name, url: j.url, type: "produit", fiche, prefixe: "", lignes });
    } else if (fiche.startsWith("taxi/")) {
      const entrees = j.slug === "southern-thailand"
        ? j.routes.map((r, i) => ({ id: r.id, nom: `${r.from} to ${r.to}`, url: `/taxi/${r.id}/`, objet: r, prefixe: `routes.${i}.` }))
        : [{ id: j.slug, nom: j.name, url: j.url, objet: j, prefixe: "" }];
      for (const e of entrees) pages.push({ id: e.id, marque: "taxi", nom: e.nom, url: e.url, type: "taxi", fiche, prefixe: e.prefixe, lignes: lignesTaxi(e.id, e.objet) });
    } else if (fiche === "krabiDayTrip") {
      pages.push({ id: j.slug, marque: "taxi", nom: j.name, url: j.url, type: "taxi", fiche, prefixe: "", lignes: lignesTaxi(j.slug, j, "Day trip") });
    }
  }
  return pages.filter((p) => p.lignes.length);
}

function lignesTaxi(slug, t, option = "Private minivan") {
  if (t.pricePoints && t.pricePoints.length) {
    return t.pricePoints.map((x) => ({ cle: `taxi|${slug}|${x.label}`, option: "Price by place", ligne: x.label, montant_fichier: x.thb, about_fichier: false }));
  }
  if (t.priceFrom && t.priceFrom.thb) {
    return [{ cle: `taxi|${slug}|from`, option, ligne: "From", montant_fichier: t.priceFrom.thb, about_fichier: Boolean(t.priceFrom.approx) }];
  }
  return [];
}

// L'objet d'une page dans un jeu de fichiers (la fiche, ou le trajet dans southern-thailand.json).
export function objetDe(fichiers, page) {
  const j = fichiers[page.fiche];
  return page.prefixe ? j.routes[Number(page.prefixe.split(".")[1])] : j;
}

// Une ligne « adulte » : ni enfant, ni bébé, ni supplément, ni ajout à cocher.
export function ligneAdulte(option, row) {
  return !row.supplement && !/child|infant|baby|nanny|kid/i.test(row.label) && !(row.ages && typeof row.ages.max === "number" && row.ages.max < 13)
    && !(option.extras || []).includes(row.label);
}

// La ligne du prix d'appel d'une fiche : la première ligne adulte d'une option réservable qui porte price.from.
export function appelDeFiche(j) {
  if (!j.price || typeof j.price.from !== "number") return null;
  for (const o of (j.options || []).filter((x) => x.kind !== "extra")) {
    for (const r of o.prices || []) if (ligneAdulte(o, r) && r.amount === j.price.from) return { option: o, row: r, cle: `${j.slug}|${o.label}|${r.label}` };
  }
  return null;
}

// Idem pour un trajet : le premier point au montant de priceFrom, ou la ligne « from ».
export function appelDeTrajet(slug, t) {
  if (!t.priceFrom || !t.priceFrom.thb) return null;
  if (t.pricePoints && t.pricePoints.length) {
    const x = t.pricePoints.find((p) => p.thb === t.priceFrom.thb) || null;
    return x ? `taxi|${slug}|${x.label}` : null;
  }
  return `taxi|${slug}|from`;
}
