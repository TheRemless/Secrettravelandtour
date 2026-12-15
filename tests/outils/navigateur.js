// Petit pilote de Chrome pour les tests (protocole DevTools, sans dépendance : Node 22 fournit WebSocket).
// Sert _site/ en local et coupe tout ce qui sort de la machine ; le bandeau de Gestion est simulé par le test.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const { spawn } = require("node:child_process");

const SITE = path.join(__dirname, "..", "..", "_site");
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "application/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".woff2": "font/woff2", ".ico": "image/x-icon" };

const CHROMES = [process.env.CHROME_PATH, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"];
const chromePath = () => CHROMES.find((p) => p && fs.existsSync(p)) || null;

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

function serve() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split("?")[0]);
    if (p.endsWith("/")) p += "index.html";
    const file = path.join(SITE, path.normalize(p));
    const ok = file.startsWith(SITE) && fs.existsSync(file) && fs.statSync(file).isFile();
    res.writeHead(ok ? 200 : 404, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
    res.end(ok ? fs.readFileSync(file) : "not found");
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server)));
}

async function launch() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "stt-chrome-"));
  const args = ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + profile, "--no-first-run", "--no-default-browser-check", "--disable-background-networking", "--hide-scrollbars"];
  if (process.env.CI) args.push("--no-sandbox");
  const proc = spawn(chromePath(), args, { stdio: ["ignore", "ignore", "pipe"] });
  const url = await new Promise((ok, ko) => {
    let out = "";
    const timer = setTimeout(() => ko(new Error("Chrome ne répond pas : " + out.slice(-400))), 30000);
    proc.stderr.on("data", (d) => {
      out += d;
      const m = out.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) { clearTimeout(timer); ok(m[1]); }
    });
    proc.on("exit", () => { clearTimeout(timer); ko(new Error("Chrome s'est arrêté : " + out.slice(-400))); });
  });
  const ws = new WebSocket(url);
  await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = () => ko(new Error("connexion à Chrome impossible")); });
  let id = 0;
  const waiting = new Map(), listeners = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) {
      const w = waiting.get(m.id);
      waiting.delete(m.id);
      if (w) (m.error ? w.ko(new Error(m.error.message)) : w.ok(m.result));
    } else listeners.forEach((f) => f(m));
  };
  const send = (method, params = {}, sessionId) => new Promise((ok, ko) => {
    waiting.set(++id, { ok, ko });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });

  const server = await serve();
  const base = "http://127.0.0.1:" + server.address().port;

  // banner : contenu renvoyé à la place de la fonction de Gestion (null : liste vide) ; block : adresses locales en échec.
  async function page({ width = 390, height = 844, mobile = true, banner = null, block = null, storage = {}, delay = 1200 } = {}) {
    const { browserContextId } = await send("Target.createBrowserContext");
    const { targetId } = await send("Target.createTarget", { url: "about:blank", browserContextId });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    const cmd = (method, params) => send(method, params, sessionId);
    const errors = [];
    listeners.push((m) => {
      if (m.sessionId !== sessionId) return;
      if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
      if (m.method !== "Fetch.requestPaused") return;
      const { requestId, request } = m.params;
      if (request.url.startsWith(base) && !(block && block.test(request.url))) return cmd("Fetch.continueRequest", { requestId }).catch(() => {});
      if (/\/bandeau-site/.test(request.url)) {
        const body = Buffer.from(JSON.stringify({ banners: banner ? [banner] : [] })).toString("base64");
        // Retard d'un réseau mobile : l'annonce arrive après le premier affichage.
        return sleep(delay).then(() => cmd("Fetch.fulfillRequest", { requestId, responseCode: 200, responseHeaders: [{ name: "Content-Type", value: "application/json" }, { name: "Access-Control-Allow-Origin", value: "*" }], body })).catch(() => {});
      }
      cmd("Fetch.failRequest", { requestId, errorReason: "BlockedByClient" }).catch(() => {});
    });
    await cmd("Page.enable");
    await cmd("Runtime.enable");
    await cmd("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
    await cmd("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
    if (mobile) await cmd("Emulation.setTouchEmulationEnabled", { enabled: true });
    // Cookies de mesure refusés d'avance et relevé des décalages de mise en page (CLS).
    const seed = Object.assign({ "stt-consent": JSON.stringify({ s: "denied", t: Date.now() }) }, storage);
    await cmd("Page.addScriptToEvaluateOnNewDocument", { source:
      `try{const s=${JSON.stringify(seed)};for(const k in s)localStorage.setItem(k,s[k])}catch(e){}` +
      `window.__cls=0;new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__cls+=e.value}).observe({type:"layout-shift",buffered:true});` });

    const evaluate = async (fn, ...params) => {
      const r = await cmd("Runtime.evaluate", { expression: `(${fn})(...${JSON.stringify(params)})`, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    const until = async (fn, ...params) => {
      for (let i = 0; i < 80; i++) {
        const v = await evaluate(fn, ...params);
        if (v) return v;
        await sleep(100);
      }
      throw new Error("condition jamais remplie : " + (typeof params[0] === "string" ? params[0] + " " + (params[1] ?? "") : fn));
    };
    const goto = async (p) => {
      await cmd("Page.navigate", { url: base + p });
      await until((want) => location.href === want && document.readyState === "complete", base + p);
      await sleep(300);
    };
    // Vrai appui (souris ou doigt) au centre du premier élément visible.
    const click = async (selector, index = 0) => {
      const box = await until((sel, i) => {
        const all = [...document.querySelectorAll(sel)].filter((el) => { const r = (el.matches("input") ? el.closest("label") || el : el).getBoundingClientRect(); return r.width > 2 && r.height > 2 && !el.disabled && getComputedStyle(el).visibility !== "hidden"; });
        const el = all[i];
        if (!el) return null;
        const t = el.matches("input") ? el.closest("label") || el : el;
        t.scrollIntoView({ block: "center", behavior: "instant" });
        const r = t.getBoundingClientRect();
        const x = r.x + r.width / 2, y = r.y + r.height / 2;
        const top = document.elementFromPoint(x, y);
        return t.contains(top) ? { x, y } : null;
      }, selector, index);
      await cmd("Input.dispatchMouseEvent", { type: "mousePressed", x: box.x, y: box.y, button: "left", clickCount: 1 });
      await cmd("Input.dispatchMouseEvent", { type: "mouseReleased", x: box.x, y: box.y, button: "left", clickCount: 1 });
      await sleep(250);
    };
    // Appui sur une zone sans lien ni bouton (marge gauche, sous l'annonce).
    const tap = async (x = 3, y = 500) => {
      await cmd("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
      await cmd("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
      await sleep(400);
    };
    const close = () => send("Target.disposeBrowserContext", { browserContextId }).catch(() => {});
    return { goto, evaluate, until, click, tap, close, errors };
  }

  async function quit() {
    try { ws.close(); } catch (e) { /* déjà fermé */ }
    proc.kill("SIGKILL");
    server.closeAllConnections();
    server.close();
    await sleep(200);
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  }
  return { page, quit };
}

module.exports = { chromePath, launch, sleep };
