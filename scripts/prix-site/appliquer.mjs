// Assemble : les fiches telles que le site doit les montrer, et le contenu de /prix-site.json.
import { pagesDe, objetDe, ligneAdulte, appelDeFiche, appelDeTrajet } from "./lignes.mjs";
import { etats } from "./montants.mjs";
import { ecrireMontants } from "./fiches.mjs";
import { BANNED_TEXT } from "../mots-bannis.mjs";
import { phrasesDe, resoudre, ecrirePhrases, elaguer } from "./phrases.mjs";

export function appliquer({ originaux, publication = null, keys = {}, regles = {}, journal = () => {}, maintenant = new Date() }) {
  const fichiers = structuredClone(originaux);
  const map = etats(originaux, publication, journal);
  const phrases = resoudre(phrasesDe(originaux, regles), publication, map, originaux, journal);
  const aElaguer = ecrirePhrases(fichiers, phrases);
  const { appels, vides } = ecrireMontants(fichiers, originaux, map, journal);
  for (const j of Object.values(fichiers)) elaguer(j, aElaguer);

  // La phrase d'une option retirée n'est plus montrée.
  const retiree = (p) => {
    if (p.chemin[0] !== "options") return false;
    const ids = vides.get(p.page);
    return Boolean(ids && ids.has(originaux[p.fiche].options[Number(p.chemin[1])].id));
  };

  // Les lignes qui peuvent devenir le prix d'appel de leur page (adulte, hors suppléments et options en plus) : Gestion
  // annonce ainsi le nouveau prix d'appel avant de publier.
  const peutAppeler = (page) => {
    if (page.type !== "produit") return () => true;
    const adultes = new Set((objetDe(originaux, page).options || []).filter((o) => o.kind !== "extra")
      .flatMap((o) => (o.prices || []).filter((r) => ligneAdulte(o, r)).map((r) => `${page.id}|${o.label}|${r.label}`)));
    return (cle) => adultes.has(cle);
  };

  const pages = pagesDe(originaux).map((page) => ({
    id: page.id,
    marque: page.marque === "taxi" ? "taxi" : "secret",
    nom: page.nom,
    url: page.url,
    appel: appels.get(page.id) || null,
    // La ligne du prix d'appel des fichiers : remise en vente, elle le redevient.
    appel_fichier: (page.type === "produit" ? (appelDeFiche(objetDe(originaux, page)) || {}).cle : appelDeTrajet(page.id, objetDe(originaux, page))) || null,
    lignes: page.lignes.map((l) => {
      const e = map.get(l.cle);
      const appelPossible = peutAppeler(page)(l.cle);
      const k = keys[l.cle];
      return {
        cle: l.cle, option: l.option, ligne: l.ligne,
        montant: e.montant, montant_fichier: l.montant_fichier,
        about: e.montant === null ? false : e.about, about_fichier: l.about_fichier,
        mode: e.mode,
        appel_possible: appelPossible,
        // `suivi: false` : le tarif relié ne dit pas le prix de cette ligne (un tarif pour 2 sous une ligne par personne).
        prestation: (k && k.suivi !== false && k.prestation) || null,
        // Autres tarifs que la même ligne couvre (matin et après-midi) : Gestion les surveille aussi.
        ...(k && k.suivi !== false && k.aussi ? { aussi: k.aussi } : {})
      };
    }),
    phrases: phrases.filter((p) => p.page === page.id && p.cles.length)
      .map((p) => ({
        id: p.id, ou: p.ou, texte: p.texte, texte_publie: retiree(p) ? "" : p.texte_publie, cles: p.cles,
        // Chaque montant du texte et les lignes qui le composent (null : hors lignes, par exemple des frais sur place).
        montants: p.montants.map((o) => ({ valeur: o.valeur, termes: o.termes || null }))
      }))
  }));

  return {
    fichiers,
    site: { version: 1, construit_le: maintenant.toISOString().replace(/\.\d+Z$/, "Z"), publication: (publication && publication.publication) || null,
      // La monnaie dans laquelle les textes écrivent leurs montants : Gestion les relit avec elle.
      monnaie: "THB",
      // Les tournures que le site refuse dans une réécriture : Gestion les signale avant de publier.
      refus: BANNED_TEXT.map(([nom, re]) => [nom, re.source, re.flags]), pages }
  };
}
