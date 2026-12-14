/* Page 4 Islands : la journée et la carte suivent le bateau choisi (bloc « Choose your boat », événement stt-pick de
   v4-product.js, ou boutons Longtail / Speedboat de la journée). En faisant défiler, l'étape en cours s'allume et le
   bateau avance sur la carte jusqu'à son île. Sans JavaScript, la carte montre tout le trajet. */
(function () {
  "use strict";
  var V = window.V4;
  var dataEl = document.getElementById("four-data");
  if (!V || !dataEl) return;
  var $ = V.$, $$ = V.$$;
  var D = JSON.parse(dataEl.textContent);
  var boatOf = function (id) { var o = D.options.filter(function (x) { return x.id === id; })[0]; return o ? o.boat : D.options[0].boat; };

  var map = $("[data-map]");
  var tls = $$("[data-tl]"), boatEl = map && $("[data-map-boat]", map);
  var seg = $("[data-boat-seg]");
  var phone = matchMedia("(max-width: 899px)");
  var boatNow = "", cur = null, progress = 0, raf = 0;

  var group = function () { return $('[data-map-route="' + boatNow + '"]', map); };
  // Avance le trajet : v va de 0 (départ) au nombre de tronçons (retour).
  function setProgress(v) {
    progress = v;
    var lit = $$(".map__lit", group());
    if (!lit.length) return;
    lit.forEach(function (p, i) {
      var f = Math.max(0, Math.min(1, v - i));
      p.style.strokeDashoffset = 1 - f;
      p.style.visibility = f > 0.001 ? "visible" : "hidden";
    });
    var i = Math.min(lit.length - 1, Math.floor(v)), f = Math.min(1, v - i);
    var pt = lit[i].getPointAtLength(lit[i].getTotalLength() * f);
    boatEl.setAttribute("transform", "translate(" + pt.x + " " + pt.y + ")");
  }
  function goTo(target, ms) {
    cancelAnimationFrame(raf);
    if (V.reduce.matches || !ms) return setProgress(target);
    var from = progress, t0 = performance.now();
    var tick = function (t) {
      var u = Math.max(0, Math.min(1, (t - t0) / ms)), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      setProgress(from + (target - from) * e);
      if (u < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  function activate(step, ms) {
    if (!step || step === cur) return;
    cur = step;
    var list = $('[data-tl="' + boatNow + '"]');
    var steps = $$(".story__step", list), i = steps.indexOf(step), place = step.getAttribute("data-place");
    steps.forEach(function (s, k) { s.classList.toggle("is-on", k === i); });
    if (!map) return;
    var g = group();
    var stops = $$("[data-stop]", g).map(function (c) { return c.getAttribute("data-stop"); });
    var at = stops.indexOf(place);
    var end = $$(".map__lit", g).length;
    // Avant la première île : au départ ; après la dernière (retour) : au bout du dernier tronçon.
    var target = at > -1 ? at + 1 : (i === steps.length - 1 && i > 0 ? end : 0);
    $$("[data-stop]", g).forEach(function (c) { c.classList.toggle("is-on", c.getAttribute("data-stop") === place); });
    $$(".map__lbl", map).forEach(function (t) { t.classList.toggle("is-on", t.getAttribute("data-lbl") === place); });
    goTo(target, ms);
  }
  // L'étape en cours : la dernière dont le haut a passé la ligne de lecture (sous la carte au téléphone).
  function follow(ms) {
    var list = $('[data-tl="' + boatNow + '"]');
    if (!list) return;
    var line = phone.matches && map ? map.getBoundingClientRect().bottom + 90 : innerHeight * 0.55;
    var steps = $$(".story__step", list), found = steps[0];
    steps.forEach(function (s) { if (s.getBoundingClientRect().top < line) found = s; });
    activate(found, ms);
  }
  function drawDay(boat) {
    if (boat === boatNow) return;
    boatNow = boat;
    cur = null;
    progress = 0;
    tls.forEach(function (l) { l.hidden = l.getAttribute("data-tl") !== boat; });
    $$("[data-day-for]").forEach(function (p) { p.hidden = p.getAttribute("data-day-for") !== boat; });
    if (seg) $$("button", seg).forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-day-btn") === boat)); });
    if (map) {
      $$("[data-map-route]", map).forEach(function (g) { if (g.getAttribute("data-map-route") === boat) g.removeAttribute("hidden"); else g.setAttribute("hidden", ""); });
      var names = D.islands[boat].map(function (x) { return x.name; });
      ["Koh Ma", "Koh Kradan"].forEach(function (n) { var t = $('.map__lbl[data-lbl="' + n + '"]', map); if (t) t.classList.toggle("is-gone", names.indexOf(n) < 0); });
      // Départ de chaque bateau : Lanta Old Town (longtails), Koh Lanta Noi au nord (speedboat), Ao Nang (catamaran).
      var g = group(), pier = $("[data-pier]", map);
      var sx = g.getAttribute("data-start-x"), sy = g.getAttribute("data-start-y");
      var atPier = pier && pier.getAttribute("cx") === sx && pier.getAttribute("cy") === sy;
      if (pier) pier.classList.toggle("is-gone", !atPier);
      var old = $('.map__lbl[data-lbl="Lanta Old Town"]', map);
      if (old) old.classList.toggle("is-gone", !atPier);
      var noi = $('.map__lbl[data-lbl="To Koh Lanta Noi pier"]', map), an = $('.map__lbl[data-lbl="To Ao Nang"]', map);
      var away = boat === "catamaran" || D.options.some(function (o) { return o.boat === boat && /catamaran/.test(o.boat); });
      if (an) an.classList.toggle("is-gone", !(away && !atPier));
      if (noi) noi.classList.toggle("is-gone", away || atPier);
      setProgress(0);
    }
    follow(0);
  }

  var waiting = false;
  addEventListener("scroll", function () {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(function () { waiting = false; follow(700); });
  }, { passive: true });
  addEventListener("resize", function () { follow(0); });

  // Toucher une étape la montre aussi sur la carte.
  $$(".story__step", $("#day")).forEach(function (s) {
    s.addEventListener("click", function (e) { if (!e.target.closest("a")) activate(s, 700); });
  });

  if (seg) {
    seg.hidden = false;
    seg.addEventListener("click", function (e) {
      var b = e.target.closest("[data-day-btn]");
      if (b) drawDay(b.getAttribute("data-day-btn"));
    });
  }

  // Ligne « On a private boat » de « Included » : mise en avant quand le bateau privé est choisi.
  function onPick(id) {
    var priv = /^private/.test(id);
    $$("[data-private]").forEach(function (li) { li.classList.toggle("is-lit", priv); });
    // Une option à journée libre n'a pas de bateau dans D.options : la journée affichée ne change pas.
    var b = boatOf(id);
    if (b) drawDay(b);
    else if (!boatNow) drawDay(D.options[0].boat);
  }
  document.addEventListener("stt-pick", function (e) { if (e.detail) onPick(e.detail.option); });
  var checked = $('#options input[name="pick"]:checked');
  onPick(checked ? checked.value : D.options[0].id);
})();
