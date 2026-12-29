/* Music for the synth section: instruments, drums, background sounds and the full-screen studio.
   main.js loads this file the first time someone turns on a background sound, opens the studio or follows a song link.
   Everything is synthesised in the browser: no samples. */
(() => {
  "use strict";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  /* ---------------- sounds ---------------- */
  const noises = new WeakMap();
  function noise(c) { // four seconds of white noise, shared by drums and backgrounds
    if (!noises.has(c)) { const b = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noises.set(c, b); }
    return noises.get(c);
  }
  const gain = (c, out, v = 0) => { const g = c.createGain(); g.gain.value = v; g.connect(out); return g; };
  const filter = (c, out, type, f, q = 0.7) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(out); return n; };
  function osc(c, out, type, f, t, end, det = 0) { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det; o.connect(out); o.start(t); o.stop(end); return o; }
  function hiss(c, out, t, end) { const s = c.createBufferSource(); s.buffer = noise(c); s.loop = true; s.connect(out); s.start(t, Math.random() * 3); s.stop(end); return s; }
  const env = (g, t, peak, att, len, rel) => { g.setValueAtTime(0.0001, t); g.exponentialRampToValueAtTime(peak, t + att); g.setTargetAtTime(peak * 0.6, t + att, 0.25); g.setTargetAtTime(0.0001, t + Math.max(att, len), rel / 4); };
  const decay = (g, t, peak, len) => { g.setValueAtTime(peak, t); g.exponentialRampToValueAtTime(0.0001, t + len); };

  const SOUNDS = ["keys", "organ", "pluck", "lead", "bells", "strings", "bass", "sub"];
  function tone(c, out, snd, midi, t, len, vel = 1) {
    const f = hz(midi), g = gain(c, out), p = g.gain, end = t + len + 1.2;
    if (snd === "keys") { const lp = filter(c, g, "lowpass", 2600); lp.frequency.setTargetAtTime(900, t, 0.4); env(p, t, 0.34 * vel, 0.006, len, 0.5); osc(c, lp, "triangle", f, t, end); osc(c, gain(c, lp, 0.22), "sine", f * 2, t, end); osc(c, gain(c, lp, 0.1), "sawtooth", f, t, end, 6); }
    else if (snd === "organ") { env(p, t, 0.2 * vel, 0.02, len, 0.16); [[1, 0.8], [2, 0.5], [3, 0.25], [4, 0.14]].forEach(([k, v]) => osc(c, gain(c, g, v), "sine", f * k, t, end)); }
    else if (snd === "pluck") { const lp = filter(c, g, "lowpass", 4200, 3); lp.frequency.setTargetAtTime(500, t, 0.09); decay(p, t, 0.42 * vel, 0.55); osc(c, lp, "sawtooth", f, t, t + 0.6); osc(c, gain(c, lp, 0.5), "square", f, t, t + 0.6, 5); }
    else if (snd === "lead") { const lp = filter(c, g, "lowpass", 3000, 1); env(p, t, 0.36 * vel, 0.015, len, 0.24); osc(c, gain(c, lp, 0.6), "square", f, t, end, -4); osc(c, gain(c, lp, 0.6), "sawtooth", f, t, end, 5); }
    else if (snd === "bells") { decay(p, t, 0.32 * vel, 1.6); osc(c, g, "sine", f, t, t + 1.7); osc(c, gain(c, g, 0.35), "sine", f * 2.76, t, t + 1.7); osc(c, gain(c, g, 0.14), "sine", f * 5.4, t, t + 1.7); }
    else if (snd === "strings") { const lp = filter(c, g, "lowpass", 1900); env(p, t, 0.34 * vel, Math.min(0.25, len * 0.5 + 0.02), len, 0.9); [-9, 0, 8].forEach((d) => osc(c, gain(c, lp, 0.5), "sawtooth", f, t, end, d)); }
    else if (snd === "bass") { const lp = filter(c, g, "lowpass", 1300, 2); lp.frequency.setTargetAtTime(320, t, 0.14); env(p, t, 0.4 * vel, 0.006, len, 0.12); osc(c, gain(c, lp, 0.75), "sawtooth", f, t, end); osc(c, gain(c, g, 0.7), "sine", f, t, end); }
    else { env(p, t, 0.55 * vel, 0.01, len, 0.16); osc(c, g, "sine", f, t, end); osc(c, gain(c, g, 0.12), "triangle", f * 2, t, end); }
  }
  // kick, snare, clap, hi-hat, open hi-hat, tom, shaker, woodblock
  function drum(c, out, k, t, vel = 1) {
    const g = gain(c, out), p = g.gain;
    if (k === 0) { decay(p, t, 1 * vel, 0.38); osc(c, g, "sine", 150, t, t + 0.4).frequency.exponentialRampToValueAtTime(44, t + 0.11); }
    else if (k === 1) { decay(p, t, 0.5 * vel, 0.2); hiss(c, filter(c, g, "highpass", 1500), t, t + 0.22); const b = gain(c, out); decay(b.gain, t, 0.45 * vel, 0.12); osc(c, b, "triangle", 210, t, t + 0.14).frequency.exponentialRampToValueAtTime(150, t + 0.1); }
    else if (k === 2) { p.setValueAtTime(0.0001, t); [0, 0.011, 0.022].forEach((d) => { p.setValueAtTime(0.62 * vel, t + d); p.exponentialRampToValueAtTime(0.08, t + d + 0.01); }); p.setValueAtTime(0.55 * vel, t + 0.033); p.exponentialRampToValueAtTime(0.0001, t + 0.22); hiss(c, filter(c, g, "bandpass", 1500, 1.1), t, t + 0.24); }
    else if (k === 3) { decay(p, t, 0.36 * vel, 0.05); hiss(c, filter(c, g, "highpass", 7500), t, t + 0.06); }
    else if (k === 4) { decay(p, t, 0.24 * vel, 0.3); hiss(c, filter(c, g, "highpass", 6800), t, t + 0.32); }
    else if (k === 5) { decay(p, t, 0.8 * vel, 0.36); osc(c, g, "sine", 125, t, t + 0.38).frequency.exponentialRampToValueAtTime(74, t + 0.2); }
    else if (k === 6) { p.setValueAtTime(0.0001, t); p.linearRampToValueAtTime(0.34 * vel, t + 0.018); p.exponentialRampToValueAtTime(0.0001, t + 0.075); hiss(c, filter(c, g, "bandpass", 6200, 1.4), t, t + 0.09); }
    else { decay(p, t, 0.34 * vel, 0.07); osc(c, g, "triangle", 960, t, t + 0.08); osc(c, gain(c, g, 0.5), "square", 1430, t, t + 0.03); }
  }
  // background sounds, for `dur` seconds from `t`. The ends fade with equal power, so one can follow another without a dip
  const BACK = ["pad", "rain", "water", "birds", "fire", "wind"], FADE = 0.6;
  const RISE = Float32Array.from({ length: 24 }, (_, i) => Math.sin((i / 23) * Math.PI / 2)), FALL = Float32Array.from(RISE).reverse();
  // measured so that every background sounds equally loud, a quarter of the other instruments
  const TRIM = { pad: 0.27, rain: 0.54, water: 0.96, birds: 0.56, fire: 1.2, wind: 0.78 };
  function ambient(c, out, kind, t, dur, chord) {
    const g = gain(c, gain(c, out, TRIM[kind])), rnd = (a, b) => a + Math.random() * (b - a), end = t + dur + FADE;
    g.gain.setValueCurveAtTime(RISE, t, FADE); g.gain.setValueCurveAtTime(FALL, t + dur, FADE);
    const drops = (n, f) => { for (let i = 0; i < n * dur; i++) f(t + Math.random() * (dur + FADE - 0.2)); };
    if (kind === "pad") (chord || [48, 55, 62, 67]).forEach((m, i) => { const lp = filter(c, gain(c, g, 0.1), "lowpass", 900); lp.frequency.linearRampToValueAtTime(1500, t + dur / 2); lp.frequency.linearRampToValueAtTime(900, end); [-7, 6].forEach((d) => osc(c, lp, i ? "triangle" : "sawtooth", hz(m), t, end, d)); });
    else if (kind === "rain") { hiss(c, filter(c, filter(c, gain(c, g, 0.13), "highpass", 900), "lowpass", 7000), t, end); drops(16, (x) => { const d = gain(c, g); decay(d.gain, x, rnd(0.02, 0.07), 0.05); osc(c, d, "sine", rnd(1500, 4200), x, x + 0.06); }); }
    else if (kind === "water") { hiss(c, filter(c, gain(c, g, 0.2), "bandpass", 620, 0.5), t, end); drops(11, (x) => { const d = gain(c, g), f = rnd(320, 1100); decay(d.gain, x, rnd(0.04, 0.12), 0.1); osc(c, d, "sine", f, x, x + 0.12).frequency.exponentialRampToValueAtTime(f * 1.7, x + 0.09); }); }
    else if (kind === "birds") drops(0.75, (x) => { const f = rnd(2300, 4400), n = 2 + Math.floor(Math.random() * 4), up = Math.random() < 0.5; for (let i = 0; i < n; i++) { const y = x + i * 0.11; if (y > end - 0.12) break; const d = gain(c, g), o = osc(c, d, "sine", f, y, y + 0.1); d.gain.setValueAtTime(0.0001, y); d.gain.exponentialRampToValueAtTime(0.36, y + 0.02); d.gain.exponentialRampToValueAtTime(0.0001, y + 0.09); o.frequency.exponentialRampToValueAtTime(f * (up ? 1.35 : 0.74), y + 0.08); } });
    else if (kind === "fire") { hiss(c, filter(c, gain(c, g, 0.42), "lowpass", 220), t, end); drops(9, (x) => { const d = gain(c, g); decay(d.gain, x, rnd(0.08, 0.34), rnd(0.012, 0.04)); hiss(c, filter(c, d, "bandpass", rnd(1200, 4200), 1.5), x, x + 0.05); }); }
    else { const bp = filter(c, gain(c, g, 0.5), "bandpass", 420, 1.6); for (let x = t; x < end; x += 1.6) bp.frequency.linearRampToValueAtTime(rnd(240, 780), x + 1.6); hiss(c, bp, t, end); }
  }
  function mixer(c, out) { // a room for the instruments and a limiter so full songs never clip
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 8; lim.attack.value = 0.004; lim.release.value = 0.16;
    const soft = c.createWaveShaper(); soft.curve = Float32Array.from({ length: 1025 }, (_, i) => 0.92 * Math.tanh(((i - 512) / 512) * 1.5)); soft.connect(out); lim.connect(gain(c, soft, 0.42)); // rounds off whatever still gets through
    const main = gain(c, lim, 0.62), len = Math.floor(c.sampleRate * 1.7), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    const room = c.createConvolver(); room.buffer = ir; room.connect(gain(c, main, 0.5));
    return { main, room, lim };
  }

  /* ---------------- the song ---------------- */
  const TRACKS = ["drums", "perc", "bass", "chords", "arp", "melody", "back"], CELLS = 16, STEPS = 32, READY = 6, MINE = 4, SPAN = 25;
  const isDrum = (r) => r < 2, isBack = (r) => r === 6, BASE = [0, 0, 36, 48, 60, 60, 48], ROOM = [0.05, 0.12, 0, 0.3, 0.4, 0.35, 0.2], SND = [0, 0, 6, 0, 2, 3, 0];
  const NOTES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
  const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10];
  const MOODS = [{ s: MAJ, p: [0, 4, 5, 3] }, { s: MIN, p: [0, 5, 2, 6] }, { s: MAJ, p: [1, 4, 0, 5], c: [0, 2, 4, 6] }, { s: MIN, p: [0, 3, 5, 4] }];
  // ready drum loops: one line per drum, a bar or two
  const HITS = [[
    { 0: "x......x..x.....", 1: "....x.......x...", 3: "x.x.x.x.x.x.x.x." },
    { 0: "x...x...x...x...", 2: "....x.......x...", 4: "..x...x...x...x.", 6: "xxxxxxxxxxxxxxxx" },
    { 0: "x.....x.x.......x.....x.x.x.....", 1: "....x.......x...", 3: "x.x.x.x.x.x.x.x." },
    { 0: "x.......x.x.....x..x......x.....", 2: "........x.......", 3: "x.x.x.x.x.xxx.x.x.x.xxxxx.x.x.xx" },
    { 0: "x..xx..xx..xx..x", 5: "....x.......x...", 6: "xxxxxxxxxxxxxxxx", 7: "x.x.xx.x.x.x.xx." },
    { 0: "x..x..x...x.x...", 1: "...x..x....x..x.", 5: "............x.xx", 3: "x.x.x.x.x.x.x.x." },
  ], [
    { 6: "x.xxx.xxx.xxx.xx" }, { 2: "....x.......x..x" }, { 7: "x..x..x...x.x..." }, { 5: "x..x..x.x..x..x.", 6: "..x...x...x...x." }, { 3: "xxxxxxxxxxxxxxxx", 4: "..x...x...x...x." }, { 1: "................x...x...x.x.xxxx", 5: "..................x...x...x....." },
  ]];
  // ready note loops: step.degree.length, the degree counted from the chord of that bar, so every loop fits every other one. c = the whole chord
  const RIFFS = { 2: ["0.0.15", "0.0.3 3.0.2 6.0.2 10.4.2 12.7.2 14.4.2", "0.0.2 2.7.2 4.0.2 6.7.2 8.0.2 10.7.2 12.0.2 14.7.2", "0.0.4 4.2.4 8.4.4 12.5.4", "0.0.2 2.0.2 4.0.2 6.0.2 8.0.2 10.0.2 12.0.2 14.0.2", "0.0.6 10.0.3 14.4.2"],
    3: ["0.c.16", "0.c.2 6.c.2 10.c.3", "2.c.1 6.c.1 10.c.1 14.c.1", "0.c.3 3.c.3 7.c.2 10.c.3 14.c.2", "0.c.2 3.c.2 6.c.2 9.c.2 12.c.2 14.c.2", "0.c.4 4.c.4 8.c.4 12.c.4"],
    4: ["0.0.2 2.2.2 4.4.2 6.7.2 8.0.2 10.2.2 12.4.2 14.7.2", "0.7.2 2.4.2 4.2.2 6.0.2 8.7.2 10.4.2 12.2.2 14.0.2", "0.0.1 1.2.1 2.4.1 3.7.1 4.4.1 5.2.1 6.0.1 7.2.1 8.4.1 9.7.1 10.4.1 11.2.1 12.0.1 13.2.1 14.4.1 15.7.1", "0.0.3 3.4.3 6.7.2 8.4.3 11.2.3 14.4.2", "0.7.2 6.4.2 12.7.2", "0.0.2 3.2.2 6.4.2 9.2.2 12.4.2 14.7.2"],
    5: ["0.4.6 8.2.6 16.4.6 24.0.8", "0.4.3 3.4.1 4.2.2 6.4.2 8.7.4 12.4.4 16.4.3 19.2.1 20.1.2 22.2.2 24.0.6", "0.0.2 2.1.2 4.2.2 6.4.2 8.7.6 16.4.2 18.2.2 20.4.2 22.7.2 24.4.6", "4.4.2 6.7.2 8.4.4 20.2.2 22.4.2 24.2.4", "0.7.1 2.4.1 4.7.1 6.9.1 8.7.2 12.4.2 16.7.1 18.4.1 20.2.1 22.4.1 24.0.4", "0.2.4 4.4.4 8.2.2 10.1.2 12.0.4 16.2.4 20.4.4 24.7.8"] };
  const blank = () => ({ name: "", bpm: 96, key: 0, mood: 1, vol: TRACKS.map(() => 7), mute: TRACKS.map(() => 0), snd: SND.slice(), cells: TRACKS.map(() => Array(CELLS).fill(0)), mine: TRACKS.map(() => []) });
  const wide = (l) => (l.length < STEPS ? l + l : l);
  // what a loop plays: drums [step, drum], notes [step, semitones from the key, length]
  function loop(S, r, v, cell = 0) {
    if (!v || isBack(r)) return [];
    if (v > READY) return S.mine[r][v - READY - 1] || [];
    if (isDrum(r)) { const out = [], m = HITS[r][v - 1]; for (const k in m) [...wide(m[k])].forEach((x, i) => { if (x === "x") out.push([i, +k]); }); return out; }
    const M = MOODS[S.mood], deg = (d) => M.s[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7), src = RIFFS[r][v - 1].split(" ").map((q) => q.split(".")), out = [];
    const long = src.some((q) => +q[0] >= 16);
    for (let bar = 0; bar < 2; bar++) {
      const d = M.p[(cell * 2 + bar) % 4];
      src.forEach(([st, x, len]) => {
        if (long ? Math.floor(+st / 16) !== bar : false) return;
        const at = long ? +st : +st + bar * 16;
        if (x === "c") return (M.c || [0, 2, 4]).forEach((q) => { let m = deg(d + q) % 12; if (m < 6) m += 12; out.push([at, m, +len]); });
        let m = (deg(d) % 12) + deg(d + +x) - deg(d); while (m >= SPAN) m -= 12; out.push([at, m, +len]);
      });
    }
    return out;
  }
  const keyOf = (S) => (S.key > 6 ? S.key - 12 : S.key), midi = (S, r, p) => BASE[r] + keyOf(S) + p;
  const padChord = (S, bar) => { const M = MOODS[S.mood], d = M.p[bar % 4]; return [0, 2, 4].map((q, i) => { let m = M.s[(d + q) % 7]; return 48 + keyOf(S) + m + (i ? 12 : 0); }); };
  // the song as text: it travels inside the link
  const B36 = (n) => n.toString(36), N36 = (c) => { const n = parseInt(c, 36); return isNaN(n) ? 0 : n; };
  function pack(S) {
    let t = "1" + B36(S.bpm).padStart(2, "0") + B36(S.key) + S.mood; TRACKS.forEach((_, r) => { t += B36(S.vol[r]) + (S.mute[r] ? 1 : 0) + S.snd[r]; }); S.cells.forEach((l) => { t += l.map(B36).join(""); });
    S.mine.forEach((l, r) => l.forEach((p) => { t += "." + r + (isDrum(r) ? p.map(([s, k]) => B36(s) + k).join("") : p.map(([s, m, n]) => B36(s) + B36(m) + B36(n)).join("")); }));
    return t + (S.name ? "~" + encodeURIComponent(S.name) : "");
  }
  function unpack(t) { // whatever arrives in a link is checked piece by piece
    const S = blank(); t = String(t).slice(0, 12000); const cut = t.indexOf("~"), body = cut < 0 ? t : t.slice(0, cut), [head, ...mine] = body.split(".");
    if (!/^1[0-9a-z]+$/.test(head) || head.length !== 5 + 21 + TRACKS.length * CELLS) return null;
    try { if (cut >= 0) S.name = decodeURIComponent(t.slice(cut + 1)).slice(0, 40); } catch {}
    S.bpm = clamp(N36(head.slice(1, 3)), 60, 180); S.key = N36(head[3]) % 12; S.mood = N36(head[4]) % 4;
    TRACKS.forEach((_, r) => { const q = 5 + r * 3; S.vol[r] = clamp(N36(head[q]), 0, 10); S.mute[r] = head[q + 1] === "1" ? 1 : 0; S.snd[r] = N36(head[q + 2]) % SOUNDS.length; });
    mine.forEach((m) => {
      const r = N36(m[0]); if (r > 5 || S.mine[r].length >= MINE) return; const p = [], w = isDrum(r) ? 2 : 3;
      for (let i = 1; i + w <= m.length && p.length < 400; i += w) { const s = N36(m[i]), a = N36(m[i + 1]); if (s >= STEPS) continue; if (w === 2) { if (a < 8) p.push([s, a]); } else if (a < SPAN) p.push([s, a, clamp(N36(m[i + 2]), 1, STEPS - s)]); }
      S.mine[r].push(p);
    });
    TRACKS.forEach((_, r) => { for (let i = 0; i < CELLS; i++) { const v = N36(head[26 + r * CELLS + i]); S.cells[r][i] = v <= READY || (!isBack(r) && v - READY <= S.mine[r].length) ? v : 0; } });
    return S;
  }
  function surprise(S) { // a whole song from the ready loops: opening, verse, chorus, break and chorus
    const one = () => 1 + Math.floor(Math.random() * READY), N = Object.assign(blank(), { name: S.name, mine: S.mine, vol: S.vol, snd: S.snd, key: Math.floor(Math.random() * 12), mood: Math.floor(Math.random() * 4), bpm: 80 + Math.floor(Math.random() * 11) * 4 });
    const A = TRACKS.map(one), C = TRACKS.map(one), form = ["0001001", "0001101", "1011000", "1011000", "1011010", "1111010", "2122020", "2122020", "2122220", "2122220", "0001101", "0011101", "2122020", "2122020", "2122220", "0001021"];
    form.forEach((f, i) => [...f].forEach((x, r) => { N.cells[r][i] = x === "1" ? A[r] : x === "2" ? C[r] : 0; })); return N;
  }
  const lengthOf = (S) => { let n = 0; S.cells.forEach((l) => l.forEach((v, i) => { if (v) n = Math.max(n, i + 1); })); return n || 1; };
  function rack(c, out, S) { // one volume per track
    const mix = mixer(c, out), tr = TRACKS.map((_, r) => { const g = gain(c, mix.main, S.mute[r] ? 0 : Math.pow(S.vol[r] / 7, 1.6)); if (ROOM[r]) g.connect(gain(c, mix.room, ROOM[r])); return g; });
    return { mix, tr };
  }
  function playStep(c, R, S, step, t, dt, solo, first) {
    const cell = solo ? 0 : Math.floor(step / STEPS), at = step % STEPS;
    TRACKS.forEach((_, r) => {
      if (solo && solo.r !== r) return; const v = solo ? solo.v : S.cells[r][cell]; if (!v) return;
      if (isBack(r)) { if (at === 0 || first) { const kind = BACK[v - 1]; if (kind === "pad") { const half = 16; for (let b = Math.floor(at / half); b < 2; b++) { const from = Math.max(at, b * half); ambient(c, R.tr[r], "pad", t + (from - at) * dt, (b * half + half - from) * dt, padChord(S, cell * 2 + b)); } } else ambient(c, R.tr[r], kind, t, (STEPS - at) * dt); } return; }
      R.cache = R.cache || {}; const key = r + "," + v + "," + (cell % 2); let e = R.cache[key];
      if (!e) { e = R.cache[key] = Array.from({ length: STEPS }, () => []); loop(S, r, v, cell).forEach((n) => e[n[0]].push(n)); }
      e[at].forEach((n) => (isDrum(r) ? drum(c, R.tr[r], n[1], t, at % 4 ? 0.8 : 1) : tone(c, R.tr[r], SOUNDS[S.snd[r]], midi(S, r, n[1]), t, n[2] * dt * 0.94, at % 4 ? 0.85 : 1)));
    });
  }

  /* ---------------- the two rows of piano on a computer keyboard, by position, so any layout works ---------------- */
  const LOW = ["KeyZ", "KeyS", "KeyX", "KeyD", "KeyC", "KeyV", "KeyG", "KeyB", "KeyH", "KeyN", "KeyJ", "KeyM", "Comma", "KeyL", "Period", "Semicolon", "Slash"];
  const HIGH = ["KeyQ", "Digit2", "KeyW", "Digit3", "KeyE", "KeyR", "Digit5", "KeyT", "Digit6", "KeyY", "Digit7", "KeyU", "KeyI", "Digit9", "KeyO", "Digit0", "KeyP", "BracketLeft", "Equal", "BracketRight"];

  /* ---------------- texts ---------------- */
  const TXT = {
    en: { name: "Studio", edit: "Edit this loop", shut: "Close editor", more: "Options", title: "Song name", play: "Play", stop: "Stop", bpm: "Tempo", key: "Key", mood: "Mood", moods: ["Happy", "Melancholic", "Jazzy", "Dark"], undo: "Undo", surprise: "Surprise me", clear: "Clear", copy: "Copy link", copied: "Link copied", copyBy: "Copy this link", exit: "Exit", own: "Back to my song",
      tracks: ["Drums", "Percussion", "Bass", "Chords", "Arpeggio", "Melody", "Background"], mute: "Mute", unmute: "Unmute", sound: "Sound", vol: "Volume", sounds: ["Keys", "Organ", "Pluck", "Lead", "Bells", "Strings", "Bass", "Sub bass"], mine: "My loop", fresh: "New loop", hear: "Play this loop", rec: "Record", recording: "Stop recording", wipe: "Erase notes",
      solo: "Solo", tip: "Drag the loop to its track, or click the squares above.", tipRec: "Play the notes on your keyboard. The rows starting at Q and Z are the white keys.", tipDrum: "Play the drums on your keyboard, keys Z to the comma.", tipBack: "Click the squares above to place it.", full: "Four of your own loops is the most each track takes. Change one of them.",
      drums: ["Kick", "Snare", "Clap", "Hi-hat", "Open hi-hat", "Tom", "Shaker", "Woodblock"],
      loops: [["Lo-fi", "House", "Rock", "Trap", "Samba", "Funk"], ["Shaker", "Claps", "Woodblock", "Toms", "Hi-hats", "Fill"], ["Long", "Groove", "Octaves", "Walking", "Pulse", "Slow"], ["Held", "Hits", "Reggae", "Bossa", "House", "Steady"], ["Up", "Down", "Fast", "Rolling", "Sparse", "Skipping"], ["Calm", "Catchy", "Climbing", "Answer", "Playful", "Singing"], ["Pad", "Rain", "Water", "Birds", "Fire", "Wind"]] },
    es: { name: "Estudio", edit: "Editar este loop", shut: "Cerrar editor", more: "Opciones", title: "Título", play: "Reproducir", stop: "Detener", bpm: "Tempo", key: "Tono", mood: "Clima", moods: ["Alegre", "Melancólico", "Jazz", "Oscuro"], undo: "Deshacer", surprise: "Sorpréndeme", clear: "Vaciar", copy: "Copiar enlace", copied: "Enlace copiado", copyBy: "Copia este enlace", exit: "Salir", own: "Volver a mi canción",
      tracks: ["Batería", "Percusión", "Bajo", "Acordes", "Arpegio", "Melodía", "Fondo"], mute: "Silenciar", unmute: "Activar sonido", sound: "Sonido", vol: "Volumen", sounds: ["Teclas", "Órgano", "Pluck", "Lead", "Campanas", "Cuerdas", "Bajo", "Subgrave"], mine: "Mi loop", fresh: "Loop nuevo", hear: "Escuchar este loop", rec: "Grabar", recording: "Parar grabación", wipe: "Borrar notas",
      solo: "Solo", tip: "Arrastra el loop a su pista o haz clic en los cuadros de arriba.", tipRec: "Toca las notas en tu teclado. Las filas que empiezan en Q y Z son las teclas blancas.", tipDrum: "Toca la batería en tu teclado, de la Z a la coma.", tipBack: "Haz clic en los cuadros de arriba para ponerlo.", full: "Cada pista admite hasta cuatro loops tuyos. Cambia uno de ellos.",
      drums: ["Bombo", "Caja", "Palmas", "Hi-hat", "Hi-hat abierto", "Tom", "Shaker", "Bloque"],
      loops: [["Lo-fi", "House", "Rock", "Trap", "Samba", "Funk"], ["Shaker", "Palmas", "Bloque", "Toms", "Hi-hats", "Redoble"], ["Largo", "Groove", "Octavas", "Caminante", "Pulso", "Lento"], ["Sostenido", "Golpes", "Reggae", "Bossa", "House", "Firme"], ["Subiendo", "Bajando", "Rápido", "Rodante", "Espaciado", "Salteado"], ["Tranquila", "Pegadiza", "En ascenso", "Respuesta", "Juguetona", "Cantada"], ["Pad", "Lluvia", "Agua", "Pájaros", "Fuego", "Viento"]] },
    pt: { name: "Estúdio", edit: "Editar este loop", shut: "Fechar editor", more: "Opções", title: "Título", play: "Tocar", stop: "Parar", bpm: "Tempo", key: "Tom", mood: "Clima", moods: ["Alegre", "Melancólico", "Jazz", "Sombrio"], undo: "Desfazer", surprise: "Me surpreenda", clear: "Limpar", copy: "Copiar link", copied: "Link copiado", copyBy: "Copie este link", exit: "Sair", own: "Voltar à minha música",
      tracks: ["Bateria", "Percussão", "Baixo", "Acordes", "Arpejo", "Melodia", "Fundo"], mute: "Silenciar", unmute: "Ativar som", sound: "Som", vol: "Volume", sounds: ["Teclas", "Órgão", "Pluck", "Lead", "Sinos", "Cordas", "Baixo", "Subgrave"], mine: "Meu loop", fresh: "Loop novo", hear: "Ouvir este loop", rec: "Gravar", recording: "Parar gravação", wipe: "Apagar notas",
      solo: "Solo", tip: "Arraste o loop até a faixa dele ou clique nos quadrados acima.", tipRec: "Toque as notas no teclado. As fileiras que começam em Q e Z são as teclas brancas.", tipDrum: "Toque a bateria no teclado, da tecla Z até a vírgula.", tipBack: "Clique nos quadrados acima para colocar.", full: "Cada faixa aceita até quatro loops seus. Mude um deles.",
      drums: ["Bumbo", "Caixa", "Palmas", "Chimbal", "Chimbal aberto", "Tom", "Chocalho", "Bloco"],
      loops: [["Lo-fi", "House", "Rock", "Trap", "Samba", "Funk"], ["Chocalho", "Palmas", "Bloco", "Tons", "Chimbal", "Virada"], ["Longo", "Groove", "Oitavas", "Caminhando", "Pulso", "Lento"], ["Segurado", "Toques", "Reggae", "Bossa", "House", "Firme"], ["Subindo", "Descendo", "Rápido", "Rolando", "Espaçado", "Salteado"], ["Calma", "Chiclete", "Subindo", "Resposta", "Brincalhona", "Cantada"], ["Pad", "Chuva", "Água", "Pássaros", "Fogo", "Vento"]] },
  };

  /* ---------------- the studio ---------------- */
  let ui = null;
  function build({ audio, store, lang, sheet }) {
    const dlg = document.createElement("dialog"); dlg.className = "full studio"; dlg.id = "studio"; document.body.append(dlg); const show = sheet(dlg), solo = new Set();
    let T = TXT.en, S = null, editing = false, // starts simple: the song and the ready loops
      more = false, guest = false, sel = 0, rec = false, P = null, undo = [], tip = "";
    const brush = TRACKS.map(() => 1), KEY = () => (guest ? "rp-song-guest" : "rp-song"), $ = (q) => dlg.querySelector(q), $$ = (q) => [...dlg.querySelectorAll(q)];
    const save = () => store.set(KEY(), pack(S));
    const mark = () => { const now = pack(S); if (undo[undo.length - 1] !== now) undo.push(now); if (undo.length > 60) undo.shift(); }; // call it before a change
    const changed = () => { if (P) P.R.cache = null; save(); $("[data-do=undo]").disabled = !undo.length; };
    const loopName = (r, v) => (v > READY ? `${T.mine} ${v - READY}` : T.loops[r][v - 1]);

    function shell() {
      dlg.lang = lang(); dlg.setAttribute("aria-label", T.name);
      const opt = (l, v) => l.map((x, i) => `<option value="${i}"${i === v ? " selected" : ""}>${x}</option>`).join("");
      dlg.innerHTML = `<div class="st${more ? " is-more" : ""}">
        <header class="st__bar">
          <button type="button" class="st__play" data-do="play"><svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg><span></span></button>
          <input class="st__name" maxlength="40" aria-label="${T.title}" placeholder="${T.title}">
          <button type="button" class="st__copy" data-do="copy">${T.copy}</button><button type="button" class="st__exit" data-do="exit">${T.exit}</button><button type="button" class="st__more" data-do="more" aria-expanded="${more}">${T.more}</button>
          <output class="st__pos" aria-hidden="true">1.1</output>
          <label class="st__bpm"><span>${T.bpm}</span><input type="range" min="60" max="180" step="1"><output class="st__num"></output></label>
          <label><span>${T.key}</span><select data-set="key">${opt(NOTES, S.key)}</select></label>
          <label><span>${T.mood}</span><select data-set="mood">${opt(T.moods, S.mood)}</select></label>
          <i class="st__gap"></i>
          <button type="button" data-do="own"${guest ? "" : " hidden"}>${T.own}</button><button type="button" data-do="undo">${T.undo}</button><button type="button" data-do="clear">${T.clear}</button><button type="button" data-do="surprise">${T.surprise}</button>
        </header>
        <div class="st__time"><div class="st__grid"><div class="st__ruler" aria-hidden="true"></div>${TRACKS.map((_, r) => `<div class="st__row t${r}" data-r="${r}"><div class="st__lab"><button type="button" data-row="${r}">${T.tracks[r]}</button><button type="button" class="st__mute" data-mute="${r}">M</button><button type="button" class="st__solo" data-solo="${r}" title="${T.solo}" aria-label="${T.solo}: ${T.tracks[r]}">S</button><input type="range" min="0" max="10" value="${S.vol[r]}" data-vol="${r}" title="${T.vol}" aria-label="${T.vol}: ${T.tracks[r]}"><i class="st__meter" aria-hidden="true"></i></div>${Array.from({ length: CELLS }, (_, i) => `<button type="button" class="st__cell" data-r="${r}" data-i="${i}"></button>`).join("")}</div>`).join("")}<i class="st__head" aria-hidden="true"></i></div></div>
        <section class="st__panel"><div class="st__tabs"><div class="st__loops"></div><div class="st__opts"></div></div><p class="st__tip" aria-live="polite"></p><div class="st__edit"></div></section></div>`;
      $(".st__ruler").innerHTML = "<span></span>" + Array.from({ length: CELLS }, (_, i) => `<button type="button" tabindex="-1" data-seek="${i}">${i * 2 + 1}</button>`).join("");
      $(".st__name").value = S.name; const b = $(".st__bpm input"); b.value = S.bpm; $(".st__num").textContent = S.bpm; $("[data-do=undo]").disabled = !undo.length;
      grid(); panel(); playing();
    }
    const box = (x, y, w, h) => `M${+x.toFixed(2)} ${+y.toFixed(2)}h${+w.toFixed(2)}v${+h.toFixed(2)}h${-w.toFixed(2)}z`;
    function sketch(r, v, cell = 0) {
      let d = ""; if (isBack(r)) { for (let i = 0; i < 64; i++) { const n = Math.abs(Math.sin(i * 12.9 + v * 78.2) * 43758.5) % 1, a = v === 1 ? 6 + 3 * Math.sin(i / 10) : v === 4 ? (i % 16 < 6 ? 2 + n * 9 : 0.5) : v === 5 ? (n > 0.82 ? 11 : 2 + n * 3) : v === 6 ? 2 + 8 * Math.abs(Math.sin(i / 11)) * (0.6 + n * 0.4) : (v === 3 ? 3 : 5) + n * 5; d += box(i / 2, 12 - a, 0.34, a * 2); } }
      else { const l = loop(S, r, v, cell); if (isDrum(r)) { const ks = [...new Set(l.map((n) => n[1]))].sort(), h = 24 / Math.max(3, ks.length); l.forEach(([s, k]) => { d += box(s + 0.1, (ks.indexOf(k) + 0.5 * Math.max(0, 3 - ks.length)) * h + h * 0.2, 0.72, h * 0.6); }); } else if (l.length) { const p = l.map((n) => n[1]), lo = Math.min(...p), span = Math.max(7, Math.max(...p) - lo); l.forEach(([s, m, n]) => { d += box(s + 0.08, 21.5 * (1 - (m - lo) / span), n - 0.16, 2.3); }); } }
      return `<svg viewBox="0 0 32 24" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`;
    }
    const rowUp = (r) => { for (let k = 0; k < CELLS; k++) cellUp(r, k); };
    function cellUp(r, i) { const b = $(`.st__cell[data-r="${r}"][data-i="${i}"]`), v = S.cells[r][i]; const l = S.cells[r], first = v && l[i - 1] !== v, next = v && l[i + 1] === v; let n = 1; while (v && l[i + n] === v) n++; b.className = "st__cell" + (v ? " on" : "") + (v > READY ? " mine" : "") + (v && !first ? " joined" : "") + (next ? " goes" : ""); b.innerHTML = v ? sketch(r, v, i) + (first ? `<span style="--n:${n}">${loopName(r, v)}</span>` : "") : ""; b.setAttribute("aria-label", `${T.tracks[r]} ${i + 1}${v ? ": " + loopName(r, v) : ""}`); }
    function grid() {
      TRACKS.forEach((_, r) => { for (let i = 0; i < CELLS; i++) cellUp(r, i); const row = $(`.st__row[data-r="${r}"]`), m = $(`[data-mute="${r}"]`); row.classList.toggle("is-mute", !heard(r)); $(`[data-solo="${r}"]`).setAttribute("aria-pressed", String(solo.has(r))); row.classList.toggle("is-sel", r === sel); m.setAttribute("aria-pressed", String(!!S.mute[r])); m.title = S.mute[r] ? T.unmute : T.mute; m.setAttribute("aria-label", `${m.title}: ${T.tracks[r]}`); });
    }
    function panel() {
      const r = sel, v = brush[r], n = S.mine[r].length, box = $(".st__panel"); box.className = "st__panel t" + r;
      $(".st__loops").innerHTML = T.loops[r].map((x, i) => `<button type="button" data-loop="${i + 1}" aria-pressed="${v === i + 1}"><span>${x}</span>${sketch(r, i + 1)}</button>`).join("") + S.mine[r].map((_, i) => `<button type="button" class="mine" data-loop="${READY + 1 + i}" aria-pressed="${v === READY + 1 + i}"><span>${T.mine} ${i + 1}</span>${sketch(r, READY + 1 + i)}</button>`).join("") + (!isBack(r) && n < MINE ? `<button type="button" class="st__new" data-do="new">${T.fresh}</button>` : "");
      $(".st__opts").innerHTML = (isBack(r) || isDrum(r) ? "" : `<label><span>${T.sound}</span><select data-set="snd">${T.sounds.map((x, i) => `<option value="${i}"${i === S.snd[r] ? " selected" : ""}>${x}</option>`).join("")}</select></label>`) + `<label class="st__vol"><span>${T.vol}</span><input type="range" min="0" max="10" value="${S.vol[r]}" data-set="vol"></label><button type="button" data-do="hear"></button>` + (isBack(r) ? "" : `<button type="button" data-do="edit" aria-expanded="${editing}">${editing ? T.shut : T.edit}</button>`) + (isBack(r) || !editing ? "" : `<button type="button" class="st__rec" data-do="rec"></button><button type="button" data-do="wipe"${v > READY ? "" : " disabled"}>${T.wipe}</button>`);
      editor(); playing();
    }
    function hint() { $(".st__tip").textContent = tip || (isBack(sel) ? T.tipBack : rec ? (isDrum(sel) ? T.tipDrum : T.tipRec) : matchMedia("(pointer:coarse)").matches ? T.tipBack : T.tip); }
    function editor() {
      const r = sel, box = $(".st__edit"); hint(); box.hidden = isBack(r) || !editing; $(".st").classList.toggle("is-edit", !box.hidden); if (box.hidden) { box.innerHTML = ""; return; }
      const data = loop(S, r, brush[r]);
      if (isDrum(r)) {
        const on = new Set(data.map((n) => n.join())), old = $$(".st__edit [data-k]"); if (old.length && box.dataset.k === "d" + lang()) return old.forEach((b) => b.setAttribute("aria-pressed", String(on.has(b.dataset.s + "," + b.dataset.k))));
        box.dataset.k = "d" + lang(); box.innerHTML = `<div class="st__drums">${T.drums.map((d, k) => `<div><span>${d}</span>${Array.from({ length: STEPS }, (_, s) => `<button type="button" data-s="${s}" data-k="${k}" aria-label="${d} ${s + 1}" aria-pressed="${on.has(s + "," + k)}"></button>`).join("")}</div>`).join("")}<i class="st__now" aria-hidden="true"></i></div>`; return;
      }
      const sc = MOODS[S.mood].s, top = box.dataset.k === "n" ? box.scrollTop : null; box.dataset.k = "n";
      box.innerHTML = `<div class="st__roll"><div class="st__pitch">${Array.from({ length: SPAN }, (_, i) => { const p = SPAN - 1 - i; return `<span class="${[1, 3, 6, 8, 10].includes((p + S.key) % 12) ? "blk" : ""}">${NOTES[(p + S.key) % 12]}</span>`; }).join("")}</div><div class="st__notes">${Array.from({ length: SPAN }, (_, i) => `<i class="${sc.includes((SPAN - 1 - i) % 12) ? "in" : ""}"></i>`).join("")}${data.map((n, i) => `<b data-n="${i}" style="${noteCss(n)}"></b>`).join("")}<i class="st__now" aria-hidden="true"></i></div></div>`;
      if (top !== null) box.scrollTop = top;
    }
    const noteCss = ([s, p, l]) => `left:${(s / STEPS) * 100}%;width:${(l / STEPS) * 100}%;top:${((SPAN - 1 - p) / SPAN) * 100}%`;
    // changing a ready loop makes a copy that belongs to the person; the ready ones never change
    function own(empty) {
      const r = sel; tip = ""; if (brush[r] > READY && !empty) return S.mine[r][brush[r] - READY - 1];
      if (S.mine[r].length >= MINE) { tip = T.full; hint(); return null; }
      S.mine[r].push(empty ? [] : loop(S, r, brush[r]).map((n) => n.slice())); brush[r] = READY + S.mine[r].length; if (P && P.solo) P.solo.v = brush[r]; return S.mine[r][S.mine[r].length - 1];
    }
    const refresh = () => { changed(); rowUp(sel); panel(); };

    /* playing: notes are booked a little ahead on the audio clock, the line on screen follows the same clock */
    const dt = () => 60 / S.bpm / 4;
    function start(solo, from = 0) {
      stop(true); const c = audio(); if (!c) return; if (c.state === "suspended") c.resume();
      const out = gain(c, c.rpOut || c.destination, 1); P = { c, out, R: rack(c, out, S), solo, step: from, t: c.currentTime + 0.08, marks: [], first: true, seen: performance.now() }; P.an = P.R.tr.map((g, r) => { g.gain.value = level(r); const a = c.createAnalyser(); a.fftSize = 512; g.connect(a); return { a, v: 0 }; }); P.timer = setInterval(tick, 25); tick(); playing(); requestAnimationFrame(follow);
    }
    function tick() {
      if (!P) return; const ahead = document.hidden ? 1.3 : 0.14;
      if (P.t < P.c.currentTime) P.t = P.c.currentTime + 0.03; // the tab slept
      while (P.t < P.c.currentTime + ahead) {
        const end = P.solo ? STEPS : lengthOf(S) * STEPS; if (P.step >= end) P.step = 0;
        playStep(P.c, P.R, S, P.step, P.t, dt(), P.solo, P.first); P.first = false; if (rec && P.solo && P.step % 4 === 0) drum(P.c, P.out, 7, P.t, P.step % 16 ? 0.35 : 0.7);
        P.marks.push([P.step, P.t]); if (P.marks.length > 60) P.marks.shift(); P.step++; P.t += dt();
      }
    }
    function where() { let m = null; for (const x of P.marks) if (x[1] <= P.c.currentTime) m = x; return m ? m[0] + Math.min(1, (P.c.currentTime - m[1]) / dt()) : P.marks[0] ? P.marks[0][0] : 0; }
    const wave = new Float32Array(512);
    function follow() {
      const h = $(".st__head"), n = $(".st__now"), ms = $$(".st__meter"); if (!P) { ms.forEach((m) => { m.style.transform = "scaleY(0)"; }); $(".st__pos").textContent = "1.1"; if (h) h.style.opacity = 0; if (n) n.style.opacity = 0; return; }
      const p = where(), now = performance.now(), fall = Math.exp(-(now - P.seen) / 160), beat = `${Math.floor(p / 16) + 1}.${(Math.floor(p / 4) % 4) + 1}`, pos = $(".st__pos"); P.seen = now; if (pos.textContent !== beat) pos.textContent = beat;
      P.an.forEach((x, r) => { x.a.getFloatTimeDomainData(wave); let k = 0; for (const y of wave) k = Math.max(k, Math.abs(y)); x.v = Math.max(Math.min(1, k * 1.5), x.v * fall); if (ms[r]) ms[r].style.transform = `scaleY(${x.v.toFixed(3)})`; });
      if (P.solo) { h.style.opacity = 0; } else { h.style.opacity = 1; h.style.transform = `translateX(${((p / STEPS / CELLS) * 100).toFixed(3)}%)`; }
      if (n) { const v = P.solo ? brush[sel] : S.cells[sel][Math.floor(p / STEPS)], see = P.solo ? P.solo.r === sel : v === brush[sel]; n.style.opacity = see ? 1 : 0; n.style.transform = `translateX(${(((p % STEPS) / STEPS) * 100).toFixed(3)}%)`; }
      requestAnimationFrame(follow);
    }
    function stop(quiet) { if (!P) return; const { c, out, timer } = P; clearInterval(timer); out.gain.setTargetAtTime(0, c.currentTime, 0.02); setTimeout(() => out.disconnect(), 250); P = null; if (!quiet) { rec = false; hint(); playing(); } }
    function playing() {
      const b = $(".st__play"); if (!b) return; const song = P && !P.solo; $("path", b); b.querySelector("path").setAttribute("d", song ? "M6 6h12v12H6z" : "M7 4.500v15l12.500-7.500z"); b.querySelector("span").textContent = song ? T.stop : T.play;
      const h = $("[data-do=hear]"), k = $("[data-do=rec]"); if (h) h.textContent = P && P.solo && !rec ? T.stop : T.hear; if (k) { k.textContent = rec ? T.recording : T.rec; k.setAttribute("aria-pressed", String(rec)); }
    }
    const heard = (r) => (solo.size ? solo.has(r) : !S.mute[r]), level = (r) => ((P && P.solo) || heard(r) ? Math.pow(S.vol[r] / 7, 1.6) : 0);
    const setTrack = (r) => { if (P) P.R.tr[r].gain.setTargetAtTime(level(r), P.c.currentTime, 0.02); };
    function pick(r, v) { const same = r === sel; sel = r; if (v) brush[r] = v; tip = ""; if (rec) { rec = false; stop(); } if (!same) grid(); panel(); }
    function audition() { if (!P || P.solo) start({ r: sel, v: brush[sel] }); }

    // place and erase loops by clicking or dragging along the squares
    let paint = null;
    const put = (b) => { const r = +b.dataset.r, i = +b.dataset.i; if (!paint || r !== paint.r || S.cells[r][i] === paint.v) return; S.cells[r][i] = paint.v; rowUp(r); changed(); };
    const begin = (b) => { const r = +b.dataset.r, i = +b.dataset.i; if (r !== sel) pick(r); mark(); paint = { r, v: S.cells[r][i] === brush[r] ? 0 : brush[r] }; put(b); };
    let finger = false; // a finger may be scrolling, so it only draws once it has tapped
    dlg.addEventListener("pointerdown", (e) => { finger = e.pointerType !== "mouse"; if (!finger && !e.button) draw(e); });
    function draw(e) {
      const cell = e.target.closest(".st__cell"), d = e.target.closest(".st__drums [data-k]"), notes = e.target.closest(".st__notes");
      if (cell) return begin(cell);
      const tile = e.target.closest("[data-loop]"); if (tile) { paint = { r: sel, v: +tile.dataset.loop, tile: true }; return; }
      if (d) { const p = [+d.dataset.s, +d.dataset.k]; mark(); paint = { drum: p[1], on: d.getAttribute("aria-pressed") !== "true" }; hit(d); return; }
      if (notes) {
        const box = notes.getBoundingClientRect(), s = clamp(Math.floor(((e.clientX - box.left) / box.width) * STEPS), 0, STEPS - 1), p = clamp(SPAN - 1 - Math.floor(((e.clientY - box.top) / box.height) * SPAN), 0, SPAN - 1), on = e.target.closest("[data-n]"); mark();
        const l = own(); if (!l) return; if (on) { l.splice(+on.dataset.n, 1); return refresh(); }
        const n = [s, p, Math.min(2, STEPS - s)]; l.push(n); live(sel, p); refresh(); paint = { note: n, box, el: $(`[data-n="${l.length - 1}"]`) }; e.preventDefault();
      }
    }
    function hit(b) { const s = +b.dataset.s, k = +b.dataset.k; if (k !== paint.drum || (b.getAttribute("aria-pressed") === "true") === paint.on) return; const l = own(); if (!l) return; const at = l.findIndex((n) => n[0] === s && n[1] === k); if (paint.on && at < 0) { l.push([s, k]); if (!P) live(sel, k); } else if (!paint.on && at >= 0) l.splice(at, 1); refresh(); }
    dlg.addEventListener("pointermove", (e) => {
      if (!paint) return; if (!e.buttons) { paint = null; return; }
      if (paint.note) { const s = clamp(Math.ceil(((e.clientX - paint.box.left) / paint.box.width) * STEPS), paint.note[0] + 1, STEPS), len = s - paint.note[0]; if (len !== paint.note[2]) { paint.note[2] = len; paint.el.style.cssText = noteCss(paint.note); changed(); } return; }
      const el = document.elementFromPoint(e.clientX, e.clientY); if (!el) return; const cell = el.closest(".st__cell"), d = el.closest(".st__drums [data-k]"); if (cell && paint.r !== undefined) { if (paint.tile && +cell.dataset.r === paint.r) { paint.tile = false; mark(); pick(paint.r, paint.v); } put(cell); } else if (d && paint.drum !== undefined) hit(d);
    });
    addEventListener("pointerup", () => { if (paint && paint.note && dlg.open) refresh(); paint = null; });

    dlg.addEventListener("click", async (e) => {
      if (finger && e.detail && e.target.closest(".st__cell,.st__drums [data-k],.st__notes")) { draw(e); paint = null; return; }
      const b = e.target.closest("button"); if (!b) return; const D = b.dataset;
      if (e.detail === 0 && b.classList.contains("st__cell")) { begin(b); paint = null; return; } // Enter or Space on a square
      if (e.detail === 0 && D.k !== undefined) { mark(); paint = { drum: +D.k, on: b.getAttribute("aria-pressed") !== "true" }; hit(b); paint = null; return; }
      if (D.row !== undefined) return pick(+D.row);
      if (D.mute !== undefined) { mark(); S.mute[D.mute] = S.mute[D.mute] ? 0 : 1; TRACKS.forEach((_, r) => setTrack(r)); changed(); return grid(); }
      if (D.solo !== undefined) { const r = +D.solo; if (!solo.delete(r)) solo.add(r); TRACKS.forEach((_, q) => setTrack(q)); return grid(); }
      if (D.loop) { pick(sel, +D.loop); return audition(); }
      if (D.seek !== undefined) return start(null, Math.min(+D.seek, lengthOf(S) - 1) * STEPS);
      switch (D.do) {
        case "play": if (P && !P.solo) stop(); else { rec = false; start(null); hint(); } break;
        case "hear": if (P && P.solo && !rec) stop(); else { rec = false; start({ r: sel, v: brush[sel] }); hint(); } break;
        case "rec": if (rec) stop(); else { rec = true; start({ r: sel, v: brush[sel] }); hint(); } break;
        case "new": mark(); if (own(true)) { editing = true; refresh(); } break;
        case "edit": editing = !editing; if (rec) stop(); panel(); $("[data-do=edit]").focus({ preventScroll: true }); break;
        case "more": more = !more; $(".st").classList.toggle("is-more", more); b.setAttribute("aria-expanded", String(more)); break;
        case "wipe": { mark(); const l = own(); if (l) { l.length = 0; refresh(); } break; }
        case "undo": { const x = undo.pop(); if (x) { S = unpack(x) || S; brush.forEach((v, r) => { if (v > READY + S.mine[r].length) brush[r] = 1; }); store.set(KEY(), pack(S)); shell(); if (P) P.R.cache = null; } break; }
        case "clear": mark(); S.cells = TRACKS.map(() => Array(CELLS).fill(0)); stop(); changed(); grid(); break;
        case "surprise": mark(); S = surprise(S); save(); shell(); start(null); break;
        case "own": stop(); guest = false; undo = []; S = load(); shell(); break;
        case "copy": { const url = `${location.origin}/#song=${pack(S)}`; try { await navigator.clipboard.writeText(url); b.textContent = T.copied; setTimeout(() => { b.textContent = T.copy; }, 2200); } catch { prompt(T.copyBy, url); } break; }
        case "exit": leave();
      }
    });
    dlg.addEventListener("input", (e) => {
      const el = e.target; if (el.matches(".st__name")) { S.name = el.value.slice(0, 40); return save(); }
      if (el.closest(".st__bpm")) { S.bpm = +el.value; $(".st__num").textContent = S.bpm; return save(); }
      if (el.dataset.vol) { S.vol[el.dataset.vol] = +el.value; setTrack(+el.dataset.vol); return changed(); }
      const k = el.dataset.set; if (!k) return; const v = +el.value; if (k === "vol") { S.vol[sel] = v; setTrack(sel); return changed(); } mark(); if (k === "snd") S.snd[sel] = v; else S[k] = v; changed(); if (k !== "snd") { grid(); panel(); }
    });

    /* the computer keyboard: piano or drums with the sound of the chosen track, written down while recording */
    const held = new Map();
    function live(r, p, len = 0.35) { const c = audio(); if (!c) return; if (c.state === "suspended") c.resume(); if (!dlg.rack || dlg.rack.c !== c) dlg.rack = { c, R: rack(c, c.rpOut || c.destination, blank()) }; if (isDrum(r)) drum(c, dlg.rack.R.tr[r], p, c.currentTime); else tone(c, dlg.rack.R.tr[r], SOUNDS[S.snd[r]], midi(S, r, p), c.currentTime, len); }
    // on the document: redrawing the notes can take the focus out of the dialog
    document.addEventListener("keydown", (e) => {
      if (!dlg.open || e.metaKey || e.altKey) return; const t = e.target, typing = t.matches(".st__name");
      if (e.ctrlKey) { if (e.code === "KeyZ" && !typing) { e.preventDefault(); $("[data-do=undo]").click(); } return; }
      if (typing || t.tagName === "SELECT") return;
      if (e.code === "Space" && !t.matches("button")) { e.preventDefault(); return $(".st__play").click(); }
      if (isBack(sel)) return; let p = -1;
      if (isDrum(sel)) p = ["KeyZ", "KeyX", "KeyC", "KeyV", "KeyB", "KeyN", "KeyM", "Comma"].indexOf(e.code);
      else { const a = LOW.indexOf(e.code), b = HIGH.indexOf(e.code); if (a >= 0) p = a; else if (b >= 0) p = 12 + b; while (p >= SPAN) p -= 12; if (p >= 0) { p -= keyOf(S); while (p < 0) p += 12; while (p >= SPAN) p -= 12; } } // the keys are real notes, whatever key the song is in
      if (p < 0) return; e.preventDefault(); if (e.repeat || held.has(e.code)) return;
      live(sel, p); const at = rec && P && P.solo ? Math.round(where()) % STEPS : -1; held.set(e.code, [p, at, performance.now()]);
      if (at >= 0 && isDrum(sel)) { mark(); const l = own(); if (l && !l.some((n) => n[0] === at && n[1] === p)) { l.push([at, p]); refresh(); } }
    });
    document.addEventListener("keyup", (e) => {
      const h = held.get(e.code); if (!h) return; held.delete(e.code); if (h[1] < 0 || isDrum(sel) || !rec) return;
      mark(); const l = own(); if (!l) return; const len = clamp(Math.round((performance.now() - h[2]) / 1000 / dt()), 1, STEPS - h[1]), i = l.findIndex((n) => n[0] === h[1] && n[1] === h[0]); if (i >= 0) l.splice(i, 1); l.push([h[1], h[0], len]); refresh();
    });

    const load = () => unpack(store.get(KEY()) || "") || surprise(blank());
    function open(code) {
      T = TXT[lang()] || TXT.en; const shared = code && unpack(code); guest = !!shared; if (shared) undo = []; S = shared || load(); brush.forEach((v, r) => { if (v > READY + S.mine[r].length) brush[r] = 1; });
      solo.clear(); if (dlg.open) return shell(); save(); show(() => { shell(); $(".st__play").focus({ preventScroll: true }); });
    }
    const leave = () => dlg.close(); dlg.addEventListener("close", () => stop());
    return { open, song: () => S };
  }

  window.RPMusic = { tone, drum, ambient, mixer, rack, playStep, loop, pack, unpack, surprise, blank, lengthOf, TRACKS, SOUNDS, BACK, READY, STEPS, LOW, HIGH, FADE, back: (l) => (TXT[l] || TXT.en).loops[6], open: (o, code) => (ui = ui || build(o)).open(code), song: () => ui && ui.song() };
})();
