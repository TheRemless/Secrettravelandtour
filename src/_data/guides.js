// Page « About » et guides pratiques (aperçu demandé par Jérémy le 16.11.2026, PR en brouillon, pas pour la production).
// Registre de faits : il n'existe pas de registre propre à Secret Travel & Tour dans redaction-fr (celui de Site_Anais est
// ancien) ; les faits viennent donc des données du site, lues ici et jamais recopiées à la main :
//   site.json (licence, exploitant, délai de réponse, langues, paiement, bateaux non possédés), taxi.json (FAQ de /taxi/),
//   taxiPages.js (trajets, prix d'appel, durées), products/** (prix, âges, durées, saisons, frais de parc), rental.json,
//   songthaew.json, et l'ancien secretPagesContent.json, retiré le 18.11.2026 (sanctuaire : ni monte ni spectacle).
// Faits donnés par Jérémy le 16.11.2026 (demande de la page About) : partenaires de confiance vus tous les jours,
// seulement des entreprises éthiques, équipe locale qui réserve sur WhatsApp.
// Aucun fait non confirmé dans le texte : un marqueur [À CONFIRMER: …] ou [À VÉRIFIER] bloquerait la production (check-dist).
// Version validée par Jérémy le 17.11.2026 (seule demande : retirer la phrase sur le paiement de la page About).
// Ordre des guides : veille du 30.10.2026 (~/Desktop/Claude Plugins/veille/2026-10-30.md) ; les transferts depuis l'aéroport
// de Krabi et les sorties en bateau (4 Islands, Koh Rok, Phi Phi) sont les requêtes les plus suivies, puis « koh lanta taxi ».
const fs = require("node:fs");
const path = require("node:path");
const site = require("./site.json");
const view = require("../_includes/components/view.js");
const taxi = require("./taxi.json");
const songthaew = require("./songthaew.json");

const DATA = __dirname;
const P = (rel) => JSON.parse(fs.readFileSync(path.join(DATA, "products", rel + ".json"), "utf8"));
const thb = view.thb;
const fact = (p, label) => ((p.facts || []).find((f) => f.label === label) || {}).value || "";
const opt = (p, id) => (p.options || []).find((o) => o.id === id) || {};
const row = (o, re) => (o.prices || []).find((r) => re.test(r.label || "")) || {};
// Réponse de la FAQ de /taxi/ : une question absente fait échouer le build plutôt que d'afficher une case vide.
const faq = (q) => {
  const f = taxi.faq.find((x) => x.q === q);
  if (!f) throw new Error("guides.js : question absente de taxi.json faq : " + q);
  return f.a;
};
const lc = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : "");
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");
const UPDATED = "2026-11-16";
// Paiement d'un transfert VIP (taxi.json, FAQ de /taxi/), sans « no hidden fees » : check-dist le tolère une fois par page.
const seatsLine = () => {
  const m = faq("Is the price per person or per vehicle?").match(/seats (\d+ to \d+) people/);
  if (!m) throw new Error("guides.js : nombre de places introuvable dans taxi.json");
  return m[1] + " people, depending on luggage";
};
const payLine = () => faq("How do I pay?").replace(" and no hidden fees", "");

const routes = require("./taxiPages.js")().routes;
const route = (url) => routes.find((r) => r.url === url);
const kbv = route("/taxi/krabi-airport-koh-lanta/");
const hkt = route("/taxi/phuket-airport-koh-lanta/");

// ---------- Produits lus pour les tableaux ----------
const four = P("tours/4-islands"), rok = P("tours/koh-rok-koh-haa"), phi = P("tours/koh-phi-phi");
const shared = P("secret-transfers/shared-minivan");
const elephant = P("activities/elephant-sanctuary");
const speedboat = P("secret-transfers/speedboat-ferry");
const rental = P("rental");
// Traversées Phuket -> Koh Lanta, les mêmes que sur /tours/speedboat/.
const fromPhuket = require("../_includes/components/v4-product.js").speedboatRoutes(speedboat).routes.find((r) => r.id === "from-phuket");
if (!fromPhuket) throw new Error("guides.js : aucun départ de Phuket dans la grille des speedboats");

// Un prix de ligne publié depuis Gestion peut être « sur demande » (pas de montant) ou retiré (pas de ligne) : la phrase
// perd la partie qui le citait, un tableau dit « On request ».
const amountOf = (r) => (typeof r.amount === "number" ? thb(r.amount) : "On request");
const priced = (t) => (/THB$/.test(t || "") ? t : "");
const num = (t) => (priced(t) ? Number(t.replace(/[^\d]/g, "")) : 0);

// Prix « enfant » et gratuité d'une option, tels que la fiche les donne (libellés « Child, 4 to 11 », « Child under 4 »).
function childOf(p, optionId) {
  const o = opt(p, optionId);
  const child = (o.prices || []).find((r) => /^Child,? \d/.test(r.label || "") || /^Child \d/.test(r.label || ""));
  const free = (o.prices || []).find((r) => /under \d+/i.test(r.label || "") && r.amount === 0);
  const ages = child ? (child.label.match(/(\d+) to (\d+)/) || []) : [];
  return {
    ages: ages.length ? `${ages[1]} to ${ages[2]}` : "",
    price: child ? amountOf(child) : "",
    free: free ? "Under " + (free.label.match(/under (\d+)/i) || [])[1] : ""
  };
}
const adultOf = (p, optionId) => { const r = row(opt(p, optionId), /^(Adult|Per person)/); return r.label ? amountOf(r) : ""; };
const parkFee = (p) => fact(p, "National park fee").replace(/, not included$/, "");
// « 400 THB per adult, 200 THB per child » : les deux montants du fait « National park fee », sans les âges.
const feeShort = (p) => { const m = parkFee(p).match(/([\d,]+ THB) per adult.*?([\d,]+ THB) per child/); return m ? `${m[1]} per adult and ${m[2]} per child` : parkFee(p); };

// ---------- Page About ----------
const brand = site.brands.secret;
const langs = site.languages;
const langLine = langs.slice(0, -1).join(", ") + " and " + langs[langs.length - 1];
const about = {
  url: "/about/",
  seo: {
    title: "About Secret Travel & Tour | Local Agency on Koh Lanta",
    metaDescription: `A local team on Koh Lanta that books boat trips, activities and transfers on WhatsApp, only with partners we see every day. TAT licence ${brand.licence}.`
  },
  h1: "About Secret Travel & Tour",
  // La phrase d'ouverture : ce qui distingue Secret, en un fait (Jérémy, 16.11.2026).
  statement: "Every trip we book is run by a partner we see every day on Koh Lanta.",
  lead: "We are a local team on the island. You tell us on WhatsApp what you would like to do, and we book it with the people we know.",
  commitments: [
    {
      id: "partners",
      title: "Partners we see every day",
      text: [
        // boatsOwned: false (site.json, 04-questions-client Q18).
        "We do not own the boats. Each trip is run by a local company we work with and see every day on the island.",
        "We book your place with them and reply on WhatsApp with your pickup time."
      ],
      link: { href: "/tours/", label: "See the boat trips and activities", cta: "about_partners" },
      // Proue d'un longtail, sans nom ni numéro lisibles (four-longtail montrait le nom peint sur la coque).
      photo: "hub-final"
    },
    {
      id: "ethical",
      title: "Only ethical companies",
      text: [
        "We only work with ethical companies, for the elephants and for everything else we book.",
        // ancien secretPagesContent.json, pages.elephant-sanctuary.intro (« There is no riding and no show… »), retiré le 18.11.2026.
        "At the elephant sanctuary there is no riding and no show. You spend the time next to the animals: feeding them, walking with them and washing them."
      ],
      link: { href: "/tours/elephant-sanctuary/", label: "See the elephant sanctuary", cta: "about_ethical" },
      photo: "gal-elephant-visitor"
    },
    {
      id: "licence",
      title: "A licensed travel agency",
      text: [
        `${brand.name} is a licensed travel agency, TAT licence ${brand.licence}. It is run by ${site.operator.name}, a company registered in Thailand.`,
        "Our booking terms and the cancellation rules of each trip are published on this site."
      ],
      proof: `TAT licence ${brand.licence}`,
      links: [
        { href: "/terms/", label: "Booking terms" },
        { href: "/cancellation/", label: "Cancellation rules" }
      ],
      // Eau et récif à Koh Rok, sans bateau (le radeau portait un drapeau à logo et un panneau).
      photo: "gal-rok-turquoise-water"
    },
    {
      id: "pay",
      // Jérémy, 17.11.2026 : « pas besoin de mettre la phrase pour le paiement ». Ni qui reçoit le paiement, ni comment :
      // seulement la réservation sur WhatsApp, l'absence de paiement en ligne (site.json booking.onlinePayment false) et les
      // frais de parc national, non inclus et donnés sur chaque fiche (ancien secretPagesContent.json, parkFeeNote).
      title: "Clear prices",
      text: [
        `Every booking goes through ${site.booking.channel}. There is no online payment on this site.`,
        "National park fees are never included by any boat operator on Koh Lanta. Each trip page tells you how much, so there is no surprise on the day."
      ],
      link: { href: "/cancellation/", label: "How cancellation works", cta: "about_pay" },
      photo: "gal-rok-beach-lunch"
    }
  ],
  contact: {
    title: "Talk to the team",
    reply: `We reply ${site.replyTime.usual}.`,
    langs: `We speak ${langLine}.`,
    message: "Hello, I have a question: "
  },
  final: {
    photo: "gal-rok-palm-beach",
    title: "Tell us what you have in mind",
    text: "Your dates, who is coming and what you enjoy. We reply with the trips that fit and the price of each one.",
    message: "Hello, we are planning our days on Koh Lanta.\nOur dates: \nWho is coming: "
  }
};

// ---------- Guides ----------
const g1 = {
  slug: "krabi-airport-to-koh-lanta",
  title: "Krabi Airport to Koh Lanta: every way to get there",
  short: "Krabi Airport to Koh Lanta",
  seo: {
    title: "Krabi Airport to Koh Lanta: How to Get There | Secret Travel",
    metaDescription: `Private minivan${kbv.price ? ` from ${thb(kbv.price.thb)} per vehicle` : ""}, about 2 to 3 hours door to door, or a shared minivan. How the transfer works, the ferry and the way back.`
  },
  card: "Private or shared minivan, the ferry, the way back.",
  photo: "home-transfers",
  answer: [
    `The simplest way is a private minivan from the arrivals hall to your hotel. The drive takes ${kbv.product.route.drive}${kbv.price ? ` and costs ${lc(kbv.price.label)} per vehicle` : ""}.`,
    "A shared minivan is the other option: you share the seats with other passengers, and we give you the price on WhatsApp."
  ],
  sections: [
    {
      id: "options",
      h: "Private or shared minivan",
      blocks: [
        { table: {
          caption: "Getting from Krabi Airport to Koh Lanta",
          head: ["", "Private minivan", "Shared minivan"],
          rows: [
            ["Who travels", "Your group only", "Other passengers too"],
            ["Price", kbv.price ? `${kbv.price.label} per vehicle` : "On WhatsApp", "On WhatsApp"],
            ["Seats", seatsLine(), "Per seat"],
            ["Drive time", cap(kbv.product.route.drive), "Longer if it stops for other passengers"],
            ["At the airport", "The driver waits in the arrivals hall with a sign showing your name", "The driver may not be able to wait for you"],
            ["Run by", site.brands.vip.name, `${brand.name}, with a local transport partner`]
          ]
        } },
        { p: `The private minivan is run by <a class="link" href="/taxi/">${site.brands.vip.name}</a>, our partner for transfers. ${payLine()}` },
        // Réponse de la FAQ de /taxi/, reprise en phrase d'article (sans le « Yes, » de la réponse).
        { p: faq("Is the ferry to Koh Lanta included?").replace(/^Yes, for up to (\d+) people\. /, "The ferry to Koh Lanta is included for up to $1 people. ") }
      ]
    },
    {
      id: "how",
      h: "How the private transfer works",
      blocks: [
        { steps: [
          "Send us your flight number, your landing time, your hotel on Koh Lanta and the number of people.",
          "The team confirms the price on WhatsApp.",
          "Your driver waits in the arrivals hall with a sign showing your name, and drives you to your hotel."
        ] },
        { p: "Travelling with children? Child seats and baby seats are on request, and only if we confirm them in writing." }
      ]
    },
    {
      id: "back",
      h: "Going back to the airport",
      blocks: [
        { p: "Book the same transfer the other way: choose Koh Lanta to Krabi Airport in the form, with your hotel, your date and the time you want to leave. Keep enough time for the drive and the ferry before your flight." }
      ]
    },
    {
      id: "phuket",
      h: "Landing in Phuket instead?",
      blocks: [
        { p: `From Phuket Airport the private minivan takes ${hkt.product.route.drive}${hkt.price ? `, ${lc(hkt.price.label)} per vehicle` : ""}. Same meeting point in the arrivals hall.` }
      ]
    }
  ],
  links: [
    { href: kbv.url, label: "Krabi Airport to Koh Lanta, private minivan" },
    { href: "/transfers/", label: "Shared minivan and every transfer option" },
    { href: hkt.url, label: "Phuket Airport to Koh Lanta" }
  ],
  book: { title: "Book your airport transfer", text: "Send your flight number and your hotel. We reply with the price.", href: kbv.url, label: "See the Krabi Airport transfer", cta: "guide_route" },
  faq: [
    { q: "How long is the drive from Krabi Airport to Koh Lanta?", a: `${cap(kbv.product.route.drive)}, depending on traffic.` },
    { q: "Where does the driver meet me at Krabi Airport?", a: faq("Where does the driver meet me at the airport?") },
    { q: "Is the ferry to Koh Lanta included?", a: faq("Is the ferry to Koh Lanta included?") },
    { q: "How do I pay for the transfer?", a: payLine() }
  ],
  on: ["/transfers/"]
};

const trip = (p, optionId) => ({ adult: adultOf(p, optionId), ...childOf(p, optionId) });
const fourL = trip(four, "join-in-longtail"), fourS = trip(four, "join-in-speedboat"), rokS = trip(rok, "join-in-speedboat"), phiS = trip(phi, "join-in-speedboat");
const islandMeta = [
  priced(fourL.adult) && `4 Islands from ${fourL.adult}`,
  ...(priced(rokS.adult) && rokS.adult === phiS.adult ? [`Koh Rok and Phi Phi from ${rokS.adult}`]
    : [priced(rokS.adult) && `Koh Rok from ${rokS.adult}`, priced(phiS.adult) && `Phi Phi from ${phiS.adult}`])
].filter(Boolean).join(", ");
// « The cheapest » n'est écrit que si les trois prix sont connus et que la 4 Islands est bien la moins chère.
const fourCheapest = num(fourL.adult) > 0 && [rokS, phiS].every((t) => num(t.adult) > num(fourL.adult));
const byBoat = (parts) => parts.filter(([v]) => v).map(([v, boat]) => `${v} by ${boat}`).join(", ");
const fourChildAges = fourL.ages || fourS.ages;
const fourChild = byBoat([[fourL.price, "longtail"], [fourS.price, "speedboat"]]);
const childCell = (t) => (t.price ? `${t.price}, ages ${t.ages}` : "On request");
// Sortie partagée retirée depuis Gestion : sa colonne quitte le tableau (cols[i] va avec la colonne i + 1).
const colonnes = (cols, lignes) => lignes.map((r) => r.filter((_, i) => i === 0 || cols[i - 1].offert));
const joinIn = [
  Boolean(opt(four, "join-in-longtail").id || opt(four, "join-in-speedboat").id),
  Boolean(opt(rok, "join-in-speedboat").id),
  Boolean(opt(phi, "join-in-speedboat").id)
].map((offert) => ({ offert }));
const nJoinIn = joinIn.filter((c) => c.offert).length;
const g2 = {
  slug: "4-islands-koh-rok-or-koh-phi-phi",
  title: "Which island trip from Koh Lanta? 4 Islands, Koh Rok or Koh Phi Phi",
  short: "4 Islands, Koh Rok or Koh Phi Phi",
  seo: {
    title: "4 Islands, Koh Rok or Phi Phi? | Secret Travel & Tour",
    metaDescription: `The three island days from Koh Lanta side by side: price, children, season and park fees.${islandMeta ? ` ${islandMeta}.` : ""}`
  },
  card: "The three island days side by side: price, children, season.",
  photo: "four-gallery-islets",
  answer: [
    `All three are full days with hotel pickup, lunch and snorkelling gear.${fourCheapest ? ` The 4 Islands is the cheapest, from ${fourL.adult} by longtail, with the Emerald Cave on Koh Mook.` : ""}`,
    `Koh Rok is the snorkelling trip and only runs from ${lc(fact(rok, "Season"))}. Koh Phi Phi is the trip for Maya Bay and Pileh Lagoon.`
  ],
  sections: [
    {
      id: "compare",
      h: nJoinIn < 3 ? "The trips side by side" : "The three trips side by side",
      blocks: [
        { table: {
          caption: "Join-in island trips from Koh Lanta, prices per person",
          head: colonnes(joinIn, [["", four.name, rok.name, phi.name]])[0],
          rows: colonnes(joinIn, [
            ["What you see", four.promise, rok.promise.replace(/, mid-October to mid-May$/, ""), phi.promise],
            ["Adult, join-in", byBoat([[fourL.adult, "longtail"], [fourS.adult, "speedboat"]]) || "On request", byBoat([[rokS.adult, "speedboat"]]) || "On request", byBoat([[phiS.adult, "speedboat"]]) || "On request"],
            ["Child", fourChild ? `${fourChild}${fourChildAges ? `, ages ${fourChildAges}` : ""}` : "On request", childCell(rokS), childCell(phiS)],
            ["Under 4", ...[fourL, rokS, phiS].map((t) => (t.free ? "Free" : t.price ? "Child rate" : "On request"))],
            ["Boat", fact(four, "Boat"), fact(rok, "Boat"), fact(phi, "Boat")],
            ["Season", "Ask us for your dates", fact(rok, "Season"), "Ask us for your dates"],
            ["Hotel pickup", fact(four, "Hotel pickup"), fact(rok, "Hotel pickup"), fact(phi, "Hotel pickup")],
            ["National park fee, cash", parkFee(four), parkFee(rok), parkFee(phi)]
          ])
        } },
        { p: "Each of the three also runs as a private longtail for your group only, priced per boat on the trip page." }
      ]
    },
    {
      id: "pick",
      h: "Which one for you",
      blocks: [
        { dl: [
          ...(opt(four, "join-in-longtail").id ? [["A first island day, or a smaller budget", `The 4 Islands by longtail${priced(fourL.adult) ? `, from ${fourL.adult}` : ""}. Children under 4 go free.`]] : []),
          ["Snorkelling first", `Koh Rok and Koh Haa, from ${lc(fact(rok, "Season"))}. The crossing takes ${lc(fact(rok, "Crossing"))}. Out of season, ask us which trip runs on your dates.`],
          ["Maya Bay and the famous views", `Koh Phi Phi, ${lc(fact(phi, "Crossing"))}. Maya Bay has its own rules set by the national park, and the stop depends on the day and the season.`]
        ] }
      ]
    },
    { id: "cards", h: "The trips", blocks: [{ cards: ["4-islands", "koh-rok-koh-haa", "koh-phi-phi"] }] }
  ],
  links: [
    { href: "/tours/", label: "Every boat trip and activity" },
    { href: "/guides/koh-lanta-with-kids/", label: "Koh Lanta with kids" }
  ],
  book: { title: "Not sure which one?", text: "Send your dates and who is coming. We tell you which trip runs and fits.", wa: "Hello, which island trip would you suggest?\nOur dates: \nWho is coming: ", label: "Ask on WhatsApp" },
  faq: [
    { q: "Is the national park fee included?", a: `No. No boat operator on Koh Lanta includes it. You pay it in cash to the ranger on the island: ${feeShort(four)} on the 4 Islands, ${feeShort(rok)} at Koh Rok and Koh Haa, ${feeShort(phi)} at Koh Phi Phi. Children under 4 do not pay at Koh Rok and on the 4 Islands.` },
    { q: "Which island trip is open all year?", a: `Koh Rok runs from ${lc(fact(rok, "Season"))}. For the 4 Islands and Koh Phi Phi, send us your dates and we tell you what runs.` }
  ],
  on: ["/tours/4-islands/", "/tours/koh-rok-koh-haa/", "/tours/koh-phi-phi/"]
};

const lantaFrom = routes.filter((r) => /Koh Lanta/.test(r.name) && r.price && !r.price.approx).map((r) => r.price.thb);
const g3 = {
  slug: "getting-around-koh-lanta",
  title: "Getting around Koh Lanta: songthaew taxi and private minivan",
  short: "Getting around Koh Lanta",
  seo: {
    title: "Getting Around Koh Lanta | Secret Travel & Tour",
    metaDescription: `How to get around Koh Lanta: songthaew taxis, scooter and car rental from ${thb(rental.price.from)} per 24 hours, and private minivans to leave the island.`
  },
  card: "Songthaew taxis on the island, minivans off the island.",
  photo: "home-transfers",
  answer: [
    `On the island the taxis are songthaews: pickup trucks with two benches in the back, booked for your group only.`,
    "To leave the island, for an airport or another town, you take a private minivan."
  ],
  sections: [
    {
      id: "options",
      h: "Your options at a glance",
      blocks: [
        { table: {
          caption: "Getting around Koh Lanta",
          head: ["", "Price", "Book"],
          rows: [
            ["Songthaew taxi, your group only", "On WhatsApp", '<a class="link" href="/taxi/songthaew/">Songthaew taxis</a>'],
            ["Scooter or car rental, you drive", "From " + thb(rental.price.from) + " per 24 hours", '<a class="link" href="/tours/rental/">Scooter and car rental</a>'],
            ["Private minivan, airports and other towns", lantaFrom.length ? "From " + thb(Math.min(...lantaFrom)) + " per vehicle" : "On WhatsApp", '<a class="link" href="/taxi/">Private transfers</a>']
          ]
        } }
      ]
    },
    {
      id: "songthaew",
      h: "What is a songthaew?",
      blocks: [
        { p: songthaew.sections[0].p[0] + " " + songthaew.sections[0].p[1] },
        { p: "Use one for a hotel transfer on Koh Lanta, a beach, a restaurant or the pier. Or book it to see the island: a half day, a full day, or by the hour with the stops you choose." }
      ]
    },
    {
      id: "leave",
      h: "Leaving the island",
      blocks: [
        { p: `Outside Koh Lanta we always book a private minivan. Krabi Airport is ${kbv.product.route.drive} away${kbv.price ? `, ${lc(kbv.price.label)} per vehicle` : ""}. The speedboats from Sala Dan pier go to ${fact(speedboat, "Destinations").split("; ")[0].split(", ").slice(0, 4).join(", ")} and more islands.` }
      ]
    }
  ],
  links: [
    { href: "/taxi/songthaew/", label: "Songthaew taxis on Koh Lanta" },
    { href: "/tours/speedboat/", label: "Speedboat timetable" },
    { href: "/guides/krabi-airport-to-koh-lanta/", label: "Krabi Airport to Koh Lanta" }
  ],
  book: { title: "Need a ride?", text: "Tell us where you are staying and what you need. We reply with the price.", wa: "Hello, I need to get around Koh Lanta.\nWhere we stay: \nWhat we need: ", label: "Ask on WhatsApp" },
  updated: "2026-12-14",
  on: ["/transfers/"]
};

// Enfants : une ligne par sortie, prix et âges lus dans l'option la moins chère qui a un tarif enfant.
const kidRow = (p, optionId, extra = "") => {
  const c = childOf(p, optionId);
  // Option retirée depuis Gestion : la sortie quitte le tableau.
  if (!opt(p, optionId).id) return null;
  return { slug: p.slug, name: p.name, url: p.url, adult: adultOf(p, optionId) || "On request", child: c.price || "On request", ages: c.ages, free: c.free, extra };
};
const atv = P("activities/atv"), batik = P("activities/batik"), cooking = P("activities/cooking-class");
const mangroves = P("tours/mangroves"), kayak = P("activities/mangrove-kayaking"), sunrise = P("tours/sunrise-raft"), kart = P("activities/go-kart");
const atvPass = row(opt(atv, "track-30-min"), /^Child passenger/);
// Radeau au lever du soleil (grille du 27.11.2026) : un prix par radeau selon la taille du groupe ; dès 3 ans, chaque enfant compte comme une personne, les moins de 3 ans sont gratuits.
const raftTiers = (opt(sunrise, "raft-sunrise").prices || []).filter((r) => r.group && typeof r.amount === "number");
const raftLow = raftTiers[0], raftTop = raftTiers[raftTiers.length - 1];
const raftFor = (r) => thb(r.amount) + " for " + r.group.min + " to " + r.group.max;
const raftPrice = !raftLow ? "On request" : raftFor(raftLow) + " people" + (raftTop === raftLow ? "" : ", up to " + raftFor(raftTop));
const kids = [
  kidRow(four, "join-in-longtail", "Full day, lunch on the beach"),
  kidRow(mangroves, "longtail-half-day", "Half day"),
  kidRow(kayak, "mangrove-kayak-half-day", "Half day"),
  kidRow(elephant, "programme-a", cap(fact(elephant, "Children").replace(/^4–10 child rate, under 4 free, /, ""))),
  kidRow(batik, "morning-or-afternoon", "Your canvas comes back the next day"),
  { slug: "sunrise-raft", name: sunrise.name, url: sunrise.url, adult: raftPrice, child: "Counts as one person from age 3", ages: "3 and over", free: "", extra: "Private raft, one price for the whole raft. Children under 3 are free. From age 3, each child counts as one person." },
  opt(atv, "track-30-min").id ? { slug: "atv", name: atv.name, url: atv.url, adult: adultOf(atv, "track-30-min") || "On request", child: typeof atvPass.amount === "number" ? thb(atvPass.amount) + " as a passenger" : "On request", ages: "3 to 12", free: "", extra: fact(atv, "Ages") } : null
].filter(Boolean);
const kartDouble = row(opt(kart, "10-minutes"), /^Small double/);
const snorkel = (() => {
  const o = opt(P("activities/scuba-diving"), "snorkelling-on-dive-boat");
  if (!o.id) return null;
  const c = row(o, /^Child, \d/), n = row(o, /^Nanny/);
  const children = typeof c.amount === "number" ? `Children from ${(c.label.match(/(\d+ to \d+)/) || [])[1]} pay ${thb(c.amount)}, under 5 come free` : "Children under 5 come free";
  return children + (typeof n.amount === "number" ? `, and a nanny can stay on board for ${thb(n.amount)}.` : ".");
})();
const g4 = {
  slug: "koh-lanta-with-kids",
  title: "Koh Lanta with kids: trips that work for families",
  short: "Koh Lanta with kids",
  seo: {
    title: "Koh Lanta with Kids: Child Prices | Secret Travel & Tour",
    metaDescription: `Boat trips and activities on Koh Lanta with child prices and ages: 4 Islands, mangroves, elephant sanctuary, batik, rafts. Children under 4 often go free.`
  },
  card: "Child prices and ages for each trip, and what to know before you go.",
  photo: "gal-kart-double-teal",
  answer: [
    "Most of our trips have a child rate, usually from about 4 to 10 or 11 years old, and on many of them children under 4 go free. The ages change from one company to the next, so each trip page gives its own.",
    "The mangroves and mangrove kayaking take half a day, and batik is a morning or an afternoon course."
  ],
  sections: [
    {
      id: "prices",
      h: "Child prices, trip by trip",
      blocks: [
        { table: {
          caption: "Child rates from the trip pages, per person unless stated",
          byRow: true,
          head: ["Trip", "Adult", "Child", "Ages", "Note"],
          rows: kids.map((k) => [`<a class="link" href="${k.url}">${k.name}</a>`, k.adult, k.child, [k.ages, k.free && `${lc(k.free)} free`].filter(Boolean).join(", "), k.extra])
        } },
        { p: "National park fees on the island trips also have a child rate, paid in cash on the island. Each trip page lists them." }
      ]
    },
    {
      id: "more",
      h: "Other ideas with children",
      blocks: [
        { dl: [
          [cooking.name, fact(cooking, "Children") + "."],
          [kart.name, "Double-seat karts take an adult and a child side by side" + (typeof kartDouble.amount === "number" ? ", " + thb(kartDouble.amount) + " for 10 minutes." : ".")],
          ...(snorkel ? [["Snorkelling on the dive boat", snorkel]] : [])
        ] }
      ]
    },
    {
      id: "before",
      h: "Before you book",
      blocks: [
        { list: [
          "Tell us the age of each child when you book. The child rate depends on it.",
          "Child seats and baby seats for transfers are on request, and only if we confirm them in writing.",
          "On the ATV, children drive from 5 and ride as passengers from 3. On the ATV and kayak ride, they drive from 6 and ride as passengers from 4."
        ] }
      ]
    },
    { id: "cards", h: "Trips families book", blocks: [{ cards: ["4-islands", "mangroves", "elephant-sanctuary", "batik"] }] }
  ],
  links: [
    { href: "/tours/", label: "Every boat trip and activity" },
    { href: "/guides/4-islands-koh-rok-or-koh-phi-phi/", label: "4 Islands, Koh Rok or Koh Phi Phi" }
  ],
  book: { title: "Planning days with children?", text: "Send their ages and your dates. We suggest the trips that fit.", wa: "Hello, we are coming with children.\nTheir ages: \nOur dates: ", label: "Ask on WhatsApp" },
  faq: [
    { q: "Do children under 4 pay on the boat trips?", a: "On the 4 Islands, Koh Rok and Koh Phi Phi join-in trips, children under 4 go free. Each trip page gives its own ages." },
    { q: "Can young children come on the ATV?", a: (atv.beforeYouBook && atv.beforeYouBook.children) || fact(atv, "Ages") }
  ],
  on: ["/tours/elephant-sanctuary/", "/tours/mangroves/", "/tours/mangrove-kayaking/", "/tours/batik/", "/tours/atv/", "/tours/go-kart/", "/tours/cooking-class/", "/tours/sunrise-raft/", "/tours/4-islands/"]
};

// Bateaux privés (14.12.2026) : un tableau de toutes les sorties où le bateau ou le radeau est pour le groupe seul.
const around = P("tours/around-koh-lanta"), talabeng = P("tours/sunset-longtail-half-day"), plankton = P("tours/sunset-plankton-kayak");
const fishing = P("tours/fishing-trip"), dinner = P("tours/sunset-dinner-raft");
// Prix d'appel retiré ou sur demande depuis Gestion : le tableau dit « On WhatsApp », les phrases se passent du montant.
const from = (p) => (p.price ? `From ${thb(p.price.from)} ${p.price.unit}` : "On WhatsApp");
const aMontant = (p, avant) => (p.price ? `${avant}${thb(p.price.from)}` : "");
// Phrases du guide des bateaux privés quand un seul des deux montants cités reste connu.
const privesSeuls = [
  around.price && `A private longtail around Koh Lanta costs from ${thb(around.price.from)} for 1 to 4 people.`,
  fishing.price && `A private raft costs from ${thb(fishing.price.from)}.`
].filter(Boolean);
const tripLink = (p, label) => `<a class="link" href="${p.url}">${label || p.displayName || p.name}</a>`;
const speedNote = opt(four, "private-speedboat").note.match(/takes up to (\d+) passengers/);
if (!speedNote) throw new Error("guides.js : capacité du speedboat privé introuvable");
const g5 = {
  slug: "private-boat-tour-koh-lanta",
  title: "Private boat tours on Koh Lanta: longtail, speedboat and raft",
  short: "Private boat tours",
  seo: {
    title: "Koh Lanta Private Boat Tours: Prices | Secret Travel",
    metaDescription: ["Private longtail, speedboat or raft on Koh Lanta, for your group only.",
      fishing.price && around.price ? `Rafts from ${thb(fishing.price.from)}, a longtail around the island ${thb(around.price.from)} per boat.`
        : fishing.price || around.price ? `${fishing.price ? aMontant(fishing, "Rafts from ") : aMontant(around, "A longtail around the island from ")} per boat.` : "Ask us for the price on WhatsApp."].join(" ")
  },
  card: "A longtail, a speedboat or a raft for your group only, with prices.",
  photo: "gal-rok-longtail-bow",
  updated: "2026-12-14",
  answer: [
    "On Koh Lanta you can have a boat to yourself: a wooden longtail, a speedboat or a wooden raft.",
    around.price && fishing.price
      ? `A private longtail around Koh Lanta costs from ${thb(around.price.from)} for 1 to 4 people, and a private raft from ${thb(fishing.price.from)}. The island days by private boat are priced on WhatsApp.`
      : [...(privesSeuls.length ? privesSeuls : ["We give you the price on WhatsApp for your date and group."]), "The island days by private boat are priced on WhatsApp."].join(" ")
  ],
  sections: [
    {
      id: "prices",
      h: "Private trips and prices",
      blocks: [
        { table: {
          caption: "Private boat and raft trips from Koh Lanta",
          byRow: true,
          head: ["Trip", "Boat", "Price"],
          rows: [
            [tripLink(around), "Longtail, full day", from(around)],
            [tripLink(talabeng), "Longtail, afternoon and sunset", from(talabeng)],
            [tripLink(plankton), "Longtail, sunset and night kayak", from(plankton)],
            [tripLink(sunrise), "Wooden raft, sunrise", from(sunrise)],
            [tripLink(dinner), "Wooden raft, sunset", from(dinner)],
            [tripLink(fishing), "Wooden raft, fishing", from(fishing)],
            [tripLink(four), "Longtail or speedboat, full day", "On WhatsApp"],
            [tripLink(rok), `Longtail or speedboat, ${lc(fact(rok, "Season"))}`, "On WhatsApp"],
            [tripLink(phi), "Longtail or speedboat, full day", "On WhatsApp"]
          ]
        } },
        { p: "National park fees on the island trips are not included. You pay them in cash on the island." }
      ]
    },
    {
      id: "boats",
      h: "Longtail, speedboat or raft",
      blocks: [
        { dl: [
          ["Longtail", "The wooden boat of the Andaman coast, the whole boat for your group. On the island days you choose the order of the stops."],
          ["Speedboat", `You choose the departure time, back by 16:00 at the latest. It takes up to ${speedNote[1]} passengers plus the crew.`],
          ["Raft", "A wooden raft for your group only, in the calm water of the mangrove and Ao Lanta, for sunrise, dinner or fishing."]
        ] }
      ]
    },
    { id: "cards", h: "Three to start with", blocks: [{ cards: ["4-islands", "koh-rok-koh-haa", "koh-phi-phi"] }] }
  ],
  links: [
    { href: "/tours/", label: "Every boat trip and activity" },
    { href: "/guides/4-islands-koh-rok-or-koh-phi-phi/", label: "4 Islands, Koh Rok or Koh Phi Phi" }
  ],
  book: { title: "Which boat for your group?", text: "Send your date, your group and what you would like to see. We reply with the price.", wa: "Hello, we would like a private boat.\nOur date: \nWho is coming: \nWhat we would like to see: ", label: "Ask on WhatsApp" },
  faq: [
    { q: "How much is a private boat tour on Koh Lanta?", a: [
      fishing.price ? `A private raft starts at ${thb(fishing.price.from)}.` : "",
      around.price ? `A private longtail around Koh Lanta starts at ${thb(around.price.from)} for 1 to 4 people.` : "",
      "Island days by private longtail or speedboat are priced on WhatsApp for your date and group."
    ].filter(Boolean).join(" ") },
    { q: "Is the national park fee included?", a: "No. No boat operator on Koh Lanta includes it. You pay it in cash on the island." },
    { q: "Can we go to Koh Rok by private longtail?", a: `Yes, as a private trip only, from ${lc(fact(rok, "Season"))}.` }
  ],
  on: ["/tours/around-koh-lanta/", "/tours/sunset-longtail-half-day/", "/tours/fishing-trip/", "/tours/sunset-plankton-kayak/"]
};

const hm = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const crossings = fromPhuket.deps.map((d) => hm(d.arrives) - hm(d.time));
if (crossings.some((m) => m !== 90)) throw new Error("guides.js : la durée Phuket -> Koh Lanta n'est plus de 1 h 30 partout");
const g6 = {
  slug: "phuket-to-koh-lanta",
  title: "Phuket to Koh Lanta: speedboat or private minivan",
  short: "Phuket to Koh Lanta",
  seo: {
    title: "Phuket to Koh Lanta: Speedboat and Minivan | Secret Travel",
    metaDescription: `Speedboat from Phuket to Koh Lanta in about 1 hr 30 min, with departure times, or a private minivan from Phuket Airport${hkt.price ? ` from ${thb(hkt.price.thb)} per vehicle` : ""}.`
  },
  card: "Speedboat times, or a private minivan from the airport.",
  photo: "home-final",
  updated: "2026-12-14",
  answer: [
    `There are two good ways: a speedboat from Phuket, about 1 hr 30 min, or a private minivan from Phuket Airport to your hotel, ${hkt.product.route.drive}.`,
    hkt.price ? `The speedboat fare is given on WhatsApp. The minivan costs ${lc(hkt.price.label)} per vehicle.` : "The speedboat fare and the minivan price are given on WhatsApp."
  ],
  sections: [
    {
      id: "boat",
      h: "By speedboat",
      blocks: [
        { table: {
          caption: "Speedboats from Phuket to Koh Lanta, 2026-2027 season",
          head: ["", "Arrives on Koh Lanta"],
          rows: fromPhuket.deps.map((d) => [`Leaves ${d.time}${d.season ? `, ${d.season} only` : ""}`, d.arrives])
        } },
        { p: `Most boats run from mid-October to the end of April or May. Send us your date and we tell you which ones sail. Check-in is ${lc(speedboat.timetable.checkIn.default)}.` }
      ]
    },
    {
      id: "van",
      h: "By private minivan",
      blocks: [
        { p: `The minivan picks you up in the arrivals hall of Phuket Airport and drives you to your hotel, ${hkt.product.route.drive} door to door${hkt.price ? `, ${lc(hkt.price.label)} per vehicle` : ""}.` },
        { p: faq("Is the ferry to Koh Lanta included?").replace(/^Yes, for up to (\d+) people\. /, "The ferry to Koh Lanta is included for up to $1 people. ") }
      ]
    },
    {
      id: "pick",
      h: "Which one to take",
      blocks: [
        { dl: [
          ["You land at Phuket Airport with luggage", "The minivan: one ride, from the arrivals hall to your hotel."],
          ["You are already near Rassada pier in high season", "The speedboat: less time on the road, and the sea view."]
        ] }
      ]
    }
  ],
  links: [
    { href: hkt.url, label: "Phuket Airport to Koh Lanta, private minivan" },
    { href: "/tours/speedboat/", label: "Full speedboat timetable" },
    { href: "/guides/krabi-airport-to-koh-lanta/", label: "Krabi Airport to Koh Lanta" }
  ],
  book: { title: "Coming from Phuket?", text: "Send your date, your arrival time and your hotel. We reply with the price.", href: "/tours/speedboat/", label: "Book a speedboat", cta: "guide_route" },
  faq: [
    { q: "How long does it take from Phuket to Koh Lanta?", a: `About 1 hr 30 min by speedboat from Phuket, and ${hkt.product.route.drive} by private minivan from Phuket Airport.` },
    { q: "Is there a speedboat from Phuket to Koh Lanta all year?", a: "Most boats run from mid-October to the end of April or May. Send us your date and we tell you which ones sail." },
    { q: "What does the private minivan cost?", a: hkt.price ? `${cap(lc(hkt.price.label))} per vehicle from Phuket Airport.` : "We give you the price on WhatsApp." }
  ],
  on: ["/transfers/"]
};

// Temps de lecture : 200 mots par minute, texte visible seulement (balises retirées).
function words(g) {
  const parts = [g.title, ...g.answer];
  g.sections.forEach((s) => {
    parts.push(s.h);
    s.blocks.forEach((b) => {
      if (b.p) parts.push(b.p);
      if (b.table) b.table.rows.forEach((r) => parts.push(r.join(" ")));
      (b.steps || b.list || []).forEach((x) => parts.push(x));
      (b.dl || []).forEach((x) => parts.push(x.join(" ")));
    });
  });
  (g.faq || []).forEach((f) => parts.push(f.q, f.a));
  return parts.join(" ").replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
}

// Plus aucune sortie partagée : le tableau n'a plus rien à comparer.
if (!nJoinIn) g2.sections = g2.sections.filter((x) => x.id !== "compare");

const list = [g1, g2, g3, g4, g5, g6].map((g) => ({
  ...g,
  url: `/guides/${g.slug}/`,
  updated: g.updated || UPDATED,
  updatedLabel: new Date((g.updated || UPDATED) + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }),
  minutes: Math.max(2, Math.round(words(g) / 200))
}));

// « Good to know » : sur chaque fiche, un ou deux guides qui la citent (ordre de la liste).
const byPage = {};
list.forEach((g) => g.on.forEach((u) => { (byPage[u] = byPage[u] || []).push({ url: g.url, title: g.short, card: g.card, minutes: g.minutes }); }));
Object.keys(byPage).forEach((u) => { byPage[u] = byPage[u].slice(0, 2); });

// JSON-LD (components/schema.js) : image de l'article = sa photo d'origine (photos-v3.json).
const schema = require("../_includes/components/schema.js");
const PHOTOS = JSON.parse(fs.readFileSync(path.join(DATA, "photos-v3.json"), "utf8")).photos;
const imageOf = (id) => { const ph = PHOTOS.find((x) => x.id === id); return ph ? "/images/" + ph.file : ""; };
const hub = {
  url: "/guides/",
  seo: { title: "Koh Lanta Travel Guides | Secret Travel & Tour", metaDescription: "Answers to the questions travellers ask us about Koh Lanta: getting here from Krabi Airport, which island trip, getting around, and trips with kids." },
  h1: "Koh Lanta guides",
  lead: "Answers to the questions travellers send us on WhatsApp, with the prices from our trip pages."
};
const jsonLd = {
  about: schema.about(site, about),
  hub: schema.guidesHub(site, hub, list),
  guides: Object.fromEntries(list.map((g) => [g.slug, schema.guide(site, g, imageOf(g.photo))]))
};

module.exports = {
  testables: { colonnes },
  about,
  jsonLd,
  hub,
  list,
  byPage,
  // Prochains guides, dans l'ordre de la veille (rapport) : pas encore écrits.
  next: []
};
