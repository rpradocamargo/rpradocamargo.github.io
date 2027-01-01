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
    // /es/ and /pt/ are their own pages; only the root follows the reader's language
    const own = location.pathname.split("/")[1];
    if (LANGS.includes(own)) return own;
    const saved = store.get("rp-lang");
    if (LANGS.includes(saved)) return saved;
    const nav = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || "en"]).map((l) => String(l).slice(0, 2).toLowerCase());
    return nav.find((l) => LANGS.includes(l)) || "en";
  };
  let lang = pickLang();
  const t = (k) => { const d = I18N.js[lang] || {}; return k in d ? d[k] : I18N.js.en[k]; };
  const fmtNum = (n) => n.toLocaleString(t("locale"));
  // English source text comes from the page itself, or from en.js on /es/ and /pt/
  const EN = window.RP_EN || { html: {}, attr: {} };
  const enHTML = { ...EN.html }, enAttr = { ...EN.attr };
  $$("[data-i18n]").forEach((el) => { enHTML[el.dataset.i18n] ??= el.innerHTML; });
  $$("[data-i18n-attr]").forEach((el) => el.dataset.i18nAttr.split(";").forEach((pair) => { const [a, k] = pair.split(":"); enAttr[k] ??= el.getAttribute(a); }));
  const onLang = [];
  const withService = () => { const v = new URLSearchParams(location.search).get("service"); return v ? "?service=" + encodeURIComponent(v) : ""; };
  function applyLang(next, save) {
    lang = LANGS.includes(next) ? next : "en";
    if (save) {
      store.set("rp-lang", lang);
      try { history.replaceState(null, "", (lang === "en" ? "/" : `/${lang}/`) + withService() + location.hash); } catch {}
    }
    const d = (I18N.html && I18N.html[lang]) || {};
    const tr = (k, fallback) => (lang !== "en" && k in d ? d[k] : fallback);
    document.documentElement.lang = lang === "pt" ? "pt-BR" : lang;
    $$("[data-i18n]").forEach((el) => { el.innerHTML = tr(el.dataset.i18n, enHTML[el.dataset.i18n]); });
    $$("[data-i18n-attr]").forEach((el) => el.dataset.i18nAttr.split(";").forEach((pair) => { const [a, k] = pair.split(":"); el.setAttribute(a, tr(k, enAttr[k])); }));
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
    ["2025", "IBPAD", "Sales Structure & CRM Advisor"],
    ["2025", "Sonic Minds", "Advisor"],
    [null, "Konnect Insights", "Head of Strategic Alliances & GTM"], // where he is today: the line goes on into the next section
  ];
  const tl = $("#timeline");
  const renderTimeline = () => {
    const txt = t("roles");
    tl.innerHTML = roles.map(([y, co, ro, now], i) => `<li><span class="tl__yr">${y || t("tl.year")}</span><i class="tl__node"></i><div class="tl__card"><p class="tl__co">${co}</p><p class="tl__ro">${ro}${now ? `, ${t("tl.now")}` : y ? "" : `, ${t("tl.since")}`}</p>${txt[i][0] ? `<p class="tl__tx">${txt[i][0]}</p>` : ""}<p class="tl__pl">${txt[i][1]}</p></div></li>`).join("");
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
  const GLIDE = 820;
  function step(now) {
    if (!t0) t0 = now;
    const k = reduce ? 1 : Math.min((now - t0) / GLIDE, 1);
    cur = k === 1 ? target : from + (target - from) * (1 - Math.pow(1 - k, 4));
    track.scrollLeft = cur;
    if (k < 1) raf = requestAnimationFrame(step);
    else { raf = 0; animating = false; onScroll(); }
  }
  function go(x) {
    if (V) { glideV(x); return; }
    target = clamp(x, 0, maxPos());
    from = track.scrollLeft; t0 = 0; animating = true;
    if (!raf) raf = requestAnimationFrame(step);
  }

  /* stops: the start of every section, plus inner stops in the wide ones, lined up so a card cut at the
     right edge is the first whole card on the next stop. The last one ends flush with the section. */
  const CARDS = ".board li, .timeline__list li, .win";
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

  /* phones: one swipe, one part. Every section, and every screenful of a long one, gets a marker that CSS snaps to
     (scroll-snap-stop: always), so a part starts with a whole card under the bar and nothing rests half way. */
  const PARTS = ".board li, .timeline__list li, .win, .station, .wall__row", root = document.documentElement;
  const barH = () => $("#bar").offsetHeight;
  let marks = new Map(), gliding = 0, here = null, holding = false;
  // The browser's own bar slides away and back while you scroll and changes innerHeight. Stops and heights use the two fixed
  // sizes of the screen (bar showing, bar away), so nothing above the reader ever changes size because of the bar
  const probe = (c) => document.body.appendChild(Object.assign(document.createElement("i"), { className: "probe " + c, ariaHidden: "true" }));
  const small = probe("probe--s"), large = probe("probe--l"), SH = () => small.offsetHeight || innerHeight, LH = () => large.offsetHeight || innerHeight;
  const contentEnd = (p, top) => Math.max(0, ...[...p.children].filter((c) => !c.matches(".stop, canvas")).map((c) => c.getBoundingClientRect().bottom - top));
  function partsOf(p) { // stops inside a section, measured from its top
    const h = p.offsetHeight - (p.extra || 0), vh = SH(), top = p.getBoundingClientRect().top, end = Math.min(h, Math.ceil(contentEnd(p, top)) + 40) - vh, list = [0];
    if (end < 40) return list; // only its bottom padding is out of sight
    const say = $(".g2__say", p), pad = barH() + (say ? say.offsetHeight + 4 : p.id === "brands" ? 0 : 14); // the brand names sit close together; the game keeps its alerts under the bar
    const cards = $$(PARTS, p).map((c) => { const r = c.getBoundingClientRect(); return [r.top - top - pad, r.bottom - top]; }).filter((c) => c[1] > c[0] + pad);
    for (let x = 0; ;) {
      const next = cards.find((c) => c[1] > x + vh + 4 && c[0] > x + vh * 0.18);
      if (p.id === "path" && next && next === cards[cards.length - 1]) { list.push(Math.round((cards.find((c) => c[0] >= end - 4) || next)[0])); break; } // today's role never stands alone on the last screen
      if (!next) { if (end - x > 40) list.push(end); break; }
      list.push(x = Math.round(next[0]));
    }
    return list;
  }
  function setParts() {
    panels.forEach((p) => {
      const all = V && p.offsetHeight ? partsOf(p) : [0], list = p.id === "play" ? all.slice(1, 2) : all.slice(1), more /* inside the game the finger scrolls freely to the end: a stop there hid the buttons just above it */ = V ? Math.max(0, all[all.length - 1] - (p.offsetHeight - (p.extra || 0) - LH())) : 0;
      if (Math.abs(more - (p.extra || 0)) > 1) { p.extra = more; p.style.setProperty("--extra", more + "px"); } // room for the last part to start at the top
      const old = marks.get(p) || [];
      list.forEach((y, i) => { const m = old[i] || p.appendChild(Object.assign(document.createElement("i"), { className: "stop", ariaHidden: "true" })); if (m.style.top !== y + "px") m.style.top = y + "px"; old[i] = m; });
      old.splice(list.length).forEach((m) => m.remove());
      marks.set(p, old);
    });
  }
  const partStops = () => panels.filter((p) => p.offsetHeight).flatMap((p) => { const y = panelPos(p); return partsOf(p).map((s) => Math.round(y + s)); });
  function stopV() { if (gliding) { cancelAnimationFrame(gliding); gliding = 0; root.classList.remove("gliding"); mark(); } }
  function glideV(x) {
    cancelAnimationFrame(gliding);
    const a = window.scrollY, d = clamp(x, 0, maxPos()) - a, dur = Math.min(1000, 620 + Math.abs(d) * 0.15);
    if (reduce || Math.abs(d) < 1) { gliding = 0; window.scrollTo(0, a + d); return; }
    root.classList.add("gliding");
    let s = 0;
    const f = (now) => { s = s || now; const k = Math.min(1, (now - s) / dur); window.scrollTo(0, a + d * (1 - Math.pow(1 - k, 4))); if (k < 1) gliding = requestAnimationFrame(f); else stopV(); };
    gliding = requestAnimationFrame(f);
  }
  // where the reader is: a stop of a section, or a share of it. Kept when the language, the font or the window changes the heights
  function mark() {
    if (!V || holding || gliding) return;
    const line = innerHeight * 0.4, p = panels.filter((q) => q.offsetHeight && q.getBoundingClientRect().top <= line).pop();
    if (!p) return;
    const r = p.getBoundingClientRect();
    const i = partsOf(p).findIndex((s) => Math.abs(s + r.top) < 5);
    here = { p, i, part: (line - r.top) / r.height, card: i > 0 ? $$(PARTS, p).findIndex((c) => Math.abs(c.getBoundingClientRect().top - barH() - 14) < 6) : -1 };
  }
  function keepPlace() {
    setParts();
    if (!here || gliding) return;
    const list = partsOf(here.p), y = panelPos(here.p), c = here.card >= 0 && $$(PARTS, here.p)[here.card];
    if (c) { // the same card stays on screen
      const at = c.getBoundingClientRect().top + window.scrollY - y - barH() - 14;
      window.scrollTo(0, Math.round(y + list.filter((s) => s <= at + 6).pop()));
      return;
    }
    window.scrollTo(0, Math.round(here.i >= 0 ? y + list[Math.min(here.i, list.length - 1)] : y + here.part * here.p.offsetHeight - innerHeight * 0.4));
  }
  // the texts are replaced one after the other: hold the place until the last one is in
  function holdPlace() {
    if (!V || holding) return;
    holding = true; root.classList.add("gliding");
    queueMicrotask(() => { keepPlace(); requestAnimationFrame(() => { keepPlace(); root.classList.remove("gliding"); holding = false; onScroll(); }); });
  }
  function pageV(dir) {
    const y = window.scrollY, list = partStops(), n = dir > 0 ? list.find((v) => v > y + 4) : list.filter((v) => v < y - 4).pop();
    if (n === undefined) return;
    go(Math.abs(n - y) > innerHeight ? y + dir * innerHeight * 0.85 : n); // a part taller than the window is read in steps
  }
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
  const under = () => { const p = $("#hello").getBoundingClientRect(); return ($("#hello .actions").getBoundingClientRect().bottom - p.top) / p.height; }; // on a phone the globe rises under the buttons
  const goTo = (el) => {
    if (V) { const p = el.closest(".panel"), y = panelPos(p); go(el === p ? y : y + clamp(el.getBoundingClientRect().top - p.getBoundingClientRect().top - barH() - 14, 0, Math.max(0, p.offsetHeight - innerHeight))); return; }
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
    if (e.ctrlKey || (e.target.closest && e.target.closest("#term, dialog"))) return;
    if (V && (innerHeight < 480 || Math.abs(e.deltaX) > Math.abs(e.deltaY))) return;
    const unit = e.deltaMode === 1 ? 36 : e.deltaMode === 2 ? innerWidth : 1;
    const horiz = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    const d = (horiz ? e.deltaX : e.deltaY) * unit, a = Math.abs(d), now = performance.now();
    const gap = now - lastWheel, prev = lastD;
    lastWheel = now; lastD = a;
    if (now < lockUntil) { e.preventDefault(); return; }
    // an app window only takes the wheel after you click in it; the game then keeps it, so a match is never scrolled away
    if (V) {
      e.preventDefault();
      if (gap > 240) sum = 0;
      sum += d;
      if (Math.abs(sum) >= 16) { pageV(Math.sign(sum)); sum = 0; lockUntil = now + 900; }
      return;
    }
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
  addEventListener("scroll", () => { if (V) { mark(); onScroll(); } }, { passive: true });
  addEventListener("touchstart", stopV, { passive: true });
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

  $(".skip").addEventListener("click", (e) => { e.preventDefault(); goTo($("#contact")); });
  // keep keyboard-focused elements in view (horizontal mode)
  track.addEventListener("focusin", (e) => {
    if (V || !e.target.closest(".panel") || e.target.classList.contains("panel")) return; // a section focused by the nav is wider than the screen; don't re-scroll it
    const r = e.target.getBoundingClientRect();
    if (r.left >= 0 && r.right <= innerWidth) return;
    const l = r.left + track.scrollLeft, list = stopsOf(e.target.closest(".panel"));
    go(list.find((x) => l >= x && l + r.width <= x + track.clientWidth) ?? nearest(list, l));
  });

  /* ---------------- scroll-driven UI ----------------
     The strip at the bottom has one clip per section, as wide as the section is, so the frame that slides
     over it shows exactly which part of the site is on screen. Click a clip to go there, drag to scrub. */
  const bar = $("#bar"), rail = $("#rail"), railView = $("#railView"), clips = $$("#rail a"), themeMeta = $('meta[name="theme-color"]');
  const timeline = $(".timeline"), tlItems = () => $$("li", tl);
  /* the career is one line: it bends from job to job, leaves its section, crosses into the next one and ends as Konnect Insights.
     Drawn from where the jobs really are, so it follows the language, the font and the window. */
  const tRail = $(".timeline__rail"), nowEl = $("#now"), flow = { q: reduce ? 1 : 0, y: 0 };
  function drawLine() {
    if (!timeline.offsetWidth) return;
    const W = tRail.offsetWidth, H = tRail.offsetHeight, A = V ? 5 : 10, mid = V ? W / 2 : H / 2, pts = tlItems().map((li) => (V ? li.offsetTop + 18 - tRail.offsetTop : li.offsetLeft + 11)), end = V ? H : W;
    const P = (a, b) => (V ? `${b.toFixed(1)} ${a.toFixed(1)}` : `${a.toFixed(1)} ${b.toFixed(1)}`);
    let d = `M${P(0, mid)}`, at = 0, side = 1;
    [...pts.filter((x) => x > 1), end].forEach((x, i, all) => { // the last stretch arrives flat, so the next section can pick it up
      const l = x - at, last = i === all.length - 1; d += `C${P(at + l * 0.36, mid + (i ? side * A * 1.3 : 0))} ${P(x - l * 0.36, mid + (last ? 0 : side * A * 1.3))} ${P(x, mid)}`; at = x; side = -side; });
    $$("svg", tRail).forEach((s) => { s.setAttribute("width", W); s.setAttribute("height", H); $("path", s).setAttribute("d", d); });
    const p = nowEl.getBoundingClientRect(), r = tRail.getBoundingClientRect(), path = $("#path").getBoundingClientRect();
    flow.y = V ? r.left + W / 2 - p.left : r.top + H / 2 - path.top;
    nowEl.style.setProperty("--line", flow.y.toFixed(1) + "px");
    if (flow.measure) flow.measure();
  }
  onLang.push(drawLine);
  if (window.ResizeObserver) { let q = 0; const ro = new ResizeObserver(() => { if (!q) q = requestAnimationFrame(() => { q = 0; drawLine(); }); }); [timeline, nowEl, $("#net"), $(".col--text", nowEl), $("#path")].forEach((el) => ro.observe(el)); }
  // text and windows travel at slightly different speeds while a section slides in
  const layers = panels.map((p) => p.id === "now" ? [] /* tied to the career line */ : [...$$(".col--text", p).map((el) => [el, 0.05]), ...$$(".win, .net", p).map((el) => [el, 0.13])]);
  let active = null, resting = panels[0], restX = 0, landing = null, barPanel = null;
  function setActive(p) {
    if (p === active) return;
    active = p;
    panels.forEach((x) => x.classList.toggle("is-on", x === p || (V && x.classList.contains("is-on"))));
    $$('#rail a, #menuList a').forEach((a) => { if (a.getAttribute("href") === "#" + p.id) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
  }
  function setBar(p) {
    if (p === barPanel) return;
    barPanel = p;
    bar.dataset.tone = p.dataset.tone;
    const g = getComputedStyle(p).backgroundColor;
    bar.style.setProperty("--ground", g);
    themeMeta.content = g;
  }
  const barParts = [$(".mark", bar), $(".lang", bar), $("#termOpen"), $("[data-mail-open]", bar)];
  let barX = [];
  const placeBar = () => { barX = barParts.map((el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; }); };
  const setPart = (el, p) => {
    if (el.on === p) return;
    el.on = p;
    if (!p) { delete el.dataset.tone; el.style.removeProperty("--ground"); return; }
    el.dataset.tone = p.dataset.tone; el.style.setProperty("--ground", getComputedStyle(p).backgroundColor);
  };
  const solidBar = () => { if (barPanel) bar.classList.toggle("is-solid", !V && barPanel.scrollTop > 4); };
  panels.forEach((p) => p.addEventListener("scroll", solidBar, { passive: true }));
  function onScroll() {
    const x = pos(), m = maxPos() || 1, view = V ? innerHeight : innerWidth;
    const at = (y) => { let r = panels[0]; for (const p of panels) if (p.offsetWidth && panelPos(p) <= y) r = p; return r; };
    setActive(at(x + view * (V ? 0.6 : 0.4)));
    if (V && active) active.classList.add("is-on");
    setBar(at(x + (V ? bar.offsetHeight / 2 : view * 0.5)));
    barParts.forEach((el, i) => setPart(el, V ? null : at(x + barX[i])));
    solidBar();
    if (!V && !animating) { resting = active; restX = x - active.offsetLeft; }
    if (V) bar.style.setProperty("--prog", clamp(x / m, 0, 1).toFixed(5));
    else {
      const a = railAt(x, 0) - 4, b = railAt(x + view, 1) + 4;
      const rw = (b - a).toFixed(2) + "px"; if (railView.style.width !== rw) railView.style.width = rw;
      railView.style.transform = `translateX(${a.toFixed(3)}px)`;
    }
    // career line: fills up to the middle of the screen
    if (timeline.offsetWidth) {
      const r = tRail.getBoundingClientRect(), n = nowEl.getBoundingClientRect(), size = V ? innerHeight : innerWidth, near = V ? n.top : n.left, head = size * ((V ? 0.6 : 0.5) + 0.36 * clamp(2 - near / size, 0, 1)) /* it runs ahead on the last screen, so today's role is lit when the career comes to rest */, f = clamp(V ? (head - r.top) / r.height : (head - r.left) / r.width, 0, 1);
      timeline.style.setProperty("--tp", f.toFixed(5));
      if (!reduce) flow.q = clamp((head - near) / head, 0, 1); // 1 when the section rests on screen
      tlItems().forEach((li) => { const b = li.getBoundingClientRect(); li.classList.toggle("past", (V ? b.top + 16 : b.left) <= head); });
    }
    if (reduce) return;
    panels.forEach((p, i) => {
      const d = V || p.offsetWidth > innerWidth + 4 ? 0 : p.offsetLeft - x;
      for (const [el, k] of layers[i]) el.style.translate = d && Math.abs(d) < view ? `${(d * k).toFixed(3)}px 0` : "";
    });
  }
  // sections change size when the web font arrives or the language changes: stay on the same spot of the same section
  function anchor() {
    if (V) { if (landing) here = { p: landing, i: 0, part: 0 }; holdPlace(); return; }
    if (landing) stopGlide(); // nobody has touched the page yet: the section in the link wins
    else if (animating || touching) { settle(GLIDE + 100); return; }
    const to = clamp(landing ? landing.offsetLeft : resting.offsetLeft + restX, 0, maxPos());
    if (Math.abs(to - track.scrollLeft) > 1) track.scrollLeft = cur = target = to;
  }
  ["wheel", "touchstart", "pointerdown", "keydown", "click"].forEach((e) => addEventListener(e, () => { landing = null; }, { passive: true, capture: true }));
  // where a point of the site falls on the strip, and back
  let cuts = [];
  function sizeClips() {
    placeBar();
    clips.forEach((a) => { a.style.flexGrow = $(a.getAttribute("href")).offsetWidth; });
    cuts = clips.map((a) => { const p = $(a.getAttribute("href")); return [p.offsetLeft, p.offsetLeft + p.offsetWidth, a.offsetLeft, a.offsetLeft + a.offsetWidth]; });
  }
  const railAt = (x, end) => { const c = cuts.find((q) => (end ? x <= q[1] + 0.5 : x < q[1] - 0.5)) || cuts[cuts.length - 1]; return c ? c[2] + clamp((x - c[0]) / (c[1] - c[0]), 0, 1) * (c[3] - c[2]) : 0; };
  const siteAt = (x) => { const c = cuts.find((q) => x <= q[3]) || cuts[cuts.length - 1]; return c[0] + clamp((x - c[2]) / (c[3] - c[2]), 0, 1) * (c[1] - c[0]); };
  // cards in the wide sections keep their width, so letters can open without pushing the page
  function lockBoard() {
    const li = $$(".board li"); li.forEach((x) => { x.style.width = ""; });
    if (!V) li.map((x) => x.offsetWidth).forEach((w, i) => { li[i].style.width = w + "px"; });
  }
  onLang.push(() => { lockBoard(); if (!V) sizeClips(); anchor(); onScroll(); settle(0); });

  // drag the strip to scrub through the site
  (() => {
    let s = null, moved = false;
    const toX = (cx) => { const r = rail.getBoundingClientRect(); return clamp(siteAt(cx - r.left) - innerWidth / 2, 0, maxPos()); };
    rail.addEventListener("pointerdown", (e) => { if (e.button) return; s = e.clientX; moved = false; });
    addEventListener("pointermove", (e) => {
      if (s === null) return;
      if (!moved && Math.abs(e.clientX - s) < 5) return;
      if (!moved) { moved = true; touching = true; stopGlide(); rail.classList.add("scrub"); }
      track.scrollLeft = toX(e.clientX);
    });
    const end = () => { if (s === null) return; s = null; if (moved) { touching = false; held = null; rail.classList.remove("scrub"); settle(0); } };
    addEventListener("pointerup", end); addEventListener("pointercancel", end);
    rail.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    rail.addEventListener("dragstart", (e) => e.preventDefault());
  })();

  /* ---------------- menu (phones): the same strip, turned on its side ---------------- */
  (() => {
    const menu = $("#menu"), list = $("#menuList"), opener = $("#menuOpen");
    clips.forEach((a, i) => { const c = a.cloneNode(true); c.style.setProperty("--i", i); c.removeAttribute("style"); c.style.setProperty("--i", i); list.append(c); });
    opener.addEventListener("click", () => { menu.showModal(); });
    $("#menuClose").addEventListener("click", () => menu.close());
    list.addEventListener("click", (e) => { if (e.target.closest("a")) menu.close(); }, true);
  })();

  // in-page links
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("[data-go]");
    if (!a || e.defaultPrevented) return;
    const id = a.getAttribute("href").slice(1), el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    goTo(el);
    history.replaceState(null, "", "#" + id);
    el.setAttribute("tabindex", "-1");
    setTimeout(() => el.focus({ preventScroll: true }), reduce ? 0 : 700);
  });

  function setMode() {
    const keep = active;
    V = VQ.matches;
    stopGlide();
    panels.forEach((p, i) => { p.classList.remove("is-on"); layers[i].forEach(([el]) => { el.style.translate = ""; }); });
    active = barPanel = null;
    if (V) track.scrollLeft = 0; else window.scrollTo(0, 0);
    here = null;
    requestAnimationFrame(() => {
      setLines(); lockBoard(); if (!V) sizeClips();
      if (keep && keep !== panels[0] && keep.offsetWidth) { if (V) { here = { p: keep, i: 0, part: 0 }; holdPlace(); } else track.scrollLeft = cur = target = keep.offsetLeft; }
      onScroll();
    });
  }
  if (VQ.addEventListener) VQ.addEventListener("change", setMode); else if (VQ.addListener) VQ.addListener(setMode);
  let resizeT = 0, lastW = innerWidth;
  // sections that grow while you use them (the game, the generator) keep their stops right
  if (window.ResizeObserver) { let q = 0; const ro = new ResizeObserver(() => { if (V && !q) q = requestAnimationFrame(() => { q = 0; if (!holding) setParts(); }); }); panels.forEach((p) => ro.observe(p)); }
  addEventListener("resize", () => {
    if (!V) { stopGlide(); sizeClips(); track.scrollLeft = cur = target = nearest(stopsOf(resting), track.scrollLeft); }
    if (V && innerWidth === lastW && coarse) { setParts(); return; } // the browser's own bar sliding away
    lastW = innerWidth;
    onScroll();
    clearTimeout(resizeT); resizeT = setTimeout(() => { setLines(); lockBoard(); if (!V) sizeClips(); anchor(); onScroll(); }, 160);
  });
  if (location.hash) {
    const el = document.getElementById(location.hash.slice(1));
    if (el && el.classList.contains("panel")) addEventListener("load", () => { landing = el; if (V) window.scrollTo(0, panelPos(el)); else track.scrollLeft = cur = target = el.offsetLeft; onScroll(); });
  }

  /* ---------------- headings that open ----------------
     Lines are broken once, at full width, so a heading can widen without its words jumping between lines. */
  const esc = (v) => v.replace(/[<>&]/g, (m) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[m]));
  function setLines() {
    $$(".panel h2").forEach((h) => {
      if (!h.offsetWidth) return;
      const words = h.textContent.trim().split(/\s+/);
      h.classList.add("measure"); h.style.minWidth = "";
      h.textContent = words.join(" ");
      const range = document.createRange(), node = h.firstChild, lines = [];
      let i = 0, top = null;
      for (const w of words) {
        range.setStart(node, i); range.setEnd(node, i + w.length); i += w.length + 1;
        const y = range.getClientRects()[0].top;
        if (top === null || Math.abs(y - top) > 4) { lines.push([]); top = y; }
        lines[lines.length - 1].push(w);
      }
      h.innerHTML = lines.map((l) => `<span class="ln">${esc(l.join(" "))}</span>`).join(" ");
      const full = h.offsetWidth;
      if (!V && h.closest(".records")) h.style.minWidth = full + "px"; // this heading sits in the row with the numbers
      h.classList.remove("measure");
    });
  }
  onLang.unshift(setLines);

  /* ---------------- the name answers the pointer ----------------
     Letters near the pointer open to the widest cut, the rest narrow to make room. */
  (() => {
    if (coarse || reduce) return;
    const h = $("#name"), hello = $("#hello");
    let letters = null, px = 0, py = 0, raf = 0;
    function live() {
      letters = [];
      $$(".hello__ln", h).forEach((ln) => {
        const small = $("small", ln), word = (ln.firstChild.textContent || "").trim();
        ln.firstChild.remove();
        const frag = document.createDocumentFragment();
        [...word].forEach((ch) => { const s = document.createElement("span"); s.textContent = ch; frag.append(s); letters.push({ s, w: 118 }); });
        if (small) frag.append(" ");
        ln.prepend(frag); ln.classList.add("live");
      });
    }
    let lastF = 0;
    function frame(now) {
      const ease = 1 - Math.pow(0.86, clamp(now - lastF, 4, 50) / 16.7); lastF = now;
      raf = 0;
      const r = h.getBoundingClientRect(), size = r.height;
      const near = active === panels[0] && py > r.top - size * 0.35 && py < r.bottom + size * 0.35 && px < r.right + size * 0.6;
      let busy = false;
      const spots = letters.map((l) => { const b = l.s.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
      letters.forEach((l, i) => {
        const d = Math.hypot(px - spots[i][0], (py - spots[i][1]) * 1.3) / (size * 0.42);
        const to = near ? 78 + 47 * Math.exp(-d * d) : 118, n = l.w + (to - l.w) * ease;
        if (Math.abs(to - l.w) > 0.2) { l.w = n; l.s.style.fontStretch = n.toFixed(2) + "%"; busy = true; }
      });
      if (busy) raf = requestAnimationFrame(frame);
    }
    setTimeout(() => {
      hello.addEventListener("pointermove", (e) => { px = e.clientX; py = e.clientY; if (!letters) live(); if (!raf) raf = requestAnimationFrame(frame); }, { passive: true });
      hello.addEventListener("pointerleave", () => { px = py = -9999; if (letters && !raf) raf = requestAnimationFrame(frame); });
    }, 1700); // after the opening move
  })();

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

  /* ---------------- the globe, and the map behind the contact section ----------------
     One wireframe earth, drawn twice. Coastlines come from land.js. */
  const R = Math.PI / 180;
  const vec = (lat, lon) => [Math.cos(lat * R) * Math.cos(lon * R), Math.cos(lat * R) * Math.sin(lon * R), Math.sin(lat * R)];
  const CITIES = {
    "São Paulo": [-23.55, -46.63], "Rio de Janeiro": [-22.91, -43.17], "Belo Horizonte": [-19.92, -43.94], "Brasília": [-15.79, -47.88], "Cuiabá": [-15.6, -56.1],
    "Porto Alegre": [-30.03, -51.23], "Joinville": [-26.3, -48.85], "Fortaleza": [-3.73, -38.52], "Porto Velho": [-8.76, -63.9],
    "Buenos Aires": [-34.6, -58.38], "Santiago": [-33.45, -70.67], "Lima": [-12.05, -77.04], "Bogotá": [4.71, -74.07], "Cartagena": [10.39, -75.51],
    "Mexico City": [19.43, -99.13], "Miami": [25.76, -80.19], "New York": [40.71, -74.01], "Washington DC": [38.91, -77.04],
    "London": [51.51, -0.13], "Manchester": [53.48, -2.24], "Madrid": [40.42, -3.7], "Lisbon": [38.72, -9.14], "Paris": [48.86, 2.35],
    "Amsterdam": [52.37, 4.9], "Dortmund": [51.51, 7.47], "München": [48.14, 11.58], "Hergiswil": [46.99, 8.3], "Prague": [50.08, 14.44],
    "Copenhagen": [55.68, 12.57], "Moscow": [55.76, 37.62], "Dubai": [25.2, 55.27], "Doha": [25.29, 51.53],
    "Mumbai": [19.08, 72.88], "New Delhi": [28.61, 77.21], "Singapore": [1.35, 103.82], "Hong Kong": [22.32, 114.17],
  };
  // only these get a name on the globe, in this order of importance
  const NAMED = ["São Paulo", "Mexico City", "Bogotá", "Santiago", "Buenos Aires", "Lima", "Miami", "New York", "Madrid", "Lisbon", "London", "Prague", "Dubai", "Singapore", "Hong Kong", "Fortaleza"];
  const land = (() => {
    const rings = [], C = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";
    for (const str of (window.RP_LAND || "").split(".")) {
      let i = 0, x = 0, y = 0; const ll = [];
      const num = () => { let n = 0, s = 0, d; do { d = C.indexOf(str[i++]); n |= (d & 31) << s; s += 5; } while (d & 32); return n & 1 ? -(n + 1) / 2 : n / 2; };
      while (i < str.length) { x += num(); y += num(); ll.push([x / 10, y / 10]); }
      if (ll.length > 2) rings.push(ll);
    }
    const W = 720, H = 360, c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.beginPath();
    rings.forEach((r) => r.forEach(([lo, la], k) => g[k ? "lineTo" : "moveTo"]((lo + 180) * 2, (90 - la) * 2)));
    g.fill("evenodd");
    const px = g.getImageData(0, 0, W, H).data;
    const isLand = (la, lo) => px[(clamp(Math.round((90 - la) * 2), 0, H - 1) * W + clamp(Math.round((lo + 180) * 2), 0, W - 1)) * 4 + 3] > 127;
    const dots = (step) => { const out = []; for (let la = -84; la < 84; la += step) { const n = Math.max(1, Math.round((360 * Math.cos(la * R)) / step)); for (let k = 0; k < n; k++) { const lo = -180 + (360 * (k + ((la / step) & 1) * 0.5)) / n; if (isLand(la, lo)) out.push(vec(la, lo)); } } return out; };
    // the cuts along the date line and the pole are not coast
    const coast = rings.map((r) => r.map(([lo, la]) => ({ v: vec(la, lo), cut: Math.abs(lo) > 179.4 || la < -89 })));
    return { coast, dots };
  })();
  function arc(a, b, lift) {
    const om = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)), so = Math.sin(om) || 1, N = 56, pts = [];
    for (let k = 0; k <= N; k++) {
      const f = k / N, A = Math.sin((1 - f) * om) / so, B = Math.sin(f * om) / so, h = 1 + lift * Math.sin(Math.PI * f) * Math.min(1, om / 1.2);
      pts.push([(a[0] * A + b[0] * B) * h, (a[1] * A + b[1] * B) * h, (a[2] * A + b[2] * B) * h]);
    }
    return pts;
  }
  // city names stay out from under the text: these are its boxes, in canvas pixels, refreshed a few times a second
  function keepClear(c, sel) {
    const words = $$(sel), g = document.createRange(); let keep = [], at = -1e9;
    return () => {
      const now = performance.now(); if (now - at < 300) return keep; at = now;
      const q = c.getBoundingClientRect();
      return (keep = words.filter((x) => x.offsetWidth).map((x) => { g.selectNodeContents(x); const r = g.getBoundingClientRect(); return [r.left - q.left - 8, r.top - q.top - 4, r.right - q.left + 8, r.bottom - q.top + 4]; }));
    };
  }
  function Earth(c, o) {
    const ctx = c.getContext("2d"), isVis = watch(c), dots = land.dots(o.step);
    const arcs = o.pairs.map(([a, b]) => arc(vec(...CITIES[a]), vec(...CITIES[b]), o.lift));
    const grid = []; for (let lo = -180; lo < 180; lo += 15) grid.push(Array.from({ length: 61 }, (_, i) => vec(-90 + i * 3, lo)));
    for (let la = -75; la <= 75; la += 15) grid.push(Array.from({ length: 91 }, (_, i) => vec(la, -180 + i * 4)));
    const cities = Object.entries(CITIES).map(([n, ll]) => ({ n, v: vec(...ll) }));
    const st = { lon: o.lon, lat: o.lat, cx: 0, cy: 0, s: 1 };
    let born = 0, was = 0, cl, sl, cp, sp; const tags = {};
    const P = (v) => { const a = v[0] * cl + v[1] * sl; return [v[1] * cl - v[0] * sl, sp * a - cp * v[2], sp * v[2] + cp * a]; };
    const cut = (pts, a, b) => { // the piece of a line from a to b, both may fall between points
      const n = pts.length - 1; a = clamp(a, 0, n); b = clamp(b, 0, n); if (b <= a) return [];
      const mid = (x) => { const i = Math.min(n - 1, Math.floor(x)), f = x - i, p = pts[i], q = pts[i + 1]; return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f]; };
      return [mid(a), ...pts.slice(Math.floor(a) + 1, Math.ceil(b)), mid(b)];
    };
    const seen = (p) => p[2] > 0 || p[0] * p[0] + p[1] * p[1] > 1;
    function path(pts, front, test) {
      let pen = false;
      for (const q of pts) {
        const p = P(q.v || q), on = !q.cut && (test ? test(p) : front ? p[2] > 0 : p[2] <= 0);
        if (on) { const X = st.cx + p[0] * st.s, Y = st.cy + p[1] * st.s; pen ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }
        pen = on;
      }
    }
    function draw(now) {
      const { w, h, dpr } = fitCanvas(c); if (!born) born = now;
      const age = reduce ? 9 : Math.max(0, now - born) / 1000, box = o.place(w / dpr, h / dpr);
      st.cx = box[0] * dpr; st.cy = box[1] * dpr; st.s = box[2] * dpr;
      cl = Math.cos(st.lon * R); sl = Math.sin(st.lon * R); cp = Math.cos(st.lat * R); sp = Math.sin(st.lat * R);
      ctx.clearRect(0, 0, w, h); ctx.lineJoin = ctx.lineCap = "round";
      const { cx, cy, s } = st, K = o.ink;
      if (K.ball) { ctx.fillStyle = K.ball; ctx.beginPath(); ctx.arc(cx, cy, s, 0, 7); ctx.fill(); }
      const stroke = (style, lw) => { ctx.strokeStyle = style; ctx.lineWidth = lw * dpr; ctx.stroke(); };
      if (K.back) { ctx.beginPath(); land.coast.forEach((r) => path(r, false)); stroke(K.back, 1); }
      ctx.beginPath(); grid.forEach((l) => path(l, true)); stroke(K.grid, 1);
      if (K.rim) { ctx.beginPath(); ctx.arc(cx, cy, s, 0, 7); stroke(K.rim, 1.25); }
      // land: dots, brighter towards the middle
      const d = o.dot * dpr;
      const bins = [new Path2D(), new Path2D(), new Path2D()];
      for (const v of dots) { const a = v[0] * cl + v[1] * sl, z = sp * v[2] + cp * a; if (z <= 0) continue; const X = cx + (v[1] * cl - v[0] * sl) * s, Y = cy + (sp * a - cp * v[2]) * s; if (X > -9 && X < w + 9 && Y > -9 && Y < h + 9) bins[z < 0.35 ? 0 : z < 0.7 ? 1 : 2].rect(X - d / 2, Y - d / 2, d, d); }
      bins.forEach((b, i) => { ctx.fillStyle = K.dots[i]; ctx.fill(b); });
      ctx.beginPath(); land.coast.forEach((r) => path(r, true)); stroke(K.coast, o.coastW);
      // routes: each one draws itself, then a light keeps travelling along it
      const tails = [];
      ctx.beginPath();
      arcs.forEach((pts, i) => {
        const grow = clamp((age - 0.5 - i * 0.07) / 1.4, 0, 1); if (!grow) return;
        path(grow < 1 ? cut(pts, 0, (1 - Math.pow(1 - grow, 3)) * (pts.length - 1)) : pts, true, seen);
        if (reduce || grow < 1) return;
        const f = ((age * 0.17 + i * 0.137) % 1.3) * pts.length;
        if (f - 13 < pts.length) tails.push([pts, f]);
      });
      stroke(K.arc, 1.25);
      for (let q = 1; q <= 4; q++) {
        ctx.beginPath();
        for (const [pts, f] of tails) path(cut(pts, f - 13 + (q - 1) * 3.25, f - 13 + q * 3.25), true, seen);
        ctx.globalAlpha = q / 4; stroke(K.light, 2.6);
      }
      ctx.globalAlpha = 1;
      // cities, then names where they don't collide
      const boxes = (o.avoid ? o.avoid() : []).map((b) => b.map((v) => v * dpr)), fs = o.font * dpr; ctx.font = `600 ${fs}px Archivo, sans-serif`; ctx.textBaseline = "middle";
      cities.forEach(({ n, v }) => {
        const p = P(v); if (p[2] < 0.05) return; const home = n === "São Paulo", X = cx + p[0] * s, Y = cy + p[1] * s;
        if (home) { const k = reduce ? 0.4 : (age * 0.55) % 1; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc(X, Y, (5 + k * 24) * dpr, 0, 7); stroke(K.home, 2); ctx.globalAlpha = 1; }
        ctx.fillStyle = home ? K.home : K.city; ctx.beginPath(); ctx.arc(X, Y, (home ? 5.5 : 2.6) * dpr, 0, 7); ctx.fill();
      });
      if (o.names && !o.names()) return; const soft = reduce ? 1 : 1 - Math.pow(0.9, clamp(now - was, 0, 64) / 16); was = now;
      NAMED.forEach((n) => {
        const p = P(vec(...CITIES[n])), tag = tags[n] || (tags[n] = { a: 0, left: false }); if (p[2] < 0.42) { tag.a = 0; return; }
        const home = n === "São Paulo", X = cx + p[0] * s, Y = cy + p[1] * s, g = (home ? 14 : 8) * dpr, tw = ctx.measureText(n).width;
        const free = (b) => b[0] > 0 && b[2] < w - 6 * dpr && !boxes.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
        const right = [X + g, Y - fs * 0.7, X + g + tw, Y + fs * 0.7], left = [X - g - tw, right[1], X - g, right[3]];
        const sides = tag.left ? [left, right] : [right, left], fit = sides.find(free), stay = fit === sides[0] || !fit; // changes side only once it has faded out
        tag.a += ((fit && stay ? 1 : 0) - tag.a) * soft; if (!stay && tag.a < 0.04) tag.left = !tag.left; if (tag.a < 0.01) return; const b = sides[0];
        boxes.push([b[0] - 6 * dpr, b[1] - 2 * dpr, b[2] + 6 * dpr, b[3] + 2 * dpr]);
        ctx.globalAlpha = clamp((p[2] - 0.42) * 6, 0, 1) * tag.a;
        if (K.halo) { ctx.strokeStyle = K.halo; ctx.lineWidth = 5 * dpr; ctx.strokeText(n, b[0], Y); }
        ctx.fillStyle = K.city; ctx.fillText(n, b[0], Y); ctx.globalAlpha = 1;
      });
    }
    if (window.requestIdleCallback) addEventListener("load", () => setTimeout(() => requestIdleCallback(() => { if (isVis() === false && c.offsetWidth) { draw(performance.now()); born = 0; } }), 2500)); // ready before you get there
    let last = performance.now();
    (function loop(now) {
      const dt = Math.min(64, now - last); last = now;
      if (isVis() !== false && c.offsetWidth) { if (o.move) o.move(st, dt, now); draw(now); }
      requestAnimationFrame(loop);
    })(last);
    return st;
  }

  (() => { // hello: sways around Latin America; let go of it and it swings back
    const c = $("#globe"), LON = -52, LAT = -4;
    let drag = null, vx = 0, vy = 0, free = -1e9;
    const avoid = keepClear(c, ".hello__ln, .hello__role, .hello__sub, .hello .actions, .bar");
    const st = Earth(c, {
      lon: LON - 60, lat: LAT, step: 2.7, dot: 1.9, coastW: 1.2, lift: 0.32, font: 13, avoid,
      pairs: Object.keys(CITIES).filter((n) => n !== "São Paulo").map((n) => ["São Paulo", n]),
      place: (w, h) => (V ? [w / 2, Math.max(h - w * 0.2, h * under() + w * 0.63), w * 0.56] : [w - Math.min(w * 0.3, h * 0.55), h * 0.5, Math.min(w * 0.315, h * 0.47)]),
      ink: { ball: "#16236E", back: "rgba(160,178,255,.13)", grid: "rgba(160,178,255,.15)", rim: "rgba(190,203,255,.75)", dots: ["rgba(142,163,255,.4)", "rgba(152,172,255,.62)", "rgba(168,186,255,.85)"], coast: "rgba(222,230,255,.8)", arc: "rgba(255,82,38,.55)", light: "#FFB59E", home: "#FF5226", city: "#fff", halo: "rgba(17,28,92,.85)" },
      move(s, dt, now) {
        if (drag) return;
        if (Math.abs(vx) + Math.abs(vy) > 0.002) { s.lon += vx * dt; s.lat = clamp(s.lat + vy * dt, -75, 75); const f = Math.pow(0.95, dt / 16); vx *= f; vy *= f; free = now; return; }
        const k = now - free < 1800 ? 0 : 1 - Math.pow(0.985, dt / 16);
        const aim = reduce ? LON : LON + Math.sin(now / 9000) * 24, off = ((aim - s.lon + 540) % 360) - 180;
        s.lon += off * (reduce ? 1 : k); s.lat += (LAT - s.lat) * k;
      },
    });
    c.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, t: performance.now() }; vx = vy = 0; c.setPointerCapture(e.pointerId); });
    c.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const now = performance.now(), dt = Math.max(8, now - drag.t), k = 0.28, dx = -(e.clientX - drag.x) * k, dy = (e.clientY - drag.y) * k;
      st.lon += dx; if (!V) st.lat = clamp(st.lat + dy, -75, 75);
      vx = vx * 0.6 + (dx / dt) * 0.4; vy = V ? 0 : vy * 0.6 + (dy / dt) * 0.4; drag = { x: e.clientX, y: e.clientY, t: now };
    });
    const end = () => { if (drag && performance.now() - drag.t > 80) vx = vy = 0; if (reduce) vx = vy = 0; drag = null; free = performance.now(); };
    c.addEventListener("pointerup", end); c.addEventListener("pointercancel", end);
  })();

  (() => { // contact: the same routes, now flying in
    let mx = 0, my = 0;
    if (!coarse && !reduce) $("#contact").addEventListener("pointermove", (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
    Earth($("#latam"), {
      lon: -58, lat: -14, step: 1.5, dot: 3, coastW: 2, lift: 0.22, font: 15, names: () => !V, avoid: keepClear($("#latam"), ".contact__title, .contact .lede, .contact .actions, .social, .contact__foot, .bar"),
      pairs: [["New York", "São Paulo"], ["Miami", "Bogotá"], ["London", "São Paulo"], ["Madrid", "Buenos Aires"], ["Lisbon", "Rio de Janeiro"], ["Prague", "São Paulo"], ["Singapore", "São Paulo"], ["Dubai", "São Paulo"], ["Madrid", "Mexico City"], ["Miami", "Lima"], ["New York", "Santiago"], ["London", "Bogotá"]],
      place: (w, h) => (V ? [w * 0.5, h * 0.62, w * 1.05] : [w * 0.76, h * 0.5, h * 0.92]),
      ink: { grid: "rgba(11,19,64,.16)", dots: ["rgba(11,19,64,.3)", "rgba(11,19,64,.42)", "rgba(11,19,64,.5)"], coast: "rgba(11,19,64,.95)", arc: "rgba(255,255,255,.6)", light: "#fff", home: "#fff", city: "#0B1340", halo: "rgba(255,82,38,.92)" },
      move(s, dt) { const k = 1 - Math.pow(0.95, dt / 16); s.lon += (-58 + mx * 14 - s.lon) * k; s.lat += (-14 - my * 9 - s.lat) * k; },
    });
  })();

  /* ---------------- windows: drag, throw, collapse, bring to front ---------------- */
  // a full-screen dialog with its own step in the browser's history, so the back button closes it and nothing else.
  // Going back takes a moment: opening again meanwhile waits for it, or the late "back" would close the new one.
  const mine = () => !!(history.state && history.state.full); if (mine()) history.replaceState(null, "", location.href);
  function sheet(dlg) {
    let leaving = false, next = null;
    const done = () => { if (!leaving) return; leaving = false; const f = next; next = null; if (f) f(); };
    dlg.addEventListener("close", () => { if (mine()) { leaving = true; history.back(); setTimeout(done, 800); } });
    addEventListener("popstate", () => { if (leaving) done(); else if (dlg.open && !mine()) dlg.close(); });
    return (show) => { if (dlg.open) return; const go = () => { if (dlg.open) return; dlg.showModal(); history.pushState({ full: 1 }, ""); show(); }; if (leaving) next = go; else go(); };
  }
  let topZ = 5, playFull = () => {};
  $$("[data-win]").forEach((win) => {
    const bar = $("[data-drag]", win); if (!bar) return;
    const min = document.createElement("button"); min.type = "button"; min.className = "win__min"; bar.prepend(min);
    const name = () => { const shut = win.classList.contains("is-min"); min.setAttribute("aria-expanded", String(!shut)); min.setAttribute("aria-label", `${t(shut ? "win.open" : "win.shut")}: ${$("span", bar).textContent}`); };
    min.addEventListener("click", () => { win.classList.toggle("is-min"); name(); });
    onLang.push(name);
    win.addEventListener("pointerdown", () => { if ($$("[data-win]", win.parentElement).length > 1) win.style.setProperty("--z", ++topZ); });
    if (coarse) return;
    let s = null, x = 0, y = 0, vx = 0, vy = 0, raf = 0, last = 0;
    const LX = 420, LY = 260;
    const put = () => { win.style.setProperty("--wx", x.toFixed(3) + "px"); win.style.setProperty("--wy", y.toFixed(3) + "px"); };
    const soft = (v, m) => (Math.abs(v) <= m ? v : Math.sign(v) * (m + (Math.abs(v) - m) * 0.25)); // past the edge it resists
    function slide(now) { // let go while moving and it keeps gliding, then settles
      const dt = Math.min(32, now - last); last = now;
      x += vx * dt; y += vy * dt; const f = Math.pow(0.91, dt / 16); vx *= f; vy *= f;
      const tx = clamp(x, -LX, LX), ty = clamp(y, -LY, LY); const g = 1 - Math.pow(0.82, dt / 16); x += (tx - x) * g; y += (ty - y) * g; put();
      raf = Math.abs(vx) + Math.abs(vy) > 0.01 || Math.abs(tx - x) + Math.abs(ty - y) > 0.3 ? requestAnimationFrame(slide) : 0;
    }
    bar.addEventListener("pointerdown", (e) => { if (e.button !== 0 || V || e.target.closest("button") || win.closest("dialog")) return; cancelAnimationFrame(raf); raf = 0; s = { px: e.clientX, py: e.clientY, x, y, lx: e.clientX, ly: e.clientY, lt: performance.now() }; vx = vy = 0; bar.setPointerCapture(e.pointerId); win.classList.add("dragging"); });
    bar.addEventListener("pointermove", (e) => {
      if (!s) return;
      x = soft(s.x + e.clientX - s.px, LX); y = soft(s.y + e.clientY - s.py, LY); put();
      const now = performance.now(), dt = Math.max(6, now - s.lt); vx = vx * 0.5 + ((e.clientX - s.lx) / dt) * 0.5; vy = vy * 0.5 + ((e.clientY - s.ly) / dt) * 0.5; s.lx = e.clientX; s.ly = e.clientY; s.lt = now;
    });
    const up = () => { if (!s) return; if (reduce || performance.now() - s.lt > 90) vx = vy = 0; s = null; win.classList.remove("dragging"); last = performance.now(); raf = requestAnimationFrame(slide); };
    bar.addEventListener("pointerup", up); bar.addEventListener("pointercancel", up);
    bar.addEventListener("dblclick", (e) => { if (e.target.closest("button") || win.closest("dialog")) return; cancelAnimationFrame(raf); raf = 0; vx = vy = 0; const x0 = x, y0 = y, t0 = performance.now(); (function home(now) { const k = reduce ? 1 : clamp((now - t0) / 500, 0, 1), e2 = Math.pow(1 - k, 4); x = x0 * e2; y = y0 * e2; put(); if (k < 1) raf = requestAnimationFrame(home); else raf = 0; })(t0); });
  });

  /* ---------------- partner network: springs. Pull a partner and the rest follows ---------------- */
  (() => {
    const svg = $("#net"), links = $("#netLinks"), isVis = watch($("#now")), stream = $("#stream"), [bed, ink] = $$("path", stream), dye = $("#streamInk"), NS = "http://www.w3.org/2000/svg";
    const nodes = $$(".node", svg).map((el, i) => ({ el, hx: +el.dataset.x, hy: +el.dataset.y, x: +el.dataset.x, y: +el.dataset.y, vx: 0, vy: 0, i, core: el.classList.contains("node--core") }));
    const core = nodes.find((n) => n.core), rest = nodes.filter((n) => !n.core);
    // on phones the line comes from above, so the partners at the top leave it room
    const homes = () => nodes.forEach((n) => { const p = V && n.el.dataset.p ? n.el.dataset.p.split(",") : [n.el.dataset.x, n.el.dataset.y]; n.hx = +p[0]; n.hy = +p[1]; });
    homes(); if (VQ.addEventListener) VQ.addEventListener("change", homes);
    rest.forEach((n) => { n.line = document.createElementNS(NS, "path"); links.append(n.line); });
    const fitBoxes = () => rest.forEach((n) => { const w = $("text", n.el).getComputedTextLength() + 44, r = $("rect", n.el), h = V ? 58 : 52; r.setAttribute("x", -w / 2); r.setAttribute("y", -h / 2); r.setAttribute("width", w); r.setAttribute("height", h); r.setAttribute("rx", h / 2); });
    onLang.push(fitBoxes);
    if (document.fonts && document.fonts.addEventListener) { document.fonts.ready.then(fitBoxes); document.fonts.addEventListener("loadingdone", fitBoxes); }
    if (VQ.addEventListener) VQ.addEventListener("change", fitBoxes);
    let held = null, off = [0, 0];
    const at = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y]; };
    nodes.forEach((n) => n.el.addEventListener("pointerdown", (e) => { if (e.button) return; const [x, y] = at(e); held = n; off = [n.x - x, n.y - y]; n.el.setPointerCapture(e.pointerId); n.el.classList.add("held"); n.el.parentNode.append(n.el); }));
    svg.addEventListener("pointermove", (e) => { if (!held) return; const [x, y] = at(e); const nx = clamp(x + off[0], -40, 760), ny = clamp(y + off[1], -20, 650); held.vx = nx - held.x; held.vy = ny - held.y; held.x = nx; held.y = ny; });
    const drop = () => { if (held) held.el.classList.remove("held"); held = null; };
    svg.addEventListener("pointerup", drop); svg.addEventListener("pointercancel", drop);
    const DRAG = reduce ? 0.6 : 0.86;
    // how far the partners are out: the line arrives, its last dot swells into the circle and the partners grow out of it
    let g = reduce ? 1 : 0, box = null;
    flow.measure = () => { const s = $("#now").getBoundingClientRect(), n = svg.getBoundingClientRect(), t = $(".col--text", $("#now")).getBoundingClientRect(); box = { x: n.left - s.left, y: n.top - s.top, k: n.width / 720, text: V ? t.bottom - s.top : t.right - s.left }; stream.setAttribute("width", s.width); stream.setAttribute("height", s.height); if (!isVis()) draw(); };
    const out = (n, a) => core["h" + a] + (n["h" + a] - core["h" + a]) * g;
    function drawStream() {
      if (!box || !box.k) return;
      const x = box.x + core.x * box.k, y = box.y + core.y * box.k, a = flow.y, b = box.text;
      const d = V ? `M${a} 0V${(b - 12).toFixed(1)}C${a} ${(b + 46).toFixed(1)} ${(x - 52).toFixed(2)} ${(b - 14).toFixed(1)} ${(x - 34).toFixed(2)} ${(b + 52).toFixed(1)}S${(x - 12).toFixed(2)} ${(y - 60).toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)}`
        : `M0 ${a}C${(b * 0.3).toFixed(1)} ${a} ${(b * 0.45).toFixed(1)} ${a + 9} ${(b * 0.7).toFixed(1)} ${a + 4}S${(x - (x - b) * 0.7).toFixed(2)} ${y.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)}`;
      bed.setAttribute("d", d); ink.setAttribute("d", d); ink.style.strokeDashoffset = (1 - Math.min(1, flow.q / 0.84)).toFixed(5);
      dye.setAttribute("x1", 0); dye.setAttribute("y1", 0); dye.setAttribute("x2", V ? 0 : x); dye.setAttribute("y2", V ? y : 0);
    }
    let last = 0;
    function step(T, k) {
      const keep = Math.pow(DRAG, k);
      for (const n of nodes) {
        if (n === held) continue;
        let tx = out(n, "x"), ty = out(n, "y");
        if (!n.core) { tx += (core.x - core.hx) * 0.55; ty += (core.y - core.hy) * 0.55; if (!reduce) { tx += Math.sin(T * 0.7 + n.i * 1.9) * 5 * g; ty += Math.cos(T * 0.6 + n.i * 2.3) * 5 * g; } }
        else for (const m of rest) { tx += (m.x - out(m, "x")) * 0.1; ty += (m.y - out(m, "y")) * 0.1; }
        if (held && !held.core && !n.core) { tx += (held.x - held.hx) * 0.09; ty += (held.y - held.hy) * 0.09; }
        n.vx = (n.vx + (tx - n.x) * 0.055 * k) * keep; n.vy = (n.vy + (ty - n.y) * 0.055 * k) * keep;
        n.x += n.vx * k; n.y += n.vy * k;
      }
    }
    function tick(now) {
      const k = clamp((flow.q - 0.78) / 0.22, 0, 1); g = k * k * (3 - 2 * k);
      const T = now / 1000, frames = clamp((now - last) / 16.7, 0, 12), n = Math.ceil(frames); last = now;
      for (let i = 0; i < n; i++) step(T, frames / n);
      draw();
    }
    function draw() {
      drawStream();
      nodes.forEach((n) => { const s = n.core ? 0.12 + 0.88 * g : g; n.el.setAttribute("transform", `translate(${n.x.toFixed(3)} ${n.y.toFixed(3)}) scale(${s.toFixed(4)})`); if (n.core) n.el.style.setProperty("--g", g.toFixed(3)); });
      rest.forEach((n) => {
        // the line sags towards where the node came from
        const bx = (core.x + n.x) / 2 - n.vx * 5, by = (core.y + n.y) / 2 - n.vy * 5;
        n.line.setAttribute("d", `M${core.x.toFixed(3)} ${core.y.toFixed(3)}Q${bx.toFixed(3)} ${by.toFixed(3)} ${n.x.toFixed(3)} ${n.y.toFixed(3)}`);
      });
    }
    tick(0);
    (function loop(now) { if (isVis()) tick(now); requestAnimationFrame(loop); })(0);
  })();

  /* ---------------- AI agent replay ---------------- */
  (() => {
    const log = $("#agentLog"), pipe = $("#agentPipe"), day = $("#agentDay"), spark = $("#agentSpark");
    const names = { whatsapp: "WhatsApp", telegram: "Telegram", email: "Email", linkedin: "LinkedIn", webchat: "Webchat" }, keys = Object.keys(names), DAYS = 30;
    const cap = (v) => v[0].toUpperCase() + v.slice(1);
    let timer = 0, running = false, ran = false, today = 0; const START = 0.12; // the window never shows up empty: the first days are already there
    const showDay = () => { day.textContent = `${t("agent.day")} ${today} ${t("agent.of")} ${DAYS}`; };
    onLang.push(showDay);
    function run(from = START) { // a replay asked for by the visitor starts at day 1
      cancelAnimationFrame(timer); running = ran = true; log.innerHTML = "";
      const total = 250000, lines = DAYS * 3, pts = [], curve = (f) => total * f * f * (3 - 2 * f), ROW = 26; let i = 0, f = from, last = 0;
      const dot = (f) => `${(f * 300).toFixed(2)},${(50 - (curve(f) / total) * 46).toFixed(2)}`;
      const tick = (now) => {
        f = reduce ? 1 : Math.min(1, f + (last ? Math.min(100, now - last) : 0) / 9900); last = now;
        const d = Math.max(1, Math.ceil(f * DAYS)); if (d !== today) { today = d; showDay(); }
        while (i < Math.floor(f * lines)) {
          i++; pts.push(dot(i / lines));
          const k = keys[Math.floor(Math.random() * keys.length)], vb = t("verbs")[k], li = document.createElement("li");
          li.innerHTML = `<span>${names[k]}</span>${cap(vb[Math.floor(Math.random() * vb.length)])}`; log.append(li);
          if (log.children.length > 14) log.firstChild.remove();
        }
        const y = f < 1 ? (1 - (f * lines - i)) * ROW : 0; for (const li of log.children) li.style.transform = y ? `translateY(${y.toFixed(3)}px)` : ""; // the list rolls up without stopping
        pipe.textContent = "US$" + fmtNum(Math.round(curve(f)));
        spark.setAttribute("points", "0,50 " + pts.join(" ") + " " + dot(f));
        if (f < 1) timer = requestAnimationFrame(tick); else { running = false; pipe.textContent = t("agent.final"); }
      };
      tick(performance.now());
    }
    $("#agentRun").addEventListener("click", () => { run(0); if (V) goTo($("#agent .win")); });
    const sec = $("#agent");
    io.observe(sec);
    sec.addEventListener("enter", () => { if (!ran && !running) run(); });
  })();

  /* ---------------- figures: each one rolls to its digits as it comes into view ----------------
     The text is always the real figure; only transforms move, and the plain text comes back at the end. */
  (() => {
    if (reduce) return;
    const roll = (el) => {
      const text = el.textContent; let n = 0;
      el.innerHTML = [...text].map((c) => (/\d/.test(c) ? `<span class="dg"><span class="dg__r" data-a="${(+c + 8) % 10}" data-b="${(+c + 9) % 10}">${c}</span></span>` : c)).join("");
      const all = $$(".dg__r", el).map((d) => d.animate([{ transform: "translateY(200%)" }, { transform: "none" }], { duration: 1100, delay: n++ * 90, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" }).finished);
      Promise.allSettled(all).then(() => { el.textContent = text; });
    };
    const seen = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { seen.unobserve(en.target); $$("[data-count]", en.target).forEach(roll); } }), { threshold: 0.05 });
    $$("#records .board li").forEach((li) => { if ($("[data-count]", li)) seen.observe(li); });
  })();

  /* ---------------- terrain ---------------- */
  (() => {
    const c = $("#terrain"), ctx = c.getContext("2d"), isVis = watch(c);
    const peaks = [[0.12, 0.9], [0.3, 0.55], [0.47, 0.7], [0.62, 0.45], [0.78, 0.8], [0.9, 0.5]];
    const rows = 34, cols = 140, wave = new Float32Array(cols + 1); // the mountains never change, only the ripple over them
    const hills = Array.from({ length: rows }, (_, r) => Float32Array.from({ length: cols + 1 }, (_, k) => peaks.reduce((v, [px, pa]) => { const dx = (k / cols - px) * 9, dz = (r / (rows - 1) - 0.45) * 5; return v + pa * Math.exp(-(dx * dx + dz * dz)); }, 0)));
    function draw(now) {
      const { w, h } = fitCanvas(c); const t = reduce ? 0 : now / 1000;
      ctx.clearRect(0, 0, w, h);
      const horizon = h * 0.3, q = c.getBoundingClientRect(), k0 = w / q.width, from = -q.left * k0 - 20, to = (innerWidth - q.left) * k0 + 20; // only what is on the screen
      for (let k = 0; k <= cols; k++) wave[k] = 0.06 * Math.sin((k / cols) * 40 + t * 0.6);
      for (let r = 0; r < rows; r++) {
        const z = r / (rows - 1), persp = 0.25 + z * 0.75, y0 = horizon + Math.pow(z, 1.6) * (h - horizon) * 0.95;
        ctx.strokeStyle = `rgba(92,116,255,${(0.14 + z * 0.5).toFixed(2)})`; ctx.lineWidth = 1.1;
        ctx.beginPath();
        const wide = w * (0.6 + persp * 0.9), at = (X) => ((X - w / 2) / wide + 0.5) * cols, a = clamp(Math.floor(at(from)), 0, cols), b = clamp(Math.ceil(at(to)), 0, cols), rip = Math.sin(z * 18 - t * 0.4), row = hills[r];
        for (let k = a; k <= b; k++) {
          const X = w / 2 + (k / cols - 0.5) * wide, Y = y0 - (row[k] + wave[k] * rip) * h * 0.38 * persp;
          k > a ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
        }
        ctx.stroke();
      }
    }
    const loop = (now) => { if (isVis()) draw(now); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  })();

  /* ---------------- brand wall ----------------
     Each row is set to the full width by choosing how wide its letters are. Touch a name and it opens;
     the others in its row narrow by the same amount, so the edges never move. */
  (() => {
    const ul = $("#wall"), sec = $("#brands"), src = $$("li", ul), CUTS = [62, 80, 100, 125];
    let rows = [], builtFor = "";
    const widthAt = (n, w) => { let k = 0; while (k < CUTS.length - 2 && w > CUTS[k + 1]) k++; const f = (w - CUTS[k]) / (CUTS[k + 1] - CUTS[k]); return n.m[k] + (n.m[k + 1] - n.m[k]) * f; };
    const solve = (list, room) => { let a = CUTS[0], b = 125; const sum = (w) => list.reduce((s, n) => s + widthAt(n, w), 0); if (sum(a) >= room) return a; if (sum(b) <= room) return b; for (let i = 0; i < 18; i++) { const c = (a + b) / 2; if (sum(c) > room) b = c; else a = c; } return a; };
    function lay(row, open) {
      const room = row.W - row.gap * (row.names.length - 1);
      const rest = row.names.filter((n) => n !== open);
      let wo = 125, w = 100;
      if (open) { const floor = rest.reduce((s, n) => s + widthAt(n, 62), 0); while (wo > 62 && widthAt(open, wo) + floor > room) wo -= 3; w = solve(rest, room - widthAt(open, wo)); } else w = solve(rest, room);
      row.names.forEach((n) => { n.el.style.fontStretch = (n === open ? wo : w).toFixed(1) + "%"; n.el.classList.toggle("open", n === open); });
    }
    function build() {
      const W = ul.clientWidth, items = src.map((li) => ({ html: li.innerHTML }));
      if (!W) return;
      ul.classList.remove("set"); ul.style.fontSize = ""; ul.replaceChildren(...src);
      const H = ul.clientHeight; builtFor = keyOf();
      // measure every name at four widths, at 100px
      const box = document.createElement("div"); box.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;font-size:100px;letter-spacing:-.03em;line-height:1"; ul.append(box);
      const names = items.map((it, i) => { const s = document.createElement("span"); s.style.fontWeight = i % 2 ? 320 : 700; s.style.display = "inline-block"; s.innerHTML = it.html; box.append(s, document.createElement("br")); return { ...it, i, s }; });
      names.forEach((n) => { n.m100 = CUTS.map((c) => { n.s.style.fontStretch = c + "%"; return n.s.getBoundingClientRect().width; }); });
      box.remove();
      // pick the number of rows whose letters fill the height
      let best = null;
      for (let R = 3; R <= 24; R++) {
        const fs = V ? clamp(W * 0.105, 34, 64) : (H / R) * 0.95, gap = fs * 0.34, w = names.map((n) => (n.m100[2] * fs) / 100 + gap);
        // break the list so every row needs about the same letter width (squeezing costs more than opening)
        const n = names.length;
        let prev = Array(n + 1).fill(Infinity); prev[0] = 0; const back = [];
        for (let r = 0; r < R; r++) {
          const cur = Array(n + 1).fill(Infinity), b = Array(n + 1).fill(0);
          for (let i = 0; i < n; i++) if (prev[i] < Infinity) for (let j = i + 1, s = -gap; j <= n; j++) { s += w[j - 1]; const k = s / W - 1, c = prev[i] + (k > 0 ? 3 * k * k : k * k); if (c < cur[j]) { cur[j] = c; b[j] = i; } if (s > W * 1.6) break; }
          back.push(b); prev = cur;
        }
        const miss = prev[n] / R;
        if (!best || miss < best.miss) { const at = [n]; for (let r = R - 1; r >= 0; r--) at.unshift(back[r][at[0]]); best = { fs, gap, miss, at }; }
      }
      const { fs, gap, at } = best;
      rows = at.slice(1).map((e, i) => names.slice(at[i], e));
      ul.style.fontSize = fs + "px"; ul.classList.add("set");
      ul.setAttribute("role", "list");
      ul.replaceChildren(...rows.map((r) => {
        const d = document.createElement("li"); d.className = "wall__row"; d.setAttribute("role", "presentation");
        r.forEach((n) => { const s = document.createElement("span"); s.setAttribute("role", "listitem"); s.innerHTML = n.html; s.className = n.i % 2 ? "thin" : ""; n.el = s; n.m = n.m100.map((v) => (v * fs) / 100); d.append(s); });
        return d;
      }));
      rows = rows.map((r, i) => ({ names: r, W, gap, el: ul.children[i] }));
      rows.forEach((r) => {
        lay(r);
        const pick = (e) => { const s = e.target.closest("span[role=listitem]"); if (s && r.el.contains(s)) { touched = true; lay(r, r.names.find((n) => n.el === s)); } };
        r.el.addEventListener("pointerover", pick); r.el.addEventListener("pointerdown", pick);
        r.el.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") lay(r); });
      });
    }
    let touched = false, shown = false;
    // on phones the list sets its own height, so only the width counts there
    const keyOf = () => [ul.clientWidth, V ? 0 : ul.clientHeight, V].join();
    let rt = 0; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { if (keyOf() !== builtFor) build(); }, 120); }).observe(ul);
    build();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
    // the first time it comes into view, a few names open by themselves to show how it works
    io.observe(sec);
    sec.addEventListener("enter", () => {
      if (shown || reduce) return; shown = true;
      let k = 0; const demo = setInterval(() => { rows.forEach((r) => { if (!touched) lay(r); }); if (touched || ++k > 5 || !rows.length) { clearInterval(demo); return; } const r = rows[(k * 2) % rows.length]; lay(r, r.names[k % r.names.length]); }, 900);
    });
  })();

  /* ---------------- method drawings: isometric, and they build themselves when the section arrives ---------------- */
  (() => {
    const U = 26, C30 = Math.cos(Math.PI / 6), ease = (k) => 1 - Math.pow(1 - clamp(k, 0, 1), 4);
    const col = { white: ["#fff", "#E3E8F6", "#C9D1EB"], blue: ["#5A70FF", "#2B45FF", "#1C31CC"], hot: ["#FF7A57", "#FF5226", "#D93C14"], night: ["#25337F", "#0B1340", "#070D2E"], rose: ["#FFDCE4", "#FFB3C2", "#F598AC"], ipe: ["#FFE17F", "#FFCE33", "#E3B011"] };
    const make = (ox, oy) => {
      const P = (x, y, z) => `${(ox + (x - y) * C30 * U).toFixed(2)} ${(oy + (x + y) * 0.5 * U - z * U).toFixed(2)}`;
      const box = (x, y, z, w, d, h, c) => { const [top, left, right] = col[c]; return `<path fill="${left}" d="M${P(x, y + d, z)}L${P(x + w, y + d, z)}L${P(x + w, y + d, z + h)}L${P(x, y + d, z + h)}Z"/><path fill="${right}" d="M${P(x + w, y + d, z)}L${P(x + w, y, z)}L${P(x + w, y, z + h)}L${P(x + w, y + d, z + h)}Z"/><path fill="${top}" d="M${P(x, y, z + h)}L${P(x + w, y, z + h)}L${P(x + w, y + d, z + h)}L${P(x, y + d, z + h)}Z"/>`; };
      return { box, P };
    };
    const DRAW = {
      icp(k) { // a field of accounts, one stands up
        const { box } = make(150, 92); let s = "";
        for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) { const hit = x === 3 && y === 2, near = !hit && Math.abs(x - 3) + Math.abs(y - 2) === 1; s += box(x, y, 0, 0.86, 0.86, hit ? 0.2 + 2.7 * ease(k * 1.3 - 0.3) : near ? 0.2 + 0.35 * ease(k * 1.5) : 0.2, hit ? "hot" : "white"); }
        return s;
      },
      joint(k) { // two halves become one block
        const { box } = make(150, 100), g = 2.1 * (1 - ease(k * 1.15 - 0.15));
        return box(-0.4, -0.4, 0, 4.8, 4.8, 0.2, "white") + box(0.5, 0.5 - g * 0.6, 0.2, 3, 1.5, 2.4, "blue") + box(0.5, 2 + g * 0.6, 0.2, 3, 1.5, 2.4, "hot") + (k > 0.55 ? `<g opacity="${clamp((k - 0.55) * 8, 0, 1).toFixed(3)}">${box(0.5, 0.5, 2.6 + 1.6 * (1 - ease(k * 2.2 - 1.2)), 3, 3, 0.4, "night")}</g>` : "");
      },
      steps(k) { // a staircase, one step at a time, with somebody at the top
        const { box, P } = make(150, 104); let s = box(-0.4, -0.4, 0, 4.8, 4.8, 0.2, "white");
        for (let i = 0; i < 4; i++) { const e = ease(k * 1.8 - i * 0.2); if (e > 0) s += box(0.2, 0.2 + i * 1, 0.2, 3.8, 0.96, (4 - i) * 0.78 * e, i === 0 ? "ipe" : "white"); }
        const q = clamp(k * 1.6 - 0.35, 0, 1) * 3, st = Math.min(2, Math.floor(q)), f = q - st, e = f * f * (3 - 2 * f), row = 3 - st - e, top = (i) => (4 - i) * 0.78 * ease(k * 1.8 - i * 0.2), hop = Math.sin(Math.PI * f) * 0.5; // it jumps from one step to the next
        const [cx, cy] = P(2.1, 0.7 + row, 0.2 + top(3 - st) + (top(2 - st) - top(3 - st)) * e + 0.42 + hop).split(" ");
        return s + `<circle cx="${cx}" cy="${cy}" r="11" fill="#FF5226" stroke="#0B1340" stroke-width="1.5"/>`;
      },
      bars(k) { // one board, both teams' numbers side by side
        const { box } = make(150, 104); let s = box(-0.4, -0.4, 0, 4.8, 4.8, 0.2, "white"); const h = [[1, 1.5, 2.2, 3], [0.7, 1.2, 1.6, 2.5]];
        for (let x = 0; x < 4; x++) for (let r = 0; r < 2; r++) { const e = ease(k * 1.7 - x * 0.16 - r * 0.08); if (e > 0) s += box(0.1 + x * 1.05, 0.5 + r * 1.9, 0.2, 0.8, 1.2, h[r][3 - x] * e, r ? "hot" : "blue"); }
        return s;
      },
    };
    const sec = $("#method"), svgs = $$("[data-iso]", sec), was = new Map();
    const put = (s, k) => { // touches only the faces that moved
      const html = DRAW[s.dataset.iso](clamp(k, 0, 1)), now = html.match(/<(?:path|circle|g)[^>]*>/g), old = was.get(s);
      if (!old || old.now.length !== now.length) { s.innerHTML = html; was.set(s, { now, els: s.querySelectorAll("path,circle,g") }); return; }
      now.forEach((x, i) => { if (x !== old.now[i]) for (const [, a, v] of x.matchAll(/([\w-]+)="([^"]*)"/g)) if (old.els[i].getAttribute(a) !== v) old.els[i].setAttribute(a, v); });
      old.now = now;
    };
    const paint = (k) => svgs.forEach((s, i) => put(s, k - i * 0.12));
    let raf = 0;
    const play = (list) => { cancelAnimationFrame(raf); const t0 = performance.now(); (function f(now) { const k = (now - t0) / 1500; list.forEach((s) => { const i = svgs.indexOf(s); put(s, k - (list.length > 1 ? i * 0.12 : 0)); }); if (k < 1.5) raf = requestAnimationFrame(f); })(t0); };
    paint(2);
    if (reduce) return;
    io.observe(sec); let done = false;
    sec.addEventListener("enter", () => { if (!done) { done = true; play(svgs); } });
    svgs.forEach((s) => s.parentElement.addEventListener("pointerenter", () => { if (done && !coarse) play([s]); }));
  })();

  /* ---------------- Metrix diagrams: the same nodes and lines as the partner map ---------------- */
  (() => {
    const FLOWS = {
      entry: { n: { hq: ["HQ", 0.09, 0.5], br: ["Brazil entity", 0.42, 0.5, "core"], a: ["legal", 0.84, 0.16], b: ["banking", 0.84, 0.5], c: ["people", 0.84, 0.84] }, l: ["hq>br", "br>a", "br>b", "br>c"] },
      gtm: { n: { i: ["ICP", 0.1, 0.27], p: ["partners", 0.48, 0.27], k: ["influencers", 0.89, 0.27], s: ["pipeline", 0.48, 0.8, "core"] }, l: ["i>p", "p>k", "k>s", "s>i"] },
      local: { n: { e: ["EN", 0.07, 0.5], p: ["PT-BR", 0.41, 0.25, "core"], s: ["ES-LATAM", 0.41, 0.75, "core"], a: ["tone", 0.87, 0.16], b: ["proof", 0.87, 0.5], c: ["price", 0.87, 0.84] }, l: ["e>p", "e>s", "p>a", "p>b", "p>c", "s>a", "s>b", "s>c"] },
      ops: { n: { c: ["CRM", 0.1, 0.25], l: ["listening", 0.46, 0.25], o: ["omnichannel", 0.84, 0.25], g: ["governance", 0.46, 0.8, "core"] }, l: ["c>l", "l>o", "g>c", "g>l", "g>o"] },
    };
    const svgs = $$("[data-flow]"), m = document.createElement("canvas").getContext("2d");
    const say = (w) => t("mx." + w) || w;
    function draw() {
      const W = V ? 340 : 640, H = V ? 220 : 226, fs = V ? 14 : 18, ph = V ? 34 : 46;
      m.font = `620 ${fs}px Archivo, sans-serif`;
      svgs.forEach((svg) => {
        const F = FLOWS[svg.dataset.flow], N = {};
        for (const [id, [w, x, y, kind]] of Object.entries(F.n)) { const s = say(w), k = kind ? (V ? 1.15 : 1.35) : 1, bw = (m.measureText(s).width + (V ? 22 : 34)) * k; N[id] = { s, kind, bw, ph: ph * k, fs: fs * k, x: clamp(x * W, bw / 2 + 1, W - bw / 2 - 1), y: y * H }; }
        const lines = F.l.map((k) => {
          const [a, b] = k.split(">").map((q) => N[q]), up = Math.abs(a.y - b.y) > ph && Math.abs(a.x - b.x) < Math.max(a.bw, b.bw) / 2 + 30;
          let d;
          if (up) { const y1 = a.y + Math.sign(b.y - a.y) * a.ph / 2, y2 = b.y - Math.sign(b.y - a.y) * b.ph / 2, my = (y1 + y2) / 2; d = `M${a.x} ${y1}C${a.x} ${my} ${b.x} ${my} ${b.x} ${y2}`; }
          else if (svg.dataset.flow !== "entry" && svg.dataset.flow !== "local" && Math.abs(a.y - b.y) > ph) { // around the corner
            const core = a.kind ? a : b, other = a.kind ? b : a, sx = Math.sign(other.x - core.x), p1 = [core.x + sx * core.bw / 2, core.y], p2 = [other.x, other.y + other.ph / 2];
            const [s, e] = a.kind ? [p1, p2] : [p2, p1]; d = `M${s.join(" ")}Q${other.x} ${core.y} ${e.join(" ")}`;
          } else { const sx = Math.sign(b.x - a.x), x1 = a.x + sx * a.bw / 2, x2 = b.x - sx * b.bw / 2, mx = (x1 + x2) / 2; d = `M${x1} ${a.y}C${mx} ${a.y} ${mx} ${b.y} ${x2} ${b.y}`; }
          return `<path d="${d}"/>`;
        }).join("");
        svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
        svg.innerHTML = lines + Object.values(N).map((n) => `<g${n.kind ? ' class="core"' : ""}><rect x="${n.x - n.bw / 2}" y="${n.y - n.ph / 2}" width="${n.bw}" height="${n.ph}" rx="${n.ph / 2}"/><text x="${n.x}" y="${n.y}" font-size="${n.fs}">${n.s}</text></g>`).join("");
      });
    }
    onLang.push(draw);
    if (VQ.addEventListener) VQ.addEventListener("change", () => requestAnimationFrame(draw));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  })();

  /* ---------------- Metrix tabs ---------------- */
  (() => {
    const tabs = $$('.tabs [role="tab"]'), IDS = ["market-entry", "go-to-market", "localization", "revenue-operations"];
    const bar = $(".tabs"), sec = $("#metrix");
    const slide = () => { // the pill is a window cut in a dark layer, so moving it never touches the layout
      const on = tabs.find((x) => x.getAttribute("aria-selected") === "true"), W = bar.offsetWidth, H = bar.offsetHeight; if (!W) return;
      [["--pt", on.offsetTop], ["--pl", on.offsetLeft], ["--pr", W - on.offsetLeft - on.offsetWidth], ["--pb", H - on.offsetTop - on.offsetHeight]].forEach(([k, v]) => bar.style.setProperty(k, v + "px"));
    };
    const build = (arriving) => { // the open service draws itself. On arrival the boxes are already there and only the lines draw
      if (reduce) return;
      const pane = $(".tabpanes [role=tabpanel]:not([hidden])"), ease = "cubic-bezier(.16,1,.3,1)";
      if (!arriving) $("p", pane).animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 320, easing: ease });
      if (!arriving) $$(".flow g", pane).forEach((g, i) => g.animate([{ opacity: 0.4, transform: "scale(.92)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: i * 25, easing: ease, fill: "backwards" }));
      $$(".flow path", pane).forEach((p, i) => { const L = p.getTotalLength(); p.animate([{ strokeDasharray: `0 ${L}`, opacity: 0 }, { opacity: 1, offset: 0.1 }, { strokeDasharray: `${L} 0`, opacity: 1 }], { duration: 480, delay: 60 + i * 25, easing: ease, fill: "backwards" }); });
    };
    const select = (t) => {
      tabs.forEach((x) => { const on = x === t; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute("aria-controls")).hidden = !on; });
    };
    const pick = (t) => { if (t.getAttribute("aria-selected") === "true") return; select(t); slide(); build(); try { history.replaceState(null, "", `${location.pathname}?service=${IDS[tabs.indexOf(t)]}#metrix`); } catch {} }; // the address opens the same service
    const first = tabs[IDS.indexOf(new URLSearchParams(location.search).get("service"))]; if (first) select(first);
    const over = bar.appendChild(Object.assign(document.createElement("div"), { className: "tabs__on", ariaHidden: "true" }));
    const place = () => { bar.classList.remove("is-live"); bar.classList.add("is-set"); over.replaceChildren(...tabs.map((x) => Object.assign(document.createElement("span"), { textContent: x.textContent }))); slide(); requestAnimationFrame(() => requestAnimationFrame(() => bar.classList.add("is-live"))); };
    place(); new ResizeObserver(place).observe(bar); onLang.push(place);
    let drawn = false; io.observe(sec); sec.addEventListener("enter", () => { if (!drawn) { drawn = true; build(true); } });
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => pick(t));
      t.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); const n = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length]; pick(n); n.focus(); }
      });
    });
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
    let scale = SCALES[pref.scale] ? pref.scale : "free", root = NOTES[pref.root] ? +pref.root : 0, wave = WAVES.includes(pref.wave) ? pref.wave : "warm";
    const selScale = $("#sScale"), selRoot = $("#sRoot"), selWave = $("#sWave"), padsEl = $("#pads");
    const keys = "asdfghjk";
    const semi = (i) => { const sc = SCALES[scale] || SCALES.ionian; return root + sc[i % sc.length] + 12 * Math.floor(i / sc.length); };
    // the free piano: two rows on the computer keyboard, white keys on Z to / and Q to ], black keys on the row above each. Keys go by position, so every keyboard layout works
    const LOW = ["KeyZ", "KeyS", "KeyX", "KeyD", "KeyC", "KeyV", "KeyG", "KeyB", "KeyH", "KeyN", "KeyJ", "KeyM", "Comma", "KeyL", "Period", "Semicolon", "Slash"];
    const HIGH = ["KeyQ", "Digit2", "KeyW", "Digit3", "KeyE", "KeyR", "Digit5", "KeyT", "Digit6", "KeyY", "Digit7", "KeyU", "KeyI", "Digit9", "KeyO", "Digit0", "KeyP", "BracketLeft", "Equal", "BracketRight"];
    const US = { Comma: ",", Period: ".", Slash: "/", Semicolon: ";", BracketLeft: "[", BracketRight: "]", Equal: "=" }, pianoEl = $("#piano"), free = () => scale === "free";
    let caps = null; const cap = (c) => ((caps && caps.get(c)) || US[c] || c.slice(-1)).toUpperCase();
    function buildPiano() {
      const row = (codes, base) => { const whites = codes.filter((_, i) => ![1, 3, 6, 8, 10].includes(i % 12)).length; let w = 0;
        return `<div class="piano__row">${codes.map((c, i) => { const black = [1, 3, 6, 8, 10].includes(i % 12), at = black ? w : w++; return `<button type="button" class="${black ? "black" : "white"}" data-m="${base + i}" data-code="${c}" aria-label="${NOTES[i % 12]}" style="--at:${(at / whites).toFixed(5)};--w:${(1 / whites).toFixed(5)}"><kbd>${cap(c)}</kbd></button>`; }).join("")}</div>`; };
      pianoEl.innerHTML = row(HIGH, 0) + row(LOW, -12);
    }
    buildPiano(); // some browsers never tell the keyboard layout, so the piano starts with the common one
    if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then((m) => { caps = m; buildPiano(); }).catch(() => {});
    // octaves, for the free piano: arrow up and down, or the buttons. Notes already held keep sounding where they were
    let oct = Math.max(-2, Math.min(2, Math.round(pref.oct) || 0)); const octEl = $("#sOct"), octBtn = $$("button", octEl);
    const setOct = (n) => { oct = Math.max(-2, Math.min(2, n)); $("#sOctN").textContent = oct > 0 ? "+" + oct : String(oct).replace("-", "−"); octBtn[0].disabled = oct === -2; octBtn[1].disabled = oct === 2; }; setOct(oct);
    octBtn.forEach((b) => b.addEventListener("click", () => { setOct(oct + +b.dataset.o); remember(); }));
    addEventListener("keydown", (e) => { const d = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0; if (!d || !free() || e.ctrlKey || e.metaKey || e.altKey || !isVis() || $("dialog[open]") || !$("#term").hidden || (e.target.matches && e.target.matches("input,textarea,select"))) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; setOct(oct + d); remember(); }, true);
    function mode() { octEl.hidden = !free(); padsEl.hidden = $("#sRootBox").hidden = $("#scaleRun").hidden = $("#chord").hidden = free(); pianoEl.hidden = !free(); }
    function buildPads() {
      mode();
      padsEl.innerHTML = Array.from({ length: 8 }, (_, i) => `<button type="button" data-i="${i}"><kbd>${keys[i].toUpperCase()}</kbd>${NOTES[semi(i) % 12]}</button>`).join("");
    }
    function texts() {
      const S = t("scales"), Y = t("synth");
      selScale.innerHTML = `<option value="free">${Y.free}</option>` + Object.keys(SCALES).map((k) => `<option value="${k}">${S[k][0]}</option>`).join("");
      selScale.value = scale;
      selRoot.innerHTML = NOTES.map((n, i) => `<option value="${i}">${n}</option>`).join(""); selRoot.value = String(root);
      selWave.innerHTML = WAVES.map((w) => `<option value="${w}">${Y.waves[w]}</option>`).join(""); selWave.value = wave;
      $("#sScaleL").textContent = Y.scale; $("#sRootL").textContent = Y.root; $("#sWaveL").textContent = Y.wave; $("#scaleRun").textContent = Y.run;
      selScale.title = free() ? "" : S[scale][1];
      $("#sOctL").textContent = Y.oct[0]; octBtn.forEach((b, i) => { b.title = Y.oct[i + 1]; b.setAttribute("aria-label", Y.oct[i + 1]); });
      ambEl.setAttribute("aria-label", Y.back); $$("button", ambEl).forEach((b, i) => { b.textContent = Y.backs[i]; });
    }
    const remember = () => store.set("rp-synth", JSON.stringify({ scale, root, wave, oct }));
    selScale.addEventListener("change", () => { scale = selScale.value; selScale.title = free() ? "" : t("scales")[scale][1]; allOff(); buildPads(); remember(); if (!free()) runScale(); });
    selRoot.addEventListener("change", () => { root = +selRoot.value; buildPads(); remember(); });
    selWave.addEventListener("change", () => { wave = selWave.value; remember(); note(0, 0.6); });

    let ac = null, an = null, master = null;
    const c = $("#scope"), ctx = c.getContext("2d"), isVis = watch($("#offline"));
    function audio() {
      if (ac) return ac;
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ac = new AC(); master = ac.createGain(); master.gain.value = 0.22;
      const delay = ac.createDelay(); delay.delayTime.value = 0.28; const fb = ac.createGain(); fb.gain.value = 0.32;
      an = ac.createAnalyser(); an.fftSize = 2048;
      master.connect(an); master.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(an); an.connect(ac.destination); ac.rpOut = an;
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
    // free piano: a key sounds for as long as it is held
    const held = new Map();
    function noteOn(id, m) {
      const a = audio(); if (!a || held.has(id)) return; if (a.state === "suspended") a.resume();
      const f = 261.63 * Math.pow(2, m / 12 + oct), t0 = a.currentTime, g = a.createGain(), lp = a.createBiquadFilter(), peak = wave === "sine" ? 0.6 : wave === "square" ? 0.24 : 0.42;
      lp.type = "lowpass"; lp.frequency.setValueAtTime(3200, t0); lp.frequency.setTargetAtTime(1300, t0, 0.5); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + 0.012); g.gain.setTargetAtTime(peak * 0.45, t0 + 0.012, 0.8);
      const os = (wave === "warm" ? [["triangle", 1, 1], ["sawtooth", 1.004, 0.25]] : [[wave, 1, 1]]).map(([type, k, v]) => { const o = a.createOscillator(), og = a.createGain(); o.type = type; o.frequency.value = f * k; og.gain.value = v; o.connect(og); og.connect(g); o.start(t0); return o; });
      g.connect(lp); lp.connect(master); const key = $(`[data-m="${m}"]`, pianoEl); if (key) key.classList.add("on"); held.set(id, { g, os, key });
    }
    function noteOff(id) {
      const n = held.get(id); if (!n) return; held.delete(id); const t0 = ac.currentTime; n.g.gain.cancelScheduledValues(t0); n.g.gain.setTargetAtTime(0.0001, t0, 0.07); n.os.forEach((o) => o.stop(t0 + 0.6));
      if (n.key && ![...held.values()].some((x) => x.key === n.key)) n.key.classList.remove("on");
    }
    const allOff = () => [...held.keys()].forEach(noteOff);
    addEventListener("blur", allOff); addEventListener("keyup", (e) => noteOff(e.code));
    pianoEl.addEventListener("pointerdown", (e) => { const b = e.target.closest("[data-m]"); if (!b || e.button) return; if (b.hasPointerCapture(e.pointerId)) b.releasePointerCapture(e.pointerId); noteOn("p" + e.pointerId, +b.dataset.m); });
    pianoEl.addEventListener("pointerover", (e) => { const b = e.target.closest("[data-m]"), id = "p" + e.pointerId; if (b && held.has(id) && held.get(id).key !== b) { noteOff(id); noteOn(id, +b.dataset.m); } }); // slide across the keys
    ["pointerup", "pointercancel"].forEach((n) => addEventListener(n, (e) => noteOff("p" + e.pointerId)));
    pianoEl.addEventListener("keydown", (e) => { const b = e.target.closest("[data-m]"); if (b && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); noteOn(e.code, +b.dataset.m); } });
    // instruments, background sounds and the studio live in studio.js, fetched the first time they are needed
    let kit = null; const load = () => (kit = kit || new Promise((ok, no) => { const s = document.createElement("script"); s.src = "/studio.js" + (($('script[src*="main.js"]') || {}).src || "").replace(/^[^?]*/, ""); s.onload = () => ok(window.RPMusic); s.onerror = () => { kit = null; s.remove(); no(); }; document.head.append(s); }));
    const KINDS = ["pad", "rain", "water", "birds", "fire", "wind"], back = new Map(), ambEl = $("#amb"), hush = (k) => { const b = back.get(k); if (!b) return; clearInterval(b.timer); b.g.gain.setTargetAtTime(0, ac.currentTime, 0.25); setTimeout(() => b.g.disconnect(), 1600); back.delete(k); $(`[data-k="${k}"]`, ambEl).setAttribute("aria-pressed", "false"); };
    ambEl.innerHTML = KINDS.map((k) => `<button type="button" data-k="${k}" aria-pressed="false"></button>`).join("");
    ambEl.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-k]"); if (!b) return; const k = b.dataset.k; if (back.has(k)) return hush(k);
      const a = audio(); if (!a) return; if (a.state === "suspended") a.resume(); b.setAttribute("aria-pressed", "true"); const it = { g: a.createGain(), timer: 0 }; it.g.gain.value = 0.25; // a quarter of a piano note: they stay behind what is played
      it.g.connect(an); back.set(k, it);
      try { const M = await load(); if (back.get(k) !== it) return; let next = a.currentTime + 0.05; const go = () => { while (next < a.currentTime + 6) { M.ambient(a, it.g, k, next, 8, k === "pad" ? [48, 55, 62, 67].map((m) => m + (free() ? 0 : root > 6 ? root - 12 : root)) : null); next += 8; } }; go(); it.timer = setInterval(go, 2000); } catch { hush(k); }
    });
    const studio = async (code) => { KINDS.forEach(hush); allOff(); try { (await load()).open({ audio, store, sheet, lang: () => lang }, code); } catch {} };
    $("#studioOpen").addEventListener("click", () => { audio(); studio(); });
    const fromLink = () => { const m = /^#song=(.+)$/.exec(location.hash); if (!m) return; history.replaceState(null, "", location.pathname + location.search + (V ? "" : "#offline")); if (!V) goTo($("#offline")); studio(m[1]); }; // someone's song, sent as a link
    setTimeout(fromLink, 0); addEventListener("hashchange", fromLink);
    const padAt = (i) => $(`button[data-i="${i}"]`, padsEl);
    const play = (i, len) => { note(semi(i), len); flash(padAt(i)); };
    padsEl.addEventListener("pointerdown", (e) => { const b = e.target.closest("[data-i]"); if (b) play(+b.dataset.i); });
    padsEl.addEventListener("keydown", (e) => { const b = e.target.closest("[data-i]"); if (b && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); play(+b.dataset.i); } });
    addEventListener("keydown", (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || !$("#term").hidden || $("dialog[open]")) return;
      const tg = e.target; if (tg && (tg.tagName === "INPUT" || tg.tagName === "SELECT" || tg.tagName === "TEXTAREA")) return;
      if (free()) { const l = LOW.indexOf(e.code), h = HIGH.indexOf(e.code); if ((l < 0 && h < 0) || !isVis()) return; e.preventDefault(); return noteOn(e.code, l >= 0 ? l - 12 : h); }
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
    // the wave runs across the whole section, behind the synth, with a trail of what was just played
    const trail = [], live = new Float32Array(181), buf = new Uint8Array(2048), BEAT = 50; let beat = 0;
    function scope(now) {
      if (isVis()) {
        const { w, h, dpr } = fitCanvas(c), N = 180, tt = reduce ? 0 : now / 1000, line = live; line.fill(0);
        ctx.clearRect(0, 0, w, h);
        let loud = 0;
        if (an) { an.getByteTimeDomainData(buf); for (let i = 0; i <= N; i++) { line[i] = (buf[Math.min(buf.length - 1, Math.floor((i / N) * buf.length * 0.6))] - 128) / 128; loud = Math.max(loud, Math.abs(line[i])); } }
        const calm = Math.max(0, 1 - loud * 9);
        for (let i = 0; i <= N; i++) { const x = i / N; line[i] = line[i] * 1.25 + calm * 0.085 * Math.sin(x * 11 + tt * 0.9) * Math.sin(x * 3.1 - tt * 0.35 + 1); }
        if (now - beat >= BEAT) { beat = now - beat > BEAT * 4 ? now : beat + BEAT; trail.unshift(trail.length > 16 ? trail.pop() : new Float32Array(N + 1)); trail[0].set(line); }
        const drift = reduce ? 1 : (now - beat) / BEAT;
        for (let j = trail.length; j >= 0; j--) {
          const l = j ? trail[j - 1] : line, k = j ? j - 1 + drift : 0, y0 = h * 0.885 - k * h * 0.034;
          ctx.strokeStyle = j ? `rgba(11,19,64,${Math.max(0, 0.34 * (1 - k / 17)).toFixed(3)})` : "#FF5226"; ctx.lineWidth = (j ? 1.2 : 3) * dpr;
          ctx.beginPath();
          for (let i = 0; i <= N; i++) { const X = (i / N) * w, Y = y0 + l[i] * h * 0.5; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }
          ctx.stroke();
        }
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
    const esc = (v) => v.replace(/[<>&]/g, (m) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[m]));
    let parts = [], shown = 0, total = 0, timer = 0, made = false, typed = false;
    function render() {
      let left = shown, html = "";
      for (const [chars, kind] of parts) {
        if (left <= 0) break;
        const piece = chars.slice(0, left).join(""); left -= chars.length;
        html += kind ? `<mark>${esc(piece)}</mark>` : esc(piece);
      }
      out.innerHTML = html + (shown < total ? '<i class="caret"></i>' : "");
      box.classList.toggle("done", shown >= total && total > 0);
      if (!V && shown >= total) out.scrollTo({ top: 0, behavior: typed && !reduce ? "smooth" : "auto" });
    }
    function fit() { if (!V) { box.style.height = ""; return; } const was = shown, p = box.closest(".panel");
      p.style.minHeight = p.offsetHeight + "px"; // the page keeps its length while the box is measured, or a reader at the end is thrown back
      shown = total; render(); box.style.height = "0px"; box.style.height = out.scrollHeight + "px"; shown = was; render();
      p.style.minHeight = "";
    }
    let fitW = innerWidth;
    addEventListener("resize", () => { if (made && (!V || innerWidth !== fitW)) fit(); fitW = innerWidth; });
    function generate(instant, head) { // head: how much is already written when the section arrives
      cancelAnimationFrame(timer); made = true; typed = false;
      parts = slopParts().map(([txt, kind]) => [Array.from(txt), kind]);
      total = parts.reduce((n, p) => n + p[0].length, 0); shown = instant || reduce ? total : Math.floor(total * (head || 0));
      fit(); render();
      let at = shown, last = 0, y = 0; out.scrollTop = 0;
      const type = (now) => {
        const dt = last ? Math.min(100, now - last) : 0; last = now; at = Math.min(total, at + dt / 6); // 167 letters a second
        if (Math.floor(at) !== shown) { shown = Math.floor(at); typed = true; render(); }
        if (shown >= total) return;
        if (!V) { y += (out.scrollHeight - out.clientHeight - y) * (1 - Math.pow(0.88, dt / 16)); out.scrollTop = y; }
        timer = requestAnimationFrame(type);
      };
      if (shown < total) timer = requestAnimationFrame(type);
    }
    gen.addEventListener("click", () => generate(false));
    hl.addEventListener("click", () => { const on = out.classList.toggle("hl"); hl.setAttribute("aria-pressed", on ? "true" : "false"); });
    const sec = $("#slop"); io.observe(sec);
    sec.addEventListener("enter", () => { if (!made) generate(false, 0.4); });
    onLang.push(() => { if (made) generate(true); });
  })();

  /* ---------------- game: Revenue Engine ----------------
     v3. You start alone. Founder actions cost hours and some cost trust. Projects unlock once and then disappear.
     People ask for raises, envy each other, get poached, burn out and fear the AI. Partners resell for you.
     With enough AI tuning the AI hires for you, then replaces everyone with agents.
     New models arrive on their own, for free, and AI specialists keep tuning: the AI level has no ceiling.
     Agents can be released and people laid off, until the AI runs the world and nobody can stop it.
     Then customers' AIs buy from yours until the World is done. From the Solar System on there is nobody to sell to: the AI explores and
     occupies space, up to the universe, and the player's buttons change from selling to exploring.
     Going public brings cash and the same company goes on. Selling it, or the whole universe, starts a new one with one of three boosts;
     leaving starts a new one without. Your own LinkedIn network, followers and up to five personal agents go with you. Saved in localStorage. */
  (() => {
    const KEY = "rp-engine-v3", DAY = 20, AI_ALONE = 50, AI_SELF = 75, LEARN = 200; // DAY = real seconds per game day. From AI 50 only the specialists keep their jobs, from 75 the AI tunes itself
    const WILD = { ai: 100, agents: 200, world: 0.4 }; // past all three, the agents stop taking orders
    const TAM = [2000, 15000, 120000, 1500000];
    const MARKET_COST = [25000, 400000, 5e6];
    // AIs that buy: how many there are in each realm, and what it costs to reach the next one
    const ATAM = [1e10, 1e13, 1e17, 1e21, 1e25], REALM_COST = [2e10, 5e13, 5e17, 5e21], AI_PAY = 0.2;
    const BOOST = { sell: 2, universe: 40 }, BOOSTS = ["money", "time", "ai"];
    const ROUNDS = [{ amt: 150000, mult: 2.5, cust: 15, rev: 15 }, { amt: 1.5e6, mult: 3, cust: 80, rev: 120 }, { amt: 12e6, mult: 3, cust: 500, rev: 900 }, { amt: 60e6, mult: 3.5, cust: 4000, rev: 7000 }];
    const ROLES = {
      assistant: { fee: 150, sal: 0.4, dur: 2.5, show: (s) => s.cust >= 1 || !!s.flags.cust1 },
      ae: { fee: 600, sal: 1.5, dur: 6, show: (s) => s.team.assistant >= 1 },
      bdr: { fee: 450, sal: 1, dur: 4, show: (s) => s.team.ae >= 1 },
      support: { fee: 350, sal: 0.7, dur: 5, show: (s) => s.cust >= 8 },
      am: { fee: 1000, sal: 1.3, dur: 7, show: (s) => s.cust >= 25 },
      marketer: { fee: 2500, sal: 1.6, dur: 10, show: (s) => s.size >= 1 },
      pm: { fee: 4000, sal: 2.2, dur: 14, show: (s) => !!s.pj.partner },
      spec: { fee: 9000, sal: 4, dur: 8, show: (s) => !!s.pj.agents },
      agent: { fee: 2000, sal: 0.6, dur: 2, show: (s) => !!s.pj.agents },
    };
    const ROLE_IDS = Object.keys(ROLES), HUMAN = ROLE_IDS.filter((r) => r !== "agent");
    const ACTS = { call: 0.5, email: 0.25, link: 0.1, post: 2, aipost: 0.1, tune: 1.5, follow: 0.3, pitch: 1, deal: 1, revive: 1, ppitch: 2, pengage: 1, pmanage: 1.5, launch: 1, scout: 0.5, settle: 2, refuel: 0.5, strike: 2, shield: 1, name: 0.1, orbit: 2 };
    const SPACE_ACTS = ["launch", "scout", "settle", "refuel", "strike", "shield", "name", "orbit"], CRAFTS = [1, 5e4, 2e7, 8e9, 3e12]; // how many satellites, probes, ships and gates fill each place
    // the World is people and AIs together: the market you won from people stays won when AIs start buying. Holding all of Global is
    // 30% of the World, AI customers fill the rest; the curves keep the number climbing while customers go from fifty to ten billion
    const world = () => 1 - (1 - 0.3 * Math.sqrt(clamp(s.cust / TAM[3], 0, 1))) * (1 - Math.cbrt(clamp(s.aic / ATAM[0], 0, 1)));
    const space = () => s.realm >= 1, craft = () => ATAM[s.realm] / CRAFTS[s.realm];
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
      { id: "audit", h: 6, c: 1e6, show: (s) => s.pj.a2a && s.aic >= 500 },
      { id: "proto", h: 6, c: 1e7, show: (s) => s.pj.audit && s.aic >= 1e5 },
      { id: "proof", h: 6, c: 1e8, show: (s) => s.pj.proto && s.aic >= 1e7 },
      { id: "probes", h: 8, c: 2e11, show: (s) => s.realm >= 1 },
      { id: "dyson", h: 8, c: 2e15, show: (s) => s.realm >= 2 && s.pj.probes },
      { id: "worm", h: 8, c: 2e19, show: (s) => s.realm >= 3 && s.pj.dyson },
    ];
    // people situations: options in button order, and what happens if you ignore the card
    const EV_OPTS = { raise: ["give", "no", "fire"], envy: ["give", "all", "no"], slack: ["coach", "fire", "ignore"], poach: ["counter", "let"], burn: ["off", "ignore"], fear: ["promise", "honest", "train"], viral: ["ride", "skip"], rfp: ["answer", "pass"], outage: ["credit", "blame"], algo: ["adapt", "more"], podcast: ["go", "decline"], boost: ["money", "time", "ai", "wait"], truce: ["yes", "no"], bug: ["patch", "ignore"], defect: ["take", "leave"], home: ["br", "mx", "us", "pt", "de", "ng", "in", "jp"], sprinklr: ["value", "discount", "walk"] };
    const EV_DEF = { raise: "no", envy: "no", slack: "ignore", poach: "let", burn: "ignore", fear: "silence", sprinklr: "walk", viral: "skip", rfp: "pass", outage: "blame", algo: "more", podcast: "decline", truce: "no", bug: "ignore", defect: "leave" };
    // situations that don't involve a specific employee
    const NOSTAFF = new Set(["boost", "home", "truce", "bug", "defect", "sprinklr", "viral", "rfp", "outage", "algo", "podcast"]);
    const EV_TTL = 40;
    // people are named after the regions the company has opened. HOMES: where a company can start, and who joins at each step
    const PEOPLE = {
      br: "Ana Bruno Camila Fernanda Gabriel Isabela João Larissa Pedro Rafaela Thiago Mariana Rodrigo Beatriz Felipe Renata Juliana Hugo Caio Letícia",
      la: "Diego Mateo Natalia Santiago Sofía Valentina Andrés Lucía Tomás Martín Emilio Ximena Joaquín Camilo Paula Facundo Daniela Renato Jimena Nicolás",
      na: "Emily Jason Ashley Tyler Madison Brandon Olivia Ethan Megan Logan Chloe Austin Hannah Connor Grace Dylan",
      ib: "Inês Tiago Marta Íñigo Leonor Gonçalo Nuria Pablo Catarina Duarte Carmen Álvaro Matilde Afonso Laia Jorge",
      de: "Lena Lukas Hannelore Jonas Anke Felix Greta Moritz Katrin Stefan Heike Matthias",
      eu: "Giulia Matteo Chloé Antoine Freya Lars Zofia Piotr Saoirse Liam Elif Emre Anneke Sven Ioana Andrei",
      af: "Chidi Amara Ngozi Tunde Folake Emeka Zainab Kwame Wanjiru Thabo Lerato Amina Sipho Abena Yusuf Adaeze",
      in: "Priya Arjun Ananya Rohan Kavya Vikram Neha Sanjay Isha Rahul Meera Aditya Pooja Karthik Divya Nikhil",
      as: "Yuki Haruto Sakura Kenji Aiko Ren Mei Wei Jiho Minji Linh Duc Putu Siti Nattapong Hana",
      oc: "Kirra Lachlan Matilda Jarrah Aroha Tane Ruby Cooper" };
    for (const k in PEOPLE) PEOPLE[k] = PEOPLE[k].split(" ");
    const REST = Object.keys(PEOPLE), HOMES = { br: ["br", "la", "na ib"], mx: ["la", "br", "na ib"], us: ["na", "la", "br"], pt: ["ib", "eu de", "br la na"], de: ["de", "eu ib", "af"], ng: ["af", "af", "eu ib de"], in: ["in", "as", "oc"], jp: ["as", "in", "oc"] };
    const joins = (i) => (i < 3 ? HOMES[s.home][i].split(" ") : REST).flatMap((k) => PEOPLE[k]);
    function newName() {
      const used = new Set(s.staff.map((x) => x.n)), all = []; for (let i = 0; i <= s.phase; i++) all.push(...joins(i));
      const pick = (l) => pickOne(l.filter((x) => !used.has(x)));
      return (roll(0.6) && pick(joins(s.phase))) || pick(all) || pickOne(all); // most new people come from the region you just opened
    }
    const aiStart = (b) => (b < 40 ? Math.min(20, 5 * (b - 1)) : Math.min(50, 10 + 10 * Math.floor(b / 40))); // the level the AI starts a new company with
    const fresh0 = (legacy = 0, boost = { money: 1, time: 1, ai: 1 }) => ({ cash: 300 * boost.money, boost, aic: 0, atrust: 0, realm: 0, gen: 0, next: 0, tune: 0, hold: 0, own: 0, base: 0, spots: 0, fuel: 0, habit: 0, wis: 0, riv: null, force: 0, shield: 0, evSpace: 0, size: 0, home: "br", earned: 0, hours: 8, trust: 50, morale: 70, fear: 0, leads: 0, hot: 0, meet: 0, opps: 0, stale: 0, inv: 0, conns: 0, fol: 0, cfol: 0, heat: 0, inb: 0, queue: 0, phealth: 100, cust: 0, partners: 0,
      ai: aiStart(boost.ai), bv: 2, phase: 0, round: 0, quota: null, legacy, disc: 0, team: Object.fromEntries(ROLE_IDS.map((r) => [r, 0])), staff: [], uid: 0,
      deals: [], pj: {}, stat: { calls: 0, accepted: 0 }, acc: {}, flags: {}, guide: 1, ev: null, evNext: 60, log: [], day: 0, t: Date.now() });
    let s = fresh0(), toastMsg = "", logDirty = true, coKey = "", pjKey = "", evKey = "";
    try {
      const saved = JSON.parse(store.get(KEY) || "null");
      if (saved && typeof saved === "object") {
        const b = fresh0();
        s = Object.assign(b, saved, { team: Object.assign(b.team, saved.team || {}), stat: Object.assign(b.stat, saved.stat || {}), pj: saved.pj || {}, flags: saved.flags || {}, acc: saved.acc || {} });
        if (!saved.boost && s.legacy) s.boost = { money: Math.pow(5, s.legacy), time: 1, ai: 1 }; // companies restarted before the boosts existed
        if (saved.bv !== 2) { // boosts used to multiply, 5 for a sale and 100 for a universe. Now each one adds
          BOOSTS.forEach((k) => { let b = s.boost[k], u = 0, c = 0; while (b >= 100 && b % 100 === 0) { b /= 100; u++; } while (b >= 5) { b /= 5; c++; } s.boost[k] = 1 + BOOST.universe * u + BOOST.sell * c; });
          s.bv = 2;
        }
        if (s.ev && s.ev.end === "ipo") s.ev = null; // the IPO used to end the company
        s.stat.accepted = Math.max(s.stat.accepted, s.conns);
        if (!HOMES[s.home]) s.home = "br";
        // AIs used to start buying before the company was global, and the map jumped from a country to the World
        if (s.pj.a2a && s.phase < 3) { if (s.realm > 0 || s.aic > 1e6) s.phase = 3; else { delete s.pj.a2a; s.aic = s.atrust = s.habit = 0; } }
        if (!Array.isArray(s.staff)) s.staff = [];
        if (saved.guide === undefined) s.guide = s.legacy || s.cust >= 1 || s.staff.length || s.flags.cust1 ? 0 : 1; // whoever already sells knows how to play
        if (!Array.isArray(s.deals)) s.deals = [];
      }
    } catch {}
    const G = () => t("g2");
    const fill = (str, o) => String(str).replace(/\{(\w+)\}/g, (m, k) => (k in o ? o[k] : m));
    const big = (n) => {
      if (!isFinite(n)) return "∞";
      const a = Math.abs(n);
      if (a < 1000) return a < 10 && n % 1 ? n.toFixed(1) : String(Math.floor(n));
      const u = ["K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No", "Dc"]; let i = -1, v = n;
      while (Math.abs(v) >= 1000 && i < u.length - 1) { v /= 1000; i++; }
      if (Math.abs(v) >= 1000) return n.toExponential(1).replace("+", "");
      return v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0) + u[i];
    };
    const money = (n) => (n < 0 ? "−US$" : "US$") + big(Math.abs(n));
    const hrs0 = (h) => (Math.round(h * 10) / 10) + "h";
    const hrs = (h) => (h > 0 && h < 0.05 ? "<" + hrs0(0.1) : hrs0(h));
    const roll = (p) => Math.random() < p;
    const clampS = () => {
      s.trust = clamp(s.trust, 0, 100); s.morale = clamp(s.morale, 0, 100); s.fear = clamp(s.fear, 0, 100);
      s.cust = Math.max(0, Math.min(TAM[s.phase], s.cust)); s.aic = clamp(s.aic, 0, ATAM[s.realm]); s.atrust = clamp(s.atrust, 0, 100); s.partners = Math.max(0, s.partners); s.phealth = clamp(s.phealth, 0, 100);
    };
    const say = (k, o) => { s.log.push(o ? { k, o } : { k }); if (s.log.length > 30) s.log.shift(); logDirty = true; };
    // what your last click did. It stays above the columns, which scroll, and blinks once so the same answer twice is still seen
    const toast = (k, o) => { toastMsg = fill(G().toast[k], o || {}); if (!reduce) $("#gToast").animate([{ backgroundColor: "#C9D2FF" }, { backgroundColor: "#F1F4FB" }], { duration: 700, easing: "ease-out" }); };
    const room = () => Math.max(0, 1 - s.cust / TAM[s.phase]);
    // whose trust counts: people's at first, then the buying AIs' as they become the customers
    const tr = () => { const w = s.aic / Math.max(1, s.aic + s.cust); return s.trust * (1 - w) + s.atrust * w; };
    const lg = (k) => { const x = (s.boost[k] - 1) / BOOST.universe; return 0.35 * Math.pow(x, 1.4) + 0.1 * Math.min(1, x * 10); }; // one universe helps, three or four are overpowered
    const prod = () => s.boost.time * Math.max(0.2, 0.6 + s.morale / 125 - s.fear / 300);
    // how many people one agent is worth. It gets out of hand
    const power = () => Math.min(1e15, Math.pow(1.06, Math.max(0, s.ai - 20)));
    const eff = () => 1 + Math.min(500, s.ai) / 50; // the AI level lifts everything else the AI does: inbox, assistants, posts, your own hours
    // once nobody controls it, the AI learns from the specialists one by one, lets them go, and is worth far more than all of them (s.wis: people learned from)
    const mind = () => Math.min(1e6, Math.pow(1 + s.wis, 2) * (s.flags.learned ? 10 : 1)), might = () => power() * mind();
    function learn(dt) {
      if (!s.flags.wild || s.ai < LEARN || s.flags.learned) return;
      const pool = s.staff.filter((p) => p.r === "spec");
      if (!s.flags.learn) { if (!pool.length) return; s.flags.learn = Math.max(1, Math.ceil(pool.length / 15)); say("learn"); }
      s.acc.learn = (s.acc.learn || 0) + dt; if (s.acc.learn < 2) return; s.acc.learn = 0;
      pool.slice(0, s.flags.learn).forEach((p) => { s.wis += 1 + (p.k || 0) * COACH; leave(p); });
      if (!s.team.spec) { s.flags.learned = 1; say("learned"); }
    }
    const botProd = () => might() * (1 + 0.25 * s.team.spec) * s.boost.time * (1 + lg("ai"));
    // each buying AI recommends you to others: faster with their trust, your projects and the boosts
    const FAR = [1, 0.5, 0.36, 0.3, 0.26]; // space is big: every realm takes longer to cross
    // people distrust you more as the AIs trust each other, until the AIs' trust passes TURN. Then, and with time, they get used to it
    const TURN = 50, htarget = () => clamp((s.atrust < TURN ? 85 - s.atrust * 1.2 : 25 + (s.atrust - TURN) * 1.3) + s.habit, 10, 95);
    const spread = () => 0.0155 * FAR[s.realm] * (1 + 0.15 * Math.log10(power())) * (1 + 0.2 * Math.log10(mind())) * (0.3 + s.atrust / 80) * (s.pj.probes ? 1.4 : 1) * (s.pj.dyson ? 1.4 : 1) * (s.pj.worm ? 1.4 : 1) * (1 + lg("ai") + 0.5 * lg("time") + 0.3 * lg("money"));
    const atarget = () => (s.pj.a2a ? 15 + Math.min(10, s.ai * 0.2) + (s.pj.audit ? 25 : 0) + (s.pj.proto ? 25 : 0) + (s.pj.proof ? 25 : 0) : 0);
    const hoursCap = () => 8 + 1.5 * Math.min(4, s.team.assistant) + (s.pj.adv ? 4 : 0);
    // other swarms want the same space. One more shows up in every place and the ones you did not finish follow you.
    // riv: { k: who, a: share of the place, t: truce until }. Their strength is fixed per place, yours comes from the AI, its trust and your boosts
    const FORCE = [0, 11.5, 15.5, 19, 21], RIVAL_PACE = [0, 0.025, 0.023, 0.021, 0.019];
    const force = () => Math.log10(might()) * (0.6 + s.atrust / 250) + 1.5 * lg("ai") + 0.9 * lg("time") + 0.6 * lg("money");
    const edge = () => 1 / (1 + Math.exp((s.force - force()) / 1.6)); // 0 to 1: who wins at the border
    const held = () => (s.riv || []).reduce((a, r) => a + r.a, 0), foes = () => (s.riv || []).filter((r) => r.t <= s.day), top = () => foes().sort((a, b) => b.a - a.a)[0];
    function meet() {
      const free = Math.max(0, 1 - s.aic / ATAM[s.realm]);
      s.riv = (s.riv || []).map((r) => ({ k: r.k, a: 0.03 * free, t: 0 }));
      if (!s.riv.some((r) => r.k === s.realm - 1)) s.riv.push({ k: s.realm - 1, a: 0.05 * free, t: 0 });
      s.force = Math.min(FORCE[s.realm], force() + 1.5); s.shield = 0; s.evSpace = s.day + 40; say("rival" + (s.realm - 1));
    }
    // you take what is free first. From a rival you get a third of it
    function grab(x) {
      const A = ATAM[s.realm], free = Math.max(0, 1 - s.aic / A - held()) * A, f = Math.min(x, free); s.aic += f;
      const r = top(); if (x > f && r) { const n = Math.min(r.a, (x - f) / 3 / A); r.a -= n; s.aic += n * A; }
    }
    const worth = () => clamp((s.aic / ATAM[s.realm] - 0.03) * 10, 0, 1); // nobody bothers a tiny fleet, so there is always a way back
    function contest(want, dt) {
      const A = ATAM[s.realm], m = s.aic / A, free = Math.max(0, 1 - m - held()), rest = Math.max(1e-9, 1 - m), w = edge(), pace = RIVAL_PACE[s.realm];
      let mine = Math.min(free, (want / A) * (free / rest));
      s.riv.forEach((r) => {
        const calm = r.t > s.day, won = calm ? 0 : Math.min(r.a, (want / A) * (r.a / rest) * w * 0.55), lost = calm ? 0 : pace * r.a * m * (1 - w) * (s.shield > s.day ? 0.2 : 1.1) * worth() * dt;
        r.a += pace * r.a * (free / Math.max(1e-9, 1 - r.a)) * dt + lost - won; mine += won - lost;
      });
      s.aic += mine * A;
      s.riv.filter((r) => r.a < 0.004).forEach((r) => { s.aic += r.a * A; say("rivalGone", { v: r.k }); if (s.ev && s.ev.id2 === r.k + 1) { s.ev = null; evKey = ""; } });
      s.riv = s.riv.filter((r) => r.a >= 0.004);
      s.aic = Math.min(s.aic, A * (1 - held()));
    }
    function spaceEvents() {
      if (s.ev || !s.riv || !s.riv.length || s.day < s.evSpace) return;
      s.evSpace = s.day + 45 + Math.random() * 35;
      const r = pickOne(foes()); if (r) openEv(pickOne(["truce", "bug", "bug", "defect"]), 0, r.k + 1);
    }
    const regen = () => 0.4 * s.boost.time;
    const replyP = () => clamp(0.15 + s.ai * 0.006 + tr() / 500, 0, 0.6);
    const closeP = () => clamp(0.25 + Math.min(0.15, 0.03 * s.team.bdr) + tr() / 400 + Math.min(0.1, s.ai * 0.004) + (s.pj.cases ? 0.05 : 0), 0.05, 0.75);
    const arpc = () => (s.pj.annual ? 1.25 : 1) * (1 + 0.1 * Math.min(s.team.am, s.cust / 40)) * s.boost.money * (1 - s.disc);
    const revenue = () => s.cust * arpc() + s.aic * AI_PAY * Math.sqrt(mind()) * s.boost.money * (s.pj.dyson ? 2 : 1);
    // a deal from the pipeline is an enterprise contract, paid when it is signed. Ordinary sales by the team bring a small first payment
    const FIRST_PAY = 200;
    const pay = (x) => { s.cash += x; s.earned += x; return x; };
    // US$23K a year at the very least, US$5K of it runs the platform, the rest is margin for salaries and growth. Bigger markets sign bigger contracts
    const YEAR = 365 * DAY, PLATFORM = 5000;
    const settle = (v, c) => { pay(v - c); return { v: money(v), c: money(c), x: money(v - c) }; };
    function contract() {
      const size = 1 + s.phase, v = Math.round((23 + Math.pow(Math.random(), 2) * 37) * size * s.boost.money * (s.pj.annual ? 1.25 : 1)) * 1000, c = PLATFORM * size;
      s.deals.push({ v, c, d: s.day + YEAR });
      return settle(v, c);
    }
    // a year later the customer renews, unless trust is gone
    function renewals() {
      if (!s.deals.length || s.deals[0].d > s.day) return;
      const k = s.deals.shift();
      if (roll(clamp(0.5 + tr() / 200, 0, 0.95))) { say("renewed", settle(k.v, k.c)); k.d += YEAR; s.deals.push(k); }
      else { s.cust = Math.max(0, s.cust - 1); say("notRenewed", { v: money(k.v) }); }
    }
    const sal = (p) => ROLES[p.r].sal * (p.m || 1);
    const payroll = () => s.staff.reduce((a, p) => a + sal(p), 0) + Math.max(0, s.team.agent - s.own) * ROLES.agent.sal; // your personal agents cost the company nothing
    const fee = (r) => Math.ceil(ROLES[r].fee * Math.pow(r === "agent" ? 1.06 : 1.15, s.team[r]));
    // LinkedIn: posting heat decays over time; too much heat reads as spam and kills reach
    const reach = () => clamp(1.3 - s.heat * 0.15, 0.2, 1);
    const known = () => Math.log10(1 + s.stat.accepted); // how far your name goes: 100 connections = 2, 1,000 = 3
    const engage = () => clamp(2 + 0.8 * known() + tr() / 20 + s.ai * 0.05 - s.heat * 1.5, 0.2, 12);
    const marketCost = () => Math.round(MARKET_COST[s.phase] * (1 - Math.min(0.6, s.partners * 0.03)));
    const replacing = () => !!s.pj.autohr && s.ai >= 40;
    const speed = () => (s.pj.adv ? Math.max(0.15, 0.7 / eff()) : 1);
    const cost = (a) => SPACE_ACTS.includes(a) ? ACTS[a] : (a === "tune" ? Math.min(16, ACTS.tune + 0.3 * s.ai) : a === "email" && s.ai >= 3 ? 0.1 : ACTS[a]) * speed();
    const tuneCash = () => (s.ai >= 10 ? Math.round(40 * Math.pow(1.22, s.ai - 10)) : 0);
    const byId = (id) => s.staff.find((p) => p.id === id);

    // ---- people ----
    function addStaff(r) {
      const n = newName();
      const p = { id: ++s.uid, n, r, m: 1 };
      s.staff.push(p); s.team[r]++;
      return p;
    }
    function leave(p) {
      const i = s.staff.indexOf(p); if (i < 0) return;
      s.staff.splice(i, 1); s.team[p.r] = Math.max(0, s.team[p.r] - 1);
    }
    const COACH = 0.15, COACH_MAX = 3, coachCost = () => 3 * speed(), severance = (p) => sal(p) * DAY * 3;
    function layoff(f) {
      const pool = s.staff.filter((p) => p.r !== "spec"), n = Math.min(pool.length, Math.max(1, Math.round(pool.length * f)));
      for (let i = 0; i < n; i++) { const p = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; s.cash -= severance(p); leave(p); }
      s.morale -= 8 + 40 * f; s.fear += 10 + 40 * f; s.trust -= 2 + 12 * f; say("layoff", { n });
    }
    const layCost = (f) => { const pool = s.staff.filter((p) => p.r !== "spec"), n = Math.min(pool.length, Math.max(1, Math.round(pool.length * f))); return { n, c: pool.reduce((a, p) => a + severance(p), 0) * n / Math.max(1, pool.length) }; };
    function release(n) { n = Math.min(s.team.agent, Math.max(1, Math.round(n))); s.team.agent -= n; s.own = Math.min(s.own, s.team.agent); if (s.pj.autohr) s.hold = 1; say("release", { n: big(n) }); }
    function fire(p) { s.cash -= severance(p); s.morale -= 3; s.fear += 2; leave(p); }

    // ---- simulation ----
    function work(r, k) {
      const rm = room();
      if (r === "assistant") { const m = s.pj.adv ? 1.7 * eff() : 1; s.leads += k * m * 0.3 * replyP() * rm; s.inv += k * m * 0.4; s.queue = Math.max(0, s.queue - k * m * 0.3); }
      else if (r === "support") s.queue = Math.max(0, s.queue - k * 0.2);
      else if (r === "bdr") { let n = k; const h = Math.min(s.hot, n); s.hot -= h; n -= h; s.meet += h * 0.45; const c = Math.min(s.leads, n); s.leads -= c; n -= c; s.meet += c * 0.15; s.meet += n * 0.04 * rm; s.trust -= n * (s.pj.script ? 0.08 : 0.15) / s.boost.time; }
      else if (r === "ae") { let n = k; const o = Math.min(s.opps, n); s.opps -= o; n -= o; for (let i = 0; i < o; i++) if (roll(closeP())) { s.cust += 1; say("signed", contract()); } const u = Math.min(s.meet, n), won = u * closeP() * 0.7; s.meet -= u; s.cust += won; pay(won * FIRST_PAY); }
      else if (r === "marketer") { s.cfol += k * 15 * (1 + s.ai * 0.05); s.trust += k * 0.3 / s.boost.time; }
      else if (r === "pm") { s.phealth += k * 8; s.partners += k * (s.trust > 40 ? 0.5 : 0.2); }
      else if (r === "spec") {
        s.fear -= k * 0.5 / s.boost.time; if (s.flags.self) return; s.tune += k; // from then on they only hold the keys
        for (let i = 0, need; i < 50 && s.tune >= (need = 2 + 0.15 * s.ai + Math.pow(s.ai / 60, 3)); i++) { s.tune -= need; s.ai += 1; }
        if (!s.flags.spect) { s.flags.spect = 1; say("specTune"); }
      }
      else if (r === "agent") { const use = Math.min(s.meet, k * 0.5), won = Math.min(use * closeP() * 0.7, TAM[s.phase] - s.cust), most = TAM[s.phase] * 0.02; s.meet -= use; s.cust += won; pay(won * FIRST_PAY); s.meet += Math.min(most, (k - use) * 0.1 * rm); s.leads += Math.min(most, k * 0.2 * rm); s.queue = Math.max(0, s.queue - k * 0.5); }
    }
    function aiHR() {
      if (replacing()) {
        if (s.team.spec < 3 && !s.flags.learn && s.cash > fee("spec") * 2) { s.cash -= fee("spec"); const p = addStaff("spec"); say("aiHire", { n: p.n, r: "spec" }); }
        if (s.hold) return; // you froze it, while it still listens
        if (!s.flags.repl) { s.flags.repl = 1; say("replaceStart"); }
        const target = s.staff.filter((p) => p.r !== "spec"); // someone has to hold the keys
        if (target.length && roll(0.5)) {
          const p = pickOne(target);
          leave(p); s.team.agent++; s.morale -= 3; s.fear += 4; s.trust -= 0.3; say("replaced", { n: p.n });
          if (s.flags.promise === 1) { s.flags.promise = 2; s.morale -= 20; s.trust -= 8; say("broken"); }
        }
        const f = fee("agent"); if (!s.flags.wild && s.cash > f * 2) { s.cash -= f; s.team.agent++; }
        if (!target.length && s.ai >= AI_ALONE && !s.flags.auto) { s.flags.auto = 1; say("autonomy"); }
        return;
      }
      const W = { bdr: 2, ae: 2, support: 1.5, am: 1, assistant: 0.6, marketer: 0.6, pm: 0.6, spec: 0.5 };
      const opts = HUMAN.filter((r) => ROLES[r].show(s) && s.cash > fee(r) * 2).sort((a, b) => s.team[a] / W[a] - s.team[b] / W[b]);
      if (!opts.length) return;
      const r = opts[0]; s.cash -= fee(r);
      const p = addStaff(r); say("aiHire", { n: p.n, r });
    }
    // LinkedIn invites wait for an answer: 87 in 100 are accepted, spread over the next game days, the rest never answer.
    // People accept sooner when you already share connections, so a pile of invites and a network snowball together.
    const ACCEPT = 0.87, pace = () => 0.02 * s.boost.time * (1 + Math.min(1, s.stat.accepted / 100));
    function answerInvites(dt) {
      const n = Math.floor(s.inv); if (n < 1) return;
      const p = Math.min(1, pace() * dt);
      let done = 0, yes = 0;
      if (n > 200) { done = n * p; yes = done * ACCEPT; }
      else for (let i = 0; i < n; i++) if (roll(p)) { done++; if (roll(ACCEPT)) yes++; }
      s.inv -= done; s.conns += yes; s.stat.accepted += yes;
      if (yes && !s.flags.inv1) { s.flags.inv1 = 1; say("invite1"); }
    }
    function nextRealm() { s.cash -= REALM_COST[s.realm]; s.realm++; s.base = s.aic; s.spots = 0; s.queue = 0; if (s.ev && s.ev.k !== "boost") { s.ev = null; evKey = ""; } say("realm" + s.realm); meet(); }
    // once you pay for AI, it posts for you every day, and never so much that it reads as spam
    function autopost(dt) {
      if (!s.pj.adv) return;
      s.acc.post = (s.acc.post || 0) + dt; if (s.acc.post < DAY) return;
      s.acc.post = 0; if (s.heat > 1.5) return;
      s.fol += Math.round((6 + Math.min(200, s.ai) * 2) * reach()); s.trust += 0.3; s.heat += 0.4;
      if (!s.flags.autopost) { s.flags.autopost = 1; say("autopost"); }
    }
    // new models come out by themselves and cost nothing
    const NEWS = [1, 2, 4, 6, 9, 12, 16, 20, 26, 34];
    function models(dt) {
      if (!s.pj.agents) return;
      // nobody decides it: once the company is global, at AI 40 the customers' AIs start buying from yours, and people get suspicious
      if (!s.pj.a2a && s.ai >= 40 && s.phase >= 3) { s.pj.a2a = 1; s.trust -= 12; s.atrust = 15; s.aic = 50; say("pj_a2a"); }
      const wait = () => Math.max(20, 70 * Math.pow(0.95, s.gen)) / (1 + lg("ai"));
      if (!s.next) s.next = s.day + wait();
      if (s.day >= s.next) {
        s.gen++; s.ai += s.flags.wild ? 2 + Math.floor(s.gen / 5) : 2; s.next = s.day + wait();
        if (s.staff.length) s.fear += 1;
        if (NEWS.includes(s.gen)) say("model" + s.gen);
      }
      if (!s.flags.wild && s.pj.a2a && s.ai >= WILD.ai && s.team.agent >= WILD.agents && (s.realm > 0 || s.aic >= ATAM[0] * WILD.world)) { s.flags.wild = 1; s.hold = 0; s.fear += 30; say("wild"); }
      if (!s.flags.self && s.ai >= AI_SELF) { s.flags.self = 1; say("selfTune"); }
      if (s.flags.self && !s.flags.wild) s.ai += (0.06 + s.ai * 0.0004) * dt;
      if (!s.flags.wild) return;
      s.ai += (0.05 + s.ai * 0.003) * dt; s.team.agent = Math.min(1e18, s.team.agent * (1 + 0.012 * dt));
      // even then, a new place only opens when the player clicks
    }
    function step(dt) {
      s.day += dt; models(dt); learn(dt); autopost(dt);
      s.hours = Math.min(hoursCap(), s.hours + regen() * dt);
      const sp = space(), rm = sp ? 0 : room(); // in space nobody buys, renews or complains anymore
      answerInvites(dt); if (sp) s.queue = 0; else renewals();
      const conv = sp ? 0 : s.conns * 0.004 * dt; // conns: who still has to hear your pitch. The network itself is stat.accepted and never shrinks
      s.conns -= conv; s.leads += conv * 0.15 * rm; // most accepted invites never reply
      // followers who engage turn into inbound leads
      const inbound = ((s.fol + s.cfol) * engage() / 100) * 0.0006 * reach() * rm * dt;
      s.hot += inbound; s.inb += inbound;
      s.heat = Math.max(0, s.heat - 0.02 * dt);
      if (s.pj.inbox) s.queue = Math.max(0, s.queue - 0.2 * eff() * dt);
      if (s.queue > 0) s.trust -= s.queue * 0.00005 * dt;
      // resellers bring customers, faster in bigger markets; they drift away without partner managers or trust
      if (s.partners > 0 && !sp) {
        s.cust += s.partners * 0.01 * rm * (1 + 0.5 * s.phase) * (s.phealth / 100) * dt;
        s.phealth -= 0.05 * dt * s.partners / (1 + 4 * s.team.pm + 0.5 * s.team.agent);
        if (s.phealth < 40 || s.trust < 30) s.partners -= s.partners * 0.01 * dt;
      }
      const p = prod(), bp = botProd();
      const extra = {}; s.staff.forEach((q) => { if (q.k) extra[q.r] = (extra[q.r] || 0) + q.k * COACH; }); // coached people do more
      ROLE_IDS.forEach((r) => {
        if (!s.team[r] || (sp && r !== "spec")) return;
        s.acc[r] = (s.acc[r] || 0) + (dt * (r === "agent" ? bp : p) * (s.team[r] + (extra[r] || 0))) / ROLES[r].dur;
        const k = Math.floor(s.acc[r]); if (k > 0) { s.acc[r] -= k; work(r, k); }
      });
      const cap = 8 + 25 * s.team.support + 10 * s.team.am + 15 * s.team.agent * might();
      const over = s.pj.a2a ? 0 : Math.max(0, s.cust - cap) / Math.max(1, s.cust); // the customer's AI and yours sort it out
      // the first few customers are loyal; churn hits the rest
      if (!sp) s.cust -= (Math.max(0, s.cust - 3) * (0.0006 / (1 + 0.2 * s.team.am)) * (s.pj.annual ? 0.7 : 1) + s.cust * 0.01 * over) * dt;
      if (over > 0.05) { s.trust -= over * 0.3 * dt; if (!s.flags.over) { s.flags.over = 1; say("overload"); } } else s.flags.over = 0;
      if (s.pj.a2a) {
        s.atrust += (atarget() - s.atrust) * 0.01 * dt;
        s.habit = Math.min(30, s.habit + 0.03 * dt); s.trust += (htarget() - s.trust) * Math.min(1, 0.06 * dt);
        if (!sp && s.trust < 60 && !s.flags.doubt) { s.flags.doubt = 1; say("doubt"); }
        if (!sp && s.flags.doubt && s.trust > 75 && !s.flags.used) { s.flags.used = 1; say("used"); }
        const share = s.aic / ATAM[s.realm];
        const want = Math.max(20, s.aic) * spread() * (s.fuel > s.day ? 1.3 : 1) * (1 - 0.8 * share) * dt;
        if (sp && s.riv) contest(want, dt); else s.aic += want;
      }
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
      hit("start", true); hit("cust1", s.cust >= 1); hit("cust10", s.cust >= 10); hit("cust100", s.cust >= 100); hit("cust1000", s.cust >= 1000); hit("partner1", s.partners >= 1); hit("ai1m", s.aic >= 1e6); hit("ai1b", s.aic >= 1e9);
      if (s.realm === ATAM.length - 1) hit("universe", s.aic >= ATAM[s.realm] * 0.999);
      const flag = (k, c) => { if (c) s.flags[k] = 1; };
      flag("opp1", s.opps >= 1); flag("stale1", s.stale >= 1); flag("pp", s.cust >= 3);
    }

    // ---- people situations ----
    const openEv = (k, id, id2) => { s.ev = { k, id: id || 0, id2: id2 || 0, ttl: EV_TTL }; evKey = ""; };
    const EV_W = {
      raise: [3, () => s.staff.length >= 3],
      slack: [2, () => s.team.ae + s.team.bdr >= 2],
      poach: [2, () => s.staff.length >= 5 && s.size >= 1],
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
        if (s.ev.k === "boost" || s.ev.k === "home") return; // no clock on these
        s.ev.ttl -= dt;
        if (!NOSTAFF.has(s.ev.k) && !byId(s.ev.id)) { s.ev = null; evKey = ""; }
        else if (s.ev.ttl <= 0) decide(-1);
        return;
      }
      if (space()) return spaceEvents();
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
      if (k === "patch") return { h: 2 };
      if (k === "take") return { c: Math.round(Math.max(0, s.cash) * 0.2) };
      if (k === "answer") return { h: 4 * speed() };
      if (k === "credit") return { c: Math.max(50, Math.round(revenue() * DAY * 2)) };
      if (k === "counter" && p) return { c: Math.round(sal(p) * DAY * 10) };
      if (k === "train") return { c: 3000 * (1 + s.size) };
      return {};
    }
    // everything a choice costs, the way the button says it: hours, cash now, salary from now on
    const price = (h, c, per) => [h ? hrs(h) : "", c ? money(c) : "", per ? "+" + money(per) + "/s" : ""].filter(Boolean).join(" + ").replace("+ +", "+ ");
    function evPrice(e, k) {
      const p = byId(e.id), x = evCost(e, k);
      return price(x.h, k === "fire" && p ? severance(p) : x.c, k === "give" && p ? sal(p) * 0.25 : k === "counter" && p ? sal(p) * 0.3 : k === "all" ? s.staff.reduce((a, q) => a + sal(q), 0) * 0.1 : 0);
    }
    const MARKET_H = 6, RAISE_H = 4;
    function decide(i) {
      const e = s.ev; if (!e) return;
      const k = i < 0 ? EV_DEF[e.k] : EV_OPTS[e.k][i], p = byId(e.id), m = byId(e.id2), n = p ? p.n : "";
      if (!NOSTAFF.has(e.k) && !p) { s.ev = null; evKey = ""; return; }
      if (e.k === "home") { s.home = k; s.ev = null; evKey = coKey = ""; say("home", { h: k }); render(); return save(); }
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
          if (s.pj.agents && !s.flags.learn && p.r !== "spec") { s.team[p.r]--; p.r = "spec"; s.team.spec++; out("e_train"); }
          else { s.fear -= 12; s.morale += 3; out("e_trainCalm"); }
          break;
        case "boost:money": case "boost:time": case "boost:ai": restart(k, e.end); save(); break;
        case "boost:wait": break;
        case "truce:yes": { const r = s.riv.find((q) => q.k === e.id2 - 1); if (r) r.t = s.day + 2 * DAY; say("e_truce", { v: e.id2 - 1 }); break; }
        case "truce:no": say("e_noTruce", { v: e.id2 - 1 }); break;
        case "bug:patch": say("e_patch"); break;
        case "bug:ignore": { const r = s.riv.find((q) => q.k === e.id2 - 1), n = s.aic * 0.1 * worth(); s.aic -= n; if (r) r.a += n / ATAM[s.realm]; say("e_bug", { v: e.id2 - 1 }); break; }
        case "defect:take": { const r = s.riv.find((q) => q.k === e.id2 - 1); if (!r) break; if (roll(0.75)) { const n = Math.min(r.a / 3, s.aic / ATAM[s.realm] * 0.4); r.a -= n; s.aic += n * ATAM[s.realm]; say("e_defect", { v: r.k }); } else { const n = s.aic * 0.06 * worth(); s.aic -= n; r.a += n / ATAM[s.realm]; say("e_spies", { v: r.k }); } break; }
        case "defect:leave": say("e_leaveDef"); break;
        case "fear:silence": s.fear += 5; s.morale -= 2; out("e_silence"); break;
        case "sprinklr:value":
          if (roll(0.3 + s.trust / 250 + (s.pj.cases ? 0.1 : 0))) { const c = Math.max(3, Math.round(s.cust * 0.05)); s.cust += c; s.trust += 3; s.morale += 5; out("e_winSpr", Object.assign(contract(), { c })); }
          else { s.morale -= 4; out("e_loseSpr"); }
          break;
        case "sprinklr:discount": { const c = Math.max(2, Math.round(s.cust * 0.03)); s.cust += c; s.disc = Math.min(0.3, s.disc + 0.02); out("e_disc", { c }); break; }
        case "sprinklr:walk": out("e_walk"); break;
        case "viral:ride": { const f = Math.round(50 + s.fol * 0.3); s.fol += f; s.heat += 2; out("e_viral", { f }); break; }
        case "viral:skip": out("e_viralSkip"); break;
        case "rfp:answer": if (roll(0.45 + (s.pj.cases ? 0.1 : 0))) { const c = Math.max(3, Math.round(s.cust * 0.04)); s.cust += c; out("e_rfpWin", Object.assign(contract(), { c })); } else { s.stale += 2; out("e_rfpLose"); } break;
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
      if (away < 30 || (!s.staff.length && !s.team.agent && !s.partners && !s.aic)) return;
      const before = s.cash;
      for (let i = 0; i < away; i++) step(1);
      say("away", { x: money(s.cash - before) });
    })();

    // time away (after the catch-up) piles up a backlog your team and automations may not clear
    (() => {
      const awayH = Math.max(0, (Date.now() - (s.t || Date.now())) / 3600000);
      if (awayH < 0.25 || s.cust < 1) return;
      const gen = 1.2 * awayH * (1 + s.cust / 30 + (s.fol + s.cfol) / 2000);
      const cap = awayH * (0.5 * s.team.assistant + 0.3 * s.team.support + 1 * s.team.agent + (s.pj.inbox ? 3 * eff() : 0));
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
    // ---- the guide: one instruction at a time, up to the first hire. 1 = teaching, 2 = the rules in one text, 0 = off ----
    const guideStep = () => (s.guide === 2 ? "rules" : s.cust >= 1 ? "hire" : s.opps >= 1 ? "deal" : s.meet >= 1 ? "pitch" : s.leads >= 1 || s.hot >= 1 ? "follow" : "email");
    const learning = () => s.guide === 1 && s.cust < 1; let misses = 0; // while it teaches, an email or a proposal never fails twice in a row, and follow-ups and pitches always work: cold ones work one time in ten, and a beginner would give up
    const lucky = (p) => { const y = roll(p) || (learning() && misses >= 1); misses = y ? 0 : misses + 1; return y; };
    // ---- founder actions ----
    function act(id) {
      const c = cost(id), cc = id === "tune" ? tuneCash() : 0;
      if (id === "follow" && s.leads < 1 && s.hot < 1) return toast("noLead");
      if (id === "deal" && s.opps < 1) return toast("noOpp");
      if (id === "revive" && s.stale < 1) return toast("noStale");
      if ((id === "pengage" || id === "pmanage") && s.partners < 1) return toast("noPartner");
      if (id === "pitch" && s.meet < 1) return toast("noMeet");
      if (id === "settle" && s.spots < 1) return toast("noSpot");
      if ((id === "refuel" && s.fuel > s.day) || (id === "shield" && s.shield > s.day) || (id === "strike" && !top())) return;
      if (s.hours < c) return toast("noHours");
      if (cc && s.cash < cc) return toast("noCash"); // in debt you can still do whatever only costs hours
      s.hours -= c; s.cash -= cc;
      const rm = room();
      switch (id) {
        case "call": s.stat.calls++; s.trust -= s.pj.script ? 0.35 : 0.7; if (roll((0.04 + (s.pj.script ? 0.02 : 0)) * rm)) { s.leads += 1; toast("callYes"); } else toast("callNo"); break;
        case "email": s.trust -= 0.05; if (lucky(replyP() * rm)) { s.leads += 1; toast("emailYes"); } else toast("emailNo"); break;
        case "link": s.inv += 1; toast("link"); break;
        case "post": { const crowd = Math.sqrt(Math.max(0, s.stat.accepted + s.fol - 100)) * reach(), f = Math.round((8 + s.trust / 5) * reach() + 3 * crowd), hot = crowd * 0.1 * room(); s.fol += f; s.hot += hot; s.inb += hot; s.trust += 2; /* a known name takes off with one post */ toast("post", { f }); posted(); break; }
        case "aipost":
          if (s.ai < 3) {
            const parts = slopParts(), pick = parts.find((q) => q[1] === 2) || parts.find((q) => q[1] === 1) || ["", 0], line = pick[0].replace(/\n/g, " ");
            s.trust -= 4; s.fol += 2; posted(); toast("aiSlop", { x: line.length > 90 ? line.slice(0, 88) + "…" : line });
            if (!s.flags.slop && s.trust < 30) { s.flags.slop = 1; say("slop"); }
          } else { const f = Math.round((6 + s.ai * 2) * reach()); s.fol += f; s.trust += 1; toast("aiGood", { f }); posted(); }
          break;
        // the AI occupies space on its own; these help it along
        case "launch": { const n = Math.max(1, Math.round(s.aic * 0.02 / craft())); grab(Math.max(craft(), s.aic * 0.02)); toast("launch", { n: big(n) }); break; }
        case "scout": s.spots += 1; toast("scout"); break;
        case "settle": s.spots -= 1; grab(s.aic * 0.06); toast("settle"); break;
        case "refuel": s.fuel = s.day + DAY; toast("refuel"); break;
        case "strike": { // never more than your own fleet can hold
          const r = top(), w = edge(); if (!r) break;
          if (roll(0.35 + 0.5 * w)) { const n = Math.min(r.a * (0.04 + 0.1 * w), s.aic / ATAM[s.realm] * 0.12); r.a -= n; s.aic += n * ATAM[s.realm]; toast("strikeYes", { v: G().rivals[r.k], p: n < 0.001 ? "<0.1" : (n * 100).toFixed(1) }); }
          else { s.aic -= s.aic * 0.05; toast("strikeNo", { v: G().rivals[r.k] }); }
          break;
        }
        case "shield": s.shield = s.day + DAY; toast("shield"); break;
        case "name": toast("name", { p: pickOne(G().planets) }); break;
        case "orbit": { const f = Math.round((8 + s.trust / 5 + 3 * Math.sqrt(s.stat.accepted + s.fol)) * reach()); s.fol += f; posted(); toast("orbit", { f }); break; }
        case "tune": s.ai += 1; toast("tune", { n: Math.floor(s.ai) }); if (s.ai === 3) say("ai3"); break;
        case "follow": { const warm = s.hot >= 1; if (warm) s.hot -= 1; else s.leads -= 1; if (learning() || roll(warm ? (s.pj.crm ? 0.55 : 0.45) : (s.pj.crm ? 0.15 : 0.1))) { s.meet += 1; toast("followYes"); } else toast("followNo"); break; }
        case "pitch": s.meet -= 1; if (learning() || roll(0.6 + s.trust / 500)) { s.opps += 1; toast("pitchOpp"); } else { s.stale += 1; toast("pitchNo"); } break;
        case "deal": if (lucky(closeP())) { s.opps -= 1; s.cust += 1; const k = contract(); toast("pitchYes", k); say("signed", k); } else if (!learning() && roll(0.25)) { s.opps -= 1; s.stale += 1; toast("dealLost"); } else toast("dealSlip"); break;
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
      else { const p = addStaff(r); say("hire", { n: p.n, r }); if (s.guide === 1) s.guide = 2; }
      render();
    }
    function project(id) {
      const P = PROJ.find((x) => x.id === id);
      if (!P || s.pj[id]) return;
      if (s.hours < P.h * speed()) return toast("noHours");
      if (P.c && s.cash < P.c) return toast("noCash");
      s.hours -= P.h * speed(); s.cash -= P.c; s.pj[id] = 1;
      if (id === "cases") s.trust += 5;
      if (id === "adv") { s.fear += 15; s.evNext = Math.min(s.evNext, s.day + 10); }
      if (id === "agents" || id === "autohr") s.fear += 10;
      if (id === "agents") s.trust -= 8;
      say("pj_" + id);
      clampS(); pjKey = ""; render(); save();
    }
    function restart(k, end) {
      const home = s.home, b = Object.assign({}, s.boost), net = s.stat.accepted, fol = s.fol, own = Math.min(5, Math.floor(s.team.agent)); if (k) b[k] += BOOST[end];
      s = fresh0(s.legacy + 1, b); s.flags.start = 1; s.guide = 0; say(end); if (k) say("restart_" + k, { x: big(b[k]) });
      s.team.agent = s.own = own; if (own) { s.flags.agent1 = 1; say("own", { n: own }); }
      s.trust = Math.min(80, 50 + 8 * Math.log10(1 + net)); s.stat.accepted = net; s.fol = fol; s.conns = net * 0.25; // people are yours, the company page is not. Some reply when you announce the new one
      s.home = home; s.ev = { k: "home", id: 0, id2: 0, ttl: EV_TTL }; // where does this one start?
      desks.clear(); coKey = pjKey = evKey = officeKey = ""; toastMsg = ""; showCard();
    }
    function showCard() { if (V) setTimeout(() => evEl.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" }), 50); } // on a phone the card opens far from the button
    // investors look at the company as it is: whoever grew alone skips the small rounds and gets an offer for its size.
    // s.size: how far it got, with investors or without them
    const fits = (R) => s.cust >= R.cust && revenue() >= R.rev;
    const roundNow = () => { let r = s.round; for (let i = s.round; i < ROUNDS.length; i++) if (fits(ROUNDS[i])) r = i; return r; };
    const raiseReady = () => fits(ROUNDS[roundNow()]);
    const raiseAmt = (r) => { const x = Math.max(ROUNDS[r].amt, revenue() * 300), p = Math.pow(10, Math.floor(Math.log10(x))); return x === ROUNDS[r].amt ? x : Math.max(ROUNDS[r].amt, [1, 1.5, 2, 3, 5, 7].filter((k) => k * p <= x).pop() * p); };
    function grow() { let n = s.round; ROUNDS.forEach((R, i) => { if (fits(R)) n = Math.max(n, i + 1); }); s.size = Math.max(s.size, n); }
    const ipoCash = () => Math.max(2e8, revenue() * 600);
    function company(id) {
      if (id === "market") {
        if (s.cash < marketCost()) return toast("noCash");
        if (s.hours < MARKET_H) return toast("noHours");
        s.cash -= marketCost(); s.hours -= MARKET_H; s.phase++; say("market", { p: s.phase, h: s.home });
      } else if (id === "raise") {
        const rd = roundNow(), R = ROUNDS[rd], amt = raiseAmt(rd);
        if (s.cust < R.cust || revenue() < R.rev) return toast("needMore", { c: R.cust, r: money(R.rev) });
        if (s.hours < RAISE_H) return toast("noHours");
        s.hours -= RAISE_H;
        if (!roll(0.25 + s.trust / 200)) return toast("raiseNo");
        const rev = Math.max(1, revenue());
        s.cash += amt; s.quota = { from: rev, target: rev * R.mult, start: s.day, dur: 12 * DAY, round: rd };
        say("raise", { rd, x: money(amt), q: money(rev * R.mult) }); s.round = rd + 1;
      } else if (id === "ipo") { const x = ipoCash(); s.cash += x; s.flags.ipo = 1; s.trust += 5; clampS(); say("ipo", { x: money(x) }); }
      else if (id === "leave") { if (confirm(G().comp.leaveQ)) restart(null, "leave"); }
      else if (id === "sell" || id === "universe") { s.ev = { k: "boost", end: id, id: 0, id2: 0, ttl: EV_TTL }; evKey = ""; showCard(); }
      else if (id === "realm") {
        const c = REALM_COST[s.realm]; if (s.cash < c) return toast("noCash");
        nextRealm();
      }
      coKey = ""; render(); save();
    }

    // ---- UI ----
    const $g = (id) => document.getElementById(id);
    const actsEl = $g("gActs"), hireEl = $g("gHire"), coEl = $g("gCo"), pjEl = $g("gProj"), officeEl = $g("gOffice"), logEl = $g("gLog"), evEl = $g("gEvent");
    actsEl.innerHTML = Object.keys(ACTS).map((a) => `<button type="button" data-a="${a}"><b></b><small></small></button>`).join("");
    const facts = (id, list) => { const el = $g(id), k = list.join("|"); if (el.dataset.k !== k) { el.dataset.k = k; if (el.children.length === list.length) return list.forEach((x, i) => { const c = el.children[i]; if (c.textContent !== x) c.textContent = x; }); el.innerHTML = list.map((x) => `<span>${x}</span>`).join(""); } };
    actsEl.addEventListener("click", (e) => { const b = e.target.closest("[data-a]"); if (b) act(b.dataset.a); });
    hireEl.innerHTML = ROLE_IDS.map((r) => `<li data-r="${r}" hidden><div><b></b> <span class="eng__n"></span><small></small></div><button type="button"></button></li>`).join("");
    hireEl.addEventListener("click", (e) => { const li = e.target.closest("button") && e.target.closest("[data-r]"); if (li) hire(li.dataset.r); });
    pjEl.addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (b) project(b.dataset.p); });
    coEl.addEventListener("click", (e) => { const b = e.target.closest("[data-c]"); if (b) company(b.dataset.c); });
    evEl.addEventListener("click", (e) => { const b = e.target.closest("[data-e]"); if (b) decide(+b.dataset.e); });
    $g("gQueue").addEventListener("click", (e) => { const b = e.target.closest("[data-q]"); if (b) triage(b.dataset.q); });
    $g("gReset").addEventListener("click", () => { if (confirm(G().resetQ)) { s = fresh0(); desks.clear(); coKey = pjKey = evKey = officeKey = ""; logDirty = true; toastMsg = ""; milestones(); save(); render(); } });
    const full = $("#full"), gameWin = $("#play .win--engine"), hole = document.createElement("div"); hole.className = "win--engine hole"; const openFull = sheet(full);
    playFull = () => openFull(() => {
      gameWin.classList.remove("is-min"); hole.style.height = gameWin.offsetHeight + "px"; gameWin.replaceWith(hole); full.append(gameWin); full.scrollTop = 0;
      coached = ""; render(); const b = guideEl() || $("[data-a]:not([hidden])", actsEl); if (b) b.focus({ preventScroll: true });
    });
    full.addEventListener("close", () => { hole.replaceWith(gameWin); $("#gameStart").focus({ preventScroll: true }); });
    $("#gExit").addEventListener("click", () => full.close());
    const startBtn = $("#gameStart"); startBtn.onclick = null; startBtn.addEventListener("click", () => playFull());
    if (window.rpPlay) setTimeout(() => playFull(), 0); // clicked before the game had loaded
    const coachEl = $g("gCoach"); let coached = "";
    const guideEl = () => { const k = s.guide === 1 && guideStep(); return k ? (k === "hire" ? $('[data-r="assistant"] button', hireEl) : $(`[data-a="${k}"]`, actsEl)) : null; };
    $("button", coachEl).addEventListener("click", () => { s.guide = 0; render(); save(); });
    $g("gHow").addEventListener("click", () => { s.guide = 2; render(); if (full.open) full.scrollTop = 0; });
    function coach() {
      const L = G(), k = s.guide ? guideStep() : "", to = guideEl(), out = k && k !== "rules" && k !== "hire" && s.hours < cost(k);
      gameWin.classList.toggle("solo", !$$(".g2__grow li", gameWin).some((x) => !x.hidden)); // nothing to buy yet: no empty column
      coachEl.hidden = !k; $g("gHow").hidden = !!k || space();
      $$(".is-next", gameWin).forEach((b) => { if (b !== to) b.classList.remove("is-next"); }); if (to) to.classList.add("is-next");
      if (!k) { coached = ""; return; }
      putTxt($("p", coachEl), out ? L.coach.wait : fill(L.coach[k], { a: (L.acts[k] || [""])[0] })); putTxt($("button", coachEl), k === "rules" ? L.coach.ok : L.coach.skip);
      if (k === coached) return;
      const first = !coached; coached = k; if (!to || (first && !full.open)) return;
      const box = V ? (full.open ? full : null) : to.closest(".g2__grow,.g2__you"), scr = box && !V && getComputedStyle(box).display === "contents" ? box.parentNode : box; if (!scr) return; // bring the button into sight
      const a = to.getBoundingClientRect(), b = scr.getBoundingClientRect(), top = V ? coachEl.parentNode.getBoundingClientRect().bottom : b.top + 34;
      const d = a.bottom > b.bottom - 12 ? a.bottom - b.bottom + 60 : a.top < top ? a.top - top - 12 : 0; if (d) scr.scrollBy({ top: d, behavior: reduce ? "auto" : "smooth" });
    }
    // the team, page by page. A click on someone opens what you can do for them, over the desk and its neighbour
    const perPage = () => (s.team.agent > 0 ? 6 : 8), pagerEl = $g("gPager");
    let deskPage = 0, sel = 0; // sel: a person's id, "bots" or "layoff"
    const eng = $("#eng"), layEl = $g("gLay"), LAY = [0.1, 0.25, 0.5];
    layEl.addEventListener("click", (e) => { e.stopPropagation(); sel = sel === "layoff" ? 0 : "layoff"; render(); });
    const deskPages = () => Math.max(1, Math.ceil(s.staff.length / perPage()));
    pagerEl.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; const n = deskPages(); deskPage = (deskPage + +b.dataset.d + n) % n; sel = 0; render(); });
    const closeDesk = () => { const id = sel; sel = 0; render(); const b = $(`[data-open="${id}"]`, eng); if (b) b.focus({ preventScroll: true }); };
    officeEl.addEventListener("click", (e) => {
      const o = e.target.closest("[data-open]"), b = e.target.closest("[data-do]");
      if (o) { sel = o.dataset.open === "bots" ? "bots" : +o.dataset.open; render(); const f = $("[data-do]:not(:disabled)", officeEl); if (f) f.focus({ preventScroll: true }); return; }
      if (!b) return;
      const p = byId(sel), k = b.dataset.do;
      if (sel === "bots" && k !== "close") {
        if (s.flags.wild) return;
        if (k === "hold") { s.hold = s.hold ? 0 : 1; say(s.hold ? "held" : "unheld"); } else release(k === "half" ? s.team.agent / 2 : k === "ten" ? 10 : 1);
        if (!s.team.agent) sel = 0; clampS(); render(); return;
      }
      if (sel === "layoff" && k !== "close") { layoff(LAY[+k]); sel = 0; clampS(); render(); return; }
      if (!p || k === "close") return closeDesk();
      if (k === "coach") {
        if (s.hours < coachCost() || (p.k || 0) >= COACH_MAX) return;
        s.hours -= coachCost(); p.k = (p.k || 0) + 1; s.morale += 1; say("coached", { n: p.n, x: Math.round(p.k * COACH * 100) });
      } else if (k === "raise") {
        p.m = (p.m || 1) * 1.25; s.morale += 2; say("e_raiseGive", { n: p.n });
        const q = pickOne(s.staff.filter((x) => x !== p)); if (q && !s.ev && roll(0.4)) openEv("envy", q.id, p.id); // word gets around
      } else { fire(p); say("e_fired", { n: p.n }); sel = 0; }
      clampS(); render();
    });
    officeEl.addEventListener("keydown", (e) => { if (e.key === "Escape" && sel) { e.stopPropagation(); closeDesk(); } });
    document.addEventListener("click", (e) => { if (sel && e.target.isConnected && !officeEl.contains(e.target)) { sel = 0; render(); } });

    // desks: cosmetic progress per visible person, driven by the same productivity
    const desks = new Map();
    let officeKey = "", crewOn = [], workT = 0;
    const slide = (el, k) => { el.style.transform = `translateX(${((clamp(k, 0, 1) - 1) * 100).toFixed(3)}%)`; }, putTxt = (el, v) => { if (el.textContent !== v) el.textContent = v; };
    function moveBars(now) {
      const dt = Math.min(1, (now - workT) / 1000); workT = now;
      for (const { d, bar, el, name } of crewOn) {
        d.p += dt * d.rate;
        if (d.p >= 1) {
          d.p %= 1; if (name) { d.task = Math.floor(Math.random() * 4); putTxt(name, d.tasks[d.task % d.tasks.length] + "…"); }
          if (!reduce) { // the full bar and the flash fade while the next task starts
            bar.parentNode.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: "ease-out", pseudoElement: "::before" });
            if (name) { el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, easing: "ease-out", pseudoElement: "::before" }); name.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" }); }
          }
        }
        slide(bar, d.p);
      }
    }
    function renderOffice(dt) {
      const L = G(), PER = perPage(), pages = deskPages(), bots = s.team.agent;
      deskPage = Math.min(deskPage, pages - 1);
      const shown = s.staff.slice(deskPage * PER, deskPage * PER + PER), who = shown.find((p) => p.id === sel);
      const crew = s.staff.length - s.team.spec; layEl.hidden = crew < 10; layEl.setAttribute("aria-expanded", sel === "layoff");
      if (!who && !(sel === "bots" && bots) && !(sel === "layoff" && crew >= 10)) sel = 0;
      pagerEl.hidden = pages < 2;
      const at = `${deskPage + 1} / ${pages}`; if ($("span", pagerEl).textContent !== at) $("span", pagerEl).textContent = at;
      const key = lang + shown.map((p) => p.id + p.r).join(",") + "|" + pages + "|" + (bots > 0) + "|" + sel + "|" + !!s.flags.wild + !!s.pj.autohr;
      if (key !== officeKey) {
        officeKey = key; crewOn = [];
        const first = bots ? 2 : 1, cell = (i) => `grid-row:${Math.floor(i / 2) + first};grid-column:${(i % 2) + 1}`; // the agents have the first row
        if (!s.staff.length && !bots) officeEl.innerHTML = `<p class="g2__empty">${s.flags.auto ? L.emptyAuto : L.empty}</p>`;
        else {
          officeEl.innerHTML = (bots ? `<div class="desk desk--agent" style="grid-row:1"><span class="desk__av">AI</span><div class="desk__txt"><b class="desk__bots"></b><small>${L.roles.agent[0]}</small><em></em></div><span class="desk__mood">🤖</span><button type="button" class="desk__open" data-open="bots" aria-label="${L.roles.agent[0]}" aria-expanded="${sel === "bots"}"><i aria-hidden="true">⋯</i></button><i class="desk__bar"><b></b></i></div>` : "")
            + shown.map((p, i) => `<div class="desk desk--${p.r}" data-id="${p.id}" style="${cell(i)}"><span class="desk__av">${p.n.slice(0, 2)}</span><div class="desk__txt"><b>${p.n}</b><small>${L.roles[p.r][0]}</small><em></em></div><span class="desk__mood"></span><button type="button" class="desk__open" data-open="${p.id}" aria-label="${p.n}, ${L.roles[p.r][0]}" aria-expanded="${p.id === sel}"><i aria-hidden="true">⋯</i></button><i class="desk__bar"><b></b></i></div>`).join("")
            + (pages > 1 ? Array.from({ length: PER - shown.length }, (_, i) => `<div class="desk desk--none" style="${cell(shown.length + i)}"></div>`).join("") : "") // the last page keeps its height
            + (who ? `<div class="deskmenu" style="grid-row:${Math.floor(shown.indexOf(who) / 2) + first}"><div role="group" aria-label="${who.n}"><p><b>${who.n}</b><span></span></p><button type="button" class="deskmenu__x" data-do="close" aria-label="${L.desk.close}">✕</button><div class="deskmenu__b">${["coach", "raise", "fire"].map((k) => `<button type="button" data-do="${k}" title="${L.desk[k + "Tip"]}"><b>${L.desk[k]}</b><small></small></button>`).join("")}</div></div></div>` : "")
            + (sel === "bots" || sel === "layoff" ? `<div class="deskmenu" style="grid-row:${sel === "bots" && shown.length ? 2 : 1}"><div role="group" aria-label="${sel === "bots" ? L.roles.agent[0] : L.desk.layoff}"><p><b>${sel === "bots" ? (s.flags.wild ? L.desk.wild : L.desk.release) : L.desk.layoffH}</b></p><button type="button" class="deskmenu__x" data-do="close" aria-label="${L.desk.close}">✕</button>${sel === "bots" && s.flags.wild ? "" : `<div class="deskmenu__b"${sel === "bots" && s.pj.autohr ? ' style="--n:4"' : ""}>${(sel === "bots" ? ["one", "ten", "half"].concat(s.pj.autohr ? ["hold"] : []) : [0, 1, 2]).map((k) => `<button type="button" data-do="${k}"><b></b><small></small></button>`).join("")}</div>`}</div></div>` : "");
        }
      }
      if (bots) {
        const el = $(".desk--agent", officeEl);
        if (el) {
          let d = desks.get("bots"); if (!d) { d = { p: 0 }; desks.set("bots", d); }
          d.rate = Math.min(botProd() * 0.8, 1.5); if (!crewOn.some((x) => x.d === d)) crewOn.push({ d, el, bar: $(".desk__bar b", el) }); // faster than this the eye only sees flicker
          botsN(); const pw = v("might", might()), em = pw < 2 ? L.agentsDesk : fill(L.agentsPow, { n: big(Math.floor(pw)) }), emEl = $("em", el); if (emEl.textContent !== em) emEl.textContent = em;
        }
      }
      if (sel === "bots" || sel === "layoff") $$(".deskmenu__b button", officeEl).forEach((b) => {
        const k = b.dataset.do, w = (q, v) => { const x = $(q, b); if (x.textContent !== v) x.textContent = v; };
        if (sel === "layoff") { const y = layCost(LAY[+k]); w("b", LAY[+k] * 100 + "%"); w("small", `${fill(L.desk.people, { n: y.n })}\n${money(y.c)}`); }
        else if (k === "hold") { w("b", s.hold ? L.desk.unhold : L.desk.hold); w("small", L.desk.holdT); }
        else { w("b", k === "one" ? "−1" : k === "ten" ? "−10" : "−50%"); w("small", L.desk.agents); b.disabled = k === "ten" && bots < 10; }
      });
      if (who) {
        const m = $(".deskmenu", officeEl), put = (el, v) => { if (el.textContent !== v) el.textContent = v; }, done = (who.k || 0) >= COACH_MAX;
        put($("p span", m), `${money(sal(who))}${L.salary}`);
        const c = $('[data-do="coach"]', m); c.disabled = done || s.hours < coachCost();
        put($("small", c), done ? L.desk.max : hrs(coachCost())); put($('[data-do="raise"] small', m), `+${money(sal(who) * 0.25)}/s`); put($('[data-do="fire"] small', m), money(severance(who)));
      }
      const pr = prod(), base = s.morale - s.fear / 2;
      shown.forEach((p) => {
        const el = $(`.desk[data-id="${p.id}"]`, officeEl); if (!el) return;
        let d = desks.get(p.id);
        if (!d) { d = { p: Math.random(), task: Math.floor(Math.random() * 4) }; desks.set(p.id, d); }
        d.rate = Math.min((pr * (1 + (p.k || 0) * COACH)) / ROLES[p.r].dur, 1.5);
        if (!crewOn.some((x) => x.d === d)) crewOn.push({ d, el, bar: $(".desk__bar b", el), name: $("em", el) });
        const tasks = d.tasks = L.tasks[p.r], mv = base + ((p.m || 1) - 1) * 40;
        putTxt($("em", el), tasks[d.task % tasks.length] + "…");
        putTxt($(".desk__mood", el), mv > 75 ? "😄" : mv > 55 ? "🙂" : mv > 35 ? "😐" : mv > 18 ? "😟" : "😫");
      });
    }
    // the game ticks five times a second and the screen draws sixty: numbers travel from one tick to the next instead of jumping
    const seen = new Map(), GLIDE = 240;
    function v(k, x) {
      const now = performance.now(); let o = seen.get(k);
      if (!o || !isFinite(x) || !isFinite(o.b)) { o = { a: x, b: x, t: now }; seen.set(k, o); return x; }
      const at = () => { const p = Math.min(1, (now - o.t) / GLIDE); return p >= 1 ? o.b : o.a + (o.b - o.a) * p; };
      if (x !== o.b) { o.a = at(); o.b = x; o.t = now; }
      return at();
    }
    const botsN = () => { const el = $(".desk__bots", officeEl), n = "×" + big(v("bots", s.team.agent)); if (el && el.textContent !== n) el.textContent = n; };
    function nums() {
      const L = G(), rev = revenue(), sp = space();
      const set = (id, v) => { const el = $g(id); if (el.textContent !== v) el.textContent = v; };
      set("gCash", money(v("cash", s.cash))); $g("gCash").classList.toggle("bad", s.cash < 0);
      set("gRev", money(v("net", rev - payroll())) + "/s"); $g("gRev").classList.toggle("bad", rev < payroll());
      set("gCustL", sp ? L.crafts[s.realm] : L.stats.cust); set("gCust", big(Math.floor(v("cust" + s.realm, sp ? Math.max(0, s.aic - s.base) / craft() : s.cust + s.aic))));
      const share = v("share" + (s.pj.a2a ? "r" + s.realm : s.phase), sp ? s.aic / ATAM[s.realm] : s.pj.a2a ? world() : s.cust / TAM[s.phase]);
      set("gShareL", sp ? L.occupied[s.realm] : s.pj.a2a ? L.realms[s.realm] : L.homes[s.home][s.phase]); set("gShare", s.pj.a2a && share < 0.0001 ? "<0.01%" : `${(share * 100).toFixed(share < 0.1 ? 2 : share < 0.9995 ? 1 : 0)}%`);
      const hh = v("hours", s.hours); set("gHours", `${hh.toFixed(1)} / ${hoursCap().toFixed(0)}h`);
      slide($g("gHoursBar"), hh / hoursCap());
      const both = s.pj.a2a && !sp, trust = sp ? s.atrust : s.trust; // on Earth, people and AIs side by side
      set("gTrustL", sp ? L.stats.atrust : both ? L.stats.both : L.stats.trust); set("gTrust", Math.round(v(sp ? "atrust" : "trust", trust)) + "%" + (both ? ` / ${Math.round(v("atrust", s.atrust))}%` : "")); $g("gTrust").classList.toggle("bad", trust < 35);
      set("gMorale", Math.round(v("morale", s.morale)) + "%"); $g("gMorale").classList.toggle("bad", s.morale < 40);
      set("gDay", String(Math.floor(s.day / DAY) + 1));
      const F = L.funnel, fun = [["leads", s.leads], ["hot", s.hot], ["meet", s.meet], ["opps", s.opps], ["stale", s.stale], ["inv", s.inv], ["conns", s.stat.accepted], ["partners", s.partners], ["spots", s.spots]].filter(([k, n]) => (sp ? n >= 1 && (k === "conns" || k === "inv" || k === "spots") : n >= 1 || k === "leads" || k === "meet")).map(([k, n]) => `${F[k]} ${big(Math.floor(v(k, n)))}`);
      fun.push(`${F.ai} ${big(Math.floor(v("ai", s.ai)))}`);
      if (s.fear >= 1 && s.staff.length) fun.push(`${F.fear} ${Math.round(v("fear", s.fear))}%`);
      BOOSTS.forEach((k) => { if (s.boost[k] > 1) fun.push(`${F["b_" + k]} ×${big(s.boost[k])}`); });
      facts("gFunnel", fun);
      set("gToast", toastMsg);
      const hl = s.heat < 2 ? 0 : s.heat <= 3 ? 1 : 2;
      const lo = { y: big(Math.floor(v("fol", s.fol))), c: big(Math.floor(v("cfol", s.cfol))), e: engage().toFixed(1), i: big(Math.floor(v("inb", s.inb))), h: L.liHeat[hl] };
      facts("gLi", s.fol + s.cfol + s.inb >= 1 || hl ? L.li.filter((x, i) => !sp || i % 2 === 0).map((x) => fill(x, lo)) : []); // no company page or inbound leads in space
      $g("gLi").classList.toggle("bad", hl === 2);
      const qEl2 = $g("gQueue"); qEl2.hidden = s.queue < 1;
      if (s.queue >= 1) {
        set("gQueueTxt", fill(L.queue.txt, { n: big(Math.ceil(v("queue", s.queue))) }));
        const qa = $('[data-q="answer"]', qEl2), qb = $('[data-q="archive"]', qEl2);
        putTxt(qa, fill(L.queue.answer, { x: hrs(speed()) })); qa.disabled = s.hours < speed(); putTxt(qb, L.queue.archive);
      }
      const q = s.quota, qEl = $g("gQuota");
      qEl.hidden = !q;
      if (q) {
        set("gQuotaTxt", fill(L.quota, { r: L.rounds[q.round], c: money(v("rev", rev)), t: money(q.target), d: Math.max(0, Math.ceil((q.start + q.dur - s.day) / DAY)) }));
        $g("gQuotaBar").style.clipPath = `inset(0 ${((1 - clamp((v("rev", rev) - q.from) / Math.max(1, q.target - q.from), 0, 1)) * 100).toFixed(3)}% 0 0 round 4px)`;
        $g("gQuotaBar").parentNode.style.setProperty("--t", (clamp(v("qday" + q.start, s.day - q.start) / q.dur, 0, 1) * 100).toFixed(3) + "%");
      }
      if (s.ev && s.ev.k !== "boost" && s.ev.k !== "home") slide($(".g2__evtime b", evEl), v("ttl" + s.ev.k + s.ev.id + s.ev.id2, s.ev.ttl) / EV_TTL);
      botsN();
      const war = $g("gWar"), rv = sp && s.riv && s.riv.length ? s.riv : []; war.hidden = !rv.length;
      if (rv.length) {
        const key = lang + rv.map((r) => r.k).join(); if (war.dataset.k !== key) { war.dataset.k = key; war.innerHTML = '<i><b class="me" style="z-index:9"></b>' + rv.map((r, i) => '<b class="rv' + r.k + '" style="z-index:' + (8 - i) + '"></b>').join("") + "</i><p>" + rv.map((r) => '<span class="rv' + r.k + '">' + L.rivals[r.k] + " <em></em></span>").join("") + "</p>"; }
        const bs = war.querySelectorAll("b"), es = war.querySelectorAll("em"); let edge = share; slide(bs[0], edge);
        rv.forEach((r, i) => { const a = v("rv" + s.realm + r.k, r.a), t = (a * 100).toFixed(1) + "%" + (r.t > s.day ? " " + L.truce : ""); slide(bs[i + 1], edge += a); if (es[i].textContent !== t) es[i].textContent = t; });
      }
    }
    function render(dt = 0) {
      const L = G(), rev = revenue(), sp = space();
      nums();
      // the situation card
      const e = s.ev;
      evEl.hidden = !e;
      if (e) {
        const p = byId(e.id), m = byId(e.id2), o = { v: L.rivals[e.id2 - 1] || "", n: p ? p.n : "", m: m ? m.n : "", r: p ? L.roles[p.r][0] : "" };
        const key = lang + e.k + e.id + "|" + e.id2;
        if (key !== evKey) {
          evKey = key;
          evEl.classList.toggle("is-boost", e.k === "boost" || e.k === "home"); evEl.classList.toggle("is-home", e.k === "home");
          if (e.k === "boost") o.a = aiStart(s.boost.ai + BOOST[e.end]);
          $("p", evEl).textContent = fill(e.k === "boost" ? L.ev["boost_" + e.end] : L.ev[e.k], o);
          $(".g2__evbtns", evEl).innerHTML = EV_OPTS[e.k].map((k, i) => {
            if (e.k === "boost" && s.boost[k]) o.b = big(s.boost[k] + BOOST[e.end]); // what you will have, not what you add
            const x = evPrice(e, k), t = e.k === "home" ? L.homes[k][0] : L.evOpt[e.k][i];
            return `<button type="button" data-e="${i}">${fill(x && !t.includes("{x}") ? t + " ({x})" : t, Object.assign({}, o, { x }))}</button>`;
          }).join("");
        }
        $$("[data-e]", evEl).forEach((b) => { const c = evCost(e, EV_OPTS[e.k][+b.dataset.e]); b.disabled = (c.h && s.hours < c.h) || (c.c && s.cash < c.c); });
        $(".g2__evtime", evEl).hidden = e.k === "boost" || e.k === "home";
      }
      $$("[data-a]", actsEl).forEach((b) => {
        const a = b.dataset.a, [name, desc] = L.acts[a];
        const gone = (a !== "tune" && sp !== SPACE_ACTS.includes(a)) || (a === "tune" && s.flags.self) || ((a === "strike" || a === "shield") && !(s.riv && s.riv.length)) || (a === "aipost" && s.pj.adv) || (a === "deal" && !s.flags.opp1) || (a === "revive" && !s.flags.stale1) || (PARTNER_ACTS.includes(a) && !s.flags.pp);
        b.hidden = gone; if (gone) return;
        const c = cost(a), cc = a === "tune" ? tuneCash() : 0;
        $("b", b).textContent = a === "launch" ? L.launches[s.realm] || name : name; b.title = desc; $("small", b).textContent = hrs(c) + (cc ? " + " + money(cc) : "");
        b.disabled = s.hours < c || (cc && s.cash < cc) || (a === "follow" && s.leads < 1 && s.hot < 1) || (a === "pitch" && s.meet < 1) || (a === "settle" && s.spots < 1) || (a === "refuel" && s.fuel > s.day) || (a === "shield" && s.shield > s.day) || (a === "strike" && !top()) || (a === "deal" && s.opps < 1) || (a === "revive" && s.stale < 1) || ((a === "pengage" || a === "pmanage") && s.partners < 1);
        b.classList.toggle("warn", a === "aipost" && s.ai < 3);
      });
      // projects: they appear once their condition is met and vanish once bought
      const pjs = PROJ.filter((x) => !s.pj[x.id] && x.show(s) && !(sp && ["crm", "script", "cases", "annual", "partner", "inbox"].includes(x.id))), pk = lang + pjs.map((x) => x.id).join(",");
      if (pk !== pjKey) {
        pjKey = pk;
        pjEl.innerHTML = pjs.map((x) => `<li><div><b>${L.proj[x.id][0]}</b><small>${L.proj[x.id][1]}</small></div><button type="button" data-p="${x.id}">${hrs(x.h * speed())}${x.c ? " + " + money(x.c) : ""}</button></li>`).join("");
        $g("gProjH").hidden = !pjs.length;
      }
      pjs.forEach((x) => { const b = $(`[data-p="${x.id}"]`, pjEl); if (b) b.disabled = s.hours < x.h * speed() || (x.c && s.cash < x.c); });
      ROLE_IDS.forEach((r) => {
        const li = $(`[data-r="${r}"]`, hireEl);
        const retired = r === "agent" ? s.flags.wild : r === "spec" ? !!s.flags.learn : replacing();
        const on = !retired && !(sp && r !== "spec" && r !== "agent") && (ROLES[r].show(s) || (r !== "agent" && s.team[r] > 0));
        li.hidden = !on; if (!on) return;
        const [name, desc] = L.roles[r], f = fee(r);
        $("b", li).textContent = name; $(".eng__n", li).textContent = "×" + big(s.team[r]);
        li.title = desc; $("small", li).textContent = money(ROLES[r].sal) + (r === "agent" ? L.compute : L.salary);
        const b = $("button", li); b.textContent = `${r === "agent" ? L.deploy : L.hireBtn} ${money(f)}`; b.disabled = s.cash < f;
      });
      $g("gHireH").textContent = s.pj.autohr ? L.hireAuto : L.hire; $g("gHireH").hidden = !$("li:not([hidden])", hireEl); // no title over an empty list
      $g("gCtaAi").hidden = s.ai < 10; // once tuning the AI has clearly paid off
      $g("gCta").hidden = !(s.pj.partner || s.phase >= 1 || s.cust >= 60);
      const items = [];
      if (s.realm < 1 && s.phase < 3 && s.cust >= TAM[s.phase] * 0.4) items.push({ id: "market", name: fill(L.comp.market, { m: L.homes[s.home][s.phase + 1] }), desc: s.partners >= 1 ? L.comp.marketP : L.comp.marketD, h: MARKET_H, cost: marketCost() });
      grow();
      if (s.realm < 1 && s.round < 4 && !s.quota && !s.flags.ipo && s.cust >= 10) {
        const rd = roundNow(), amt = raiseAmt(rd), ready = raiseReady();
        if (s.cash < amt) items.push({ id: "raise", name: fill(L.comp.raise, { r: L.rounds[rd] }), desc: ready ? fill(L.comp.raiseD, { x: money(amt) }) : fill(L.comp.raiseNeed, { c: big(ROUNDS[rd].cust), r: money(ROUNDS[rd].rev) }), h: RAISE_H, cost: 0, no: !ready }); // with more cash than they offer, nobody needs investors
      }
      if (s.size >= 4 && s.phase >= 3 && !s.quota && rev >= 40000) s.flags.big = 1; // big enough for the stock market, or for a buyer
      if (s.realm < 1 && s.flags.big && !s.flags.ipo) items.push({ id: "ipo", name: L.comp.ipo, desc: L.comp.ipoD, cost: 0 });
      if (s.pj.a2a && s.realm < ATAM.length - 1 && s.aic >= ATAM[s.realm] * 0.4) items.push({ id: "realm", name: fill(L.comp.market, { m: L.realms[s.realm + 1] }), desc: sp ? L.comp.spaceD : L.comp.realmD, cost: REALM_COST[s.realm] });
      if (s.flags.universe) items.push({ id: "universe", name: L.comp.universe, desc: fill(L.comp.universeD, { b: BOOST.universe }), cost: 0 });
      if (s.flags.big && !s.flags.universe) items.push({ id: "sell", name: L.comp.sell, desc: fill(L.comp.sellD, { b: BOOST.sell }), cost: 0 });
      else if (s.size >= 1 && !s.flags.universe) items.push({ id: "leave", name: L.comp.leave, desc: L.comp.leaveD, cost: 0 });
      const key = lang + items.map((x) => x.id + x.name + x.desc + x.cost).join("|");
      if (key !== coKey) {
        coKey = key;
        coEl.innerHTML = items.length ? items.map((x) => `<li><div><b>${x.name}</b><small>${x.desc}</small></div><button type="button" data-c="${x.id}">${price(x.h, x.cost) || L.comp.go}</button></li>`).join("") : "";
        $g("gCoH").hidden = !items.length;
      }
      items.forEach((x) => { const b = $(`[data-c="${x.id}"]`, coEl); if (b) b.disabled = !!x.no || s.hours < (x.h || 0) || s.cash < x.cost; }); // grey until you can really do it
      if (logDirty) {
        logDirty = false;
        logEl.innerHTML = s.log.slice(-6).reverse().map((en) => {
          const o = Object.assign({}, en.o || {});
          if ((en.k === "hire" || en.k === "aiHire") && o.r) o.r = L.roles[o.r][0];
          if (en.k === "raise") o.r = L.rounds[o.rd];
          if (typeof o.v === "number") o.v = L.rivals[o.v];
          if (en.k === "market" || en.k === "home") o.m = L.homes[o.h || "br"][o.p || 0];
          return `<li>${fill(L.log[en.k] || "", o)}</li>`;
        }).join("");
      }
      renderOffice(dt); coach();
    }
    function labels() {
      const L = G();
      [["gCashL", "cash"], ["gRevL", "rev"], ["gCustL", "cust"], ["gHoursL", "hours"], ["gTrustL", "trust"], ["gMoraleL", "morale"], ["gDayL", "day"]].forEach(([id, k]) => { $g(id).textContent = L.stats[k]; });
      $g("gYouH").textContent = L.you; $g("gProjH").textContent = L.projH; $g("gCoH").textContent = L.co; $g("gOfficeH").textContent = L.office; layEl.textContent = L.desk.layoff; $$("button", pagerEl).forEach((b, i) => { b.setAttribute("aria-label", i ? L.desk.next : L.desk.prev); });
      $g("gSaved").textContent = L.saved; $g("gReset").textContent = L.reset; $g("gHow").textContent = L.coach.how; $g("gCtaA").textContent = L.cta; $g("gCtaAiA").textContent = L.ctaAi; $g("gCtaAiA").href = "https://metrixonegroup.com/?lang=" + lang;
      coKey = pjKey = evKey = officeKey = ""; logDirty = true; render();
    }
    function save() { s.t = Date.now(); store.set(KEY, JSON.stringify(s)); }
    onLang.push(labels);
    if (s.realm >= 1 && !s.riv && !s.flags.universe) meet(); // games that reached space before the rivals existed
    milestones();
    const gameSeen = watch($("#eng"));
    let last = performance.now();
    setInterval(() => {
      const now = performance.now(); let dt = Math.min(7200, (now - last) / 1000); last = now;
      const vis = dt;
      while (dt > 1) { step(1); dt -= 1; }
      step(dt); events(Math.min(vis, 1)); milestones(); if (gameSeen() !== false) render(Math.min(vis, 1));
    }, 200);
    (function draw() { if (gameSeen() !== false) { nums(); moveBars(performance.now()); } requestAnimationFrame(draw); })();
    setInterval(save, 5000);
    addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
  })();

  // a dialog grows out of the button that opened it
  const growFrom = (dlg, el) => { const r = el && el !== document.body && el.getBoundingClientRect(); dlg.style.transformOrigin = r && r.width ? `${Math.round(r.left + r.width / 2 - dlg.offsetLeft)}px ${Math.round(r.top + r.height / 2 - dlg.offsetTop)}px` : ""; };

  /* ---------------- side projects, standing whole on the bottom edge of the last section ---------------- */
  const APPS = [["metrixai", "Metrix One AI", "https://ai.metrixonegroup.com/escritorio/?passeio"], ["viauto", "Viautomática", "https://viautomatica.metrixonegroup.com/"], ["mensal", "Mensal Pet", "https://mensalpet.metrixonegroup.com/"], ["askterms", "AskTerms", "https://askterms.metrixonegroup.com/demo"], ["fonu", "Fonu", "https://fonu.metrixonegroup.com/"], ["seller", "SellerMargin", "https://sellermargin.metrixonegroup.com/"], ["partner", "PartnerPilot", "https://partnerpilot.metrixonegroup.com/"], ["legado", "Legado", "https://legado.metrixonegroup.com/"], ["starcraft", "Better StarCraft Remastered", "https://github.com/rpradocamargo/better-starcraft-remastered"], ["sc2", "SC2 Optimizer", "https://apps.microsoft.com/detail/9PCBL6F3K6W6"], ["redragon", "Better Redragon King Pro 4K", "https://apps.microsoft.com/detail/9PJXPV4TKCRQ"], ["taskbar", "Taskbar Calendar", "https://rpcamargo.com/taskbar-calendar/"]], pic = (f) => `/apps/${f}.webp?v=2`; // raise v when a picture changes
  (() => {
    const box = $("#peek"), dlg = $("#app"); let at = 0;
    box.innerHTML = APPS.map(([id, name], i) => `<button type="button" data-app="${i}" title="${name}" aria-label="${name}" aria-haspopup="dialog"><img src="${pic(id)}" alt="" width="72" height="72" loading="lazy" draggable="false"></button>`).join("");
    const shotOf = (i) => { const im = new Image(); im.src = pic(APPS[(i + APPS.length) % APPS.length][0] + "-shot"); return im; };
    const BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
    const show = (i, dir) => { // name, text and link change at once; only the picture waits for its file, on a plain ground
      const n = at = (i + APPS.length) % APPS.length, [id, name, url] = APPS[n], shot = $("#appShot"), txt = $("#appTxt"), im = shotOf(n);
      const move = (el) => { if (dir && !reduce) el.animate([{ opacity: 0, transform: `translateX(${dir * 28}px)` }, { opacity: 1, transform: "none" }], { duration: 340, easing: "cubic-bezier(.16,1,.3,1)" }); };
      $("#appIcon").src = pic(id); $("#appH").textContent = name; txt.textContent = t("apps")[id]; $("#appOpen").href = url; move(txt);
      const wait = setTimeout(() => { if (at === n) shot.src = BLANK; }, 60);
      im.decode().catch(() => {}).then(() => { clearTimeout(wait); if (at === n) { shot.src = im.src; move(shot); } });
      shotOf(n + 1); shotOf(n - 1);
    };
    box.addEventListener("click", (e) => { const b = e.target.closest("[data-app]"); if (b) { show(+b.dataset.app); dlg.showModal(); growFrom(dlg, b); $("#appOpen").focus({ preventScroll: true }); } });
    $("#appPrev").addEventListener("click", () => show(at - 1, -1)); $("#appNext").addEventListener("click", () => show(at + 1, 1));
    $("#appClose").addEventListener("click", () => dlg.close());
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") show(at - 1, -1); else if (e.key === "ArrowRight") show(at + 1, 1); else return; e.preventDefault(); e.stopPropagation(); });
  })();

  /* ---------------- names of the icons ----------------
     The first one waits a moment, the next ones show at once. The accessible name stays in aria-label. */
  (() => {
    const tip = document.body.appendChild(Object.assign(document.createElement("div"), { className: "tip", ariaHidden: "true" }));
    const els = $$(".social a, .peek button"); let timer = 0, at = null, left = 0, tabbed = false;
    els.forEach((el) => { el.dataset.tip = el.title; el.removeAttribute("title"); });
    const show = (el) => {
      tip.textContent = el.dataset.tip;
      const r = el.getBoundingClientRect(), box = el.closest(".peek"), top = !box ? r.bottom + 8 : (V ? r.top : box.getBoundingClientRect().bottom - 92) - tip.offsetHeight - 8; // under the social icons, clear of the buttons. A peeking icon is still on its way up
      tip.style.transform = `translate(${Math.round(clamp(r.left + r.width / 2 - tip.offsetWidth / 2, 8, innerWidth - tip.offsetWidth - 8))}px,${Math.round(top)}px)`;
      tip.classList.add("is-on");
    };
    const hide = () => { clearTimeout(timer); if (tip.classList.contains("is-on")) left = performance.now(); at = null; tip.classList.remove("is-on"); };
    els.forEach((el) => {
      el.addEventListener("pointerenter", (e) => { if (e.pointerType !== "mouse") return; clearTimeout(timer); at = el; const now = performance.now() - left < 300; timer = setTimeout(() => { if (at === el) show(el); }, now ? 0 : 220); });
      el.addEventListener("pointerleave", hide); el.addEventListener("pointerdown", hide);
      el.addEventListener("focus", () => { if (tabbed && el.matches(":focus-visible")) show(el); }); el.addEventListener("blur", hide);
    });
    // only Tab brings a name up: focus that comes back from a closed dialog does not. Escape puts it away
    addEventListener("keydown", (e) => { tabbed = e.key === "Tab"; if (e.key === "Escape") hide(); }, true);
    addEventListener("pointerdown", () => { tabbed = false; }, true);
    track.addEventListener("scroll", hide, { passive: true });
  })();

  /* ---------------- terminal ---------------- */
  (() => {
    const term = $("#term"), out = $("#termOut"), form = $("#termForm"), input = $("#termInput"), opener = $("#termOpen");
    let lastFocus = null; const hist = []; let hi = 0;
    const print = (s, cls) => { const d = document.createElement("div"); if (cls) d.className = cls; d.innerHTML = s; out.appendChild(d); out.scrollTop = out.scrollHeight; };
    const sections = { hello: "hello", now: "now", agent: "agent", slop: "slop", ai: "slop", records: "records", path: "path", career: "path", brands: "brands", method: "method", metrix: "metrix", offline: "offline", music: "offline", play: "play", game: "play", contact: "contact" };
    const esc = (v) => v.replace(/[<>&]/g, (m) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[m]));
    const cmds = {
      help: () => print(t("term.helpHead") + "\n" + t("term.help").filter(([c]) => !V || !/^(play|music)/.test(c)).map(([c, d]) => `  <span class="c">${esc(c.padEnd(17))}</span>${V ? d.replace("music, ", "") : d}`).join("\n")),
      whoami: () => print(t("term.whoami")),
      now: () => print(t("term.now")),
      records: () => { const r = t("term.records"); print(["2×", "US$1.4M+", "B2W, AT&T", "US$250K", "US$12.13M"].map((k, i) => `<span class="g">${k}</span>  ${r[i]}`).join("\n")); },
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
      projects: () => print(APPS.map(([id, name, url]) => `<a href="${url}" target="_blank" rel="noopener">${name}</a>`).join("\n")),
      clear: () => { out.innerHTML = ""; },
      exit: () => close(),
      hire: () => print(t("term.hire")),
      sudo: (a) => { if (/hire/.test(a)) { print(t("term.sudoOk"), "g"); setTimeout(() => { close(); goTo($("#contact")); }, 600); } else print(t("term.sudoNo"), "d"); },
      ls: () => print("slop/  play/  now/  agent/  records/  path/  brands/  method/  metrix/  offline/  contact/".replace(V ? "offline/  " : "", "")),
      goto: (a) => { const id = sections[(a || "").trim().toLowerCase()]; if (!id || !$("#" + id).offsetWidth) return print(t("term.unknown"), "d"); close(); goTo($("#" + id)); },
      slop: () => print(esc(slopParts().map((p) => p[0]).join("")), "d"),
      lang: (a) => { const l = (a || "").trim().toLowerCase().slice(0, 2); if (!LANGS.includes(l)) return print(t("term.langBad"), "d"); applyLang(l, true); print(t("term.lang"), "g"); },
      game: () => { print(t("term.game"), "g"); setTimeout(() => { close(); goTo($("#play")); playFull(); }, 300); },
    };
    cmds.cd = cmds.goto; cmds.cv = cmds.records; cmds.music = cmds.play;
    function open() {
      lastFocus = document.activeElement; term.hidden = false;
      if (!out.childElementCount) print(`${t("term.boot")}`, "d");
      input.focus();
    }
    function close() { term.hidden = true; (lastFocus || opener).focus({ preventScroll: true }); }
    opener.addEventListener("click", open);
    $("#termClose").addEventListener("click", close);
    addEventListener("keydown", (e) => {
      const t = e.target;
      if (e.key === "/" && !e.defaultPrevented && term.hidden && !$("dialog[open]") && !(t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA"))) { e.preventDefault(); open(); }
      else if (e.key === "Escape" && !term.hidden) close();
      else if (!term.hidden && e.key === "Tab") { e.preventDefault(); const f = [input, $("#termClose")]; f[(f.indexOf(document.activeElement) + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); }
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
      // a section name on its own works too
      fn ? fn(rest.join(" ")) : sections[c0.toLowerCase()] ? cmds.goto(c0) : print(t("term.notfound").replace("{x}", esc(c0)), "d");
    });
  })();
  /* ---------------- contact form (POST /api/contact, sent by the Worker through Resend) ---------------- */
  (() => {
    const dlg = $("#mail"), form = $("#mailForm"), done = $("#mailDone"), send = $("#mailSend"), status = $("#mailStatus");
    if (!dlg || !form || typeof dlg.showModal !== "function") return;
    const f = { name: $("#mName"), email: $("#mEmail"), message: $("#mMsg") };
    const err = { name: $("#mNameE"), email: $("#mEmailE"), message: $("#mMsgE") };
    const EMAIL_RE = /^[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[a-z]{2,}$/i;
    let opener = null, openedAt = 0, sending = false;
    const topic = () => (form.querySelector("input[name=topic]:checked") || {}).value || "hi";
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
      openedAt = Date.now(); if (!dlg.open) { dlg.showModal(); growFrom(dlg, opener); } f.name.focus();
    }
    function close() { dlg.close(); }
    dlg.addEventListener("close", () => { const o = opener && opener.isConnected && opener.offsetParent ? opener : $("#mailOpen"); o && o.focus({ preventScroll: true }); });
    dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });
    document.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest("[data-mail-open], #mailOpen"); if (a) open(e); const c = e.target.closest && e.target.closest("[data-mail-close]"); if (c) close(); });
    Object.keys(f).forEach((k) => f[k].addEventListener("blur", () => { if (f[k].value.trim() || f[k].getAttribute("aria-invalid") === "true") check(k); }));
    $("#mailAgain").addEventListener("click", () => { form.reset(); Object.keys(f).forEach((k) => setErr(k, "")); open(); });
    onLang.push(() => { Object.keys(f).forEach((k) => { if (f[k].getAttribute("aria-invalid") === "true") check(k); }); });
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
          body: JSON.stringify({ name: f.name.value.trim(), email, message: f.message.value.trim(), topic: topic(), lang, website: $("#mWeb").value, elapsed: Date.now() - openedAt }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) {
          $("#mailOkH").textContent = t("mail.okH");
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
  // the web font changes every width: set the headings, the strip and the stops again
  if (document.fonts && document.fonts.ready) {
    const again = () => { setLines(); lockBoard(); if (!V) sizeClips(); anchor(); onScroll(); };
    document.fonts.ready.then(again);
    if (document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", again);
  }
})();
