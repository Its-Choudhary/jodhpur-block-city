// One city for everybody online: traffic, people on foot, animals, police, buses and the time of day are the same for all.
// Every vehicle and person is moved by exactly one player's game, its owner. A few times a second the owner tells the players
// close by where it is, and their games show it (a "guest", .net = number of the owner + 1). Who is much closer, hits it or gets in
// becomes the new owner; each change raises its version, and the highest version counts. Parked vehicles and visitors who
// stand at a famous place are the same everywhere by themselves and are only told about once something happened to them.
(function () {
  const G = window.G, W = G.W, V = G.Veh, L = G.Life, T = G.Traffic, P = G.Phys, R = G.R, N = G.Net, S = G.Bus, pl = G.Player, hyp = Math.hypot, cl = G.clamp, PI = Math.PI;
  const X = (G.Share = { on: 0, sec: 0, mates: [], hold: 0, off: null, cars: new Map(), men: new Map(), holes: [], took: 0, lost: 0, sent: 0 });
  const REACH = 620, SEE = 280, WALK = 130, KIND = Object.keys(V.D), BODY = ['man', 'woman', 'turban', 'hero', 'cop', 'commando', 'guard', 'cow', 'dog', 'goat', 'camel', 'peacock', ...G.Dress.CB], BEAST = { cow: 1, dog: 1, goat: 1, camel: 1, peacock: 1 };
  const ITEM = [null, 'lathi', 'gun', 'rifle', 'phone', 'snack', 'bat', 'talwar', 'pump', 'smg'], TEAM = [0, 'cop', 'goon'];
  const SIG = (() => { let h = 9; for (const c of KIND.join() + BODY.join() + ITEM.join() + (G.BUSDATA ? G.BUSDATA.lines.map((l) => l.id + l.w.length + l.d[0].length).join() : '')) h = (h * 31 + c.charCodeAt(0)) & 0xffffff; return h & 255; })(); // another game version has other lists: do not mix them
  // what a vehicle is doing
  const DRIVER = 1, RAIL = 2, PARKED = 4, DEAD = 8, SIREN = 16, BRAKE = 32, FIRE = 64, SMOKE = 128, BUSY = 256, LOCKED = 512, HIDDEN = 1024, COP = 2048, HORN = 4096, DOORS = 8192, QUIET = 16384, HOT = 32768;
  // and a person
  const DOWN = 1, GONE = 2, WORK = 4, HID = 8, AWAY = 16;
  const at = { x: 0, y: 0, a: 0, z: 0 }, ms = () => performance.now() - (X.off || 0), me = () => N.id; X.time = ms; const beats = (va, oa, vb, ob) => { const d = (va - vb) & 255; return d ? d < 128 : oa < ob; };
  const looks = new Map(), tomb = new Map(); let gen = 1, cnt = (Math.random() * 1024) | 0, joinT = -1e9, tM = 0, tR = 0, tE = 0, tP = 0, pings = 0, ring = 0, leaving = 0, best = 1e9;
  const idFor = (M) => { for (let i = 0; i < 1024; i++) { const n = (me() << 10) | (cnt = (cnt + 1) & 1023); if (!M.has(n) && !tomb.has(n)) return n; } return 0; };
  const active = (q) => q.wT !== undefined && ms() - q.wT < 1700;

  // ---------------------------------------------------------------- one clock
  // the server tells the time; half of the way there and back is taken off
  X.word = (o) => {
    if (o.t === 'in') { if (o.now) { X.off = offT = performance.now() - o.now; best = 1e9; } joinT = ms(); pings = 0; tP = 0; }
    else if (o.t === 'p') { const t = performance.now(), r = t - o.c; if (r < best + 15) { best = Math.min(best, r); offT = t - (o.now + r / 2); if (Math.abs(offT - X.off) > 400) X.off = offT; } best += 2; X.rtt = r; }
    else if (o.t === 'ev') heard(o);
  };
  // Other players, their traffic and their people are shown a moment late: X.delay = how old reports are when they arrive, and 0.13 s more. Then there is nearly always a report
  // before and one after the moment that is shown, and the way between them is known. Guessing ahead (X.guess) turned a small bend into a big one and pulled the picture back afterwards.
  // The owner works out the same guess and sends a new report as soon as it is wrong (X.urgent): few messages on a straight road, many in a bend. The playback clock PT never jumps, it runs a little faster or slower.
  let offT = null, lastT = 0, fc = 0, fp = 0, PT = 0, need = 230; X.delay = 330; X.lead = -130; X.at = () => PT; X.epoch = (st) => { const n = ms(); return n + ((((st - (n % 4294967296) + 2147483648) % 4294967296) + 4294967296) % 4294967296) - 2147483648; };
  X.tick = () => {
    const t = performance.now(), el = Math.min(300, t - lastT); lastT = t; if (X.off === null) return; if (offT !== null) X.off += cl(offT - X.off, -el, el) * (ms() - joinT < 5000 ? 0.15 : 0.02); fp = fc; fc = ms(); X.delay += cl(cl(need - X.lead, 0, 700) - X.delay, -el * 0.05, el * 0.05);
    const to = fc - X.delay; PT += el; const d = to - PT; if (Math.abs(d) > 900) PT = to; else PT += cl(d * el * 0.0015, -el * 0.06, el * 0.06);
  };
  // h seconds after report a (p: the one before it). It goes on turning and changing its speed for a moment, and rolls out when nothing more comes (the line is slow)
  const guess = (X.guess = (p, a, h, K) => {
    const o = wT; K = K || 0; o.s = o.e = a; o.k = 0; const T = p ? (a.t - p.t) / 1000 : 0, ok = T > 0.03 && T < 1.3, dv = ok ? a.v - p.v : 0, h2 = Math.min(h, 0.45); let dir = a.a, yr = ok ? cl(G.angDiff(p.a, a.a) / T, -2.5, 2.5) : 0, ac = Math.abs(dv) > 0.6 ? cl(dv / T, -9, 6) * 0.8 : 0;
    let x = a.x - Math.cos(a.a) * K, y = a.y - Math.sin(a.a) * K, z = a.z; if (Math.abs(a.v) < 0.15) { ac = 0; yr = 0; }
    if (ok && Math.abs(a.v) >= 0.15) { const dx = a.x - p.x, dy = a.y - p.y, d = hyp(dx, dy), v = (a.v + p.v) / 2, m = Math.abs(v) * T, c = Math.cos(a.a - yr * T * 0.5), s = Math.sin(a.a - yr * T * 0.5); if (d > 0.15 && d > m * 0.5 && (dx * c + dy * s) * Math.sign(v || 1) < 0.8 * d) { dir = Math.atan2(dy, dx) + (a.v < 0 ? PI : 0); yr = 0; } /* sliding or walking sideways: on in that direction */ }
    if (ac * a.v < 0 && Math.abs(a.v) < -ac * Math.sign(a.v) * h2) ac = (-a.v / h2) * 0.999; // braking ends at a standstill, not in reverse
    const v1 = a.v + ac * h2, on = h > h2 ? Math.min(h, 1.9) - h2 : 0, out = on > 0.8 ? on - 0.8 : 0, d = (a.v + v1) * 0.5 * h2, g = v1 * (on - (out * out) / 1.4), w = dir + yr * h2 * 0.5, e = dir + yr * h2; o.d = e; o.v = v1 * (1 - out / 0.7);
    o.x = x + Math.cos(w) * d + Math.cos(e) * g; o.y = y + Math.sin(w) * d + Math.sin(e) * g; o.a = a.a + (dir === a.a ? yr * h2 : 0); if (ok) { const vz = (a.z - p.z) / T; if (Math.abs(vz) < 0.5 * Math.abs(a.v) + 0.3 || a.f & 16) z += cl(vz, -15, 15) * Math.min(h, 0.6); } o.z = z; return o;
  });
  const wT = { x: 0, y: 0, z: 0, a: 0, v: 0, d: 0, s: null, e: null, k: 0 };
  // the place on the way at the time PT: a curve through the two reports around it that also has their speeds
  // B.k: how far the back axle is behind the middle. The back axle always rolls straight ahead, so the way of a vehicle is worked out for that point
  const where = (B) => { const w = roll(B); if (B.k) { w.x += Math.cos(w.a) * B.k; w.y += Math.sin(w.a) * B.k; } return w; };
  const roll = (B) => { const pt = PT - (B.w || 0); /* people turn on the spot: they are shown a little later still */ const K = B.k || 0, xa = (p) => p.x - Math.cos(p.a) * K, ya = (p) => p.y - Math.sin(p.a) * K;
    let i = B.length - 1; while (i > 0 && B[i].t > pt) i--; const a = B[i], b = B[i + 1], o = wT; o.s = a; o.e = b || a; o.k = 0;
    if (b && pt >= a.t) {
      const T = (b.t - a.t) / 1000, u = (pt - a.t) / (b.t - a.t), ax0 = xa(a), ay0 = ya(a), dx = xa(b) - ax0, dy = ya(b) - ay0, d = hyp(dx, dy); let ax = Math.cos(a.a) * a.v * T, ay = Math.sin(a.a) * a.v * T, bx = Math.cos(b.a) * b.v * T, by = Math.sin(b.a) * b.v * T; const mx = (ax + bx) / 2, my = (ay + by) / 2, m = hyp(mx, my);
      if (T > 1.3 || Math.abs(m - d) > 0.35 * d + 0.12 || mx * dx + my * dy < 0.8 * m * d) { ax = bx = dx; ay = by = dy; } // sliding, pushed, walking sideways: straight on
      const u2 = u * u, u3 = u2 * u, h1 = u3 - 2 * u2 + u, h2 = 3 * u2 - 2 * u3, h3 = u3 - u2; o.x = ax0 + h1 * ax + h2 * dx + h3 * bx; o.y = ay0 + h1 * ay + h2 * dy + h3 * by; o.z = a.z + (b.z - a.z) * u; o.a = a.a + G.angDiff(a.a, b.a) * u; o.v = a.v + (b.v - a.v) * u; o.d = Math.abs(ax - dx) + Math.abs(ay - dy) < 1e-9 && d > 0.05 ? Math.atan2(dy, dx) + (o.v < 0 ? PI : 0) : o.a; o.k = u; return o;
    }
    // before the first report: roll up to it. After the last: where it should be by now
    if (pt >= a.t) return guess(B[i - 1], a, (pt - a.t) / 1000, K); const h = Math.max(-1, (pt - a.t) / 1000); o.x = xa(a) + Math.cos(a.a) * a.v * h; o.y = ya(a) + Math.sin(a.a) * a.v * h; o.z = a.z; o.a = a.a; o.v = a.v; o.d = a.a; return o;
  };
  // a new report for o (o.B: the reports). If the picture was somewhere else, the difference o.ex, o.ey, o.ez fades away slowly
  X.push = (o, s) => {
    const B = o.B, l = B[B.length - 1]; if (l && s.t <= l.t) return false; const had = B.length > 0, k = l ? (s.t - l.t) / 1000 : 0; let bx = o.x, by = o.y, bz = o.z, ba = o.a, vx = 0, vy = 0; if (had) { const w = where(B); bx = w.x; by = w.y; bz = w.z; ba = w.a; vx = w.v * Math.cos(w.d); vy = w.v * Math.sin(w.d); } if (l && (k > 2.6 || hyp(s.x - l.x, s.y - l.y) > 25 + Math.abs(s.v) * k * 1.6)) { B.length = 0; o.ex = o.ey = o.ez = o.ea = o.ux = o.uy = 0; bx = undefined; } B.push(s); B.w = s.v !== undefined && (s.walk || (s.f !== undefined && !(s.f & 1))) ? 70 : 0; if (B.length > 14) B.shift();
    if (bx !== undefined && (had || o.inl)) { const w = where(B); o.ex = (o.ex || 0) + bx - w.x; o.ey = (o.ey || 0) + by - w.y; o.ez = (o.ez || 0) + bz - w.z; o.ea = cl((o.ea || 0) + G.angDiff(w.a, ba), -1.2, 1.2); if (hyp(o.ex, o.ey) > 9) o.ex = o.ey = o.ez = o.ux = o.uy = 0; else if (had) { o.ux = cl((o.ux || 0) + vx - w.v * Math.cos(w.d), -6, 6); o.uy = cl((o.uy || 0) + vy - w.v * Math.sin(w.d), -6, 6); } } return true;
  };
  // where to show o in this frame
  // The difference between the picture and a new report goes away like a soft spring that starts with the speed of the picture: no jerk. Who stands is moved back so slowly that nobody sees it.
  X.play = (o, dt) => {
    const w = where(o.B), e = hyp(o.ex || 0, o.ey || 0);
    if (Math.abs(w.v) < 0.4) { o.ux = o.uy = 0; if (e > 0.001) { const f = Math.max(0, 1 - Math.min(e * (1 - Math.exp(-dt * 4.5)), (e < 1.5 ? 0.2 : 0.6 + (e - 1) * 3) * dt) / e); o.ex *= f; o.ey *= f; } else o.ex = o.ey = 0; }
    else { const k = 6, q = Math.exp(-k * dt), a = (o.ux || 0) + k * (o.ex || 0), b = (o.uy || 0) + k * (o.ey || 0); o.ex = ((o.ex || 0) + a * dt) * q; o.ey = ((o.ey || 0) + b * dt) * q; o.ux = ((o.ux || 0) - k * a * dt) * q; o.uy = ((o.uy || 0) - k * b * dt) * q; }
    o.ez = (o.ez || 0) * Math.exp(-dt * 5); w.x += o.ex; w.y += o.ey; w.z += o.ez; o.ea = (o.ea || 0) * Math.exp(-dt * 8); w.a += o.ea; return w; };
  const ease = (v, to, dt, far) => (Math.abs(to - v) > far ? to : v + (to - v) * Math.min(1, dt));
  const clock = (dt) => {
    const s = ms() / 1000; X.sec = ease(X.sec + dt, s, dt, 0.7);
    let d = ((X.sec / 75) % 24) - G.tod; d -= Math.round(d / 24) * 24; if (Math.abs(d) < 0.02) G.tod += d; else G.tod += Math.sign(d) * Math.min(Math.abs(d), Math.max(0.6, Math.abs(d) * 2.5) * dt); // after joining, the sun moves quickly to its place
    if (G.tod < 0) G.tod += 24; if (G.tod >= 24) G.tod -= 24; G.day = 1 + (Math.floor(X.sec / 1800) % 7);
  };
  // the clock of the buses and of the far traffic
  X.run = (c, dt) => { const to = X.sec % 1e6; return Math.abs(to - c) > 2 ? to : c + dt + (to - c - dt) * Math.min(1, dt); };
  X.storm = () => { const b = Math.floor(X.sec / 600), h = Math.imul(b ^ 0x5bd1e995, 0x9e3779b1) >>> 0; return h % 100 < 28 && X.sec % 600 < 75 ? 1 : 0; };

  // ---------------------------------------------------------------- the other players
  X.near = (x, y, r) => { for (const q of X.mates) if (Math.abs(q.x - x) < r && Math.abs(q.y - y) < r && hyp(q.x - x, q.y - y) < r) return true; return false; };
  X.wait = () => X.on && ms() < X.hold;
  // is somebody with a lower number close by? Then his game starts the check points and thieves
  X.second = (r) => { if (X.on) for (const q of X.mates) if (q.i < me() && hyp(q.x - G.cx, q.y - G.cy) < r) return true; return false; };
  const meet = () => {
    X.mates.length = 0; X.holes.length = 0; X.gap = 0; X.reach = 0; X.close = 1e9;
    for (const q of N.all.values()) {
      if (q.x === undefined) continue; const d = hyp(q.x - G.cx, q.y - G.cy); if (d < REACH) { X.reach = 1; X.close = Math.min(X.close, d); if (!q.rn) { q.rn = 1; gen++; } if (d < 540) X.gap = 1; } else if (d > 700) q.rn = 0;
      if (active(q)) { X.mates.push(q); X.holes.push([q.x, q.y, q.ri || 90]); } else if (q.heli || (q.things && q.things.length)) { flyOff(q); if (q.things) { remain(q.things, []); q.things = []; } }
    }
  };
  // how often do the others need a block from me? (seconds, 0 = not at all)
  // Nobody can see small things from far away: the further the closest player, the fewer reports (the free server counts every one).
  X.every = () => (!X.on || !X.reach || !G.Game.live() ? 0 : X.close < 130 ? 0.32 : X.close < 280 ? 0.5 : 0.95); X.close = 1e9;
  // a new report before that time? When the others would guess wrong now. left: how many of these are still allowed
  const told = (o, t, x, y, z, a, v) => { const n = o.S0 || { t: 0 }; o.S0 = o.S1; o.S1 = n; if (t - (o.S0 ? o.S0.t : 0) > 2600) o.S0 = null; n.t = t; n.x = x; n.y = y; n.z = z; n.a = a; n.v = v; }, wrong = (o, t) => { const w = guess(o.S0, o.S1, (t - o.S1.t) / 1000, 0); return hyp(w.x - o.x, w.y - o.y) + Math.abs(G.angDiff(w.a, o.a)) * 0.5; };
  let left = 3; const mine = { S0: null, S1: null, x: 0, y: 0, a: 0 }; X.told = told;
  X.urgent = (since, dt) => {
    left = Math.min(4, left + dt * (X.close < 130 ? 5 : X.close < 280 ? 1.5 : 0.3)); if (since < 0.1 || left < 1 || !X.on || !X.reach) return false; const t = ms(), far = (x, y) => { let d = 1e9; for (const q of X.mates) d = Math.min(d, hyp(q.x - x, q.y - y)); return d; };
    let yes = fx.length > 0; if (!yes && mine.S1) { const v = pl.veh || pl; mine.x = v.x; mine.y = v.y; mine.a = v.a; yes = wrong(mine, t) > 0.07 + X.close * 0.003; }
    if (!yes && since > 0.16) for (const v of X.cars.values()) if (!v.net && v.S1 && !v.hid && !v.parked && t - v.S1.t < 1500) { const e = wrong(v, t); if (e > 0.45 && e > 0.3 + far(v.x, v.y) * 0.006) { yes = true; break; } }
    if (yes) left--; return yes;
  };

  // ---------------------------------------------------------------- taking over
  const ownerOf = (v) => N.all.get(v.net - 1), stale = (v) => { const q = ownerOf(v); return v.orphan || !q || !active(q); };
  const along = (v) => { const c = Math.cos(v.a), s = Math.sin(v.a), ok = (e) => { W.edgeAt(e * 2, W.projectS(e, v.x, v.y), at); return Math.abs(Math.cos(at.a) * c + Math.sin(at.a) * s) > 0.75; }; return W.nearestEdge(v.x, v.y, 25, (e) => T.fits(v.d, e) && ok(e)) || W.nearestEdge(v.x, v.y, 25, (e) => T.fits(v.d, e)); };
  const onLane = (v) => {
    const ne = along(v); if (!ne) return false; const one = W.rFlags[W.eWay[ne.e]] & 1, len = W.eLen[ne.e]; W.edgeAt(ne.e * 2, ne.s, at); const back = !one && Math.cos(v.a - at.a) < 0, he = ne.e * 2 + (back ? 1 : 0), s = back ? len - ne.s : ne.s;
    W.edgeAt(he, s, at); const l = (v.y - at.y) * Math.cos(at.a) - (v.x - at.x) * Math.sin(at.a), hi = T.lane(ne.e, 0, v.d), lo = T.lane(ne.e, 1, v.d), x = v.x, y = v.y, z = v.z, a = v.a, f = Math.max(0, v.fwd); v.join = 1; v.rail = 0; T.onRail(v, he, s, hi - lo > 0.1 ? cl((hi - l) / (hi - lo), 0, 1) : T.place(v.d)); v.x = x; v.y = y; v.z = z; v.a = a; v.fwd = f; return true;
  };
  // this vehicle or person is moved by my game from now on. false: its owner needs it (a chase, a mission)
  X.take = (v, force) => {
    if (!v.net) return true; if (v.racer) return false; if (v.busy && !force && !stale(v)) return false; const car = !!v.d; v.ver = (v.ver + 1) & 255; v.net = 0; v.s = v.B = null; v.busy = 0; v.orphan = 0; v.ex = v.ey = v.ez = 0; v.keep = 0; X.took++; if (!v.inl) { (car ? V : L).list.push(v); v.inl = 1; }
    if (car) {
      v.locked = 0; v.vx = Math.cos(v.a) * v.fwd; v.vy = Math.sin(v.a) * v.fwd; v.yr = 0; v.kill = 0; v.fire = v.fire > 0 ? 2.5 : 0; v.ctl = { thr: 0, steer: 0, hb: 0 }; const was = v.fl || 0;
      if (v.bl) { if (!S.own(v)) { v.bl = null; v.keep = 0; v.rail = 0; v.loose = 1; } return true; }
      if (v.dead || v.parked || !v.driver) { v.rail = 0; if (v.dead) v.deadT = 30; return true; }
      if (was & RAIL ? !onLane(v) : true) { v.rail = 0; v.loose = 0.8; } if (v.cop) v.siren = was & BUSY ? 0 : v.siren;
    } else {
      p2(v);
    }
    return true;
  };
  const p2 = (p) => {
    p.st = p.fl & GONE ? 'dead' : p.fl & DOWN ? 'down' : 'idle'; p.kx = p.ky = p.vz = 0; p.pose = 0; if (p.st === 'dead') { p.t = 10; return; } if (p.st === 'down') { p.t = 1.2; return; } if (p.team === 'goon') { p.team = 0; p.item = null; }
    if (p.team === 'cop' && !p.stop) { let c = null, cd = 45; for (const v of V.list) if (v.cop && !v.driver && !v.net && !v.dead && !v.isPlayer && !v.pkey) { const e = hyp(v.x - p.x, v.y - p.y); if (e < cd) { cd = e; c = v; } } if (c) { p.car = c; p.uid = p.nid & 1 ? 1 : -1; p.free = p.beat = 1; p.st = 'cop'; p.think = G.Cops.think; p.keep = 0; return; } } if (p.stop) { p.t = 1e9; return; }
    if (p.v > 3 && !p.team) { p.st = 'flee'; p.fa = p.a; p.fx = p.x; p.fy = p.y; p.t = 3; return; } if (p.key !== undefined) { p.fixed = 1; p.t = 1e9; return; }
    const ne = W.nearestEdge(p.x, p.y, 30); if (!ne) { p.t = 1e9; return; } if (p.v < 0.3 && !p.sp) { p.t = 6 + Math.random() * 30; p.home = [ne.e, ne.s]; return; }
    W.edgeAt(ne.e * 2, ne.s, at); const dir = Math.cos(p.a - at.a) < 0 ? 1 : 0; if (dir) at.a += PI; const l = (p.y - at.y) * Math.cos(at.a) - (p.x - at.x) * Math.sin(at.a); L.onEdge(p, ne.e, ne.s, dir, l < 0 ? -1 : 1); p.off = cl(l, -W.edgeWidth(ne.e) / 2 - 1.6, W.edgeWidth(ne.e) / 2 + 1.6); if (p.sp) { p.wait = p.v < 0.1; p.t = 3 + Math.random() * 8; }
  };
  // somebody else moves it now
  const give = (v, o) => {
    v.net = o + 1; v.orphan = 0; v.miss = 0; v.s = v.B = null; v.ex = v.ey = v.ez = 0; v.inl = 1; X.lost++; if (!v.d) { v.board = 0; v.think = null; v.goal = null; v.keep = 0; return; }
    if (v.isPlayer) { pl.leave(true); G.HUD.toast('Another player was faster'); } T.offRail(v); v.ai = null; v.nav = null; v.loose = v.hot = v.keep = v.kill = v.cop2 = v.unit = v.block = v.stay = 0; if (v.bl) S.lend(v);
  };
  const out = (v) => { const Q = (v.d ? V : L).list, i = Q.indexOf(v); if (i >= 0) Q.splice(i, 1); v.inl = 0; };
  const forget = (v) => { out(v); (v.d ? X.cars : X.men).delete(v.nid); v.gone = 1; if (v.d && v.bl) S.lost(v); if (!v.d && v.key !== undefined) L.seen.delete(v.key); };
  const bury = (id, ver, o, man, mine) => tomb.set(id, { ver, o, man, mine, t: ms() });
  // the game removes something that another player moves (V.remove, L.remove): it is gone for everybody
  X.bye = forget; X.erase = (v) => { const man = !v.d; bury(v.nid, (v.ver + 1) & 255, me(), man, 1); forget(v); };

  // ---------------------------------------------------------------- sending
  const buf = new ArrayBuffer(6100), dv = new DataView(buf), u8 = new Uint8Array(buf); let p = 0;
  const w8 = (n) => { dv.setUint8(p++, cl(Math.round(n), 0, 255)); }, i8 = (n) => { dv.setInt8(p++, cl(Math.round(n), -127, 127)); }, w16 = (n) => { dv.setUint16(p, cl(Math.round(n), 0, 65535), true); p += 2; }, i16 = (n) => { dv.setInt16(p, cl(Math.round(n), -32767, 32767), true); p += 2; }, turn = (a) => (((a % (2 * PI)) + 2 * PI) % (2 * PI)) / (2 * PI), col = (c) => { for (let i = 0; i < 3; i++) w8((c ? c[i] : 0.5) * 255); }, who = (d) => { w8(d ? Math.max(0, BODY.indexOf(d.m)) : 255); col(d && d.c1); col(d && d.c2); };
  // a parked vehicle or visitor nobody has touched is the same in every game
  const still = (v) => v.pkey && v.parked && !v.hot && !v.dead && !v.fire && v.hp >= v.d.hp && v.x === v.px && v.y === v.py, calm = (q) => q.key !== undefined && q.st === 'idle' && q.hp >= q.hp0 && hyp(q.x - q.x0, q.y - q.y0) < 0.4;
  const mark = (v, M) => { if (!v.nid) { v.nid = idFor(M); v.ver = v.ver || 0; v.lg = 0; } if (M.get(v.nid) !== v) M.set(v.nid, v); };
  const carLook = (v) => { w16(v.nid); w8(0); w8(KIND.indexOf(v.id)); col(v.col); col(v.c2); dv.setUint32(p, v.pkey || 0, true); p += 4; dv.setFloat64(p, v.bk || 0, true); p += 8; const b = v.bl && !v.bl.job && v.bl.slot ? v.bl : null; w8(b ? S.lines.indexOf(b.line) : 255); w8(b ? b.line.slots.indexOf(b.slot) : 0); w16(b ? b.i : 0); dv.setUint32(p, (v.lb = b ? S.mask(v) : 0), true); p += 4; who(v.driver); const n = Math.min(3, v.pass.length); w8(n); for (let i = 0; i < n; i++) who(v.pass[i]); v.l0 = v.driver; v.l1 = v.col; v.l2 = v.pass.length; v.lg = gen; };
  const manLook = (q) => { w16(q.nid); w8(1); who(q); w8(Math.max(0, TEAM.indexOf(q.team || 0))); w16(q.key === undefined ? 65535 : q.key); w16(q.stop ? S.stops.indexOf(q.stop) : 65535); q.lg = gen; };
  const fx = []; X.fx = (k, x, y, z, a, e, n) => { if (X.on && X.reach && fx.length < 14) fx.push([k, x, y, z, a, e, n]); };
  // the block behind my position: everything that my game moves
  X.pack = (rec) => {
    const now = fp || ms(), // the vehicles stand where the last frame left them
       C = [], M = [], K = [], bx = Math.round(G.cx), by = Math.round(G.cy), fresh = now - joinT < 1000, reachOf = (x, y, r) => { for (const q of N.all.values()) if (q.rn && hyp(q.x - x, q.y - y) < r) return true; return false; };
    if (!fresh) {
      for (const v of V.list) { if (v.net || v.gone || v.solo || C.length > 130 || Math.abs(v.x - bx) > 640 || Math.abs(v.y - by) > 640) continue; const hid = v.isPlayer; if (hid ? !v.nid : still(v) || !reachOf(v.x, v.y, 560)) continue; mark(v, X.cars); if (hid && !v.hid) v.ver = (v.ver + 1) & 255; if (!hid && v.hid) { v.ver = (v.ver + 1) & 255; v.lg = 0; } v.hid = hid ? 1 : 0; C.push(v); }
      for (const q of L.list) { if (q.net || q.gone || M.length > 60 || q.who || (q.god && q.fixed) || calm(q) || !reachOf(q.x, q.y, 165) || Math.abs(q.x - bx) > 640 || Math.abs(q.y - by) > 640) continue; mark(q, X.men); M.push(q); }
      for (const v of C) if (!v.hid && K.length < 22 && (v.lg !== gen || v.l0 !== v.driver || v.l1 !== v.col || v.l2 !== v.pass.length || (v.bl && !v.bl.job && v.lb !== S.mask(v)))) K.push(v); for (const q of M) if (K.length < 34 && q.lg !== gen) K.push(q); const n = C.length + M.length; for (let i = 0; i < 3 && n; i++) { ring = (ring + 1) % n; const e = ring < C.length ? C[ring] : M[ring - C.length]; if (!e.hid && !K.includes(e)) K.push(e); }
    }
    const things = []; for (const b of G.Police.blocks) { for (const q of b.bars) things.push([1, q]); if (b.sp) things.push([2, b.sp]); } if (G.Patrol && G.Patrol.ev && G.Patrol.ev.bars) for (const q of G.Patrol.ev.bars) things.push([1, q]); const h = G.Heli.on, dead = []; for (const [id, t] of tomb) if (t.mine && now - t.t < 3000) dead.push([id, t]);
    p = 0; w8(1); w8(SIG); w8((leaving > now ? 1 : 0) | (h ? 2 : 0) | 4); w8((G.Far.RI || 90) / 2); dv.setUint32(p, now % 4294967296, true); p += 4; dv.setFloat32(p, bx, true); p += 4; dv.setFloat32(p, by, true); p += 4; const p0 = p; p += 6; const P1 = (x, y, z) => { i16((x - bx) * 50); i16((y - by) * 50); w16(z * 100); };
    let nK = 0; for (const e of K) { if (p > 2000) break; if (e.d) carLook(e); else manLook(e); nK++; }
    let nC = 0; for (const [id, t] of dead) if (!t.man && p < 4400) { w16(id); w8(t.ver); P1(bx, by, 0); w16(0); i8(0); i8(0); i8(0); i8(0); w16(HIDDEN); nC++; }
    for (const v of C) { if (p > 4700) break; const b = v.bl, busy = v.cop2 || v.script || v.block || v.stay || v.left > 0 || v.isPlayer || (v.keep && !b) || (b && b.job); told(v, now, v.x, v.y, v.z, v.a, v.rail ? v.fwd : V.speed(v) * (v.fwd < 0 ? -1 : 1)); w16(v.nid); w8(v.ver); P1(v.x, v.y, v.z); w16(turn(v.a) * 65535); i8((v.pitch / 1.5) * 127); i8(((v.d.two ? v.lean : v.roll) / 1.5) * 127); i8((v.rail ? v.fwd : V.speed(v) * (v.fwd < 0 ? -1 : 1)) * 2.8); i8(v.steer * 120);
      w16((v.driver ? DRIVER : 0) | (v.rail ? RAIL : 0) | (v.parked ? PARKED : 0) | (v.dead ? DEAD : 0) | (v.siren ? SIREN : 0) | (v.brake ? BRAKE : 0) | (v.fire > 0 ? FIRE : 0) | (v.hp < v.d.hp * 0.35 ? SMOKE : 0) | (busy ? BUSY : 0) | (v.mine || v.script || v.locked || (v.keep && !b && !v.cop2) ? LOCKED : 0) | (v.hid ? HIDDEN : 0) | (v.cop ? COP : 0) | (v.horn > 0 ? HORN : 0) | (b && b.open > 0.4 ? DOORS : 0) | (v.quiet ? QUIET : 0) | (!v.rail && v.hot ? HOT : 0)); nC++; }
    let nM = 0; for (const [id, t] of dead) if (t.man && p < 5400) { w16(id); w8(t.ver); P1(bx, by, 0); w8(0); w8(0); w8(0); i8(0); w8(0); w8(HID); nM++; }
    for (const q of M) { if (p > 5550) break; const work = q.team === 'goon' || q.keep || (!q.free && /^(cop|fight|goto|call|held)$/.test(q.st)); w16(q.nid); w8(q.ver); P1(q.x, q.y, q.z); w8(turn(q.a) * 255); w8(q.v * 25); w8(q.pose * 10); i8((q.pitch / PI) * 127); w8(Math.max(0, ITEM.indexOf(q.item || null))); w8((q.st === 'down' ? DOWN : 0) | (q.st === 'dead' ? GONE : 0) | (work ? WORK : 0) | (q.kn > 0.5 ? AWAY : 0)); nM++; }
    let nF = 0; for (const f of fx.splice(0)) { if (p > 5800) break; w8(f[0]); P1(f[1], f[2], f[3]); w8(turn(f[4]) * 255); i8((f[5] / 1.6) * 127); w8(f[6]); nF++; }
    let nT = 0; for (const [k, q] of things.slice(0, 14)) { if (p > 5950) break; w8(k); P1(q.x, q.y, q.z); w8(turn(q.a) * 255); w8(k === 1 ? turn(q.r) * 255 : q.w * 10); nT++; }
    if (h) { P1(h.x, h.y, h.z); w8(turn(h.a) * 255); i8(h.pitch * 100); i8(h.roll * 100); P1(h.lx, h.ly, 0); }
    { const v = pl.veh || pl; told(mine, now, v.x, v.y, v.z, v.a, pl.veh ? v.fwd : pl.v); } u8.set(rec, p); p += rec.length; /* my own position again, with the exact time */ const end = p; p = p0; w8(nK); w8(nC); w8(nM); w8(nF); w8(nT); w8(0); p = end; X.sent += end; X.size = end; return u8.subarray(0, end);
  };

  // ---------------------------------------------------------------- receiving
  const rcol = (o) => [u(o), u(o + 1), u(o + 2)]; let D = null; const u = (o) => D.getUint8(o) / 255, person = (o) => { const m = D.getUint8(o); return m === 255 ? null : { m: BODY[m] || 'man', c1: rcol(o + 1), c2: rcol(o + 4) }; };
  const report = (v, s) => { if (!v.B) v.B = []; if (X.push(v, s)) v.s = s; };
  const newCar = (id, k, o, s, f) => {
    if (k.pkey) for (const b of V.list) if (b.pkey === k.pkey && !b.net) { if (b.isPlayer) return null; if (b.nid) X.cars.delete(b.nid); out(b); b.gone = 1; break; } // the same parked car in my game
    if (k.bk) { G.Far.given.add(k.bk); for (const b of V.list) if (b.bk === k.bk && !b.net && !b.isPlayer && !b.keep && o < me()) { if (b.nid) X.cars.delete(b.nid); out(b); b.gone = 1; break; } }
    const v = V.make(k.id, s.x, s.y, s.a, { kind: k.id, col: k.col, c2: k.c2, z: s.z }); V.list.pop(); Object.assign(v, { nid: id, net: o + 1, driver: k.driver, pass: k.pass, pkey: k.pkey, bk: k.bk, inl: 0 }); if (k.pkey) T.pkeys.set(k.pkey, v); if (k.line < S.lines.length) { const l = S.lines[k.line], sl = l.slots[k.slot]; if (sl) { if (sl.v && !sl.v.net && sl.v !== (pl.ride && pl.ride.v) && o < me()) S.drop(sl.v); S.host(v, l, sl, k.i); S.seats(v, k.mask); } } X.cars.set(id, v); return v;
  };
  const newMan = (id, k, o, s) => {
    if (k.key !== undefined) { for (const b of L.list) if (b.key === k.key && !b.net) { if (b.nid) X.men.delete(b.nid); out(b); b.gone = 1; break; } L.seen.add(k.key); } const sp = BEAST[k.m] ? k.m : 0;
    const q = { nid: id, net: o + 1, x: s.x, y: s.y, z: s.z, a: s.a, m: k.m, c1: k.c1, c2: k.c2, hp: k.team === 'cop' ? 75 : k.m === 'cow' ? 120 : k.m === 'camel' ? 150 : 40, st: 'idle', v: 0, vx: 0, vy: 0, vz: 0, ph: Math.random() * 6, amp: 0, pose: 0, pitch: 0, t: 9, walk: 1.1 + (id % 7) * 0.08, r: sp === 'cow' ? 0.6 : sp === 'camel' ? 0.8 : sp ? 0.25 : 0.3, cd: 0, head: 0, sp, inl: 0, uid: 1 }; if (k.team) q.team = k.team; if (k.team === 'cop') q.beat = 1; if (k.key !== undefined) { q.key = k.key; q.fixed = 1; q.x0 = q.y0 = -1e9; q.hp0 = q.hp; } if (k.stop < S.stops.length) { q.stop = S.stops[k.stop]; q.stop.wait.push(q); } X.men.set(id, q); return q;
  };
  // who has it? true: this report counts
  const settle = (M, id, ver, o, hid, seq) => {
    const g = tomb.get(id); if (g) { if (!beats(ver, o, g.ver, g.o)) return null; if (!hid) tomb.delete(id); } const v = M.get(id);
    if (v) { const own = v.net ? v.net - 1 : me(); if (own !== o && !beats(ver, o, v.ver, own) && !(v.net && stale(v) && ver === v.ver)) return null; if (own === o && ((ver - v.ver) & 255) > 127) return null; if (hid) { if (v.isPlayer) give(v, o); if (!v.d || v !== (pl.ride && pl.ride.v)) forget(v); else { if (!v.net) give(v, o); pl.ride.by = o; } /* somebody drives the bus I sit in: busride.js changes over to his */ bury(id, ver, o, !v.d); return null; } if (!v.net) give(v, o); else v.net = o + 1; v.ver = ver; v.seq = seq; v.miss = 0; v.orphan = 0; return v; }
    if (hid) { bury(id, ver, o, M === X.men); return null; } return 0;
  };
  X.hear = (i, view, o, len) => {
    const q = N.all.get(i); if (!q || !X.on || len < 26) return; D = view; const end = o + len; if (D.getUint8(o) !== 1 || D.getUint8(o + 1) !== SIG) return; const f0 = D.getUint8(o + 2), now = ms(); let t = X.epoch(D.getUint32(o + 4, true)); if (t > now + 400) t = now; if (q.wst !== undefined && t <= q.wst) return; const first = q.wT === undefined; if (!first && hyp(q.x - G.cx, q.y - G.cy) < 520) { const l = now - t; need += (l - need) * (l > need ? 0.25 : 0.03); } /* so old is a report when it arrives */ q.wst = t; if (f0 & 4) N.exact(q, view, o + len - 22, t); q.wT = now; q.ri = D.getUint8(o + 3) * 2; q.seq = (q.seq || 0) + 1;
    if (first) { meet(); if (now - joinT < 8000 && hyp(q.x - G.cx, q.y - G.cy) < 330) purge(q); } const bx = D.getFloat32(o + 8, true), by = D.getFloat32(o + 12, true), [nK, nC, nM, nF, nT] = [0, 1, 2, 3, 4].map((k) => D.getUint8(o + 16 + k)); let c = o + 22; if (!Number.isFinite(bx + by)) return; const X1 = (k) => bx + D.getInt16(k, true) / 50, Y1 = (k) => by + D.getInt16(k + 2, true) / 50, Z1 = (k) => D.getUint16(k + 4, true) / 100;
    for (let n = 0; n < nK && c + 10 < end; n++) { const id = D.getUint16(c, true); if (D.getUint8(c + 2) === 0) { const k = { id: KIND[D.getUint8(c + 3)] || 'swift', col: rcol(c + 4), c2: rcol(c + 7), pkey: D.getUint32(c + 10, true), bk: D.getFloat64(c + 14, true), line: D.getUint8(c + 22), slot: D.getUint8(c + 23), i: D.getUint16(c + 24, true), mask: D.getUint32(c + 26, true), driver: person(c + 30), pass: [] }; const m = Math.min(3, D.getUint8(c + 37)); c += 38; for (let j = 0; j < m; j++, c += 7) { const w = person(c); if (w) k.pass.push(w); } looks.set(id, k); const v = X.cars.get(id); if (v && v.net === i + 1) { v.col = k.col; v.c2 = k.c2; v.driver = k.driver; v.pass = k.pass; if (v.bl) S.seats(v, k.mask); } }
      else { const k = Object.assign(person(c + 3) || { m: 'man', c1: [0.5, 0.5, 0.5], c2: [0.5, 0.5, 0.5] }, { team: TEAM[D.getUint8(c + 10)] || 0, key: D.getUint16(c + 11, true), stop: D.getUint16(c + 13, true) }); if (k.key === 65535) k.key = undefined; c += 15; looks.set(id + 65536, k); } }
    for (let n = 0; n < nC && c + 17 <= end; n++, c += 17) { const id = D.getUint16(c, true), ver = D.getUint8(c + 2), f = D.getUint16(c + 15, true); let v = settle(X.cars, id, ver, i, f & HIDDEN, q.seq); if (v === null) continue; const s = { t, x: X1(c + 3), y: Y1(c + 3), z: Z1(c + 3), a: (D.getUint16(c + 9, true) / 65535) * 2 * PI, p: (D.getInt8(c + 11) / 127) * 1.5, r: (D.getInt8(c + 12) / 127) * 1.5, v: D.getInt8(c + 13) / 2.8, h: D.getInt8(c + 14) / 120, free: !(f & RAIL) }; if (v === 0) { const k = looks.get(id); if (!k) { X.blind = (X.blind || 0) + 1; continue; } v = newCar(id, k, i, s, f); if (!v) continue; v.ver = ver; v.seq = q.seq; } carNow(v, f); report(v, s); }
    for (let n = 0; n < nM && c + 15 <= end; n++, c += 15) { const id = D.getUint16(c, true), ver = D.getUint8(c + 2), f = D.getUint8(c + 14); let v = settle(X.men, id, ver, i, f & HID, q.seq); if (v === null) continue; const s = { t, x: X1(c + 3), y: Y1(c + 3), z: Z1(c + 3), a: (D.getUint8(c + 9) / 255) * 2 * PI, v: D.getUint8(c + 10) / 25, walk: 1 };  if (v === 0) { const k = looks.get(id + 65536); if (!k) continue; v = newMan(id, k, i, s); v.ver = ver; v.seq = q.seq; } v.fl = f; v.busy = f & WORK ? 1 : 0; v.pose = D.getUint8(c + 11) / 10; v.gp = (D.getInt8(c + 12) / 127) * PI; v.item = ITEM[D.getUint8(c + 13)] || null; v.kn = f & AWAY ? 1 : 0; v.st = f & GONE ? 'dead' : f & DOWN ? 'down' : 'guest'; if (v.stop) v.st = v.st === 'guest' ? 'idle' : v.st; report(v, s); }
    for (let n = 0; n < nF && c + 10 <= end; n++, c += 10) show(D.getUint8(c), X1(c + 1), Y1(c + 1), Z1(c + 1), (D.getUint8(c + 7) / 255) * 2 * PI, (D.getInt8(c + 8) / 127) * 1.6, D.getUint8(c + 9));
    const T0 = q.things; q.things = []; for (let n = 0; n < nT && c + 9 <= end; n++, c += 9) q.things.push([D.getUint8(c), X1(c + 1), Y1(c + 1), Z1(c + 1), (D.getUint8(c + 7) / 255) * 2 * PI, D.getUint8(c + 8)]); if (T0) remain(T0, q.things);
    if (f0 & 2 && c + 15 <= end) { const h = q.heli || (q.heli = { rot: 0, vx: 0, vy: 0, vz: 0, x: X1(c), y: Y1(c), z: Z1(c), a: 0, pitch: 0, roll: 0, d: { h: 2.6 } }); const s = { x: X1(c), y: Y1(c), z: Z1(c), a: (D.getUint8(c + 6) / 255) * 2 * PI, p: D.getInt8(c + 7) / 100, r: D.getInt8(c + 8) / 100, lx: X1(c + 9), ly: Y1(c + 9), t }; if (h.s && t > h.s.t) { const k = (t - h.s.t) / 1000; h.vx = (s.x - h.s.x) / k; h.vy = (s.y - h.s.y) / k; h.vz = (s.z - h.s.z) / k; } else { h.lx = s.lx; h.ly = s.ly; } h.s = s; } else flyOff(q);
    // no longer in the list: gone, or its owner went far away and somebody else takes over
    for (const M of [X.cars, X.men]) for (const v of M.values()) if (v.net === i + 1 && v.seq !== q.seq) { if (f0 & 1 || (v.s && hyp(v.s.x - bx, v.s.y - by) > 420)) v.orphan = 1; else if (!v.miss) v.miss = now; }
  };
  // road blocks and helicopters of a player who went far away: barriers stay until nobody looks, the helicopter flies off
  const rest = [], away = [], LEFT = { things: rest }; X.rest = rest; X.off2 = away;
  const remain = (old, L) => { for (const e of old) if (!L.some((q) => q[0] === e[0] && hyp(q[1] - e[1], q[2] - e[2]) < 1.5) && hyp(e[1] - G.cx, e[2] - G.cy) < 260 && rest.length < 24) rest.push([...e.slice(0, 6), 0]); for (const e of L) { const i = rest.findIndex((q) => hyp(q[1] - e[1], q[2] - e[2]) < 1.5); if (i >= 0) rest.splice(i, 1); } };
  const flyOff = (q) => { const h = q.heli; q.heli = null; if (h && h.s && away.length < 3 && hyp(h.x - G.cx, h.y - G.cy) < 700) { h.t = 0; away.push(h); } };
  const carNow = (v, f) => { const w = v.fl || 0; v.fl = f; v.parked = f & PARKED ? 1 : 0; v.rail = v.parked ? 0 : 2; v.siren = f & SIREN ? 1 : 0; v.quiet = f & QUIET ? 1 : 0; v.brake = f & BRAKE ? 1 : 0; v.busy = f & BUSY ? 1 : 0; v.locked = f & LOCKED ? 1 : 0; v.cop = f & COP ? 1 : 0; v.fire = f & FIRE ? 9 : 0; if (f & SMOKE) v.hp = Math.min(v.hp, v.d.hp * 0.3); if (f & DEAD && !v.dead) { v.dead = 1; v.col = [0.1, 0.1, 0.1]; v.c2 = [0.12, 0.11, 0.1]; } if (v.dead) v.deadT = 30; if (f & HORN && !(w & HORN) && v.inl) { v.horn = 0.5; G.Snd && G.Snd.horn(v); } if (v.bl) v.bl.door = f & DOORS ? 1 : 0; };
  // shots and explosions of the others: to see and hear, they do not hurt
  const show = (k, x, y, z, a, e, n) => { if (k === 3) return G.FX.boom(x, y, z, n / 10, 0, 'net'); const c = Math.cos(e), dx = Math.cos(a) * c, dy = Math.sin(a) * c, dz = Math.sin(e); G.FX.muzzle(x + dx * 0.8, y + dy * 0.8, z, a); boot.tracer(x, y, z, dx, dy, dz, n); G.Snd && boot.gun.call(G.Snd, k === 2 ? 'ak' : 'pistol', x, y, z); };
  const boot = { tracer: G.FX.tracer, boom: G.FX.boom, gun: G.Snd && G.Snd.gun }; let last = 1; const RIFLE = { ak: 1, smg: 1, rifle: 1, carbine: 1 };
  if (boot.gun) G.Snd.gun = function (k, x, y, z) { last = RIFLE[k] ? 2 : 1; return boot.gun.call(this, k, x, y, z); };
  G.FX.tracer = (x, y, z, dx, dy, dz, l) => { boot.tracer(x, y, z, dx, dy, dz, l); X.fx(last, x, y, z, Math.atan2(dy, dx), Math.asin(cl(dz, -1, 1)), l); };
  G.FX.boom = (x, y, z, r, dmg, by) => { boot.boom(x, y, z, r, dmg, by); if (by !== 'net') X.fx(3, x, y, z, 0, 0, r * 10); };
  // I have just come to a place where others already are: their traffic counts, mine goes
  const purge = (q) => { for (const v of V.list.slice()) if (!v.net && !v.keep && !v.isPlayer && !v.pkey && !v.mine && hyp(v.x - q.x, v.y - q.y) < 320) { if (v.nid) X.cars.delete(v.nid); V.remove(v); } for (const m of L.list.slice()) if (!m.net && !m.keep && !m.fixed && hyp(m.x - q.x, m.y - q.y) < 200) { if (m.nid) X.men.delete(m.nid); L.remove(m); } for (const v of S.real.slice()) if (!(v.bl && (v.bl.mine || v.bl.mates || v.bl.job))) S.drop(v); X.hold = ms() + 1300; };
  // before a jump to another place: what the others still see stays for them
  X.leave = () => { if (X.on) { leaving = ms() + 2500; X.hold = ms() + 1500; } };
  X.arrive = () => { if (X.on) { meet(); if (X.near(G.cx, G.cy, 330)) { X.hold = ms() + 1300; return true; } } return false; };

  // ---------------------------------------------------------------- hits on things that somebody else needs himself
  const post = new Map(); X.ev = (v, k, ...a) => { const o = v.net - 1; if (o < 0) return; const Q = post.get(o) || post.set(o, []).get(o), old = Q.find((e) => e[0] === k && e[1] === v.nid); if (old) { if (k === 2) { old[2] += a[0]; old[3] += a[1]; old[4] += a[2]; old[5] += a[3]; } else old[2] += a[0]; } else if (Q.length < 10) Q.push([k, v.nid, ...a]); };
  const mail = () => { for (const [o, Q] of post) { if (Q.length) N.say({ t: 'ev', to: o, a: Q.map((e) => e.map((n) => Math.round(n * 100) / 100)) }); post.delete(o); } };
  const heard = (o) => { if (!Array.isArray(o.a)) return; for (const [k, id, ...a] of o.a) { if (k === 95) { G.NewYear.heard(o.i, [id, ...a]); continue; } if (k === 96) { G.Race.heard(o.i, [id, ...a]); continue; } if (k === 97) { G.Duty.heard(o.i, [id, ...a]); continue; } if (k >= 60) { G.Loot.heard(o.i, k, [id, ...a]); continue; } if (k >= 20) { G.Meet.heard(o.i, k, [id, ...a]); continue; } if (k === 3) { const m = X.men.get(id); if (m && !m.net) L.hit(m, cl(a[0], 0, 200), a[1], a[2], 0, cl(a[3] || 0, 0, 15)); continue; } const v = X.cars.get(id); if (!v || v.net || v.isPlayer) continue; if (k === 4) { if (v.bl && !v.bl.job) { v.bl.hail = 2; v.bl.ht = 0; } } else if (k === 1) V.hurt(v, cl(a[0], 0, 200), 0); else if (k === 2) { if (v.rail) { v.vx = Math.cos(v.a) * v.fwd; v.vy = Math.sin(v.a) * v.fwd; v.rail = 0; v.ai = null; v.loose = 1.5; } if (v.parked) v.parked = 0; v.hot = 2; v.still = 0; v.vx += cl(a[0], -25, 25); v.vy += cl(a[1], -25, 25); v.yr = cl((v.yr || 0) + a[2], -4, 4); if (a[3] > 0) V.hurt(v, cl(a[3], 0, 200), 0); } } };
  // my vehicle a touches b, which another player moves: I bounce off, he is told about the push
  X.bump = (a, b, deep, nx, ny, qa, qb) => {
    if (deep > 1.3) return; a.x -= nx * deep; a.y -= ny * deep; const ma = a.d.m, mb = b.d.m, ca = Math.cos(a.a), sa = Math.sin(a.a), ka = a.d.T.k2, ax = ca * qa + nx * a.d.cr, ay = sa * qa + ny * a.d.cr, wa = a.yr || 0, rv = (b.vx - a.vx + wa * ay) * nx + (b.vy - a.vy - wa * ax) * ny; a.hot = 2; if (rv >= 0) return; const na = ax * ny - ay * nx, J = (-1.15 * rv) / (1 / ma + 1 / mb + (na * na) / (ma * ka)); a.vx -= (J / ma) * nx; a.vy -= (J / ma) * ny; a.yr = cl(wa - (na * J) / (ma * ka), -4, 4);
    const im = -rv, t = ma + mb, hurt = im > 2.5 ? (im - 2) * 2.2 : 0; if (hurt) { V.hurt(a, hurt * (mb / t) * 1.4); G.Snd && G.Snd.crash(a, Math.min(1, im / 14)); G.FX.sparks(a.x + ax, a.y + ay, a.z + 0.5, im); if (a.isPlayer) { G.shake = Math.min(0.45, im * 0.02); if (a.d.two && im > 10) pl.thrown(im); if (!b.pl) G.Police.crime(b.cop ? (im > 7 ? 'copCar' : 'bump') : im > 7 ? 'crash' : 'bump', b.x, b.y); } }
    if (!b.pl) X.ev(b, 2, (J / mb) * nx, (J / mb) * ny, 0, hurt * (ma / t) * 1.4);
  };
  // the cars of other players are solid for mine
  X.solid = () => { for (const a of V.list) { if (!a.isPlayer) continue; for (const b of N.cars) { const r = a.d.r + b.d.r; if (Math.abs(b.x - a.x) > r || Math.abs(b.y - a.y) > r || Math.abs(a.z - b.z) > 2.2) continue; const c1 = Math.cos(a.a), s1 = Math.sin(a.a), c2 = Math.cos(b.a), s2 = Math.sin(b.a); let m = 0, nx = 0, ny = 0, qa = 0, qb = 0; for (const e of a.d.circ) for (const f of b.d.circ) { const x = b.x + c2 * f - a.x - c1 * e, y = b.y + s2 * f - a.y - s1 * e, g = a.d.cr + b.d.cr, d = hyp(x, y) || 0.01; if (g - d > m) { m = g - d; nx = x / d; ny = y / d; qa = e; qb = f; } } if (m) X.bump(a, b, m, nx, ny, qa, qb); } } };

  // ---------------------------------------------------------------- every frame
  const nearestIsMe = (v, not) => { const d = hyp(v.x - G.cx, v.y - G.cy); for (const q of X.mates) if (q.i !== not && hyp(q.x - v.x, q.y - v.y) < d - (q.i > me() ? 0 : 0.01)) return -1; return d; };
  const round = () => {
    const now = ms(); let n = 0; if (!G.Game.live()) return;
    for (const M of [X.cars, X.men]) for (const v of M.values()) {
      if (!v.net) { if (v.gone) M.delete(v.nid); continue; } const o = ownerOf(v), old = stale(v) || hyp(o.x - v.x, o.y - v.y) > 650, d = nearestIsMe(v, v.net - 1), car = !!v.d;
      if (old) { // nobody moves it now. What somebody sees does not vanish: I take it over. Only the own vehicles of a player and of his missions stay his: they stand still until nobody looks
        v.sT = v.sT || now; const w = now - v.sT, e = hyp(v.x - G.cx, v.y - G.cy), cop = v.cop || v.team === 'cop', his = car && v.busy && v.locked && !cop, sees = e < (car ? 420 : 140) && R.visSphere(v.x, v.y, v.z + 1, 3); if (w > (his && v.parked && o && e < 320 ? 9e5 : his && v.parked ? 6e4 : sees ? 12000 : 5000)) { forget(v); continue; }
        if (his || d < 0 || d >= (car ? 300 : 130) || n > 15 || (v.busy && !cop && w < 1500)) continue; n++; X.take(v, 1); continue; }
      v.sT = 0; if (v.busy || d < 0 || n > 9) continue; const e = hyp(o.x - v.x, o.y - v.y); if (e > d * 1.4 + 40 && e > (car ? 140 : 80)) { n++; X.take(v); } /* seldom, and never while its owner looks at it from close by */
    }
    for (const [id, t] of tomb) if (now - t.t > 12000) tomb.delete(id); if (looks.size > 3000) for (const k of looks.keys()) { if (looks.size < 2000) break; if (!X.cars.has(k) && !X.men.has(k - 65536)) looks.delete(k); }
  };
  X.reset = () => { for (const M of [X.cars, X.men]) { for (const v of M.values()) { if (v.net) { if (v.inl && !v.busy) X.take(v, 1); else { out(v); v.gone = 1; if (v.bl) S.lost(v); } } v.nid = 0; } M.clear(); } tomb.clear(); looks.clear(); post.clear(); rest.length = away.length = 0; X.mates.length = X.holes.length = 0; X.on = X.reach = X.gap = 0; X.hold = 0; };
  // traffic of the others: the point under its front axle goes where the reports say, the back wheels roll after it here, so nothing slides sideways between two reports
  const trail = (X.trail = (v, w, dt) => {
    const A = G.Models.axles(v.d), L = (A.f + A.r) * 0.85, c = Math.cos(w.a), s = Math.sin(w.a), gx = w.x + c * (L - A.r), gy = w.y + s * (L - A.r); let bx = v.wx, by = v.wy; if (bx === undefined || Math.abs(hyp(gx - bx, gy - by) - L) > 1.6) { bx = gx - c * L; by = gy - s * L; }
    let a = Math.atan2(gy - by, gx - bx); const e = G.angDiff(a, w.a); if (Math.abs(e) > 0.3) a += Math.sign(e) * Math.min(Math.abs(e) - 0.3, dt); v.a = a; v.wx = gx - Math.cos(a) * L; v.wy = gy - Math.sin(a) * L; v.x = v.wx + Math.cos(a) * A.r; v.y = v.wy + Math.sin(a) * A.r;
  });
  X.update = (dt) => {
    if (N.st !== 'in' || X.off === null) { if (X.on) X.reset(); return; } X.on = 1; clock(dt); const now = ms(), soft = 1 - Math.exp(-dt * 30); if ((tP -= dt) < 0) { tP = pings++ < 5 ? 0.5 : 20; N.say({ t: 'p', c: Math.round(performance.now() * 10) / 10 }); } if ((tM -= dt) < 0) { tM = 0.2; meet(); } if ((tR -= dt) < 0) { tR = 0.4; round(); } if ((tE -= dt) < 0) { tE = 0.12; mail(); }
    for (const v of X.cars.values()) {
      if (!v.net || !v.s) continue; if (v.miss && now - v.miss > 600) { forget(v); continue; } if (v.gone) { v.gone = 0; v.inl = 0; } { v.B.k = v.rail ? G.Models.axles(v.d).r : 0; const w = X.play(v, dt); if (!v.rail || !v.inl || w.v < 0) { v.a = v.inl ? v.a + G.angDiff(v.a, w.a) * soft : w.a; v.x = w.x; v.y = w.y; v.wx = undefined; } else trail(v, w, dt); v.z = w.z; v.gv = w.v; } const s = v.s, d = hyp(v.x - G.cx, v.y - G.cy); if (d < SEE && !v.inl) { V.list.push(v); v.inl = 1; } else if (d > SEE + 25 && v.inl) out(v); if (!v.inl) continue;
      v.fwd = v.gv; v.vx = Math.cos(v.a) * v.gv; v.vy = Math.sin(v.a) * v.gv; if (v.parked) v.vx = v.vy = v.fwd = 0; const q = Math.min(1, dt * 8); v.pitch += (s.p - v.pitch) * q; if (v.d.two) v.lean += (s.r - v.lean) * q; else v.roll += (s.r - v.roll) * q; v.steer += (s.h - v.steer) * q; v.spin += (v.fwd * dt) / G.Models.axles(v.d).R; if (v.spin > 628) v.spin -= 628.318; v.hot = 0; v.still = 0; if (v.bl) S.guestTick(v, dt);
    }
    for (const m of X.men.values()) {
      if (!m.net || !m.s) continue; if (m.miss && now - m.miss > 600) { forget(m); continue; } if (m.gone) { m.gone = 0; m.inl = 0; } { const w = X.play(m, dt); m.x = w.x; m.y = w.y; m.z = w.z; m.a = m.inl ? m.a + G.angDiff(m.a, w.a) * soft : w.a; m.gv = w.v; } const d = hyp(m.x - G.cx, m.y - G.cy); if (d < WALK && !m.inl) { L.list.push(m); m.inl = 1; } else if (d > WALK + 20 && m.inl) out(m); if (!m.inl) continue; m.v = m.gv; m.pitch += (m.gp - m.pitch) * Math.min(1, dt * 9); m.head *= 0.95;
    }
  };
  // guests too far away for the lists, road blocks, spikes and helicopters of the others
  X.draw = (dt) => {
    if (!X.on) return; const cam = R.cam, z = Math.max(1, R.zoom || 1), NO = [1, 1, 1]; for (const v of X.cars.values()) if (v.net && !v.inl && v.s && hyp(v.x - cam.x, v.y - cam.y) < 480 * z && R.visSphere(v.x, v.y, v.z + 1, v.d.r + 2)) R.inst(v.id, v.x, v.y, v.z, v.a, v.pitch, 0, v.spin, 0, v.col, 0, v.c2, 0);
    for (let i = rest.length - 1; i >= 0; i--) { const e = rest[i], [, x, y, h] = e, d = hyp(x - G.cx, y - G.cy); if ((e[6] += dt) > 8 && (d > 300 || e[6] > 240 || (d > 25 && !R.visSphere(x, y, h + 1, 3)))) rest.splice(i, 1); }
    for (let i = away.length - 1; i >= 0; i--) { const h = away[i]; if ((h.t += dt) > 30 || hyp(h.x - G.cx, h.y - G.cy) > 900 || (h.t > 4 && !R.visSphere(h.x, h.y, h.z, 9))) { away.splice(i, 1); continue; } const s = Math.min(34, 8 + h.t * 7), c = Math.cos(h.a), n = Math.sin(h.a), f = Math.min(1, dt * 0.9); h.vx += (c * s - h.vx) * f; h.vy += (n * s - h.vy) * f; h.vz += (5 - h.vz) * f; h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt; h.pitch += (-0.16 - h.pitch) * f; h.roll += (0 - h.roll) * f; h.lx = h.x + c * 30; h.ly = h.y + n * 30; h.rot += dt * 26; G.Heli.show(h, R.env.night || 0, true); }
    LEFT.things = rest; for (const q of rest.length ? [LEFT, ...X.mates] : X.mates) { if (q.things) for (const [k, x, y, h, a, w] of q.things) { if (hyp(x - cam.x, y - cam.y) > 260) continue; if (k === 1) R.inst('naka', x, y, h, a, 0, (w / 255) * 2 * PI, 0, 0, NO, 0, NO, 0); else { const n = Math.round(w / 15); for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 1.5; R.inst('spikes', x - Math.sin(a) * o, y + Math.cos(a) * o, h + 0.02, a, 0, 0, 0, 0, NO, 0, NO, 0); } } }
      const h = q.heli; if (h && h.s) { const s = h.s, t = cl((ms() - s.t) / 1000, 0, 1), f = Math.min(1, dt * 4); h.x += h.vx * dt + (s.x + h.vx * t - h.x) * f; h.y += h.vy * dt + (s.y + h.vy * t - h.y) * f; h.z += (s.z + h.vz * t - h.z) * f; h.a += G.angDiff(h.a, s.a) * f; h.pitch += (s.p - h.pitch) * f; h.roll += (s.r - h.roll) * f; h.lx += (s.lx - h.lx) * f; h.ly += (s.ly - h.ly) * f; h.rot += dt * 26; G.Heli.show(h, R.env.night || 0, true); } }
  };
})();
