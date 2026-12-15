// Données des pages du design v4 (accueil, 4 Islands, hub /tours/, /_components/, /credits/).
// Base : prototype « mouvement » (docs/refonte/design-v4/propositions/mouvement/), plus trois ajouts : liste de
// sorties, comparateur des bateaux, carte du trajet (« What runs on … » retiré de l'accueil, client, 09.11.2026).
// Faits, prix, horaires, saisons : src/_data/products/** et site.json, lus ici et nulle part ailleurs.
// Photos : src/_data/photos-v3.json (une entrée = un usage). Contours des îles : © OpenStreetMap contributors (ODbL).
const fs = require("node:fs");
const path = require("node:path");
const view = require("../_includes/components/view.js");
const booking = require("../js/booking.js");
const site = require("./site.json");
const vp = require("../_includes/components/v4-product.js");
const schema = require("../_includes/components/schema.js");

const DATA = __dirname;
const IMAGES = path.join(DATA, "..", "images");
const P = (rel) => JSON.parse(fs.readFileSync(path.join(DATA, "products", rel + ".json"), "utf8"));
const home = JSON.parse(fs.readFileSync(path.join(DATA, "home.json"), "utf8"));
const PHOTOS = JSON.parse(fs.readFileSync(path.join(DATA, "photos-v3.json"), "utf8")).photos;
const BEST_CARDS = require("./bestSellers.json").cards;
const FILTERS = require("./tripFilters.json").trips;
const MAPZ = require("./mapZones.json");

// Dossier de chaque fiche : tours/ (bateaux) ou activities/.
const BOATS = ["4-islands", "koh-rok-koh-haa", "koh-phi-phi", "around-koh-lanta", "sunset-dinner-raft", "sunset-plankton-kayak", "sunset-longtail-half-day", "sunrise-raft", "fishing-trip", "mangroves"];
const ACTIVITIES = ["mangrove-kayaking", "sunset-mangrove-kayak", "scuba-diving", "kayak", "elephant-sanctuary", "atv", "cooking-class", "batik", "go-kart"];
const { GROUPS, groupOf: groupFor } = require("../_includes/components/groups.js");
const groupOf = (slug) => (groupFor(slug) || {}).id || "";
const CARD_PHOTO = {
  "4-islands": "card-4-islands", "koh-rok-koh-haa": "card-koh-rok", "koh-phi-phi": "card-koh-phi-phi", "around-koh-lanta": "card-around-lanta",
  mangroves: "card-mangroves", "fishing-trip": "card-fishing",
  "scuba-diving": "card-scuba", atv: "card-atv", kayak: "card-kayak", "elephant-sanctuary": "card-elephant",
  "sunset-dinner-raft": "card-sunset-raft", "sunset-plankton-kayak": "card-sunset-plankton", "sunset-longtail-half-day": "card-longtail-half-day", "sunrise-raft": "card-sunrise-raft", "mangrove-kayaking": "card-mangrove-kayak", "sunset-mangrove-kayak": "card-sunset-mangrove-kayak",
  "cooking-class": "card-cooking", batik: "card-batik", "go-kart": "card-go-kart"
};
// Galerie de chaque fiche : ids de photos-v3.json, dans l'ordre d'affichage (la première est la grande vignette).
// Une fiche absente de cette liste n'a pas de galerie. Les photos sont réparties par splitPhotos : la mosaïque du
// bloc « How the day goes » (ou de la bande de photos sans journée), puis une ou deux à côté des infos pratiques.
const GALLERY = {
  atv: ["gal-atv-water-splash", "gal-atv-forest-trail", "gal-atv-practice-track", "gal-atv-child-front", "gal-atv-sand-splash"],
  "go-kart": ["gal-kart-driver", "gal-kart-double-red", "gal-kart-double-teal", "gal-kart-corner", "gal-kart-family", "gal-kart-woman", "gal-kart-koi"],
  "cooking-class": ["gal-cooking-market", "gal-cooking-mortar", "gal-cooking-class-room", "gal-cooking-spring-rolls", "gal-cooking-market-stalls"],
  batik: ["gal-batik-large-canvas", "gal-batik-fish", "gal-batik-two-guests", "gal-batik-whale-shark", "gal-batik-mandala", "gal-batik-swirl-guest"],
  "elephant-sanctuary": ["gal-elephant-feeding", "gal-elephant-close", "gal-elephant-forest", "gal-elephant-jungle", "gal-elephant-pair", "gal-elephant-visitor"],
  "around-koh-lanta": ["gal-around-songthaew", "gal-around-bridge"],
  kayak: ["gal-kayak-cave-overhang", "gal-kayak-cave-looking-out", "gal-kayak-cave-beach", "gal-kayak-green-lagoon", "gal-kayak-cave-wall", "gal-kayak-longtail-bow", "gal-kayak-longtail-beach", "gal-kayak-longtail-rock-gap", "gal-kayak-longtail-cliff"],
  "mangrove-kayaking": ["gal-mangrove-kayak-guide", "gal-mangrove-kayak-channel", "gal-mangrove-kayak-macaque", "gal-mangrove-kayak-tunnel"],
  mangroves: ["gal-mangroves-longtail-bow", "gal-mangroves-longtail-traveller", "gal-mangroves-longtail-macaque"],
  "koh-rok-koh-haa": ["gal-rok-longtail-bow", "gal-rok-longtail-beach", "gal-rok-shore", "gal-rok-from-boat", "gal-rok-beach-island", "gal-rok-reef", "gal-rok-turquoise-water", "gal-rok-beach-lunch", "gal-rok-driftwood", "gal-rok-fallen-tree", "gal-rok-palm-beach"],
  "sunrise-raft": ["gal-raft-rising-sun", "gal-raft-river-low-sun", "gal-raft-river-drone"],
  "sunset-dinner-raft": ["gal-raft-couple-sunset", "gal-raft-river-evening", "gal-raft-deck-lantern"],
  "sunset-plankton-kayak": ["gal-plankton-bow-sunset"],
  "fishing-trip": ["gal-raft-fishing-deck", "gal-raft-table-mangrove"]
};
const galleryOf = (slug) => Promise.all((GALLERY[slug] || []).map(photo));
// Haut de fiche : la photo de la carte et les deux premières de la galerie. Puis la mosaïque (cinq photos dès six qui
// restent, trois dès trois, sinon toutes) et le reste à côté des infos pratiques. Numéros de la visionneuse dans cet ordre.
function splitPhotos(hero, g) {
  const all = [hero, ...g];
  const top = all.slice(0, 3);
  const rest = all.slice(3);
  const k = rest.length >= 6 ? 5 : rest.length >= 3 ? 3 : rest.length;
  return { all, top, mos: rest.slice(0, k), side: rest.slice(k), start: top.length + k };
}
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen"];

const fact = (p, label) => ((p.facts || []).find((f) => f.label === label) || {}).value || "";
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");
const lc = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : "");
const host = site.url.replace(/^https?:\/\//, "");

// ---------- Photos : dimensions réelles, vignette floue (LQIP) et couleur moyenne ----------
let sharp = null;
try { sharp = require("sharp"); } catch (e) { sharp = null; }

function jpegSize(file) {
  const b = fs.readFileSync(file);
  for (let i = 2; i < b.length;) {
    const len = b.readUInt16BE(i + 2);
    if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + len;
  }
  throw new Error("taille JPEG illisible : " + file);
}

async function photo(id) {
  const p = PHOTOS.find((x) => x.id === id);
  if (!p) throw new Error("photo inconnue dans photos-v3.json : " + id);
  const file = path.join(IMAGES, p.file);
  const [width, height] = p.file.endsWith(".webp") ? view.webpSize(p.file) : jpegSize(file);
  let lq = "", color = "";
  if (sharp) {
    const tiny = await sharp(file).rotate().resize(20).blur(1).webp({ quality: 40 }).toBuffer();
    const { dominant } = await sharp(file).stats();
    lq = "data:image/webp;base64," + tiny.toString("base64");
    color = `rgb(${dominant.r} ${dominant.g} ${dominant.b})`;
  }
  return { id: p.id, src: `/images/${p.file}`, width, height, alt: p.alt, position: p.position || "50% 50%", placeholder: Boolean(p.placeholder), lq, color };
}

// ---------- Cartes ----------
function product(slug) {
  return BOATS.includes(slug) ? P("tours/" + slug) : P("activities/" + slug);
}

// « Koh Chueak, snorkelling over the reef » sous le titre « Koh Chueak » : le nom n'est pas répété.
const dropPlace = (text, place) => (place && text.startsWith(place + ", ") ? text.charAt(place.length + 2).toUpperCase() + text.slice(place.length + 3) : text);

// Deux faits courts lus tels quels, toujours dans le même ordre (durée, puis bateau, saison ou format) ; « All year »
// n'apprend rien sur une carte, ni un fait déjà dit par la promesse. Des heures de séance (« 09:00, 12:00 and 15:00 »)
// restent sur la fiche : une carte dit combien de temps, pas à quelle heure.
function cardMeta(p) {
  const promise = (p.promise || "").toLowerCase().replace(/\bhalf a day\b/g, "half day");
  return ["Duration", "Boat", "Season", "Sessions"].map((l) => fact(p, l))
    .filter((v) => v && v !== "All year" && v.length <= 40 && !/\d{2}:\d{2}/.test(v) && !promise.includes(v.toLowerCase())).slice(0, 2);
}

async function card(slug) {
  const p = product(slug);
  const pr = view.price(p);
  return {
    slug, kind: BOATS.includes(slug) ? "boat" : "activity", group: groupOf(slug),
    href: p.url, title: p.displayName || p.name, promise: p.promise || "",
    meta: cardMeta(p),
    price: pr ? { amount: pr.amount, unit: p.price.unit, from: p.price.from } : null,
    bestSeller: BEST_CARDS.includes(slug),
    // Filtres de /tours/ (tripFilters.json) : une sortie absente arrête le build.
    when: FILTERS[slug].when.join(" "), boats: FILTERS[slug].boat.join(" "), pairs: (FILTERS[slug].pairs || []).join(" "),
    photo: await photo(CARD_PHOTO[slug])
  };
}

// ---------- Catalogue (liste de sorties, comparateur du hub, composeur de message de l'accueil) ----------
// Servi en /data/catalog.json, chargé seulement quand la liste, le comparateur ou le composeur sont utilisés.
function catalogEntry(p, kind) {
  const opts = view.options(p).list;
  const book = vp.bookingOf(p, site);
  const compare = [["Price", view.price(p) ? `from ${view.price(p).amount}, ${p.price.unit}` : "Price on WhatsApp"]]
    .concat(["Duration", "Season", "Hotel pickup", "Boat", "Crossing", "Sessions", "Children", "Ages", "National park fee", "Village entrance fee"]
      .map((l) => [l, fact(p, l)]).filter((r) => r[1]))
    .concat([["Options", opts.map((o) => o.title).join(", ")], ["Included", (p.included || []).slice(0, 4).join(", ")]].filter((r) => r[1]));
  return {
    slug: p.slug, kind, name: p.name, url: p.url, page: host + p.url, refPrefix: p.refPrefix || "",
    fullDay: fact(p, "Duration") === "Full day",
    season: view.seasonMonths(p) && fact(p, "Season") !== "All year" ? { text: fact(p, "Season"), months: view.seasonMonths(p) } : null,
    ...(book.pickupFrom ? { pickupFrom: book.pickupFrom } : {}),
    from: view.price(p) ? view.price(p).amount : "",
    // Sous-variantes (créneau, cours, karts…) : la liste de sorties les fait choisir comme la feuille. Lignes de prix
    // brutes et frais en espèces de chaque option (vp.bookingOf) : la liste calcule le même total estimé que la feuille.
    parkFee: book.parkFee || null,
    options: opts.filter((o) => ((p.options || []).find((x) => x.id === o.id) || {}).kind !== "extra")
      .map((o) => {
        const b = book.options.find((x) => x.id === o.id) || {};
        return { id: o.id, title: o.title, rows: o.rows, ...(b.product ? { product: b.product } : {}), ...(b.productId ? { productId: b.productId } : {}), ...vp.formOf(p, (p.options || []).find((x) => x.id === o.id) || {}),
          prices: b.prices || [], ...(b.maxPeople ? { maxPeople: b.maxPeople } : {}), ...(b.priceOnRequest ? { priceOnRequest: true } : {}), ...("cash" in b ? { cash: b.cash } : {}), ...(b.todayUntil ? { todayUntil: b.todayUntil } : {}), ...(b.feesToConfirm ? { feesToConfirm: true } : {}), ...("people" in b ? { people: b.people } : {}) };
      }),
    compare
  };
}

// ---------- 4 Islands : parcours, comparateur, journée, carte ----------
// Bateaux de la 4 Islands, dans l'ordre des options (longtail, speedboat, catamaran d'Ao Nang).
const boatsOf = (four) => [...new Set(four.options.map((o) => o.boat))];
function islandsOf(four, boat) {
  return fact(four, "Islands, " + boat).split(", ").map((raw) => {
    const m = raw.match(/^(.*?) \((.*)\)$/);
    return { name: m ? m[1] : raw, tag: m ? m[2] : "" };
  });
}
// Île du déjeuner : le fait « Lunch » (longtail, speedboat) ou le déjeuner écrit dans l'option (catamaran).
function lunchOf(four, boat) {
  const own = four.options.find((o) => o.boat === boat && o.lunch);
  if (own) return (own.lunch.match(/Koh \w+/) || [])[0] || "";
  return (fact(four, "Lunch").match(new RegExp("(Koh \\w+) by " + boat)) || [])[1] || "";
}

// Projection équirectangulaire corrigée de la latitude : un schéma, pas une carte marine.
// Cadre élargi le 10.11.2026 : Koh Lanta Yai et Koh Lanta Noi entières (Jérémy trouvait l'île coupée en haut).
const MAP = { lon0: 98.93, lon1: 99.42, lat0: 7.285, lat1: 7.705, W: 640 };
function fourMap(four) {
  const osm = JSON.parse(fs.readFileSync(path.join(DATA, "..", "_includes", "geo", "osm-islands.json"), "utf8"));
  const k = Math.cos(((MAP.lat0 + MAP.lat1) / 2) * Math.PI / 180);
  const H = Math.round((MAP.W * (MAP.lat1 - MAP.lat0)) / ((MAP.lon1 - MAP.lon0) * k));
  const P = ([lon, lat]) => [((lon - MAP.lon0) / (MAP.lon1 - MAP.lon0)) * MAP.W, ((MAP.lat1 - lat) / (MAP.lat1 - MAP.lat0)) * H];
  const f = (n) => n.toFixed(1);
  const rings = (g) => (g.type === "Polygon" ? [g.coordinates[0]] : g.coordinates.map((x) => x[0]));
  const KEEP = ["lanta-yai", "lanta-noi", "ngai", "muk", "kradan", "ma", "chueak-nai", "chueak-nok", "talabeng", "bubu"];
  const land = KEEP.flatMap((key) => rings(osm[key].geo).map((r) => ({ main: key.startsWith("lanta"), d: r.map((pt, i) => (i ? "L" : "M") + f(P(pt)[0]) + " " + f(P(pt)[1])).join("") + "Z" })));
  const G = (key) => [osm[key].lon, osm[key].lat];
  const chueak = [(osm["chueak-nai"].lon + osm["chueak-nok"].lon) / 2, (osm["chueak-nai"].lat + osm["chueak-nok"].lat) / 2];
  const pier = [99.0985, 7.5305];
  const at = { "Koh Chueak": chueak, "Koh Mook": G("muk"), "Koh Ngai": G("ngai"), "Koh Ma": G("ma"), "Koh Kradan": G("kradan") };
  const curve = (pts) => {
    const p = pts.map(P);
    let d = "M" + f(p[0][0]) + " " + f(p[0][1]);
    for (let i = 0; i < p.length - 1; i++) {
      const p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2;
      d += "C" + [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]].map(f).join(" ");
    }
    return d;
  };
  // Un tronçon par arrivée : ponton → 1re île, puis île à île, puis retour. Points de passage au large pour ne pas couper les terres.
  // Le catamaran vient d'Ao Nang, au nord, hors du cadre : il entre et sort par le haut de la carte, par le chenal
  // à l'est de Koh Lanta (tracé de la brochure).
  const north = [99.185, MAP.lat1];
  // Speedboat join-in parti de Koh Lanta Noi (une option dont le ponton cite Lanta Noi) : le tracé entre par le haut,
  // sous l'étiquette « To Koh Lanta Noi pier ». Depuis le 10.11.2026, le speedboat 4 Islands part de Lanta Old Town.
  const noi = [99.155, MAP.lat1];
  // Premier tronçon par l'est de Koh Ma, pour qu'il ne passe pas sur Koh Ma avant Koh Chueak.
  const lane = (names, start) => {
    const stops = names.map((n) => at[n]);
    // Départ par le haut du cadre (Ao Nang, Lanta Noi) : aller et retour à l'est de Koh Talabeng et de Koh Bubu.
    const top = start[1] === MAP.lat1;
    const segs = [[start, ...(top ? [[99.18, 7.6]] : []), [99.2, 7.47], [99.25, 7.43], stops[0]]];
    for (let i = 1; i < stops.length; i++) segs.push([stops[i - 1], stops[i]]);
    segs.push([stops[stops.length - 1], ...(top ? [[99.165, 7.5], [99.168, 7.6]] : [[99.135, 7.49]]), start]);
    return segs.map(curve);
  };
  const routes = {};
  for (const boat of boatsOf(four)) {
    const names = islandsOf(four, boat).map((i) => i.name);
    const away = four.options.some((o) => o.boat === boat && o.from);
    const fromNoi = !away && four.options.some((o) => o.boat === boat && /Lanta Noi/.test(o.pier || ""));
    const start = away ? north : fromNoi ? noi : pier;
    routes[boat] = { segs: lane(names, start), stops: names.map((n) => ({ name: n, x: f(P(at[n])[0]), y: f(P(at[n])[1]) })), start: { x: f(P(start)[0]), y: f(P(start)[1]) }, away, noi: fromNoi };
  }
  const label = (text, pt, dx, dy, anchor = "start", big = false) => ({ text, x: f(P(pt)[0] + dx), y: f(P(pt)[1] + dy), anchor, big });
  const labels = [
    label("Koh Lanta", [99.022, 7.505], 0, 0, "end", true),
    label("Lanta Old Town", pier, 12, -10),
    label("Koh Chueak", chueak, -8, 26, "end"),
    label("Koh Mook", G("muk"), 0, -28, "middle"),
    label("Koh Ngai", G("ngai"), -14, 5, "end"),
    label("Koh Kradan", G("kradan"), -14, 5, "end"),
    label("Koh Ma", G("ma"), 8, -14)
  ].concat(Object.values(routes).some((r) => r.away) ? [{ ...label("To Ao Nang", north, 8, 18), gone: true }] : [])
    .concat(Object.values(routes).some((r) => r.noi) ? [{ ...label("To Koh Lanta Noi pier", noi, -8, 18, "end"), gone: true }] : []);
  // Échelle de 5 km (1° de latitude ≈ 110,6 km).
  const km = (5 / 110.6 / (MAP.lat1 - MAP.lat0)) * H;
  return { W: MAP.W, H, land, routes, labels, pier: { x: f(P(pier)[0]), y: f(P(pier)[1]) }, scale: { x1: f(MAP.W - km - 24), x2: f(MAP.W - 24), y: H - 26, km: 5 } };
}

// ---------- Accueil : carte des îles (refonte C2b) ----------
// Un schéma en bleu, pas une carte marine : chaque zone regroupe ses îles et les sorties qui y vont (mapZones.json).
// Les étiquettes sont placées dans la page par v4-home.js ; les coordonnées ci-dessous sont celles des contours.
const CHART = { lon0: 98.72, lat1: 7.84, s: 1600, kx: Math.cos(7.5 * Math.PI / 180) };
// Koh Haa n'a pas de contour à cette échelle : un point. Talabeng : point d'appui élargi, l'île est petite.
const HAA = [98.8982, 7.4337];
const TALABENG = [99.1445, 7.628];
function homeChart(bySlug) {
  const osm = JSON.parse(fs.readFileSync(path.join(DATA, "..", "_includes", "geo", "osm-islands.json"), "utf8"));
  const pt = (lon, lat) => [((lon - CHART.lon0) * CHART.kx * CHART.s), (CHART.lat1 - lat) * CHART.s];
  const f = (n) => n.toFixed(1);
  const d = (key) => {
    const g = osm[key].geo;
    const rings = g.type === "Polygon" ? [g.coordinates[0]] : g.coordinates.map((x) => x[0]);
    return rings.map((r) => "M" + r.map((c) => pt(...c).map(f).join(" ")).join(" ") + "Z").join("");
  };
  const inZone = new Set(MAPZ.zones.flatMap((z) => z.isles));
  const zones = MAPZ.zones.map((z) => {
    const trips = z.trips.map((s) => bySlug[s]);
    if (trips.some((t) => !t)) throw new Error("sortie inconnue dans mapZones.json : " + z.id);
    const priced = (z.from || z.trips).map((s) => bySlug[s]).filter((t) => t.price).sort((a, b) => a.price.from - b.price.from);
    const dot = z.id === "rok" ? pt(...HAA) : z.id === "talabeng" ? pt(...TALABENG) : null;
    return {
      id: z.id, label: z.label, title: z.title, lede: z.lede, trips, from: priced.length ? priced[0].price.amount : "",
      href: bySlug[z.trips[0]].href,
      isles: z.isles.map((key) => ({ key, d: d(key) })),
      haa: z.id === "rok" ? { x: f(dot[0]), y: f(dot[1]) } : null,
      hit: z.id === "talabeng" ? { x: f(dot[0]), y: f(dot[1]) } : null
    };
  });
  // Cadre de départ (avant le script) et cadre géographique que le script ajuste à la boîte.
  const BOUNDS = [98.755, 7.216, 99.316, 7.822];
  const [x0, y0] = pt(BOUNDS[0], BOUNDS[3]), [x1, y1] = pt(BOUNDS[2], BOUNDS[1]);
  return {
    viewBox: [x0, y0, x1 - x0, y1 - y0].map(f).join(" "),
    bounds: [x0, y0, x1, y1].map((n) => Number(f(n))),
    zones,
    plain: Object.keys(osm).filter((k) => osm[k] && osm[k].geo && !inZone.has(k)).map((k) => d(k))
  };
}

module.exports = async function () {
  const four = P("tours/4-islands");
  const boats = await Promise.all(BOATS.map(card));
  const activities = await Promise.all(ACTIVITIES.map(card));
  const bySlug = Object.fromEntries(boats.concat(activities).map((c) => [c.slug, c]));
  const contact = view.contact(site);

  // Catalogue complet (JSON servi à part) et version réduite pour le message d'essai de l'accueil.
  const catalog = {};
  BOATS.forEach((s) => { catalog[s] = catalogEntry(P("tours/" + s), "boat"); });
  ACTIVITIES.forEach((s) => { catalog[s] = catalogEntry(P("activities/" + s), "activity"); });

  // ----- Accueil -----
  const payment = site.booking.payment.map((x) => ({ cash: "in cash", "bank transfer": "by bank transfer" }[x] || x));
  const taxi = fs.readdirSync(path.join(DATA, "products", "taxi")).map((f) => P("taxi/" + f.replace(/\.json$/, "")))
    .filter((t) => t.route && t.route.from && t.route.to)
    .map((t) => ({ url: t.url, name: t.name, from: t.route.from, to: t.route.to, drive: t.route.drive || "" }));
  const LIVE = new Set(["/", "/taxi/", "/transfers/", "/tours/speedboat/"].concat(taxi.map((t) => t.url)));

  // Grille et textes de VIP Taxi Lanta, calculés une fois : bloc taxi de l'accueil et /transfers/.
  const taxiP = require("./taxiPages.js")();
  // Les trois trajets les plus demandés vers ou depuis Koh Lanta (aéroports de Krabi et de Phuket, Ao Nang).
  const MAIN_ROUTES = ["/taxi/krabi-airport-koh-lanta/", "/taxi/koh-lanta-ao-nang/", "/taxi/phuket-airport-koh-lanta/"];
  // Cartes de « Getting around » : mêmes faits que /transfers/ et le tableau des speedboats, aucun prix publié.
  const around = [
    { href: "/transfers/", title: "Shared minivan or songthaew", promise: "A seat in a minivan, or the island taxi", price: "Price on WhatsApp", photo: { src: "/images/taxi/songthaew-lanta-old-town.webp", width: 800, height: 597, alt: "A white songthaew with two purple benches in the back, parked in the main street of Lanta Old Town" } },
    { href: "/tours/speedboat/", title: "Speedboat from Sala Dan", promise: "Phi Phi, Phuket, Ngai, Mook, Lipe, Langkawi", price: "Price on WhatsApp", photo: await photo("four-hero") }
  ];

  // Cartes VIP Taxi Lanta de l'accueil : trois photos de l'intérieur du minivan, dans l'ordre des trajets.
  const VAN = [
    { file: "van-welcome", alt: "Inside the VIP Taxi Lanta minivan, leather seats and a lit ceiling" },
    { file: "van-seats", alt: "The open door of the VIP Taxi Lanta minivan showing its brown leather seats" },
    { file: "hero-ceiling-1800", alt: "Lit ceiling with gold patterns above tan leather seats inside a VIP Taxi Lanta minivan" }
  ].map((v) => ({ src: `/images/taxi/${v.file}.webp`, width: v.file.endsWith("1800") ? 1800 : 900, height: v.file.endsWith("1800") ? 1350 : 675, alt: v.alt }));

  const homeData = {
    hero: await photo("gal-rok-longtail-beach"),
    chart: homeChart(bySlug),
    seaMain: MAPZ.seaMain.map((s) => bySlug[s]),
    land: GROUPS.find((g) => g.id === "land").slugs.map((s) => bySlug[s]),
    cards: around,
    seo: {
      title: "Koh Lanta Boat Tours and Transfers | Secret Travel & Tour",
      metaDescription: `Boat trips, island activities and transfers on Koh Lanta. 4 Islands from ${bySlug["4-islands"].price.amount}, Koh Rok from ${bySlug["koh-rok-koh-haa"].price.amount}. Book on WhatsApp.`
    },
    h1: home.h1.replace("Koh Lanta", "Koh\u00a0Lanta"),
    // Une phrase : le comment (site.json booking). Le quoi est dans le titre et dans les trois sorties juste dessous.
    // Bloc taxi (section à part avant « Getting here and around »), puis le speedboat et les trois fourchettes de la location.
    around: {
      transfers: {
        vip: site.brands.vip.name,
        // Bloc « plafond éclairé » (choix de Jérémy, 23.11.2026) : prix « From » et durées de la grille VIP (taxiPages.js).
        block: {
          count: taxiP.routes.length,
          // Phrases de /taxi/ : places (fin de la première phrase de « Always private », le titre dit déjà « just for your group »),
          // ferry et accueil à l'aéroport.
          facts: [cap(taxiP.how.find((x) => x.title === "Always private").text.split(". ")[0].replace(/^.*?, with /, "")) + ".", taxiP.ferry.text, taxiP.meet.text],
          routes: MAIN_ROUTES.map((u) => taxiP.routes.find((r) => r.url === u)).filter(Boolean)
            .map((r, i) => ({ photo: VAN[i], href: r.url, name: r.name, drive: cap(r.drive.replace(/^about /, "")), price: r.price && r.price.thb ? r.price.thb.toLocaleString("en-US") : "", approx: Boolean(r.price && r.price.approx) }))
        },
        // Le texte de home.json sans sa dernière phrase (la prise en charge est dite sur la page du speedboat).
        speedboat: LIVE.has("/tours/speedboat/") ? (({ title, text }) => ({ href: "/tours/speedboat/", title, text: text.split(". ")[0].replace(/, on the [^,]*$/, "") }))(home.transfers.items.find((i) => i.href === "/tours/speedboat/")) : null
      }
    },
    final: { photo: await photo("home-final"), title: "Still deciding?", text: "Tell us your dates and a little about your group: ages, what you enjoy, how much time you have. We'll suggest the trips that suit you best.", message: `Hello, we are not sure which trip to choose.\nOur dates: \nWho is coming: ` }
  };

  // ----- 4 Islands -----
  const opts = four.options.map((o) => ({ id: o.id, label: o.label, kind: o.kind, boat: o.boat, customDay: Boolean(o.customDay), note: o.note || "", stub: o.stub || "", pier: o.pier || "", from: o.from || "", onBoard: o.onBoard || "", lunch: o.lunch || "", feesToConfirm: Boolean(o.feesToConfirm), prices: o.prices || [] }));
  const day = four.day[0];
  // Journée de chaque autre bateau (speedboat join-in, catamaran d'Ao Nang) : son propre déroulé, heures approximatives.
  const stepsOf = (b) => b.steps.map((s) => ({ t: s.range || s.time, fixed: Boolean(s.fixed), place: s.place, text: dropPlace(s.text, s.place), kind: s.kind }));
  const dayOf = (boat) => {
    const ids = four.options.filter((o) => o.boat === boat).map((o) => o.id);
    const b = boat === "longtail" ? day : four.day.find((x) => (x.options || []).some((id) => ids.includes(id)));
    return b ? { boat, title: b.title.replace(/^The day, /, "Times for the "), note: b.note || "", steps: stepsOf(b) } : null;
  };
  const fourData = {
    product: four,
    seo: {
      title: "4 Islands Tour from Koh Lanta | Secret Travel & Tour",
      metaDescription: `Emerald Cave, Koh Ngai and two snorkelling stops, by longtail or speedboat. Join-in from ${view.thb(four.price.from)}, private boats on request, hotel pickup included.`
    },
    hero: await photo("card-4-islands"),
    // Galerie : la grande à gauche, quatre petites, la grotte en hauteur à droite (photo verticale, voir .gal--four).
    gallery: await Promise.all(["four-gallery-islets", "four-gallery-reef", "four-gallery-ngai", "four-longtail", "four-gallery-kradan", "four-gallery-beach-huts", "four-gallery-beach-longtails", "four-gallery-cave"].map(photo)),
    day: {
      title: "How the day goes",
      note: day.note,
      boats: boatsOf(four).map(dayOf).filter(Boolean)
    },
    map: fourMap(four),
    // Données du script de la page (v4-four.js) : bateau de chaque option, îles et île du déjeuner, pour la journée et la carte.
    json: {
      slug: four.slug,
      // Journée libre (speedboat privé, 18.11.2026) : pas de bateau, la journée et la carte restent sur le bateau affiché.
      options: opts.map((o) => ({ id: o.id, boat: o.customDay ? "" : o.boat })),
      islands: Object.fromEntries(boatsOf(four).map((b) => [b, islandsOf(four, b)])),
      lunch: Object.fromEntries(boatsOf(four).map((b) => [b, lunchOf(four, b)]))
    }
  };

  // Photos dans la journée (refonte C2b) : le premier bateau porte les photos cliquables (numérotées à la suite de celles
  // du haut), les autres reprennent la même image sans visionneuse. Le reste accompagne les infos pratiques.
  {
    const STEP_PHOTO = { "Lanta Old Town pier": "four-longtail", "Koh Mook": "four-gallery-cave", "Koh Ngai": "four-gallery-ngai", "Koh Kradan": "four-gallery-kradan" };
    const byId = Object.fromEntries(fourData.gallery.map((p) => [p.id, p]));
    const top = [fourData.hero, ...fourData.gallery.slice(0, 2)];
    const inSteps = [];
    fourData.day.boats.forEach((b, n) => {
      b.steps = b.steps.map((st) => {
        const ph = byId[STEP_PHOTO[st.place]];
        if (!ph || top.includes(ph)) return st;
        let gi = -1;
        if (n === 0) { gi = top.length + inSteps.length; inSteps.push(ph); }
        return { ...st, photo: ph, gi };
      });
    });
    const side = fourData.gallery.slice(2).filter((p) => !inSteps.includes(p));
    fourData.photos = { all: [...top, ...inSteps, ...side], top, mos: [], side, start: top.length + inSteps.length };
  }

  // ----- Hub -----
  const nBoats = boats.length, nActs = activities.length;
  const hubData = {
    seo: { title: "Koh Lanta Tours: Boat Trips and Activities | Secret Travel", metaDescription: "All the boat trips and activities we book on Koh Lanta, with prices: 4 Islands, Koh Rok, Phi Phi, mangrove rafts, kayaks, diving and elephants." },
    h1: "Boat trips and activities on Koh\u00a0Lanta",
    lead: "Each trip with its price.",
    // Les sorties du groupe « mangroves » (le lien du menu arrive ici) : ce qu'on veut faire, puis la sortie et son prix
    // (audit UX du 15.12.2026). Les phrases reprennent l'accroche de chaque carte ; le prix vient de la carte.
    chooser: {
      title: "Mangroves and kayaks: find your trip",
      rows: [
        ["Paddle through the mangrove", "mangrove-kayaking"],
        ["See the mangrove from a longtail, without paddling", "mangroves"],
        ["Paddle into a sea cave", "kayak"],
        ["Kayak at sunset and see glowing plankton", "sunset-mangrove-kayak"],
        ["A private longtail, a barbecue, then a night kayak", "sunset-plankton-kayak"],
        ["A private longtail until sunset", "sunset-longtail-half-day"],
        ["Sunrise on a raft, breakfast on board", "sunrise-raft"],
        ["Sunset on a raft, with or without dinner", "sunset-dinner-raft"],
        ["Fish from a private wooden raft", "fishing-trip"]
      ]
    },
    final: { photo: await photo("hub-final"), title: "Still deciding?", text: "Tell us your dates and a little about your group: ages, what you enjoy, how much time you have. We'll suggest the trips that suit you best.", message: homeData.final.message }
  };

  // ----- Pages produit (bateaux et activités sauf la 4 Islands, location, speedboat) -----
  // Photo du haut : celle de la carte de la sortie (photos-v3.json n'en déclare pas d'autre), en plus grand.
  const cardsByUrl = Object.fromEntries(boats.concat(activities).map((c) => [c.href, c]));
  const ctx = { site, schema, cardsByUrl, taxi, live: new Set([...LIVE, ...boats.concat(activities).map((c) => c.href)]) };
  const productPages = [];
  for (const slug of BOATS.concat(ACTIVITIES).filter((x) => x !== "4-islands")) {
    const page = vp.productPage(product(slug), { ...ctx, hero: await photo(CARD_PHOTO[slug]), group: GROUPS.find((g) => g.slugs.includes(slug)) });
    const gallery = await galleryOf(slug);
    // Photo propre à une option (options[].photo de la fiche) : la sortie d'un autre partenaire sur la même page
    // garde sa photo à elle, sur sa carte d'option (quad + kayak, 22.11.2026).
    for (const o of (page.pick && page.pick.options) || []) if (o.photoId) o.photo = await photo(o.photoId);
    productPages.push({ ...page, gallery, photos: splitPhotos(page.hero, gallery) });
  }
  // 4 Islands : même gabarit de fiche, bloc « Choose your boat » ; la ligne de chaque bateau dit toutes les îles du tour,
  // dans l'ordre de sa journée, puis l'île du déjeuner (Jérémy, 15.11.2026 : « Koh Ma » seule ne dit rien au client) ;
  // son détail le ponton (et ce que la brochure du catamaran dit du bord et du déjeuner).
  {
    const tourIslands = (boat) => {
      const d = fourData.day.boats.find((b) => b.boat === boat);
      const fromDay = d ? [...new Set(d.steps.map((s) => s.place).filter((pl) => /^Koh /.test(pl) && pl !== "Koh Lanta"))] : [];
      return fromDay.length ? fromDay : islandsOf(four, boat).map((i) => i.name);
    };
    const help = vp.helpOf(four);
    const page = vp.productPage(four, { ...ctx, hero: fourData.hero });
    page.pick = vp.pickOf(four, site, {
      title: "Choose your boat", help: help ? help.a : "",
      sub: (o) => {
        // Journée libre : pas d'îles ni de déjeuner du tour partagé, la première phrase de la note.
        if (o.customDay) return (o.note || "").split(/(?<=\.)\s/)[0].replace(/\.$/, "");
        const lunch = lunchOf(four, o.boat);
        // Espace insécable dans chaque nom d'île : « Koh Ngai » ne se coupe pas en fin de ligne.
        return [vp.listJoin(tourIslands(o.boat)), lunch ? "lunch on " + lunch : ""].filter(Boolean).join(", ").replace(/\bKoh (\S+)/g, "Koh\u00a0$1");
      },
      facts: (o) => [["Pier", o.pier || ""], ["Guests", o.guests || ""], ["On board", o.onBoard || ""], ["Lunch", o.lunch || ""]].filter((r) => r[1])
    });
    // Photo propre à une option, comme sur les autres fiches (speedboat privé à deux moteurs, 22.11.2026).
    for (const o of page.pick.options) if (o.photoId) o.photo = await photo(o.photoId);
    page.single = page.pick.sel;
    Object.assign(fourData, { page, booking: page.booking });
  }
  const speedboatPage = vp.speedboatPage(P("secret-transfers/speedboat-ferry"), ctx);
  // /transfers/ : les prix d'appel des trajets privés cités en exemple viennent de la grille VIP Taxi Lanta (taxiPages.js),
  // donc suivent toute correction de prix sans retoucher la page.
  const transfersPage = vp.transfersPage(P("secret-transfers/shared-minivan"), { ...ctx, privateRoutes: taxiP.routes });

  const data = {
    productPages, speedboatPage, transfersPage,
    contact,
    // Note de la fiche Google de Secret Travel & Tour (site.json, lue à la main) : jamais dans le JSON-LD.
    rating: view.rating(site.brands.secret.rating),
    // Largeur affichée des photos du haut d'une fiche selon leur nombre : la même pour l'image et son préchargement.
    heroSizes: { 1: "(min-width: 900px) 1200px, 100vw", 2: "(min-width: 900px) 600px, 100vw", 3: "(min-width: 900px) 400px, 100vw" },
    emblem: await view.emblem(44),
    whatsapp: site.whatsapp,
    boats, activities,
    groups: GROUPS.map((g) => ({ id: g.id, title: g.title, nav: g.nav, hash: g.hash, items: g.slugs.map((s) => bySlug[s]) })),
    counts: { boats: nBoats, activities: nActs, all: nBoats + nActs },
    catalog,
    home: homeData,
    four: fourData,
    hub: { ...hubData, chooser: { ...hubData.chooser, rows: hubData.chooser.rows.map(([want, slug]) => ({ want, trip: bySlug[slug] })) } },
    credits: PHOTOS.filter((p) => p.placeholder).map((p) => ({ usage: p.usage, author: p.author, licence: p.licence, url: p.url, source: p.source }))
  };

  // Page About et guides (aperçu du 16.11.2026) : photos de photos-v3.json citées par guides.js, une fois chacune.
  const G = require("./guides.js");
  const pageIds = [...new Set([G.about.final.photo, ...G.about.commitments.map((c) => c.photo), ...G.list.map((g) => g.photo)])];
  data.pics = Object.fromEntries(await Promise.all(pageIds.map(async (id) => [id, await photo(id)])));

  // AVIF et WebP, jamais au-delà de la largeur native. Cartes plus petites que les photos du haut.
  await view.responsive([data.boats, data.activities], { widths: [400, 560, 720, 960], avif: 40, webp: 68 });
  await view.responsive([homeData.hero], { widths: [480, 640, 768, 960, 1280, 1600, 2000], avif: 45, webp: 68 });
  await view.responsive([around[1].photo, VAN], { widths: [400, 560, 720, 960], avif: 40, webp: 68 });
  await view.responsive([homeData.final, hubData.final, fourData.hero, fourData.gallery], { widths: [480, 640, 768, 960, 1280, 1600, 2000], avif: 45, webp: 68 });
  await view.responsive([Object.values(data.pics)], { widths: [480, 640, 960, 1280], avif: 45, webp: 68 });
  await view.responsive(productPages.map((x) => x.hero), { widths: [480, 640, 768, 960, 1280, 1600], avif: 45, webp: 68 });
  // Galeries : vignettes de 300 à 600 px ; la visionneuse prend la largeur native, toujours ajoutée par responsive().
  await view.responsive(productPages.map((x) => x.gallery), { widths: [480, 640, 960], avif: 45, webp: 68 });
  // Photo d'une option (carte d'option) : petite, à côté de son détail.
  await view.responsive([productPages.flatMap((x) => ((x.pick && x.pick.options) || []).map((o) => o.photo).filter(Boolean))], { widths: [400, 640], avif: 45, webp: 68 });
  await view.responsive([((fourData.page.pick || {}).options || []).map((o) => o.photo).filter(Boolean)], { widths: [400, 640], avif: 45, webp: 68 });
  return data;
};
