// Les textes visibles ou Google qui citent un montant d'une ligne, et ce qu'ils deviennent.
// La règle de rattachement d'un montant à une ligne vit ici et dans scripts/prix-phrases.json (cas ambigus et totaux).
import { objetDe, pagesDe, appelDeFiche, appelDeTrajet } from "./lignes.mjs";
import { change } from "./montants.mjs";
import { BANNED_TEXT } from "../mots-bannis.mjs";

// Jamais affichés, ou déjà rendus depuis les lignes de prix elles-mêmes.
const IGNORES = new Set(["sources", "todo", "notes", "legacyText", "draft", "photos", "prices", "price", "priceFrom", "pricePoints", "schema",
  "route", "routes", "slug", "url", "related", "id", "kind", "boat", "_source", "notIncludedFees", "choices", "counts", "extras", "timetable", "stops"]);
const MONTANT = () => /(?<![\d.,])(\d{1,3}(?:,\d{3})+|\d+)(?=[\s ]?THB\b)/g;
const nombre = (t) => Number(String(t).replace(/,/g, ""));
const format = (n) => n.toLocaleString("en-US");

function ouDe(chemin) {
  const c = chemin.split(".");
  if (chemin === "seo.title" || chemin === "title") return "titre";
  if (chemin === "seo.metaDescription" || chemin === "metaDescription") return "meta";
  return { lead: "chapeau", promise: "accroche", facts: "faits", faq: "faq", options: "option", day: "journee" }[c[0]] || "texte";
}

function chaines(objet, chemin = [], out = []) {
  if (typeof objet === "string") { if (MONTANT().test(objet)) out.push({ chemin, texte: objet }); return out; }
  if (!objet || typeof objet !== "object") return out;
  for (const [k, v] of Object.entries(objet)) if (!IGNORES.has(k)) chaines(v, chemin.concat(k), out);
  return out;
}

// Rattache chaque montant d'un texte à une ligne (ou à un total de lignes). `regle` vient de prix-phrases.json.
function rattacher(texte, page, appel, regle) {
  return [...texte.matchAll(MONTANT())].map((m, i) => {
    const valeur = nombre(m[1]);
    const occ = { index: m.index, brut: m[1], valeur, termes: null, source: "aucune" };
    const ecrite = regle ? regle[i] : undefined;
    if (ecrite === null) return { ...occ, source: "regle" };
    if (ecrite !== undefined) {
      const termes = typeof ecrite === "string" ? [[ecrite, 1]] : ecrite.total;
      const lignes = termes.map(([cle, n]) => [page.lignes.find((l) => l.cle === cle), n]);
      if (lignes.every(([l]) => l) && lignes.reduce((s, [l, n]) => s + l.montant_fichier * n, 0) === valeur) return { ...occ, termes, source: "regle" };
      occ.perimee = true;
    }
    const c = page.lignes.filter((l) => l.montant_fichier === valeur);
    if (!c.length) return occ;
    const surAppel = c.find((l) => l.cle === appel);
    if (c.length === 1) return { ...occ, termes: [[c[0].cle, 1]], source: "unique" };
    if (surAppel && /\bfrom[\s ]+$/i.test(texte.slice(0, m.index))) return { ...occ, termes: [[surAppel.cle, 1]], source: "appel" };
    return { ...occ, termes: [[(surAppel || c[0]).cle, 1]], source: "ambigu" };
  });
}

// Toutes les phrases des fichiers : { id, page, ou, fiche, chemin, texte, montants, cles }.
export function phrasesDe(fichiers, regles = {}) {
  const out = [];
  for (const page of pagesDe(fichiers)) {
    const objet = objetDe(fichiers, page);
    const appel = page.type === "produit" ? (appelDeFiche(objet) || {}).cle : appelDeTrajet(page.id, objet);
    for (const c of chaines(objet)) {
      // La page 4 Islands a ses balises Google générées (v4data.js) : celles de la fiche ne sont pas montrées.
      if (page.id === "4-islands" && c.chemin[0] === "seo") continue;
      const prefixe = page.prefixe ? page.prefixe.split(".").filter(Boolean) : [];
      const id = `${page.fiche}#${prefixe.concat(c.chemin).join(".")}`;
      const montants = rattacher(c.texte, page, appel, regles[id]);
      const cles = [...new Set(montants.flatMap((o) => (o.termes || []).map(([k]) => k)))];
      out.push({ id, page: page.id, ou: ouDe(c.chemin.join(".")), fiche: page.fiche, chemin: prefixe.concat(c.chemin), texte: c.texte, montants, cles });
    }
  }
  return out;
}

// Une réécriture est contrôlée et écrite avec des espaces simples : le contrôle du site (check-dist) les réduit aussi.
export const lisser = (texte) => (typeof texte === "string" ? texte.replace(/\s+/g, " ").trim() : "");

// Tous les montants en bahts d'un texte : « 1,400 THB », « 1400 baht », « ฿1,400 », « THB 1,400 », « 1,400 or 1,600 THB ».
const NB = "\\d+(?:[,. ]\\d{3})*";
const SOMMES = () => new RegExp(`(?:${NB}(?:\\s*(?:to|or|and|-|–|/)\\s*))*${NB}\\s*(?:THB|bahts?|฿)(?![a-z])|(?:THB|฿)\\s*${NB}`, "gi");
export const montantsCites = (texte) => [...lisser(texte).matchAll(SOMMES())].flatMap((m) => [...m[0].matchAll(new RegExp(NB, "g"))].map((n) => Number(n[0].replace(/[,. ]/g, ""))));

// Ce qu'une réécriture a le droit de citer : les montants publiés des lignes de la phrase, les totaux recalculés avec
// eux, et les montants du texte d'origine qui ne sont pas des lignes (frais payés sur place).
function montantsPermis(p, map) {
  const permis = new Set();
  for (const cle of p.cles) if (map.get(cle).montant !== null) permis.add(map.get(cle).montant);
  for (const o of p.montants) {
    if (!o.termes) permis.add(o.valeur);
    else if (o.termes.every(([cle]) => map.get(cle).montant !== null)) permis.add(o.termes.reduce((t, [cle, n]) => t + map.get(cle).montant * n, 0));
  }
  return permis;
}

export function refusDeReecriture(brut) {
  const texte = lisser(brut);
  if (!texte) return "texte vide";
  if (texte.length > 1000) return "plus de 1000 caractères";
  if (/[<>]/.test(texte)) return "contient < ou >";
  if (/TODO\(client\)|\[À (CONFIRMER|VÉRIFIER)/.test(texte)) return "texte provisoire";
  if (/\bno hidden fees\b/i.test(texte)) return "« no hidden fees »";
  const banni = BANNED_TEXT.find(([, re]) => re.test(texte));
  return banni ? `mot refusé par le contrôle du site (${banni[0]})` : "";
}

// Texte automatique : montants remplacés quand leur ligne change. Une phrase est retirée quand un de ses montants a
// disparu, ou quand deux montants différents deviennent égaux ou changent d'ordre (« 1,400 au lieu de 1,400 »).
function automatique(texte, montants, map, lignes) {
  const segments = [];
  let debut = 0;
  for (const m of texte.matchAll(/(?<=[.!?])\s+/g)) { segments.push([debut, m.index + m[0].length]); debut = m.index + m[0].length; }
  segments.push([debut, texte.length]);
  let modifie = false, retire = false;
  const out = [];
  const nouveauDe = (o) => o.termes.reduce((t, [cle, n]) => t + map.get(cle).montant * n, 0);
  for (const [a, b] of segments) {
    let s = texte.slice(a, b), disparu = false, decalage = 0;
    const ici = montants.filter((x) => x.index >= a && x.index < b && x.termes);
    const vendus = ici.filter((o) => o.termes.every(([cle]) => map.get(cle).montant !== null));
    if (vendus.some((x) => vendus.some((y) => x.valeur !== y.valeur && Math.sign(nouveauDe(x) - nouveauDe(y)) !== Math.sign(x.valeur - y.valeur)))) disparu = true;
    for (const o of disparu ? [] : ici) {
      const etat = o.termes.map(([cle, n]) => [map.get(cle), n]);
      if (etat.some(([e]) => e.montant === null)) { disparu = true; break; }
      if (!o.termes.some(([cle]) => change(map.get(cle), lignes.get(cle)))) continue;
      const nouveau = etat.reduce((t, [e, n]) => t + e.montant * n, 0);
      if (nouveau === o.valeur) continue;
      const i = o.index - a + decalage, ecrit = format(nouveau);
      s = s.slice(0, i) + ecrit + s.slice(i + o.brut.length);
      decalage += ecrit.length - o.brut.length;
      modifie = true;
    }
    if (disparu) { modifie = retire = true; continue; }
    out.push(s);
  }
  return { texte: modifie ? out.join("").trim() : texte, retire };
}

// Un texte amputé ne se lit pas toujours seul : la question entière quitte la FAQ ; une description Google devenue trop
// courte est remplacée par le chapeau de la page.
function sansPhrase(p, { texte, retire }, originaux) {
  if (!retire) return texte;
  if (p.ou === "faq") return "";
  if (p.ou !== "meta" || texte.length >= 70) return texte;
  const page = pagesDe(originaux).find((x) => x.id === p.page);
  const chapeau = page && objetDe(originaux, page).lead;
  return chapeau && !MONTANT().test(chapeau) ? chapeau : texte;
}

// Rend les phrases avec `texte_publie` (ce que le site montre).
export function resoudre(phrases, publication, map, originaux, journal = () => {}) {
  const reecritures = (publication && publication.phrases) || {};
  const lignes = new Map(pagesDe(originaux).flatMap((p) => p.lignes.map((l) => [l.cle, l])));
  const connues = new Set(phrases.filter((p) => p.cles.length).map((p) => p.id));
  for (const id of Object.keys(reecritures)) if (!connues.has(id)) journal(`réécriture sans phrase sur le site, ignorée : ${id}`);
  return phrases.map((p) => {
    for (const o of p.montants) if (o.perimee) journal(`${p.id} : règle de prix-phrases.json périmée pour ${o.brut}, à corriger`);
    const r = p.cles.length && Object.prototype.hasOwnProperty.call(reecritures, p.id) ? reecritures[p.id] : null;
    if (r) {
      let refus = r.source !== p.texte ? "le texte du fichier a changé depuis la réécriture" : refusDeReecriture(r.texte);
      if (!refus) {
        const permis = montantsPermis(p, map);
        const faux = montantsCites(r.texte).filter((n) => !permis.has(n));
        if (faux.length) refus = `elle cite un montant qui n'est plus publié (${faux.map(format).join(", ")} THB)`;
      }
      if (!refus) return { ...p, texte_publie: lisser(r.texte), reecrite: true };
      journal(`réécriture ignorée, ${p.id} : ${refus}`);
    }
    return { ...p, texte_publie: sansPhrase(p, automatique(p.texte, p.montants, map, lignes), originaux) };
  });
}

// Écrit les textes dans les copies, avant tout retrait d'option (les chemins sont des positions). Un fait, une question,
// un paragraphe ou une étape vidés sont retirés ensuite par `elaguer`.
export function ecrirePhrases(fichiers, phrases) {
  const vides = new Set();
  for (const p of phrases) {
    if (p.texte_publie === p.texte) continue;
    const parents = [fichiers[p.fiche]];
    for (const k of p.chemin.slice(0, -1)) parents.push(parents[parents.length - 1][k]);
    const dernier = p.chemin[p.chemin.length - 1];
    parents[parents.length - 1][dernier] = p.texte_publie;
    if (!p.texte_publie) vides.add(parents[parents.length - 1]);
  }
  return vides;
}

export function elaguer(objet, vides) {
  if (!vides.size || !objet || typeof objet !== "object") return;
  for (const [k, v] of Object.entries(objet)) {
    if (Array.isArray(v)) {
      objet[k] = v.filter((x) => !(vides.has(v) && x === "")
        && !(x && typeof x === "object" && vides.has(x) && (x.a === "" || x.value === "" || x.text === "")));
    }
    elaguer(objet[k], vides);
  }
}
