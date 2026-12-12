// La publication de Gestion : fonction SQL publique prix_site_publies(), appelée avec la clé publique (anon).
// Seule la fonction absente (404 PostgREST PGRST202) rend « pas de publication » ; toute autre panne lève une erreur,
// et le build de production échoue plutôt que de faire revenir un prix en arrière.
import fs from "node:fs";

// Adresse et clé publique que l'outil Gestion sert déjà à tout navigateur (src/gestion/js/config.mjs de Site_Anais).
export const URL_DEFAUT = "https://lkxqcmzeidlyssoqmqkh.supabase.co";
export const CLE_PUBLIQUE_DEFAUT = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxreHFjbXplaWRseXNzb3FtcWtoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMxNzI1MDcsImV4cCI6MjEwODc0ODUwN30.tbal77PSChfoyzNx1-RBRIqgmZbxZY33DHxl7WT8a7U";

const MODES = new Set(["gestion", "autre", "demande", "masque"]);
const objet = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);

// Refuse toute réponse qui n'a pas la forme du contrat.
export function valider(p) {
  if (!objet(p) || p.version !== 1) throw new Error("réponse illisible (version)");
  if (!(p.publication === null || (typeof p.publication === "string" && p.publication))) throw new Error("réponse illisible (publication)");
  if (!objet(p.lignes) || !objet(p.phrases)) throw new Error("réponse illisible (lignes ou phrases)");
  for (const [cle, l] of Object.entries(p.lignes)) {
    if (!objet(l) || !MODES.has(l.mode)) throw new Error(`réponse illisible (mode de ${cle})`);
    if ((l.mode === "gestion" || l.mode === "autre") && !(Number.isInteger(l.montant) && l.montant > 0)) throw new Error(`réponse illisible (montant de ${cle})`);
  }
  for (const [id, f] of Object.entries(p.phrases)) if (!objet(f) || typeof f.texte !== "string" || typeof f.source !== "string") throw new Error(`réponse illisible (phrase ${id})`);
  return p;
}

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

export async function lire({ url = URL_DEFAUT, cle = CLE_PUBLIQUE_DEFAUT, fetchFn = fetch, delai = 10_000, essais = 3, pause = 3000, journal = () => {} } = {}) {
  let derniere;
  for (let i = 1; i <= essais; i++) {
    try {
      const rep = await fetchFn(`${url.replace(/\/$/, "")}/rest/v1/rpc/prix_site_publies`, {
        method: "POST",
        headers: { apikey: cle, Authorization: `Bearer ${cle}`, "Content-Type": "application/json", Accept: "application/json" },
        body: "{}",
        signal: AbortSignal.timeout(delai)
      });
      if (rep.status === 404) {
        const corps = await rep.json().catch(() => null);
        if (corps && corps.code === "PGRST202") return null;
      }
      if (!rep.ok) throw new Error(`HTTP ${rep.status}`);
      return valider(await rep.json());
    } catch (e) {
      derniere = e.name === "TimeoutError" ? new Error(`pas de réponse en ${Math.round(delai / 1000)} s`) : e;
      journal(`essai ${i} sur ${essais} : ${derniere.message}`);
      if (i < essais) await attendre(pause);
    }
  }
  throw derniere;
}

// Ce que le site en ligne dit de lui : son prix-site.json. Absent (404) : aucune publication n'est en ligne.
export const EN_LIGNE = JSON.parse(fs.readFileSync(new URL("../../src/_data/site.json", import.meta.url), "utf8")).url.replace(/\/$/, "") + "/prix-site.json";

export async function publicationEnLigne({ fetchFn = fetch, delai = 10_000, essais = 3, pause = 3000, journal = () => {} } = {}) {
  let derniere;
  for (let i = 1; i <= essais; i++) {
    try {
      const rep = await fetchFn(EN_LIGNE, { headers: { Accept: "application/json", "Cache-Control": "no-cache" }, signal: AbortSignal.timeout(delai) });
      if (rep.status === 404) return null;
      if (!rep.ok) throw new Error(`HTTP ${rep.status}`);
      const j = await rep.json();
      if (!objet(j) || !("publication" in j)) throw new Error("prix-site.json en ligne illisible");
      return j.publication || null;
    } catch (e) {
      derniere = e;
      journal(`site en ligne, essai ${i} sur ${essais} : ${e.message}`);
      if (i < essais) await attendre(pause);
    }
  }
  throw derniere;
}

// Qui lit quoi. STT_PRIX_GESTION=0 : les fichiers. STT_PRIX_FICHIER (hors Netlify) : une publication simulée.
// Netlify en production, ou STT_PRIX_GESTION=1 : la base. Ailleurs (poste, aperçu, CI) : aucun appel.
export async function obtenir({ env = process.env, journal = () => {}, ...reste } = {}) {
  if (env.STT_PRIX_GESTION === "0") { journal("lecture coupée (STT_PRIX_GESTION=0) : prix des fichiers."); return null; }
  if (env.STT_PRIX_FICHIER && env.NETLIFY !== "true") {
    journal(`publication simulée lue dans ${env.STT_PRIX_FICHIER}`);
    return valider(JSON.parse(fs.readFileSync(env.STT_PRIX_FICHIER, "utf8")));
  }
  const production = env.NETLIFY === "true" && env.CONTEXT === "production";
  if (!production && env.STT_PRIX_GESTION !== "1") { journal("pas d'appel hors production : prix des fichiers (STT_PRIX_GESTION=1 pour lire)."); return null; }
  const p = await lire({ url: env.GESTION_SUPABASE_URL || URL_DEFAUT, cle: env.GESTION_SUPABASE_ANON_KEY || CLE_PUBLIQUE_DEFAUT, journal, ...reste });
  if (!p) {
    // La fonction a disparu après une publication : reconstruire avec les fichiers ferait revenir les anciens prix.
    const enLigne = production ? await publicationEnLigne({ journal, ...reste }) : null;
    if (enLigne) throw new Error(`la fonction prix_site_publies est introuvable alors que le site en ligne porte la publication ${enLigne}`);
    journal("la fonction prix_site_publies n'existe pas encore : prix des fichiers.");
  }
  return p;
}
