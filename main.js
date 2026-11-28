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
    tl.innerHTML = roles.map(([y, co, ro, now], i) => `<li><div class="tl__card"><p class="tl__co">${co}</p><p class="tl__ro">${ro}</p><p class="tl__tx">${txt[i][0]}</p><p class="tl__pl">${txt[i][1]}</p></div><i class="tl__stem"></i><i class="tl__node${now ? " now" : ""}"></i><span class="tl__yr">${y}</span></li>`).join("");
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
  const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
  function slopParts() {
    const S = t("slop");
    const nx = S.nx.slice().sort(() => Math.random() - 0.5);
    return [[pickOne(S.open), 1], ["\n\n", 0], [nx[0], 2], ["\n\n", 0], [pickOne(S.buzz), 1], ["\n\n", 0], [pickOne(S.list), 0], ["\n\n", 0],
      [nx[1], 2], ["\n\n", 0], [pickOne(S.close.slice(0, 3)), 1], ["\n", 0], [S.close[3], 1]];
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

  /* ---------------- game: Pipeline Pilot ---------------- */
  (() => {
    const c = $("#game"), ctx = c.getContext("2d"), isVis = watch(c), bestEl = $("#gameBest");
    const H = 400, FLOOR = H - 26, WW = 56, SPACING = 260, R = 10;
    let W = 711, st = "ready", plane, walls, coins, fx, trail, dist, nextWall, score, passed, city, banner, lostTo, endAt = 0, shake = 0, newBest = false;
    let best = +store.get("rp-pilot-best") || 0;
    const money = (v) => !v ? "US$0" : v >= 1e6 ? "US$" + (v / 1e6).toLocaleString(t("locale"), { maximumFractionDigits: 2 }) + "M" : "US$" + fmtNum(Math.round(v / 1000)) + "K";
    const showBest = () => { bestEl.textContent = best ? money(best) : "US$0"; };
    onLang.push(showBest);
    // tiny sound, made only after a player action
    let ac = null;
    function beep(f, d = 0.07, type = "triangle", v = 0.05, f2) {
      try {
        ac = ac || new (window.AudioContext || window.webkitAudioContext)();
        if (ac.state === "suspended") ac.resume();
        const t0 = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
        o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d);
        g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
        o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + d + 0.02);
      } catch {}
    }
    function reset() {
      plane = { x: Math.min(150, W * 0.24), y: H * 0.45, vy: 0 }; walls = []; coins = []; fx = []; trail = [];
      dist = 0; nextWall = 420; score = 0; passed = 0; city = 0; lostTo = ""; newBest = false;
      banner = { text: t("game.route")[0], life: 1.6 };
    }
    reset();
    const speed = () => Math.min(300, 175 + passed * 5);
    const gapSize = () => Math.max(118, 168 - passed * 2.2);
    function spawn() {
      const g = gapSize(), top = 40 + Math.random() * (FLOOR - 80 - g);
      const labels = t("game.walls");
      walls.push({ x: W + 20, top, g, label: labels[Math.floor(Math.random() * labels.length)], scored: false });
      if (Math.random() < 0.75) coins.push({ x: W + 20 + WW / 2, y: top + g / 2 + (Math.random() - 0.5) * g * 0.4, taken: false });
      if (Math.random() < 0.5) coins.push({ x: W + 20 + WW + SPACING / 2, y: 60 + Math.random() * (FLOOR - 120), taken: false });
    }
    function flap() {
      c.focus({ preventScroll: true });
      if (st === "over") { if (performance.now() - endAt < 450) return; reset(); st = "playing"; }
      else if (st === "ready") { reset(); st = "playing"; }
      else if (st === "paused") st = "playing";
      c.style.touchAction = "none";
      plane.vy = -330; beep(560, 0.06, "triangle", 0.035, 760);
    }
    function crash(label) {
      c.style.touchAction = ""; st = "over"; endAt = performance.now(); lostTo = label; shake = 10;
      for (let i = 0; i < 18; i++) fx.push({ x: plane.x, y: plane.y, vx: (Math.random() - 0.5) * 320, vy: (Math.random() - 0.7) * 320, life: 0.9, kind: "bit" });
      beep(150, 0.45, "sawtooth", 0.06, 50);
      if (score > best) { best = score; newBest = true; store.set("rp-pilot-best", String(best)); showBest(); }
    }
    function update(dt) {
      for (const p of fx) { p.life -= dt; p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt; if (p.kind === "bit") p.vy += 600 * dt; }
      fx = fx.filter((p) => p.life > 0);
      if (banner) { banner.life -= dt; if (banner.life <= 0) banner = null; }
      shake = Math.max(0, shake - dt * 30);
      if (st !== "playing") return;
      const v = speed();
      dist += v * dt;
      plane.vy = Math.min(520, plane.vy + 1150 * dt); plane.y += plane.vy * dt;
      trail.push([plane.x, plane.y]); if (trail.length > 26) trail.shift();
      trail.forEach((p) => { p[0] -= v * dt; });
      if (dist >= nextWall) { spawn(); nextWall += SPACING; }
      walls.forEach((w) => { w.x -= v * dt; });
      coins.forEach((k) => { k.x -= v * dt; });
      walls = walls.filter((w) => w.x > -WW - 10); coins = coins.filter((k) => k.x > -20 && !k.taken);
      if (plane.y < R) { plane.y = R; plane.vy = 0; }
      if (plane.y > FLOOR - R) return crash(t("game.floor"));
      for (const w of walls) {
        if (plane.x + R > w.x && plane.x - R < w.x + WW && (plane.y - R < w.top || plane.y + R > w.top + w.g)) return crash(w.label);
        if (!w.scored && w.x + WW < plane.x - R) {
          w.scored = true; passed++; score += 25000;
          if (passed % 4 === 0) { const r = t("game.route"); city++; banner = { text: r[city % r.length], life: 1.8 }; [660, 880, 1320].forEach((f, i) => setTimeout(() => beep(f, 0.12, "triangle", 0.04), i * 90)); }
        }
      }
      for (const k of coins) {
        if (!k.taken && Math.hypot(k.x - plane.x, k.y - plane.y) < R + 11) {
          k.taken = true; score += 10000; beep(990, 0.09, "square", 0.025, 1480);
          fx.push({ x: k.x, y: k.y, life: 0.5, kind: "ring" }, { x: k.x, y: k.y - 14, vy: -40, life: 0.8, kind: "txt" });
        }
      }
    }
    const INK = "#0F0F0D", PAPER = "#F1EFE8", ACC = "#FF4F1F";
    function draw(now) {
      const { w, h } = fitCanvas(c);
      const k = h / H; W = w / k;
      const big = Math.min(46, W / 8), huge = Math.min(64, W / 5.5);
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
      ctx.save();
      if (shake) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      // grid
      ctx.lineWidth = 1 / k * 1.2; ctx.strokeStyle = "rgba(15,15,13,.07)";
      const off = (dist * 0.5) % 40;
      ctx.beginPath();
      for (let x = -off; x < W; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, FLOOR); }
      for (let y = 20; y < FLOOR; y += 40) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
      ctx.stroke();
      // far ridge (wireframe)
      ctx.strokeStyle = "rgba(15,15,13,.22)"; ctx.lineWidth = 1;
      for (let layer = 0; layer < 2; layer++) {
        const par = layer ? 0.35 : 0.18, base = FLOOR - (layer ? 30 : 70), amp = layer ? 34 : 52;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 8) { const u = (x + dist * par) / 90; const y = base - amp * (0.5 + 0.5 * Math.sin(u) * Math.cos(u * 0.37 + layer)); x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.stroke();
      }
      // floor
      ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(0, FLOOR); ctx.lineTo(W, FLOOR); ctx.stroke();
      ctx.beginPath();
      for (let x = -(dist % 24); x < W; x += 24) { ctx.moveTo(x, FLOOR); ctx.lineTo(x - 10, H); }
      ctx.strokeStyle = "rgba(15,15,13,.35)"; ctx.stroke();
      // walls
      ctx.font = `500 10px "JetBrains Mono", monospace`;
      for (const wl of walls) {
        const segs = [[0, wl.top], [wl.top + wl.g, FLOOR]];
        for (const [y0, y1] of segs) {
          if (y1 - y0 < 1) continue;
          ctx.fillStyle = PAPER; ctx.fillRect(wl.x, y0, WW, y1 - y0);
          ctx.save(); ctx.beginPath(); ctx.rect(wl.x, y0, WW, y1 - y0); ctx.clip();
          ctx.strokeStyle = "rgba(15,15,13,.28)"; ctx.beginPath();
          for (let d = -y1; d < WW + (y1 - y0); d += 9) { ctx.moveTo(wl.x + d, y0); ctx.lineTo(wl.x + d + (y1 - y0), y1); }
          ctx.stroke(); ctx.restore();
          ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.strokeRect(wl.x + 0.5, y0, WW - 1, y1 - y0); ctx.lineWidth = 1;
        }
        // cap lines at the gap
        ctx.fillStyle = INK; ctx.fillRect(wl.x - 4, wl.top - 6, WW + 8, 6); ctx.fillRect(wl.x - 4, wl.top + wl.g, WW + 8, 6);
        // label on the taller piece
        const upper = wl.top > FLOOR - wl.top - wl.g;
        ctx.save();
        ctx.translate(wl.x + WW / 2 + 4, upper ? wl.top - 14 : wl.top + wl.g + 14);
        ctx.rotate(-Math.PI / 2); ctx.textAlign = upper ? "left" : "right";
        const tw = ctx.measureText(wl.label).width;
        ctx.fillStyle = PAPER; ctx.fillRect(upper ? -3 : -tw - 3, -11, tw + 6, 15);
        ctx.fillStyle = INK; ctx.fillText(wl.label, 0, 0);
        ctx.restore();
      }
      // coins
      const tt = now / 1000;
      for (const kc of coins) {
        const y = kc.y + Math.sin(tt * 4 + kc.x * 0.05) * 3;
        ctx.strokeStyle = ACC; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(kc.x, y, 10, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(kc.x, y, 4 + 3 * Math.abs(Math.sin(tt * 3)), 10, 0, 0, Math.PI * 2); ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = ACC; ctx.font = `600 10px "JetBrains Mono", monospace`; ctx.textAlign = "center"; ctx.fillText("$", kc.x, y + 3.5); ctx.textAlign = "left";
      }
      // trail
      if (trail.length > 1) {
        ctx.strokeStyle = "rgba(255,79,31,.55)"; ctx.setLineDash([3, 5]); ctx.lineWidth = 1.5;
        ctx.beginPath(); trail.forEach(([x, y], i) => (i ? ctx.lineTo(x - 12, y) : ctx.moveTo(x - 12, y))); ctx.stroke(); ctx.setLineDash([]);
      }
      // plane
      if (!(st === "over" && performance.now() - endAt > 120)) {
        const yy = st === "ready" ? plane.y + Math.sin(tt * 2.4) * 8 : plane.y;
        const ang = st === "ready" ? Math.sin(tt * 2.4) * 0.12 : clamp(plane.vy / 700, -0.5, 0.9);
        ctx.save(); ctx.translate(plane.x, yy); ctx.rotate(ang);
        ctx.lineJoin = "round"; ctx.lineWidth = 1.6; ctx.strokeStyle = INK;
        ctx.fillStyle = ACC; ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-14, -11); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = PAPER; ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-7, 0); ctx.lineTo(-13, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-2, 4); ctx.stroke();
        ctx.restore();
      }
      // effects
      for (const p of fx) {
        if (p.kind === "bit") { ctx.strokeStyle = p.life > 0.45 ? ACC : INK; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - (p.vx || 0) * 0.03, p.y - (p.vy || 0) * 0.03); ctx.stroke(); }
        if (p.kind === "ring") { ctx.strokeStyle = `rgba(255,79,31,${p.life * 2})`; ctx.beginPath(); ctx.arc(p.x, p.y, 10 + (0.5 - p.life) * 60, 0, Math.PI * 2); ctx.stroke(); }
        if (p.kind === "txt") { ctx.fillStyle = `rgba(15,15,13,${p.life})`; ctx.font = `600 11px "JetBrains Mono", monospace`; ctx.textAlign = "center"; ctx.fillText("+US$10K", p.x, p.y); ctx.textAlign = "left"; }
      }
      ctx.restore();
      // HUD
      ctx.font = `500 11px "JetBrains Mono", monospace`; ctx.fillStyle = INK;
      ctx.fillText(t("game.pipe"), 16, 24);
      ctx.font = `400 26px "Instrument Serif", Georgia, serif`; ctx.fillText(money(score), 16, 52);
      ctx.textAlign = "right"; ctx.font = `500 11px "JetBrains Mono", monospace`;
      const route = t("game.route");
      ctx.fillText(`${t("game.best")} ${money(Math.max(best, score))}`, W - 16, 24);
      ctx.fillStyle = "rgba(15,15,13,.6)"; ctx.fillText(`→ ${route[(city + 1) % route.length].toUpperCase()}`, W - 16, 42);
      ctx.textAlign = "left";
      // city banner
      if (banner && st === "playing") {
        const a = Math.min(1, banner.life * 2);
        ctx.fillStyle = `rgba(15,15,13,${a})`; ctx.textAlign = "center";
        ctx.font = `500 11px "JetBrains Mono", monospace`; ctx.fillText(t("game.landed").toUpperCase(), W / 2, 92);
        ctx.font = `italic 400 ${Math.min(40, W / 9)}px "Instrument Serif", Georgia, serif`; ctx.fillText(banner.text, W / 2, 130);
        ctx.textAlign = "left";
      }
      // overlays
      if (st !== "playing") {
        ctx.fillStyle = "rgba(241,239,232,.82)"; ctx.fillRect(0, 0, W, H);
        ctx.textAlign = "center"; ctx.fillStyle = INK;
        if (st === "ready") {
          ctx.font = `400 ${big}px "Instrument Serif", Georgia, serif`; ctx.fillText(t("game.start"), W / 2, H / 2 - 4);
          ctx.font = `500 11px "JetBrains Mono", monospace`; ctx.fillStyle = ACC; ctx.fillText(t("game.keys"), W / 2, H / 2 + 26);
        } else if (st === "paused") {
          ctx.font = `400 ${big}px "Instrument Serif", Georgia, serif`; ctx.fillText(t("game.paused"), W / 2, H / 2 - 4);
          ctx.font = `500 11px "JetBrains Mono", monospace`; ctx.fillStyle = ACC; ctx.fillText(t("game.resume").toUpperCase(), W / 2, H / 2 + 26);
        } else {
          ctx.font = `500 11px "JetBrains Mono", monospace`; ctx.fillText(`${t("game.lost").toUpperCase()} ${lostTo}`, W / 2, H / 2 - 62);
          ctx.font = `400 ${huge}px "Instrument Serif", Georgia, serif`; ctx.fillText(money(score), W / 2, H / 2 + 4);
          ctx.font = `500 11px "JetBrains Mono", monospace`;
          if (newBest) { ctx.fillStyle = ACC; ctx.fillText(`★ ${t("game.record").toUpperCase()}`, W / 2, H / 2 + 32); ctx.fillStyle = INK; }
          ctx.fillText(t("game.retry").toUpperCase(), W / 2, H / 2 + 58);
        }
        ctx.textAlign = "left";
      }
    }
    let last = performance.now();
    function loop(now) {
      const dt = Math.min(0.033, (now - last) / 1000); last = now;
      if (isVis()) { update(dt); draw(now); }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
    c.addEventListener("leave", () => { if (st === "playing") { st = "paused"; c.style.touchAction = ""; } });
    addEventListener("blur", () => { if (st === "playing") st = "paused"; });
    c.addEventListener("pointerdown", (e) => { if (e.button > 0) return; e.preventDefault(); flap(); });
    $("#gameStart").addEventListener("click", () => { goTo($("#play")); flap(); });
    // keys: only while the game has focus or a flight is under way; stops the page from scrolling
    document.addEventListener("keydown", (e) => {
      if (!$("#term").hidden || e.metaKey || e.ctrlKey || e.altKey) return;
      if (!(e.key === " " || e.key === "ArrowUp" || e.key === "w" || e.key === "W" || (e.key === "Enter" && document.activeElement === c))) return;
      if (!(document.activeElement === c || (st === "playing" && isVis()))) return;
      e.preventDefault(); e.stopPropagation();
      if (!e.repeat) flap();
    }, true);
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
      ls: () => print("now/  agent/  slop/  records/  path/  brands/  method/  metrix/  offline/  play/  contact/"),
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
