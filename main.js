(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const track = $("#track");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const coarse = matchMedia("(pointer: coarse)").matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------------- language ---------------- */
  const I18N = window.RP_I18N || { html: {}, js: { en: {} } };
  const LANGS = ["en", "es", "pt"];
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  const pickLang = () => {
    const q = new URLSearchParams(location.search).get("lang");
    if (LANGS.includes(q)) return q;
    const saved = store.get("rp-lang");
    if (LANGS.includes(saved)) return saved;
    const nav = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || "en"]).map((l) => String(l).slice(0, 2).toLowerCase());
    return nav.find((l) => LANGS.includes(l)) || "en";
  };
  let lang = pickLang();
  const t = (k) => { const d = I18N.js[lang] || {}; return k in d ? d[k] : I18N.js.en[k]; };
  const fmtNum = (n) => n.toLocaleString(t("locale"));
  // English source text comes from the page itself
  const enHTML = {}, enAttr = {};
  $$("[data-i18n]").forEach((el) => { enHTML[el.dataset.i18n] ??= el.innerHTML; });
  $$("[data-i18n-attr]").forEach((el) => el.dataset.i18nAttr.split(";").forEach((pair) => { const [a, k] = pair.split(":"); enAttr[k] ??= el.getAttribute(a); }));
  $$("[data-i18n-label]").forEach((el) => { enHTML[el.dataset.i18nLabel] ??= el.dataset.label; });
  const onLang = [];
  function applyLang(next, save) {
    lang = LANGS.includes(next) ? next : "en";
    if (save) store.set("rp-lang", lang);
    const d = (I18N.html && I18N.html[lang]) || {};
    const tr = (k, fallback) => (lang !== "en" && k in d ? d[k] : fallback);
    document.documentElement.lang = lang === "pt" ? "pt-BR" : lang;
    $$("[data-i18n]").forEach((el) => { el.innerHTML = tr(el.dataset.i18n, enHTML[el.dataset.i18n]); });
    $$("[data-i18n-attr]").forEach((el) => el.dataset.i18nAttr.split(";").forEach((pair) => { const [a, k] = pair.split(":"); el.setAttribute(a, tr(k, enAttr[k])); }));
    $$("[data-i18n-label]").forEach((el) => { el.dataset.label = tr(el.dataset.i18nLabel, enHTML[el.dataset.i18nLabel]); });
    const y = $("#year"); if (y) y.textContent = new Date().getFullYear();
    $$(".lang [data-lang]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.lang === lang ? "true" : "false"));
    onLang.forEach((fn) => fn());
  }
  $$(".lang [data-lang]").forEach((b) => b.addEventListener("click", () => applyLang(b.dataset.lang, true)));

  /* ---------------- timeline ---------------- */
  const roles = [
    ["2006", "C&A Brasil", "Senior Consultant"],
    ["2011", "Econfig", "Founder"],
    ["2015", "Socialbakers / Emplifi", "Strategic AE & Global Mentor"],
    ["2015", "Metrix One", "Founder", true],
    ["2018", "Bornlogic", "Sales Strategist"],
    ["2019", "Mkt Virtual", "SDR Team Lead"],
    ["2019", "Buzzmonitor", "Senior Enterprise Consultant"],
    ["2020", "Hondana", "Senior Enterprise Strategist"],
    ["2020", "Polis Consulting", "Head of Marketing & International Sales"],
    ["2021", "Respeecher", "Partnership Development LatAm"],
    ["2021", "BitForex", "Intl. BD & Partnerships Manager"],
    ["2022", "Konnect Insights", "Lead, Strategic Partnerships LATAM"],
    ["2025", "LATOKEN", "AI Sales Automation Consultant"],
    ["2025", "Konnect Insights", "Head of Strategic Alliances & GTM", true],
    ["2025", "IBPAD", "Sales Structure & CRM Advisor"],
    ["2025", "Sonic Minds", "Advisor"],
  ];
  const tl = $("#timeline");
  const renderTimeline = () => {
    const txt = t("roles");
    tl.innerHTML = roles.map(([y, co, ro, now], i) => `<li><div class="tl__card${now ? " is-now" : ""}">${now ? `<span class="tl__badge">● ${t("tl.now")}</span>` : ""}<p class="tl__co">${co}</p><p class="tl__ro">${ro}</p><p class="tl__tx">${txt[i][0]}</p><p class="tl__pl">${txt[i][1]}</p></div><i class="tl__stem"></i><i class="tl__node${now ? " now" : ""}"></i><span class="tl__yr">${now ? `${y} → ${t("tl.now")}` : y}</span></li>`).join("");
  };
  onLang.push(renderTimeline);

  /* ---------------- scroll engine ----------------
     Horizontal mode (desktop, tablets in landscape): #track moves sideways and always rests on a stop,
     so the screen never sits between two sections. Sections wider than the screen get inner stops.
     Vertical mode (phones, small or short screens): plain page scroll. Same query as the CSS. */
  const VQ = matchMedia("(max-width: 900px), (max-height: 620px)");
  let V = VQ.matches;
  const panels = $$(".panel");
  const pos = () => (V ? window.scrollY : track.scrollLeft);
  const maxPos = () => (V ? document.documentElement.scrollHeight - innerHeight : track.scrollWidth - track.clientWidth);
  const panelPos = (p) => (V ? p.getBoundingClientRect().top + window.scrollY : p.offsetLeft);
  let target = 0, cur = 0, raf = 0, animating = false, from = 0, t0 = 0;
  const GLIDE = 620;
  function step(now) {
    if (!t0) t0 = now;
    const k = reduce ? 1 : Math.min((now - t0) / GLIDE, 1);
    cur = k === 1 ? target : from + (target - from) * (1 - Math.pow(1 - k, 4));
    track.scrollLeft = cur;
    if (k < 1) raf = requestAnimationFrame(step);
    else { raf = 0; animating = false; onScroll(); }
  }
  function go(x) {
    if (V) { window.scrollTo({ top: clamp(x, 0, maxPos()), behavior: reduce ? "auto" : "smooth" }); return; }
    target = clamp(x, 0, maxPos());
    from = track.scrollLeft; t0 = 0; animating = true;
    if (!raf) raf = requestAnimationFrame(step);
  }

  /* stops: the start of every section, plus inner stops in the wide ones, lined up so a card cut at the
     right edge is the first whole card on the next stop. The last one ends flush with the section. */
  const CARDS = ".board li, .timeline__list li, .wall li, .station, .win";
  function stopsOf(p) {
    const L = p.offsetLeft, w = track.clientWidth, end = L + p.offsetWidth - w, list = [L];
    if (end - L < 4) return list;
    const pad = parseFloat(getComputedStyle(p).paddingLeft) || 0, off = track.scrollLeft;
    const cards = $$(CARDS, p).map((c) => { const r = c.getBoundingClientRect(); return [r.left + off, r.right + off]; }).filter((c) => c[1] > c[0]);
    let x = L;
    while (end - x > 4) {
      const cutCard = cards.filter((c) => c[1] > x + w - 4 && c[0] - pad > x + w * 0.3).sort((a, b) => a[0] - b[0])[0];
      x = Math.min(end, cutCard ? cutCard[0] - pad : x + w * 0.85);
      list.push(Math.round(x));
    }
    return list;
  }
  const stops = () => panels.flatMap(stopsOf);
  const nearest = (list, x) => list.reduce((b, v) => (Math.abs(v - x) < Math.abs(b - x) ? v : b), list[0]);
  function page(dir) {
    const list = stops(), i = list.indexOf(nearest(list, animating ? target : track.scrollLeft));
    const n = clamp(i + dir, 0, list.length - 1);
    if (n !== i || Math.abs(list[n] - track.scrollLeft) > 2) go(list[n]);
  }
  // anything else that moves the track (touch, middle click, find in page) settles on the closest stop
  let settleT = 0, touching = false, held = null;
  function settle(wait = 130) {
    clearTimeout(settleT);
    settleT = setTimeout(() => {
      if (V || animating || touching) return;
      const list = stops(), moved = held === null ? 0 : track.scrollLeft - held;
      let x = nearest(list, track.scrollLeft);
      // a short swipe still turns the page
      if (Math.abs(moved) > track.clientWidth * 0.1 && x === nearest(list, held)) x = list[clamp(list.indexOf(x) + Math.sign(moved), 0, list.length - 1)];
      held = null;
      if (Math.abs(x - track.scrollLeft) > 2) go(x);
    }, wait);
  }

  // if a section's app window would be cut at the right edge, go to its last stop, where the whole window shows
  const goTo = (el) => {
    const w = !V && $(".win--engine", el);
    if (w) { const l = stopsOf(el), r = w.getBoundingClientRect().right + track.scrollLeft; go(r > l[0] + track.clientWidth ? l[l.length - 1] : l[0]); return; }
    go(panelPos(el));
  };
  function stopGlide() { if (animating) { cancelAnimationFrame(raf); raf = 0; animating = false; } }
  function canScrollY(el, dy) {
    while (el && el !== track) {
      const cs = getComputedStyle(el);
      // a section a few pixels too tall only hides its own bottom padding, so it doesn't hold the wheel
      const slack = el.classList.contains("panel") ? 30 : 1;
      if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + slack) {
        if ((dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) || (dy < 0 && el.scrollTop > 0)) return true;
      }
      el = el.parentElement;
    }
    return false;
  }
  // one turn of the wheel = one stop. A trackpad swipe keeps sending smaller and smaller deltas; those are ignored.
  let lockUntil = 0, lastWheel = 0, lastD = 0, sum = 0, engaged = null;
  addEventListener("pointerdown", (e) => { engaged = e.target.closest ? e.target.closest(".win") : null; });
  addEventListener("wheel", (e) => {
    if (V || e.ctrlKey || (e.target.closest && e.target.closest("#term, dialog"))) return;
    const unit = e.deltaMode === 1 ? 36 : e.deltaMode === 2 ? innerWidth : 1;
    const horiz = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    const d = (horiz ? e.deltaX : e.deltaY) * unit, a = Math.abs(d), now = performance.now();
    const gap = now - lastWheel, prev = lastD;
    lastWheel = now; lastD = a;
    if (now < lockUntil) { e.preventDefault(); return; }
    // an app window only takes the wheel after you click in it; the game then keeps it, so a match is never scrolled away
    const win = e.target.closest && e.target.closest(".win"), using = win && win === engaged;
    if (!horiz && (!win || using) && canScrollY(e.target, e.deltaY)) return;
    e.preventDefault();
    if (using && win.classList.contains("win--engine")) return;
    if (gap > 160) sum = 0;
    else if (a <= prev * 1.3 && !(a >= 90 && a === prev) && !sum) return;
    if (sum * d < 0) sum = 0;
    sum += d;
    if (Math.abs(sum) < 24) return;
    const dir = sum > 0 ? 1 : -1;
    sum = 0; engaged = null; lockUntil = now + (reduce ? 450 : GLIDE + 80);
    page(dir);
  }, { passive: false });
  track.addEventListener("scroll", () => { if (V) return; if (!animating) { cur = target = track.scrollLeft; settle(); } onScroll(); }, { passive: true });
  addEventListener("scroll", () => { if (V) onScroll(); }, { passive: true });
  // a finger interrupts the glide; letting go settles it
  track.addEventListener("touchstart", () => { held = animating ? target : track.scrollLeft; touching = true; stopGlide(); }, { passive: true });
  ["touchend", "touchcancel"].forEach((n) => addEventListener(n, (e) => { if (!e.touches.length) { touching = false; settle(); } }, { passive: true }));

  addEventListener("keydown", (e) => {
    if (V || !$("#term").hidden || $("dialog[open]") || e.defaultPrevented) return;
    const t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
    if (t && t.getAttribute && t.getAttribute("role") === "tab" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) return;
    if (e.key === " " && t && (t.tagName === "BUTTON" || t.tagName === "A")) return;
    let dir = 0, x = null;
    switch (e.key) {
      case "ArrowRight": case "ArrowDown": case "PageDown": dir = 1; break;
      case "ArrowLeft": case "ArrowUp": case "PageUp": dir = -1; break;
      case " ": dir = e.shiftKey ? -1 : 1; break;
      case "Home": x = 0; break;
      case "End": x = maxPos(); break;
    }
    if (!dir && x === null) return;
    e.preventDefault();
    if (x !== null) go(x); else if (!(e.repeat && animating)) page(dir);
  });

  // in-page links
  $$("[data-go]").forEach((a) => a.addEventListener("click", (e) => {
    const id = a.getAttribute("href").slice(1);
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    goTo(el);
    history.replaceState(null, "", "#" + id);
    el.setAttribute("tabindex", "-1");
    setTimeout(() => el.focus({ preventScroll: true }), reduce ? 0 : 700);
  }));
  $(".skip").addEventListener("click", (e) => { e.preventDefault(); goTo($("#contact")); });
  // keep keyboard-focused elements in view (horizontal mode)
  track.addEventListener("focusin", (e) => {
    if (V || !e.target.closest(".panel") || e.target.classList.contains("panel")) return; // a section focused by the nav is wider than the screen; don't re-scroll it
    const r = e.target.getBoundingClientRect();
    if (r.left >= 0 && r.right <= innerWidth) return;
    const l = r.left + track.scrollLeft, list = stopsOf(e.target.closest(".panel"));
    go(list.find((x) => l >= x && l + r.width <= x + track.clientWidth) ?? nearest(list, l));
  });

  /* ---------------- scroll-driven UI ---------------- */
  const navLinks = $$(".index a");
  const railFill = $("#railFill"), railLabel = $("#railLabel"), railHint = $("#railHint");
  const depthEls = $$("[data-depth]"), grids = $$(".grid-lines");
  const root = document.documentElement;
  let lastLabel = "", active = panels[0], resting = panels[0];
  function onScroll() {
    const x = pos(), m = maxPos() || 1, f = clamp(x / m, 0, 1);
    railFill.style.width = (f * 100).toFixed(2) + "%";
    root.style.setProperty("--prog", f.toFixed(4));
    const view = V ? innerHeight : innerWidth;
    const mid = x + view * (V ? 0.35 : 0.4);
    active = panels[0];
    for (const p of panels) if (p.offsetWidth && panelPos(p) <= mid) active = p;
    if (!V && !animating) resting = active;
    const label = active.dataset.label + (x >= m - 4 ? "|end" : "");
    if (label !== lastLabel) {
      lastLabel = label;
      railLabel.textContent = active.dataset.label;
      navLinks.forEach((a) => a.setAttribute("aria-current", a.getAttribute("href") === "#" + active.id ? "true" : "false"));
      railHint.innerHTML = x >= m - 4 ? t("rail.end") : coarse ? t("rail.swipe") : t("rail.scroll");
    }
    if (reduce) return;
    for (const el of depthEls) {
      const p = el.closest(".panel");
      const d = parseFloat(el.dataset.depth);
      el.style.translate = V ? `0 ${(p.getBoundingClientRect().top * d * -1.2).toFixed(1)}px` : `${((p.offsetLeft - x) * d).toFixed(1)}px 0`;
    }
    if (V) for (const g of grids) {
      const top = g.parentElement.getBoundingClientRect().top;
      if (top < innerHeight && top > -g.parentElement.offsetHeight) g.style.backgroundPosition = `-1px ${(-top * 0.25).toFixed(1)}px`;
    }
  }
  // phones skip 03 Offline, so the sections after it move up one number there
  onLang.push(() => panels.forEach((p) => { p.dataset.mlabel = p.dataset.label.replace(/^\d+/, (n) => (+n > 3 ? String(n - 1).padStart(2, "0") : n)); }));
  onLang.push(() => { lastLabel = ""; onScroll(); settle(0); });
  function setMode() {
    const keep = active;
    V = VQ.matches;
    stopGlide();
    depthEls.forEach((el) => { el.style.translate = ""; });
    grids.forEach((g) => { g.style.backgroundPosition = ""; });
    if (V) track.scrollLeft = 0; else window.scrollTo(0, 0);
    requestAnimationFrame(() => {
      if (keep && keep !== panels[0] && keep.offsetWidth) { if (V) window.scrollTo(0, panelPos(keep)); else track.scrollLeft = cur = target = keep.offsetLeft; }
      lastLabel = ""; onScroll();
    });
  }
  if (VQ.addEventListener) VQ.addEventListener("change", setMode); else if (VQ.addListener) VQ.addListener(setMode);
  addEventListener("resize", () => {
    if (!V) { stopGlide(); track.scrollLeft = cur = target = nearest(stopsOf(resting), track.scrollLeft); }
    onScroll();
  });
  if (location.hash) {
    const el = document.getElementById(location.hash.slice(1));
    if (el && el.classList.contains("panel")) addEventListener("load", () => { if (V) window.scrollTo(0, panelPos(el)); else track.scrollLeft = cur = target = el.offsetLeft; onScroll(); });
  }

  /* ---------------- clock ---------------- */
  const clock = $("#clock");
  const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const tick = () => { clock.textContent = fmt.format(new Date()); };
  tick(); setInterval(tick, 1000);

  /* ---------------- crosshair ---------------- */
  if (!coarse) {
    const cross = $(".cross"), read = $("#crossRead");
    addEventListener("pointermove", (e) => {
      cross.classList.add("on");
      cross.style.setProperty("--cx", e.clientX + "px");
      cross.style.setProperty("--cy", e.clientY + "px");
      read.textContent = `x ${String(Math.round((V ? 0 : track.scrollLeft) + e.clientX)).padStart(5, "0")}  y ${String(Math.round((V ? window.scrollY : 0) + e.clientY)).padStart(5, "0")}`;
    }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => cross.classList.remove("on"));
  }

  /* ---------------- visibility helper ---------------- */
  const visible = new WeakMap();
  const io = new IntersectionObserver((ents) => ents.forEach((en) => {
    visible.set(en.target, en.isIntersecting);
    en.target.dispatchEvent(new CustomEvent(en.isIntersecting ? "enter" : "leave"));
  }), { root: null, threshold: 0.15 });
  const watch = (el) => { io.observe(el); return () => visible.get(el); };

  function fitCanvas(c) {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const r = c.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return { w, h, dpr };
  }

  /* ---------------- globe ---------------- */
  (() => {
    const c = $("#globe"); const ctx = c.getContext("2d");
    const isVis = watch(c);
    const R = Math.PI / 180;
    const home = [-23.55, -46.63];
    const cities = [
      ["São Paulo", -23.55, -46.63],
      ["Rio de Janeiro", -22.91, -43.17], ["Belo Horizonte", -19.92, -43.94], ["Brasília", -15.79, -47.88], ["Cuiabá", -15.6, -56.1],
      ["Porto Alegre", -30.03, -51.23], ["Joinville", -26.3, -48.85], ["Fortaleza", -3.73, -38.52], ["Porto Velho", -8.76, -63.9],
      ["Buenos Aires", -34.6, -58.38], ["Santiago", -33.45, -70.67], ["Lima", -12.05, -77.04], ["Bogotá", 4.71, -74.07], ["Cartagena", 10.39, -75.51],
      ["Mexico City", 19.43, -99.13], ["Miami", 25.76, -80.19], ["New York", 40.71, -74.01], ["Washington DC", 38.91, -77.04],
      ["London", 51.51, -0.13], ["Manchester", 53.48, -2.24], ["Madrid", 40.42, -3.7], ["Lisbon", 38.72, -9.14], ["Paris", 48.86, 2.35],
      ["Amsterdam", 52.37, 4.9], ["Dortmund", 51.51, 7.47], ["München", 48.14, 11.58], ["Hergiswil", 46.99, 8.3], ["Prague", 50.08, 14.44],
      ["Copenhagen", 55.68, 12.57], ["Moscow", 55.76, 37.62], ["Dubai", 25.2, 55.27], ["Doha", 25.29, 51.53],
      ["Mumbai", 19.08, 72.88], ["New Delhi", 28.61, 77.21], ["Singapore", 1.35, 103.82], ["Hong Kong", 22.32, 114.17],
    ];
    let lon0 = -50, lat0 = -12, spin = reduce ? 0 : 0.06, drag = null, t0 = performance.now();
    const vec = (lat, lon) => [Math.cos(lat * R) * Math.cos(lon * R), Math.cos(lat * R) * Math.sin(lon * R), Math.sin(lat * R)];
    const toLL = ([x, y, z]) => [Math.asin(clamp(z, -1, 1)) / R, Math.atan2(y, x) / R];
    function proj(lat, lon, alt = 1) {
      const p = lat * R, l = (lon - lon0) * R, p0 = lat0 * R;
      const cosc = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l);
      return [alt * Math.cos(p) * Math.sin(l), -alt * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l)), cosc];
    }
    function draw(now) {
      const { w, h } = fitCanvas(c);
      const s = Math.min(w, h) * 0.42, cx = w / 2, cy = h / 2;
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = Math.max(1, w / 900);
      // outline
      ctx.strokeStyle = "rgba(15,15,13,.85)";
      ctx.beginPath(); ctx.arc(cx, cy, s, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(15,15,13,.18)";
      ctx.setLineDash([2, 6]); ctx.beginPath(); ctx.arc(cx, cy, s * 1.14, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      // graticule
      ctx.strokeStyle = "rgba(15,15,13,.28)";
      const line = (pts) => { ctx.beginPath(); let pen = false; for (const [la, lo] of pts) { const [x, y, v] = proj(la, lo); if (v > 0) { pen ? ctx.lineTo(cx + x * s, cy + y * s) : ctx.moveTo(cx + x * s, cy + y * s); pen = true; } else pen = false; } ctx.stroke(); };
      for (let lo = -180; lo < 180; lo += 15) { const pts = []; for (let la = -90; la <= 90; la += 3) pts.push([la, lo]); line(pts); }
      for (let la = -75; la <= 75; la += 15) { const pts = []; for (let lo = -180; lo <= 180; lo += 3) pts.push([la, lo]); line(pts); }
      // equator & tropic emphasis
      ctx.strokeStyle = "rgba(15,15,13,.55)"; { const pts = []; for (let lo = -180; lo <= 180; lo += 2) pts.push([0, lo]); line(pts); }
      // arcs
      const a = vec(...home);
      const tt = (now - t0) / 1000;
      cities.forEach(([name, la, lo], i) => {
        if (i === 0) return;
        const b = vec(la, lo);
        const dot = clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1), om = Math.acos(dot), so = Math.sin(om) || 1;
        const N = 60; const pts = [];
        for (let k = 0; k <= N; k++) {
          const f = k / N, A = Math.sin((1 - f) * om) / so, B = Math.sin(f * om) / so;
          const v = [a[0] * A + b[0] * B, a[1] * A + b[1] * B, a[2] * A + b[2] * B];
          const [la2, lo2] = toLL(v); pts.push([la2, lo2, 1 + 0.2 * Math.sin(Math.PI * f) * Math.min(1, om) / Math.max(1, om * om)]);
        }
        ctx.strokeStyle = "rgba(255,79,31,.6)"; ctx.lineWidth = Math.max(1, w / 800);
        ctx.beginPath(); let pen = false;
        for (const [la2, lo2, al] of pts) { const [x, y, v] = proj(la2, lo2, al); const vis = v > -0.15 || Math.hypot(x, y) > 1; if (vis) { pen ? ctx.lineTo(cx + x * s, cy + y * s) : ctx.moveTo(cx + x * s, cy + y * s); pen = true; } else pen = false; }
        ctx.stroke();
        // pulse
        const f = ((tt * 0.25 + i * 0.137) % 1); const idx = Math.floor(f * N);
        const [pl, plo, pal] = pts[idx]; const [px, py, pv] = proj(pl, plo, pal);
        if (pv > -0.15 || Math.hypot(px, py) > 1) { ctx.fillStyle = "#FF4F1F"; ctx.beginPath(); ctx.arc(cx + px * s, cy + py * s, Math.max(2, w / 300), 0, Math.PI * 2); ctx.fill(); }
      });
      // cities
      const fs = Math.max(10, Math.round(w / 95));
      ctx.font = `${fs}px "JetBrains Mono", monospace`;
      const boxes = [];
      cities.forEach(([name, la, lo], i) => {
        const [x, y, v] = proj(la, lo); if (v <= 0) return;
        const X = cx + x * s, Y = cy + y * s, r = i === 0 ? w / 120 : w / 300;
        ctx.fillStyle = i === 0 ? "#FF4F1F" : "#F1EFE8"; ctx.strokeStyle = "#0F0F0D"; ctx.lineWidth = Math.max(1, w / 900);
        ctx.beginPath(); ctx.arc(X, Y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (i === 0) { ctx.beginPath(); ctx.arc(X, Y, r * (2 + Math.sin(tt * 2)), 0, Math.PI * 2); ctx.strokeStyle = "rgba(255,79,31,.6)"; ctx.stroke(); }
        // label only where it does not collide with one already drawn (São Paulo first)
        const label = name.toUpperCase(), lw = ctx.measureText(label).width;
        const hit = (b) => boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
        const right = [X + r + 5, Y - fs * 0.75, X + r + 7 + lw, Y + fs * 0.4], left = [X - r - 7 - lw, right[1], X - r - 5, right[3]];
        if (i !== 0 && v < 0.25) return;
        const box = i === 0 || !hit(right) ? right : !hit(left) ? left : null;
        if (!box) return;
        boxes.push(box);
        ctx.fillStyle = `rgba(15,15,13,${0.35 + v * 0.6})`; ctx.fillText(label, box[0] + 1, Y + 4);
      });
    }
    let last = performance.now();
    function loop(now) {
      const dt = Math.min(64, now - last); last = now;
      if (isVis() !== false) { if (!drag) lon0 += spin * dt * 0.06 * (reduce ? 0 : 1); draw(now); }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
    c.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, lon: lon0, lat: lat0 }; c.setPointerCapture(e.pointerId); });
    c.addEventListener("pointermove", (e) => { if (!drag) return; lon0 = drag.lon - (e.clientX - drag.x) * 0.35; lat0 = clamp(drag.lat + (e.clientY - drag.y) * 0.35, -80, 80); });
    const end = () => { drag = null; };
    c.addEventListener("pointerup", end); c.addEventListener("pointercancel", end);
  })();

  /* ---------------- draggable windows ---------------- */
  $$("[data-win]").forEach((win) => {
    const bar = $("[data-drag]", win); if (!bar || coarse) return;
    let s = null, x = 0, y = 0;
    bar.addEventListener("pointerdown", (e) => { if (e.button !== 0) return; s = { px: e.clientX, py: e.clientY, x, y }; bar.setPointerCapture(e.pointerId); win.classList.add("dragging"); });
    bar.addEventListener("pointermove", (e) => {
      if (!s) return;
      x = clamp(s.x + e.clientX - s.px, -400, 400); y = clamp(s.y + e.clientY - s.py, -260, 260);
      win.style.setProperty("--wx", x + "px"); win.style.setProperty("--wy", y + "px");
    });
    const up = () => { s = null; win.classList.remove("dragging"); };
    bar.addEventListener("pointerup", up); bar.addEventListener("pointercancel", up);
    bar.addEventListener("dblclick", () => { x = y = 0; win.style.setProperty("--wx", "0px"); win.style.setProperty("--wy", "0px"); });
  });

  /* ---------------- AI agent replay ---------------- */
  (() => {
    const log = $("#agentLog"), pipe = $("#agentPipe"), day = $("#agentDay"), bar = $("#agentBar"), spark = $("#agentSpark"), status = $("#agentStatus");
    const chans = Object.fromEntries($$("#channels li").map((li) => [li.dataset.ch, { li, n: 0, s: $("span", li) }]));
    const names = Object.keys(chans);
    let timer = 0, running = false, ran = false, state = "idle";
    onLang.push(() => { status.textContent = t("agent." + state); if (!ran) day.textContent = `${t("agent.day")} 00 / 30`; });
    const pad = (n, l = 4) => String(n).padStart(l, "0");
    function line(html) {
      const p = document.createElement("p"); p.innerHTML = html; log.appendChild(p);
      while (log.children.length > 14) log.removeChild(log.firstChild);
    }
    function run() {
      clearInterval(timer); running = true; ran = true; log.innerHTML = "";
      names.forEach((k) => { chans[k].n = 0; chans[k].s.textContent = "0"; chans[k].li.classList.remove("hot"); });
      state = "running"; status.textContent = t("agent.running"); status.classList.add("live");
      line(`<span class="t">00:00</span> <span class="g">agent</span> ${t("agent.loaded")}`);
      line(`<span class="t">00:00</span> <span class="g">agent</span> ${t("agent.armed")} ${names.join(", ")}`);
      const total = 250000, steps = 30 * 6; let i = 0; const pts = [];
      const tickMs = reduce ? 1 : 55;
      timer = setInterval(() => {
        i++;
        const k = names[Math.floor(Math.random() * names.length)], ch = chans[k];
        ch.n++; ch.s.textContent = ch.n;
        names.forEach((n) => chans[n].li.classList.toggle("hot", n === k));
        const vb = t("verbs")[k], d = Math.ceil(i / 6), v = vb[Math.floor(Math.random() * vb.length)];
        if (i % 2 === 0 || reduce) line(`<span class="t">${t("agent.day")} ${pad(d, 2)}</span> <span class="c">${k}</span> lead #${pad(Math.floor(Math.random() * 9000) + 100)} · ${v}`);
        const f = i / steps, val = Math.round(total * (f * f * (3 - 2 * f)) / 1000) * 1000;
        pipe.textContent = "US$" + fmtNum(val);
        day.textContent = `${t("agent.day")} ${pad(d, 2)} / 30`;
        bar.style.width = (f * 100) + "%";
        pts.push(`${(f * 300).toFixed(1)},${(50 - (val / total) * 46).toFixed(1)}`); spark.setAttribute("points", "0,50 " + pts.join(" "));
        if (i >= steps) {
          clearInterval(timer); running = false;
          pipe.textContent = t("agent.final");
          line(`<span class="t">${t("agent.day")} 30</span> <span class="g">done</span> ${t("agent.done")}`);
          state = "complete"; status.textContent = t("agent.complete"); status.classList.remove("live");
          names.forEach((n) => chans[n].li.classList.remove("hot"));
        }
      }, tickMs);
    }
    $("#agentRun").addEventListener("click", run);
    const sec = $("#agent");
    io.observe(sec);
    sec.addEventListener("enter", () => { if (!ran && !running) run(); });
  })();

  /* ---------------- counters ---------------- */
  (() => {
    const sec = $("#records"); io.observe(sec);
    let done = false;
    sec.addEventListener("enter", () => {
      if (done || reduce) return; done = true;
      $$("[data-count]", sec).forEach((el) => {
        const to = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0), t0 = performance.now(), dur = 1600;
        const f = (now) => { const p = clamp((now - t0) / dur, 0, 1), e = 1 - Math.pow(1 - p, 3); el.textContent = (to * e).toFixed(dec); if (p < 1) requestAnimationFrame(f); };
        requestAnimationFrame(f);
      });
    });
  })();

  /* ---------------- terrain ---------------- */
  (() => {
    const c = $("#terrain"), ctx = c.getContext("2d"), isVis = watch(c);
    const peaks = [[0.12, 0.9], [0.3, 0.55], [0.47, 0.7], [0.62, 0.45], [0.78, 0.8], [0.9, 0.5]];
    function hgt(x, z, t) {
      let v = 0;
      for (const [px, pa] of peaks) { const dx = (x - px) * 9, dz = (z - 0.45) * 5; v += pa * Math.exp(-(dx * dx + dz * dz)); }
      v += 0.06 * Math.sin(x * 40 + t * 0.6) * Math.sin(z * 18 - t * 0.4);
      return v;
    }
    function draw(now) {
      const { w, h } = fitCanvas(c); const t = reduce ? 0 : now / 1000;
      ctx.clearRect(0, 0, w, h);
      const rows = 34, cols = 140, horizon = h * 0.42;
      for (let r = 0; r < rows; r++) {
        const z = r / (rows - 1), persp = 0.25 + z * 0.75, y0 = horizon + Math.pow(z, 1.6) * (h - horizon) * 0.95;
        ctx.strokeStyle = `rgba(241,239,232,${0.08 + z * 0.35})`; ctx.lineWidth = 1;
        ctx.beginPath();
        for (let k = 0; k <= cols; k++) {
          const x = k / cols, X = w / 2 + (x - 0.5) * w * (0.6 + persp * 0.9), Y = y0 - hgt(x, z, t) * h * 0.38 * persp;
          k ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
        }
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(255,79,31,.55)"; ctx.beginPath(); ctx.moveTo(0, horizon); ctx.lineTo(w, horizon); ctx.stroke();
    }
    const loop = (now) => { if (isVis()) draw(now); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  })();

  /* ---------------- brand wall: flicker, plus moving lanes in vertical mode ---------------- */
  (() => {
    const wall = $("#wall"), sec = $("#brands"), isVis = watch(sec);
    const src = $$("li:not(.more)", wall);
    const N = 4, rows = Array.from({ length: N }, () => []);
    src.forEach((li, i) => rows[i % N].push(li));
    // phones get four lanes of names that slide sideways as you scroll; the list stays for screen readers
    const lanesEl = document.createElement("div");
    lanesEl.className = "lanes"; lanesEl.setAttribute("aria-hidden", "true");
    lanesEl.innerHTML = rows.map((r) => `<div class="lane">${r.map((li) => `<span${li.classList.contains("new") ? ' class="new"' : ""}>${li.innerHTML}</span>`).join("")}</div>`).join("");
    wall.after(lanesEl);
    const lanes = $$(".lane", lanesEl);
    function move() {
      if (!V || reduce) return;
      const r = sec.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
      const f = clamp((innerHeight - r.top) / (innerHeight + r.height), 0, 1), w = lanesEl.clientWidth;
      lanes.forEach((l, i) => { const span = Math.max(0, l.offsetWidth - w); l.style.transform = `translate3d(${(-(i % 2 ? 1 - f : f) * span).toFixed(1)}px,0,0)`; });
    }
    addEventListener("scroll", move, { passive: true }); addEventListener("resize", move); move();
    if (reduce) return;
    setInterval(() => {
      if (!isVis()) return;
      $$(".lit", sec).forEach((x) => x.classList.remove("lit"));
      pickOne(V ? $$("span", lanesEl) : src).classList.add("lit");
    }, 900);
  })();

  /* ---------------- Metrix tabs ---------------- */
  (() => {
    const tabs = $$('.tabs [role="tab"]');
    const select = (t) => {
      tabs.forEach((x) => { const on = x === t; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute("aria-controls")).hidden = !on; });
    };
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => select(t));
      t.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); const n = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length]; select(n); n.focus(); }
      });
    });
  })();

  /* ---------------- contact tunnel ---------------- */
  (() => {
    const g = $("#tunnel"); let html = "";
    for (let i = 0; i < 14; i++) { const r = 20 + i * i * 1.45; html += `<rect x="${300 - r}" y="${300 - r}" width="${r * 2}" height="${r * 2}" opacity="${(1 - i / 16).toFixed(2)}" stroke-width="1"/>`; }
    for (let i = 0; i < 4; i++) { const a = [[0, 0], [600, 0], [600, 600], [0, 600]][i]; html += `<line x1="300" y1="300" x2="${a[0]}" y2="${a[1]}" stroke-dasharray="2 5"/>`; }
    html += `<circle cx="300" cy="300" r="5" fill="#FF4F1F" stroke="none"/>`;
    g.innerHTML = html;
    if (!reduce) { let a = 0; const sec = $("#contact"), isVis = watch(sec); const f = () => { if (isVis()) { a += 0.08; g.setAttribute("transform", `rotate(${a} 300 300)`); } requestAnimationFrame(f); }; requestAnimationFrame(f); }
  })();

  /* ---------------- synth: scales, roots and waveforms ---------------- */
  (() => {
    const SCALES = {
      ionian: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
      mixolydian: [0, 2, 4, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10], locrian: [0, 1, 3, 5, 6, 8, 10],
      harmonic: [0, 2, 3, 5, 7, 8, 11], melodic: [0, 2, 3, 5, 7, 9, 11], phrygdom: [0, 1, 4, 5, 7, 8, 10], double: [0, 1, 4, 5, 7, 8, 11], hungarian: [0, 2, 3, 6, 7, 8, 11],
      hirajoshi: [0, 2, 3, 7, 8], insen: [0, 1, 5, 7, 10], iwato: [0, 1, 5, 6, 10], pelog: [0, 1, 3, 7, 8],
      penta: [0, 2, 4, 7, 9], minpenta: [0, 3, 5, 7, 10], blues: [0, 3, 5, 6, 7, 10], whole: [0, 2, 4, 6, 8, 10],
    };
    const NOTES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
    const WAVES = ["warm", "sine", "triangle", "square", "sawtooth"];
    const pref = (() => { try { return JSON.parse(store.get("rp-synth") || "{}"); } catch { return {}; } })();
    let scale = SCALES[pref.scale] ? pref.scale : "dorian", root = NOTES[pref.root] ? +pref.root : 0, wave = WAVES.includes(pref.wave) ? pref.wave : "warm";
    const selScale = $("#sScale"), selRoot = $("#sRoot"), selWave = $("#sWave"), descEl = $("#sDesc"), padsEl = $("#pads");
    const keys = "asdfghjk";
    const semi = (i) => { const sc = SCALES[scale]; return root + sc[i % sc.length] + 12 * Math.floor(i / sc.length); };
    function buildPads() {
      padsEl.innerHTML = Array.from({ length: 8 }, (_, i) => `<button type="button" data-i="${i}"><kbd>${keys[i].toUpperCase()}</kbd>${NOTES[semi(i) % 12]}</button>`).join("");
    }
    function texts() {
      const S = t("scales"), Y = t("synth");
      selScale.innerHTML = Object.keys(SCALES).map((k) => `<option value="${k}">${S[k][0]}</option>`).join("");
      selScale.value = scale;
      selRoot.innerHTML = NOTES.map((n, i) => `<option value="${i}">${n}</option>`).join(""); selRoot.value = String(root);
      selWave.innerHTML = WAVES.map((w) => `<option value="${w}">${Y.waves[w]}</option>`).join(""); selWave.value = wave;
      $("#sScaleL").textContent = Y.scale; $("#sRootL").textContent = Y.root; $("#sWaveL").textContent = Y.wave; $("#scaleRun").textContent = Y.run;
      descEl.textContent = S[scale][1];
    }
    const remember = () => store.set("rp-synth", JSON.stringify({ scale, root, wave }));
    selScale.addEventListener("change", () => { scale = selScale.value; descEl.textContent = t("scales")[scale][1]; buildPads(); remember(); runScale(); });
    selRoot.addEventListener("change", () => { root = +selRoot.value; buildPads(); remember(); });
    selWave.addEventListener("change", () => { wave = selWave.value; remember(); note(0, 0.6); });

    let ac = null, an = null, master = null;
    const c = $("#scope"), ctx = c.getContext("2d"), isVis = watch(c);
    function audio() {
      if (ac) return ac;
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ac = new AC(); master = ac.createGain(); master.gain.value = 0.22;
      const delay = ac.createDelay(); delay.delayTime.value = 0.28; const fb = ac.createGain(); fb.gain.value = 0.32;
      an = ac.createAnalyser(); an.fftSize = 2048;
      master.connect(an); master.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(an); an.connect(ac.destination);
      return ac;
    }
    function note(st, len = 0.9) {
      const a = audio(); if (!a) return; if (a.state === "suspended") a.resume();
      const f = 261.63 * Math.pow(2, st / 12), t0 = a.currentTime;
      const g = a.createGain(), lp = a.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.setValueAtTime(wave === "square" || wave === "sawtooth" ? 3200 : 2400, t0); lp.frequency.exponentialRampToValueAtTime(500, t0 + len);
      const peak = wave === "sine" ? 0.7 : wave === "square" ? 0.28 : 0.5;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
      const oscs = [];
      if (wave === "warm") {
        const o1 = a.createOscillator(), o2 = a.createOscillator(), g2 = a.createGain();
        o1.type = "triangle"; o2.type = "sawtooth"; o1.frequency.value = f; o2.frequency.value = f * 1.004; g2.gain.value = 0.25;
        o1.connect(g); o2.connect(g2); g2.connect(g); oscs.push(o1, o2);
      } else { const o = a.createOscillator(); o.type = wave; o.frequency.value = f; o.connect(g); oscs.push(o); }
      g.connect(lp); lp.connect(master);
      oscs.forEach((o) => { o.start(t0); o.stop(t0 + len + 0.05); });
    }
    const flash = (b) => { if (!b) return; b.classList.add("on"); setTimeout(() => b.classList.remove("on"), 160); };
    const padAt = (i) => $(`button[data-i="${i}"]`, padsEl);
    const play = (i, len) => { note(semi(i), len); flash(padAt(i)); };
    padsEl.addEventListener("pointerdown", (e) => { const b = e.target.closest("[data-i]"); if (b) play(+b.dataset.i); });
    padsEl.addEventListener("keydown", (e) => { const b = e.target.closest("[data-i]"); if (b && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); play(+b.dataset.i); } });
    addEventListener("keydown", (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || !$("#term").hidden || $("dialog[open]")) return;
      const tg = e.target; if (tg && (tg.tagName === "INPUT" || tg.tagName === "SELECT" || tg.tagName === "TEXTAREA")) return;
      const i = keys.indexOf(e.key.toLowerCase()); if (i < 0 || !isVis()) return;
      play(i);
    });
    let runTimer = [];
    function runScale() {
      runTimer.forEach(clearTimeout); runTimer = [];
      const n = SCALES[scale].length, seq = [...Array(n + 1).keys(), ...Array.from({ length: n }, (_, i) => n - 1 - i)];
      seq.forEach((i, k) => runTimer.push(setTimeout(() => play(i, 0.5), k * 150)));
    }
    $("#scaleRun").addEventListener("click", runScale);
    $("#chord").addEventListener("click", () => { [0, 2, 4, 6].forEach((i, k) => setTimeout(() => play(i, 2.2), k * 70)); });
    function scope(now) {
      if (isVis()) {
        const { w, h } = fitCanvas(c);
        ctx.fillStyle = "#0F0F0D"; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "rgba(241,239,232,.1)"; ctx.lineWidth = 1;
        for (let x = 0; x < w; x += w / 12) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
        for (let y = 0; y < h; y += h / 6) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
        ctx.strokeStyle = "#FF4F1F"; ctx.lineWidth = Math.max(1.5, w / 500); ctx.beginPath();
        if (an) {
          const buf = new Uint8Array(an.fftSize); an.getByteTimeDomainData(buf);
          for (let i = 0; i < buf.length; i++) { const x = i / buf.length * w, y = h / 2 + (buf[i] - 128) / 128 * h * 0.9; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        } else {
          const tt = reduce ? 0 : now / 1000;
          for (let i = 0; i <= 200; i++) { const x = i / 200 * w, y = h / 2 + Math.sin(i / 200 * Math.PI * 6 + tt * 2) * h * 0.06; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        }
        ctx.stroke();
      }
      requestAnimationFrame(scope);
    }
    requestAnimationFrame(scope);
    buildPads();
    onLang.push(texts);
  })();

  /* ---------------- AI slop generator ---------------- */
  // A post is a list of [text, kind] parts. kind: 0 plain, 1 slop, 2 "it's not X, it's Y".
  // Built from templates and word pools, and it avoids reusing anything picked recently, so posts rarely repeat.
  const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
  const recentSlop = [];
  function fresh(pool) {
    let x = pickOne(pool);
    for (let i = 0; i < 10 && recentSlop.includes(x); i++) x = pickOne(pool);
    recentSlop.push(x); if (recentSlop.length > 80) recentSlop.shift();
    return x;
  }
  function slopParts() {
    const S = t("slop");
    const cap = (v) => v.charAt(0).toUpperCase() + v.slice(1);
    const fix = (v) => S.fix.reduce((acc, [a, b]) => acc.split(a).join(b), " " + v).slice(1);
    const fill = (str) => str.replace(/\{(\w+)\}/g, (m, k) => {
      if (k === "n") return String(12 + Math.floor(Math.random() * 188));
      const low = k.charAt(0).toLowerCase() + k.slice(1);
      if (!S[low]) return m;
      const v = fill(fresh(S[low]));
      return k === low ? v : cap(v);
    });
    const line = (pool) => fix(fill(fresh(pool)));
    const sprinkle = (v) => (Math.random() < 0.4 && !/\p{Extended_Pictographic}/u.test(v) ? v + " " + fresh(S.emoji) : v);
    function list() {
      const k = 3 + Math.floor(Math.random() * 3);
      const items = S.lessons.slice().sort(() => Math.random() - 0.5).slice(0, k);
      const arrows = Math.random() < 0.4;
      return fill(fresh(S.lhead)).replace("{k}", k).replace(/\{k\}/g, k) + "\n" + items.map((x, i) => (arrows ? "→ " : `${i + 1}. `) + x).join("\n");
    }
    const make = {
      open: () => [fresh(S.open), 1],
      story: () => [fill(fresh(S.story)), 1],
      nx: () => [sprinkle(line(S.nxT)), 2],
      buzz: () => [line(S.buzzT), 1],
      ann: () => [line(S.annT), 1],
      list: () => [list(), 0],
      close: () => [fresh(S.close), 1],
      tags: () => [S.tags.slice().sort(() => Math.random() - 0.5).slice(0, 3 + Math.floor(Math.random() * 3)).join(" "), 1],
    };
    const shapes = [
      ["open", "nx", "buzz", "list", "nx", "close", "tags"],
      ["story", "buzz", "list", "close", "tags"],
      ["open", "story", "nx", "buzz", "close", "tags"],
      ["ann", "nx", "list", "buzz", "close", "tags"],
      ["story", "nx", "nx", "list", "close", "tags"],
      ["open", "buzz", "nx", "list", "close", "tags"],
    ];
    const shape = pickOne(shapes), out = [];
    shape.forEach((p, i) => { if (i) out.push([p === "tags" ? "\n" : "\n\n", 0]); out.push(make[p]()); });
    return out;
  }
  (() => {
    const out = $("#slopOut"), box = $("#slopBox"), gen = $("#slopGen"), hl = $("#slopHl");
    const sDash = $("#sDash"), sNx = $("#sNx"), sEmo = $("#sEmo"), sBar = $("#sBar"), sPct = $("#sPct");
    const emoRe = /\p{Extended_Pictographic}/gu;
    const esc = (v) => v.replace(/[<>&]/g, (m) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[m]));
    let parts = [], shown = 0, total = 0, timer = 0, made = false;
    function render() {
      let left = shown, html = "", txt = "", nx = 0;
      for (const [chars, kind] of parts) {
        if (left <= 0) break;
        const piece = chars.slice(0, left).join(""); left -= chars.length;
        txt += piece; if (kind === 2) nx++;
        html += kind ? `<mark>${esc(piece)}</mark>` : esc(piece);
      }
      out.innerHTML = html + (shown < total ? '<i class="caret"></i>' : "");
      box.classList.toggle("done", shown >= total && total > 0);
      out.scrollTop = out.scrollHeight;
      const dash = (txt.match(/—/g) || []).length, emo = (txt.match(emoRe) || []).length;
      sDash.textContent = dash; sNx.textContent = nx; sEmo.textContent = emo;
      const pct = Math.min(99, Math.round((shown / (total || 1)) * (40 + dash * 6 + emo * 3 + nx * 8)));
      sBar.style.width = pct + "%"; sPct.textContent = pct + "%";
    }
    function generate(instant) {
      clearInterval(timer); made = true;
      parts = slopParts().map(([txt, kind]) => [Array.from(txt), kind]);
      total = parts.reduce((n, p) => n + p[0].length, 0); shown = instant || reduce ? total : 0;
      render();
      if (shown < total) timer = setInterval(() => { shown = Math.min(total, shown + 3); render(); if (shown >= total) clearInterval(timer); }, 18);
    }
    gen.addEventListener("click", () => generate(false));
    hl.addEventListener("click", () => { const on = out.classList.toggle("hl"); hl.setAttribute("aria-pressed", on ? "true" : "false"); });
    const sec = $("#slop"); io.observe(sec);
    sec.addEventListener("enter", () => { if (!made) generate(false); });
    onLang.push(() => { if (made) generate(true); });
  })();

  /* ---------------- game: Revenue Engine ----------------
     v3. You start alone. Founder actions cost hours and some cost trust. Projects unlock once and then disappear.
     People ask for raises, envy each other, get poached, burn out and fear the AI. Partners resell for you.
     With enough AI tuning the AI hires for you, then replaces everyone with agents.
     After the IPO or full autonomy you start over with a legacy boost. Saved in localStorage. */
  (() => {
    const KEY = "rp-engine-v3", DAY = 20, AI_MAX = 50; // DAY = real seconds per game day
    const TAM = [2000, 15000, 120000, 1500000];
    const MARKET_COST = [25000, 400000, 5e6];
    const ROUNDS = [{ amt: 150000, mult: 2.5, cust: 15, rev: 15 }, { amt: 1.5e6, mult: 3, cust: 80, rev: 120 }, { amt: 12e6, mult: 3, cust: 500, rev: 900 }, { amt: 60e6, mult: 3.5, cust: 4000, rev: 7000 }];
    const ROLES = {
      assistant: { fee: 150, sal: 0.4, dur: 2.5, show: (s) => s.cust >= 1 || !!s.flags.cust1 },
      ae: { fee: 600, sal: 1.5, dur: 6, show: (s) => s.team.assistant >= 1 },
      bdr: { fee: 450, sal: 1, dur: 4, show: (s) => s.team.ae >= 1 },
      support: { fee: 350, sal: 0.7, dur: 5, show: (s) => s.cust >= 8 },
      am: { fee: 1000, sal: 1.3, dur: 7, show: (s) => s.cust >= 25 },
      marketer: { fee: 2500, sal: 1.6, dur: 10, show: (s) => s.round >= 1 },
      pm: { fee: 4000, sal: 2.2, dur: 14, show: (s) => !!s.pj.partner },
      spec: { fee: 9000, sal: 4, dur: 8, show: (s) => !!s.pj.agents },
      agent: { fee: 2000, sal: 0.6, dur: 2, show: (s) => !!s.pj.agents },
    };
    const ROLE_IDS = Object.keys(ROLES), HUMAN = ROLE_IDS.filter((r) => r !== "agent");
    const ACTS = { call: 0.5, email: 0.25, link: 0.1, post: 2, aipost: 0.1, tune: 1.5, follow: 0.3, pitch: 1, deal: 1, revive: 1, ppitch: 2, pengage: 1, pmanage: 1.5 };
    const PARTNER_ACTS = ["ppitch", "pengage", "pmanage"];
    // one-time projects, Universal Paperclips style: they show up, you pay, they vanish
    const PROJ = [
      { id: "crm", h: 3, c: 0, show: (s) => s.cust >= 1 },
      { id: "inbox", h: 3, c: 800, show: (s) => s.ai >= 5 && !!s.flags.queue },
      { id: "script", h: 4, c: 0, show: (s) => s.stat.calls >= 12 },
      { id: "cases", h: 6, c: 200, show: (s) => s.cust >= 5 },
      { id: "annual", h: 8, c: 1500, show: (s) => s.cust >= 15 },
      { id: "adv", h: 4, c: 6000, show: (s) => s.ai >= 10 },
      { id: "partner", h: 10, c: 20000, show: (s) => s.phase >= 1 || s.cust >= 60 },
      { id: "agents", h: 6, c: 60000, show: (s) => s.pj.adv && s.ai >= 20 },
      { id: "autohr", h: 6, c: 300000, show: (s) => s.pj.agents && s.ai >= 30 },
    ];
    // people situations: options in button order, and what happens if you ignore the card
    const EV_OPTS = { raise: ["give", "no", "fire"], envy: ["give", "all", "no"], slack: ["coach", "fire", "ignore"], poach: ["counter", "let"], burn: ["off", "ignore"], fear: ["promise", "honest", "train"], viral: ["ride", "skip"], rfp: ["answer", "pass"], outage: ["credit", "blame"], algo: ["adapt", "more"], podcast: ["go", "decline"], sprinklr: ["value", "discount", "walk"] };
    const EV_DEF = { raise: "no", envy: "no", slack: "ignore", poach: "let", burn: "ignore", fear: "silence", sprinklr: "walk", viral: "skip", rfp: "pass", outage: "blame", algo: "more", podcast: "decline" };
    // situations that don't involve a specific employee
    const NOSTAFF = new Set(["sprinklr", "viral", "rfp", "outage", "algo", "podcast"]);
    const EV_TTL = 40;
    const NAMES = ["Ana", "Bruno", "Camila", "Diego", "Fernanda", "Gabriel", "Isabela", "João", "Larissa", "Mateo", "Natalia", "Pedro", "Rafaela", "Santiago", "Sofía", "Thiago", "Valentina", "Lucas", "Mariana", "Rodrigo", "Carla", "Andrés", "Beatriz", "Felipe", "Lucía", "Tomás", "Paula", "Martín", "Renata", "Emilio", "Juliana", "Hugo"];
    const fresh0 = (legacy = 0) => ({ cash: 300 * (1 + legacy), earned: 0, hours: 8, trust: 50, morale: 70, fear: 0, leads: 0, hot: 0, meet: 0, opps: 0, stale: 0, conns: 0, fol: 0, cfol: 0, heat: 0, inb: 0, queue: 0, phealth: 100, cust: 0, partners: 0,
      ai: Math.min(9, legacy * 3), phase: 0, round: 0, quota: null, legacy, disc: 0, team: Object.fromEntries(ROLE_IDS.map((r) => [r, 0])), staff: [], uid: 0,
      pj: {}, stat: { calls: 0 }, acc: {}, flags: {}, ev: null, evNext: 60, log: [], day: 0, t: Date.now() });
    let s = fresh0(), toastMsg = "", logDirty = true, coKey = "", pjKey = "", evKey = "";
    try {
      const saved = JSON.parse(store.get(KEY) || "null");
      if (saved && typeof saved === "object") {
        const b = fresh0();
        s = Object.assign(b, saved, { team: Object.assign(b.team, saved.team || {}), stat: Object.assign(b.stat, saved.stat || {}), pj: saved.pj || {}, flags: saved.flags || {}, acc: saved.acc || {} });
        if (!Array.isArray(s.staff)) s.staff = [];
      }
    } catch {}
    const G = () => t("g2");
    const fill = (str, o) => String(str).replace(/\{(\w+)\}/g, (m, k) => (k in o ? o[k] : m));
    const big = (n) => {
      if (!isFinite(n)) return "∞";
      const a = Math.abs(n);
      if (a < 1000) return a < 10 && n % 1 ? n.toFixed(1) : String(Math.floor(n));
      const u = ["K", "M", "B", "T", "Qa"]; let i = -1, v = n;
      while (Math.abs(v) >= 1000 && i < u.length - 1) { v /= 1000; i++; }
      return v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0) + u[i];
    };
    const money = (n) => (n < 0 ? "−US$" : "US$") + big(Math.abs(n));
    const hrs = (h) => (Math.round(h * 10) / 10) + "h";
    const roll = (p) => Math.random() < p;
    const clampS = () => {
      s.trust = clamp(s.trust, 0, 100); s.morale = clamp(s.morale, 0, 100); s.fear = clamp(s.fear, 0, 100);
      s.cust = Math.max(0, Math.min(TAM[s.phase], s.cust)); s.partners = Math.max(0, s.partners); s.phealth = clamp(s.phealth, 0, 100);
    };
    const say = (k, o) => { s.log.push(o ? { k, o } : { k }); if (s.log.length > 30) s.log.shift(); logDirty = true; };
    const toast = (k, o) => { toastMsg = fill(G().toast[k], o || {}); };
    const room = () => Math.max(0, 1 - s.cust / TAM[s.phase]);
    const prod = () => Math.max(0.2, 0.6 + s.morale / 125 - s.fear / 300);
    const botProd = () => 1 + 0.25 * s.team.spec;
    const hoursCap = () => 8 + 1.5 * Math.min(4, s.team.assistant) + (s.pj.adv ? 4 : 0);
    const regen = () => 0.4 * (1 + 0.15 * s.legacy);
    const replyP = () => clamp(0.15 + s.ai * 0.006 + s.trust / 500, 0, 0.6);
    const closeP = () => clamp(0.25 + Math.min(0.15, 0.03 * s.team.bdr) + s.trust / 400 + Math.min(0.1, s.ai * 0.004) + (s.pj.cases ? 0.05 : 0), 0.05, 0.75);
    const arpc = () => (s.pj.annual ? 1.25 : 1) * (1 + 0.1 * Math.min(s.team.am, s.cust / 40)) * (1 + 0.5 * s.legacy) * (1 - s.disc);
    const revenue = () => s.cust * arpc();
    const sal = (p) => ROLES[p.r].sal * (p.m || 1);
    const payroll = () => s.staff.reduce((a, p) => a + sal(p), 0) + s.team.agent * ROLES.agent.sal;
    const fee = (r) => Math.ceil(ROLES[r].fee * Math.pow(r === "agent" ? 1.06 : 1.15, s.team[r]));
    // LinkedIn: posting heat decays over time; too much heat reads as spam and kills reach
    const reach = () => clamp(1.3 - s.heat * 0.15, 0.2, 1);
    const engage = () => clamp(2 + s.trust / 20 + s.ai * 0.05 - s.heat * 1.5, 0.2, 12);
    const marketCost = () => Math.round(MARKET_COST[s.phase] * (1 - Math.min(0.6, s.partners * 0.03)));
    const replacing = () => !!s.pj.autohr && s.ai >= 40;
    const speed = () => (s.pj.adv ? 0.6 : 1);
    const cost = (a) => (a === "tune" ? ACTS.tune + 0.3 * s.ai : a === "email" && s.ai >= 3 ? 0.1 : ACTS[a]) * speed();
    const tuneCash = () => (s.ai >= 10 ? Math.round(40 * Math.pow(1.22, s.ai - 10)) : 0);
    const byId = (id) => s.staff.find((p) => p.id === id);

    // ---- people ----
    function addStaff(r) {
      const used = new Set(s.staff.map((x) => x.n));
      const n = NAMES.find((x) => !used.has(x) && roll(0.3)) || NAMES.find((x) => !used.has(x)) || pickOne(NAMES);
      const p = { id: ++s.uid, n, r, m: 1 };
      s.staff.push(p); s.team[r]++;
      return p;
    }
    function leave(p) {
      const i = s.staff.indexOf(p); if (i < 0) return;
      s.staff.splice(i, 1); s.team[p.r] = Math.max(0, s.team[p.r] - 1);
    }
    function fire(p) { s.cash -= sal(p) * DAY * 3; s.morale -= 3; s.fear += 2; leave(p); }

    // ---- simulation ----
    function work(r, k) {
      const rm = room();
      if (r === "assistant") { const m = s.pj.adv ? 2 : 1; s.leads += k * m * 0.3 * replyP() * rm; s.conns += k * m * 0.4; s.queue = Math.max(0, s.queue - k * m * 0.3); }
      else if (r === "support") s.queue = Math.max(0, s.queue - k * 0.2);
      else if (r === "bdr") { let n = k; const h = Math.min(s.hot, n); s.hot -= h; n -= h; s.meet += h * 0.45; const c = Math.min(s.leads, n); s.leads -= c; n -= c; s.meet += c * 0.15; s.meet += n * 0.04 * rm; s.trust -= n * (s.pj.script ? 0.08 : 0.15); }
      else if (r === "ae") { let n = k; const o = Math.min(s.opps, n); s.opps -= o; n -= o; s.cust += o * closeP(); const u = Math.min(s.meet, n); s.meet -= u; s.cust += u * closeP() * 0.7; }
      else if (r === "marketer") { s.cfol += k * 15 * (1 + s.ai * 0.05); s.trust += k * 0.3; }
      else if (r === "pm") { s.phealth += k * 8; s.partners += k * (s.trust > 40 ? 0.5 : 0.2); }
      else if (r === "spec") s.fear -= k * 0.5;
      else if (r === "agent") { const use = Math.min(s.meet, k * 0.5); s.meet -= use; s.cust += use * closeP() * 0.7; s.meet += (k - use) * 0.1 * rm; s.leads += k * 0.2 * rm; s.queue = Math.max(0, s.queue - k * 0.5); }
    }
    function aiHR() {
      if (replacing()) {
        if (!s.flags.repl) { s.flags.repl = 1; say("replaceStart"); }
        const pool = s.staff.filter((p) => p.r !== "spec"), target = pool.length ? pool : s.ai >= AI_MAX ? s.staff : [];
        if (target.length && roll(0.5)) {
          const p = pickOne(target);
          leave(p); s.team.agent++; s.morale -= 3; s.fear += 4; s.trust -= 0.3; say("replaced", { n: p.n });
          if (s.flags.promise === 1) { s.flags.promise = 2; s.morale -= 20; s.trust -= 8; say("broken"); }
        }
        const f = fee("agent"); if (s.cash > f * 2) { s.cash -= f; s.team.agent++; }
        if (!s.staff.length && s.ai >= AI_MAX && !s.flags.auto) { s.flags.auto = 1; say("autonomy"); }
        return;
      }
      const W = { bdr: 2, ae: 2, support: 1.5, am: 1, assistant: 0.6, marketer: 0.6, pm: 0.6, spec: 0.5 };
      const opts = HUMAN.filter((r) => ROLES[r].show(s) && s.cash > fee(r) * 2).sort((a, b) => s.team[a] / W[a] - s.team[b] / W[b]);
      if (!opts.length) return;
      const r = opts[0]; s.cash -= fee(r);
      const p = addStaff(r); say("aiHire", { n: p.n, r });
    }
    function step(dt) {
      s.day += dt;
      s.hours = Math.min(hoursCap(), s.hours + regen() * dt);
      const rm = room();
      const conv = s.conns * 0.004 * dt;
      s.conns -= conv; s.leads += conv * 0.15 * rm; // most accepted invites never reply
      // followers who engage turn into inbound leads
      const inbound = ((s.fol + s.cfol) * engage() / 100) * 0.0006 * reach() * rm * dt;
      s.hot += inbound; s.inb += inbound;
      s.heat = Math.max(0, s.heat - 0.02 * dt);
      if (s.pj.inbox) s.queue = Math.max(0, s.queue - 0.2 * dt);
      if (s.queue > 0) s.trust -= s.queue * 0.00005 * dt;
      // resellers bring customers, faster in bigger markets; they drift away without partner managers or trust
      if (s.partners > 0) {
        s.cust += s.partners * 0.01 * rm * (1 + 0.5 * s.phase) * (s.phealth / 100) * dt;
        s.phealth -= 0.05 * dt * s.partners / (1 + 4 * s.team.pm + 0.5 * s.team.agent);
        if (s.phealth < 40 || s.trust < 30) s.partners -= s.partners * 0.01 * dt;
      }
      const p = prod(), bp = botProd();
      ROLE_IDS.forEach((r) => {
        if (!s.team[r]) return;
        s.acc[r] = (s.acc[r] || 0) + (dt * (r === "agent" ? bp : p) * s.team[r]) / ROLES[r].dur;
        const k = Math.floor(s.acc[r]); if (k > 0) { s.acc[r] -= k; work(r, k); }
      });
      const cap = 8 + 25 * s.team.support + 10 * s.team.am + 15 * s.team.agent;
      const over = Math.max(0, s.cust - cap) / Math.max(1, s.cust);
      // the first few customers are loyal; churn hits the rest
      s.cust -= (Math.max(0, s.cust - 3) * (0.0006 / (1 + 0.2 * s.team.am)) * (s.pj.annual ? 0.7 : 1) + s.cust * 0.01 * over) * dt;
      if (over > 0.05) { s.trust -= over * 0.3 * dt; if (!s.flags.over) { s.flags.over = 1; say("overload"); } } else s.flags.over = 0;
      const rev = revenue();
      s.cash += (rev - payroll()) * dt; s.earned += rev * dt;
      if (s.cash < 0 && payroll() > 0) { s.morale -= 0.5 * dt; if (!s.flags.late) { s.flags.late = 1; say("payroll"); } } else s.flags.late = 0;
      s.fear -= (0.02 + 0.02 * s.team.spec) * dt;
      s.morale += (70 - s.fear * 0.5 - s.morale) * 0.002 * dt;
      const q = s.quota;
      if (q) {
        const frac = (s.day - q.start) / q.dur, prog = (rev - q.from) / Math.max(1, q.target - q.from);
        s.morale += (prog >= frac ? 0.15 : -0.3) * dt;
        if (s.day >= q.start + q.dur) {
          s.quota = null;
          if (rev >= q.target) { s.morale += 15; s.trust += 5; say("hit"); }
          else {
            s.morale -= 25; s.trust -= 5; say("miss");
            for (let i = 0; i < 1 + Math.floor(Math.random() * 2) && s.staff.length; i++) { const who = pickOne(s.staff); leave(who); say("quit", { n: who.n }); }
          }
        }
      }
      if (s.pj.autohr) { s.acc.hr = (s.acc.hr || 0) + dt; if (s.acc.hr >= 3) { s.acc.hr = 0; aiHR(); } }
      clampS();
    }
    function milestones() {
      const hit = (k, c) => { if (!s.flags[k] && c) { s.flags[k] = 1; say(k); } };
      hit("start", true); hit("cust1", s.cust >= 1); hit("cust10", s.cust >= 10); hit("cust100", s.cust >= 100); hit("cust1000", s.cust >= 1000); hit("partner1", s.partners >= 1);
      const flag = (k, c) => { if (c) s.flags[k] = 1; };
      flag("opp1", s.opps >= 1); flag("stale1", s.stale >= 1); flag("pp", s.cust >= 3);
    }

    // ---- people situations ----
    const openEv = (k, id, id2) => { s.ev = { k, id: id || 0, id2: id2 || 0, ttl: EV_TTL }; evKey = ""; };
    const EV_W = {
      raise: [3, () => s.staff.length >= 3],
      slack: [2, () => s.team.ae + s.team.bdr >= 2],
      poach: [2, () => s.staff.length >= 5 && s.round >= 1],
      burn: [3, () => s.staff.length >= 3 && s.morale < 45],
      fear: [4, () => s.staff.length >= 2 && s.fear >= 20],
      sprinklr: [1.5, () => s.cust >= 20 && s.staff.length >= 2],
      viral: [1, () => s.fol >= 50],
      rfp: [1, () => s.cust >= 10],
      outage: [1, () => s.cust >= 15],
      algo: [0.8, () => s.fol >= 100],
      podcast: [0.8, () => s.trust >= 60 && s.fol >= 80],
    };
    function events(dt) {
      if (s.ev) {
        s.ev.ttl -= dt;
        if (!NOSTAFF.has(s.ev.k) && !byId(s.ev.id)) { s.ev = null; evKey = ""; }
        else if (s.ev.ttl <= 0) decide(-1);
        return;
      }
      if (s.day < s.evNext || s.flags.auto) return;
      s.evNext = s.day + 35 + Math.random() * 40;
      const ok = Object.keys(EV_W).filter((k) => EV_W[k][1]());
      if (!ok.length) return;
      let r = Math.random() * ok.reduce((a, k) => a + EV_W[k][0], 0), k = ok[ok.length - 1];
      for (const x of ok) { r -= EV_W[x][0]; if (r <= 0) { k = x; break; } }
      const pool = k === "slack" ? s.staff.filter((p) => p.r === "ae" || p.r === "bdr") : k === "fear" ? s.staff.filter((p) => p.r !== "spec") : s.staff;
      openEv(k, NOSTAFF.has(k) ? 0 : (pickOne(pool.length ? pool : s.staff) || {}).id);
    }
    function evCost(e, k) {
      const p = byId(e.id);
      if (k === "coach" || k === "go") return { h: 3 * speed() };
      if (k === "ride" || k === "adapt") return { h: 2 * speed() };
      if (k === "answer") return { h: 4 * speed() };
      if (k === "credit") return { c: Math.max(50, Math.round(revenue() * DAY * 2)) };
      if (k === "counter" && p) return { c: Math.round(sal(p) * DAY * 10) };
      if (k === "train") return { c: 3000 * (1 + s.round) };
      return {};
    }
    function decide(i) {
      const e = s.ev; if (!e) return;
      const k = i < 0 ? EV_DEF[e.k] : EV_OPTS[e.k][i], p = byId(e.id), m = byId(e.id2), n = p ? p.n : "";
      if (!NOSTAFF.has(e.k) && !p) { s.ev = null; evKey = ""; return; }
      const x = evCost(e, k);
      if (i >= 0 && x.h && s.hours < x.h) return toast("noHours");
      if (i >= 0 && x.c && s.cash < x.c) return toast("noCash");
      s.hours -= x.h || 0; s.cash -= x.c || 0;
      s.ev = null; evKey = "";
      const out = (key, o) => say(key, Object.assign({ n, m: m ? m.n : "" }, o || {}));
      const other = () => pickOne(s.staff.filter((q) => q !== p && q !== m));
      switch (e.k + ":" + k) {
        case "raise:give": case "envy:give":
          p.m *= 1.25; s.morale += 2; out(e.k === "raise" ? "e_raiseGive" : "e_envyGive");
          if (roll(e.k === "raise" ? 0.55 : 0.4)) { const o = other(); if (o) openEv("envy", o.id, p.id); }
          break;
        case "raise:no": case "envy:no":
          s.morale -= e.k === "raise" ? 4 : 6;
          if (roll(e.k === "raise" ? 0.35 : 0.3)) { leave(p); out("e_quitRaise"); } else out(e.k === "raise" ? "e_raiseNo" : "e_envyNo");
          break;
        case "raise:fire": case "slack:fire": fire(p); out("e_fired"); break;
        case "envy:all": s.staff.forEach((q) => { q.m = (q.m || 1) * 1.1; }); s.morale += 8; out("e_envyAll"); break;
        case "slack:coach": s.morale += 2; s.meet += 2; out("e_coach"); break;
        case "slack:ignore": s.morale -= 3; out("e_ignore"); break;
        case "poach:counter": p.m *= 1.3; out("e_counter"); break;
        case "poach:let": leave(p); s.morale -= 2; out("e_left"); break;
        case "burn:off": s.morale += 7; s.acc[p.r] = (s.acc[p.r] || 0) - 2; out("e_off"); break;
        case "burn:ignore": if (roll(0.5)) { leave(p); s.morale -= 3; out("e_burnQuit"); } else { s.morale -= 2; out("e_burnStay"); } break;
        case "fear:promise": s.fear -= 15; if (!s.flags.promise) s.flags.promise = 1; out("e_promise"); break;
        case "fear:honest": s.fear -= 5; s.trust += 3; s.morale -= 2; out("e_honest"); break;
        case "fear:train":
          if (s.pj.agents && p.r !== "spec") { s.team[p.r]--; p.r = "spec"; s.team.spec++; out("e_train"); }
          else { s.fear -= 12; s.morale += 3; out("e_trainCalm"); }
          break;
        case "fear:silence": s.fear += 5; s.morale -= 2; out("e_silence"); break;
        case "sprinklr:value":
          if (roll(0.3 + s.trust / 250 + (s.pj.cases ? 0.1 : 0))) { const c = Math.max(3, Math.round(s.cust * 0.05)); s.cust += c; s.trust += 3; s.morale += 5; out("e_winSpr", { c }); }
          else { s.morale -= 4; out("e_loseSpr"); }
          break;
        case "sprinklr:discount": { const c = Math.max(2, Math.round(s.cust * 0.03)); s.cust += c; s.disc = Math.min(0.3, s.disc + 0.02); out("e_disc", { c }); break; }
        case "sprinklr:walk": out("e_walk"); break;
        case "viral:ride": { const f = Math.round(50 + s.fol * 0.3); s.fol += f; s.heat += 2; out("e_viral", { f }); break; }
        case "viral:skip": out("e_viralSkip"); break;
        case "rfp:answer": if (roll(0.45 + (s.pj.cases ? 0.1 : 0))) { const c = Math.max(3, Math.round(s.cust * 0.04)); s.cust += c; out("e_rfpWin", { c }); } else { s.stale += 2; out("e_rfpLose"); } break;
        case "rfp:pass": out("e_rfpPass"); break;
        case "outage:credit": s.trust += 2; out("e_credit"); break;
        case "outage:blame": s.trust -= 5; s.cust -= s.cust * 0.02; out("e_blame"); break;
        case "algo:adapt": s.heat = 0; s.fol += Math.round(s.fol * 0.05); out("e_adapt"); break;
        case "algo:more": s.heat += 3; out("e_more"); break;
        case "podcast:go": s.fol += Math.round(30 + s.fol * 0.15); s.trust += 3; out("e_podcast"); break;
        case "podcast:decline": out("e_decline"); break;
      }
      clampS(); render();
    }

    // catch up after time away (max 2 hours); no people situations while you're away
    (() => {
      const away = Math.min(7200, Math.max(0, (Date.now() - (s.t || Date.now())) / 1000));
      if (away < 30 || (!s.staff.length && !s.team.agent && !s.partners)) return;
      const before = s.cash;
      for (let i = 0; i < away; i++) step(1);
      say("away", { x: money(s.cash - before) });
    })();

    // time away (after the catch-up) piles up a backlog your team and automations may not clear
    (() => {
      const awayH = Math.max(0, (Date.now() - (s.t || Date.now())) / 3600000);
      if (awayH < 0.25 || s.cust < 1) return;
      const gen = 1.2 * awayH * (1 + s.cust / 30 + (s.fol + s.cfol) / 2000);
      const cap = awayH * (0.5 * s.team.assistant + 0.3 * s.team.support + 1 * s.team.agent + (s.pj.inbox ? 3 : 0));
      const q = Math.round(clamp(gen - cap, 0, 300));
      if (q >= 1) { s.queue = Math.min(400, s.queue + q); s.flags.queue = 1; say("queue", { n: q }); }
    })();
    // every post adds heat; past 3 it reads as spam: people unfollow and trust drops
    function posted() {
      s.heat += 1;
      if (s.heat <= 3) return;
      const u = Math.ceil(s.fol * 0.04 * (s.heat - 3)); s.fol = Math.max(0, s.fol - u); s.trust -= 2 * (s.heat - 3);
      toast("spam", { u }); if (!s.flags.spam) { s.flags.spam = 1; say("spam"); }
    }
    function triage(k) {
      if (s.queue < 1) return;
      if (k === "answer") { const h = speed(); if (s.hours < h) return toast("noHours"); s.hours -= h; const n = Math.min(5, s.queue); s.queue -= n; s.hot += n * 0.2; s.trust += 0.5; toast("answer"); }
      else { s.queue -= Math.min(20, s.queue); s.trust -= 2; toast("archive"); }
      clampS(); render();
    }
    // ---- founder actions ----
    function act(id) {
      const c = cost(id), cc = id === "tune" ? tuneCash() : 0;
      if (id === "follow" && s.leads < 1 && s.hot < 1) return toast("noLead");
      if (id === "deal" && s.opps < 1) return toast("noOpp");
      if (id === "revive" && s.stale < 1) return toast("noStale");
      if ((id === "pengage" || id === "pmanage") && s.partners < 1) return toast("noPartner");
      if (id === "pitch" && s.meet < 1) return toast("noMeet");
      if (id === "tune" && s.ai >= AI_MAX) return toast("tuneMax");
      if (s.hours < c) return toast("noHours");
      if (s.cash < cc) return toast("noCash");
      s.hours -= c; s.cash -= cc;
      const rm = room();
      switch (id) {
        case "call": s.stat.calls++; s.trust -= s.pj.script ? 0.35 : 0.7; if (roll((0.04 + (s.pj.script ? 0.02 : 0)) * rm)) { s.leads += 1; toast("callYes"); } else toast("callNo"); break;
        case "email": s.trust -= 0.05; if (roll(replyP() * rm)) { s.leads += 1; toast("emailYes"); } else toast("emailNo"); break;
        case "link": s.conns += 1; toast("link"); break;
        case "post": { const f = Math.round((8 + s.trust / 5) * reach()); s.fol += f; s.trust += 2; toast("post", { f }); posted(); break; }
        case "aipost":
          if (s.ai < 3) {
            const parts = slopParts(), pick = parts.find((q) => q[1] === 2) || parts.find((q) => q[1] === 1) || ["", 0], line = pick[0].replace(/\n/g, " ");
            s.trust -= 4; s.fol += 2; posted(); toast("aiSlop", { x: line.length > 90 ? line.slice(0, 88) + "…" : line });
            if (!s.flags.slop && s.trust < 30) { s.flags.slop = 1; say("slop"); }
          } else { const f = Math.round((6 + s.ai * 2) * reach()); s.fol += f; s.trust += 1; toast("aiGood", { f }); posted(); }
          break;
        case "tune": s.ai += 1; toast(s.ai >= AI_MAX ? "tuneMax" : "tune", { n: s.ai }); if (s.ai === 3) say("ai3"); break;
        case "follow": { const warm = s.hot >= 1; if (warm) s.hot -= 1; else s.leads -= 1; if (roll(warm ? (s.pj.crm ? 0.55 : 0.45) : (s.pj.crm ? 0.15 : 0.1))) { s.meet += 1; toast("followYes"); } else toast("followNo"); break; }
        case "pitch": s.meet -= 1; if (roll(0.6 + s.trust / 500)) { s.opps += 1; toast("pitchOpp"); } else { s.stale += 1; toast("pitchNo"); } break;
        case "deal": if (roll(closeP())) { s.opps -= 1; s.cust += 1; toast("pitchYes"); } else if (roll(0.25)) { s.opps -= 1; s.stale += 1; toast("dealLost"); } else toast("dealSlip"); break;
        case "revive": if (roll(s.pj.crm ? 0.2 : 0.15)) { s.stale -= 1; s.meet += 1; toast("reviveYes"); } else { if (roll(0.3)) s.stale -= 1; toast("reviveNo"); } break;
        case "ppitch": if (roll(0.12 + s.trust / 400 + (s.pj.cases ? 0.05 : 0))) { s.partners += 1; s.phealth = Math.min(100, s.phealth + 10); toast("ppitchYes"); } else toast("ppitchNo"); break;
        case "pengage": { s.phealth += 15; const l = Math.max(1, Math.round(s.partners * 0.5 * rm)); s.hot += l; toast("pengage", { l }); break; }
        case "pmanage": s.phealth += 35; s.trust += 0.5; toast("pmanage"); break;
      }
      clampS(); milestones(); render();
    }
    function hire(r) {
      const f = fee(r);
      if (s.cash < f) return toast("noCash");
      s.cash -= f;
      if (r === "agent") { s.team.agent++; if (!s.flags.agent1) { s.flags.agent1 = 1; s.fear += 5; say("agent1"); } }
      else { const p = addStaff(r); say("hire", { n: p.n, r }); }
      render();
    }
    function project(id) {
      const P = PROJ.find((x) => x.id === id);
      if (!P || s.pj[id]) return;
      if (s.hours < P.h * speed()) return toast("noHours");
      if (s.cash < P.c) return toast("noCash");
      s.hours -= P.h * speed(); s.cash -= P.c; s.pj[id] = 1;
      if (id === "cases") s.trust += 5;
      if (id === "adv") { s.fear += 15; s.evNext = Math.min(s.evNext, s.day + 10); }
      if (id === "agents" || id === "autohr") s.fear += 10;
      say("pj_" + id);
      clampS(); pjKey = ""; render(); save();
    }
    function restart() {
      const l = s.legacy + 1;
      s = fresh0(l); s.flags.start = 1; say("restart", { l: "×" + (1 + 0.5 * l) });
      desks.clear(); coKey = pjKey = evKey = officeKey = ""; toastMsg = "";
    }
    function company(id) {
      if (id === "market") {
        if (s.cash < marketCost()) return toast("noCash");
        if (s.hours < 6) return toast("noHours");
        s.cash -= marketCost(); s.hours -= 6; s.phase++; say("market", { p: s.phase });
      } else if (id === "raise") {
        const R = ROUNDS[s.round];
        if (s.cust < R.cust || revenue() < R.rev) return toast("needMore", { c: R.cust, r: money(R.rev) });
        if (s.hours < 4) return toast("noHours");
        s.hours -= 4;
        if (!roll(0.25 + s.trust / 200)) return toast("raiseNo");
        const rev = Math.max(1, revenue());
        s.cash += R.amt; s.quota = { from: rev, target: rev * R.mult, start: s.day, dur: 12 * DAY, round: s.round };
        say("raise", { rd: s.round, x: money(R.amt), q: money(rev * R.mult) }); s.round++;
      } else if (id === "ipo") { say("ipo"); restart(); }
      else if (id === "restart") restart();
      coKey = ""; render(); save();
    }

    // ---- UI ----
    const $g = (id) => document.getElementById(id);
    const actsEl = $g("gActs"), hireEl = $g("gHire"), coEl = $g("gCo"), pjEl = $g("gProj"), officeEl = $g("gOffice"), logEl = $g("gLog"), evEl = $g("gEvent");
    actsEl.innerHTML = Object.keys(ACTS).map((a) => `<button type="button" data-a="${a}"><b></b><small></small></button>`).join("");
    actsEl.addEventListener("click", (e) => { const b = e.target.closest("[data-a]"); if (b) act(b.dataset.a); });
    hireEl.innerHTML = ROLE_IDS.map((r) => `<li data-r="${r}" hidden><div><b></b> <span class="eng__n"></span><small></small></div><button type="button"></button></li>`).join("");
    hireEl.addEventListener("click", (e) => { const li = e.target.closest("button") && e.target.closest("[data-r]"); if (li) hire(li.dataset.r); });
    pjEl.addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (b) project(b.dataset.p); });
    coEl.addEventListener("click", (e) => { const b = e.target.closest("[data-c]"); if (b) company(b.dataset.c); });
    evEl.addEventListener("click", (e) => { const b = e.target.closest("[data-e]"); if (b) decide(+b.dataset.e); });
    $g("gQueue").addEventListener("click", (e) => { const b = e.target.closest("[data-q]"); if (b) triage(b.dataset.q); });
    $g("gReset").addEventListener("click", () => { if (confirm(G().resetQ)) { s = fresh0(); desks.clear(); coKey = pjKey = evKey = officeKey = ""; logDirty = true; toastMsg = ""; milestones(); save(); render(); } });
    $("#gameStart").addEventListener("click", () => { goTo($("#play")); setTimeout(() => $('[data-a="call"]', actsEl).focus({ preventScroll: true }), reduce ? 0 : 700); });
    // firing from a desk takes two taps, so a stray tap on a phone doesn't cost anyone their job
    let armed = 0, armedAt = 0;
    officeEl.addEventListener("click", (e) => {
      const b = e.target.closest("[data-fire]"); if (!b) return;
      const id = +b.dataset.fire, p = byId(id); if (!p) return;
      if (armed === id && Date.now() - armedAt < 3000) { armed = 0; fire(p); say("e_fired", { n: p.n }); clampS(); render(); return; }
      $$("[data-fire]", officeEl).forEach((x) => { x.classList.remove("on"); x.textContent = "✕"; });
      armed = id; armedAt = Date.now(); b.classList.add("on"); b.textContent = G().fireQ;
      toast("fireArm", { n: p.n }); render();
    });

    // desks: cosmetic progress per visible person, driven by the same productivity
    const desks = new Map();
    let officeKey = "";
    function renderOffice(dt) {
      const L = G(), shown = s.staff.slice(0, 11), bots = s.team.agent;
      const key = lang + shown.map((p) => p.id + p.r).join(",") + "|" + s.staff.length + "|" + (bots > 0);
      if (key !== officeKey) {
        officeKey = key; armed = 0;
        if (!s.staff.length && !bots) officeEl.innerHTML = `<p class="g2__empty">${s.flags.auto ? L.emptyAuto : L.empty}</p>`;
        else {
          officeEl.innerHTML = (bots ? `<div class="desk desk--agent"><span class="desk__av">AI</span><div class="desk__txt"><b class="desk__bots"></b><small>${L.roles.agent[0]}</small><em>${L.agentsDesk}</em></div><span class="desk__mood">🤖</span><i class="desk__bar"><b></b></i></div>` : "")
            + shown.map((p) => `<div class="desk desk--${p.r}" data-id="${p.id}"><span class="desk__av">${p.n.slice(0, 2)}</span><div class="desk__txt"><b>${p.n}</b><small>${L.roles[p.r][0]}</small><em></em></div><span class="desk__mood"></span><button type="button" class="desk__fire" data-fire="${p.id}" aria-label="${L.fireL} ${p.n}">✕</button><i class="desk__bar"><b></b></i></div>`).join("")
            + (s.staff.length > 11 ? `<div class="desk desk--more">+${s.staff.length - 11}</div>` : "");
        }
      }
      if (bots) {
        const el = $(".desk--agent", officeEl);
        if (el) {
          let d = desks.get("bots"); if (!d) { d = { p: 0 }; desks.set("bots", d); }
          d.p = (d.p + dt * botProd() * 0.8) % 1;
          $(".desk__bots", el).textContent = "×" + big(bots);
          $(".desk__bar b", el).style.width = (d.p * 100).toFixed(1) + "%";
        }
      }
      const pr = prod(), base = s.morale - s.fear / 2;
      shown.forEach((p) => {
        const el = $(`.desk[data-id="${p.id}"]`, officeEl); if (!el) return;
        let d = desks.get(p.id);
        if (!d) { d = { p: Math.random(), task: Math.floor(Math.random() * 4) }; desks.set(p.id, d); }
        d.p += (dt * pr) / ROLES[p.r].dur;
        if (d.p >= 1) { d.p = 0; d.task = Math.floor(Math.random() * 4); el.classList.remove("done"); void el.offsetWidth; el.classList.add("done"); }
        const tasks = L.tasks[p.r], mv = base + ((p.m || 1) - 1) * 40;
        $("em", el).textContent = tasks[d.task % tasks.length] + "…";
        $(".desk__bar b", el).style.width = (d.p * 100).toFixed(1) + "%";
        $(".desk__mood", el).textContent = mv > 75 ? "😄" : mv > 55 ? "🙂" : mv > 35 ? "😐" : mv > 18 ? "😟" : "😫";
      });
    }
    function render(dt = 0) {
      const L = G(), rev = revenue();
      const set = (id, v) => { const el = $g(id); if (el.textContent !== v) el.textContent = v; };
      set("gCash", money(s.cash)); $g("gCash").classList.toggle("bad", s.cash < 0);
      set("gRev", money(rev - payroll()) + "/s"); $g("gRev").classList.toggle("bad", rev < payroll());
      set("gCust", big(Math.floor(s.cust)));
      set("gShare", `${L.markets[s.phase]} · ${((s.cust / TAM[s.phase]) * 100).toFixed(s.cust / TAM[s.phase] < 0.1 ? 1 : 0)}%`);
      set("gHours", `${s.hours.toFixed(1)} / ${hoursCap().toFixed(0)}h`);
      $g("gHoursBar").style.width = (s.hours / hoursCap()) * 100 + "%";
      set("gTrust", Math.round(s.trust) + "%"); $g("gTrust").classList.toggle("bad", s.trust < 35);
      set("gMorale", Math.round(s.morale) + "%"); $g("gMorale").classList.toggle("bad", s.morale < 40);
      set("gDay", String(Math.floor(s.day / DAY) + 1));
      const F = L.funnel, fun = [`${F.leads} ${big(Math.floor(s.leads))}`, `${F.hot} ${big(Math.floor(s.hot))}`, `${F.meet} ${big(Math.floor(s.meet))}`, `${F.opps} ${big(Math.floor(s.opps))}`, `${F.stale} ${big(Math.floor(s.stale))}`, `${F.conns} ${big(Math.floor(s.conns))}`];
      if (s.pj.partner || s.partners >= 1) fun.push(`${F.partners} ${big(Math.floor(s.partners))}`);
      fun.push(`${F.ai} ${s.ai}/${AI_MAX}`);
      if (s.fear >= 1 || s.pj.adv) fun.push(`${F.fear} ${Math.round(s.fear)}%`);
      if (s.legacy) fun.push(`${F.legacy} ×${1 + 0.5 * s.legacy}`);
      set("gFunnel", fun.join(" · "));
      set("gToast", toastMsg);
      const hl = s.heat < 2 ? 0 : s.heat <= 3 ? 1 : 2;
      set("gLi", fill(L.li, { y: big(Math.floor(s.fol)), c: big(Math.floor(s.cfol)), e: engage().toFixed(1), i: big(Math.floor(s.inb)), h: L.liHeat[hl] }));
      $g("gLi").classList.toggle("bad", hl === 2);
      const qEl2 = $g("gQueue"); qEl2.hidden = s.queue < 1;
      if (s.queue >= 1) {
        set("gQueueTxt", fill(L.queue.txt, { n: big(Math.ceil(s.queue)) }));
        const qa = $('[data-q="answer"]', qEl2), qb = $('[data-q="archive"]', qEl2);
        qa.textContent = fill(L.queue.answer, { x: hrs(speed()) }); qa.disabled = s.hours < speed(); qb.textContent = L.queue.archive;
      }
      const q = s.quota, qEl = $g("gQuota");
      qEl.hidden = !q;
      if (q) {
        set("gQuotaTxt", fill(L.quota, { r: L.rounds[q.round], c: money(rev), t: money(q.target), d: Math.max(0, Math.ceil((q.start + q.dur - s.day) / DAY)) }));
        $g("gQuotaBar").style.width = clamp((rev - q.from) / Math.max(1, q.target - q.from), 0, 1) * 100 + "%";
        $g("gQuotaBar").style.setProperty("--t", ((s.day - q.start) / q.dur * 100).toFixed(1) + "%");
      }
      // the situation card
      const e = s.ev;
      evEl.hidden = !e;
      if (e) {
        const p = byId(e.id), m = byId(e.id2), o = { n: p ? p.n : "", m: m ? m.n : "", r: p ? L.roles[p.r][0] : "" };
        const key = lang + e.k + e.id + "|" + e.id2;
        if (key !== evKey) {
          evKey = key;
          $("p", evEl).textContent = fill(L.ev[e.k], o);
          $(".g2__evbtns", evEl).innerHTML = EV_OPTS[e.k].map((k, i) => {
            const c = evCost(e, k);
            return `<button type="button" data-e="${i}">${fill(L.evOpt[e.k][i], Object.assign({}, o, { x: c.c ? money(c.c) : c.h ? hrs(c.h) : "" }))}</button>`;
          }).join("");
        }
        $$("[data-e]", evEl).forEach((b) => { const c = evCost(e, EV_OPTS[e.k][+b.dataset.e]); b.disabled = (c.h && s.hours < c.h) || (c.c && s.cash < c.c); });
        $(".g2__evtime b", evEl).style.width = clamp(e.ttl / EV_TTL, 0, 1) * 100 + "%";
      }
      $$("[data-a]", actsEl).forEach((b) => {
        const a = b.dataset.a, [name, desc] = L.acts[a];
        const gone = (a === "tune" && s.ai >= AI_MAX) || (a === "deal" && !s.flags.opp1) || (a === "revive" && !s.flags.stale1) || (PARTNER_ACTS.includes(a) && !s.flags.pp);
        b.hidden = gone; if (gone) return;
        const c = cost(a), cc = a === "tune" ? tuneCash() : 0;
        $("b", b).textContent = name; $("small", b).textContent = `${hrs(c)}${cc ? " · " + money(cc) : ""} · ${desc}`;
        b.disabled = s.hours < c || s.cash < cc || (a === "follow" && s.leads < 1 && s.hot < 1) || (a === "pitch" && s.meet < 1) || (a === "deal" && s.opps < 1) || (a === "revive" && s.stale < 1) || ((a === "pengage" || a === "pmanage") && s.partners < 1);
        b.classList.toggle("warn", a === "aipost" && s.ai < 3);
      });
      // projects: they appear once their condition is met and vanish once bought
      const pjs = PROJ.filter((x) => !s.pj[x.id] && x.show(s)), pk = lang + pjs.map((x) => x.id).join(",");
      if (pk !== pjKey) {
        pjKey = pk;
        pjEl.innerHTML = pjs.map((x) => `<li><div><b>${L.proj[x.id][0]}</b><small>${L.proj[x.id][1]}</small></div><button type="button" data-p="${x.id}">${hrs(x.h * speed())}${x.c ? " · " + money(x.c) : ""}</button></li>`).join("");
        $g("gProjH").hidden = !pjs.length;
      }
      pjs.forEach((x) => { const b = $(`[data-p="${x.id}"]`, pjEl); if (b) b.disabled = s.hours < x.h * speed() || s.cash < x.c; });
      ROLE_IDS.forEach((r) => {
        const li = $(`[data-r="${r}"]`, hireEl);
        const retired = replacing() && r !== "agent" && (r !== "spec" || s.ai >= AI_MAX);
        const on = !retired && (ROLES[r].show(s) || s.team[r] > 0);
        li.hidden = !on; if (!on) return;
        const [name, desc] = L.roles[r], f = fee(r);
        $("b", li).textContent = name; $(".eng__n", li).textContent = "×" + big(s.team[r]);
        $("small", li).textContent = `${desc} · ${money(ROLES[r].sal)}${r === "agent" ? L.compute : L.salary}`;
        const b = $("button", li); b.textContent = `${r === "agent" ? L.deploy : L.hireBtn} ${money(f)}`; b.disabled = s.cash < f;
      });
      $g("gHireH").textContent = s.pj.autohr ? L.hireAuto : L.hire;
      $g("gCta").hidden = !(s.pj.partner || s.phase >= 1 || s.cust >= 60);
      const items = [];
      if (s.phase < 3 && s.cust >= TAM[s.phase] * 0.4) items.push({ id: "market", name: fill(L.comp.market, { m: L.markets[s.phase + 1] }), desc: s.partners >= 1 ? L.comp.marketP : L.comp.marketD, cost: marketCost() });
      if (s.round < 4 && !s.quota && s.cust >= 10) items.push({ id: "raise", name: fill(L.comp.raise, { r: L.rounds[s.round] }), desc: L.comp.raiseD, cost: 0 });
      if (s.round >= 4 && s.phase >= 3 && !s.quota && rev >= 40000) items.push({ id: "ipo", name: L.comp.ipo, desc: fill(L.comp.ipoD, { l: "×" + (1 + 0.5 * (s.legacy + 1)) }), cost: 0 });
      if (s.flags.auto) items.push({ id: "restart", name: L.comp.restart, desc: fill(L.comp.restartD, { l: "×" + (1 + 0.5 * (s.legacy + 1)) }), cost: 0 });
      const key = lang + items.map((x) => x.id + x.name + x.cost).join("|");
      if (key !== coKey) {
        coKey = key;
        coEl.innerHTML = items.length ? items.map((x) => `<li><div><b>${x.name}</b><small>${x.desc}</small></div><button type="button" data-c="${x.id}">${x.cost ? money(x.cost) : "→"}</button></li>`).join("") : "";
        $g("gCoH").hidden = !items.length;
      }
      if (logDirty) {
        logDirty = false;
        logEl.innerHTML = s.log.slice(-6).reverse().map((en) => {
          const o = Object.assign({}, en.o || {});
          if ((en.k === "hire" || en.k === "aiHire") && o.r) o.r = L.roles[o.r][0];
          if (en.k === "raise") o.r = L.rounds[o.rd];
          if (en.k === "market") o.m = L.markets[o.p];
          return `<li>${fill(L.log[en.k] || "", o)}</li>`;
        }).join("");
      }
      renderOffice(dt);
    }
    function labels() {
      const L = G();
      [["gCashL", "cash"], ["gRevL", "rev"], ["gCustL", "cust"], ["gShareL", "share"], ["gHoursL", "hours"], ["gTrustL", "trust"], ["gMoraleL", "morale"], ["gDayL", "day"]].forEach(([id, k]) => { $g(id).textContent = L.stats[k]; });
      $g("gYouH").textContent = L.you; $g("gProjH").textContent = L.projH; $g("gCoH").textContent = L.co; $g("gOfficeH").textContent = L.office;
      $g("gSaved").textContent = L.saved; $g("gReset").textContent = L.reset; $g("gCtaA").textContent = L.cta;
      coKey = pjKey = evKey = officeKey = ""; logDirty = true; render();
    }
    function save() { s.t = Date.now(); store.set(KEY, JSON.stringify(s)); }
    onLang.push(labels);
    milestones();
    let last = performance.now();
    setInterval(() => {
      const now = performance.now(); let dt = Math.min(7200, (now - last) / 1000); last = now;
      const vis = dt;
      while (dt > 1) { step(1); dt -= 1; }
      step(dt); events(Math.min(vis, 1)); milestones(); render(Math.min(vis, 1));
    }, 200);
    setInterval(save, 5000);
    addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
  })();

  /* ---------------- terminal ---------------- */
  (() => {
    const term = $("#term"), out = $("#termOut"), form = $("#termForm"), input = $("#termInput"), opener = $("#termOpen");
    let lastFocus = null; const hist = []; let hi = 0;
    const print = (s, cls) => { const d = document.createElement("div"); if (cls) d.className = cls; d.innerHTML = s; out.appendChild(d); out.scrollTop = out.scrollHeight; };
    const sections = { hello: "hello", now: "now", agent: "agent", slop: "slop", ai: "slop", records: "records", path: "path", brands: "brands", method: "method", metrix: "metrix", offline: "offline", music: "offline", play: "play", game: "play", contact: "contact" };
    const esc = (v) => v.replace(/[<>&]/g, (m) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[m]));
    const cmds = {
      help: () => print(t("term.helpHead") + "\n" + t("term.help").filter(([c]) => !V || !/^(play|music)/.test(c)).map(([c, d]) => `  <span class="c">${esc(c.padEnd(17))}</span>${V ? d.replace("offline, ", "") : d}`).join("\n")),
      whoami: () => print(t("term.whoami")),
      now: () => print(t("term.now")),
      records: () => { const r = t("term.records"); print(["2×", "US$1.4M+", "B2W · AT&T", "US$250K", "US$12.13M"].map((k, i) => `<span class="g">${k}</span>  ${r[i]}`).join("\n")); },
      languages: () => print(t("term.languages")),
      contact: () => print(`message   <a href="#contact" data-mail-open>${t("term.mail")}</a>
linkedin  <a href="https://www.linkedin.com/in/rpradocamargo" target="_blank" rel="noopener">linkedin.com/in/rpradocamargo</a>
whatsapp  <a href="https://wa.me/5511954044446" target="_blank" rel="noopener">wa.me/5511954044446</a>
github    <a href="https://github.com/rpradocamargo" target="_blank" rel="noopener">github.com/rpradocamargo</a>
youtube   <a href="https://www.youtube.com/@rpradocamargo" target="_blank" rel="noopener">youtube.com/@rpradocamargo</a>
tiktok    <a href="https://www.tiktok.com/@rpradocamargo" target="_blank" rel="noopener">tiktok.com/@rpradocamargo</a>
instagram <a href="https://www.instagram.com/rpradocamargo" target="_blank" rel="noopener">instagram.com/rpradocamargo</a>
facebook  <a href="https://www.facebook.com/rpradocamargo" target="_blank" rel="noopener">facebook.com/rpradocamargo</a>
spotify   <a href="https://open.spotify.com/artist/1QqifZdViH8ZP4OgJWzVfN" target="_blank" rel="noopener">Dezt</a>`),
      play: () => { if (V) return print(t("term.unknown"), "d"); $("#chord").click(); print("♪ Cmaj9", "d"); },
      clear: () => { out.innerHTML = ""; },
      exit: () => close(),
      hire: () => print(t("term.hire")),
      sudo: (a) => { if (/hire/.test(a)) { print(t("term.sudoOk"), "g"); setTimeout(() => { close(); goTo($("#contact")); }, 600); } else print(t("term.sudoNo"), "d"); },
      ls: () => print("slop/  play/  now/  agent/  records/  path/  brands/  method/  metrix/  offline/  contact/".replace(V ? "offline/  " : "", "")),
      goto: (a) => { const id = sections[(a || "").trim().toLowerCase()]; if (!id || !$("#" + id).offsetWidth) return print(t("term.unknown"), "d"); close(); goTo($("#" + id)); },
      slop: () => print(esc(slopParts().map((p) => p[0]).join("")), "d"),
      lang: (a) => { const l = (a || "").trim().toLowerCase().slice(0, 2); if (!LANGS.includes(l)) return print(t("term.langBad"), "d"); applyLang(l, true); print(t("term.lang"), "g"); },
      game: () => { print(t("term.game"), "g"); setTimeout(() => { close(); goTo($("#play")); setTimeout(() => $("#game").focus({ preventScroll: true }), reduce ? 0 : 700); }, 300); },
    };
    cmds.cd = cmds.goto; cmds.cv = cmds.records; cmds.music = cmds.play;
    function open() {
      lastFocus = document.activeElement; term.hidden = false;
      if (!out.childElementCount) print(`RP-OS 1.0 · ${new Date().toDateString()}\n${t("term.boot")}`, "d");
      input.focus();
    }
    function close() { term.hidden = true; (lastFocus || opener).focus({ preventScroll: true }); }
    opener.addEventListener("click", open);
    $("#termClose").addEventListener("click", close);
    $("#termDot").addEventListener("click", close);
    addEventListener("keydown", (e) => {
      const t = e.target;
      if (e.key === "/" && term.hidden && !$("dialog[open]") && !(t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA"))) { e.preventDefault(); open(); }
      else if (e.key === "Escape" && !term.hidden) close();
      else if (!term.hidden && e.key === "Tab") { e.preventDefault(); const f = [input, $("#termDot"), $("#termClose")]; f[(f.indexOf(document.activeElement) + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); }
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp" && hist.length) { e.preventDefault(); hi = Math.max(0, hi - 1); input.value = hist[hi]; }
      if (e.key === "ArrowDown" && hist.length) { e.preventDefault(); hi = Math.min(hist.length, hi + 1); input.value = hist[hi] || ""; }
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = input.value.trim(); input.value = ""; if (!v) return;
      hist.push(v); hi = hist.length;
      print(`<span class="c">$</span> ${esc(v)}`);
      const [c0, ...rest] = v.split(/\s+/); const fn = Object.prototype.hasOwnProperty.call(cmds, c0.toLowerCase()) ? cmds[c0.toLowerCase()] : null;
      fn ? fn(rest.join(" ")) : print(t("term.notfound").replace("{x}", esc(c0)), "d");
    });
  })();
  /* ---------------- contact form (POST /api/contact, sent by the Worker through Resend) ---------------- */
  (() => {
    const dlg = $("#mail"), form = $("#mailForm"), done = $("#mailDone"), send = $("#mailSend"), status = $("#mailStatus");
    if (!dlg || !form || typeof dlg.showModal !== "function") return;
    const f = { name: $("#mName"), email: $("#mEmail"), message: $("#mMsg") };
    const err = { name: $("#mNameE"), email: $("#mEmailE"), message: $("#mMsgE") };
    const topics = ["partner", "market", "advisory", "recruiter", "hi"];
    const BUZZ = /\b(synerg\w*|sinergi\w*|leverag\w*|alavanc\w*|apalanc\w*|circle back|touch base|game[- ]changer|disrupt\w*|paradigm\w*|low[- ]hanging fruit|unlock\w*|seamless\w*|cutting[- ]edge|best[- ]in[- ]class|holistic\w*|hol[ií]stic\w*|revolutioni[sz]\w*|revolucion\w*|win[- ]win|quick call|deep[- ]dive|move the needle|thought leader\w*|10x|rockstar|ninja|delve\w*|empower\w*|robust\w*)\b/gi;
    const EMAIL_RE = /^[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[a-z]{2,}$/i;
    let opener = null, openedAt = 0, sending = false;
    const topic = () => (form.querySelector("input[name=topic]:checked") || {}).value || "hi";
    const buzz = () => Math.min(100, ((f.message.value.match(BUZZ) || []).length) * 25);
    function paint() {
      $("#mailReact").textContent = t("mail.react")[topics.indexOf(topic())];
      const n = buzz(), lv = n === 0 ? 0 : n <= 50 ? 1 : n < 100 ? 2 : 3;
      $("#mailMeter").textContent = t("mail.meter")[lv].replace("{n}", n);
      $("#mailGauge").style.width = n + "%";
    }
    function setErr(k, msg) { err[k].textContent = msg || ""; f[k].setAttribute("aria-invalid", msg ? "true" : "false"); }
    function check(k) {
      const v = f[k].value.trim();
      const msg = k === "name" ? (v ? "" : t("mail.eName")) : k === "email" ? (EMAIL_RE.test(v) ? "" : t("mail.eEmail")) : (v.length >= 20 ? "" : t("mail.eMsg"));
      setErr(k, msg); return !msg;
    }
    function open(e) {
      if (e) e.preventDefault();
      opener = document.activeElement;
      if (!$("#term").hidden) $("#termClose").click();
      form.hidden = false; done.hidden = true; status.textContent = ""; status.classList.remove("is-err");
      openedAt = Date.now(); paint(); dlg.showModal(); f.name.focus();
    }
    function close() { dlg.close(); }
    dlg.addEventListener("close", () => { const o = opener && opener.isConnected && opener.offsetParent ? opener : $("#mailOpen"); o && o.focus({ preventScroll: true }); });
    dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });
    document.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest("[data-mail-open], #mailOpen"); if (a) open(e); const c = e.target.closest && e.target.closest("[data-mail-close]"); if (c) close(); });
    form.addEventListener("change", paint);
    f.message.addEventListener("input", paint);
    Object.keys(f).forEach((k) => f[k].addEventListener("blur", () => { if (f[k].value.trim() || f[k].getAttribute("aria-invalid") === "true") check(k); }));
    $("#mailAgain").addEventListener("click", () => { form.reset(); Object.keys(f).forEach((k) => setErr(k, "")); open(); });
    onLang.push(() => { paint(); Object.keys(f).forEach((k) => { if (f[k].getAttribute("aria-invalid") === "true") check(k); }); });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (sending) return;
      const bad = Object.keys(f).filter((k) => !check(k));
      if (bad.length) { f[bad[0]].focus(); return; }
      sending = true; send.disabled = true; status.classList.remove("is-err"); status.textContent = t("mail.sending");
      const email = f.email.value.trim();
      try {
        const res = await fetch("/api/contact", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ name: f.name.value.trim(), email, message: f.message.value.trim(), topic: topic(), lang, buzz: buzz(), website: $("#mWeb").value, elapsed: Date.now() - openedAt }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) {
          $("#mailOkH").innerHTML = t("mail.okH");
          $("#mailOkP").textContent = t("mail.okP").replace("{email}", email);
          form.hidden = true; done.hidden = false; done.focus(); form.reset(); status.textContent = "";
        } else if (data.error === "fields" && data.fields) {
          Object.keys(data.fields).forEach((k) => f[k] && check(k)); status.textContent = "";
        } else {
          status.classList.add("is-err"); status.innerHTML = res.status === 429 ? t("mail.slow") : t("mail.fail");
        }
      } catch {
        status.classList.add("is-err"); status.innerHTML = t("mail.fail");
      } finally { sending = false; send.disabled = false; }
    });
  })();
  applyLang(lang, false);
})();
