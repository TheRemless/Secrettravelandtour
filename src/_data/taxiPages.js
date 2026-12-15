// Les pages trajet de VIP Taxi Lanta et le hub /taxi/, sur un seul gabarit (refonte taxi v1, 10.11.2026).
// Source des faits : products/taxi/*.json (10 fiches) et products/taxi/southern-thailand.json (7 trajets regroupés),
// dans l'ordre et avec les régions de taxiRoutes.json. Une donnée absente reste absente : pas de durée inventée.
const fs = require("node:fs");
const path = require("node:path");
const view = require("../_includes/components/view.js");
const site = require("./site.json");
const legacy = require("./taxiRoutes.json");

const DIR = path.join(__dirname, "products", "taxi");
const read = (id) => JSON.parse(fs.readFileSync(path.join(DIR, id + ".json"), "utf8"));
const south = read("southern-thailand");

// Jérémy, 10.11.2026 : à l'aéroport, le chauffeur attend aux arrivées avec une pancarte au nom du client.
const MEET = { title: "Met at arrivals", text: "For an airport pickup, your driver waits in the arrivals hall with a sign showing your name." };
// Jérémy, 10 et 11.11.2026 : le ferry de Koh Lanta est offert jusqu'à 4 personnes, au-delà 60 THB par personne.
const FERRY = { title: "Ferry included", text: "VIP Taxi Lanta pays the ferry to and from Koh Lanta for up to 4 people. From the 5th person, it is 60\u00a0THB each." };

// Prix d'appel de la grille VIP Taxi Lanta, par véhicule (Jérémy, 10.11.2026) : « From 2,300 THB », ou « About 5,000 THB » si la grille dit « environ ».
function priceOf(p) {
  const f = p.priceFrom;
  if (!f || !f.thb) return null;
  const amount = `${f.thb.toLocaleString("en-US")}\u00a0THB`;
  return { thb: f.thb, approx: Boolean(f.approx), label: `${f.approx ? "About" : "From"} ${amount}` };
}

// Jérémy, 11.11.2026 : sur toutes les pages trajet, on dessert toute la zone, avec parfois un supplément.
// La question nomme la ville ou l'île du trajet (pas l'aéroport ni le quai).
const area = (from, to) => {
  const place = /Airport|Pier/.test(to) ? from : to;
  return { q: `Do you cover every part of ${place}?`, a: "Yes. Some areas may cost extra. The team tells you when it replies with the price." };
};

// « Read also » : le guide et l'excursion qui répondent à la suite de la recherche, sur les trajets concernés (audit SEO du 15.12.2026).
const DAY_TRIP = { url: "/taxi/koh-lanta-krabi-day-trip/", text: "Private day trip from Koh Lanta to Krabi" };
const READ = {
  "krabi-airport-koh-lanta": [{ url: "/guides/krabi-airport-to-koh-lanta/", text: "Krabi Airport to Koh Lanta: every way to get there" }, DAY_TRIP],
  "phuket-airport-koh-lanta": [{ url: "/guides/phuket-to-koh-lanta/", text: "Phuket to Koh Lanta: speedboat or private minivan" }],
  "koh-lanta-krabi-town": [DAY_TRIP],
  "koh-lanta-ao-nang": [DAY_TRIP]
};

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

// Un trajet regroupé dans southern-thailand.json prend la forme d'une fiche produit.
function fromSouth(r) {
  const text = `${r.lead} ${(r.seo || {}).metaDescription || ""}`;
  return {
    slug: r.id,
    url: `/taxi/${r.id}/`,
    brand: "vip",
    template: "route",
    name: `${r.from} to ${r.to}`,
    seo: r.seo,
    h1: r.h1,
    lead: r.lead,
    route: {
      from: r.from,
      to: r.to,
      code: r.code || undefined,
      bothDirections: /both directions|or the other way|either direction/i.test(text),
      drive: r.drive || undefined,
      points: r.points || [],
      region: r.region
    },
    facts: r.drive ? [{ label: "Drive time", value: cap(r.drive) }] : [],
    priceOnRequest: true,
    faq: r.faq || [],
    body: r.body || [],
    photos: [],
    schema: { type: "TaxiService", serviceType: "Private minivan transfer", areaServed: [r.from, r.to] },
    priceFrom: r.priceFrom
  };
}

function product(id) {
  if (fs.existsSync(path.join(DIR, id + ".json"))) {
    const p = read(id);
    return { ...p, body: (p.legacyText || {}).body || [] };
  }
  const r = (south.routes || []).find((x) => x.id === id);
  if (!r) throw new Error(`[taxiPages] trajet introuvable : ${id}`);
  return fromSouth(r);
}

module.exports = function () {
  const schema = require("../_includes/components/schema.js");
  const ids = legacy.routes.map((r) => r.id);
  const regionOf = {};
  (legacy.regions || []).forEach((g) => g.routes.forEach((id) => { regionOf[id] = g.name; }));

  const routes = ids.map((id) => {
    const p = product(id);
    const r = p.route || {};
    const price = priceOf(p);
    // La FAQ visible et le FAQPage du JSON-LD ont les mêmes questions.
    // Le trajet inverse, écrit tel qu'on le cherche (« Khao Lak to Koh Lanta », Search Console du 14.12.2026).
    const own = p.faq || [];
    const back = r.bothDirections && !own.some((f) => /\bback\b/i.test(f.q))
      ? [{ q: `Do you also drive from ${r.to} to ${r.from}?`, a: `Yes. The same private minivan runs from ${r.to} to ${r.from}. Choose the direction in the booking form.` }]
      : [];
    const faq = back.concat(own, [area(r.from, r.to)]);
    // La méta dit le prix d'appel quand la grille en donne un.
    const seo = price && p.seo ? { ...p.seo, metaDescription: p.seo.metaDescription.replace("Price on WhatsApp.", `${price.label.replace(/\u00a0/g, " ")} per vehicle.`) } : p.seo;
    return {
      id,
      product: p,
      url: p.url,
      name: p.name,
      seo,
      price,
      h1: p.h1,
      lead: p.lead,
      body: p.body,
      read: READ[id] || [],
      from: r.from,
      to: r.to,
      code: r.code || "",
      both: Boolean(r.bothDirections),
      // « 1 hr 30 min » d'un seul tenant (espaces insécables), sinon la ligne se coupe au milieu.
      drive: (r.drive || "").replace(/(\d+) hr (\d+) min/g, "$1\u00a0hr\u00a0$2\u00a0min"),
      points: r.points || [],
      // Prix propre à chaque point de prise en charge ou de dépose quand ils diffèrent (Jérémy, 11.11.2026) : chacun son prix.
      pricePoints: (p.pricePoints || []).map((x) => ({ label: x.label, thb: x.thb, url: x.url || "", text: `From ${x.thb.toLocaleString("en-US")}\u00a0THB` })),
      region: regionOf[id] || r.region || "",
      // Le titre se compose du trajet et de la suite du h1 (« by private minivan »).
      h1Tail: p.h1.startsWith(`${r.from} to ${r.to}`) ? p.h1.slice(`${r.from} to ${r.to}`.length).replace(/^[,\s]+/, "") : null,
      faq,
      how: (legacy.common.how || []).concat(/Airport/.test(`${r.from} ${r.to}`) ? [MEET] : [], /Koh Lanta/.test(`${r.from} ${r.to}`) ? [FERRY] : []),
      booking: view.bookingRoute(p, site, price ? { priceNote: `${price.label.replace(/\u00a0/g, " ")} per vehicle` } : {}),
      fallback: view.fallbackText(p, site),
      jsonLd: schema.route({ ...p, faq }, site)
    };
  });
  const byId = Object.fromEntries(routes.map((r) => [r.id, r]));
  // Autres trajets de la même région, dans l'ordre des régions.
  routes.forEach((r) => {
    const g = (legacy.regions || []).find((x) => x.routes.includes(r.id));
    r.others = g ? g.routes.filter((id) => id !== r.id).map((id) => byId[id]).filter(Boolean).map((o) => ({ url: o.url, from: o.from, to: o.to, drive: o.drive, price: o.price })) : [];
  });
  const regions = (legacy.regions || []).map((g) => ({ name: g.name, intro: g.intro, routes: g.routes.map((id) => byId[id]).filter(Boolean) }));

  // Aller-retour depuis le point de prise en charge (Jérémy, 16.11.2026) : le chauffeur emmène le groupe où il veut, ou fait le tour,
  // puis le ramène au même endroit. Prix au cas par cas selon le programme et la durée, jamais affiché ni mis dans le JSON-LD.
  // Seulement sur les feuilles à Pickup et Drop-off libres (hub et songthaew) ; pas sur les pages trajet (elles vendent un A vers B),
  // ni sur le minivan partagé (autres passagers, le chauffeur ne peut pas attendre), ni sur l'excursion à Krabi (ses propres stops).
  // Message WhatsApp : format commun avec Gestion, écrit par booking.js (buildMessage, isRound).
  const ROUND = {
    roundTrip: true,
    roundHint: "Your hotel or address. The driver brings you back here at the end.",
    planHint: "Somewhere to go, or a drive around the island with a few stops. Write it in your own words.",
    roundNote: "There is no set price for a round trip. It depends on your plan and how long it takes. The team replies on WhatsApp with the price."
  };
  // Repli sans JavaScript des liens « round trip » : le message WhatsApp a déjà la forme de l'aller-retour, à compléter.
  const roundFallback = (vehicle) => ["Round trip, back to the pickup place", "Pickup: ", "Plan: ", "Time needed: "]
    .concat(vehicle ? [`Vehicle: ${vehicle}`] : [], ["Date: ", "Pickup time: ", "Guests: ", "Name: "]).join("\n");

  // Feuille du hub : From et To libres (aucun trajet imposé).
  const hubBooking = {
    ...ROUND,
    dayTripUrl: require("./krabiDayTrip.json").url,
    variant: "taxi",
    brand: site.brands.vip.name,
    product: "Private transfer",
    kicker: "Request a transfer",
    productId: "taxi-hub",
    page: site.url.replace(/^https?:\/\//, "") + "/taxi/",
    whatsapp: site.whatsapp.number,
    from: "",
    to: ""
  };

  // Feuille de la page songthaew : sa propre demande et son propre brouillon, le véhicule écrit dans le message.
  // Vendu par Secret Travel & Tour (14.12.2026) : la demande arrive chez Secret dans Gestion, pas chez Taxi.
  const songthaewBooking = {
    ...hubBooking,
    brand: site.brands.secret.name,
    // Le songthaew roule sur Koh Lanta : pas de renvoi vers l'excursion en minivan à Krabi.
    dayTripUrl: "",
    product: "Songthaew",
    // Sur Koh Lanta seulement : ni ville ni aéroport dans l'aide des champs.
    endsHint: "Your hotel, address or the pier on Koh Lanta.",
    kicker: "Request a songthaew",
    productId: "taxi-songthaew",
    vehicle: "songthaew",
    page: site.url.replace(/^https?:\/\//, "") + "/taxi/songthaew/"
  };

  // Excursion privée d'une journée vers Krabi (12.11.2026) : une page propre, pas un trajet de A à B ; sa demande WhatsApp
  // demande les stops voulus. Données : krabiDayTrip.json. JSON-LD : TaxiService avec le prix « from ».
  const dt = require("./krabiDayTrip.json");
  const dtPrice = `From ${dt.priceFrom.thb.toLocaleString("en-US")}\u00a0THB`;
  const dayTrip = {
    ...dt,
    price: { thb: dt.priceFrom.thb, label: dtPrice },
    // Feuille de réservation comme les trajets, avec le nombre de stops et leur nom (Jérémy, 12.11.2026) :
    // le premier message suffit pour calculer le prix. Retour à l'hôtel du départ, pas de bagages.
    booking: {
      variant: "taxi",
      dayTrip: true,
      brand: site.brands.vip.name,
      product: "Day trip to Krabi",
      kicker: "Request a day trip",
      productId: `taxi-${dt.slug}`,
      from: "Koh Lanta",
      to: "Krabi",
      stops: dt.stops,
      priceNote: `${dtPrice.replace(/\u00a0/g, " ")} per vehicle, depending on stops and hours`,
      page: site.url.replace(/^https?:\/\//, "") + dt.url,
      whatsapp: site.whatsapp.number
    },
    jsonLd: schema.route({
      slug: dt.slug, url: dt.url, brand: "vip", template: "route", name: dt.name, h1: dt.h1, lead: dt.lead,
      route: { from: "Koh Lanta", to: "Krabi" },
      faq: dt.faq,
      priceFrom: dt.priceFrom,
      schema: { type: "TaxiService", serviceType: "Private day trip with a driver", areaServed: ["Koh Lanta", "Krabi"] }
    }, site)
  };

  return {
    routes,
    // Prix d'appel le plus bas vers ou depuis Koh Lanta, pour la barre du bas du hub (audit UX du 15.12.2026) :
    // le plus bas de toute la grille (Krabi Airport à Ao Nang) ne concerne pas l'île.
    lowestPrice: routes.filter((r) => /^Koh Lanta$/.test(r.from) || /^Koh Lanta$/.test(r.to)).map((r) => r.price).filter(Boolean).sort((a, b) => a.thb - b.thb)[0] || null,
    byId,
    dayTrip,
    songthaewBooking,
    roundFallback: { hub: roundFallback(""), songthaew: roundFallback("songthaew") },
    regions,
    further: legacy.further,
    commonFaq: (legacy.common || {}).faq || [],
    how: (legacy.common || {}).how || [],
    // Faits repris tels quels par le bloc taxi de l'accueil (v4data.js).
    meet: MEET,
    ferry: FERRY,
    hubBooking,
    rating: view.rating(site.brands.vip.rating),
    contact: view.contact(site)
  };
};
