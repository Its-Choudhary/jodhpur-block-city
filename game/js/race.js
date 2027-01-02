// Races: alone, against computer racers, or with up to 7 friends who are online. One player picks the track and the car and invites; everybody is put on the
// starting grid, a 3-2-1 that follows the common clock, gates along the real roads, live places, a result with prize money.
// Nothing new is needed on the server: the few numbers go from player to player as events ("ev", number 96). Computer racers are worked out from the clock alone,
// so every player sees them at the same place without a word about them.
(function () {
  const G = window.G, W = G.W, R = G.R, H = G.HUD, V = G.Veh, P = G.Phys, N = G.Net, pl = G.Player, S = (G.Race = { st: '', inv: null });
  const hyp = Math.hypot, cos = Math.cos, sin = Math.sin, clamp = G.clamp, PI = Math.PI, rs = (n) => 'Rs ' + Math.round(n).toLocaleString('en-IN'), sec = () => (N.st === 'in' ? G.Share.sec : performance.now() / 1000), now = () => (r.solo ? r.clk : performance.now() / 1000 - r.t1), touch = () => G.Touch && G.Touch.on;
  const MAX = 8, STEP = 4, LINE = 40, OUTRO = 46, WAIT = 60, esc = (s) => String(s).replace(/[<>&"]/g, '');

  // ---------------------------------------------------------------- tracks: the way goes along these points on the biggest roads. loop = back to the start, several laps
  const TRACKS = [
    { n: 'Umaid Bhawan to Ghanta Ghar', p: [[11850, 10345], [9391, 9010]] },
    { n: 'New Pali Road, full speed', p: [[8655, 13300], [8370, 17150]] },
    { n: 'Station round', p: [[9100, 9890], [9138, 10109]], loop: 1 },
    { n: 'Sardarpura ring', p: [[8611, 10061], [9206, 10137], [8586, 11755], [8114, 11675]], loop: 1 },
    { n: 'Paota to Mandore', p: [[10513, 8470], [10350, 2700]] },
    { n: 'Station to Shastri Circle', p: [[9060, 10018], [6984, 11230], [7446, 12440]] },
    { n: 'Climb to Mehrangarh', p: [[10276, 8006], [8960, 8290]], any: 1 }];
  const CARS = ['bijli', 'hawa', 'registan', 'sport', 'garh', 'thar', 'swift', 'pulsar', 'auto'].filter((k) => V.D[k]);
  const LEVEL = [['Easy', 0.7], ['Medium', 0.84], ['Hard', 0.98]];
  const A = { x: 0, y: 0, a: 0, z: 0 }, wide = (e) => W.edgeWayType(e) < 9 && W.edgeWidth(e) >= 4.5 && !(W.rFlags[W.eWay[e]] & 8);
  const road = (e) => W.edgeWayType(e) < 9 && W.edgeWidth(e) >= 3.4 && !(W.rFlags[W.eWay[e]] & 8);
  const roadLen = (L) => L.reduce((a, h) => a + W.eLen[h >> 1], 0);
  const cache = new Map();
  // from points to a track: the middle of the road every 4 metres, a little rounded in the corners, with gates
  function track(p, loop, laps, any) {
    const key = JSON.stringify([p, loop, laps, any]); if (cache.has(key)) return cache.get(key); let best = null; const ok1 = any ? road : wide, Q = loop ? p.concat([p[0]]) : p, O5 = [[0, 0], [13, 0], [-13, 0], [0, 13], [0, -13], [24, 0], [-24, 0], [0, 24], [0, -24]], opt = any ? { maxExp: 60000 } : { bus: 1, maxExp: 60000 };
    // a road with a divider is two roads: look at both sides of it for the shortest way
    const E0 = new Set(), ends = Q.map((q) => new Set(O5.map(([a, b]) => G.Nav.nodeNear(q[0] + a, q[1] + b, 200, ok1)).filter((n) => n !== null))); for (const [a, b] of O5) { const n = W.nearestEdge(Q[0][0] + a, Q[0][1] + b, 160, ok1); if (n) { E0.add(n.e * 2); if (!(W.rFlags[W.eWay[n.e]] & 1)) E0.add(n.e * 2 + 1); } }
    for (const h0 of E0) { let L = [h0], ok = true; for (let i = 1; i < Q.length && ok; i++) { let b = null; for (const to of loop && i === Q.length - 1 ? [W.edgeStart(h0)] : ends[i]) { const q = G.Nav.route(L[L.length - 1], to, opt); if (q && q.length && (!b || roadLen(q) < roadLen(b))) b = q; } if (b) L = L.concat(b); else ok = false; } if (ok && L.length > 1 && (!best || roadLen(L) < roadLen(best))) best = L; }
    if (!best) return null; let L = best; if (loop) { /* the start is on the longest straight */ let k = 0; best.forEach((h, i) => { if (W.eLen[h >> 1] > W.eLen[best[k] >> 1]) k = i; }); best = best.slice(k).concat(best.slice(0, k)); L = []; for (let i = 0; i < laps; i++) L = L.concat(best); L = L.concat(best.slice(0, 3)); }
    const X = [], Y = [], Z = [], B = []; let s = 0, stop = 1e9; if (loop) stop = roadLen(best) * laps + LINE + OUTRO; let done = 0;
    for (const h of L) { const l = W.eLen[h >> 1], w = W.edgeWidth(h >> 1); for (; s < l && done < stop; s += STEP, done += STEP) { W.edgeAt(h, s, A); X.push(A.x); Y.push(A.y); Z.push(A.z || 0); B.push(w); } s -= l; if (s < 0) s = 0; }
    const n = X.length; if (n < 50) return null; for (let k = 0; k < 6; k++) for (const q of [X, Y]) { let a = q[0]; for (let i = 1; i < n - 1; i++) { const b = q[i]; q[i] = (a + 2 * b + q[i + 1]) / 4; a = b; } }
    const D = [0], T = []; for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); T.push(Math.atan2(Y[b] - Y[a], X[b] - X[a])); if (i) D.push(D[i - 1] + hyp(X[i] - X[i - 1], Y[i] - Y[i - 1])); }
    const len = D[n - 1], t = { X, Y, Z, B, D, T, n, len, run: len - LINE - OUTRO, cp: [] }, m = loop ? laps * Math.max(3, Math.round(t.run / laps / 330)) : clamp(Math.round(t.run / 330), 2, 30);
    const bend = (i) => { let q = 0; for (let k = -3; k < 3; k++) q += Math.abs(G.angDiff(T[clamp(i + k, 0, n - 1)], T[clamp(i + k + 1, 0, n - 1)])); return q; };
    for (let k = 1; k <= m; k++) { const s1 = LINE + (t.run * k) / m; let i = idx(t, s1); if (k < m) { let b = i, bv = 1e9; for (let j = i - 11; j <= i + 11; j++) { const v = bend(clamp(j, 1, n - 2)) * 6 + Math.abs(j - i) * 0.02; if (v < bv) { bv = v; b = j; } } i = b; } t.cp.push(gate(t, i)); }
    t.line = gate(t, idx(t, LINE)); if (cache.size > 12) cache.clear(); cache.set(key, t); return t;
  }
  const idx = (t, s) => { let a = 0, b = t.n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (t.D[m] <= s) a = m; else b = m; } return a; };
  const high = (x, y, z) => P.ground(x, y, (z || W.terr(x, y)) + 1.2, 1);
  const gate = (t, i) => ({ x: t.X[i], y: t.Y[i], a: t.T[i], z: t.Z[i], w: t.B[i], s: t.D[i], m: t.B[i] <= 8 ? 0 : t.B[i] <= 12 ? 1 : 2 });
  // a point on the track: s metres from its beginning, l metres to the left
  const at = (t, s, l = 0) => { const i = idx(t, clamp(s, 0, t.len - 0.01)), k = clamp((s - t.D[i]) / (t.D[i + 1] - t.D[i] || 1), 0, 1), a = t.T[i] + G.angDiff(t.T[i], t.T[i + 1]) * k; return { x: t.X[i] + (t.X[i + 1] - t.X[i]) * k + sin(a) * l * -1, y: t.Y[i] + (t.Y[i + 1] - t.Y[i]) * k + cos(a) * l, a, z: t.Z[i] && t.Z[i + 1] ? t.Z[i] + (t.Z[i + 1] - t.Z[i]) * k : t.Z[i] || 0, w: t.B[i] }; };
  const slot = (t, i) => { const w = t.B[idx(t, LINE)], q = at(t, LINE - 5 - (i >> 1) * 7.5 - (i & 1) * 2, (i & 1 ? 1 : -1) * clamp(w / 4, 1.25, 2.3)); return q; };

  // ---------------------------------------------------------------- computer racers: when they are where. Only the track, the car, the level and their number count
  const plan = (t, d, f, i) => {
    const n = t.n, v = new Float32Array(n), time = new Float32Array(n), top = d.topM * 0.8 * (1 - i * 0.012), s0 = LINE - 5 - (i >> 1) * 7.5 - (i & 1) * 2; for (let k = 0; k < n; k++) { let c = 0; for (let j = Math.max(0, k - 3); j < Math.min(n - 1, k + 3); j++) c += Math.abs(G.angDiff(t.T[j], t.T[j + 1])); c /= 6 * STEP; const w = t.B[k]; v[k] = Math.min(top, (w < 6 ? 17 : w < 8 ? 25 : 38) * f, Math.sqrt(7.5 / Math.max(c, 1e-3)) * (0.6 + 0.4 * f)) * (1 - 0.03 * ((i * 7 + 3) % 5) / 5); }
    const up = Math.min(6.5, 2.6 + d.topM * 0.045), k0 = idx(t, s0); v[k0] = 0.5; for (let k = k0 + 1; k < n; k++) v[k] = Math.min(v[k], Math.sqrt(v[k - 1] ** 2 + 2 * up * f * (t.D[k] - t.D[k - 1]))); for (let k = n - 2; k > k0; k--) v[k] = Math.max(1, Math.min(v[k], Math.sqrt(v[k + 1] ** 2 + 2 * 7.5 * (t.D[k + 1] - t.D[k]))));
    let a = 0.25 + ((i * 5) % 7) * 0.05; for (let k = k0; k < n; k++) { time[k] = a; if (k < n - 1) a += (t.D[k + 1] - t.D[k]) / Math.max(0.8, (v[k] + v[k + 1]) / 2); } const fin = t.cp[t.cp.length - 1].s, kf = idx(t, fin); return { time, v, k0, s0, fin: time[kf], kf, sf: fin };
  };
  const botAt = (b, t, T) => { if (T <= b.time[b.k0]) return [b.s0, 0]; if (T >= b.fin) { const v = b.v[b.kf], room = Math.max(6, OUTRO - 8 - b.i * 5), q = 1 - Math.exp((-(T - b.fin) * v) / room); return [b.sf + room * q, v * (1 - q)]; } let lo = b.k0, hi = b.kf; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (b.time[m] <= T) lo = m; else hi = m; } const k = (T - b.time[lo]) / (b.time[hi] - b.time[lo] || 1); return [Math.max(b.s0, t.D[lo] + (t.D[hi] - t.D[lo]) * k), b.v[lo] + (b.v[hi] - b.v[lo]) * k]; };
  const BOT = ['Raju', 'Chintu', 'Bablu', 'Kalu Ustad', 'Pinky', 'Guddu', 'Sonu'], BC = [[0.85, 0.06, 0.07], [0.06, 0.28, 0.85], [0.95, 0.72, 0.06], [0.1, 0.6, 0.25], [0.92, 0.92, 0.94], [0.5, 0.1, 0.7], [0.05, 0.62, 0.68], [0.96, 0.42, 0.04]];

  // ---------------------------------------------------------------- the race
  let r = null, box = null, big = null, pop = null, inviteAt = new Map(), last = null, tH = 0, tR = 0, shown = '', bw = '';
  const why = () => (G.Story.solo ? 'Not in this chapter' : G.Missions.cur ? 'Finish what you are doing first' : G.Police.level ? 'Lose the police first' : G.cine || pl.dead ? 'Not now' : G.Dress.on || (G.Builder && G.Builder.on) ? 'Close this first' : '');
  S.busy = () => !!r; S.racing = () => !!r && (r.st === 'go' || r.st === 'grid');
  const send = (i, ...a) => N.say({ t: 'ev', to: i, a: a.map((e) => [96, ...e.map((n) => Math.round(n * 100) / 100)]) });
  const others = () => (r ? r.L.filter((q) => q.i >= 0 && !q.out) : []), pname = (i) => { const q = N.all.get(i); return q ? q.n : 'Player'; };
  const setup = (o) => { const c = o.c, T = c ? { n: c[4] || 'Marked place', p: [[c[0], c[1]], [c[2], c[3]]] } : TRACKS[o.k]; return T ? track(T.p, T.loop, o.laps, T.any || (c ? 1 : 0)) : null; };
  const title = (o) => (o.c ? 'To the marked place' : TRACKS[o.k].n) + (!o.c && TRACKS[o.k].loop ? `, ${o.laps} lap${o.laps > 1 ? 's' : ''}` : '');

  // the host has chosen. Friends get a question, alone it starts at once
  function create(o, ids) {
    const t = setup(o); if (!t) return H.toast('No road found for this race. Try another place.'); const id = (N.st === 'in' ? N.id : 0) * 10000 + Math.floor(Math.random() * 10000); last = { o, ids };
    r = { id, host: -1, o, t, st: 'ask', ans: new Map(ids.map((i) => [i, 0])), t0: performance.now(), L: [] }; if (!ids.length) return launch();
    for (const i of ids) send(i, [1, id, o.k, o.car, o.bots, o.lv, o.laps], ...(o.c ? [[2, id, ...o.c.slice(0, 4)]] : [])); lobby();
  }
  function lobby() {
    if (!r || r.st !== 'ask' || r.host >= 0) return; G.state = 'pause'; G.In.unlock(); const W1 = ['waiting', 'is in', 'said no', 'is busy'];
    const m = H.openMenu(`<div class="box pan"><h2>Waiting for your friends</h2><p>${title(r.o)}, ${(r.t.run / 1000).toFixed(1)} km. ${V.D[CARS[r.o.car]].n}.</p>${[...r.ans].map(([i, a]) => `<p style="color:${a === 1 ? '#8fe8b4' : a ? '#ff9d7d' : '#fff6e2'}">${esc(pname(i))}: ${W1[a]}</p>`).join('')}<button data-a="go">Start now</button><button data-a="x">Cancel the race</button></div>`);
    r.menu = m; H.onMenu(m, (a) => { if (a === 'go') launch(); else { stop('The race is cancelled'); H.resume(); } });
  }
  // everybody who said yes gets the start time and the list
  function launch() {
    const ids = [...r.ans].filter(([, a]) => a === 1).map(([i]) => i).filter((i) => N.all.has(i)), no = [...r.ans].filter(([, a]) => a !== 1); for (const [i] of no) if (N.all.has(i)) send(i, [8, r.id]);
    const men = [-1, ...ids].sort(() => Math.random() - 0.5), bots = Math.min(r.o.bots, MAX - men.length), T0 = sec() + (ids.length ? 13 : 8), me = N.id; for (const i of ids) send(i, [4, r.id, T0 % 1e5, men.length, bots], ...men.map((q, k) => [5, r.id, bots + k, q < 0 ? me : q]));
    begin(T0, bots, men.map((i, k) => [bots + k, i]));
  }
  // to the starting grid
  function begin(T0, bots, men) {
    const id = CARS[r.o.car], d = V.D[id], t = r.t; if (r.menu || G.state === 'pause') H.resume(); r.menu = null; r.st = 'grid'; r.solo = men.length < 2; r.clk = sec() - T0; r.t1 = performance.now() / 1000 - r.clk; r.cp = 0; r.fin = 0; r.L = [];
    for (let i = 0; i < bots; i++) { const b = Object.assign(plan(t, d, LEVEL[r.o.lv][1], i), { i }); const v = V.make(id, t.X[0], t.Y[0], t.T[0], { col: BC[i], z: 0, driver: G.Traffic.driver() }); V.list.pop(); v.net = -1; v.pl = v.racer = v.locked = 1; r.L.push({ i: -2 - i, n: BOT[i % 7], b, v, l: 0, l0: 0, cp: 0, fin: 0 }); }
    for (const [k, i] of men) { r.L.push({ i, n: i < 0 ? 'You' : pname(i), k, cp: 0, fin: 0, me: i < 0 }); if (i < 0) r.k = k; }
    r.god = pl.god; pl.god = 1; r.q = G.q; G.q = Object.assign({}, G.q, { cars: Math.round(G.q.cars * 0.35), peds: Math.round(G.q.peds * 0.6) }); r.q1 = G.q; r.way = H.way; H.way = null; H.auto = null; if (pl.fly) pl.fly = 0; if (S.car && !S.car.gone && S.car !== pl.veh) V.remove(S.car);
    const g = slot(t, r.k), mine = r; r.g = g; G.Game.travel(g.x, g.y, g.a, () => { if (r !== mine) return; seat(g); }, g.z ? g.z + 0.5 : undefined); hud();
  }
  // my car, at a place on the track
  function seat(g) {
    if (pl.veh) pl.leave(true); if (S.car && !S.car.gone) V.remove(S.car); for (const v of V.list.slice()) if (!v.isPlayer && !v.net && !v.keep && !v.bl && hyp(v.x - g.x, v.y - g.y) < (r.st === 'grid' ? 45 : 7)) V.remove(v);
    const id = CARS[r.o.car], v = (S.car = V.make(id, g.x, g.y, g.a, { col: BC[r.k], mine: 1, keep: 1, zr: (g.z || W.terr(g.x, g.y)) + 0.5 })); v.hp = v.d.hp * 4; v.a = g.a; pl.down = 0; pl.enter(v); pl.yaw = g.a; pl.cp = -0.12; r.out = 0; r.hold = now() + 0.6; r.px = undefined; r.g = g;
  }
  // back to the last gate: after a crash, in a dead end, or when the car is upside down in a shop
  S.back = () => { if (!r || r.st !== 'go' || r.fin || G.cine || now() < r.hold) return; const c = r.cp ? r.t.cp[r.cp - 1] : r.t.line; seat(Object.assign({}, c, { x: c.x + sin(c.a) * 1.6, y: c.y - cos(c.a) * 1.6 })); r.hold = now() + 1.2; H.toast('Back on the road'); };
  // the numbers of a player who reaches a gate or the finish
  const tell = (...a) => { for (const q of others()) send(q.i, a); };
  const PRIZE = [1, 0.5, 0.25];
  // how far somebody is on the track, looked for between the last gate and the next one
  const along = (t, x, y, cp) => { let b = 0, bd = 1e9; for (let i = cp ? idx(t, t.cp[cp - 1].s) : 0, e = idx(t, t.cp[cp].s); i <= e; i++) { const d = (t.X[i] - x) ** 2 + (t.Y[i] - y) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
  const rank = () => { const T = now(), t = r.t; for (const q of r.L) { if (q.b && !q.fin && T >= q.b.fin) q.fin = q.b.fin; if (q.fin) q.w = 1e7 - q.fin; else if (q.out) q.w = -1; else if (q.b) q.w = botAt(q.b, t, T)[0]; else { const o = q.me ? { x: G.cx, y: G.cy } : N.all.get(q.i) || {}, c = Math.min(q.cp, t.cp.length - 1); q.w = o.x === undefined ? t.D[idx(t, c ? t.cp[c - 1].s : 0)] : t.D[along(t, o.x, o.y, c)]; } } return r.L.slice().sort((a, b) => b.w - a.w); };
  const ord = (n) => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'), clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}.${Math.floor((t * 10) % 10)}`;
  const best = (k, t) => { try { const o = JSON.parse(localStorage.getItem('jbc-race') || '{}'), was = o[k]; if (t && (!was || t < was)) { o[k] = Math.round(t * 100) / 100; localStorage.setItem('jbc-race', JSON.stringify(o)); } return was; } catch (e) { return 0; } };

  function finish(T) {
    const me = r.L.find((q) => q.me); r.fin = me.fin = T; tell(7, r.id, T); const p = rank().indexOf(me) + 1, n = r.L.length; const was = r.o.c ? 0 : best(r.o.k + '-' + r.o.car + '-' + r.o.laps, T); r.rec = !r.o.c && (!was || T < was);
    r.win = n > 1 ? Math.round(((300 + r.t.run * 0.5) * (PRIZE[p - 1] || 0.08) * Math.min(1.6, 0.7 + n * 0.12)) / 10) * 10 : r.rec && was ? 200 : 0; if (r.win) { pl.money += r.win; G.Snd && G.Snd.cash && G.Snd.cash(); } H.big(n > 1 ? `${ord(p)} PLACE` : 'FINISH', p === 1 ? '#ffd36b' : '#9cc4ff', clock(T) + (r.win ? ` &nbsp; ${rs(r.win)}` : '')); if (p === 1 && n > 1 && G.FX.firework) for (let i = 0; i < 4; i++) G.FX.firework(G.cx + cos(i * 1.6) * 14, G.cy + sin(i * 1.6) * 14, (pl.veh ? pl.veh.z : pl.z) + 13 + i * 2); r.end = performance.now() + 3200;
  }
  // the result, as a page. With friends it comes when all are there, or a minute after the first
  function result() {
    const L = rank(), t = r.t, o = r.o, host = r.host < 0, rec = r.rec, win = r.win; for (const q of L) if (q.b && !q.fin) q.fin = q.b.fin; L.sort((a, b) => (a.fin || 1e6 + (a.out ? 1 : 0)) - (b.fin || 1e6 + (b.out ? 1 : 0))); over(); G.state = 'pause'; G.In.unlock();
    const m = H.openMenu(`<div class="box pan"><h2>${L.length > 1 ? 'Result' : 'Finish'}</h2><p>${title(o)}, ${(t.run / 1000).toFixed(1)} km. ${V.D[CARS[o.car]].n}.</p>${L.map((q, i) => `<p style="display:flex;gap:14px;${q.me ? 'color:#ffd36b' : ''}"><span style="width:52px">${q.fin ? ord(i + 1) : ''}</span><span style="flex:1">${esc(q.n)}${q.b ? ' <small style="opacity:.65">computer</small>' : ''}</span><span>${q.fin ? clock(q.fin) : q.out ? 'left' : 'not finished'}</span></p>`).join('')}${win ? `<p>Your prize: ${rs(win)}</p>` : ''}${rec ? '<p style="color:#8fe8b4">Your best time on this track with this vehicle</p>' : ''}${host ? '<button data-a="again">Race again</button>' : ''}<button data-a="menu">New race</button><button data-a="b">Close</button></div>`); m.style.pointerEvents = 'none'; setTimeout(() => { m.style.pointerEvents = ''; }, 500);
    H.onMenu(m, (a) => { if (a === 'again') { const w = why(); if (w) { H.resume(); return H.toast(w); } return create(last.o, last.ids.filter((i) => N.all.has(i))); } if (a === 'menu') return S.menu(() => H.resume()); H.resume(); });
  }
  // everything back to normal
  function over() { if (!r) return; const q = r; r = null; if (q.st === 'grid' || q.st === 'go') { pl.god = q.god; if (G.q === q.q1) G.q = q.q; H.route = null; H.setWay(q.way || null); if (S.car && !S.car.gone) { S.car.keep = 0; S.car.hp = Math.min(S.car.hp, S.car.d.hp); } } hud(); }
  function stop(t) { if (!r) return; if (r.st === 'ask') { if (r.host < 0) { for (const [i] of r.ans) if (N.all.has(i)) send(i, [8, r.id]); } else send(r.host, [8, r.id]); } else tell(8, r.id); over(); if (t) H.toast(t); }
  S.quit = () => stop('You left the race');

  // ---------------------------------------------------------------- what the others say. Every number is checked: it can come from a changed game
  const int = (n, a, b) => Number.isInteger(n) && n >= a && n <= b, inCity = (x, y) => x > 5 && y > 5 && x < W.w - 5 && y < W.h - 5;
  S.heard = (i, a) => {
    const [k, id, ...b] = a, q = N.all.get(i); if (!q || !Number.isInteger(id)) return;
    if (k === 1) { const [t, car, bots, lv, laps] = b; if (!int(t, -1, TRACKS.length - 1) || !int(car, 0, CARS.length - 1) || !int(bots, 0, 7) || !int(lv, 0, 2) || !int(laps, 1, 5)) return; if (G.Chat.hushed(q.n) || performance.now() - (inviteAt.get(q.n) || -1e9) < 6000) return send(i, [3, id, 2]); if (r || S.inv || why() || pl.kid) return send(i, [3, id, 3]); inviteAt.set(q.n, performance.now()); S.inv = { id, i, n: q.n, o: { k: t, car, bots, lv, laps, c: null }, end: performance.now() + 25000 }; if (t >= 0) ask(); return; }
    if (k === 2) { if (S.inv && S.inv.id === id && S.inv.i === i && S.inv.o.k === -1 && b.length === 4 && inCity(b[0], b[1]) && inCity(b[2], b[3])) { S.inv.o.c = b; ask(); } return; }
    if (k === 8 && S.inv && S.inv.id === id && S.inv.i === i) { S.inv = null; hud(); return; } if (!r || r.id !== id) return;
    if (k === 3) { if (r.st !== 'ask' || r.host >= 0 || !r.ans.has(i)) return; r.ans.set(i, int(b[0], 1, 3) ? b[0] : 2); if ([...r.ans.values()].every((v) => v)) { if ([...r.ans.values()].some((v) => v === 1)) return launch(); } if (r.menu && r.menu.isConnected) lobby(); else H.toast(`${q.n}: ${b[0] === 1 ? 'is in' : 'not now'}`); return; }
    if (k === 4) { if (r.st !== 'ask' || r.host !== i) return; const s = sec(), T = Math.floor(s / 1e5) * 1e5 + b[0], T0 = T - s > 5e4 ? T - 1e5 : T - s < -5e4 ? T + 1e5 : T; if (T0 - s > 40 || T0 - s < -20 || !int(b[1], 1, MAX) || !int(b[2], 0, 7) || b[1] + b[2] > MAX) return; r.pre = { T0, n: b[1], bots: b[2], men: [] }; return; }
    if (k === 5) { const e = r.pre; if (!e || r.host !== i || !int(b[0], 0, MAX - 1) || !int(b[1], 0, 255) || e.men.some((m) => m[0] === b[0])) return; e.men.push([b[0], b[1] === N.id ? -1 : b[1]]); if (e.men.length < e.n) return; r.pre = null; if (!e.men.some((m) => m[1] < 0)) return over(); const w = why(); if (w) { r.L = e.men.filter((m) => m[1] >= 0).map((m) => ({ i: m[1] })); r.st = 'no'; tell(8, r.id); over(); return H.toast('The race started without you: ' + w.toLowerCase()); } if (G.state === 'pause') H.resume(); return begin(e.T0, e.bots, e.men); }
    if (k === 8 && r.st === 'ask') { if (r.host === i) { over(); H.toast('The race was cancelled'); } else if (r.host < 0 && r.ans.has(i)) { r.ans.set(i, 2); if (r.menu && r.menu.isConnected) lobby(); } return; }
    const e = r.L.find((m) => m.i === i); if (!e) return; if (k === 6 && int(b[0], 1, r.t.cp.length)) e.cp = Math.max(e.cp, b[0]); else if (k === 7 && b[0] > 5 && b[0] < 3600 && !e.fin) { e.fin = b[0]; e.cp = r.t.cp.length; if (!r.first) r.first = performance.now(); H.toast(`${esc(e.n)} is at the finish: ${clock(e.fin)}`); } else if (k === 8 && !e.fin) { e.out = 1; H.toast(`${esc(e.n)} left the race`); }
  };
  const yes = () => { const v = S.inv; S.inv = null; if (!v) return; const w = why() || (r ? 'You are in a race already' : ''), t = !w && N.all.has(v.i) && setup(v.o); if (!t) { if (N.all.has(v.i)) send(v.i, [3, v.id, 3]); hud(); return H.toast(w || 'This race is gone'); } r = { id: v.id, host: v.i, o: v.o, t, st: 'ask', ans: new Map(), t0: performance.now(), L: [] }; send(v.i, [3, v.id, 1]); hud(); };
  const nope = () => { const v = S.inv; S.inv = null; if (v && N.all.has(v.i)) send(v.i, [3, v.id, 2]); hud(); };
  const ask = () => { G.Snd && G.Snd.ui(); hud(); };

  // ---------------------------------------------------------------- the page where a race is made
  let pick = { k: 0, car: 0, bots: 3, lv: 1, laps: 1 }, chosen = new Set();
  S.menu = (back) => {
    if (r && r.st === 'ask' && r.host < 0) return lobby(); if (r) { G.state = 'pause'; G.In.unlock(); const m = H.openMenu(`<div class="box pan"><h2>Race</h2><button data-a="b">Go on</button><button data-a="q">Leave this race</button></div>`); return H.onMenu(m, (a) => { H.resume(); if (a === 'q') S.quit(); }); }
    const w = why(); if (w) { H.resume(); return H.toast(w); } G.state = 'pause'; G.In.unlock(); const o = pick, F = N.st === 'in' ? [...N.all.values()].filter((q) => q.x !== undefined).sort((a, b) => a.d - b.d).slice(0, 24) : [], way = H.way, km = (q) => (q.d < 950 ? Math.round(q.d / 10) * 10 + ' m' : (q.d / 1000).toFixed(1) + ' km'); if (o.k < 0 && !way) o.k = 0; for (const i of [...chosen]) if (!F.some((q) => q.i === i)) chosen.delete(i);
    const opt = (id, L, v) => `<select id="${id}">${L.map(([a, t]) => `<option value="${a}" ${a === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`, T = TRACKS.map((t, i) => { const e = track(t.p, t.loop, 1, t.any); return e ? [i, `${t.n} (${(e.run / 1000).toFixed(1)} km)`] : 0; }).filter(Boolean); T.push([-1, way ? 'From here to my mark on the map' : 'To a mark on the map: set one first (M)']);
    const m = H.openMenu(`<div class="box pan"><h2>Race</h2><p>Track</p>${opt('rk', T, o.k)}<div class="row"><div><p>Vehicle for everybody</p>${opt('rc', CARS.map((c, i) => [i, V.D[c].n]), o.car)}</div><div id="rlb"><p>Laps</p>${opt('rl', [1, 2, 3, 4, 5].map((n) => [n, n]), o.laps)}</div></div><div class="row"><div><p>Computer racers</p>${opt('rb', [0, 1, 2, 3, 4, 5, 6, 7].map((n) => [n, n ? n : 'None']), o.bots)}</div><div><p>How fast they are</p>${opt('rv', LEVEL.map((l, i) => [i, l[0]]), o.lv)}</div></div><p id="rt" style="color:#8fe8b4"></p>${N.st !== 'in' ? `<p>${N.can ? 'Go online to invite friends (Pause, Play online).' : ''}</p>` : F.length ? `<p>Friends (up to 7)</p>${F.map((q) => `<label class="ply" style="cursor:pointer"><input type="checkbox" data-f="${q.i}" ${chosen.has(q.i) ? 'checked' : ''}><i style="background:${q.col}"></i><span>${esc(q.n)} <small>${km(q)}</small></span></label>`).join('')}` : '<p>Nobody else is online. Send your friends the link of the game.</p>'}<button data-a="go"></button><button data-a="b">Back</button></div>`);
    const g = m.querySelector('[data-a="go"]'), $ = (i) => m.querySelector('#' + i), read = () => { o.k = +$('rk').value; if (o.k < 0 && !way) { o.k = 0; $('rk').value = 0; H.toast('Open the map (M) and tap a place first'); } o.car = +$('rc').value; o.bots = +$('rb').value; o.lv = +$('rv').value; o.laps = +$('rl').value; const lp = o.k >= 0 && TRACKS[o.k].loop; $('rlb').style.visibility = lp ? '' : 'hidden'; if (!lp) o.laps = 1; g.textContent = chosen.size ? `Invite ${chosen.size} and race` : o.bots ? 'Race against the computer' : 'Practise alone'; const b = o.k >= 0 && best(o.k + '-' + o.car + '-' + o.laps); $('rt').textContent = b ? 'Your best time: ' + clock(b) : ''; }; read(); for (const e of m.querySelectorAll('select')) e.onchange = read;
    for (const e of m.querySelectorAll('[data-f]')) e.onchange = () => { const i = +e.dataset.f; if (e.checked && chosen.size >= MAX - 1) { e.checked = false; return; } if (e.checked) chosen.add(i); else chosen.delete(i); read(); };
    H.onMenu(m, (a) => { if (a === 'b') return back ? back() : H.resume(); read(); const c = o.k < 0 ? [G.cx, G.cy, way.x, way.y] : null; if (c && hyp(c[0] - c[2], c[1] - c[3]) < 350) return H.toast('The mark is too close. Choose a place farther away.'); create({ k: o.k, car: o.car, bots: o.bots, lv: o.lv, laps: o.laps, c }, [...chosen]); });
  };
  S.label = () => (r ? '<button data-a="race">Race: go on or leave</button>' : '<button data-a="race">Race with friends or the computer</button>');

  // ---------------------------------------------------------------- on the screen
  const CSS = '#ui .rac{position:absolute;left:50%;top:10px;transform:translateX(-50%);text-align:center;font:22px Jr;color:#fff6e2;background:#131c38c8;border:3px solid #e8c48f;padding:4px 16px;white-space:nowrap;text-shadow:none}#ui .rac b{font:34px Px;color:#ffd36b;font-weight:400;margin-right:10px}#ui .rac small{display:block;font-size:17px;opacity:.85;white-space:normal;max-width:58vw}#ui .rcd{position:absolute;left:0;right:0;top:26%;text-align:center;font:150px Px;color:#ffd36b;text-shadow:7px 7px 0 #7c2f1c;pointer-events:none}#ui .rpop{position:absolute;left:50%;top:84px;transform:translateX(-50%);padding:12px 20px;font:23px Jr;text-align:center;pointer-events:auto;z-index:5;max-width:92vw}#ui .rpop button{font:23px Jr;color:#fff6e2;background:#2f7a45;border:3px solid #8fe8b4;padding:5px 20px;margin:8px 6px 0;cursor:pointer}#ui .rpop button+button{background:#2a3d72;border-color:#5d86c8}@media(max-height:480px){#ui .rac{top:46px;font-size:18px;padding:2px 10px}#ui .rac b{font-size:26px}#ui .rac small{font-size:14px}#ui .rcd{font-size:96px}#ui .rpop{font-size:19px;padding:8px 14px}}';
  const el = (c) => { const e = document.createElement('div'); e.className = c; e.style.display = 'none'; document.getElementById('ui').appendChild(e); return e; };
  const put = (e, t) => { if (e._t !== t) { e._t = t; e.innerHTML = t; } const d = t ? '' : 'none'; if (e.style.display !== d) e.style.display = d; };
  function hud() {
    if (!box) { const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); box = el('rac'); big = el('rcd'); pop = el('rpop pan'); }
    const v = S.inv, key = v ? v.id + (touch() ? 't' : '') : ''; if (shown !== key) { shown = key; if (!v) put(pop, ''); else { const t = setup(v.o); put(pop, `<b style="color:#ffd36b">${esc(v.n)}</b> invites you to a race<br>${title(v.o)}${t ? `, ${(t.run / 1000).toFixed(1)} km` : ''}<br>${V.D[CARS[v.o.car]].n}<br><button>${touch() ? 'Join' : 'X: join'}</button><button>No</button>`); const B = pop.querySelectorAll('button'); B[0].onclick = yes; B[1].onclick = nope; } }
    if (!r || G.state !== 'play') { put(box, ''); put(big, ''); return; } if (r.st === 'ask') { put(box, r.host < 0 ? `Waiting for your friends &nbsp; ${touch() ? '' : 'X: open'}` : `You are in. Waiting for ${esc(pname(r.host))} to start`); put(big, ''); return; }
    const T = now(), L = rank(), p = L.findIndex((q) => q.me), n = L.length, me = L[p]; if (T < 0) { const s = Math.ceil(-T); put(box, `${title(r.o)}<small>${n > 1 ? L.map((q) => esc(q.n)).join(', ') : 'Practice'}</small>`); put(big, s <= 3 ? '' + s : ''); if (s > 3) put(box, `${title(r.o)}<small>Start in ${s}</small>`); if (bw !== 's' + s && s <= 3) { bw = 's' + s; G.Snd && G.Snd.play && G.Snd.play('bell1', { gain: 0.5, rate: 1.2 }); } return; }
    if (bw !== 'go') { bw = 'go'; G.Snd && G.Snd.play && G.Snd.play('air', { gain: 0.45, rate: 1.1 }); } put(big, T < 1.1 ? 'GO!' : '');
    const list = L.slice(0, 8).map((q, i) => `<span style="${q.me ? 'color:#ffd36b' : q.out ? 'opacity:.5' : ''}">${i + 1} ${esc(q.n.slice(0, 11))}</span>`).join(' &nbsp; '); put(box, `<b>${n > 1 ? ord(p + 1) + ' of ' + n : clock(r.fin || T)}</b>${n > 1 ? clock(r.fin || T) + ' &nbsp; ' : ''}${me.fin ? (r.first || others().some((q) => !q.fin) ? 'Waiting for the others' : 'Finished') : `Gate ${Math.min(r.cp + 1, r.t.cp.length)} of ${r.t.cp.length}`}${n > 1 ? `<small>${list}</small>` : ''}`);
  }
  S.blips = () => { if (!S.racing() || r.fin) return []; const c = r.t.cp[r.cp], o = c ? [{ x: c.x, y: c.y, c: '#ffd36b', s: 7, far: 1 }] : []; for (const q of r.L) if (q.b && q.x !== undefined) o.push({ x: q.x, y: q.y, c: '#ff6a4a', s: 4 }); return o; };

  // ---------------------------------------------------------------- gates over the road
  { const O = G.Models.O || {}, B = G.Models.B, NE = 35, add = (n, f) => { O[n] = f; }; [9.4, 13.6, 18].forEach((w, i) => {
    const h = w / 2; add('rgate' + i, () => { const b = new B(); b.both(0, h, 0, 0.42, 0.42, 5.7, [40, 44, 66]).both(-0.24, h, 0.3, 0.06, 0.2, 5, [255, 196, 60], NE).box(0, 0, 5.3, 0.36, w, 0.7, [40, 44, 66]).box(-0.2, 0, 5.36, 0.05, w - 0.4, 0.12, [255, 196, 60], NE).box(-0.2, 0, 5.82, 0.05, w - 0.4, 0.12, [255, 196, 60], NE); for (let k = -2; k <= 2; k++) b.box(-0.2, k * w * 0.17, 5.54, 0.05, 0.7, 0.22, [90, 220, 255], NE); return b; });
    add('rline' + i, () => { const b = new B(), n = Math.round(w / 0.62), u = w / n; b.both(0, h, 0, 0.5, 0.5, 6.4, [236, 236, 232]); b.box(0, 0, 5.2, 0.3, w, 1.24, [20, 22, 28]); for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) if ((k + j) % 2) for (const s of [-1, 1]) b.box(s * 0.17, -h + (k + 0.5) * u, 5.2 + j * 0.62, 0.04, u, 0.62, [244, 244, 238], NE); for (let k = 0; k < n; k++) for (let j = 0; j < 3; j++) b.box(j * u - u, -h + (k + 0.5) * u, 0.03, u, u, 0.02, (k + j) % 2 ? [240, 240, 236] : [24, 26, 32]); return b; }); }); }
  const WH = [1, 1, 1], arch = (g, line, glow) => { if (hyp(g.x - G.cx, g.y - G.cy) > 520) return; if (g.h === undefined || !g.hk) { g.h = high(g.x, g.y, g.z); g.hk = hyp(g.x - G.cx, g.y - G.cy) < 200; } R.inst((line ? 'rline' : 'rgate') + g.m, g.x, g.y, g.h, g.a, 0, 0, 0, 0, WH, 0, WH, 0); if (!glow) return; const w = [4.7, 6.8, 9][g.m], t = R.env.time, k = 0.75 + 0.25 * sin(t * 5); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) R.sprite(1, g.x - sin(g.a) * w * s, g.y + cos(g.a) * w * s, g.h + 6.5 + i * 2.6, 2.6 - i * 0.2, 1, 0.72, 0.2, (0.5 - i * 0.07) * k, 1); };

  // ---------------------------------------------------------------- every frame
  // the computer racers drive on the track; round slower traffic and round each other they go to the side
  S.cars = (dt, L) => {
    if (S.inv && (performance.now() > S.inv.end || !N.all.has(S.inv.i))) nope(); if (!S.racing()) return; if (G.state === 'play') r.clk += dt; const T = now(), t = r.t; for (const q of r.L) { if (!q.b) continue; const [s, v] = botAt(q.b, t, T), c = q.v, g0 = at(t, s), hw = Math.max(1.2, g0.w / 2 - 1.3); q.s = s; let to = clamp((q.b.i & 1 ? 1 : -1) * clamp(g0.w / 4, 1.25, 2.3) * (s < LINE + 30 ? 1 : 0.55) + sin(s * 0.013 + q.b.i * 2) * 0.8 * (s < LINE + 30 ? 0 : 1), -hw, hw);
      if (hyp(g0.x - G.cx, g0.y - G.cy) < 260 && T > 0) { const ca = cos(g0.a), sa = sin(g0.a), look = 8 + v * 1.1, no = []; for (const o of V.list) { const dx = o.x - g0.x, dy = o.y - g0.y; if (Math.abs(dx) > look + 6 || Math.abs(dy) > look + 6) continue; const f = dx * ca + dy * sa, l = -dx * sa + dy * ca; if (f > -4 && f < look && Math.abs(l) < g0.w && o !== c) no.push([l, (o.d.w + c.d.w) / 2 + 0.5]); } for (const o of r.L) if (o.b && o !== q && o.s !== undefined && o.s - s > -5 && o.s - s < 9 && (o.s > s || o.b.i < q.b.i)) no.push([o.l, c.d.w + 0.4]); let bv = 1e9, bx = to; for (let k = 0; k <= 8; k++) { const x = -hw + (2 * hw * k) / 8; let e = Math.abs(x - to) * 0.4 + Math.abs(x - q.l) * 0.25; for (const [l, w] of no) { const d = Math.abs(l - x); if (d < w) e += 14 * (1 - d / w) + 6; } if (e < bv) { bv = e; bx = x; } } to = no.length ? bx : to; }
      const max = (0.6 + v * 0.14) * dt, was = q.l; q.l = s <= q.b.s0 + 0.5 ? to : q.l + clamp((to - q.l) * Math.min(1, dt * 3), -max, max); const g = at(t, s, q.l), sl = dt > 0 ? clamp((q.l - was) / dt / Math.max(4, v), -0.25, 0.25) : 0, a = g.a + sl; q.x = g.x; q.y = g.y; const near = hyp(g.x - G.cx, g.y - G.cy) < 700; if (!near) { c.zk = 0; continue; } const z = high(g.x, g.y, c.zk ? c.z : g.z); c.x = g.x; c.y = g.y; c.z = c.zk ? c.z + (z - c.z) * Math.min(1, dt * 14) : z; c.zk = 1; const fr = at(t, s + 2.4, q.l), zf = high(fr.x, fr.y, c.z), da = G.angDiff(c.a, a); c.a = Math.abs(da) > 1 ? a : c.a + da * Math.min(1, dt * 12); c.pitch += (clamp(Math.atan2(zf - z, 2.4), -0.3, 0.3) - c.pitch) * Math.min(1, dt * 8); c.steer += (clamp(da * 3, -0.5, 0.5) - c.steer) * Math.min(1, dt * 8); c.brake = c.fwd - v > 5 * dt; c.fwd = v; c.vx = cos(c.a) * v; c.vy = sin(c.a) * v; c.spin += (v * dt) / G.Models.axles(c.d).R; if (V.feel && hyp(g.x - G.cx, g.y - G.cy) < 130) V.feel(c, dt, 0); L.push(c); }
  };
  S.update = (dt) => {
    if (!hooked) hook();
    if (G.In.hit('race')) { if (G.Duty.on) G.Duty.radio(); else if (S.inv) yes(); else if (S.racing()) S.back(); else if (!why() || r) S.menu(() => H.resume()); else H.toast(why()); }
    if (r && r.st === 'ask') { if (r.host >= 0 && (!N.all.has(r.host) || performance.now() - r.t0 > 90000)) { over(); H.toast('The race did not start'); } else if (r.host < 0 && performance.now() - r.t0 > 90000) { if ([...r.ans.values()].includes(1)) launch(); else stop('Nobody joined'); } }
    if (!S.racing()) { if ((tH -= dt) < 0) { tH = 0.2; if (box || S.inv) hud(); } return; }
    const T = now(), t = r.t, v = pl.veh; if (r.st === 'grid' && T >= 0) r.st = 'go'; const on = v && v === S.car;
    if (on && (T < 0 || T < r.hold)) { Object.assign(v, { x: r.g.x, y: r.g.y, a: r.g.a, vx: 0, vy: 0, yr: 0, fwd: 0 }); r.px = undefined; }
    if (T >= 0 && !r.fin && !G.cine) {
      if (!on) { if ((r.out = (r.out || 0) + dt) > 3) S.back(); } else r.out = 0; if (v) { if (v.fire > 0 || v.hp < v.d.hp) { v.fire = 0; v.hp = v.d.hp * 4; } r.slow = V.speed(v) < 1.5 && T > 4 ? (r.slow || 0) + dt : 0; if (r.slow > 4) { r.slow = -12; H.toast(touch() ? 'Stuck? RESET puts you back on the road' : 'Stuck? <b>X</b> puts you back on the road'); } }
      const c = t.cp[r.cp], x = G.cx, y = G.cy, ca = cos(c.a), sa = sin(c.a), f1 = (x - c.x) * ca + (y - c.y) * sa, l = Math.abs(-(x - c.x) * sa + (y - c.y) * ca), f0 = r.px === undefined ? f1 : (r.px - c.x) * ca + (r.py - c.y) * sa; r.px = x; r.py = y;
      if (f1 >= 0 && f1 < 16 && l < c.w / 2 + 9 && Math.abs((v ? v.z : pl.z) - (c.h === undefined ? high(c.x, c.y, c.z) : c.h)) < 7) { const tt = T - (f0 < 0 && f1 > f0 ? (dt * f1) / (f1 - f0) : 0); r.cp++; r.L.find((q) => q.me).cp = r.cp; tR = 0; if (r.cp >= t.cp.length) finish(tt); else { tell(6, r.id, r.cp); G.Snd && G.Snd.play && G.Snd.play('coin', { gain: 0.5, rate: 1.3 }); } }
    }
    if ((tR -= dt) < 0) { tR = 0.7; for (const q of r.L) { if (q.i >= 0 && !q.fin && !q.out && !N.all.has(q.i)) { q.out = 1; H.toast(`${esc(q.n)} left the race`); } } if (!r.fin) { const b = along(t, G.cx, G.cy, r.cp), pts = [], e = idx(t, t.cp[t.cp.length - 1].s); for (let i = b; i <= e; i += 2) pts.push(t.X[i], t.Y[i]); H.route = { pts, len: t.D[e] - t.D[b] }; } else H.route = null; }
    if (r.fin) { const left = others().filter((q) => !q.fin); if (performance.now() > r.end && (!left.length || performance.now() - Math.max(r.end, r.first || 0) > WAIT * 1000)) return result(); } else if (r.first && performance.now() - r.first > WAIT * 1000) { H.big('RACE OVER', '#ff9d7d'); tell(8, r.id); return result(); }
    if (T < 25) arch(t.line, 1, 0); if (!r.fin) { for (let k = 0; k < 2; k++) { const c = t.cp[r.cp + k]; if (c) arch(c, r.cp + k === t.cp.length - 1, !k); } } else arch(t.cp[t.cp.length - 1], 1, 0);
    if ((tH -= dt) < 0) { tH = 0.1; hud(); }
  };
  // no police and no travelling away while a race is on
  const crime = G.Police.crime; G.Police.crime = (...a) => { if (!S.racing()) crime(...a); };
  let hooked = 0; const hook = () => { hooked = 1; const travel = G.Game.travel; G.Game.travel = (...a) => { if (S.racing() && r.car0) S.quit(); if (r && r.st === 'grid') r.car0 = 1; return travel(...a); }; };
  S.test = { now, track, TRACKS, CARS, plan, botAt, at, create: (o, ids) => create(o, ids), get r() { return r; }, yes, nope };
})();
