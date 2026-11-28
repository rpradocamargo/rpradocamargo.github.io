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
     Horizontal mode (desktop, tablets in landscape): the wheel moves #track sideways.
     Vertical mode (phones, small or short screens): plain page scroll. Same query as the CSS. */
  const VQ = matchMedia("(max-width: 900px), (max-height: 620px)");
  let V = VQ.matches;
  const panels = $$(".panel");
  const pos = () => (V ? window.scrollY : track.scrollLeft);
  const maxPos = () => (V ? document.documentElement.scrollHeight - innerHeight : track.scrollWidth - track.clientWidth);
  const panelPos = (p) => (V ? p.getBoundingClientRect().top + window.scrollY : p.offsetLeft);
  let target = 0, cur = 0, raf = 0, animating = false;
  function step() {
    cur += (target - cur) * (reduce ? 1 : 0.11);
    if (Math.abs(target - cur) < 0.4) cur = target;
    track.scrollLeft = cur;
    if (cur !== target) raf = requestAnimationFrame(step);
    else { raf = 0; animating = false; }
  }
  function go(x) {
    if (V) { window.scrollTo({ top: clamp(x, 0, maxPos()), behavior: reduce ? "auto" : "smooth" }); return; }
    target = clamp(x, 0, maxPos());
    if (!animating) cur = track.scrollLeft;
    animating = true;
    if (!raf) raf = requestAnimationFrame(step);
  }
  const goTo = (el) => go(panelPos(el));
  function stopGlide() { if (animating) { cancelAnimationFrame(raf); raf = 0; animating = false; } }
  function canScrollY(el, dy) {
    while (el && el !== track) {
      const cs = getComputedStyle(el);
      if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1) {
        if ((dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) || (dy < 0 && el.scrollTop > 0)) return true;
      }
      el = el.parentElement;
    }
    return false;
  }
  track.addEventListener("wheel", (e) => {
    if (V || e.ctrlKey) return;
    const unit = e.deltaMode === 1 ? 36 : e.deltaMode === 2 ? innerWidth : 1;
    const horiz = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    const d = (horiz ? e.deltaX : e.deltaY) * unit;
    if (!horiz && canScrollY(e.target, e.deltaY)) return;
    e.preventDefault();
    go((animating ? target : track.scrollLeft) + d * (horiz ? 1 : 1.15));
  }, { passive: false });
  track.addEventListener("scroll", () => { if (V) return; if (!animating) { cur = target = track.scrollLeft; } onScroll(); }, { passive: true });
  addEventListener("scroll", () => { if (V) onScroll(); }, { passive: true });
  // touch / drag interrupts smoothing
  track.addEventListener("pointerdown", stopGlide, { passive: true });

  addEventListener("keydown", (e) => {
    if (V || !$("#term").hidden || e.defaultPrevented) return;
    const t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
    if (t && t.getAttribute && t.getAttribute("role") === "tab" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) return;
    if (e.key === " " && t && (t.tagName === "BUTTON" || t.tagName === "A")) return;
    const page = track.clientWidth * 0.85;
    const base = animating ? target : track.scrollLeft;
    let x = null;
    switch (e.key) {
      case "ArrowRight": case "ArrowDown": x = base + 120; break;
      case "ArrowLeft": case "ArrowUp": x = base - 120; break;
      case "PageDown": x = base + page; break;
      case "PageUp": x = base - page; break;
      case " ": x = base + (e.shiftKey ? -page : page); break;
      case "Home": x = 0; break;
      case "End": x = maxPos(); break;
    }
    if (x !== null) { e.preventDefault(); go(x); }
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
    if (V || !e.target.closest(".panel")) return;
    const r = e.target.getBoundingClientRect();
    if (r.left < 0 || r.right > innerWidth) { stopGlide(); track.scrollLeft = track.scrollLeft + r.left - innerWidth * 0.2; cur = target = track.scrollLeft; }
  });

  /* ---------------- scroll-driven UI ---------------- */
  const navLinks = $$(".index a");
  const railFill = $("#railFill"), railLabel = $("#railLabel"), railHint = $("#railHint");
  const depthEls = $$("[data-depth]"), grids = $$(".grid-lines");
  const root = document.documentElement;
  let lastLabel = "", active = panels[0];
  function onScroll() {
    const x = pos(), m = maxPos() || 1, f = clamp(x / m, 0, 1);
    railFill.style.width = (f * 100).toFixed(2) + "%";
    root.style.setProperty("--prog", f.toFixed(4));
    const view = V ? innerHeight : innerWidth;
    const mid = x + view * (V ? 0.35 : 0.4);
    active = panels[0];
    for (const p of panels) if (panelPos(p) <= mid) active = p;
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
  onLang.push(() => { lastLabel = ""; onScroll(); });
  function setMode() {
    const keep = active;
    V = VQ.matches;
    stopGlide();
    depthEls.forEach((el) => { el.style.translate = ""; });
    grids.forEach((g) => { g.style.backgroundPosition = ""; });
    if (V) track.scrollLeft = 0; else window.scrollTo(0, 0);
    requestAnimationFrame(() => {
      if (keep && keep !== panels[0]) { if (V) window.scrollTo(0, panelPos(keep)); else track.scrollLeft = cur = target = keep.offsetLeft; }
      lastLabel = ""; onScroll();
    });
  }
  if (VQ.addEventListener) VQ.addEventListener("change", setMode); else if (VQ.addListener) VQ.addListener(setMode);
  addEventListener("resize", () => { if (!V) cur = target = clamp(track.scrollLeft, 0, maxPos()); onScroll(); });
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

  /* ---------------- brand wall flicker ---------------- */
  (() => {
    if (reduce) return;
    const items = $$("#wall li"); const sec = $("#brands"); const isVis = watch(sec);
    setInterval(() => { if (!isVis()) return; items.forEach((li) => li.classList.remove("lit")); items[Math.floor(Math.random() * items.length)].classList.add("lit"); }, 900);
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

  /* ---------------- synth ---------------- */
  (() => {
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
    function note(semi, len = 0.9) {
      const a = audio(); if (!a) return; if (a.state === "suspended") a.resume();
      const f = 261.63 * Math.pow(2, semi / 12), t = a.currentTime;
      const o1 = a.createOscillator(), o2 = a.createOscillator(), g = a.createGain(), lp = a.createBiquadFilter();
      o1.type = "triangle"; o2.type = "sawtooth"; o1.frequency.value = f; o2.frequency.value = f * 1.004;
      lp.type = "lowpass"; lp.frequency.setValueAtTime(2400, t); lp.frequency.exponentialRampToValueAtTime(500, t + len);
      const g2 = a.createGain(); g2.gain.value = 0.25;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(lp); lp.connect(master);
      o1.start(t); o2.start(t); o1.stop(t + len + 0.05); o2.stop(t + len + 0.05);
    }
    const pads = $$("#pads button");
    const flash = (b) => { b.classList.add("on"); setTimeout(() => b.classList.remove("on"), 160); };
    pads.forEach((b) => b.addEventListener("pointerdown", () => { note(+b.dataset.n); flash(b); }));
    pads.forEach((b) => b.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); note(+b.dataset.n); flash(b); } }));
    const keys = "asdfghjk";
    addEventListener("keydown", (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || !$("#term").hidden) return;
      const t = e.target; if (t && t.tagName === "INPUT") return;
      const i = keys.indexOf(e.key.toLowerCase()); if (i < 0 || !isVis()) return;
      note(+pads[i].dataset.n); flash(pads[i]);
    });
    $("#chord").addEventListener("click", () => { [0, 4, 7, 11, 14].forEach((n, i) => setTimeout(() => { note(n - 12 + 12, 2.2); flash(pads[Math.min(pads.length - 1, [0, 2, 3, 4, 6][i])]); }, i * 70)); });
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
          const t = reduce ? 0 : now / 1000;
          for (let i = 0; i <= 200; i++) { const x = i / 200 * w, y = h / 2 + Math.sin(i / 200 * Math.PI * 6 + t * 2) * h * 0.06; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        }
        ctx.stroke();
      }
      requestAnimationFrame(scope);
    }
    requestAnimationFrame(scope);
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
     An idle go-to-market company. Saved in localStorage, keeps earning while the page is open,
     and catches up (up to 8 hours) when the visitor comes back. */
  (() => {
    const KEY = "rp-engine-v1";
    const TAM = [2000, 16000, 128000, 1536000, 50688000];
    const UNITS = [
      { id: "sdr", base: 15, show: () => true },
      { id: "ae", base: 50, show: (s) => s.leadsTotal >= 8 },
      { id: "mkt", base: 110, show: (s) => s.earned >= 40 },
      { id: "cs", base: 600, show: (s) => s.cust >= 15 },
      { id: "partner", base: 900, show: (s) => s.ups.partners },
      { id: "ai", base: 12000, show: (s) => s.ups.ai },
    ];
    const phaseUp = (n) => (s) => { s.phase = n; say("p" + n); };
    const ready = (n) => (s) => s.phase === n && s.cust >= TAM[n] * 0.4;
    const UPS = [
      { id: "icp", cost: 60, show: (s) => s.cust >= 1 },
      { id: "slop", cost: 40, show: (s) => s.leadsTotal >= 25, buy: (s) => { s.leads += 400; s.leadsTotal += 400; s.trust *= 0.5; say("slop"); } },
      { id: "unslop", cost: 1500, show: (s) => s.ups.slop, buy: (s) => { s.trust = 1.2; say("unslop"); } },
      { id: "crm", cost: 250, show: (s) => s.units.ae >= 2 },
      { id: "partners", cost: 1000, show: (s) => s.cust >= 10 },
      { id: "jvp", cost: 6000, show: (s) => s.units.partner >= 1 },
      { id: "latam", cost: 8000, show: ready(0), buy: phaseUp(1) },
      { id: "enable", cost: 25000, show: (s) => s.units.partner >= 5 },
      { id: "ai", cost: 30000, show: (s) => s.cust >= 100 },
      { id: "upsell", cost: 40000, show: (s) => s.units.cs >= 3 },
      { id: "review", cost: 60000, show: (s) => s.units.partner >= 10 },
      { id: "whatsapp", cost: 120000, show: (s) => s.units.ai >= 1 },
      { id: "amer", cost: 250000, show: ready(1), buy: phaseUp(2) },
      { id: "global", cost: 5e6, show: ready(2), buy: phaseUp(3) },
      { id: "mars", cost: 2e9, show: ready(3), buy: phaseUp(4) },
      { id: "ipo", cost: 0, repeat: true, show: (s) => s.earned >= 5e9, buy: (s) => { const n = s.ipos + 1; Object.assign(s, fresh0(), { ipos: n }); say("ipo"); } },
    ];
    const fresh0 = () => ({ cash: 0, earned: 0, leads: 0, leadsTotal: 0, cust: 0, trust: 1, phase: 0, ipos: 0,
      units: { sdr: 0, ae: 0, mkt: 0, cs: 0, partner: 0, ai: 0 }, ups: {}, flags: {}, log: [], t: Date.now() });
    let s = fresh0();
    let logDirty = true, upsKey = "";
    try { const saved = JSON.parse(store.get(KEY) || "null"); if (saved && typeof saved === "object") s = Object.assign(fresh0(), saved, { units: Object.assign(fresh0().units, saved.units || {}) }); } catch {}

    const E = () => t("eng");
    function say(k, x) { s.log.push(x ? { k, x } : { k }); if (s.log.length > 30) s.log.shift(); logDirty = true; }
    const cost = (u) => Math.ceil(u.base * Math.pow(1.15, s.units[u.id]));
    const big = (n) => {
      if (!isFinite(n)) return "∞";
      if (Math.abs(n) < 1000) return Math.abs(n) < 10 && n % 1 ? n.toFixed(1) : String(Math.floor(n));
      const u = ["K", "M", "B", "T", "Qa", "Qi"]; let i = -1, v = n;
      while (Math.abs(v) >= 1000 && i < u.length - 1) { v /= 1000; i++; }
      return v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0) + u[i];
    };
    const money = (n) => "US$" + big(n);
    const rates = () => {
      const u = s.units, up = s.ups;
      return {
        close: 0.15 * (up.icp ? 1.6 : 1) * (up.review ? 1.3 : 1) * s.trust,
        aeCap: 0.5 * (up.crm ? 2 : 1),
        partner: 0.06 * (up.jvp ? 2 : 1) * (up.enable ? 2 : 1) * (up.review ? 1.5 : 1),
        leadGen: u.sdr * 0.6 + u.mkt * 3 + u.ai * 25 * (up.whatsapp ? 2 : 1),
        arpc: 0.6 * (up.upsell ? 2 : 1) * (1 + 0.06 * u.cs) * (1 + 0.5 * s.ipos),
        churn: 0.01 / 60 / (1 + 0.3 * u.cs),
      };
    };
    function step(dt) {
      const r = rates(), tam = TAM[s.phase], room = Math.max(0, 1 - s.cust / tam);
      const gen = r.leadGen * room * dt;
      s.leads += gen; s.leadsTotal += gen;
      const proc = Math.min(s.leads, s.units.ae * r.aeCap * dt);
      s.leads -= proc; s.cust += proc * r.close;
      s.cust += s.units.partner * r.partner * room * dt;
      s.cust = Math.min(tam, s.cust - s.cust * r.churn * dt);
      const rev = s.cust * r.arpc * dt;
      s.cash += rev; s.earned += rev;
    }
    function milestones() {
      const f = s.flags, hit = (k, cond) => { if (!f[k] && cond) { f[k] = 1; say(k); } };
      hit("start", true);
      hit("lead1", s.leadsTotal >= 1);
      hit("cust1", s.cust >= 1); hit("cust10", s.cust >= 10); hit("cust100", s.cust >= 100); hit("cust1k", s.cust >= 1000);
      hit("partner1", s.units.partner >= 1); hit("ai", s.units.ai >= 1);
      if (!f["full" + s.phase] && s.cust >= TAM[s.phase] * 0.99) { f["full" + s.phase] = 1; say("full"); }
    }
    // catch up after time away
    (() => {
      const away = Math.min(8 * 3600, Math.max(0, (Date.now() - (s.t || Date.now())) / 1000));
      if (away < 30 || !(s.cust > 0 || s.units.sdr > 0)) return;
      const before = s.cash;
      for (let i = 0; i < away; i++) step(1);
      say("away", money(s.cash - before));
    })();

    // ---- UI ----
    const $e = (id) => document.getElementById(id);
    const unitsEl = $e("eUnits"), upsEl = $e("eUps"), logEl = $e("eLog");
    unitsEl.innerHTML = UNITS.map((u) => `<li data-u="${u.id}" hidden><div><b></b> <span class="eng__n"></span><small></small></div><button type="button"></button></li>`).join("");
    UNITS.forEach((u) => {
      $(`[data-u="${u.id}"] button`, unitsEl).addEventListener("click", () => {
        const c = cost(u); if (s.cash < c) return;
        s.cash -= c; s.units[u.id]++; milestones(); render();
      });
    });
    upsEl.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-up]"); if (!b) return;
      const u = UPS.find((x) => x.id === b.dataset.up); if (!u || s.cash < u.cost) return;
      s.cash -= u.cost; if (!u.repeat) s.ups[u.id] = true; if (u.buy) u.buy(s);
      upsKey = ""; milestones(); render(); save();
    });
    $e("eCall").addEventListener("click", () => { s.leads += 1; s.leadsTotal += 1; milestones(); render(); });
    $e("ePitch").addEventListener("click", () => { if (s.leads < 1) return; s.leads -= 1; s.cust = Math.min(TAM[s.phase], s.cust + rates().close); milestones(); render(); });
    $e("eReset").addEventListener("click", () => { if (confirm(E().resetQ)) { s = fresh0(); upsKey = ""; logDirty = true; milestones(); save(); render(); } });
    $("#gameStart").addEventListener("click", () => { goTo($("#play")); setTimeout(() => $e("eCall").focus({ preventScroll: true }), reduce ? 0 : 700); });

    function render() {
      const L = E(), r = rates(), tam = TAM[s.phase];
      $e("eCash").textContent = money(s.cash);
      $e("eRev").textContent = money(s.cust * r.arpc) + "/s";
      $e("eCust").textContent = big(Math.floor(s.cust));
      $e("eLeads").textContent = big(Math.floor(s.leads));
      $e("eTrust").textContent = Math.round(s.trust * 100) + "%";
      $e("eTrust").classList.toggle("bad", s.trust < 1);
      $e("eMarket").textContent = L.phases[s.phase] + (s.ipos ? ` · ${L.ipos} ${s.ipos}` : "");
      const pct = Math.min(100, (s.cust / tam) * 100);
      $e("eBar").style.width = pct + "%";
      $e("ePct").textContent = `${big(Math.floor(s.cust))} / ${big(tam)}`;
      $e("ePitch").disabled = s.leads < 1;
      UNITS.forEach((u) => {
        const li = $(`[data-u="${u.id}"]`, unitsEl), on = u.show(s) || s.units[u.id] > 0;
        li.hidden = !on; if (!on) return;
        const [name, desc] = L.units[u.id], c = cost(u), b = $("button", li);
        $("b", li).textContent = name; $(".eng__n", li).textContent = "×" + s.units[u.id]; $("small", li).textContent = desc;
        b.textContent = money(c); b.disabled = s.cash < c;
      });
      const vis = UPS.filter((u) => (u.repeat || !s.ups[u.id]) && u.show(s)).sort((a, b) => a.cost - b.cost);
      const key = lang + vis.map((u) => u.id).join(",");
      if (key !== upsKey) {
        upsKey = key;
        upsEl.innerHTML = vis.length ? vis.map((u) => `<li><div><b>${L.upg[u.id][0]}</b><small>${L.upg[u.id][1]}</small></div><button type="button" data-up="${u.id}">${u.cost ? money(u.cost) : "IPO"}</button></li>`).join("") : `<li class="eng__empty">${L.none}</li>`;
      }
      $$("button[data-up]", upsEl).forEach((b) => { const u = UPS.find((x) => x.id === b.dataset.up); b.disabled = s.cash < u.cost; });
      if (logDirty) {
        logDirty = false;
        logEl.innerHTML = s.log.slice(-6).reverse().map((e) => `<li>${(L.log[e.k] || "").replace("{x}", e.x || "")}</li>`).join("");
      }
    }
    function labels() {
      const L = E();
      $e("eCall").textContent = L.call; $e("ePitch").textContent = L.pitch;
      $e("eTeamH").textContent = L.team; $e("eUpsH").textContent = L.ups;
      $e("eSaved").textContent = L.saved; $e("eReset").textContent = L.reset;
      [["eCashL", "cash"], ["eRevL", "rev"], ["eCustL", "cust"], ["eLeadsL", "leads"], ["eTrustL", "trust"]].forEach(([id, k]) => { $e(id).textContent = L[k]; });
      upsKey = ""; logDirty = true; render();
    }
    function save() { s.t = Date.now(); store.set(KEY, JSON.stringify(s)); }
    onLang.push(labels);
    milestones();
    let last = performance.now();
    setInterval(() => {
      const now = performance.now(); let dt = Math.min(8 * 3600, (now - last) / 1000); last = now;
      while (dt > 1) { step(1); dt -= 1; }
      step(dt); milestones(); render();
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
      help: () => print(t("term.helpHead") + "\n" + t("term.help").map(([c, d]) => `  <span class="c">${esc(c.padEnd(17))}</span>${d}`).join("\n")),
      whoami: () => print(t("term.whoami")),
      now: () => print(t("term.now")),
      records: () => { const r = t("term.records"); print(["2×", "US$1.4M+", "B2W", "US$250K", "US$12.13M"].map((k, i) => `<span class="g">${k}</span>  ${r[i]}`).join("\n")); },
      languages: () => print(t("term.languages")),
      contact: () => print(`email     <a href="mailto:reinaldo.prado.br@gmail.com">reinaldo.prado.br@gmail.com</a>
linkedin  <a href="https://www.linkedin.com/in/rpradocamargo" target="_blank" rel="noopener">linkedin.com/in/rpradocamargo</a>
whatsapp  <a href="https://wa.me/5511954044446" target="_blank" rel="noopener">wa.me/5511954044446</a>`),
      play: () => { $("#chord").click(); print("♪ Cmaj9", "d"); },
      clear: () => { out.innerHTML = ""; },
      exit: () => close(),
      hire: () => print(t("term.hire")),
      sudo: (a) => { if (/hire/.test(a)) { print(t("term.sudoOk"), "g"); setTimeout(() => { close(); goTo($("#contact")); }, 600); } else print(t("term.sudoNo"), "d"); },
      ls: () => print("slop/  play/  now/  agent/  records/  path/  brands/  method/  metrix/  offline/  contact/"),
      goto: (a) => { const id = sections[(a || "").trim().toLowerCase()]; if (!id) return print(t("term.unknown"), "d"); close(); goTo($("#" + id)); },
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
      if (e.key === "/" && term.hidden && !(t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA"))) { e.preventDefault(); open(); }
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
  applyLang(lang, false);
})();
