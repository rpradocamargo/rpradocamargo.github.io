(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const track = $("#track");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const coarse = matchMedia("(pointer: coarse)").matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------------- timeline data ---------------- */
  const roles = [
    ["2006", "C&A Brasil", "Senior Consultant", "Redesigned product placement and in-store flow at the Shopping Center Norte store.", "São Paulo"],
    ["2011", "Econfig", "Founder", "A tech news portal often called the Brazilian TechCrunch, plus a digital studio that also made music.", "Brazil"],
    ["2015", "Socialbakers / Emplifi", "Strategic AE & Global Mentor", "World's best BDR 2016 and 2017. US$1.4M+ TCV in Brazil, 95% outbound.", "Prague"],
    ["2015", "Metrix One", "Founder", "Helps international tech companies enter and grow in Brazil and Latin America.", "São Paulo · now"],
    ["2018", "Bornlogic", "Sales Strategist", "US$800K+ ACV pipeline in four months. Built the sales methodology with the CEO.", "São Paulo"],
    ["2019", "Mkt Virtual", "SDR Team Lead", "Built an SDR team for Grupo Santillana: 80+ opportunities a month.", "São Paulo"],
    ["2019", "Buzzmonitor", "Senior Enterprise Consultant", "Won B2W against Sprinklr. Closed Weleda, Mercadão dos Óculos and Univates.", "São Paulo"],
    ["2020", "Hondana", "Senior Enterprise Strategist", "Pipeline with Itaú, Claro, TIM and 50+ of Brazil's top 100 companies.", "São Paulo"],
    ["2020", "Polis Consulting", "Head of Marketing & International Sales", "Sold Brandwatch and Hootsuite programs to Avon, Globo and Itaú.", "Switzerland"],
    ["2021", "Respeecher", "Partnership Development LatAm", "Brought AI voice to Disney, Globo and the Ayrton Senna Institute.", "São Paulo"],
    ["2021", "BitForex", "Intl. BD & Partnerships Manager", "KOL partnerships and localization from Russian and Mandarin.", "Hong Kong"],
    ["2022", "Konnect Insights", "Lead, Strategic Partnerships LATAM", "Opened Latin America for an AI omnichannel CX platform.", "São Paulo"],
    ["2025", "LATOKEN", "AI Sales Automation Consultant", "AI outreach on five channels: US$250K+ pipeline in month one.", "Singapore"],
    ["2025", "Konnect Insights", "Head of Strategic Alliances & GTM", "Americas and Iberia. Salesforce, Genesys, Avaya, Bright Pattern.", "Global · now"],
    ["2025", "IBPAD", "Sales Structure & CRM Advisor", "Rebuilt the commercial structure with HubSpot workflows.", "Brasília"],
    ["2025", "Sonic Minds", "Advisor", "International BD for a Danish sonic branding company.", "Denmark"],
  ];
  const tl = $("#timeline");
  tl.innerHTML = roles.map(([y, co, ro, tx, pl]) => {
    const now = /now/.test(pl);
    return `<li><div class="tl__card"><p class="tl__co">${co}</p><p class="tl__ro">${ro}</p><p class="tl__tx">${tx}</p><p class="tl__pl">${pl}</p></div><i class="tl__stem"></i><i class="tl__node${now ? " now" : ""}"></i><span class="tl__yr">${y}</span></li>`;
  }).join("");

  /* ---------------- horizontal scroll engine ---------------- */
  let target = 0, cur = 0, raf = 0, animating = false;
  const maxX = () => track.scrollWidth - track.clientWidth;
  function step() {
    cur += (target - cur) * (reduce ? 1 : 0.11);
    if (Math.abs(target - cur) < 0.4) cur = target;
    track.scrollLeft = cur;
    if (cur !== target) raf = requestAnimationFrame(step);
    else { raf = 0; animating = false; }
  }
  function go(x) {
    target = clamp(x, 0, maxX());
    if (!animating) cur = track.scrollLeft;
    animating = true;
    if (!raf) raf = requestAnimationFrame(step);
  }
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
    if (e.ctrlKey) return;
    const unit = e.deltaMode === 1 ? 36 : e.deltaMode === 2 ? innerWidth : 1;
    const horiz = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    const d = (horiz ? e.deltaX : e.deltaY) * unit;
    if (!horiz && canScrollY(e.target, e.deltaY)) return;
    e.preventDefault();
    go((animating ? target : track.scrollLeft) + d * (horiz ? 1 : 1.15));
  }, { passive: false });
  track.addEventListener("scroll", () => { if (!animating) { cur = target = track.scrollLeft; } onScroll(); }, { passive: true });
  // touch / drag interrupts smoothing
  track.addEventListener("pointerdown", () => { if (animating) { cancelAnimationFrame(raf); raf = 0; animating = false; } }, { passive: true });

  const panels = $$(".panel");
  const panelX = (p) => p.offsetLeft;
  addEventListener("keydown", (e) => {
    if (!$("#term").hidden) return;
    const t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    if (t && t.getAttribute && t.getAttribute("role") === "tab" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) return;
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
      case "End": x = maxX(); break;
    }
    if (x !== null) { e.preventDefault(); go(x); }
  });

  // in-page links
  $$("[data-go]").forEach((a) => a.addEventListener("click", (e) => {
    const id = a.getAttribute("href").slice(1);
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    go(panelX(el));
    history.replaceState(null, "", "#" + id);
    el.setAttribute("tabindex", "-1");
    setTimeout(() => el.focus({ preventScroll: true }), reduce ? 0 : 700);
  }));
  // skip link
  $(".skip").addEventListener("click", (e) => { e.preventDefault(); go(panelX($("#contact"))); });
  // keep focused elements in view (keyboard Tab)
  track.addEventListener("focusin", (e) => {
    const p = e.target.closest(".panel");
    if (!p) return;
    const r = e.target.getBoundingClientRect();
    if (r.left < 0 || r.right > innerWidth) { track.scrollLeft = track.scrollLeft + r.left - innerWidth * 0.2; cur = target = track.scrollLeft; }
  });

  /* ---------------- scroll-driven UI ---------------- */
  const navLinks = $$(".index a");
  const railFill = $("#railFill"), railLabel = $("#railLabel"), railHint = $("#railHint");
  const depthEls = $$("[data-depth]");
  let lastLabel = "";
  function onScroll() {
    const x = track.scrollLeft, m = maxX() || 1;
    railFill.style.width = (x / m * 100).toFixed(2) + "%";
    const mid = x + innerWidth * 0.4;
    let active = panels[0];
    for (const p of panels) if (p.offsetLeft <= mid) active = p;
    const label = active.dataset.label;
    if (label !== lastLabel) {
      lastLabel = label;
      railLabel.textContent = label;
      navLinks.forEach((a) => a.setAttribute("aria-current", a.getAttribute("href") === "#" + active.id ? "true" : "false"));
      railHint.innerHTML = x >= m - 4 ? "the end <b>←</b> back" : coarse ? "swipe <b>→</b>" : "scroll <b>→</b>";
    }
    if (!reduce) for (const el of depthEls) {
      const p = el.closest(".panel");
      const off = (p.offsetLeft - x);
      el.style.translate = (off * parseFloat(el.dataset.depth)).toFixed(1) + "px 0";
    }
  }
  railHint.innerHTML = coarse ? "swipe <b>→</b>" : "scroll <b>→</b>";
  addEventListener("resize", () => { cur = target = clamp(track.scrollLeft, 0, maxX()); onScroll(); });
  if (location.hash) { const el = document.getElementById(location.hash.slice(1)); if (el) requestAnimationFrame(() => { track.scrollLeft = cur = target = el.offsetLeft; }); }
  onScroll();

  /* ---------------- clock ---------------- */
  const clock = $("#clock");
  const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const tick = () => { clock.textContent = fmt.format(new Date()); };
  tick(); setInterval(tick, 1000);
  $("#year").textContent = new Date().getFullYear();

  /* ---------------- crosshair ---------------- */
  if (!coarse) {
    const cross = $(".cross"), read = $("#crossRead");
    addEventListener("pointermove", (e) => {
      cross.classList.add("on");
      cross.style.setProperty("--cx", e.clientX + "px");
      cross.style.setProperty("--cy", e.clientY + "px");
      read.textContent = `x ${String(Math.round(track.scrollLeft + e.clientX)).padStart(5, "0")}  y ${String(e.clientY).padStart(4, "0")}`;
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
      ["São Paulo", -23.55, -46.63], ["Mexico City", 19.43, -99.13], ["Bogotá", 4.71, -74.07], ["Lima", -12.05, -77.04],
      ["Santiago", -33.45, -70.67], ["Buenos Aires", -34.6, -58.38], ["Miami", 25.76, -80.19], ["Madrid", 40.42, -3.7],
      ["Lisbon", 38.72, -9.14], ["Prague", 50.08, 14.44], ["Copenhagen", 55.68, 12.57], ["Hergiswil", 46.99, 8.3],
      ["Singapore", 1.35, 103.82], ["Hong Kong", 22.32, 114.17], ["Brasília", -15.79, -47.88],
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
        ctx.strokeStyle = "rgba(255,79,31,.75)"; ctx.lineWidth = Math.max(1, w / 700);
        ctx.beginPath(); let pen = false;
        for (const [la2, lo2, al] of pts) { const [x, y, v] = proj(la2, lo2, al); const vis = v > -0.15 || Math.hypot(x, y) > 1; if (vis) { pen ? ctx.lineTo(cx + x * s, cy + y * s) : ctx.moveTo(cx + x * s, cy + y * s); pen = true; } else pen = false; }
        ctx.stroke();
        // pulse
        const f = ((tt * 0.25 + i * 0.137) % 1); const idx = Math.floor(f * N);
        const [pl, plo, pal] = pts[idx]; const [px, py, pv] = proj(pl, plo, pal);
        if (pv > -0.15 || Math.hypot(px, py) > 1) { ctx.fillStyle = "#FF4F1F"; ctx.beginPath(); ctx.arc(cx + px * s, cy + py * s, Math.max(2, w / 300), 0, Math.PI * 2); ctx.fill(); }
      });
      // cities
      ctx.font = `${Math.max(10, Math.round(w / 85))}px "JetBrains Mono", monospace`;
      cities.forEach(([name, la, lo], i) => {
        const [x, y, v] = proj(la, lo); if (v <= 0) return;
        const X = cx + x * s, Y = cy + y * s, r = i === 0 ? w / 120 : w / 260;
        ctx.fillStyle = i === 0 ? "#FF4F1F" : "#F1EFE8"; ctx.strokeStyle = "#0F0F0D"; ctx.lineWidth = Math.max(1, w / 900);
        ctx.beginPath(); ctx.arc(X, Y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (i === 0) { ctx.beginPath(); ctx.arc(X, Y, r * (2 + Math.sin(tt * 2)), 0, Math.PI * 2); ctx.strokeStyle = "rgba(255,79,31,.6)"; ctx.stroke(); }
        ctx.fillStyle = `rgba(15,15,13,${0.35 + v * 0.6})`; ctx.fillText(name.toUpperCase(), X + r + 6, Y + 4);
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
    const verbs = {
      whatsapp: ["opener sent", "reply received", "follow-up queued", "meeting link shared"],
      telegram: ["intro sent to project channel", "reply received", "listing deck shared", "follow-up queued"],
      email: ["sequence step 1 sent", "sequence step 2 sent", "opened, step 3 scheduled", "reply: send terms"],
      linkedin: ["connection request sent", "accepted, intro sent", "reply received", "moved to email"],
      webchat: ["visitor qualified", "handoff to human", "call booked", "listing form started"],
    };
    let timer = 0, running = false, ran = false;
    const pad = (n, l = 4) => String(n).padStart(l, "0");
    function line(html) {
      const p = document.createElement("p"); p.innerHTML = html; log.appendChild(p);
      while (log.children.length > 14) log.removeChild(log.firstChild);
    }
    function run() {
      clearInterval(timer); running = true; ran = true; log.innerHTML = "";
      names.forEach((k) => { chans[k].n = 0; chans[k].s.textContent = "0"; chans[k].li.classList.remove("hot"); });
      status.textContent = "running"; status.classList.add("live");
      line(`<span class="t">00:00</span> <span class="g">agent</span> loaded ICP: token projects seeking listings`);
      line(`<span class="t">00:00</span> <span class="g">agent</span> channels armed: ${names.join(", ")}`);
      const total = 250000, steps = 30 * 6; let i = 0; const pts = [];
      const tickMs = reduce ? 1 : 55;
      timer = setInterval(() => {
        i++;
        const k = names[Math.floor(Math.random() * names.length)], ch = chans[k];
        ch.n++; ch.s.textContent = ch.n;
        names.forEach((n) => chans[n].li.classList.toggle("hot", n === k));
        const d = Math.ceil(i / 6), v = verbs[k][Math.floor(Math.random() * verbs[k].length)];
        if (i % 2 === 0 || reduce) line(`<span class="t">day ${pad(d, 2)}</span> <span class="c">${k}</span> lead #${pad(Math.floor(Math.random() * 9000) + 100)} · ${v}`);
        const f = i / steps, val = Math.round(total * (f * f * (3 - 2 * f)) / 1000) * 1000;
        pipe.textContent = "US$" + val.toLocaleString("en-US");
        day.textContent = `day ${pad(d, 2)} / 30`;
        bar.style.width = (f * 100) + "%";
        pts.push(`${(f * 300).toFixed(1)},${(50 - (val / total) * 46).toFixed(1)}`); spark.setAttribute("points", "0,50 " + pts.join(" "));
        if (i >= steps) {
          clearInterval(timer); running = false;
          pipe.textContent = "US$250,000+";
          line(`<span class="t">day 30</span> <span class="g">done</span> pipeline above US$250,000 in month one`);
          status.textContent = "complete"; status.classList.remove("live");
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

  /* ---------------- terminal ---------------- */
  (() => {
    const term = $("#term"), out = $("#termOut"), form = $("#termForm"), input = $("#termInput"), opener = $("#termOpen");
    let lastFocus = null; const hist = []; let hi = 0;
    const print = (s, cls) => { const d = document.createElement("div"); if (cls) d.className = cls; d.innerHTML = s; out.appendChild(d); out.scrollTop = out.scrollHeight; };
    const sections = { hello: "hello", now: "now", agent: "agent", records: "records", path: "path", brands: "brands", method: "method", metrix: "metrix", offline: "offline", music: "offline", contact: "contact" };
    const cmds = {
      help: () => print(`commands:
  <span class="c">whoami</span>      who is this
  <span class="c">now</span>         current role
  <span class="c">records</span>     wins and numbers
  <span class="c">languages</span>   en, es, pt
  <span class="c">contact</span>     email, linkedin, whatsapp
  <span class="c">goto</span> &lt;section&gt; hello, now, agent, records, path, brands, method, metrix, offline, contact
  <span class="c">play</span>        a chord
  <span class="c">clear</span>       clear the screen
  <span class="c">exit</span>        close`),
      whoami: () => print("Reinaldo Prado de Camargo. Head of Strategic Alliances & GTM, Americas and Iberia, at Konnect Insights. Founder of Metrix One. São Paulo, Brazil. 20+ years turning technology into revenue in Latin America."),
      now: () => print("Konnect Insights (AI CXM platform) · alliances with Salesforce, Genesys, Avaya, Bright Pattern · partner enablement from onboarding to upsell."),
      records: () => print(`<span class="g">2×</span>  world's best BDR, Socialbakers 2016 + 2017
<span class="g">US$1.4M+</span> TCV in Brazil, 95% outbound
<span class="g">B2W</span> won against Sprinklr
<span class="g">US$250K</span> pipeline in 30 days with AI outreach
<span class="g">US$12.13M</span> potential pipeline for Grupo Santillana`),
      languages: () => print("English · Español · Português (native or bilingual). 中文: elementary."),
      contact: () => print(`email     <a href="mailto:reinaldo.prado.br@gmail.com">reinaldo.prado.br@gmail.com</a>
linkedin  <a href="https://www.linkedin.com/in/rpradocamargo" target="_blank" rel="noopener">linkedin.com/in/rpradocamargo</a>
whatsapp  <a href="https://wa.me/5511954044446" target="_blank" rel="noopener">wa.me/5511954044446</a>`),
      play: () => { $("#chord").click(); print("♪ Cmaj9", "d"); },
      clear: () => { out.innerHTML = ""; },
      exit: () => close(),
      hire: () => print(`sudo required. try: <span class="c">sudo hire reinaldo</span>`),
      sudo: (a) => { if (/hire/.test(a)) { print("permission granted. opening contact…", "g"); setTimeout(() => { close(); go($("#contact").offsetLeft); }, 600); } else print("sudo: nice try", "d"); },
      ls: () => print("now/  agent/  records/  path/  brands/  method/  metrix/  offline/  contact/"),
      goto: (a) => { const id = sections[(a || "").trim()]; if (!id) return print("unknown section. try: goto records", "d"); close(); go($("#" + id).offsetLeft); },
    };
    cmds.cd = cmds.goto; cmds.cv = cmds.records; cmds.music = cmds.play;
    function open() {
      lastFocus = document.activeElement; term.hidden = false;
      if (!out.childElementCount) print(`RP-OS 1.0 · ${new Date().toDateString()}
type <span class="c">help</span> to list commands.`, "d");
      input.focus();
    }
    function close() { term.hidden = true; (lastFocus || opener).focus({ preventScroll: true }); }
    opener.addEventListener("click", open);
    $("#termClose").addEventListener("click", close);
    addEventListener("keydown", (e) => {
      const t = e.target;
      if (e.key === "/" && term.hidden && !(t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA"))) { e.preventDefault(); open(); }
      else if (e.key === "Escape" && !term.hidden) close();
      else if (!term.hidden && e.key === "Tab") { e.preventDefault(); (document.activeElement === input ? $("#termClose") : input).focus(); }
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp" && hist.length) { e.preventDefault(); hi = Math.max(0, hi - 1); input.value = hist[hi]; }
      if (e.key === "ArrowDown" && hist.length) { e.preventDefault(); hi = Math.min(hist.length, hi + 1); input.value = hist[hi] || ""; }
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = input.value.trim(); input.value = ""; if (!v) return;
      hist.push(v); hi = hist.length;
      print(`<span class="c">$</span> ${v.replace(/[<>&]/g, (m) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[m]))}`);
      const [c0, ...rest] = v.split(/\s+/); const fn = cmds[c0.toLowerCase()];
      fn ? fn(rest.join(" ")) : print(`command not found: ${c0.replace(/[<>&]/g, "")}. type help`, "d");
    });
  })();
})();
