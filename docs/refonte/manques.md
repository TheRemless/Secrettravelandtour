# Informations manquantes

Fichier généré par `scripts/manques.mjs` à chaque `npm run build`, à partir des `TODO(client)` de `src/_data/site.json` et `src/_data/products/`. Ne pas le modifier à la main : corriger la donnée source, puis relancer le build.

7 points sur 3 pages. Une information absente n'est pas affichée sur le site (00-BRIEF §9).

| Page | Points |
|---|---|
| Commun aux deux marques | 2 |
| Around Koh Lanta by private longtail (/tours/around-koh-lanta/) | 1 |
| Sunset mangrove kayak and plankton (/tours/sunset-mangrove-kayak/) | 4 |

## Commun

### Commun aux deux marques

Source : `src/_data/site.json`

- avis Google de Secret Travel & Tour : aucun pour l'instant, à reprendre (note, nombre, date de lecture) dès qu'ils arrivent.
- durées de trajet VIP relevées sur des guides de transport (12go, goasia, geckoroutes, amazinglanta) le 30.10.2026 : à remplacer par les chiffres de Mr. Brown.

## Secret Travel & Tour

### Around Koh Lanta by private longtail (/tours/around-koh-lanta/)

Source : `src/_data/products/tours/around-koh-lanta.json`

- vraies photos du prestataire (bateau, sortie). La photo actuelle montre un longtail d'un autre opérateur.

### Sunset mangrove kayak and plankton (/tours/sunset-mangrove-kayak/)

Source : `src/_data/products/activities/sunset-mangrove-kayak.json`

- nom du prestataire de cette sortie (obligatoire avant publication).
- confirmer que 990 THB est par personne, tarif enfant et âge minimum.
- horaires de prise en charge et de retour, ce qui est inclus, droit d'entrée du village de Thung Yee Peng, nombre maximum et minimum de personnes, sortie partagée ou privée.
- vraies photos de la sortie (kayaks au coucher du soleil ou de nuit). La photo actuelle est prise de jour.
