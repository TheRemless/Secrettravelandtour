// Ce que le site montre pour chaque ligne, d'après les choix publiés depuis Gestion.
import { pagesDe } from "./lignes.mjs";

// Map clé → { mode, montant (null : sur demande ou retirée), about }. Une clé absente de la publication garde le fichier.
export function etats(fichiers, publication, journal = () => {}) {
  const publiees = (publication && publication.lignes) || {};
  const map = new Map();
  for (const page of pagesDe(fichiers)) {
    for (const l of page.lignes) {
      const e = Object.prototype.hasOwnProperty.call(publiees, l.cle) ? publiees[l.cle] : null;
      if (!e) { map.set(l.cle, { mode: "fichier", montant: l.montant_fichier, about: l.about_fichier }); continue; }
      const vendu = e.mode === "gestion" || e.mode === "autre";
      map.set(l.cle, { mode: e.mode, montant: vendu ? e.montant : null, about: vendu && page.type === "taxi" && e.about === true });
    }
  }
  for (const cle of Object.keys(publiees)) if (!map.has(cle)) journal(`clé publiée sans ligne sur le site, ignorée : ${cle}`);
  return map;
}

export const change = (etat, ligne) => etat.montant !== ligne.montant_fichier || etat.about !== ligne.about_fichier;
