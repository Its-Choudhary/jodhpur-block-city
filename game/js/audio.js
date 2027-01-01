// All game sound. Real recordings (all CC0, see the credits screen) from data/sounds.bin, cut and looped by tools/sounds.mjs;
// simple generated sounds are only used for the small menu tones, or if the file cannot be read.
(function () {
  const S = (G.Snd = { ready: false, voices: [], live: 0, buf: {}, meta: {} });
  const clamp = G.clamp, sst = G.sstep, B = S.buf, M = S.meta;
  let ac = null, phone = false, buf0 = 0, want = true, comp, master, world, wlp, own, menu, mus, echo, noiseBuf, cabin = 0;
  S.ctx = () => ac; S.music = () => mus;
  const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const filt = (t, f, q, to) => { const n = ac.createBiquadFilter(); n.type = t; n.frequency.value = f; n.Q.value = q; if (to) n.connect(to); return n; };
  S.init = function () {
    if (ac) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return; phone = !!(G.Touch && G.Touch.phone); buf0 = Math.max(phone ? 0.04 : 0, Math.min(0.08, (G.set && +G.set.abuf) || 0)); /* a phone that also draws the city needs more sound in hand, or there are gaps */
    try { ac = buf0 ? new A({ latencyHint: buf0 }) : new A(); } catch (e) { try { ac = new A(); } catch (e2) { return; } } ac.onstatechange = () => { if (want && ac.state !== 'running') setTimeout(wake, 150); };
    comp = ac.createDynamicsCompressor(); comp.threshold.value = -10; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18; comp.connect(ac.destination);
    master = gain(0.8, comp); wlp = filt('lowpass', 20000, 0.5, master); world = gain(1, wlp); own = gain(1, master); menu = gain(0.8, master); mus = gain(0.5, master);
    { // the street answers loud sounds: two short repeats between the houses
      echo = gain(1); const lp = filt('lowpass', 2100, 0.4, world); for (const [t, k, fb] of [[0.093, 0.34, 0.3], [0.171, 0.24, 0.22]]) { const d = ac.createDelay(0.5); d.delayTime.value = t; echo.connect(d); d.connect(gain(k, lp)); const f = gain(fb, d); d.connect(f); } }
    const n = ac.sampleRate * 2, d = (noiseBuf = ac.createBuffer(1, n, ac.sampleRate)).getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    S.ready = true; S.setVolumes(); S.load();
    if (G.Radio && G.Radio.init) G.Radio.init(ac, mus);
  };
  S.load = async function () {
    if (S.loading) return S.loading;
    return (S.loading = (async () => { try {
      const a = await (await fetch(G.url('data/sounds.bin'))).arrayBuffer(), n = new DataView(a).getUint32(0, true), m = JSON.parse(new TextDecoder().decode(new Uint8Array(a, 4, n))), names = Object.keys(m), oc = new OfflineAudioContext(1, 1, 32000);
      await Promise.all(names.map(async (k) => { B[k] = await oc.decodeAudioData(a.slice(4 + n + m[k].o, 4 + n + m[k].o + m[k].n)); M[k] = m[k]; }));
      S.loaded = names.length; start();
    } catch (e) { S.failed = String(e); } })());
  };
  S.setVolumes = function () { if (!ac) return; master.gain.value = G.set.vol; mus.gain.value = G.set.music * 0.8; };
  // a finger counts as a wish for sound only when it is lifted again. After a call, a message or another tab the sound must be started again ('interrupted' on an iPhone)
  const wake = () => { if (ac && want && ac.state !== 'running' && ac.state !== 'closed' && !document.hidden) { const q = ac.resume(); if (q && q.catch) q.catch(() => { /* not allowed yet: the next touch */ }); } };
  for (const ev of ['pointerdown', 'pointerup', 'touchend', 'keydown']) window.addEventListener(ev, () => { if (ev !== 'touchend') S.init(); wake(); }, { passive: true });
  // once a second: is the sound still running, does its clock move, were there gaps?
  let wT = 0, wC = -1, stuck = 0, un0 = 0, unT = 0; const watch = (dt) => {
    if ((wT -= dt) > 0) return; wT = 1; if (!want || document.hidden) { wC = -1; return; } if (ac.state !== 'running') { wC = -1; S.woke = (S.woke || 0) + 1; return wake(); }
    if (ac.currentTime === wC) { if (++stuck > 2) { stuck = 0; ac.suspend().then(() => ac.resume()).catch(() => { }); } } else stuck = 0; wC = ac.currentTime;
    const q = ac.playbackStats; if (!q || (unT += 1) < 5) return; unT = 0; const u = q.underrunDuration || 0, d = u - un0; un0 = u; S.gaps = u; if (d > 0.04) { S.max = Math.max(2, S.max - 1); const b = Math.min(0.08, Math.max(0.02, buf0 * 1.5)); if (b > (+G.set.abuf || 0)) { G.set.abuf = b; if (G.saveSet) G.saveSet(); } }
  };

  // ---------------- where a sound comes from ----------------
  const REF = 7;
  // height difference to the listener. The camera behind the player hangs a little higher: that does not count. Without z the sound comes from the ground
  const rise = (x, y, z) => Math.max(0, Math.abs(G.R.cam.z - (z === undefined ? (G.W.ready ? G.W.terr(x, y) : G.R.cam.z) : z)) - 4);
  function spatial(x, y, range, z) { // loudness, side and dullness of a sound at (x,y,z)
    if (x === undefined) return { g: 1, p: 0, d: 0 };
    const c = G.R.cam, dx = x - c.x, dy = y - c.y, d = Math.hypot(dx, dy, rise(x, y, z)), r = range || 140, e = 1 - d / r; if (e <= 0) return { g: 0, p: 0, d };
    const near = Math.min(1, d / 5); return { g: Math.min(1, REF / Math.max(REF, d)) ** 0.75 * Math.min(1, e * 2.2), p: clamp(((-dx * Math.sin(c.yaw) + dy * Math.cos(c.yaw)) / Math.max(1, d)) * 0.85 * near, -0.85, 0.85), d };
  }
  const dull = (d) => 18000 / (1 + (d / 55) ** 1.5);
  // pitch change of something driving towards or away from the listener
  let lx = 0, ly = 0, lvx = 0, lvy = 0;
  const doppler = (v) => { const dx = v.x - lx, dy = v.y - ly, d = Math.hypot(dx, dy, rise(v.x, v.y, v.z)); if (d < 1.5) return 1; return clamp(1 - (((v.vx || 0) - lvx) * dx + ((v.vy || 0) - lvy) * dy) / d / 340, 0.82, 1.22); };
  const pick = (a) => (Array.isArray(a) ? a[(Math.random() * a.length) | 0] : a), last = {};
  // one recording, once. o: x,y,range,gain,rate,vary,when,echo,to,dur
  function play(name, o = {}) {
    if (!ac) return true; name = pick(name); const b = B[name]; if (!b) return false;
    const sp = spatial(o.x, o.y, o.range, o.z), v = (o.gain === undefined ? 1 : o.gain) * sp.g; if (v < 0.004) return true;
    const t = ac.currentTime + (o.when || 0); if (last[name] && t - last[name] < 0.03 && t >= last[name]) return true; if (S.live > (phone ? 20 : 34) && v < 0.25) return true; last[name] = t;
    const s = ac.createBufferSource(); s.buffer = b; s.playbackRate.value = (o.rate || 1) * (1 + (Math.random() - 0.5) * (o.vary === undefined ? 0.07 : o.vary));
    const g = gain(v); let n = s; if (sp.d > 18) { const f = filt('lowpass', dull(sp.d), 0.4); n.connect(f); n = f; } n.connect(g); let e = g; if (sp.p) { const p = ac.createStereoPanner(); p.pan.value = sp.p; g.connect(p); e = p; } e.connect(o.to || (o.x === undefined ? own : world)); if (o.echo) g.connect(gain(o.echo, echo));
    if (o.dur) { g.gain.setValueAtTime(v, t + o.dur - 0.05); g.gain.linearRampToValueAtTime(0, t + o.dur); }
    s.start(t); if (o.dur) s.stop(t + o.dur + 0.02); S.live++; s.onended = () => { S.live--; e.disconnect(); }; S.played = (S.played || 0) + 1; if (S.log) S.log.push([name, +v.toFixed(3)]); return true;
  }
  S.play = play;
  // generated sounds (menu tones, and the way out when a recording is missing)
  function burst(o) {
    if (!ac) return; const sp = spatial(o.x, o.y, o.range, o.z); if (sp.g < 0.01) return; const t = ac.currentTime + (o.when || 0), s = ac.createBufferSource(); s.buffer = noiseBuf; const f = filt(o.type || 'lowpass', o.f0, o.q || 1), g = gain(0.0001, o.x === undefined ? own : world);
    f.frequency.setValueAtTime(o.f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, o.f1 || o.f0), t + o.dur); s.connect(f); f.connect(g); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime((o.gain || 0.5) * sp.g, t + (o.atk || 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur); s.start(t, Math.random() * 1.5); s.stop(t + o.dur + 0.05);
  }
  function tone(o) { if (!ac) return; const t = ac.currentTime + (o.when || 0), g = gain(0.0001, menu), os = ac.createOscillator(); os.type = o.type || 'sine'; os.frequency.setValueAtTime(o.f0, t); if (o.f1) os.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur); os.connect(g); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.gain || 0.3, t + (o.atk || 0.006)); g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur); os.start(t); os.stop(t + o.dur + 0.05); }
  const bar = (f, when, k = 1, d = 0.45) => { tone({ f0: f, dur: d, gain: 0.2 * k, when }); tone({ f0: f * 3.98, dur: d * 0.3, gain: 0.05 * k, when }); tone({ f0: f * 2, dur: d * 0.6, gain: 0.04 * k, when }); }; // a small wooden bar, soft
  S.burst = burst; S.tone = tone;
  const at = (e) => (e && e.x !== undefined ? e : e && e.veh ? e.veh : { x: undefined, y: undefined, z: undefined }), hs = (v) => (v.hs === undefined ? (v.hs = Math.random()) : v.hs);

  // ---------------- guns, blows, crashes ----------------
  const GUN = { pistol: ['pistol', 0.8, 1], katta: ['katta', 0.95, 1.05], shotgun: ['shotgun', 1, 0.95], ak: ['ak', 0.85, 1], smg: ['ak', 0.6, 1.25] };
  S.gun = function (k, x, y, z) { const q = GUN[k] || GUN.pistol, d = x === undefined ? 0 : spatial(x, y, 420, z).d; if (d > 110 && play('far', { x, y, z, range: 420, gain: 1.6 })) return; if (!play(q[0], { x, y, z, range: 420, gain: q[1], rate: q[2], echo: 0.55, vary: 0.05 })) burst({ dur: 0.2, f0: 5000, f1: 400, gain: 0.6, x, y, z, range: 200 }); if (k === 'shotgun') play('pump', { x, y, z, range: 40, gain: 0.7, when: 0.42 }); };
  S.rocket = (p) => { play('hiss', { x: p.x, y: p.y, z: p.z, range: 240, gain: 0.9, rate: 0.8, echo: 0.3 }); };
  S.explosion = function (x, y, r, z) { if (!ac) return; const big = clamp(r / 6, 0.6, 1.4), sp = spatial(x, y, 700, z); if (!play(['boom', 'boom2'], { x, y, z, range: 700, gain: 1.25 * big, rate: 1.08 - 0.12 * big, echo: 0.5 })) burst({ dur: 1.4, f0: 2200, f1: 60, gain: 1.2, x, y, z, range: 330, q: 0.5 }); if (sp.g > 0.05) { play('boom2', { x, y, z, range: 700, gain: 0.7 * big, rate: 0.7 }); if (sp.d < 60) play('glass2', { x, y, z, range: 90, gain: 0.5, when: 0.12 }); } };
  S.flame = function (p) { if (S.flameT && S.flameT > G.R.env.time) return; S.flameT = G.R.env.time + 0.12; burst({ dur: 0.2, f0: 1400, f1: 700, type: 'bandpass', gain: 0.3, x: p.x, y: p.y, z: p.z, range: 90 }); };
  S.zap = (p) => burst({ dur: 0.08, f0: 5000, f1: 2500, type: 'bandpass', q: 3, gain: 0.3, x: p.x, y: p.y, z: p.z, range: 60 });
  S.punch = (p) => { play('punch', { x: p.x, y: p.y, z: p.z, range: 60, gain: 0.8, vary: 0.2 }); play('body', { x: p.x, y: p.y, z: p.z, range: 60, gain: 0.3, rate: 1.3, vary: 0.2 }); };
  S.hurt = (p, dead) => { if (dead) S.pedDie(p); else S.pedHurt(p); };
  S.swing = (p) => { play(['swish', 'swish2'], { x: p.x, y: p.y, z: p.z, range: 40, gain: 0.9, vary: 0.25 }); }; S.throwSnd = (p) => { play('swish2', { x: p.x, y: p.y, z: p.z, range: 40, gain: 0.9 }); };
  S.glass = (e) => { const a = at(e); play(['glass', 'glass2'], { x: a.x, y: a.y, z: a.z, range: 110, gain: 0.8 }); };
  S.click = () => { play('dopen', { gain: 0.35, rate: 2.2 }); }; S.reload = () => { play('reload', { gain: 0.8 }); };
  S.crash = function (v, k) { // k = 0..1 how hard
    const a = at(v), t = ac ? ac.currentTime : 0; if (v && v.crT > t) return; if (v) v.crT = t + 0.13; const o = { x: a.x, y: a.y, z: a.z, range: 260, vary: 0.16 };
    if (k < 0.3) { if (!play(['metal', 'clang'], Object.assign(o, { gain: 0.35 + k, rate: 1.15, range: 120 }))) burst({ dur: 0.25, f0: 1800, f1: 140, gain: 0.7 * k, x: a.x, y: a.y, z: a.z }); }
    else { play(k > 0.65 ? 'crash1' : ['crash0', 'crash2'], Object.assign(o, { gain: 0.45 + 0.6 * k, echo: 0.25 })); play('thud', { x: a.x, y: a.y, z: a.z, range: 160, gain: 0.7 * k, rate: 0.8 }); if (k > 0.55) play('glass', { x: a.x, y: a.y, z: a.z, range: 120, gain: 0.6, when: 0.05 }); }
  };
  S.ping = (v) => { play('metal', { x: v.x, y: v.y, z: v.z, range: 100, gain: 0.35, rate: 1.9, vary: 0.3, dur: 0.22 }); }; S.hit = () => { };
  S.thud = (v) => { play(['thud', 'body'], { x: v.x, y: v.y, z: v.z, range: 110, gain: 0.75, vary: 0.15 }); };
  S.splash = (v) => { play('splash', { x: v.x, y: v.y, z: v.z, range: 140, gain: 0.8 }); };
  S.door = () => { play('dopen', { gain: 0.8 }); play(['dclose', 'dclose2'], { gain: 0.85, when: 0.42 }); };
  let skT = 0; S.skid = () => { if (ac) skT = ac.currentTime + 0.2; };
  S.horn = function (v) {
    const d = v.d, q = hs(v), o = { x: v.x, y: v.y, z: v.z, range: 300, gain: v.isPlayer ? 0.75 : 0.6, vary: 0, echo: 0.12 }, dp = doppler(v);
    if (d.two) play(q < 0.5 ? 'horn0' : 'horn3', Object.assign(o, { rate: (1.22 + q * 0.16) * dp, gain: o.gain * 0.75, dur: 0.42 }));
    else if (d.l > 6) play(q < 0.4 ? 'hornm' : q < 0.7 ? 'hornm2' : 'air', Object.assign(o, { rate: (0.92 + ((q * 7) % 1) * 0.12) * dp, range: 380 }));
    else if (d.tuk) play('horn0', Object.assign(o, { rate: (1.08 + q * 0.1) * dp, gain: o.gain * 0.8 }));
    else play(['horn0', 'horn1', 'horn2', 'horn3'][(q * 4) | 0], Object.assign(o, { rate: (0.93 + ((q * 13) % 1) * 0.14) * dp, dur: 0.5 + ((q * 5) % 1) * 0.35 }));
  };
  const VOX = { cow: ['cow0', 'cow1'], dog: ['dog0', 'dog1'], goat: ['goat0', 'goat1'], camel: ['cow1'] }, wom = (p) => /woman|girl|saree|lady|aunty/.test(p.m || ''), vr = (p) => 0.9 + hs(p) * 0.2;
  S.pedHurt = (p) => { play(wom(p) ? 'wom0' : 'man0', { x: p.x, y: p.y, z: p.z, range: 90, gain: 0.55, rate: vr(p), vary: 0.04 }); };
  S.pedDie = (p) => { if (p.sp) { play(VOX[p.sp] || 'cow1', { x: p.x, y: p.y, z: p.z, range: 120, gain: 0.7, rate: 1.1 }); return; } play(wom(p) ? 'wom1' : ['man1', 'man2', 'man3'], { x: p.x, y: p.y, z: p.z, range: 130, gain: 0.6, rate: vr(p), vary: 0.04 }); play('body', { x: p.x, y: p.y, z: p.z, range: 60, gain: 0.5, when: 0.4 }); };

  // ---------------- menu and rewards ----------------
  // ---------------- police: whistle, radio click, tyres, helicopter (all made here, no recordings) ----------------
  S.whistle = (p) => { if (!ac) return; const sp = spatial(p.x, p.y, 120, p.z); if (sp.g < 0.02) return; const t = ac.currentTime, g = gain(0.0001, world), o = ac.createOscillator(), w = ac.createOscillator(), m = gain(190); o.type = 'triangle'; o.frequency.value = 2750; w.type = 'square'; w.frequency.value = 34; w.connect(m); m.connect(o.frequency); o.connect(g); const v = 0.2 * sp.g; g.gain.setValueAtTime(0.0001, t); for (const [a, b] of [[0, 0.16], [0.24, 0.85]]) { g.gain.linearRampToValueAtTime(v, t + a + 0.02); g.gain.setValueAtTime(v, t + b - 0.05); g.gain.linearRampToValueAtTime(0.0001, t + b); g.gain.setValueAtTime(0.0001, t + b + 0.01); } o.start(t); w.start(t); o.stop(t + 0.95); w.stop(t + 0.95); burst({ type: 'bandpass', dur: 0.8, f0: 2900, f1: 2700, q: 2, gain: 0.1, x: p.x, y: p.y, z: p.z, range: 90 }); };
  S.squelch = (w = 0) => { burst({ type: 'bandpass', dur: 0.16, f0: 1900, f1: 1500, q: 0.8, gain: 0.14, when: w }); tone({ f0: 1250, dur: 0.07, gain: 0.05, type: 'square', when: w + 0.13 }); burst({ type: 'bandpass', dur: 0.1, f0: 2400, f1: 1800, q: 0.8, gain: 0.07, when: w + 0.22 }); };

  // ---------------- recorded voices of the police (data/voices.bin, made by tools/voices) ----------------
  // The file is fetched when the first policeman is near, a piece is unpacked when it is needed. S.vc: one, two = constables, a, b = control room, n = names
  let vA = null, vP = null, vO = 0, vD = null; const vB = new Map(), vOn = new Set();
  S.vLoad = () => vP || (vP = (async () => { try { const a = await (await fetch(G.url('data/voices.bin'))).arrayBuffer(), n = new DataView(a).getUint32(0, true); S.vc = JSON.parse(new TextDecoder().decode(new Uint8Array(a, 4, n))); vO = 4 + n; vA = a; } catch (e) { S.vFail = String(e); } })());
  const piece = async (i) => { let b = vB.get(i); if (b) { vB.delete(i); vB.set(i, b); return b; } const m = S.vc.c[i]; vD = vD || new OfflineAudioContext(1, 1, 32000); b = await vD.decodeAudioData(vA.slice(vO + m[0], vO + m[0] + m[1])); vB.set(i, b); if (vB.size > 40) vB.delete(vB.keys().next().value); return b; };
  // L: numbers of pieces, spoken one after the other. o: x, y, z, range, gain, rate, gap, w (wait), end (radio click after the last word)
  S.voice = async (L, o = {}) => { if (!ac || !vA || !L.length) return; let R; const id = {}; vOn.add(id); try { R = await Promise.all(L.map(piece)); } catch (e) { vOn.delete(id); return; } if (!vOn.has(id)) return; const sp = spatial(o.x, o.y, o.range, o.z), v = (o.gain || 1) * sp.g; if (v < 0.01) { vOn.delete(id); return; }
    const g = gain(v), r = o.rate || 1; let n = g, t = ac.currentTime + 0.02 + (o.w || 0); if (sp.d > 18) { const f = filt('lowpass', dull(sp.d), 0.4); n.connect(f); n = f; } if (sp.p) { const p = ac.createStereoPanner(); p.pan.value = sp.p; n.connect(p); n = p; } n.connect(o.x === undefined ? own : world); if (o.x !== undefined && sp.d > 6) g.connect(gain(0.25, echo));
    id.s = R.map((b) => { const s = ac.createBufferSource(); s.buffer = b; s.playbackRate.value = r; s.connect(g); s.start(t); t += b.duration / r + (o.gap || 0); return s; }); if (o.end) S.squelch(t - ac.currentTime); S.spoke = (S.spoke || 0) + 1; id.s[id.s.length - 1].onended = () => { vOn.delete(id); n.disconnect(); }; };
  S.vBusy = () => vOn.size; S.vHush = () => { for (const q of vOn) for (const s of q.s || []) try { s.stop(); } catch (e) { /* not started */ } vOn.clear(); };
  S.pop = (v) => { burst({ dur: 0.13, f0: 3000, f1: 220, gain: 0.8, x: v.x, y: v.y, z: v.z, range: 150 }); play('hiss', { x: v.x, y: v.y, z: v.z, range: 90, gain: 0.7, dur: 1.3 }); }; S.gunReload = (p) => { play('reload', { x: p.x, y: p.y, z: p.z, range: 40, gain: 0.6 }); };
  let hel = null; const heli = () => { const h = G.Heli && G.Heli.on; if (!h) { if (hel) { set(hel.g.gain, 0, 0.4); if (hel.g.gain.value < 0.002) { for (const q of hel.o) q.stop(); hel = null; } } return; } if (!hel) { const lp = filt('lowpass', 900, 0.5), pan = ac.createStereoPanner(), g = gain(0, pan); pan.connect(world); lp.connect(g); const n = ac.createBufferSource(); n.buffer = noiseBuf; n.loop = true; const chop = gain(0.42, lp), f = filt('lowpass', 620, 1.2); n.connect(f); f.connect(chop); const l = ac.createOscillator(), lg = gain(0.4); l.type = 'sawtooth'; l.frequency.value = 12.5; l.connect(lg); lg.connect(chop.gain); const b = ac.createOscillator(), bg = gain(0.3, lp); b.type = 'triangle'; b.frequency.value = 50; b.connect(bg); lg.connect(bg.gain); const w = ac.createOscillator(), wg = gain(0.022, lp); w.type = 'sawtooth'; w.frequency.value = 410; w.connect(wg); for (const q of [n, l, b, w]) q.start(); hel = { g, pan, lp, o: [n, l, b, w] }; } const s = spatial(h.x, h.y, 420, h.z); set(hel.g.gain, G.Game.live() ? 0.75 * s.g ** 0.7 : 0, 0.15); set(hel.pan.pan, s.p, 0.1); set(hel.lp.frequency, Math.min(2600, dull(s.d * 0.8)), 0.15); }; S.heliOn = () => !!hel;
  S.pickup = () => { play('coin', { gain: 0.7 }); bar(784, 0.02, 0.7); bar(1175, 0.1, 0.7); }; S.cash = S.cashRegister = () => { play('cash', { gain: 0.7, vary: 0 }); };
  S.beep = (f = 880) => bar(f, 0, 0.6, 0.18); S.ui = () => bar(1046, 0, 0.35, 0.09); S.shutter = () => { for (const [w, f] of [[0, 2600], [0.07, 1700]]) tone({ f0: f, dur: 0.03, gain: 0.14, when: w }); }; S.uiOk = () => { bar(784, 0, 0.5, 0.16); bar(1175, 0.07, 0.5, 0.24); };
  S.wanted = (l) => { play('blip', { gain: 0.5, rate: 0.96 + l * 0.03, vary: 0 }); };
  S.fanfare = () => { [523, 659, 784, 1046].forEach((f, i) => { bar(f, i * 0.12, 1, 0.6); bar(f / 2, i * 0.12, 0.6, 0.6); }); for (const f of [523, 784, 1046, 1318]) bar(f, 0.55, 0.8, 1.4); };
  S.fail = () => { [392, 330, 262, 196].forEach((f, i) => bar(f, i * 0.2, 1, 0.7)); play('bell1', { gain: 0.25, rate: 0.5, when: 0.75, vary: 0 }); };

  // ---------------- engines: several recordings of one motor at different speeds, blended ----------------
  // per kind: recordings from slow to fast, firing speed at idle and flat out, loudness, tone
  const ENG = {
    car: { L: ['idle', 'car0', 'car1', 'car2'], f: [29, 176], g: 0.85, lp: 1500 }, diesel: { L: ['dsl0', 'bus0', 'dsl2', 'dsl1'], f: [28, 128], g: 1.05, lp: 1700 },
    sport: { L: ['idle', 'car0', 'car1', 'car2'], f: [36, 260], g: 1.25, lp: 2600 }, bike: { L: ['moto0', 'moto1', 'moto2', 'two1'], f: [13, 50], g: 0.75, lp: 2600 }, thump: { L: ['moto0', 'moto1', 'moto2'], f: [9.2, 33], g: 1.05, lp: 1900 },
    auto: { L: ['two0', 'moto1', 'moto2', 'two1'], f: [13, 42], g: 0.8, lp: 2200 }, tank: { L: ['dsl0', 'bus0', 'dsl2'], f: [18, 60], g: 1.3, lp: 900 }, ev: { L: [], f: [1, 2], g: 0.5, lp: 4000 }, train: { L: ['train'], f: [1, 1], g: 1.5, lp: 6000 },
  };
  const srcLoop = (n, to) => { const s = ac.createBufferSource(), m = M[n]; s.buffer = B[n]; s.loop = true; s.loopStart = m.l[0]; s.loopEnd = m.l[1]; const g = gain(0, to); s.connect(g); s.start(0, m.l[0] + Math.random() * (m.l[1] - m.l[0])); return keep({ s, g, f: m.f || 1, k: 0, to }); };
  // an endless sound costs work even at volume 0. So a silent one is taken off the line after a moment and put back when it is heard again
  const loops = new Set(), keep = (q) => { q.on = 1; q.z = ac.currentTime + 0.5; loops.add(q); return q; };
  const vol = (q, v, tc) => { if (v > 0.0006) { q.z = 0; if (!q.on) { q.g.connect(q.to); q.on = 1; } } else { v = 0; if (!q.z) q.z = ac.currentTime + Math.max(0.4, tc * 7); } set(q.g.gain, v, tc); };
  let slT = 0; const sleep = (dt) => { if ((slT -= dt) > 0) return; slT = 0.25; for (const q of loops) if (q.on && q.z && ac.currentTime > q.z) { q.g.disconnect(); q.on = 0; } }; S.loops = loops;
  const set = (p, v, tc) => { if (Math.abs(p._v - v) < 0.002 * Math.abs(v) + 1e-5) return; p._v = v; p.setTargetAtTime(v, ac.currentTime, tc); };
  function voice() { const pan = ac.createStereoPanner(), g = gain(0, pan), lp = filt('lowpass', 1500, 0.6, g); return { g, pan, lp, L: [], v: null, kind: '' }; }
  function fit(e, kind) { if (e.kind === kind) return; for (const q of e.L) { loops.delete(q); q.g.gain.setTargetAtTime(0, ac.currentTime, 0.02); q.s.stop(ac.currentTime + 0.15); } e.kind = kind; e.L = kind && ENG[kind] ? ENG[kind].L.filter((n) => B[n]).map((n) => srcLoop(n, e.lp)) : []; if (kind === 'ev') { e.L = [1, 1.51].map((m) => { const o = ac.createOscillator(), g = gain(0, e.lp); o.type = 'sine'; o.connect(g); o.start(); return keep({ s: o, g, f: m, k: 0, to: e.lp }); }); e.L.push(srcLoop('road', filt('highpass', 320, 0.5, e.lp))); } }
  let road, air, sk1, sk2, amb = null, ground, sir = [];
  // the street recording has vehicles rushing past in it, which sounds wrong on an empty road: keep only its quiet part, joined softly into a loop
  const calm = (n, t0, t1) => { const b = B[n]; if (!b || b.duration < t1) return; const r = b.sampleRate, a = Math.floor(t0 * r), L = Math.floor((t1 - t0) * r), F = Math.floor(0.6 * r), o = ac.createBuffer(1, L - F, r), s = b.getChannelData(0), d = o.getChannelData(0); for (let i = 0; i < L - F; i++) { const k = i < F ? i / F : 1; d[i] = (s[a + i] * Math.sqrt(k) + (i < F ? s[a + L - F + i] * Math.sqrt(1 - k) : 0)) * 2.2; } B[n] = o; M[n] = Object.assign({}, M[n], { l: [0, (L - F) / r] }); };
  // how much real traffic moves around the listener: 0 none, 1 a busy road
  const every = () => (G.Net.cars.length ? G.Veh.list.concat(G.Net.cars) : G.Veh.list); let cars = 0; const flow = () => { let n = 0; const c = G.R.cam; for (const v of every()) { if (v.isPlayer || v.dead || !v.driver || Math.abs(v.fwd || 0) < 1.5) continue; const d = Math.hypot(v.x - c.x, v.y - c.y, rise(v.x, v.y, v.z)); if (d < 160) n += (1 - d / 160) ** 2; } return clamp(n / 3.5, 0, 1); };
  function start() { // once the recordings are in
    S.max = phone ? 4 : 6; for (let i = 0; i < S.max; i++) S.voices.push(voice());
    road = srcLoop('road', filt('lowpass', 3000, 0.4, own)); air = srcLoop('wind', filt('highpass', 260, 0.4, own)); sk1 = srcLoop('skid', own); sk2 = srcLoop('skid2', own);
    amb = {}; ground = filt('lowpass', 18000, 0.4, world); const bus = gain(1, ground); calm('street', 2.3, 7.8); for (const k of ['street', 'traffic', 'crowd', 'wind', 'cricket', 'parrot']) amb[k] = srcLoop(k, k === 'wind' ? filt('highpass', 220, 0.4, world) : bus); // without its deep rumble, which sounds like a road
    for (let i = 0; i < 2; i++) { const pan = ac.createStereoPanner(), g = gain(0, pan), lp = filt('lowpass', 9000, 0.4, g); pan.connect(world); sir.push({ g, pan, lp, k: '', q: null }); }
  }
  let engT = 0, mine = null, bootT = 0, px = 0, py = 0, sd = 0, wasAir = 0;
  const kindOf = (v) => { const k = v.rail ? 'train' : v.d.snd || 'car'; return ENG[k] ? k : ''; };
  function engines(dt) {
    const c = G.R.cam, P = G.Player; engT -= dt;
    if (engT <= 0) { engT = 0.3; const near = []; for (const v of every()) { if ((v.dead && !v.fire) || (!v.driver && !v.isPlayer && !(v.fire > 0))) continue; const kind = kindOf(v); if (!kind) continue; const d2 = (v.x - c.x) ** 2 + (v.y - c.y) ** 2 + rise(v.x, v.y, v.z) ** 2; if (d2 < 150 * 150) near.push([v.isPlayer ? -1 : S.voices.some((e) => e.v === v) ? d2 * 0.6 : d2, v]); } // who is heard already stays, or cars would cut each other off
      near.sort((a, b) => a[0] - b[0]); const ch = near.slice(0, S.max).map((e) => e[1]); for (const e of S.voices) if (e.v && !ch.includes(e.v)) e.v = null; for (const v of ch) if (!S.voices.some((e) => e.v === v)) { const e = S.voices.find((x) => !x.v); if (e) { e.v = v; e.fade = 0; fit(e, kindOf(v)); } } }
    for (const e of S.voices) {
      const v = e.v; if (!v) { set(e.g.gain, 0, 0.08); if (e.on && ac.currentTime > (e.z = e.z || ac.currentTime + 0.7)) { e.pan.disconnect(); e.on = 0; } continue; } const d = v.d, me = v.isPlayer, E = ENG[e.kind] || ENG.car, sp = Math.abs(v.fwd || 0); e.fade = Math.min(1, e.fade + dt * 4);
      e.z = 0; if (!e.on || e.own !== me) { e.own = me; e.on = 1; e.pan.disconnect(); e.pan.connect(me ? own : world); }
      let r, thr; if (me && v.rpm !== undefined) { r = clamp(v.rpm, 0, 1); thr = Math.max(0, v.ctl.thr); if (v.sh > 0) thr *= 0.25; if (v.d.two && v.ctl.thr < 0 && v.fwd > 1) thr = 0; }
      else { const q = clamp(sp / (d.topM * 0.9), 0, 1), gr = Math.min(3, Math.floor(q * 4)); r = sp < 0.4 ? 0.06 : 0.16 + ((q * 4) % 1) * (0.34 + gr * 0.04) + gr * 0.06; const ac2 = (sp - (e.ps || 0)) / Math.max(dt, 0.001); e.th = (e.th || 0) + (clamp(0.25 + ac2 * 0.3, 0, 1) - (e.th || 0)) * Math.min(1, dt * 4); thr = sp < 0.4 ? 0 : e.th; } e.ps = sp; e.r = (e.r || 0) + (r - (e.r || 0)) * Math.min(1, dt * 14); r = e.r;
      const s = spatial(v.x, v.y, 170, v.z), dp = me ? 1 : doppler(v), one = 0.94 + hs(v) * 0.12, big = d.l > 6 ? 0.86 : 1;
      if (e.kind === 'ev') { for (const q of [0, 1]) { set(e.L[q].s.frequency, (210 + sp * 26) * e.L[q].f * dp, 0.06); vol(e.L[q], clamp(sp / 3, 0, 1) * (0.018 + 0.03 * thr) * (q ? 0.5 : 1), 0.1); } vol(e.L[2], clamp(sp / 14, 0, 1.2) * 0.9, 0.12); set(e.L[2].s.playbackRate, (1.15 + sp / 30) * dp, 0.1); } // an electric motor: a faint whine and the tyres
      else if (e.kind === 'train') { const k = clamp(sp / 9, 0, 1); vol(e.L[0], k, 0.2); set(e.L[0].s.playbackRate, (0.7 + sp / 40) * dp, 0.1); }
      else { const f = (E.f[0] + (E.f[1] - E.f[0]) * r) * one * big, n = e.L.length; let i = 0; while (i < n - 2 && f > e.L[i + 1].f) i++; const lo = e.L[i], hi = e.L[i + 1], x = hi ? clamp(Math.log(f / lo.f) / Math.log(hi.f / lo.f), 0, 1) : 0;
        for (let j = 0; j < n; j++) { const q = e.L[j], k = j === i ? Math.cos((x * Math.PI) / 2) : j === i + 1 ? Math.sin((x * Math.PI) / 2) : 0; if (k !== q.k || k) { q.k = k; vol(q, k, 0.045); set(q.s.playbackRate, clamp(f / q.f, 0.4, 2.6) * dp, 0.04); } } }
      const boot = me && bootT > 0 ? 0 : 1, v0 = E.g * (0.34 + 0.3 * r + 0.5 * thr) * (v.fire > 0.5 ? 0.6 : 1); set(e.g.gain, v0 * e.fade * boot * (me ? (cabin ? 0.75 : 0.8) : 0.85 * s.g), 0.06); set(e.pan.pan, me ? 0 : s.p, 0.1);
      set(e.lp.frequency, Math.min(me ? 12000 : dull(s.d), (E.lp + 5200 * thr + 3000 * r) * (me && cabin ? 0.3 : 1)), 0.07);
    }
    // our own vehicle: starter, tyres on the road, wind, squeal
    const v = P && (P.veh || (P.ride && (P.ride.pas || P.ride.q) && P.ride.v)); if (v !== mine) { if (v && !v.dead && v === P.veh) { const k = v.d.snd || 'car'; if (k !== 'ev' && k !== 'none' && Math.abs(v.fwd || 0) < 1.5) { bootT = v.d.two ? 0.45 : 0.75; play('start', { gain: 0.6, rate: v.d.two ? 1.4 : v.d.l > 6 ? 0.8 : 1.05, dur: bootT + 0.5 }); } } mine = v; } if (bootT > 0) bootT -= dt;
    const sp = v ? Math.hypot(v.vx, v.vy) : 0, open = v && (v.d.two || v.d.tuk || v.d.pedal), gr = v && !v.air ? 1 : 0; vol(road, gr * clamp(sp / 32, 0, 1) ** 1.2 * (cabin ? 0.75 : 0.5), 0.12); set(road.s.playbackRate, 0.72 + sp / 48, 0.12); const wd = !v && P && P.fly ? Math.min(45, P.fa || 0) : sp; vol(air, clamp((wd - 6) / 36, 0, 1) ** 1.6 * (open ? 1.7 : cabin ? 0.5 : v ? 0.8 : 0.3), 0.2); set(air.s.playbackRate, 0.9 + wd / 60, 0.2);
    const on = ac.currentTime < skT && v && !v.air ? clamp(sp / 14, 0.25, 1) : 0; vol(sk1, on * 0.34, on ? 0.03 : 0.09); vol(sk2, on * 0.42, on ? 0.03 : 0.09); if (on) { set(sk1.s.playbackRate, 0.86 + sp / 90, 0.08); set(sk2.s.playbackRate, 0.9 + sp / 110, 0.08); }
  }
  // ---------------- sirens: the two nearest ----------------
  let sirT = 0;
  function sirens(dt) {
    sirT -= dt; if (sirT <= 0) { sirT = 0.25; const a = []; for (const v of every()) if (v.siren && !v.dead && !v.quiet) a.push([(v.x - lx) ** 2 + (v.y - ly) ** 2, v]); a.sort((p, q) => p[0] - q[0]); const ch = a.slice(0, 2).map((q) => q[1]); for (const e of sir) if (!ch.includes(e.v)) e.v = null; for (const v of ch) if (!sir.some((e) => e.v === v)) { const e = sir.find((q) => !q.v); if (e) e.v = v; } }
    for (const e of sir) { const v = e.v; if (!v) { set(e.g.gain, 0, 0.12); if (e.q && e.g.gain.value < 0.002) { loops.delete(e.q); e.q.s.stop(); e.q = null; e.k = ''; } continue; } const k = v.id === 'ambulance' ? 'yelp' : 'wail'; if (e.k !== k) { if (e.q) { loops.delete(e.q); e.q.s.stop(); } e.q = srcLoop(k, e.lp); e.q.z = 0; e.q.g.gain.value = 1; e.k = k; }
      const s = spatial(v.x, v.y, 420, v.z); set(e.g.gain, 0.42 * (v.isPlayer ? 0.8 : s.g ** 0.8), 0.08); set(e.pan.pan, v.isPlayer ? 0 : s.p, 0.1); set(e.lp.frequency, dull(s.d * 0.7), 0.1); set(e.q.s.playbackRate, (0.96 + hs(v) * 0.08) * doppler(v), 0.05); }
  }
  // ---------------- footsteps ----------------
  function steps() {
    const p = G.Player; if (!p || p.veh || p.dead || p.fly) { if (p) { px = p.x; py = p.y; } wasAir = 0; return; } const m = Math.hypot(p.x - px, p.y - py); px = p.x; py = p.y; if (m > 3) return;
    if (p.air) { wasAir = 1; return; } if (wasAir) { wasAir = 0; play(['step0', 'thud'], { gain: 0.35 }); } const run = p.v > 5, st = Math.floor(((p.ph || 0) - 1.2) / Math.PI); if (st === sd || p.v < 0.3) return; sd = st;
    const W = G.W, e = W.nearestEdge(p.x, p.y, 9), hard = p.z > W.terr(p.x, p.y) + 0.2 || W.densAt(p.x, p.y) > 110 || (e && e.d !== undefined && e.d < 6); play(hard ? ['step1', 'step2', 'step3', 'step0'] : ['sand0', 'sand1', 'sand2', 'sand3'], { gain: run ? 0.42 : 0.26, vary: 0.2, rate: run ? 1.08 : 1 });
  }
  // ---------------- the city around ----------------
  let oneT = 3, temples = null, atT = 0, here = { dens: 0, veg: 0, old: 0, h: 0 };
  S.act = (h) => 0.1 + 0.9 * sst(5.3, 9, h) * (1 - sst(20.6, 23.4, h)); // how busy the streets are
  // how high the listener is above the ground. The higher, the quieter and duller the city below: voices go first, the road last
  const high = () => { const c = G.R.cam; return Math.max(0, (c.z || 0) - G.W.terr(c.x, c.y)); }, low = (top) => 1 - sst(7, top, here.h);
  S.ambient = function (dt) {
    if (!amb) return; const W = G.W, c = G.R.cam, h = G.tod || 12, live = G.Game.live() && W.ready, night = G.R.env.night || 0, dust = G.R.env.dust || 0; atT -= dt;
    if (atT <= 0 && W.ready) { atT = 0.5; here.dens = W.densAt(c.x, c.y) / 255; here.veg = W.vegAt ? clamp(W.vegAt(c.x, c.y) / 255, 0, 1) : 0; here.old = W.inOldCity && W.inOldCity(c.x, c.y) ? 1 : 0; here.h = high(); cars = flow(); set(ground.frequency, dull(here.h * 1.4), 0.5); }
    const a = S.act(h), D = here.dens, on = live ? 1 : G.state === 'title' && W.ready ? 0.35 : 0, st = a * sst(0.4, 0.85, D) * low(80);
    const ride = G.Player && G.Player.veh ? 0.4 : 1, lv = { street: st * 0.55 * ride, traffic: cars * a * 0.32 * ride * low(150), crowd: a * sst(0.55, 0.9, D + here.old * 0.15) * 0.4 * low(55) * ride, wind: 0.13 + 0.17 * (1 - D) * low(90) + dust * 0.9, cricket: sst(0.45, 0.95, night) * (1 - 0.65 * D) * 0.6 * low(50), parrot: clamp(here.veg * 1.6, 0, 1) * (sst(5.8, 6.6, h) * (1 - sst(8.6, 10, h)) + sst(16, 17, h) * (1 - sst(18.6, 19.2, h))) * 0.55 * low(70) };
    for (const k in lv) vol(amb[k], lv[k] * on, 0.7);
    if (!live || here.h > 130) return; oneT -= dt; if (oneT > 0) return; oneT = 1.6 + Math.random() * 5;
    const near = (r0, r1) => { const q = Math.random() * 6.283, r = r0 + Math.random() * (r1 - r0); return { x: c.x + Math.cos(q) * r, y: c.y + Math.sin(q) * r }; };
    if (!temples && G.HUD && G.HUD.places) temples = G.HUD.places.filter((q) => /mandir|temple|devi|shiv|ganesh|balaji|hanuman|masuriya|jasol|mata/i.test(q.n || ''));
    const day = 1 - night, puja = (h > 5.5 && h < 8.5) || (h > 18 && h < 20.5), T = temples && temples.find((q) => Math.hypot(q.x - c.x, q.y - c.y) < 170);
    const beast = G.Life.list.filter((q) => q.sp && VOX[q.sp] && q.st !== 'dead' && Math.hypot(q.x - c.x, q.y - c.y) < 45), one = beast.length && beast[(Math.random() * beast.length) | 0];
    const W2 = [[T ? (puja ? 1.6 : 0.35) : puja && D > 0.3 ? 0.12 : 0, () => play(puja ? 'bells' : 'bell1', Object.assign(T ? { x: T.x, y: T.y } : near(60, 110), { range: 190, gain: T ? 1.1 : 0.8, vary: 0.03 }))], [day * 0.55, () => play(['crow0', 'crow1', 'crow2'], Object.assign(near(12, 60), { range: 130, gain: 0.55 }))], [one ? 0.5 : 0, () => play(VOX[one.sp], { x: one.x, y: one.y, z: one.z, range: 90, gain: 0.7, rate: vr(one) })], [night * 0.6 + 0.08, () => play(['dog0', 'dog1', 'dog2'], Object.assign(near(35, 95), { range: 170, gain: 0.75 }))], [a * D * 0.9 * cars, () => play(['horn0', 'horn1', 'horn2', 'horn3', 'hornm2'], Object.assign(near(60, 130), { range: 240, gain: 0.55, vary: 0.2, dur: 0.6, echo: 0.2 }))], [a * D * 0.25, () => play('cycle', Object.assign(near(8, 35), { range: 70, gain: 0.35 }))], [h > 4.2 && h < 7.6 ? 0.7 : 0, () => play('cock', Object.assign(near(50, 120), { range: 190, gain: 0.8 }))], [here.old * day * 0.12, () => play(['goat0', 'goat1'], Object.assign(near(15, 45), { range: 90, gain: 0.5 }))]];
    let t = 0; for (const q of W2) t += q[0] *= low(130); let r = Math.random() * Math.max(t, 0.9); for (const q of W2) { r -= q[0]; if (r <= 0) { q[1](); break; } }
  };
  S.update = function (dt) {
    if (!ac) return; watch(dt); if (!amb) return; sleep(dt); const c = G.R.cam, P = G.Player; if (dt > 0.0005) { const k = Math.min(1, dt * 8), nx = (c.x - lx) / dt, ny = (c.y - ly) / dt; if (Math.abs(nx) < 120 && Math.abs(ny) < 120) { lvx += (nx - lvx) * k; lvy += (ny - lvy) * k; } else lvx = lvy = 0; } lx = c.x; ly = c.y;
    const v = P && P.veh, inn = v && P.fp && !v.d.two && !v.d.tuk && !v.d.pedal ? 1 : 0; if (inn !== cabin) { cabin = inn; wlp.frequency.setTargetAtTime(cabin ? 1500 : 20000, ac.currentTime, 0.08); world.gain.setTargetAtTime(cabin ? 0.7 : 1, ac.currentTime, 0.08); }
    if (G.Game.live()) { engines(dt); sirens(dt); heli(); steps(); } else { for (const e of S.voices) set(e.g.gain, 0, 0.1); for (const e of sir) set(e.g.gain, 0, 0.1); for (const q of [road, air, sk1, sk2]) vol(q, 0, 0.1); }
    S.ambient(dt); if (G.Radio && G.Radio.update) G.Radio.update(dt);
  };
  S.suspend = function () { want = false; if (ac && ac.state === 'running') ac.suspend(); };
  S.resume = function () { want = true; wake(); };
  S.tap = () => { const n = ac.createAnalyser(); n.fftSize = 32768; comp.connect(n); return n; }; // for tests: what comes out of the speakers
})();
