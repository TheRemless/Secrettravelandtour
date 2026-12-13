/* Accueil, refonte C2b : trois onglets (At sea, On land, Getting around), place des étiquettes sur la carte des îles et
   volet des sorties d'une île. Tout le contenu est déjà dans la page. */
(function () {
  "use strict";
  var V = window.V4;
  if (!V) return;
  var $ = V.$, $$ = V.$$;

  // ---------- Onglets : #land et #around ouvrent le bon, le retour arrière aussi ----------
  var tabs = $$("[data-tab]"), panels = $$("[data-panel]"), bar = $("[data-htabs]");
  var IDS = ["sea", "land", "around"];
  var current = "sea";
  if (bar && tabs.length) {
    bar.setAttribute("role", "tablist");
    bar.setAttribute("aria-label", "What are you looking for");
    tabs.forEach(function (t) { t.setAttribute("role", "tab"); t.setAttribute("aria-controls", t.getAttribute("data-tab")); });
    panels.forEach(function (p) { p.setAttribute("role", "tabpanel"); p.setAttribute("aria-labelledby", "tab-" + p.getAttribute("data-panel")); });
  }
  function show(id) {
    current = id;
    tabs.forEach(function (t) {
      var on = t.getAttribute("data-tab") === id;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
    });
    panels.forEach(function (p) { p.hidden = p.getAttribute("data-panel") !== id; });
    if (id === "sea") relayout();
  }
  var fromHash = function () { var h = location.hash.slice(1); return IDS.indexOf(h) > -1 ? h : "sea"; };
  // Sous l'onglet : si la page est déjà descendue plus bas, on revient au début de la partie choisie.
  // (Un élément collé donne sa position collée : on mesure son conteneur.)
  function toTop() {
    var box = $("[data-hsecs]"), hd = $("#hd");
    if (!box) return;
    var y = box.getBoundingClientRect().top + scrollY - (hd ? hd.offsetHeight : 0);
    if (scrollY > y) scrollTo({ top: y, behavior: "instant" });
  }
  tabs.forEach(function (t) {
    t.addEventListener("click", function (e) {
      e.preventDefault();
      var id = t.getAttribute("data-tab");
      if (id === current) return;
      history.replaceState(null, "", location.pathname + location.search + (id === "sea" ? "" : "#" + id));
      show(id);
      toTop();
    });
    t.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      var i = tabs.indexOf(t), n = tabs[(i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
      e.preventDefault(); n.focus(); n.click();
    });
  });
  addEventListener("hashchange", function () { show(fromHash()); });

  // ---------- Carte : les étiquettes se posent à côté de leurs îles, jamais dessus ni l'une sur l'autre ----------
  var chart = $("[data-chart]");
  var svg = chart && $("svg", chart);
  var phone = matchMedia("(max-width: 699px)");
  var B = chart ? chart.getAttribute("data-bounds").split(",").map(Number) : [];
  var places = chart ? $$("[data-zone-btn]", chart) : [];
  // Points de chaque île (lus une fois dans les tracés).
  var shapes = chart ? $$("[data-zone] path.chart__isle, path.chart__isle--plain", chart).map(function (p) {
    var g = p.closest("[data-zone]");
    var poly = p.getAttribute("d").split("Z").filter(Boolean).map(function (ring) {
      var n = ring.replace("M", "").trim().split(/\s+/).map(Number), out = [];
      for (var i = 0; i < n.length; i += 2) out.push([n[i], n[i + 1]]);
      return out;
    })[0];
    return { zone: g ? g.getAttribute("data-zone") : null, poly: poly };
  }) : [];
  var haa = chart && $("[data-haa]", chart);
  if (haa) {
    var hx = Number(haa.getAttribute("cx")), hy = Number(haa.getAttribute("cy"));
    shapes.push({ zone: "rok", poly: [[hx - 3, hy - 3], [hx + 3, hy - 3], [hx + 3, hy + 3], [hx - 3, hy + 3]] });
  }

  var dense = function (pts) {
    var out = [];
    pts.forEach(function (a, i) {
      var b = pts[(i + 1) % pts.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3));
      for (var j = 0; j < n; j++) out.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]);
    });
    return out;
  };
  var inside = function (x, y, poly) {
    var c = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  var meet = function (a, b, m) { return a.x < b.x + b.w + m && a.x + a.w + m > b.x && a.y < b.y + b.h + m && a.y + a.h + m > b.y; };
  var covers = function (r, isle, m) {
    return isle.pts.some(function (p) { return p[0] > r.x - m && p[0] < r.x + r.w + m && p[1] > r.y - m && p[1] < r.y + r.h + m; }) ||
      [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h], [r.x + r.w / 2, r.y + r.h / 2]].some(function (p) { return inside(p[0], p[1], isle.poly); });
  };
  var dist = function (r, list) {
    var best = Infinity;
    list.forEach(function (i) { i.pts.forEach(function (p) { best = Math.min(best, Math.hypot(Math.max(r.x - p[0], 0, p[0] - r.x - r.w), Math.max(r.y - p[1], 0, p[1] - r.y - r.h))); }); });
    return best;
  };
  var bbox = function (list) {
    var xs = [], ys = [];
    list.forEach(function (i) { i.poly.forEach(function (p) { xs.push(p[0]); ys.push(p[1]); }); });
    var x = Math.min.apply(null, xs), y = Math.min.apply(null, ys);
    return { x: x, y: y, w: Math.max.apply(null, xs) - x, h: Math.max.apply(null, ys) - y };
  };
  // Cherche, pour chaque zone dans cet ordre, la place libre la plus proche de ses îles.
  function arrange(sizes, isles, frame, obstacles, order, strict) {
    var placed = {};
    for (var o = 0; o < order.length; o++) {
      var key = order[o];
      var own = isles.filter(function (i) { return i.zone === key; }), others = isles.filter(function (i) { return i.zone && i.zone !== key; });
      var w = sizes[key][0], h = sizes[key][1], refs = [bbox(own)];
      if (key === "rok" && own.length > 1) {
        var a = bbox([own[0]]), b = bbox([own[own.length - 1]]);
        refs = [a, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, w: 0, h: 0, penalty: 90 }, { x: b.x, y: b.y, w: b.w, h: b.h, penalty: 150 }];
      }
      var best = null;
      refs.forEach(function (ref) {
        [6, 10, 16, 24, 34, 46, 60].forEach(function (gap) {
          [0, -14, 14, -28, 28, -42, 42, -58, 58, -76, 76, -96, 96].forEach(function (slide) {
            [["r", 0], ["l", 1], ["t", 2], ["b", 3]].forEach(function (s) {
              var side = s[0], cx = ref.x + ref.w / 2, cy = ref.y + ref.h / 2;
              var r = side === "r" ? { x: ref.x + ref.w + gap, y: cy - h / 2 + slide, w: w, h: h }
                : side === "l" ? { x: ref.x - gap - w, y: cy - h / 2 + slide, w: w, h: h }
                : side === "t" ? { x: cx - w / 2 + slide, y: ref.y - gap - h, w: w, h: h }
                : { x: cx - w / 2 + slide, y: ref.y + ref.h + gap, w: w, h: h };
              if (side === "t" || side === "b") r.x = Math.max(frame.x, Math.min(r.x, frame.x + frame.w - w));
              if (strict && key === "talabeng" && (r.x < ref.x - 28 || r.y + h / 2 < cy)) return;
              if (r.x < frame.x || r.y < frame.y || r.x + w > frame.x + frame.w || r.y + h > frame.y + frame.h) return;
              if (obstacles.some(function (ob) { return meet(r, ob, 6); })) return;
              if (Object.keys(placed).some(function (k) { return meet(r, placed[k], 8); })) return;
              if (isles.some(function (i) { return covers(r, i, 5); })) return;
              var mine = dist(r, own), theirs = dist(r, others);
              var cost = mine * 3 + Math.abs(slide) * 0.25 + s[1] * 3 + (ref.penalty || 0) + (mine + 8 > theirs ? 400 + (mine - theirs) * 4 : 0);
              if (!best || cost < best.cost) best = { x: r.x, y: r.y, w: w, h: h, cost: cost };
            });
          });
        });
      });
      if (!best) return null;
      placed[key] = best;
    }
    return placed;
  }
  var ORDERS = [["talabeng", "four", "lanta", "phiphi", "rok"], ["four", "talabeng", "lanta", "rok", "phiphi"], ["lanta", "talabeng", "four", "phiphi", "rok"], ["rok", "lanta", "phiphi", "talabeng", "four"]];
  // Essais successifs : carte réduite ou rallongée jusqu'à ce que les cinq étiquettes tiennent.
  var TRIES = [[1, 0, 1], [1, 36, 1], [0.95, 36, 1], [0.9, 48, 1], [0.85, 72, 1], [0.8, 72, 1], [0.75, 96, 1], [0.7, 96, 1], [0.65, 96, 1], [0.58, 120, 1], [0.52, 140, 1], [0.94, 36, 0], [1, 200, 0], [1, 280, 0]];
  var rect = function (n) { var a = n.getBoundingClientRect(), c = chart.getBoundingClientRect(); return { x: a.left - c.left, y: a.top - c.top, w: a.width, h: a.height }; };

  function layout() {
    if (!chart || !chart.clientWidth) return;
    var small = phone.matches, w = chart.clientWidth;
    var note = $(".chart__hint", chart), credit = $(".chart__credit", chart);
    var x0 = B[0], y0 = B[1], x1 = B[2], y1 = B[3];
    var side = small ? 30 : 32;
    var top = small || innerWidth < 1000 ? note.offsetTop + note.offsetHeight + 8 : 24;
    var foot = credit.offsetHeight + 12;
    var sizes = {};
    places.forEach(function (b) { b.style.left = "0px"; b.style.top = "0px"; sizes[b.getAttribute("data-zone-btn")] = [b.offsetWidth, b.offsetHeight]; });
    var nav = $(".htabs"), tabbar = $(".tabbar");
    var room = small ? innerHeight - $("#hd").offsetHeight - nav.offsetHeight - (tabbar ? tabbar.offsetHeight : 0) - 24 : 0;
    var placed = null, k, h, ox, oy, vx, vy;
    var px = function (pts) { return pts.map(function (p) { return [(p[0] - vx) * k, (p[1] - vy) * k]; }); };
    for (var t = 0; t < TRIES.length && !placed; t++) {
      var shrink = TRIES[t][0], extra = TRIES[t][1], strict = TRIES[t][2];
      if (small) {
        k = Math.min((w - 2 * side) / (x1 - x0), (room - top - foot - 28) / (y1 - y0)) * shrink;
        h = Math.round(top + (y1 - y0) * k + 28 + foot + extra);
        if (extra < 200) h = Math.min(room, h);
        chart.style.height = h + "px";
        ox = strict ? side - 2 : (w - (x1 - x0) * k) / 2;
        oy = top + 12 + Math.max(0, h - top - foot - 24 - (y1 - y0) * k) / 2;
      } else {
        chart.style.height = "";
        h = chart.clientHeight;
        k = Math.min((w - 2 * side) / (x1 - x0), (h - (top + 12) - 36) / (y1 - y0)) * shrink;
        ox = (w - (x1 - x0) * k) / 2;
        oy = top + 12 + (h - top - 48 - (y1 - y0) * k) / 2;
      }
      vx = x0 - ox / k; vy = y0 - oy / k;
      svg.setAttribute("viewBox", vx + " " + vy + " " + w / k + " " + h / k);
      if (haa) haa.setAttribute("r", 3.5 / k);
      $$("circle.chart__hit", svg).forEach(function (c) { c.setAttribute("r", 7 / k); });
      var isles = shapes.map(function (s) { var poly = px(s.poly); return { zone: s.zone, poly: poly, pts: dense(poly) }; });
      var obstacles = [rect(note), rect(credit)];
      var frame = { x: 16, y: 12, w: w - 32, h: h - 20 };
      for (var o = 0; o < ORDERS.length && !placed; o++) placed = arrange(sizes, isles, frame, obstacles, ORDERS[o], strict);
      if (placed && small && strict) {
        var ys = [];
        isles.forEach(function (i) { i.poly.forEach(function (p) { ys.push(p[1]); }); });
        Object.keys(placed).forEach(function (key) { ys.push(placed[key].y, placed[key].y + placed[key].h); });
        if (Math.max.apply(null, ys) - Math.min.apply(null, ys) + top + foot + 8 > room) placed = null;
      }
    }
    if (!placed) return;
    if (small) {
      // La carte se resserre sur ses îles et ses étiquettes.
      var box = svg.getAttribute("viewBox").split(" ").map(Number);
      var all = [];
      shapes.forEach(function (s) { s.poly.forEach(function (p) { all.push((p[1] - box[1]) * k); }); });
      Object.keys(placed).forEach(function (key) { all.push(placed[key].y, placed[key].y + placed[key].h); });
      var shift = Math.min.apply(null, all) - (top + 6);
      var height = Math.round(Math.max.apply(null, all) - shift + foot + 2);
      chart.style.height = height + "px";
      svg.setAttribute("viewBox", box[0] + " " + (box[1] + shift / k) + " " + w / k + " " + height / k);
      Object.keys(placed).forEach(function (key) { placed[key].y -= shift; });
    }
    places.forEach(function (b) {
      var r = placed[b.getAttribute("data-zone-btn")];
      b.style.left = r.x + "px"; b.style.top = r.y + "px";
    });
    chart.classList.add("is-laid");
  }
  var pending = 0;
  function relayout() { cancelAnimationFrame(pending); pending = requestAnimationFrame(layout); }

  // ---------- Volet d'une île ----------
  var opener = null;
  function hover(key, on) {
    $$('[data-zone="' + key + '"]', chart).forEach(function (g) { g.classList.toggle("is-on", on); });
    $$('[data-zone-btn="' + key + '"]', chart).forEach(function (b) { b.classList.toggle("is-on", on); });
    $$('[data-z="' + key + '"]', chart).forEach(function (a) { a.classList.toggle("is-on", on); });
  }
  function open(key, from) {
    var dlg = document.getElementById("zone-" + key);
    if (!dlg || !dlg.showModal) return false;
    opener = from;
    document.documentElement.classList.add("sheet-open");
    dlg.showModal();
    V.bindImgs(dlg);
    dlg.scrollTop = 0;
    $("h2", dlg).focus({ preventScroll: true });
    return true;
  }
  if (chart) {
    places.concat($$("[data-zone]", chart)).forEach(function (n) {
      var key = n.getAttribute("data-zone-btn") || n.getAttribute("data-zone");
      n.addEventListener("click", function (e) {
        var from = n.tagName === "A" ? n : $('[data-zone-btn="' + key + '"]', chart);
        if (open(key, from)) e.preventDefault();
      });
      n.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") hover(key, true); });
      n.addEventListener("pointerleave", function () { hover(key, false); });
    });
    $$("dialog.zsheet").forEach(function (dlg) {
      dlg.addEventListener("click", function (e) { if (e.target === dlg || e.target.closest("[data-close]")) dlg.close(); });
      dlg.addEventListener("close", function () {
        if (!V.$("dialog[open]")) document.documentElement.classList.remove("sheet-open");
        if (opener) opener.focus({ preventScroll: true });
      });
    });
    if (window.ResizeObserver) new ResizeObserver(relayout).observe(chart.parentNode);
    addEventListener("resize", relayout);
    if (document.fonts) document.fonts.ready.then(relayout);
    phone.addEventListener && phone.addEventListener("change", relayout);
  }

  show(fromHash());
  if (current !== "sea") requestAnimationFrame(toTop);
})();
