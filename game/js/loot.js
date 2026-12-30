// Guns that fallen officers leave behind. The gun flies out of the hand, lies on the ground for two minutes and holds the bullets
// that were left in it and one more magazine. Walk over it to take it. Online everybody close by sees the same guns: the game that
// moved the officer tells the others where his gun is, and who takes it tells them that it is gone.
(function () {
  const G = window.G, W = G.W, P = G.Phys, R = G.R, N = G.Net, pl = G.Player, hyp = Math.hypot, rnd = Math.random, D = (G.Loot = { list: [], taken: 0 });
  const KIND = ['pistol', 'rifle'], FULL = { pistol: 9, rifle: 24 }, FALL = 0.5, LIFE = 120, NEAR = 620, HERE = 60, GONE = 61, MOST = 40, o = { x: 0, y: 0, nx: 0, ny: 0 }, was = new Map(); let next = (rnd() * 1024) | 0, tT = 0;
  const now = () => performance.now() / 1000;
  const tell = (q, a) => { N.say({ t: 'ev', to: q.i, a: [a] }); };
  const near = (d, f) => { for (const q of N.all.values()) if (q.x !== undefined && hyp(q.x - d.x, q.y - d.y) < NEAR) f(q); };
  const add = (d) => { while (D.list.length >= MOST) D.list.shift(); d.t0 = now() - (d.age || 0); D.list.push(d); return d; };
  const out = (d) => { const i = D.list.indexOf(d); if (i >= 0) D.list.splice(i, 1); was.set(d.id, now()); };
  // a gun leaves the point x, y, z (the hand) in the direction a and lands about a metre beside the body, never inside a wall
  D.put = (kind, n, x, y, z, a) => {
    o.x = x; o.y = y; const s = 0.9 + rnd() * 0.4; for (let i = 0; i < 4; i++) { o.x += (Math.cos(a) * s) / 4; o.y += (Math.sin(a) * s) / 4; P.solve(o, 0.22, z, 1.2, 0.5); }
    const id = ((N.st === 'in' ? N.id : 63) << 10) | (next = (next + 1) & 1023); was.delete(id); return add({ id, k: kind, n, x: o.x, y: o.y, z: P.ground(o.x, o.y, z, 0.8), a: rnd() * 6.28, hx: x, hy: y, hz: z + 1, mine: 1, told: new Set() });
  };
  // an officer dies: the commandos have a rifle, the others a pistol, also those who came with the stick
  D.cop = (p) => { const k = p.m === 'commando' ? 'rifle' : 'pistol', n = Math.max(1, p.am === undefined ? FULL[k] : p.am) + FULL[k]; p.item = null; const l = hyp(p.kx || 0, p.ky || 0); D.put(k, n, p.x, p.y, p.z, l > 0.5 ? Math.atan2(p.ky, p.kx) + (rnd() < 0.5 ? 1.57 : -1.57) + (rnd() - 0.5) * 0.6 : rnd() * 6.28); };
  // a police vehicle burns out with officers in it
  D.wreck = (v) => { if (!v.cop || !v.driver || v.isPlayer || v.net) return; const a = v.a + (rnd() < 0.5 ? 1.57 : -1.57), r = v.d.w / 2 + 0.7; D.put(v.driver.m === 'commando' ? 'rifle' : 'pistol', 9, v.x + Math.cos(a) * r, v.y + Math.sin(a) * r, v.z, a); };
  // what the other games say
  D.heard = (i, k, a) => {
    const id = a[0]; if (!Number.isInteger(id) || id < 0 || id > 65535) return;
    if (k === GONE) { const d = D.list.find((q) => q.id === id); if (d) out(d); else was.set(id, now()); return; }
    if (k !== HERE || was.has(id) || a.length < 7 || !a.every(Number.isFinite)) return; const [, x, y, z, ang, n, age] = a, kind = KIND[Math.floor(n / 100)], m = Math.round(n % 100);
    if (!kind || m < 1 || age < 0 || age > LIFE || x < 0 || y < 0 || x > W.w || y > W.h || D.list.some((q) => q.id === id) || D.list.filter((q) => q.by === i).length > 14) return; add({ id, by: i, k: kind, n: m, x, y, z, a: ang, hx: x, hy: y, hz: z + 1, age });
  };
  const take = (d) => { out(d); D.taken++; near(d, (q) => tell(q, [GONE, d.id])); pl.pick(d.k, d.n); };
  D.update = (dt) => {
    const t = now(), can = !pl.veh && !pl.ride && !pl.dead && !(pl.down > 0) && !pl.sit && !G.cine && !G.Police.give && !G.Police.busted;
    if ((tT -= dt) < 0) { tT = 0.4; for (const [id, s] of was) if (t - s > LIFE + 60) was.delete(id); if (N.st === 'in') { let n = 0; for (const d of D.list) if (d.mine) near(d, (q) => { if (n < 8 && !d.told.has(q.i)) { n++; d.told.add(q.i); tell(q, [HERE, d.id, d.x, d.y, d.z, d.a, KIND.indexOf(d.k) * 100 + d.n, t - d.t0].map((v) => Math.round(v * 100) / 100)); } }); } }
    for (let i = D.list.length - 1; i >= 0; i--) {
      const d = D.list[i], s = t - d.t0; if (s > LIFE) { out(d); continue; } const e = hyp(d.x - G.cx, d.y - G.cy); if (e > 120) continue;
      const u = Math.min(1, s / FALL), h = (1 - u) * (d.hz - d.z) + u * (1 - u) * 1.6, x = d.hx + (d.x - d.hx) * u, y = d.hy + (d.y - d.hy) * u;
      if (s < LIFE - 8 || (s * 4) % 1 < 0.6) { R.inst(d.k, x, y, d.z + h + 0.035, d.a + (1 - u) * 9, (1 - u) * 5, 1.571, 0, 0, [1, 1, 1], 0, [1, 1, 1], 0); if (u === 1) { const g = 0.5 + 0.5 * Math.sin(t * 3.4 + d.a); R.sprite(1, d.x, d.y, d.z + 0.07, 0.55 + 0.1 * g, 0.45, 0.75, 1, 0.3 + 0.25 * g, 3, 0); if (e < 45) { R.sprite(1, d.x, d.y, d.z + 0.3, 0.7, 0.45, 0.75, 1, 0.14 + 0.1 * g, 1, 0); for (let j = 0; j < 7; j++) { const b = t * 0.9 + j * 0.898; R.sprite(1, d.x + Math.cos(b) * 0.62, d.y + Math.sin(b) * 0.62, d.z + 0.12, 0.15, 0.5, 0.82, 1, 0.95, 2, b); } } } }
      if (can && u === 1 && e < 1.25 && Math.abs(d.z - pl.z) < 1.3) take(d);
    }
  };
  D.blips = () => { const t = now(); return D.list.filter((d) => t - d.t0 > FALL && hyp(d.x - G.cx, d.y - G.cy) < 200).map((d) => ({ x: d.x, y: d.y, c: '#7cc4ff', s: 5, n: G.WEP[d.k].n })); };
})();
