// How the traffic drives. Every vehicle follows its own smooth line: lane, bends, a proper curve at each crossing.
// Along that line it speeds up and brakes like a careful driver, keeps a distance, gives way where two lines cross,
// leaves a crossing free when it cannot clear it, goes round slow or standing things, and never moves into another vehicle.
(() => {
  const G = window.G, W = G.W, V = G.Veh, T = G.Traffic, R = G.R, hyp = Math.hypot, cl = G.clamp;
  const D = 1.25, N = 112, BACK = 9; // metres between two points of a line, points kept, metres kept behind the vehicle
  const a1 = { x: 0, y: 0, a: 0, z: 0 };
  const one = (e) => (W.rFlags[W.eWay[e]] & 1) !== 0;

  // ---------------------------------------------------------------- roads
  // Place across the road, in metres from its middle; minus is left. k = 0 near the middle, 1 near the edge. k below 0: a bus, -k metres from the left edge
  const room = { lo: 0, hi: 0 };
  const lane = (e, k, d) => {
    const w = W.edgeWidth(e), hw = d ? d.w / 2 : 0.85, u = one(e), far = Math.max(0, w / 2 - hw - 0.25);
    room.lo = -far; room.hi = u ? far : -(hw + 0.12); if (room.lo > room.hi) room.lo = room.hi; // both ways on one road: stay left of the middle
    if (k < 0) return cl(-w / 2 - k, room.lo, room.hi);
    return room.hi + (room.lo - room.hi) * k;
  };
  T.lane = lane;
  T.fits = (d, e) => {
    const w = W.edgeWidth(e), f = W.rFlags[W.eWay[e]], t = W.edgeWayType(e);
    if (f & 8 || (t >= 9 && !d.two)) return false; if (d.l > 6) return w >= 6;
    return w >= (one(e) ? d.w + 0.7 : d.w * 2 + 0.3) && (d.w < 1.4 || t < 8);
  };
  const maxV = (e) => { const s = W.rSpeed[W.eWay[e]] / 3.6, w = W.edgeWidth(e); return Math.min(s, w < 4 ? 4.5 : w < 5.5 ? 7 : 99) * 0.8 * G.Flow.slow(e); };
  // where a vehicle likes to drive: slow ones at the edge, cars in rows on wide roads
  T.place = (d) => { const r = Math.random(); return d.pedal || d.cart || d.topM < 13 ? 0.75 + r * 0.25 : d.two ? 0.25 + r * 0.75 : d.l > 6 ? 0.25 + r * 0.3 : r < 0.5 ? 0.1 + r * 0.2 : 0.55 + (r - 0.5) * 0.3; };

  // signals of one big crossing work together, although the map has a separate one on each carriageway
  let root = null; const same = () => { root = new Map(); for (const n of T.sig) { let r = n; for (const m of T.sig) if (m < r && hyp(W.gX[m] - W.gX[n], W.gY[m] - W.gY[n]) < 45) r = root.get(m) ?? m; root.set(n, r); } };
  T.signal = (n, axis) => { if (G.tod < 6 || G.tod >= 23) return 3; if (!root) same(); const t = ((G.Share && G.Share.on ? G.Share.sec : R.env.time) + (root.get(n) ?? n) * 3.17) % 36; return axis ? (t < 19 ? 2 : t < 33 ? 0 : t < 35 ? 1 : 2) : t < 15 ? 0 : t < 17 ? 1 : 2; };
  const axis = (a) => (Math.abs(Math.cos(a)) > 0.707 ? 0 : 1);

  // which way at the end of piece he
  const pick = (v, he) => {
    const n = W.edgeEnd(he), a = W.adjStart[n], b = W.adjStart[n + 1]; W.edgeAt(he, W.eLen[he >> 1], a1); const h = a1.a, big = v.d.l > 6; let tot = 0, best = -1;
    for (const strict of [1, 0]) { for (let k = a; k < b; k++) { const c = W.adj[k]; if (c >> 1 === he >> 1 && b - a > 1) continue; if (strict ? !T.fits(v.d, c >> 1) : W.edgeWayType(c >> 1) >= 9 || W.edgeWidth(c >> 1) < v.d.w + 0.4) continue; W.edgeAt(c, Math.min(4, W.eLen[c >> 1] / 2), a1); const t = Math.abs(G.angDiff(h, a1.a)); let w = t < 0.5 ? 3 : t < 1.9 ? 1 : big ? 0.001 : 0.02; w *= cl(G.Flow.dens(c >> 1) / (G.Flow.dens(he >> 1) + 0.01), 0.05, 1.6); if (W.edgeWayType(c >> 1) >= 8) w *= 0.15; tot += w; if (Math.random() * tot < w) best = c; } if (best >= 0) return best; }
    return one(he >> 1) ? -1 : he ^ 1;
  };
  T.pick = pick;

  // ---------------------------------------------------------------- the line of a vehicle
  // raw points come from straight pieces and curves, then each is averaged with its neighbours: no kinks
  const pool = []; const mk = () => ({ rx: new Float32Array(N), ry: new Float32Array(N), x: new Float32Array(N), y: new Float32Array(N), z: new Float32Array(N), c: new Float32Array(N), s: new Float32Array(N), a: new Float32Array(N), v: new Float32Array(N), l: new Float32Array(N), r: new Float32Array(N), h: new Int32Array(N), e: new Float32Array(N), ev: [] });
  const nseg = (he) => W.eP1[he >> 1] - W.eP0[he >> 1], vp = (he, j) => (he & 1 ? W.eP1[he >> 1] - j : W.eP0[he >> 1] + j);
  const sv = (he, j) => { const c = W.cum(he >> 1); return he & 1 ? c[c.length - 1] - c[c.length - 1 - j] : c[j]; };
  const seg = (he, j, o) => { const p = vp(he, j), q = vp(he, j + 1), X = W.rXY; o.x = X[p * 2]; o.y = X[p * 2 + 1]; const dx = X[q * 2] - o.x, dy = X[q * 2 + 1] - o.y; o.L = hyp(dx, dy) || 0.01; o.c = dx / o.L; o.s = dy / o.L; o.a = Math.atan2(dy, dx); return o; };
  const A = {}, B = {}, C = {};
  const add = (q, x, y, he, s) => { if (q.m >= N) return; const i = q.m++; q.rx[i] = x; q.ry[i] = y; q.h[i] = he; q.e[i] = s; const l = lane(he >> 1, q.k, q.d); q.l[i] = room.lo - l; q.r[i] = room.hi - l; };
  // a dense row of points goes in, points every D metres come out
  const feed = (q, x, y, he, s) => { let dx = x - q.lx, dy = y - q.ly, L = hyp(dx, dy); while (q.rest <= L && L > 1e-6) { const t = q.rest / L; q.lx += dx * t; q.ly += dy * t; if (he === q.lh) q.ls += (s - q.ls) * t; else { q.lh = he; q.ls = s; } add(q, q.lx, q.ly, he, q.ls); L -= q.rest; q.rest = D; dx = x - q.lx; dy = y - q.ly; } q.rest -= L; q.lx = x; q.ly = y; q.lh = he; q.ls = s; };
  const len = (q) => q.d0 + q.m * D - q.rest;
  const curve = (q, x0, y0, c0, s0, x3, y3, c3, s3, he, sA, ra, he2, sB, rb, turn) => { // from one lane to the next
    const L = hyp(x3 - x0, y3 - y0), t2 = turn * turn, f = L * (0.333 + 0.034 * t2), x1 = x0 + c0 * f, y1 = y0 + s0 * f, x2 = x3 - c3 * f, y2 = y3 - s3 * f, n = Math.max(2, Math.ceil(L / 0.6)), all = ra + rb;
    for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t, b0 = u * u * u, b1 = 3 * u * u * t, b2 = 3 * u * t * t, b3 = t * t * t, g = all * t; feed(q, b0 * x0 + b1 * x1 + b2 * x2 + b3 * x3, b0 * y0 + b1 * y1 + b2 * y2 + b3 * y3, g < ra ? he : he2, g < ra ? sA + g : sB + g - ra); }
  };
  const along = (he, j, t, r) => { seg(he, j, C); while (t + r > C.L && j + 1 < nseg(he)) { r -= C.L - t; t = 0; j++; seg(he, j, C); } C.j = j; C.t = Math.min(C.L, t + r); return C; };
  const step = (v, q) => { // the line grows by one bend
    const he = q.he, k = q.k, d = v.d; seg(he, q.j, A); const oa = lane(he >> 1, k, d), left = A.L - q.t; if (left > 36) { q.t += 16; feed(q, A.x + A.c * q.t - A.s * oa, A.y + A.s * q.t + A.c * oa, he, sv(he, q.j) + q.t); return; } let h2 = he, j2 = q.j + 1;
    if (j2 >= nseg(he)) { h2 = v.bl && !v.bl.job ? G.Bus.after(v, q) : v.way ? v.way(he, v) : pick(v, he); j2 = 0; if (h2 < 0) { feed(q, A.x + A.c * A.L - A.s * oa, A.y + A.s * A.L + A.c * oa, he, sv(he, q.j + 1)); q.end = 1; return; } }
    const ob = h2 === he ? oa : lane(h2 >> 1, k, d), node = h2 !== he, uturn = node && h2 >> 1 === he >> 1, L2 = W.eLen[h2 >> 1] - sv(h2, j2), top = node ? L2 * 0.55 : L2 * 0.7, wide = d.two ? 3 : d.l > 6 ? 8 : d.l < 3 ? 3.4 : 4.6;
    let rb = Math.min(1.5, top), ra = 1.5, turn = 0; for (let g = 0; g < 3; g++) { along(h2, j2, 0, rb); turn = G.angDiff(A.a, C.a); const th = Math.min(2.1, Math.abs(turn)), tn = Math.tan(th / 2), inner = turn * oa > 0, o = Math.abs(oa), r = uturn ? 0.1 : Math.max(1 + Math.abs(ob - oa) * 2.2, tn * (inner ? wide + o : Math.max(1.2, wide - o))); ra = Math.min(left, r); rb = Math.min(top, r); }
    along(h2, j2, 0, rb); const t0 = A.L - ra, x0 = A.x + A.c * t0 - A.s * oa, y0 = A.y + A.s * t0 + A.c * oa, sA = sv(he, q.j) + t0, sB = sv(h2, j2);
    if (t0 > q.t + 0.01) feed(q, x0, y0, he, sA);
    if (node) { const n = W.edgeEnd(he), f = W.gFlag[n]; let w = 0, jn = 0; for (let i = W.adjUStart[n]; i < W.adjUStart[n + 1]; i++) { const e = W.adjU[i] >> 1; if (e === he >> 1 || e === h2 >> 1 || W.edgeWayType(e) >= 9) continue; w = Math.max(w, W.edgeWidth(e) / 2); if (W.edgeWayType(e) < 6 && W.edgeWidth(e) >= 5) jn++; } if (Math.abs(turn) > 0.6) w = Math.max(w, W.edgeWidth(h2 >> 1) / 2); const sig = (f & 1) !== 0 && len(q) - q.sg > 38; if (sig) q.sg = len(q); q.ev.push({ d: len(q) + ra, w, n, jn, turn, sig: sig ? 1 + axis(A.a) : 0 }); }
    curve(q, x0, y0, A.c, A.s, C.x + C.c * C.t - C.s * ob, C.y + C.s * C.t + C.c * ob, C.c, C.s, he, sA, ra, h2, sB, rb, uturn ? Math.PI : turn);
    q.he = h2; q.j = C.j; q.t = C.t;
  };
  // round the gates, trees and small islands that stand in the middle of a road
  const push = (q, i, m) => { for (const L of [G.Scenes.islands, G.LM.isles || []]) for (const o of L) { const dx = q.rx[i] - o[0], dy = q.ry[i] - o[1], r = o[2] + m; if (dx > r || dx < -r || dy > r || dy < -r) continue; const d = hyp(dx, dy) || 0.1; if (d < r) { q.rx[i] = o[0] + (dx / d) * r; q.ry[i] = o[1] + (dy / d) * r; } } };
  const finish = (q) => { const X = q.rx, Y = q.ry, end = q.end ? q.m : q.m - 3; for (let i = q.p; i < q.m; i++) push(q, i, q.d.w / 2 + 0.9); q.p = q.m;
    for (let i = q.n; i < end; i++) { const a = Math.max(0, i - 2), b = Math.max(0, i - 1), c = Math.min(q.m - 1, i + 1), e = Math.min(q.m - 1, i + 2); q.x[i] = (X[a] + 2 * X[b] + 3 * X[i] + 2 * X[c] + X[e]) / 9; q.y[i] = (Y[a] + 2 * Y[b] + 3 * Y[i] + 2 * Y[c] + Y[e]) / 9; const dx = X[c] + X[e] - X[a] - X[b], dy = Y[c] + Y[e] - Y[a] - Y[b], l = hyp(dx, dy); if (l > 0.01) { q.c[i] = dx / l; q.s[i] = dy / l; q.a[i] = Math.atan2(dy, dx); } else if (i) { q.c[i] = q.c[i - 1]; q.s[i] = q.s[i - 1]; q.a[i] = q.a[i - 1]; } else { q.c[i] = q.sc; q.s[i] = q.ss; q.a[i] = Math.atan2(q.ss, q.sc); }
      const w = i > 1 ? Math.abs(G.angDiff(q.a[i - 2], q.a[i])) / (2 * D) : 0; q.v[i] = w > 0.01 ? Math.max(q.d.two ? 2.6 : 2.2, Math.sqrt((q.d.l > 6 ? 1.3 : q.d.two ? 2.6 : 2.1) / w)) : 99; W.edgeAt(q.h[i], q.e[i], a1); q.z[i] = a1.z || 0; }
    q.n = Math.max(q.n, end); };
  const grow = (v, q, need) => { let g = 0; while (!q.end && q.d0 + (q.m - 4) * D < need && q.m < N - 2 && g++ < 60) step(v, q); finish(q); };
  const trim = (q, d) => { const k = Math.floor((d - BACK - q.d0) / D); if (k < 14) return; for (const a of [q.rx, q.ry, q.x, q.y, q.z, q.c, q.s, q.a, q.v, q.l, q.r, q.h, q.e]) a.copyWithin(0, k, q.m); q.m -= k; q.n -= k; q.p -= k; q.d0 += k * D; while (q.ev.length && q.ev[0].d < d - 25) q.ev.shift(); };
  // put a vehicle on piece he, s metres from its start. With v.join it keeps its place and drives from there onto its lane
  T.onRail = (v, he, s, k = T.place(v.d)) => {
    const d = v.d, q = (v.ai && v.ai.q) || pool.pop() || mk(), Lh = W.eLen[he >> 1], join = v.join; v.rail = 1; v.parked = 0; v.join = 0; s = cl(s, 0, Lh);
    const ai = (v.ai = { he, s, k, q, d: BACK, max: (0.8 + Math.random() * 0.34) * Math.min(1, d.topM / 14), acc: d.cart ? 0.6 : d.pedal ? 0.9 : d.l > 6 ? 1.1 : d.two ? 2.5 : d.w < 1.4 ? 1.6 : 2, A: 0, gap: 99, gv: 0, kind: 0, by: null, why: '', wait: 0, panic: 0, t: (Math.random() * 4) | 0, off: 0, ov: 0, sh: 0, pull: 0, vc: 99, sd: 99, gd: 99, gt: 0, give: null, force: 0, slip: 0, skip: 0, past: null, back: 0, react: 0, nb: [] });
    Object.assign(q, { m: 0, n: 0, p: 0, d0: 0, rest: D, end: 0, he, j: 0, t: 0, k, d, sg: -99, bi: -1, lh: he, ls: s }); q.ev.length = 0;
    const lk = lane(he >> 1, k, d); let x, y, c, n;
    if (join) { x = v.x; y = v.y; c = Math.cos(v.a); n = Math.sin(v.a); } else { W.edgeAt(he, s, a1); c = Math.cos(a1.a); n = Math.sin(a1.a); x = a1.x - n * lk; y = a1.y + c * lk; v.x = x; v.y = y; v.a = a1.a; v.z = a1.z || W.terr(x, y); }
    let j = 0; if (!join) { // behind the vehicle: the road it came along, straight on before the start of the piece
      const b = Math.max(0, s - BACK); while (j + 1 < nseg(he) && sv(he, j + 1) <= b) j++; seg(he, j, A); const t = b - sv(he, j), px = A.x + A.c * t - A.s * lk, py = A.y + A.s * t + A.c * lk, e = BACK - (s - b); q.lx = px - A.c * e; q.ly = py - A.s * e; q.sc = A.c; q.ss = A.s; add(q, q.lx, q.ly, he, b); if (e > 0.01) feed(q, px, py, he, b); q.j = j; q.t = t;
    } else { // from where it stands in a curve onto the lane
      q.sc = c; q.ss = n; q.lx = x - c * BACK; q.ly = y - n * BACK; add(q, q.lx, q.ly, he, s); feed(q, x, y, he, s); W.edgeAt(he, s, a1); const go = Math.min(Lh - s, 5 + v.fwd * 0.6 + hyp(a1.x - n * lk - x, a1.y + c * lk - y) * 0.8); while (j + 1 < nseg(he) && sv(he, j + 1) <= s) j++; along(he, j, s - sv(he, j), Math.max(0.4, go)); const X = C.x + C.c * C.t - C.s * lk, Y = C.y + C.s * C.t + C.c * lk; curve(q, x, y, c, n, X, Y, C.c, C.s, he, s, go, he, Math.min(Lh, s + go), 0, G.angDiff(v.a, C.a)); q.j = C.j; q.t = C.t; }
    v.fwd = join ? v.fwd : maxV(he >> 1) * 0.6; ai.d = BACK; grow(v, q, ai.d + lookOf(d, v.fwd) + 4); if (v.kill) return; { const x = G.Models.axles(d); if (join) { ai.rx = v.x - Math.cos(v.a) * x.r; ai.ry = v.y - Math.sin(v.a) * x.r; } else { const o = pose(q, ai.d, 0, d); v.x = o.x; v.y = o.y; v.a = o.a; ai.rx = o.bx; ai.ry = o.by; } }
  };
  T.offRail = (v) => { const ai = v.ai; if (ai && ai.q) { pool.push(ai.q); ai.q = null; } };
  // Position and direction of a vehicle at place `at` of its line. The back wheels never slip sideways: they roll after the front ones, so the body turns
  // about the back axle. The point that follows the line lies a little behind the front axle: in a bend the front wheels swing out and the back ones cut in.
  // rx, ry: where the back axle was. Without it (new on the road) the vehicle stands straight on its line.
  const P = { x: 0, y: 0, a: 0, z0: 0, z1: 0, fx: 0, fy: 0, bx: 0, by: 0 }, Z = { x: 0, y: 0, z: 0 }, GP = 0.7;
  const spot = (q, at, off) => { const f = cl((at - q.d0) / D, 0, q.n - 1.001), i = f | 0, t = f - i, X = q.x, Y = q.y, c = q.c[i] + (q.c[i + 1] - q.c[i]) * t, s = q.s[i] + (q.s[i + 1] - q.s[i]) * t; Z.x = X[i] + (X[i + 1] - X[i]) * t - s * off; Z.y = Y[i] + (Y[i + 1] - Y[i]) * t + c * off; Z.z = q.z[i]; return Z; };
  const pose = (q, at, off, d, rx, ry, rev = 0) => {
    const x = G.Models.axles(d), L = (x.f + x.r) * GP; spot(q, at - x.r + L, off); const gx = Z.x, gy = Z.y; spot(q, at - x.r, off); P.z0 = Z.z; let bx = Z.x, by = Z.y;
    if (rx !== undefined) { const k = rev ? Math.min(1, (rev / L) * 1.5) : 0; bx = rx + (bx - rx) * k; by = ry + (by - ry) * k; } /* backing up: the back axle leads and finds the line */
    let dx = gx - bx, dy = gy - by; const l = hyp(dx, dy); if (l < 0.05) { dx = q.sc; dy = q.ss; } else { dx /= l; dy /= l; } P.a = Math.atan2(dy, dx); P.bx = gx - dx * L; P.by = gy - dy * L; P.x = P.bx + dx * x.r; P.y = P.by + dy * x.r; P.fx = P.x + dx * x.f; P.fy = P.y + dy * x.f; spot(q, at + x.f, off); P.z1 = Z.z; return P;
  };

  // ---------------------------------------------------------------- what a driver sees
  // the body of a vehicle as a row of discs
  const body = (d) => { if (d.row) return d.row; const r = d.w / 2, n = Math.max(2, Math.round(d.l / d.w)), o = []; for (let i = 0; i < n; i++) o.push((d.l / 2 - r) * ((2 * i) / (n - 1) - 1)); if (d.rear) for (let x = -d.l / 2 - 0.6; x > -d.l / 2 - d.rear; x -= 1.3) o.push(x); return (d.row = o); }; T.body = body;
  // how deep two bodies are inside each other (0 = apart)
  const deep = (x, y, a, d, b, slack) => { const c = Math.cos(a), s = Math.sin(a), bc = Math.cos(b.a), bs = Math.sin(b.a), r = d.w / 2 + b.d.w / 2 - slack; let m = 0; for (const p of body(d)) for (const q of body(b.d)) { const dx = b.x + bc * q - x - c * p, dy = b.y + bs * q - y - s * p, dd = dx * dx + dy * dy; if (dd < r * r) m = Math.max(m, r - Math.sqrt(dd)); } return m; }; T.deep = deep;
  const EM = 220, ES = new Float32Array(EM), EL = new Float32Array(EM), ER = new Float32Array(EM), EV = new Float32Array(EM), EC = new Float32Array(EM), EK = new Uint8Array(EM), EB = new Array(EM); let en = 0;
  // place of a point relative to the line: S ahead, L sideways
  let pS = 0, pL = 0, pI = 0; const onLine = (q, i0, i1, iv, x, y) => { let bd = 1e9, bi = i0; for (let i = i0; i < i1; ) { const dx = x - q.x[i], dy = y - q.y[i], d = Math.sqrt(dx * dx + dy * dy); if (d < bd) { bd = d; bi = i; } i += Math.max(1, ((d - bd) / D) | 0); } const dx = x - q.x[bi], dy = y - q.y[bi], f = dx * q.c[bi] + dy * q.s[bi]; pS = (bi - iv) * D + f; pL = -dx * q.s[bi] + dy * q.c[bi]; pI = bi; return !((bi >= i1 - 1 && f > D) || (bi <= i0 && f < -D)); };
  const put = (S, L, r, sp, C2, k, b) => { if (en >= EM) return; ES[en] = S; EL[en] = L; ER[en] = r; EV[en] = sp; EC[en] = C2; EK[en] = k; EB[en++] = b; };
  const standing = (b) => b.dead || b.parked || (!b.rail && Math.abs(b.fwd) < 0.4) || (b.bl && b.bl.st !== 'run' && b.fwd < 0.4);
  // who goes first where two lines cross? The one that is there earlier; a main road and going straight on count, long waiting too
  const rank = (v) => { const ai = v.ai, q = ai.q; let r = W.edgeWayType(ai.he >> 1) <= 4 ? -1.6 : 0; for (const e of q.ev) { const g = e.d - ai.d; if (g < -6 || g > 30) continue; if (Math.abs(e.turn) > 0.6) r += e.turn > 0 ? 1.4 : 0.6; break; } return r - Math.min(5, ai.wait * 0.45) - (v.d.l > 6 ? 0.6 : 0); };
  const tie = (a, b) => a.uid < b.uid;
  const cross = (v, ai, q, iv, i1, b) => {
    const p = b.ai.q, ib = (b.ai.d - p.d0) / D, rs = v.d.w / 2 + b.d.w / 2 + 0.35, hv = v.d.l / 2, hb = b.d.l / 2, j0 = Math.max(0, Math.floor(ib + hb / D) - 1), j1 = Math.min(p.n, Math.ceil(ib + (hb + 7 + b.fwd * 3.6) / D)), oa = ai.off, ob = b.ai.off; let is = -1, ie = 0, js = 1e9, je = 0, ang = 0; const i0 = Math.max(0, Math.floor(iv + hv / D) - 1);
    for (let i = i0; i < i1; ) { const x = q.x[i] - q.s[i] * oa, y = q.y[i] + q.c[i] * oa; let m = 99, hit = -1, h2 = -1; for (let j = Math.max(0, Math.floor(ib - hb / D)); j < j1; ) { const dx = p.x[j] - p.s[j] * ob - x, dy = p.y[j] + p.c[j] * ob - y, d = Math.sqrt(dx * dx + dy * dy); if (d < rs) { if (hit < 0) hit = j; h2 = j; j++; } else j += Math.max(1, ((d - rs) / D) | 0); if (d < m) m = d; } if (hit >= 0) { if (is < 0) { is = i; ang = G.angDiff(q.a[i], p.a[hit]); if (hit < j0 - 1 && Math.abs(ang) < 0.6) return; } ie = i; js = Math.min(js, hit); je = Math.max(je, h2); i++; } else { if (is >= 0) break; i += Math.max(1, ((m - rs) / D) | 0); } }
    if (is < 0) return; const aa = Math.abs(ang); if (aa > 2.4) return; // towards each other: they keep left
    const dv = (is - iv) * D - hv, db = (js - ib) * D - hb, xv = (ie - iv) * D + hv, xb = (je - ib) * D + hb; if (xb < 0 || xv < 0) return;
    const iV = dv < 0.4 || dv < (v.fwd * v.fwd) / 8, iB = db < 0.4 || db < (b.fwd * b.fwd) / 8; let me;
    if ((b.siren || b.race) && !v.siren && !v.race) me = false; else if (iV !== iB) me = iV; else if (b.ai.force > 0 !== ai.force > 0) me = ai.force > 0; else if (b.ai.give === v) me = true; else if (iV) me = Math.abs(xv - xb) > 0.6 ? xv < xb : tie(v, b); else { if (b.fwd < 0.3 && (b.ai.why === 'signal' || b.ai.why === 'stop' || (b.ai.why === 'car' && b.ai.gap < db) || (b.ai.why === 'give' && b.ai.give !== v))) return; const d = dv / Math.max(v.fwd, 2) + rank(v) - db / Math.max(b.fwd, 2) - rank(b); me = Math.abs(d) < 0.12 ? tie(v, b) : d < 0; }
    if (me) return; if (ai.force > 0 && !iB) return;
    const join = aa < 0.8 && db > 0, g = dv - db - b.d.l; if (join && g > 1) { if (g < ai.gap) { ai.gap = g; ai.gv = b.fwd; ai.by = b; ai.kind = 1; } return; } // the lines join: fall in behind
    const t = (join ? db + b.d.l : xb) / Math.max(b.fwd, 1.6); if (dv < ai.gd) { ai.gd = Math.max(0, dv); ai.gt = t; ai.gb = b; }
  };
  const lookOf = (d, u) => Math.min(52, 14 + d.l / 2 + u * 1.2 + (u * u) / 4.4);
  const sense = (v, ai) => {
    const q = ai.q, d = v.d, hw = d.w / 2, hl = d.l / 2, x = v.x, y = v.y, v0 = v.fwd, look = lookOf(d, v0), iv = (ai.d - q.d0) / D, i0 = Math.max(0, Math.floor(iv - (hl + 5) / D)), i1 = Math.min(q.n, Math.ceil(iv + look / D)), L = V.around(x, y, look + 1), cx = Math.cos(v.a), sx = Math.sin(v.a); en = 0; ai.nb.length = 0; ai.gap = 99; ai.gv = 0; ai.kind = 0; ai.by = null; ai.gd = 99; ai.gt = 0; ai.gb = null; let give = null;
    // speed for the bends ahead
    let vc = 99; for (let i = Math.max(0, iv | 0); i < i1; i++) if (q.v[i] < 90) vc = Math.min(vc, Math.sqrt(q.v[i] * q.v[i] + 3.4 * Math.max(0, (i - iv) * D - hl * 0.6))); ai.vc = vc;
    // the box round the line: what is clearly beside it needs no closer look
    let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9; for (let i = i0; i < i1; i++) { const X = q.x[i], Y = q.y[i]; if (X < bx0) bx0 = X; if (X > bx1) bx1 = X; if (Y < by0) by0 = Y; if (Y > by1) by1 = Y; } const E = i1 - 1, aside = (X, Y, r) => (X < bx0 - r || X > bx1 + r || Y < by0 - r || Y > by1 + r) && (X - q.x[E]) * q.c[E] + (Y - q.y[E]) * q.s[E] <= 0 && (X - q.x[i0]) * q.c[i0] + (Y - q.y[i0]) * q.s[i0] >= 0;
    const rail = [];
    for (let n = 0; n < L.length; n++) { const b = L[n]; if (b === v || b.gone) continue; const dx = b.x - x, dy = b.y - y, rr = look + b.d.r + 1; if (dx > rr || dx < -rr || dy > rr || dy < -rr) continue; const dd = dx * dx + dy * dy; if (dd > rr * rr) continue; const dz = b.z - v.z; if (dz > 9 || dz < -9) continue;
      const f = dx * cx + dy * sx, bc = Math.cos(b.a), bs = Math.sin(b.a), ca = bc * cx + bs * sx; if ((b.cop2 || b.siren || b.race) && !v.siren && !v.race && f < 0 && f > (b.race ? -55 : -36) && ca > 0.6 && Math.abs(dy * cx - dx * sx) < 6) { if (b.race && !b.siren) ai.yr = 1.6; else ai.yl = 1.6; } // for racers they only keep to the edge, for a siren they slow down too
      if (dd < (d.r + b.d.r + 3) * (d.r + b.d.r + 3) && dz < 2.6 && dz > -2.6) ai.nb.push(b);
      if (f < -hl - b.d.r - 5) continue; if (!b.rail && (b.parked || b.dead) && aside(b.x, b.y, Math.max(9, b.d.r + 7) + D)) continue; if (!onLine(q, i0, i1, iv, b.x, b.y) && Math.abs(pL) > 9) { if (b.rail && b.ai && b.ai.q) rail.push(b); continue; } const C2 = pS, i = pI; if (Math.abs(b.z - (q.z[i] || W.terr(q.x[i], q.y[i]))) > 2.2) continue; // on the bridge above, or below
      const sp = (b.rail ? b.fwd * (bc * q.c[i] + bs * q.s[i]) : b.vx * q.c[i] + b.vy * q.s[i]), k = b.isPlayer ? 2 : 1, sd = standing(b); let touch = false;
      if (Math.abs(pL) < b.d.r + 7) for (const o of body(b.d)) { const m = (Math.abs(o) / D + 3) | 0; onLine(q, Math.max(i0, i - m), Math.min(i1, i + m + 1), iv, b.x + bc * o, b.y + bs * o); /* its parts are not far from its middle */ put(pS, pL, b.d.w / 2, sp, C2, sd ? k + 16 : k, b); if (Math.abs(pL - ai.off) < hw + b.d.w / 2 + 0.2) touch = true; }
      if ((!b.rail || b.net) && !sd && hyp(b.vx, b.vy) > 1) for (const t of [0.6, 1.2]) { onLine(q, i0, i1, iv, b.x + b.vx * t, b.y + b.vy * t); put(pS, pL, b.d.w / 2, sp, C2, k, b); } // where somebody driving freely will be
      if (b.rail && b.ai && b.ai.q && !(touch && Math.abs(G.angDiff(q.a[i], b.a)) < 0.7)) rail.push(b);
    }
    for (const p of G.Life.list) { if (p.st === 'dead') continue; const dx = p.x - x, dy = p.y - y; if (dx > look || dx < -look || dy > look || dy < -look || Math.abs(p.z - v.z) > 2.5) continue; if (dx * cx + dy * sx < 0 || p.x < bx0 - 8 || p.x > bx1 + 8 || p.y < by0 - 8 || p.y > by1 + 8) continue; if (!onLine(q, i0, i1, iv, p.x, p.y) || Math.abs(pL) > 6) continue; put(pS, pL, p.r + 0.1, 0, pS, (p.sp ? 4 : 3) + 16, p); }
    const pl = G.Player; if (!pl.veh && !pl.dead && !pl.ride && Math.abs(pl.x - x) < look && Math.abs(pl.y - y) < look && Math.abs(pl.z - v.z) < 2.5 && onLine(q, i0, i1, iv, pl.x, pl.y)) put(pS, pL, 0.45, 0, pS, 18, pl);
    if (G.Net && G.Net.st === 'in') for (const o of G.Net.all.values()) if (o.x !== undefined && !o.inCar && !(o.f & 56) && Math.abs(o.x - x) < look && Math.abs(o.y - y) < look && Math.abs(o.z - v.z) < 2.5 && onLine(q, i0, i1, iv, o.x, o.y)) put(pS, pL, 0.45, 0, pS, 18, o); // other players on foot
    // the best place across the road
    if ((ai.t & 7) < 4 && !ai.back) side(v, ai, q, iv, hw, hl, v0);
    // the first thing in the way
    const sh = ai.sh, off = ai.off, rate = 0.3 + v0 * 0.25;
    for (let i = 0; i < en; i++) { const S = ES[i], r = ER[i], g = S - r - hl; if ((EC[i] <= 0 && EK[i] < 16) || (ai.slip > 0 && EB[i] === ai.past) || (ai.gh > 0 && thru(EB[i], v))) continue; if (S <= 0 && g < -hl) continue; const reach = (Math.max(0, g) / Math.max(v0, 2)) * rate, at = off + cl(sh - off, -reach, reach), sl = g < 0.6 ? 0.04 : EV[i] < -1 ? 0.1 : 0.2; if (Math.abs(EL[i] - at) >= hw + r + sl) continue; const s = EV[i]; if (g < ai.gap || (g < ai.gap + 3 && s < ai.gv - 1)) { ai.gap = Math.max(0.05, g); ai.gv = s; ai.kind = EK[i] & 15; ai.by = EB[i]; } }
    ai.gb = null; if (!(ai.gh > 0)) for (const b of rail) { const r = b.d.l + 14 + Math.max(0, b.fwd) * 3.6 + hw; if (b.x < bx0 - r || b.x > bx1 + r || b.y < by0 - r || b.y > by1 + r) continue; /* does not get that far */ cross(v, ai, q, iv, i1, b); } if (ai.gb) give = ai.gb; ai.give = give;
    // signals, and crossings that are not free behind
    ai.sd = 99; ai.sig = 0; for (const e of q.ev) { const g = e.d - e.w - 1.2 - ai.d - hl; if (g < -1.5 || g > look) continue; if (e.sig && ai.panic <= 0 && !v.siren && !v.race) { const l = T.signal(e.n, e.sig - 1); if (l === 2 || (l === 1 && g > (v0 * v0) / 5)) { if (g > -1 && g < ai.sd) { ai.sd = Math.max(0.05, g - 0.6); ai.sig = 1; } } } if (e.jn && ai.gap < 60 && ai.gv < 1.6 && ai.kind === 1 && ai.by && ai.by.rail && ai.wait < 14 && g > 0.3) { const end = e.d + e.w + 0.5 - ai.d + hl; if (ai.gap < end + hl && ai.gap > g + 1 && g < ai.sd) { ai.sd = g; ai.sig = 2; } } }
  };
  // Goes over all free places across the road: ahead as much room as possible, not far from the own lane
  const side = (v, ai, q, iv, hw, hl, v0) => {
    const d = v.d, i2 = Math.min(q.n - 1, Math.ceil(iv + (6 + v0 * 1.2) / D)), base = -ai.pull; let lo = -9, hi = 9; for (let i = Math.max(0, iv | 0); i <= i2; i += 2) { if (q.l[i] > lo) lo = q.l[i]; if (q.r[i] < hi) hi = q.r[i]; } if (lo > 0) lo = 0; if (hi < 0) hi = 0; if (ai.wide > 0) { lo -= ai.wl; hi += ai.wr; }
    const big = d.l > 6, H = 10 + v0 * 3.5; let over = 0, slow = false; for (let i = 0; i < en; i++) { const g = ES[i] - ER[i] - hl; if (g > -1 && g < H && EV[i] < (v.race ? v.race * 0.72 : 1.6) && EV[i] > -0.5 && Math.abs(EL[i] - base) < hw + ER[i] + 0.3) slow = true; }
    if (slow && !one(ai.he >> 1) && !v.bl?.halt) { let free = true; for (let i = 0; i < en; i++) if (EV[i] < -0.8 && ES[i] > -2 && EL[i] > -hw && (!(ai.wide > 0) || ES[i] < 16)) free = false; if (free) { over = Math.min(2.6, W.edgeWidth(ai.he >> 1) / 2 - hw + Math.max(0, hw)); hi += over; } }
    if (ai.yl > 0 || ai.yr > 0) { ai.sh = lo * 0.95; return; }
    if (ai.gh > 0) { // no way round at all: slowly through, where it touches least
      let best = ai.off, bv = 1e9; for (let c = lo; c <= hi + 0.01; c += 0.4) { let s = Math.abs(c - ai.off) * 0.15 + Math.abs(c - base) * 0.1; for (let i = 0; i < en; i++) if (ES[i] > -hl - 2 && ES[i] < hl + 9) { const m = hw + ER[i] + 0.1 - Math.abs(EL[i] - c); if (m > 0) s += thru(EB[i], v) ? m : 50; } if (s < bv) { bv = s; best = c; } } ai.sh = best; return;
    }
    const val = (c) => { let f = H; for (let i = 0; i < en; i++) { const S = ES[i], r = ER[i], st = EK[i] >= 16; if (big && !st && EV[i] > 0.7) { if (Math.abs(EL[i] - c) < hw + r + 0.2 && Math.abs(EL[i] - ai.off) >= hw + r && S < hl + r + 2 && S > -hl - r - 6) return -60; continue; } const w = hw + r + (st ? 0.3 : 0.25), g = S - r - hl, l = EL[i]; if (g > 0) { if (Math.abs(l - c) < w) f = Math.min(f, EV[i] < -0.8 ? g * 0.45 : g + Math.max(0, EV[i]) * 2.6); } else if (S > -hl - r - 0.6) { if (Math.abs(l - ai.off) >= hw + r - 0.05 && (Math.abs(l - c) < w || (l - ai.off) * (l - c) < 0)) return -60; } else if (EV[i] > v0 + 0.4 && Math.abs(l - c) < w && Math.abs(l - ai.off) >= w && -S - r - hl < (EV[i] - v0) * 2 + 1) return -40; } return f - Math.abs(c - base) * (big ? 2.6 : d.two ? 0.7 : 1.5) - Math.abs(c - ai.off) * (big ? 1.2 : 0.7) - Math.max(0, c - (hi - over)) * 2.5; };
    let best = cl(ai.sh, lo, hi), bv = val(best) + (big ? 3 : 1.4); const b0 = cl(base, lo, hi), vb = val(b0); if (vb > bv) { best = b0; bv = vb; } const n = Math.min(12, Math.ceil((hi - lo) / 0.4)); for (let i = 0; i <= n; i++) { const c = lo + ((hi - lo) * i) / (n || 1), s = val(c); if (s > bv + 0.01) { bv = s; best = c; } } ai.sh = best;
  };

  // ---------------------------------------------------------------- driving
  // everybody waits for somebody in a ring: one of them goes first or backs up a little
  const waitsFor = (v) => (v.ai.why === 'give' ? v.ai.give : v.ai.why === 'signal' || v.ai.why === 'stop' ? null : v.ai.by || v.ai.give);
  // Long waiting has an end, so that one broken car does not stop a whole part of the town. Only the first one of a queue does something, the others follow it:
  // after 4 s it may use the edge of the road too, after 8 s it drives slowly through what stands there, where it touches least.
  // Never through a person. Through the car of a player only when that has stood in the way for 11 s (drive.js lets the two pass then).
  const thru = (b, v) => !!(b && b.d && b.d.l && ((!b.isPlayer && !(G.Net && G.Net.cars.includes(b))) || (v.ai.gp && hyp(b.vx || 0, b.vy || 0) < 0.6)));
  const verge = (v, q, s) => { const c0 = cl(((v.ai.d - q.d0) / D) | 0, 0, q.n - 1), hw = v.d.w / 2; let w = 1.5; for (let i = c0; i < Math.min(q.n, c0 + 14 / D); i += Math.max(1, Math.round(1.4 / D))) { const e = s < 0 ? q.l[i] : q.r[i]; for (let o = 0.5; o <= w; o += 0.5) { const l = e + s * (o + hw), x = q.x[i] - q.s[i] * l, y = q.y[i] + q.c[i] * l, z = W.terr(x, y); if (Math.abs(z - v.z) > 1.2 || G.Phys.solidAt(x, y, z + 0.9)) { w = o - 0.5; break; } } if (w <= 0) return 0; } return w; };
  const relief = (v, ai) => {
    let x = v, b = null, n = 0, low = null, ring = false; const up = new Set(); while (n++ < 24) { if (x.ai.why === 'signal' || x.ai.why === 'stop') return; up.add(x); if (!low || x.uid < low.uid) low = x; b = waitsFor(x); if (!b) break; if (!(b.rail && b.ai && !b.net && b.fwd < 0.3)) break; if (up.has(b)) { ring = b === v; if (!ring) return; break; } x = b; }
    if (ring ? low !== v : x !== v) return; const bus = b && b.bl && b.bl.st !== 'run'; if (ai.kind > 2 && b && !b.d) return;
    if (!ring && ai.why === 'give' && ai.wait > 7) { ai.force = 4; return; } if (!(ai.wide > 0)) { ai.wl = verge(v, ai.q, -1); ai.wr = verge(v, ai.q, 1); } ai.wide = 6; if (ai.wait < (bus ? 16 : ring ? 6 : 8)) return; if (!thru(b, v)) { ai.gp = ai.wait > 11 && b && b.d ? 1 : 0; if (!ai.gp || !thru(b, v)) return; } ai.gh = 4;
  };
  const inside = (v, ai) => { for (const b of ai.nb) if (!b.gone && thru(b, v) && deep(v.x, v.y, v.a, v.d, b, 0.02) > 0.02) return true; return false; };
  const knot = (v, ai) => { if (ai.wait > 4) relief(v, ai); if (ai.gh > 0) return;
    let b = waitsFor(v), n = 0, low = null; const ring = [v], better = (p, o) => !(p.ai.skip > 0) && (!o || (p.ai.why === 'give') > (o.ai.why === 'give') || ((p.ai.why === 'give') === (o.ai.why === 'give') && p.uid < o.uid));
    while (b && b.ai && b.rail && b.fwd < 0.3 && n++ < 16) { if (b === v) { for (const s of ring) if (better(s, low)) low = s; if (low !== v) return; ai.skip = 5; if (ai.why === 'give') ai.force = 4; else if ((ai.tries = (ai.tries || 0) + 1) % 2 === (v.d.two ? 0 : 1) && !behind(v, 1.6)) ai.back = 1.2 + Math.random() * 1.4; else { ai.slip = 4; ai.past = waitsFor(v); } return; } if (ring.includes(b)) return; ring.push(b); b = waitsFor(b); }
    if (n === 0 && ai.by && ai.kind === 1 && ai.gap < 1.6 && ai.wait > 5 && !behind(v, 2.6) && !(ai.backs > 1)) { ai.backs = (ai.backs || 0) + 1; ai.back = 2.2; } // stands too close behind something to steer round it
  };
  const behind = (v, r) => { const c = Math.cos(v.a), s = Math.sin(v.a), hl = v.d.l / 2 + (v.d.rear || 0), hw = v.d.w / 2 + 0.15; let hit = v.ai.d - v.ai.q.d0 < hl + r + 0.5; const t = (x, y, m) => { const dx = x - v.x, dy = y - v.y, f = -(dx * c + dy * s); if (f > hl - 0.2 && f < hl + r + m && Math.abs(dy * c - dx * s) < hw + m) hit = true; }; for (const b of V.list) { if (b === v || Math.abs(b.x - v.x) > 16 || Math.abs(b.y - v.y) > 16) continue; for (const o of body(b.d)) t(b.x + Math.cos(b.a) * o, b.y + Math.sin(b.a) * o, b.d.w / 2); } for (const p of G.Life.list) if (Math.abs(p.x - v.x) < 12 && Math.abs(p.y - v.y) < 12) t(p.x, p.y, 0.4); if (!G.Player.veh) t(G.Player.x, G.Player.y, 0.6); return hit; };
  T.why = (v) => v.ai.why;
  T.rail = (v, dt) => {
    const ai = v.ai, q = ai.q, d = v.d; if (!q) return; const e = ai.he >> 1; if (v.hold) { v.fwd = v.vx = v.vy = 0; v.brake = 1; ai.A = 0; ai.wait = 0; return; } /* on the start line of a race */ if ((ai.t++ & 3) === 0) sense(v, ai); else { ai.gap += (ai.gv - v.fwd) * dt; ai.sd -= v.fwd * dt; ai.gd -= v.fwd * dt; ai.gt -= dt; }
    ai.panic = Math.max(0, ai.panic - dt); if (ai.force > 0) ai.force -= dt; if (ai.react > 0) ai.react -= dt; if (ai.skip > 0) ai.skip -= dt; if (ai.slip > 0) ai.slip -= dt; if (ai.wide > 0) ai.wide -= dt; if (ai.gh > 0 && (ai.gh -= dt) <= 0 && inside(v, ai)) ai.gh = 0.6;
    let vd = v.race ? Math.min(v.race, W.edgeWidth(e) < 5 ? 11 : 99) : maxV(e) * ai.max * (ai.panic > 0 ? 1.5 : 1); if (ai.yr > 0) ai.yr -= dt; if (ai.yl > 0) { ai.yl -= dt; vd = Math.min(vd, 4); } if (ai.slip > 0) vd = Math.min(vd, 1.3); if (ai.gh > 0) vd = Math.min(vd, 2.4); /* squeezes past, a hand's width away */ const free = vd; const vc = ai.vc * (v.race ? 1.85 : 1); if (vc < vd) vd = vc; let bs = 99; if (v.bl) { bs = G.Bus.speed(v, vd, dt); if (bs < vd) vd = bs; }
    // how hard to press which pedal: the strictest of all reasons counts
    const a = ai.acc, u = v.fwd, near = (g, s, s0, th) => { const w = s0 + Math.max(0, u * th + (u * (u - s)) / (2 * Math.sqrt(a * 2.2))), z = w / Math.max(0.15, g); return -a * z * z; };
    const go = u <= vd ? a * (1 - (u / Math.max(vd, 0.1)) ** 4) : Math.max(-4.5, (vd - u) * (vd < free ? 4 : 1.2)); let acc = go, why = bs < 0.3 ? 'stop' : '';
    if (ai.gap < 70) { const k = go + near(ai.gap, ai.gv, ai.kind >= 2 ? 1.3 : d.two ? 0.7 : d.l > 6 ? 1.3 : 1, v.race ? 0.4 : d.two ? 0.7 : 0.9); if (k < acc) { acc = k; why = ai.kind > 2 ? 'person' : 'car'; } }
    if (ai.sd < 60) { const k = go + near(ai.sd + 0.3, 0, 0.4, 0.5); if (k < acc) { acc = k; why = ai.sig === 1 ? 'signal' : 'clear'; } }
    if (ai.give && ai.gt * Math.max(u, 1.2) > ai.gd - 0.4) { const k = go + near(ai.gd + 0.2, 0, 0.6, 0.4); if (k < acc) { acc = k; why = 'give'; } }
    if (u === 0 && acc > 0 && ai.why === 'signal' && why !== 'signal') ai.react = Math.random() * 0.7; if (ai.react > 0 && acc > 0) acc = 0; ai.why = why;
    acc = Math.max(-7.5, acc); ai.A += cl(acc - ai.A, -(acc < -4 ? 70 : 11) * dt, 6 * dt); if (u < 0.05 && ai.A < 0 && acc > 0) ai.A = 0; let nv = Math.max(0, u + ai.A * dt); if (nv < 0.1 && acc < 0.12) { nv = 0; ai.A = Math.min(0, ai.A); }
    if (ai.back > 0) { nv = behind(v, 0.5) ? 0 : Math.max(-0.9, Math.min(0, u) - dt); if (!nv) ai.back = 0; ai.back += nv * dt; if (ai.back <= 0) { ai.back = 0; nv = 0; ai.A = 0; } }
    // waiting: horn, then a way out
    if (Math.abs(nv) < 0.3 && why && why !== 'stop' && why !== 'signal') { ai.wait += dt; if (ai.gap < 5 && (ai.kind >= 2 ? ai.wait > 1 : ai.wait > 3.5)) { ai.hk = (ai.hk || 0) - dt; if (ai.hk <= 0) { V.honk(v); ai.hk = 1.6 + Math.random() * 4; if (ai.kind > 2 && ai.wait > 2.5) G.Life.horn(v); } } ai.kn = (ai.kn || 0) - dt; if (ai.kn <= 0 && ai.wait > 2 && !ai.back) { ai.kn = 0.8 + Math.random() * 0.5; knot(v, ai); } if (ai.wait > 15 && !v.keep && !v.isPlayer && hyp(v.x - G.cx, v.y - G.cy) > 40 && !(G.Share.on && G.Share.near(v.x, v.y, 70)) && !R.visSphere(v.x, v.y, v.z + 1, 4)) v.kill = 1; } else { ai.wait = Math.max(0, ai.wait - dt * (nv > 1.5 ? 2 : 0.3)); if (nv > 3) ai.backs = ai.gp = 0; }
    // sideways: a soft swing to the wanted place
    const sr = Math.min(1.15, 0.12 + Math.abs(nv) * 0.3) * Math.min(1, Math.abs(nv) * 2), ow = cl((ai.sh - ai.off) * 1.5, -sr, sr); ai.ov += cl(ow - ai.ov, -2.4 * dt, 2.4 * dt); if (Math.abs(ai.ov) > sr) ai.ov = Math.sign(ai.ov) * sr; let no = ai.back > 0 ? ai.off : ai.off + ai.ov * dt; const nd = ai.d + nv * dt;
    grow(v, q, nd + lookOf(d, nv) + 4); const o = pose(q, nd, no, d, ai.rx, ai.ry, nv < 0 ? -nv * dt : 0); let na = o.a, stop = false;
    const bump = () => { for (const b of ai.nb) { if (b.gone || (ai.gh > 0 && thru(b, v))) continue; const m = deep(o.x, o.y, na, d, b, 0.02); if (m > 0 && m > deep(v.x, v.y, v.a, d, b, 0.02) + 1e-4) return b; } return null; };
    const b0 = bump(); if (b0) { // touching: slide past it if that is possible, else stand
      stop = true; ai.by = b0; ai.gap = Math.min(ai.gap, 0.3); ai.kind = b0.isPlayer ? 2 : 1; const s = -Math.sin(na) * (b0.x - o.x) + Math.cos(na) * (b0.y - o.y) > 0 ? -1 : 1, i = cl(((nd - q.d0) / D) | 0, 0, q.n - 1), ns = no + s * Math.max(0.02, nv * dt * 0.7); if (nv > 0 && ns > q.l[i] - 0.5 && ns < q.r[i] + 0.7) { pose(q, nd, ns, d, ai.rx, ai.ry); na = P.a; if (!bump()) { stop = false; no = ns; nv = Math.min(nv, 1.5); ai.sh = cl(ns + s * 0.4, q.l[i] - 0.5, q.r[i] + 0.7); ai.ov = 0; } } }
    if (stop) { v.fwd = 0; ai.A = 0; ai.ov = 0; ai.back = 0; ai.why = 'touch'; v.brake = 1; v.vx = v.vy = 0; return; }
    v.fwd = nv; v.brake = ai.A < -0.7 || nv < 0.05 ? 1 : 0; ai.d = nd; ai.off = no; const da = G.angDiff(v.a, na), go2 = (o.bx - ai.rx) * Math.cos(na) + (o.by - ai.ry) * Math.sin(na); ai.rx = o.bx; ai.ry = o.by; v.x = o.x; v.y = o.y; v.a = na; const mid = (nd - q.d0) / D, i = cl(mid | 0, 0, q.n - 1); if (q.h[i] !== ai.he) { ai.he = q.h[i]; if (v.bl && !v.bl.job) G.Bus.next(v); } ai.s = q.e[i]; if (q.end && nd > q.d0 + (q.n - 2) * D - d.l * 0.3) { v.kill = 1; return; } trim(q, nd);
    // wheels, slope, lean
    const X = d.ax; v.yr = 0; if (Math.abs(go2) > 0.004) v.steer += (cl(Math.atan(((X.f + X.r) * da) / go2), d.l > 6 ? -0.5 : -0.65, d.l > 6 ? 0.5 : 0.65) - v.steer) * Math.min(1, dt * 14); /* the wheels point where they roll */ const c = Math.cos(na), sn = Math.sin(na), hl = (X.f + X.r) / 2; let zf, zb; if (o.z0 || o.z1) { zf = o.z1 || W.terr(o.fx, o.fy); zb = o.z0 || W.terr(o.bx, o.by); v.z = zb + ((zf - zb) * X.r) / (hl * 2); } else { zf = W.terr(o.fx, o.fy); zb = W.terr(o.bx, o.by); v.z += (zb + ((zf - zb) * X.r) / (hl * 2) - v.z) * Math.min(1, dt * 14); if (!d.two) v.roll += (Math.atan2(W.terr(v.x - sn, v.y + c) - W.terr(v.x + sn, v.y - c), 2) - v.roll) * Math.min(1, dt * 8); }
    v.pitch += (Math.atan2(zf - zb, hl * 2) - v.pitch) * Math.min(1, dt * 9); if (d.two) v.lean += (cl((-da / Math.max(dt, 0.001)) * v.fwd * 0.1, -0.45, 0.45) - v.lean) * Math.min(1, dt * 5); v.spin += (v.fwd * dt) / X.R; if (v.spin > 628) v.spin -= 628.318; v.vx = c * v.fwd; v.vy = sn * v.fwd;
  };
})();
