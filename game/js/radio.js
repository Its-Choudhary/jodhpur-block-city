// In-car radio: six stations that write their own original tunes (Rajasthani folk, Bollywood pop, desert rock, old film songs, lo-fi, techno),
// played with recordings of real instruments (tabla, violin, flute, accordion, guitar, bass, drums: all CC0, see the credits).
(function () {
  const Rd = (G.Radio = { cur: -1, ready: false });
  let ac = null, bus = null, fade = null, nextT = 0, step = 0, rng = null, seed = 1;
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // notes are written this long ahead: a phone that stops for a moment must not leave a hole in the music
  const ph = () => !!(G.Touch && G.Touch.phone), AHEAD = () => (ph() ? 0.8 : 0.3);

  Rd.init = function (ctx, dest) { ac = ctx; fade = ac.createGain(); fade.gain.value = 0; bus = ac.createGain(); bus.gain.value = 0.55; bus.connect(fade); { // a small hall for the melody and a guitar amplifier
      const n = Math.floor(ac.sampleRate * (ph() ? 0.45 : 1.1)), ir = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0, l = 0; i < n; i++) { l += (Math.random() * 2 - 1 - l) * 0.45; q[i] = l * (1 - i / n) ** 3; } } Rd.hall = ac.createConvolver(); Rd.hall.buffer = ir; Rd.hall.connect(bus);
      Rd.amp = ac.createGain(); Rd.amp.gain.value = 3; const ws = ac.createWaveShaper(), k = new Float32Array(257); for (let i = 0; i < 257; i++) k[i] = Math.tanh(((i - 128) / 128) * 4) * 0.32; ws.curve = k; const cab = ac.createBiquadFilter(); cab.type = 'lowpass'; cab.frequency.value = 3000; const cut = ac.createBiquadFilter(); cut.type = 'highpass'; cut.frequency.value = 90; Rd.amp.connect(ws); ws.connect(cab); cab.connect(cut); cut.connect(bus); }  fade.connect(dest); Rd.ready = true; Rd.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = Rd.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; };

  // ---- instruments ----
  const env = (g, t, a, d, peak, end) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(Math.max(0.0001, end || 0.0001), t + a + d); };
  function osc(type, f, t, dur, peak, o) {
    o = o || {}; const os = ac.createOscillator(), g = ac.createGain(); os.type = type; os.frequency.setValueAtTime(f, t); if (o.f1) os.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
    let node = os; if (o.lp) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(o.lp, t); if (o.lp1) fl.frequency.exponentialRampToValueAtTime(o.lp1, t + dur); fl.Q.value = o.q || 0.7; os.connect(fl); node = fl; }
    if (o.bp) { const fl = ac.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = o.bp; fl.Q.value = o.q || 3; node.connect(fl); node = fl; }
    if (o.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = o.vib; lg.gain.value = f * 0.012; l.connect(lg); lg.connect(os.frequency); l.start(t); l.stop(t + dur + 0.1); }
    node.connect(g); g.connect(o.dest || bus); env(g, t, o.a || 0.005, dur, peak, o.end); os.start(t); os.stop(t + (o.a || 0.005) + dur + 0.05);
  }
  function nz(t, dur, type, f, peak, o) {
    o = o || {}; const s = ac.createBufferSource(); s.buffer = Rd.noise; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = o.q || 1; const g = ac.createGain();
    s.connect(fl); fl.connect(g); g.connect(bus); env(g, t, 0.002, dur, peak); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  // a recorded note, moved to pitch f (or played as it is when f is 0)
  function smp(n, t, f, dur, v, o) {
    const b = G.Snd.buf['i_' + n]; if (!b) return false; o = o || {}; const s = ac.createBufferSource(), g = ac.createGain(), m = G.Snd.meta['i_' + n].m; s.buffer = b; const rate = f ? f / mtof(m) : o.r || 1; s.playbackRate.setValueAtTime(rate * (o.bend || 1), t); if (o.bend) s.playbackRate.exponentialRampToValueAtTime(rate, t + 0.07);
    if (dur) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.a || 0.003)); g.gain.setValueAtTime(v, t + Math.max(o.a || 0.003, dur * 0.8)); g.gain.setTargetAtTime(0, t + dur * 0.8, o.rel || 0.08); } else g.gain.setValueAtTime(v, t);
    let e = g; if (o.pan) { const p = ac.createStereoPanner(); p.pan.value = o.pan; g.connect(p); e = p; } s.connect(g); e.connect(o.dest || bus); if (o.wet) { const w = ac.createGain(); w.gain.value = o.wet; e.connect(w); w.connect(Rd.hall); } s.start(t); if (dur) s.stop(t + dur + (o.rel || 0.08) * 6); s.onended = () => e.disconnect(); return true;
  }
  const lowHigh = (a, b, f, k) => (f > k ? b : a);
  const I = {
    kick: (t, v = 1) => smp('kick', t, 0, 0, 0.9 * v) || osc('sine', 130, t, 0.17, 0.9 * v, { f1: 42 }), boom: (t, v = 1) => smp('kick2', t, 0, 0, 0.8 * v) || I.kick(t, v),
    snare: (t, v = 1) => smp('sn', t, 0, 0, 0.8 * v, { wet: 0.25, pan: 0.05 }) || nz(t, 0.14, 'bandpass', 1900, 0.35 * v, { q: 0.8 }),
    clap: (t, v = 1) => smp('clap', t, 0, 0, 0.75 * v, { wet: 0.3, pan: -0.1 }) || nz(t, 0.07, 'bandpass', 1400, 0.25 * v, { q: 1.2 }),
    hat: (t, v = 1, open) => smp(open ? 'ohat' : 'hat', t, 0, 0, 0.55 * v, { pan: 0.25, r: 0.97 + rng() * 0.06 }) || nz(t, open ? 0.2 : 0.04, 'highpass', 7500, 0.12 * v),
    tam: (t, v = 1) => smp('tam', t, 0, 0, 0.6 * v, { pan: -0.3 }),
    dhaL: (t, v = 1) => smp(rng() < 0.5 ? 'ghe' : 'ghe2', t, mtof(42), 0, 0.95 * v, { pan: -0.12, wet: 0.08 }) || osc('sine', 118, t, 0.26, 0.7 * v, { f1: 78 }),
    dhaH: (t, v = 1) => smp(v > 0.7 ? 'na' : 'tas', t, v > 0.7 ? mtof(74) * 2 ** 0.5 : 0, 0, 0.75 * v, { pan: 0.12, wet: 0.12, r: 1 }) || nz(t, 0.07, 'bandpass', 900, 0.38 * v, { q: 2 }),
    tin: (t, v = 1) => smp('tun', t, mtof(62), 0, 0.6 * v, { pan: 0.12, wet: 0.15 }) || osc('sine', 540, t, 0.18, 0.3 * v, { f1: 500 }), te: (t, v = 1) => smp(rng() < 0.5 ? 'te' : 'ke', t, 0, 0, 0.6 * v, { pan: 0.1 }),
    bass: (t, f, d, v = 1, type) => (type !== 'sine' && smp(lowHigh('bass', 'bass2', f, 66), t, f, d, 0.8 * v)) || osc(type || 'sawtooth', f, t, d, 0.38 * v, { lp: 380, lp1: 160 }),
    pluck: (t, f, d, v = 1) => smp(lowHigh('nyl', 'nyl2', f, 620), t, f, Math.max(d, 0.5), 0.55 * v, { wet: 0.25, pan: -0.2, rel: 0.2 }) || osc('triangle', f, t, d, 0.22 * v, { lp: 3200, lp1: 500 }),
    sitar: (t, f, d, v = 1) => { if (!smp('nyl', t, f, Math.max(d, 0.6), 0.5 * v, { wet: 0.3, pan: 0.18, rel: 0.25, bend: 0.945 })) osc('sawtooth', f, t, d, 0.2 * v, { bp: f * 2.2, q: 6, a: 0.003 }); osc('sawtooth', f, t, Math.max(d, 0.5), 0.035 * v, { bp: f * 5, q: 5, a: 0.02 }); },
    sarangi: (t, f, d, v = 1) => smp(lowHigh('vio', 'vio2', f, 400), t, f, d, 0.5 * v, { a: 0.05, wet: 0.4, rel: 0.12, bend: 0.97 }) || osc('sawtooth', f, t, d, 0.2 * v, { bp: f * 3, q: 2.2, a: 0.06, vib: 5.5, end: 0.002 }),
    flute: (t, f, d, v = 1) => smp(lowHigh('fl', 'fl2', f, 590), t, f, d, 0.55 * v, { a: 0.04, wet: 0.45, rel: 0.12, pan: 0.1, bend: 0.975 }) || osc('sine', f, t, d, 0.2 * v, { a: 0.05, vib: 5 }),
    harm: (t, f, d, v = 1) => smp(lowHigh('acc', 'acc2', f, 370), t, f, Math.min(d, 1.7), 0.24 * v, { a: 0.05, wet: 0.2, rel: 0.12 }) || osc('sawtooth', f, t, d, 0.07 * v, { lp: 1400, a: 0.04 }),
    pad: (t, f, d, v = 1) => { for (const dt of [0.995, 1.005]) osc('sawtooth', f * dt, t, d, 0.045 * v, { lp: 850, a: 0.25 }); },
    rhodes: (t, f, d, v = 1) => { osc('sine', f, t, d, 0.17 * v, { a: 0.008 }); osc('sine', f * 2, t, d * 0.6, 0.05 * v); osc('sine', f * 14, t, 0.05, 0.02 * v); },
    guitar: (t, f, d, v = 1) => { for (const m of [1, 1.4983, 2]) smp('nyl', t + (m - 1) * 0.008, f * m, d, 0.5 * v, { dest: Rd.amp, rel: 0.03 }) || osc('square', f * m, t, d, 0.1 * v, { lp: 1800, lp1: 600 }); },
    lead: (t, f, d, v = 1) => smp('nyl2', t, f, d, 0.6 * v, { dest: Rd.amp, rel: 0.1, bend: 0.95 }) || osc('sawtooth', f, t, d, 0.13 * v, { lp: 2600, lp1: 900, vib: 5 }),
    acid: (t, f, d, v = 1, c = 800) => osc('sawtooth', f, t, d, 0.13 * v, { lp: c, lp1: c * 0.25, q: 7 }),
    drone: (t, f, d, v = 1) => { osc('triangle', f, t, d, 0.05 * v, { a: 0.6, end: 0.03 }); osc('sawtooth', f, t, d, 0.03 * v, { a: 0.8, lp: 700, end: 0.02 }); },
  };
  // a tune that is worth hearing twice: two lines of 16 steps, played A A B A, each coming home to the first note of the scale
  function tune(n, lo, hi, home) { const line = () => { let d = home + pickR([0, 2, 4]); const o = []; for (let i = 0; i < n; i++) { const hold = rng(); if (i === n - 1) d = home; else d = G.clamp(d + pickR(d > (lo + hi) / 2 ? [-2, -1, -1, 1, 0] : [2, 1, 1, -1, 0]), lo, hi); o.push(hold < 0.16 && i % 4 ? null : d); } return o; }; const a = line(), b = line(); return (bar) => [a, a, b, a][bar % 4]; }
  const pickR = (a) => a[Math.floor(rng() * a.length)];

  // ---- stations ----
  const SC = { bhairavi: [0, 1, 3, 5, 7, 8, 10], bilawal: [0, 2, 4, 5, 7, 9, 11], yaman: [0, 2, 4, 6, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], pent: [0, 3, 5, 7, 10] };
  function scaleNote(root, sc, deg) { const n = sc.length; const o = Math.floor(deg / n); const i = ((deg % n) + n) % n; return root + sc[i] + o * 12; }
  const S = [
    { name: 'Radio Marwar 91.1', tempo: 112, steps: 16,
      init() { this.tune = tune(8, 5, 13, 7); },
      play(st, t, sp) { // kaharwa pattern on 8ths, 16 steps = 2 bars
        const b = st % 8; const v = 0.9;
        if (b === 0) { I.dhaL(t, v); I.dhaH(t, 0.5); } if (b === 1) I.dhaH(t, 0.6); if (b === 2) I.tin(t, 0.8); if (b === 3) I.dhaH(t, 0.5); if (b === 4) { I.dhaL(t, 0.7); I.tin(t, 0.7); } if (b === 5) I.dhaH(t, 0.5); if (b === 6) I.dhaH(t, 0.8); if (b === 7) I.tin(t, 0.5);
        if (st % 16 === 0) { I.drone(t, mtof(50), sp * 16, 1); I.drone(t, mtof(57), sp * 16, 0.8); }
        if (b === 3 || b === 7) if (rng() < 0.6) I.te(t + sp * 0.5, 0.5); if (st % 4 === 2) I.tam(t, 0.4);
        // the tune in Bhairavi on D: violin and plucked string take turns, the flute joins on the second line
        const bar = Math.floor(st / 16) % 4, L = this.tune(bar), i = (st % 16) >> 1; if (st % 2 === 0) { const d = L[i]; if (d !== null) { let k = 1; while (i + k < 8 && L[i + k] === null) k++; const f = mtof(scaleNote(50, SC.bhairavi, d)); if (bar === 2) I.flute(t, f * 2, sp * 2 * k, 0.8); else if (bar % 2) I.sitar(t, f, sp * 2 * k, 0.95); else I.sarangi(t, f, sp * 2 * k, 0.85); if (rng() < 0.12) I.sitar(t + sp, mtof(scaleNote(50, SC.bhairavi, d + 1)), sp, 0.5); } }
      } },
    { name: 'Bollywood Beats 98.3', tempo: 112, steps: 16,
      init() { this.chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; this.tune = tune(8, 5, 12, 7); },
      play(st, t, sp) {
        const bar = Math.floor(st / 16) % 4, ch = this.chords[bar], b = st % 16;
        if (b % 4 === 0) I.kick(t); if (b === 4 || b === 12) { I.clap(t); I.snare(t, 0.4); } if (b % 2 === 1) I.hat(t, 0.8, b % 8 === 7); else I.hat(t, 0.4);
        if (b === 0 || b === 6 || b === 10 || b === 14) I.bass(t, mtof(ch[0] - 24), sp * 2.2, 1);
        const arp = [0, 1, 2, 1, 0, 2, 1, 2][b % 8]; I.pluck(t, mtof(ch[arp] + 12), sp * 1.6, 0.8);
        if (b === 0) for (const n of ch) I.pad(t, mtof(n), sp * 16, 1);
        if (b === 2 || b === 10) I.dhaL(t, 0.6); if (b === 3 || b === 7 || b === 11 || b === 14) I.dhaH(t, 0.55); if (b % 4 === 2) I.tam(t, 0.7);
        const L = this.tune(bar), i = b >> 1; if (b % 2 === 0 && Math.floor(st / 64) % 2 === 0) { const d = L[i]; if (d !== null) { let k = 1; while (i + k < 8 && L[i + k] === null) k++; I.flute(t, mtof(scaleNote(57, SC.minor, d)), sp * 2 * k, 0.7); } } else if (b % 4 === 0 && Math.floor(st / 64) % 2) I.sarangi(t, mtof(ch[(b >> 2) % 3] + 12), sp * 4, 0.6);
      } },
    { name: 'Desert Rock 104.6', tempo: 126, steps: 16,
      init() { this.roots = [40, 43, 45, 36]; },
      play(st, t, sp) {
        const bar = Math.floor(st / 16) % 4, r = this.roots[bar], b = st % 16;
        if (b === 0 || b === 8 || b === 10) I.kick(t, 1.1); if (b === 4 || b === 12) I.snare(t, 1.0); I.hat(t, 0.7, b === 14);
        if (b % 4 === 0 || b === 6 || b === 14) I.guitar(t, mtof(r + 12), sp * 3, 1);
        if (b % 2 === 0) I.bass(t, mtof(r), sp * 1.8, 1, 'square');
        if (b === 8 || b === 11 || b === 13) I.lead(t, mtof(scaleNote(r + 24, SC.pent, Math.floor(rng() * 8))), sp * 3, 0.8);
      } },
    { name: 'AIR Vividh Bharati 101.3', tempo: 92, steps: 12,
      init() { this.tune = tune(8, 4, 12, 7); this.ch = [[62, 66, 69], [59, 62, 66], [67, 71, 74], [69, 73, 76]]; },
      play(st, t, sp) { // dadra 6/8 feel
        const b = st % 6;
        if (b === 0) { I.dhaL(t, 0.8); I.dhaH(t, 0.4); } if (b === 1 || b === 4) I.tin(t, 0.6); if (b === 3) I.dhaL(t, 0.5);
        if (b === 2 || b === 5) I.dhaH(t, 0.4);
        const bar = Math.floor(st / 12) % 4, ch = this.ch[bar]; if (st % 12 === 0) { for (const n of ch) I.harm(t, mtof(n - 12), sp * 12, 1); I.bass(t, mtof(ch[0] - 24), sp * 5, 0.7); } if (st % 12 === 6) I.bass(t, mtof(ch[2] - 24), sp * 5, 0.6);
        const L = this.tune(bar), i = Math.floor((st % 12) / 1.5); if (st % 12 === Math.ceil(i * 1.5)) { const d = L[i]; if (d !== null) { let k = 1; while (i + k < 8 && L[i + k] === null) k++; const f = mtof(scaleNote(62, SC.bilawal, d)); if (Math.floor(st / 48) % 2) I.flute(t, f, sp * 1.5 * k, 0.9); else I.sarangi(t, f, sp * 1.5 * k, 0.9); } }
      } },
    { name: 'Lo-Fi Blue City 88.8', tempo: 80, steps: 16,
      init() { this.chords = [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65]]; },
      play(st, t, sp) {
        const bar = Math.floor(st / 16) % 4, ch = this.chords[bar], b = st % 16, sw = (b % 2 ? sp * 0.28 : 0), tt = t + sw;
        if (b === 0 || b === 10) I.kick(tt, 0.8); if (b === 4 || b === 12) I.snare(tt, 0.5); if (b % 2 === 0) I.hat(tt, 0.35);
        if (b === 0) for (const n of ch) I.rhodes(t + rng() * 0.03, mtof(n), sp * 8, 1);
        if (b === 8 && bar % 2) for (const n of ch) I.rhodes(t + rng() * 0.03, mtof(n), sp * 6, 0.7);
        if (b % 4 === 2 && rng() < 0.6) I.pluck(tt, mtof(ch[Math.floor(rng() * 4)] + 12), sp * 2, 0.7);
        if (b === 0 || b === 7) I.bass(tt, mtof(ch[0] - 24), sp * 3, 0.9, 'sine');
        if (rng() < 0.3) nz(t, 0.02, 'highpass', 4000, 0.03); // vinyl crackle
      } },
    { name: 'Thar Techno 107.9', tempo: 130, steps: 16,
      init() { this.cut = 600; },
      play(st, t, sp) {
        const b = st % 16, bar = Math.floor(st / 16) % 8;
        if (b % 4 === 0) I.kick(t, 1.1); if (b % 4 === 2) I.hat(t, 0.9, true); if (b % 2 === 1) I.hat(t, 0.45); if (b === 4 || b === 12) I.clap(t, 0.8);
        const root = [33, 33, 36, 31][Math.floor(bar / 2) % 4];
        if (b % 4 !== 0) { this.cut = 500 + 1500 * (0.5 + 0.5 * Math.sin(st * 0.07)); I.acid(t, mtof(root + 12 + pickR([0, 0, 3, 7, 12])), sp * 1.1, 1, this.cut); }
        if (b % 4 === 0) I.bass(t + sp * 0.5, mtof(root), sp * 1.4, 1, 'sine');
      } },
  ];
  Rd.stations = S;

  function startStation(i) {
    if (!ac) return; Rd.cur = i; step = 0; seed = 1000 + i * 77 + Math.floor(Math.random() * 999); rng = G.rng(seed); const gap = ph() ? AHEAD() : 0.1, now = ac.currentTime; nextT = now + gap; bus.gain.value = 0.55 * ([1.3, 1, 0.55, 1.35, 1.4, 1.1][i] || 1);
    if (i >= 0) S[i].init && S[i].init();
    fade.gain.cancelScheduledValues(now); if (gap > 0.1) { fade.gain.setTargetAtTime(0, now, 0.06); if (i >= 0) fade.gain.setTargetAtTime(1, now + gap - 0.05, 0.15); } else fade.gain.setTargetAtTime(i >= 0 ? 1 : 0, now, 0.3); Rd.out = 0;
  }
  Rd.defaultFor = function (v) { if (v.d.two || v.d.pedal || v.id === 'camelcart') return -1; return Math.floor(Math.random() * S.length); };
  Rd.onEnter = function (v) { if (!ac) return; Rd.out = 0; if (v.radioStation === undefined) v.radioStation = Rd.defaultFor(v); const s = v.radioStation; if (s !== Rd.cur) startStation(s); else if (s >= 0 && fade) fade.gain.setTargetAtTime(1, ac.currentTime, 0.3); if (s >= 0) G.HUD.toast('♪ ' + S[s].name); };
  Rd.onExit = function (v) { if (fade) fade.gain.setTargetAtTime(0.0, ac.currentTime, 0.6); Rd.exitT = G.R.env.time; Rd.out = 1; };
  Rd.next = function (v) { const n = v.radioStation + 1 >= S.length ? -1 : v.radioStation + 1; v.radioStation = n; startStation(n); G.HUD.toast(n >= 0 ? '♪ ' + S[n].name : 'Radio off'); if (G.Snd) G.Snd.ui(); };
  Rd.tick = function () { };
  Rd.update = function (dt) {
    if (!ac || Rd.cur < 0 || (Rd.out && G.R.env.time - Rd.exitT > 2)) return; // nobody hears it: write no notes
    const st = S[Rd.cur]; const sp = 60 / st.tempo / 4;
    if (G.state !== 'play') { nextT = Math.max(nextT, ac.currentTime + 0.05); return; }
    if (nextT < ac.currentTime - 0.5) nextT = ac.currentTime + 0.05; while (nextT < ac.currentTime + AHEAD()) {
      st.play(step % (st.steps * 8), nextT, sp); nextT += sp; step++;
    }
      };
})();
