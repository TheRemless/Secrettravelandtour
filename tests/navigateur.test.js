// Le site dans un vrai navigateur (15.12.2026, audit technique) : les gestes d'un visiteur, le bandeau de Gestion
// et le script principal en échec. Lancer `npm run build` avant (le test sert _site/). Aucun envoi : rien ne sort.
const test = require("node:test");
const assert = require("node:assert/strict");
const { chromePath, launch, sleep } = require("./outils/navigateur.js");

const skip = !chromePath() && !process.env.CI && "Chrome introuvable sur cette machine";
if (process.env.CI && !chromePath()) throw new Error("Chrome introuvable sur la machine d'intégration continue : le test du site dans un navigateur ne peut pas tourner");
let browser;
test.before(async () => { if (!skip) browser = await launch(); });
test.after(async () => { if (browser) await browser.quit(); });

// Annonce longue pour toutes les pages, comme celle qui était en ligne le 15.12.2026.
const BANNER = {
  id: "essai-1", type: "info", brands: ["secret"], target: { kind: "all" }, starts_at: "2026-01-01T00:00:00Z", closable: true, priority: 1,
  text: "Koh Lanta sells out fast this week. Boats and minivans fill up two or three days ahead, so send us your date early and we hold your seats.",
  link: { kind: "whatsapp", label: "Contact us on WhatsApp" }
};
const state = () => {
  const n = document.querySelector(".site-notice"), main = document.querySelector("main");
  return {
    cls: window.__cls,
    notice: n ? Math.round(n.getBoundingClientRect().height) : 0,
    reserved: parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--notice-h")) || 0,
    mainTop: Math.round(main.getBoundingClientRect().top),
    noticeBottom: n ? Math.round(n.getBoundingClientRect().bottom) : 0,
    y: Math.round(scrollY)
  };
};

test("annonce, première visite au téléphone : rien ne saute, la place s'ajoute au premier appui sans rien déplacer", { skip }, async () => {
  const p = await browser.page({ banner: BANNER });
  await p.goto("/");
  await p.until(() => document.querySelector(".site-notice"));
  await sleep(600);
  const first = await p.evaluate(state);
  assert.ok(first.notice > 40, "l'annonce est affichée");
  assert.ok(first.cls < 0.02, `la page ne saute pas à l'arrivée de l'annonce (CLS ${first.cls.toFixed(3)})`);
  assert.equal(first.reserved, 0, "l'annonce est posée par-dessus");
  await p.evaluate(() => window.scrollTo({ top: 900, behavior: "instant" }));
  await sleep(500);
  await p.tap();
  const tapped = await p.evaluate(state);
  assert.ok(tapped.reserved > 40, "la place est réservée après un appui");
  assert.equal(tapped.y, 900 + tapped.reserved, "le défilement compense la place ajoutée");
  assert.ok(tapped.cls < 0.02, `rien ne compte comme un saut (CLS ${tapped.cls.toFixed(3)})`);
  await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await sleep(600);
  const top = await p.evaluate(state);
  assert.ok(top.mainTop >= top.noticeBottom - 1, "en haut de page, l'annonce ne recouvre plus rien");
  assert.deepEqual(p.errors, []);
  await p.close();
});

test("annonce, page suivante sur ordinateur : la place est réservée d'emblée, y compris sur une fiche jamais vue", { skip }, async () => {
  const p = await browser.page({ width: 1366, height: 768, mobile: false, banner: BANNER });
  await p.goto("/");
  await p.until(() => document.querySelector(".site-notice"));
  for (const url of ["/tours/4-islands/", "/tours/kayak/", "/tours/"]) {
    await p.goto(url);
    await p.until(() => document.querySelector(".site-notice"));
    await sleep(600);
    const s = await p.evaluate(state);
    assert.ok(s.cls < 0.02, `${url} : la page ne saute pas (CLS ${s.cls.toFixed(3)})`);
    assert.ok(s.mainTop >= s.noticeBottom - 1, `${url} : rien sous l'annonce`);
  }
  await p.close();
});

test("annonce d'une seule fiche : la place n'est pas réservée sur les autres pages", { skip }, async () => {
  const only = Object.assign({}, BANNER, { id: "essai-2", target: { kind: "products", products: ["4-islands"] } });
  const p = await browser.page({ width: 1366, height: 768, mobile: false, banner: only });
  await p.goto("/tours/4-islands/");
  await p.until(() => document.querySelector(".site-notice"));
  await p.goto("/tours/kayak/");
  await sleep(600);
  const s = await p.evaluate(state);
  assert.equal(s.reserved, 0, "aucune place vide");
  assert.ok(s.cls < 0.02, `CLS ${s.cls.toFixed(3)}`);
  await p.close();
});

test("script principal en échec : les photos chargées restent visibles", { skip }, async () => {
  const p = await browser.page({ block: /\/js\/v4\.js/ });
  await p.goto("/");
  await p.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo({ top: y, behavior: "instant" }); await new Promise((ok) => setTimeout(ok, 60)); }
  });
  await sleep(1500);
  const r = await p.evaluate(() => {
    const loaded = [...document.querySelectorAll("img.fade")].filter((i) => i.complete && i.naturalWidth);
    return { loaded: loaded.length, hidden: loaded.filter((i) => getComputedStyle(i).opacity === "0").length };
  });
  assert.ok(r.loaded > 5, "des photos sont chargées");
  assert.equal(r.hidden, 0, `${r.hidden} photos chargées sur ${r.loaded} restent invisibles`);
  await p.close();
});

const open = () => document.querySelectorAll("dialog[open]").length;

test("au téléphone : menu, filtre, comparaison, réservation, galerie et taxi répondent sans erreur", { skip }, async () => {
  const p = await browser.page();
  await p.goto("/");
  await p.click("[data-menu-open]");
  assert.equal(await p.evaluate(open), 1, "le menu s'ouvre");
  await p.click("[data-menu-close]");
  await p.until(() => !document.querySelector("dialog[open]"));

  await p.goto("/tours/");
  const before = await p.evaluate(() => [...document.querySelectorAll("[data-grid] .card")].filter((c) => c.offsetParent).length);
  await p.evaluate(() => { const s = document.querySelector("select[data-sel]"); s.selectedIndex = 1; s.dispatchEvent(new Event("change", { bubbles: true })); });
  await sleep(700);
  const after = await p.evaluate(() => [...document.querySelectorAll("[data-grid] .card")].filter((c) => c.offsetParent).length);
  assert.ok(after > 0 && after < before, `le filtre réduit la liste (${before} puis ${after})`);
  await p.goto("/tours/");
  await p.click("[data-cmp-mode]");
  await p.click("input[data-compare]", 0);
  await p.click("input[data-compare]", 1);
  await p.click("[data-cmp-go]");
  await p.until(() => document.querySelector("dialog[open] table"));

  await p.goto("/tours/4-islands/");
  await p.click("a[data-gal-i]");
  await p.until(() => document.querySelector("dialog[open] img"));
  await p.goto("/tours/4-islands/");
  await p.click("a[data-book]");
  await p.until(() => document.querySelector("dialog[open] [data-next]"));
  await p.click("dialog[open] [data-next]");
  assert.equal(await p.evaluate(open), 1, "la feuille reste ouverte après « Next »");

  await p.goto("/taxi/");
  await p.click("a[data-book]");
  await p.until(() => document.querySelector("dialog[open] [data-next]"));
  assert.deepEqual(p.errors, []);
  await p.close();
});
