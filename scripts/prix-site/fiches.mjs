// Écrit dans les fiches (copies) ce que le site doit montrer : montants, « On request », lignes et options retirées,
// prix d'appel. Une fiche qu'aucun choix ne touche n'est pas modifiée.
//
// Trois champs ne sont posés que sur une option touchée, et lus par src/_includes/components/v4-product.js :
//   agesFermes   : âges maximum des tarifs enfant retirés ou sur demande, pour qu'un enfant ne paie pas le tarif adulte ;
//   sansTotal    : un compteur (pilote, kart) est sur demande, la page n'additionne plus et le total est confirmé sur WhatsApp ;
//   lignesRetirees : l'unité du prix de l'option dit la ligne exacte.
// Compteurs (ATV, karts) : les lignes et leur ordre restent ceux de la fiche. Une ligne retirée est « fermée » dans
// counts.closed (compteur caché, ni compté ni écrit) ; si une autre option la vend encore, la grille dit « – ».
import { ligneAdulte, appelDeFiche, appelDeTrajet, objetDe, pagesDe } from "./lignes.mjs";
import { change } from "./montants.mjs";

const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);

// Unité exacte d'un prix d'appel qui passe sur une autre ligne que celle de la fiche.
export function uniteDe(produit, option, row) {
  const label = row.label.replace(/, the (boat|raft)$/, "");
  let base;
  if (row.group) base = `${row.unit || "per group"}, ${lc(label)}`;
  else if (/^(adult|per person)/i.test(label)) base = /^adult/i.test(label) ? `per ${lc(label)}` : lc(label);
  else base = `${row.unit || "per person"}, ${label}`;
  const reservables = (produit.options || []).filter((o) => o.kind !== "extra");
  if (reservables.length < 2) return base;
  const programme = option.label.match(/^(Programme [A-Z]),/);
  return `${base}, ${lc(programme ? programme[1] : option.label.replace(/^Private (raft|longtail|speedboat), /, ""))}`;
}

// Libellés de compteur encore vendus dans une autre option (hors options entièrement retirées).
function gardesAilleurs(j, map) {
  const cle = (o, r) => `${j.slug}|${o.label}|${r.label}`;
  const restantes = (j.options || []).filter((o) => o.counts && !(o.prices || []).every((r) => !map.get(cle(o, r)) || map.get(cle(o, r)).mode === "masque"));
  return new Set(restantes.flatMap((o) => (o.prices || []).filter((r) => map.get(cle(o, r)) && map.get(cle(o, r)).mode !== "masque").map((r) => r.label)));
}

function option(o, slug, map, ailleurs) {
  const vendues = [], fermes = [], retirees = new Set(), demandees = new Set();
  let touchee = false, lignes = 0;
  const rows = [];
  for (const r of o.prices || []) {
    const cle = `${slug}|${o.label}|${r.label}`;
    const e = map.get(cle);
    if (!e) { rows.push(r); continue; }
    lignes++;
    if (e.mode === "masque" && o.counts && ailleurs.has(r.label)) {
      touchee = true;
      delete r.amount; delete r.unit;
      r.text = "–";
      rows.push(r);
      continue;
    }
    if (e.mode === "masque") {
      retirees.add(r.label); touchee = true;
      if (r.ages && typeof r.ages.max === "number") fermes.push(r.ages.max);
      continue;
    }
    vendues.push(r.label);
    if (e.mode === "demande") {
      demandees.add(r.label); touchee = true;
      if (r.ages && typeof r.ages.max === "number") fermes.push(r.ages.max);
      delete r.amount; delete r.unit;
      r.text = "On request";
    } else if (e.montant !== r.amount) r.amount = e.montant;
    rows.push(r);
  }
  if (touchee) {
    o.prices = rows;
    if (fermes.length) o.agesFermes = fermes;
    if (retirees.size) o.lignesRetirees = true;
    const hors = (l) => retirees.has(l) || demandees.has(l);
    if (o.extras) o.extras = o.extras.filter((l) => !hors(l));
    if (o.counts) {
      if (o.counts.rows.some((l) => demandees.has(l))) o.sansTotal = true;
      // Les compteurs enregistrés dans le navigateur sont rangés par position : la ligne retirée garde la sienne, fermée.
      const closed = o.counts.rows.map((l, i) => { const e = map.get(`${slug}|${o.label}|${l}`); return e && e.mode === "masque" ? i : -1; }).filter((i) => i >= 0);
      if (closed.length) o.counts = { ...o.counts, closed };
    }
    if (o.choices) {
      o.choices = o.choices.map((c) => {
        if (!(c.values || []).some((v) => v.row && retirees.has(v.row))) return c;
        const values = c.values.filter((v) => !(v.row && retirees.has(v.row)));
        // Un seul choix restant qui désigne une ligne reste à choisir : le total en dépend.
        return values.length ? { ...c, values, ...(values.length === 1 ? { garde: true } : {}) } : null;
      }).filter(Boolean);
      if (!o.choices.length) delete o.choices;
    }
  }
  return { sansLigne: lignes > 0 && vendues.length === 0 };
}

function retirerOptions(j, ids) {
  j.options = j.options.filter((o) => !ids.has(o.id));
  if (j.day) {
    j.day = j.day.filter((d) => {
      if (!d.options || !d.options.length) return true;
      d.options = d.options.filter((id) => !ids.has(id));
      return d.options.length > 0;
    });
  }
  if (j.includedByOption) for (const id of ids) delete j.includedByOption[id];
  if (ids.has(j.defaultOption)) delete j.defaultOption;
}

// Option cochée à l'ouverture, comme view.optionOfPrice.
const optionOuverte = (j) => {
  const list = j.options || [], from = j.price && j.price.from;
  if (list.some((o) => o.id === j.defaultOption)) return j.defaultOption;
  const hit = list.find((o) => o.prices && o.prices[0] && o.prices[0].amount === from) || list.find((o) => (o.prices || []).some((r) => r.amount === from));
  return (hit || list[0] || {}).id;
};

// Rend l'ensemble des options retirées (par identifiant) et la clé du prix d'appel montré.
function produit(j, original, map, journal) {
  const appel = appelDeFiche(original);
  const vides = new Set();
  const ailleurs = gardesAilleurs(original, map);
  for (const o of j.options || []) if (option(o, j.slug, map, ailleurs).sansLigne) vides.add(o.id);
  if (vides.size) {
    const restent = (j.options || []).filter((o) => o.kind !== "extra" && !vides.has(o.id));
    // La dernière option réservable ne disparaît pas : la fiche garde sa demande, « Price on WhatsApp ».
    if (!restent.length) {
      for (const o of j.options) if (o.kind !== "extra" && vides.has(o.id)) { vides.delete(o.id); o.prices = []; o.priceOnRequest = true; delete o.counts; delete o.choices; delete o.extras; }
      journal(`${j.slug} : toutes les lignes sont retirées, la fiche passe en « Price on WhatsApp »`);
    }
    if (vides.size) retirerOptions(j, vides);
  }
  let cleAppel = appel ? appel.cle : null;
  if (appel) {
    const e = map.get(appel.cle);
    if (e.montant !== null) j.price.from = e.montant;
    else {
      let autre = null;
      for (const o of (original.options || []).filter((x) => x.kind !== "extra")) {
        for (const r of o.prices || []) {
          const cle = `${j.slug}|${o.label}|${r.label}`;
          const s = map.get(cle);
          if (!autre && s && s.montant !== null && !vides.has(o.id) && ligneAdulte(o, r)) autre = { option: o, row: r, cle, montant: s.montant };
        }
      }
      if (autre) {
        j.price = { ...j.price, from: autre.montant, unit: uniteDe(original, autre.option, autre.row) };
        cleAppel = autre.cle;
      } else {
        delete j.price;
        j.priceOnRequest = true;
        cleAppel = null;
      }
    }
    // L'option cochée à l'ouverture reste celle du prix d'appel.
    const voulue = cleAppel && (j.options || []).find((o) => cleAppel.startsWith(`${j.slug}|${o.label}|`));
    if (voulue && optionOuverte(j) !== voulue.id && !original.defaultOption) j.defaultOption = voulue.id;
    if (cleAppel && j.price) {
      const plusBas = [...map].filter(([cle, s]) => cle.startsWith(`${j.slug}|`) && cle.endsWith("|Adult") && s.montant !== null && s.montant < j.price.from);
      if (plusBas.length) journal(`${j.slug} : à relire, le prix d'appel ${j.price.from} n'est plus le plus bas (${plusBas.map(([c]) => c).join(", ")})`);
    }
  }
  return { vides, cleAppel };
}

function trajet(slug, t, original, map) {
  const appel = appelDeTrajet(slug, original);
  let cleAppel = appel;
  if (t.pricePoints && t.pricePoints.length) {
    const points = [];
    for (const x of t.pricePoints) {
      const e = map.get(`taxi|${slug}|${x.label}`);
      if (e.mode === "masque") continue;
      if (e.mode === "demande") points.push({ ...x, thb: null });
      else if (e.mode === "fichier") points.push(x);
      else points.push({ ...x, thb: e.montant, ...(e.about ? { about: true } : {}) });
    }
    t.pricePoints = points;
    if (!appel) return cleAppel;
    let e = map.get(appel);
    if (e.montant === null) {
      const autre = original.pricePoints.map((x) => `taxi|${slug}|${x.label}`).find((cle) => map.get(cle).montant !== null);
      cleAppel = autre || null;
      e = autre ? map.get(autre) : null;
    }
    if (!e) delete t.priceFrom;
    else if (e.mode !== "fichier") t.priceFrom = { ...t.priceFrom, thb: e.montant, approx: e.about };
    else if (cleAppel !== appel) t.priceFrom = { ...t.priceFrom, thb: e.montant, approx: original.priceFrom.approx };
  } else if (appel) {
    const e = map.get(appel);
    if (e.montant === null) { delete t.priceFrom; cleAppel = null; }
    else if (e.mode !== "fichier") t.priceFrom = { ...t.priceFrom, thb: e.montant, approx: e.about };
  }
  return cleAppel;
}

// `fichiers` est modifié en place, `originaux` sert de référence. Rend { appels: Map page → clé, vides: Map page → ids }.
export function ecrireMontants(fichiers, originaux, map, journal = () => {}) {
  const appels = new Map(), vides = new Map();
  for (const page of pagesDe(originaux)) {
    const touchee = page.lignes.some((l) => map.get(l.cle).mode !== "fichier" && (change(map.get(l.cle), l) || map.get(l.cle).montant === null));
    const original = objetDe(originaux, page);
    if (!touchee) {
      const a = page.type === "produit" ? (appelDeFiche(original) || {}).cle : appelDeTrajet(page.id, original);
      appels.set(page.id, a || null);
      continue;
    }
    const objet = objetDe(fichiers, page);
    if (page.type === "produit") {
      const r = produit(objet, original, map, journal);
      appels.set(page.id, r.cleAppel);
      vides.set(page.id, r.vides);
    } else appels.set(page.id, trajet(page.id, objet, original, map));
  }
  return { appels, vides };
}
