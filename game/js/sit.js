// Sitting as a passenger in a vehicle that another player drives: every free seat, inside view, change of seat, getting out.
// It uses the way a player rides a bus (busride.js): G.Player.ride, here with .pas = 1. The seat and the driver's number travel with the position (net.js).
(function () {
  const G = window.G, R = G.R, V = G.Veh, C = G.CARS, N = G.Net, P = G.Phys, In = G.In, H = G.HUD, p = G.Player, Q = G.Ride, X = (G.Sit = {}), hyp = Math.hypot, SIT = 0.87, touch = () => G.Touch && G.Touch.on;

  // ---------------------------------------------------------------- the seats of a kind: x, y, z where the body is drawn, e = the eyes, n = name
  const made = {}; X.seats = (v) => made[v.id] || (made[v.id] = plan(v));
  const plan = (v) => {
    const d = v.d, E = G.BUSES[v.id], L = []; if (E && E.seats) { for (const s of E.seats) { const h = s[2] + (s[4] || 0.45); L.push({ x: s[0], y: s[1], z: h - SIT, e: [s[0] + 0.06, s[1] * 0.96, h + 0.73], n: 'seat', out: 1 }); } return L; }
    const c = C.cab(v.id), e = c.eye, seat = d.seat || (c.open && c.deco === 'auto' ? V.D.auto.seat : c.open && c.deco === 'toto' && !c.p.length ? [[0.47, 0, -0.22]] : 0), s0 = seat && seat[0]; if (s0) { // open vehicles: everybody can be seen from outside
      const S = seat.length > 1 ? seat.slice(1) : d.two ? [[s0[0] - 0.4, 0, s0[2] + 0.04]] : v.id === 'tractor' ? [[s0[0], -0.62, s0[2] - 0.05]] : d.cart ? [[s0[0] - 1.3, 0.35, s0[2]], [s0[0] - 1.3, -0.35, s0[2]]] : [];
      for (const q of S) L.push({ x: q[0], y: q[1], z: q[2], e: [q[0] + (d.two ? -0.12 : 0.04), q[1] + (d.two ? -0.16 : 0), e[2] + (q[2] - s0[2]) + (d.two ? 0.13 : 0)] /* looks past the driver */, n: d.two ? 'behind the driver' : q[0] > s0[0] - 0.2 ? 'next to the driver' : Math.abs(q[1]) < 0.1 ? 'in the back' : q[1] < 0 ? 'back left' : 'back right', out: 1 }); return L; }
    if (c.only || c.two || !c.hw) return [{ x: e[0], y: -e[1], z: e[2] - 1.6, e: [e[0], -e[1], e[2]], n: 'next to the driver' }];
    const sz = Math.max((c.fl || 0.28) + 0.05, e[2] - 0.86) + 0.14 - SIT, bus = c.deco === 'bus', add = (x, y, n) => L.push({ x, y, z: sz, e: [x + 0.14, y, e[2]], n }); // closed cars: the chairs of cab.js
    if (bus) { for (let x = e[0] - 1; x > c.c + 0.5; x -= 0.82) for (const y of [-0.95, -0.55, 0.55, 0.95]) add(x, y, 'seat'); return L; }
    add(e[0] - 0.14, -e[1], 'next to the driver'); for (const [k, x] of c.rows.entries()) { const t = k ? 'last row, ' : 'back '; add(x, -c.hw * 0.62, t + 'left'); add(x, c.hw * 0.62, t + 'right'); if (c.hw > 0.6) add(x, 0, t + 'middle'); } return L;
  };
  // who sits there? 0 = free
  const who = (host, i) => { if (p.ride && p.ride.pas && p.ride.q.i === host && p.ride.seat === i) return 1; for (const o of N.all.values()) if (o.host === host && o.seat === i) return o; return 0; };
  const sitting = () => p.ride && p.ride.pas && p.ride;
  const hostCar = (i) => { if (i === N.id) return p.veh; const q = N.all.get(i); return q && q.inCar ? q.car : null; };

  // ---------------------------------------------------------------- getting in
  let nearT = -1, nearQ = null; X.near = () => {
    if (N.st !== 'in' || p.veh || p.ride || p.dead || p.down > 0 || p.fly || G.cine) return null; if (nearT === R.env.time) return nearQ; nearT = R.env.time; nearQ = null; let bd = 2;
    for (const q of N.all.values()) { const v = q.car; if (!q.inCar || q.d > 14 || q.f & 8 || v.dead || Math.abs(v.fwd) > 4 || Math.abs(v.z - p.z) > 1.8) continue; const c = Math.cos(v.a), s = Math.sin(v.a), dx = p.x - v.x, dy = p.y - v.y, d = hyp(Math.max(0, Math.abs(dx * c + dy * s) - v.d.l / 2), Math.max(0, Math.abs(-dx * s + dy * c) - v.d.w / 2)); if (d < bd && X.seats(v).some((e, i) => !who(q.i, i) && !(G.BUSES[v.id] && Q.theirs(v, i)))) { bd = d; nearQ = q; } } return nearQ;
  };
  X.on = (q) => { // the free seat closest to where one stands
    const v = q.car, c = Math.cos(v.a), s = Math.sin(v.a), f = (p.x - v.x) * c + (p.y - v.y) * s, l = -(p.x - v.x) * s + (p.y - v.y) * c; let b = -1, bd = 1e9; X.seats(v).forEach((e, i) => { const d = Math.abs(e.x - f) + Math.abs(e.y - l) * 0.8; if (d < bd && !who(q.i, i) && !(G.BUSES[v.id] && Q.theirs(v, i))) { bd = d; b = i; } }); if (b < 0) return H.toast('No free seat'); if (G.BUSES[v.id]) return Q.on(v, 0, { q, seat: b });
    p.ride = { pas: 1, v, q, seat: b, fa: v.a, fp: p.fp }; p.v = 0; p.vz = 0; p.air = 0; p.sit = null; p.aim = p.bino = p.scope = 0; p.pitch = p.tilt = 0; p.yaw = v.a; p.cp = -0.1; p.a = v.a; G.Snd && G.Snd.door(); say(p.ride);
  };
  const say = (r) => H.toast(`You sit ${X.seats(r.v)[r.seat].n === 'seat' ? 'in the bus' : X.seats(r.v)[r.seat].n}. ${touch() ? 'SEAT: another seat. GET OUT: leave.' : '<b>E</b> another seat, <b>F</b> get out, <b>V</b> view'}`);
  const next = () => { const r = sitting(), L = r ? X.seats(r.v) : []; for (let k = 1; k < L.length; k++) { const i = (r.seat + k) % L.length; if (!who(r.q.i, i)) { const n = L[i].n; r.seat = i; if (n !== 'seat') H.toast(n[0].toUpperCase() + n.slice(1)); return true; } } return false; };
  const off = (t) => {
    const r = p.ride, v = r.v, c = Math.cos(v.a), s = Math.sin(v.a), y = (X.seats(v)[r.seat] || { y: -1 }).y, a = v.a, o = { x: 0, y: 0 }; let x0 = v.x, y0 = v.y; p.ride = null; const side = y > 0.1 ? 1 : -1;
    for (const [f, l] of [[0, side], [0, -side], [-1, 0], [1, 0]]) { const x = v.x + c * f * (v.d.l / 2 + 0.6) - s * l * (v.d.w / 2 + 0.55), Y = v.y + s * f * (v.d.l / 2 + 0.6) + c * l * (v.d.w / 2 + 0.55); if (P.solidAt(x, Y, v.z + 1)) continue; o.x = x; o.y = Y; P.solve(o, 0.32, v.z); if (hyp(o.x - x, o.y - Y) > 0.9) continue; x0 = o.x; y0 = o.y; break; }
    p.place(x0, y0, a, v.z + 0.4); G.Snd && G.Snd.door(); if (t) H.toast(t);
  };
  X.off = off;

  // ---------------------------------------------------------------- what busride.js does for buses, done here for a passenger
  const S = {
    step: () => {
      const r = p.ride, q = r.q; p.v = 0; p.amp = 0; p.pose = 0; if (N.st !== 'in' || N.all.get(q.i) !== q) return off('The driver went offline'); if (q.f & 8 || r.v.dead) return off('The ride is over'); if (!q.inCar || q.car !== r.v) return off(`${q.n} got out`);
      const o = who(q.i, r.seat) === 1 ? [...N.all.values()].find((e) => e.host === q.i && e.seat === r.seat) : 0; if (o && o.i < N.id && !next()) return off('No free seat'); // two at once: the lower number keeps the seat
      if (In.hit('enter') && !G.cine) { return off(); } else if (In.hit('jump') && !next()) H.toast('No other free seat');
    },
    late: () => { const r = p.ride, v = r.v; p.x = v.x; p.y = v.y; p.z = v.z; p.yaw += G.angDiff(r.fa, v.a); r.fa = v.a; p.a = v.a; },
    cam: (dt) => { const r = p.ride, v = r.v, e = X.seats(v)[r.seat].e, q = C.at(v, e[0], e[1], e[2]), c = R.cam, o = p.yaw - v.a + (In.held('look') && !G.cine ? Math.PI : 0); c.x = q[0]; c.y = q[1]; c.z = q[2]; c.yaw = v.a + o; c.pitch = p.cp + (v.pitch + (v.bp || 0) * 0.5) * Math.cos(o); c.roll = v.d.two ? 0 : (v.roll + (v.br || 0) * 0.5) * 0.4 * Math.cos(o); R.near = 0.08; c.fov += (1.18 - c.fov) * Math.min(1, dt * 8); },
    draw: () => { const r = p.ride; if (!p.fp) body(r.v, X.seats(r.v)[r.seat], p); },
    tick: () => { Q.use = p.dead || G.cine || G.state !== 'play' || touch() || X.seats(p.ride.v).length < 2 ? null : /* a phone has its own button */ { t: 'Another seat', f: () => { if (!next()) H.toast('No other free seat'); } }; },
    keys: () => (Q.use ? `<b>E</b> ${Q.use.t}` : '') + (touch() ? '' : ' &nbsp; <b>F</b> Get out'),
    info: () => { const r = p.ride; return `${r.q.n}<small>${r.v.d.n}, ${Math.round(Math.abs(r.v.fwd) * 3.6)} km/h</small>`; },
    exit: () => true, off: () => off(), menu: () => {},
  };
  for (const k of Object.keys(S)) { const bus = Q[k]; Q[k] = (...a) => (sitting() ? S[k](...a) : bus(...a)); }

  // ---------------------------------------------------------------- drawing: in an open vehicle always, in a closed one only for those who look from inside
  const within = (v) => p.fp && !p.dead && (p.veh === v || (sitting() && p.ride.v === v));
  const body = (v, s, m, h) => { if (!s) return; const q = C.at(v, s.x + (h ? h[0] : 0), s.y, s.z), ro = v.d.two ? v.lean : v.roll + (v.br || 0); if (s.out || within(v)) R.inst(m.m, q[0], q[1], q[2], v.a, v.pitch + (v.bp || 0), ro, h ? h[1] : 0, h ? h[2] : 0, m.c1, h ? 11 : 2, m.c2, 0); };
  // another passenger. true: he is drawn (or hidden) in his seat, not walking
  X.guest = (q) => { const v = hostCar(q.host); if (!v) return false; body(v, X.seats(v)[q.seat], q); return true; };
  X.more = () => !!sitting() && X.seats(p.ride.v).length > 1; X.host = hostCar; X.inside = within;
  // the driver, seen from the other seats of a closed car
  X.draw = () => { const r = sitting(); if (!r || !p.fp || r.v.d.seat || G.BUSES[r.v.id]) return; const c = C.cab(r.v.id), s = X.seats(r.v)[0]; if (c.eye && s && c.hw) body(r.v, { x: c.eye[0] - 0.16, y: c.eye[1], z: s.z }, r.q, C.hold(r.v, c.eye[0] - 0.16, s.z)); };
  // the same for the open ones (bike, auto, tractor)
  X.pilot = (v) => { const s = v.d.seat && v.d.seat[0], h = s && C.hold(v, s[0], s[2]); if (!h) return false; body(v, { x: s[0], y: s[1], z: s[2], out: 1 }, v.driver, h); return true; };
})();
