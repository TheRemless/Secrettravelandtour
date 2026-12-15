/* Hub /tours/, refonte C2b : une ligne de filtres (moment de la journée, bateau privé ou partagé), tri, nombre de
   sorties, état dans l'adresse (?when=sunset&boat=private&sort=asc). Les cartes qui restent glissent à leur place.
   Comparateur : un mode, jusqu'à trois sorties, tiroir et tableau. */
(function () {
  "use strict";
  var V = window.V4;
  if (!V) return;
  var $ = V.$, $$ = V.$$;
  var grid = $("[data-grid]");
  if (!grid) return;
  var cards = $$(".card", grid);
  var order = cards.slice();
  var WHEN = ["", "sunrise", "full", "half", "sunset"], BOAT = ["", "private", "shared"], SORT = ["", "asc", "desc"];
  var q = new URLSearchParams(location.search);
  var pick = function (list, v) { return list.indexOf(v) > -1 ? v : ""; };
  var st = { when: pick(WHEN, q.get("when") || ""), boat: pick(BOAT, q.get("boat") || ""), sort: pick(SORT, q.get("sort") || "") };
  var sortEl = $("[data-sort]"), sortV = $("[data-sort-v]"), n = $("[data-hub-n]"), bar = $("[data-bar]"), empty = $("[data-empty]");
  sortEl.value = st.sort;
  var has = function (card, attr, v) { return !v || (" " + card.getAttribute(attr) + " ").indexOf(" " + v + " ") > -1; };

  function visible() {
    var list = order.filter(function (c) {
      if (st.when && st.boat && c.hasAttribute("data-pairs")) return has(c, "data-pairs", st.when + ":" + st.boat);
      return has(c, "data-when", st.when) && has(c, "data-boats", st.boat);
    });
    if (st.sort) list = list.slice().sort(function (a, b) {
      var pa = Number(a.getAttribute("data-from")) || Infinity, pb = Number(b.getAttribute("data-from")) || Infinity;
      if (pa === pb) return 0;
      // « Price on WhatsApp » reste en fin de liste dans les deux sens.
      return st.sort === "asc" ? pa - pb : pa === Infinity ? 1 : pb === Infinity ? -1 : pb - pa;
    });
    return list;
  }
  function paintFilters() {
    ["when", "boat"].forEach(function (k) {
      $$('[data-seg="' + k + '"] button').forEach(function (b) { b.setAttribute("aria-pressed", b.value === st[k] ? "true" : "false"); });
      $('[data-sel="' + k + '"]').value = st[k];
    });
  }
  function apply() {
    var list = visible();
    cards.forEach(function (c) { c.hidden = list.indexOf(c) < 0; });
    list.forEach(function (c) { grid.appendChild(c); });
    cards.filter(function (c) { return c.hidden; }).forEach(function (c) { grid.appendChild(c); });
    n.textContent = list.length + (list.length === 1 ? " trip" : " trips");
    empty.hidden = list.length > 0;
    sortV.textContent = sortEl.options[sortEl.selectedIndex].text;
    paintFilters();
    var u = new URLSearchParams();
    if (st.when) u.set("when", st.when);
    if (st.boat) u.set("boat", st.boat);
    if (st.sort) u.set("sort", st.sort);
    history.replaceState(null, "", location.pathname + (u.toString() ? "?" + u : "") + location.hash);
  }
  // Noms de transition posés le temps du réagencement (sinon les cartes s'animeraient en quittant la page).
  function reflow() {
    var name = function (on) { cards.forEach(function (c) { c.style.viewTransitionName = on ? "c-" + c.getAttribute("data-slug") : ""; }); };
    name(true);
    return V.vt(apply).then(function () { name(false); });
  }
  ["when", "boat"].forEach(function (k) {
    $('[data-seg="' + k + '"]').addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (b && b.value !== st[k]) { st[k] = b.value; reflow(); }
    });
    $('[data-sel="' + k + '"]').addEventListener("change", function (e) { st[k] = e.target.value; reflow(); });
  });
  $("[data-clear]").addEventListener("click", function () { st.when = st.boat = ""; reflow(); });
  sortEl.addEventListener("change", function () { st.sort = sortEl.value; reflow(); });
  apply();

  // #islands, #mangroves, #on-land (liens du pied de page, du menu et des fils d'Ariane) : la page descend sur le groupe,
  // tous les filtres retirés. « boat-trips » et « activities » (anciens liens) restent comprises.
  var OLD = { "boat-trips": "islands", activities: "on-land" };
  function toGroup(hash) {
    var id = OLD[hash] || hash;
    if (["islands", "mangroves", "on-land"].indexOf(id) < 0) return false;
    if (st.when || st.boat || st.sort) { st.when = st.boat = st.sort = ""; sortEl.value = ""; apply(); }
    var el = document.getElementById(id), hd = $("#hd");
    // Mangroves et kayaks : l'ancre est le choix des six sorties, ouvert, plutôt qu'une carte au milieu de la liste.
    var choose = el && el.tagName === "DETAILS";
    if (choose) el.open = true;
    var nt = $(".site-notice--top"); // l'annonce de Gestion reste collée sous l'en-tête
    if (el) scrollTo({ top: el.getBoundingClientRect().top + scrollY - (hd ? hd.offsetHeight : 0) - (nt ? nt.offsetHeight : 0) - (choose ? 0 : bar.offsetHeight) - 16, behavior: "instant" });
    return true;
  }
  if (location.hash) requestAnimationFrame(function () { toGroup(location.hash.slice(1)); });
  addEventListener("hashchange", function () { toGroup(location.hash.slice(1)); });
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="/tours/#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var menu = $("#menu");
    if (menu && menu.open) menu.close();
    if (toGroup(a.getAttribute("href").split("#")[1])) e.preventDefault();
  });

  // ---------- Comparateur : un mode ; jusqu'à trois sorties, la vignette s'envole jusqu'au tiroir ----------
  var mode = $("[data-cmp-mode]");
  var tray = $("[data-tray]"), slots = $("[data-slots]"), txt = $("[data-tray-t]"), go = $("[data-cmp-go]"), dlg = $("[data-cmpd]"), MAX = 3;
  var picked = [];
  mode.hidden = false;
  function setMode(on) {
    grid.classList.toggle("is-comparing", on);
    mode.setAttribute("aria-pressed", on ? "true" : "false");
    mode.textContent = on ? "Stop comparing" : "Compare trips";
    if (!on) { picked = []; drawTray(); }
  }
  mode.addEventListener("click", function () { setMode(mode.getAttribute("aria-pressed") !== "true"); });
  function card(slug) { return $('.card[data-slug="' + slug + '"]', grid); }
  function drawTray() {
    slots.innerHTML = Array.from({ length: MAX }, function (_, i) {
      var s = picked[i], ph = s && $(".ph", card(s));
      return '<span class="tray__slot" data-i="' + i + '">' + (ph ? ph.outerHTML.replace(/ alt="[^"]*"/, ' alt=""') : "") + "</span>";
    }).join("");
    V.bindImgs(slots);
    var k = picked.length;
    tray.hidden = k === 0;
    txt.textContent = k === 1 ? "Tick one more trip to compare." : k === MAX ? "Three trips is the most you can compare." : k + " trips ticked.";
    go.disabled = k < 2;
    $$("[data-compare]", grid).forEach(function (i) { i.checked = picked.indexOf(i.value) > -1; i.disabled = !i.checked && k >= MAX; });
  }
  function fly(slug) {
    if (V.reduce.matches) return;
    var from = $(".ph", card(slug)), to = $('.tray__slot[data-i="' + picked.indexOf(slug) + '"]', slots);
    if (!from || !to) return;
    var a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    var f = document.createElement("div");
    f.className = "fly";
    f.innerHTML = from.innerHTML;
    Object.assign(f.style, { left: a.left + "px", top: a.top + "px", width: a.width + "px", height: a.height + "px" });
    document.body.appendChild(f);
    f.animate([{ transform: "none" }, { transform: "translate(" + (b.left - a.left) + "px," + (b.top - a.top) + "px) scale(" + b.width / a.width + "," + b.height / a.height + ")" }],
      { duration: 520, easing: "cubic-bezier(.5,0,.2,1)" }).finished.then(function () { f.remove(); });
    to.animate([{ opacity: 0 }, { opacity: 0, offset: 0.8 }, { opacity: 1 }], { duration: 560 });
  }
  grid.addEventListener("change", function (e) {
    var i = e.target.closest("[data-compare]");
    if (!i) return;
    if (i.checked) { picked.push(i.value); drawTray(); requestAnimationFrame(function () { fly(i.value); }); V.catalog(); }
    else { picked = picked.filter(function (s) { return s !== i.value; }); drawTray(); }
  });
  $("[data-cmp-clear]").addEventListener("click", function () { picked = []; drawTray(); });
  go.addEventListener("click", function () {
    V.catalog().then(function (cat) {
      var ps = picked.map(function (s) { return cat[s]; });
      var labels = [];
      ps.forEach(function (p) { p.compare.forEach(function (r) { if (labels.indexOf(r[0]) < 0) labels.push(r[0]); }); });
      var val = function (p, l) { var r = p.compare.filter(function (x) { return x[0] === l; })[0]; return r ? r[1] : ""; };
      $("[data-cmpd-t]", dlg).innerHTML = '<table style="--n: ' + ps.length + '"><caption class="sr">Trips side by side</caption><thead><tr><td></td>' + ps.map(function (p) {
        var ph = $(".ph", card(p.slug));
        return '<th scope="col">' + (ph ? ph.outerHTML.replace(/ alt="[^"]*"/, ' alt=""') : "") + '<a href="' + p.url + '">' + V.esc(p.name) + "</a></th>";
      }).join("") + "</tr></thead><tbody>" + labels.map(function (l) {
        return '<tr><th scope="row">' + V.esc(l) + "</th>" + ps.map(function (p) { var v = val(p, l); return v ? "<td>" + V.esc(v) + "</td>" : '<td class="none"><span aria-hidden="true">–</span><span class="sr">Not given</span></td>'; }).join("") + "</tr>";
      }).join("") + "</tbody></table>";
      V.bindImgs(dlg);
      dlg.showModal();
    });
  });
  $("[data-close]", dlg).addEventListener("click", function () { dlg.close(); });
  dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
  drawTray();
})();
