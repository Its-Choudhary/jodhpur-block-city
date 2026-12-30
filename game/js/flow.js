// How much traffic each road carries at each hour. Hours, slow spots and Sunday: read by eye from the typical-traffic
// and busy-hours views of an online map (Dec 2026); vehicles per km and the night hours are own estimates.
(() => {
  const G = window.G, W = G.W, F = (G.Flow = {}), cl = G.clamp;
  // share of the busiest hour, 0:00 .. 23:00
  const C = [
    /* 0 main road */ [.2, .12, .08, .07, .1, .2, .36, .55, .74, .87, .92, .87, .83, .81, .75, .77, .85, .95, 1, .98, .86, .66, .46, .3],
    /* 1 homes     */ [.1, .06, .04, .04, .08, .2, .45, .85, .95, .85, .7, .65, .68, .75, .7, .62, .7, .88, 1, .95, .78, .52, .3, .17],
    /* 2 market    */ [.06, .03, .02, .03, .06, .12, .2, .3, .42, .6, .8, .92, .97, .95, .9, .9, .94, .98, 1, 1, .95, .78, .52, .2],
    /* 3 old lanes */ [.07, .04, .03, .03, .07, .16, .35, .6, .75, .78, .8, .82, .85, .82, .72, .72, .82, .95, 1, .97, .85, .6, .34, .15],
    /* 4 highway   */ [.42, .35, .3, .3, .36, .45, .55, .68, .8, .9, .95, .94, .9, .88, .87, .9, .95, 1, 1, .95, .85, .74, .62, .5],
    /* 5 station   */ [.6, .42, .32, .32, .38, .42, .44, .46, .46, .47, .5, .5, .5, .52, .56, .64, .72, .8, .88, .94, .96, 1, .96, .78],
    /* 6 mall      */ [.14, .09, .06, .06, .09, .18, .32, .45, .55, .58, .6, .62, .66, .7, .76, .82, .88, .94, 1, 1, .92, .74, .42, .24],
    /* 7 fort road */ [.02, .01, .01, .01, .02, .08, .2, .32, .55, .85, 1, 1, .95, .9, .9, .95, 1, .9, .6, .35, .22, .15, .08, .04],
  ];
  const SUN = [.95, .95, .95, .9, .75, .6, .55, .5, .5, .55, .62, .68, .72, .74, .75, .78, .82, .87, .92, .93, .92, .88, .85, .85];
  const ho = (a, h) => { const i = Math.floor(h) % 24, t = h - Math.floor(h); return a[i] + (a[(i + 1) % 24] - a[i]) * t; };
  // slow stretches: x, y, reach, then [hour, level] with 1 = yellow and 2 = red on the map
  const HOT = [
    ['Sojati Gate', 9540, 9630, 260, [[8.5, 0], [9.6, 1], [10.2, 2], [13, 2], [15.6, 1.6], [18.3, 2.2], [19.3, 2], [20.5, 1], [21.8, .8], [23, 0]]],
    ['Clock Tower', 9400, 8900, 300, [[8.4, .2], [10, .6], [12, 1.1], [15, 1], [18.8, 1.3], [20.5, 1], [21.8, .6], [23, 0]]],
    ['Paota road north', 10795, 8420, 480, [[8, 0], [9, .4], [10.2, 1], [13, .9], [16, .8], [18.3, 1.5], [19, 1.4], [20.5, .7], [21.8, .2], [23, 0]]],
    ['Paota - Raika Bagh', 10830, 9210, 230, [[8, .2], [9, 1], [10.2, 1], [13, .8], [16, .8], [18.3, 1.6], [19, 1.5], [20.5, .9], [21.8, .3], [23, 0]]],
    ['Ratanada crossing', 10620, 11460, 200, [[8.5, 0], [10.2, 1.7], [13, .7], [16, .8], [18.3, 2], [19, 1.9], [20.5, .5], [21.8, 0]]],
    ['5th Road', 7160, 10953, 230, [[8.8, 0], [10.2, 1], [13, 1], [16, .8], [18.3, 1.5], [19, 1.1], [20.5, .4], [21.8, 0]]],
    ['12th Road', 7800, 11400, 420, [[8.8, 0], [10.2, .8], [13, 1], [16, .7], [18.3, 1.5], [19, 1], [20.5, .3], [21.8, 0]]],
    ['Pal Road', 6250, 12120, 620, [[16.5, 0], [18.3, 1], [19, 1], [20.4, .2], [21.5, 0]]],
    ['Bhadu Market', 4560, 14200, 320, [[16.8, 0], [18.8, 1.1], [20.2, .3], [21.3, 0]]],
    ['Basni', 8560, 15430, 330, [[8.5, 0], [9.6, .4], [11, .2], [16.8, .2], [18.8, 1.1], [20.2, .3], [21.3, 0]]],
    ['Stadium corner', 9940, 9035, 170, [[16.5, 0], [18.8, 1], [20.4, .3], [21.5, 0]]],
  ];
  const lev = (q, h) => { if (h <= q[0][0] || h >= q[q.length - 1][0]) return h <= q[0][0] ? (h > 6 ? q[0][1] : 0) : 0; for (let i = 1; i < q.length; i++) if (h < q[i][0]) return q[i - 1][1] + ((q[i][1] - q[i - 1][1]) * (h - q[i - 1][0])) / (q[i][0] - q[i - 1][0]); return 0; };
  // vehicles per km of road at the busiest hour, by class of road (both directions)
  const K = [0, 115, 115, 84, 48, 22, 2.8, 1.2, 1];
  // busy bazaar roads that the map data lists as small streets (one-way sides: vehicles per km on each side)
  const BIG = { 'Nai Sarak': 78, 'New Link Road': 42, 'त्रिपोलिया बाजार': 36, 'Jalori Bari Road': 36 };
  const near = (x, y, X, Y, r) => (x - X) * (x - X) + (y - Y) * (y - Y) < r * r;
  let zone, base, hot, st; const o = { x: 0, y: 0, a: 0 };
  // the map arrives after this file: make the tables on first use
  const ready = (e) => { if (!zone) { const n = W.eLen.length; zone = new Int8Array(n).fill(-1); base = new Float32Array(n); hot = new Int8Array(n).fill(-1); st = new Uint32Array(n); } if (zone[e] < 0) prep(e); };
  F.zoneAt = (x, y, t) => (near(x, y, 9140, 10080, 330) ? 5 : near(x, y, 9430, 9080, 430) || near(x, y, 9540, 9630, 230) ? 2 : near(x, y, 8626, 13620, 260) ? 6 : near(x, y, 9080, 8330, 380) && !W.inOldCity(x, y) ? 7 : W.inOldCity(x, y) ? 3 : t <= 2 && W.densAt(x, y) < 28 ? 4 : t <= 4 ? 0 : 1);
  const nameOf = (e) => W.names[W.rName[W.eWay[e]]];
  // the other side of a divided road (a one-way road close by that runs the opposite way)
  const o2 = { x: 0, y: 0, a: 0 }, twin = (e, x, y, a) => { const n = W.nearestEdge(x, y, 26, (q) => q !== e && W.eWay[q] !== W.eWay[e] && W.rFlags[W.eWay[q]] & 1 && W.eLen[q] > 12 && (W.edgeAt(q * 2, W.eLen[q] / 2, o2), Math.cos(o2.a - a) < -0.8)); return n ? n.e : -1; };
  const own = (e) => {
    const t = W.edgeWayType(e); W.edgeAt(e * 2, W.eLen[e] / 2, o); const x = o.x, y = o.y, z = F.zoneAt(x, y, t), d = W.densAt(x, y); zone[e] = z;
    let k = K[t] || 0; if (W.rFlags[W.eWay[e]] & 1 && t <= 4) k *= 0.56; k *= z === 4 ? 0.42 : 0.35 + 0.65 * Math.min(1, d / 70); if (W.edgeWidth(e) < 3.4) k = Math.min(k, 6); if (z === 2 && t > 4) k = Math.max(k, W.edgeWidth(e) >= 5.5 ? 14 : 8); const nm = t > 4 && W.rName && W.names ? BIG[nameOf(e)] || 0 : 0; if (nm) k = nm; if (z === 5) k = Math.max(k, t <= 5 ? 48 : 7); if (z === 7 && t <= 5) k = 13;
    base[e] = Math.max(0.15, k); for (let i = 0; i < HOT.length; i++) if (near(x, y, HOT[i][1], HOT[i][2], HOT[i][3]) && (t <= 5 || i === 1)) { hot[e] = i; break; }
  };
  // both sides of a divided road carry the same traffic: the open map often names or classes only one of them
  const prep = (e) => { own(e); if (!(W.rFlags[W.eWay[e]] & 1) || W.eLen[e] < 12) return; W.edgeAt(e * 2, W.eLen[e] / 2, o); const q = twin(e, o.x, o.y, o.a); if (q < 0 || Math.abs(W.edgeWayType(q) - W.edgeWayType(e)) > 2) return; const b = base[e], z = zone[e], h = hot[e], f = zone[q] < 0; const sv = [zone[q], base[q], hot[q]]; own(q); if (base[q] > b * 1.05 || (hot[q] >= 0 && h < 0)) { base[e] = Math.max(b, base[q]); zone[e] = zone[q]; if (h < 0) hot[e] = hot[q]; } if (f) { zone[q] = -1; hot[q] = -1; } else [zone[q], base[q], hot[q]] = sv; };
  F.sunday = () => (G.day || 1) % 7 === 0; F.dayName = () => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][(G.day || 1) % 7];
  F.level = (e) => { ready(e); return hot[e] < 0 ? 0 : lev(HOT[hot[e]][4], G.tod) * (F.sunday() ? 0.8 : 1); };
  F.peak = (e) => { ready(e); if (hot[e] < 0) return 0; let m = 0; for (const q of HOT[hot[e]][4]) m = Math.max(m, q[1]); return m; }; F.big = (e) => { ready(e); return base[e] >= 30; };
  F.dens = (e) => { ready(e); const z = zone[e]; return base[e] * ho(C[z], G.tod) * (F.sunday() && z !== 5 && z !== 7 && z !== 6 ? ho(SUN, G.tod) : 1) * (1 + 1.1 * F.level(e)); };
  F.slow = (e) => { const l = F.level(e), h = G.tod; return (h < 5 || h > 23 ? 1.12 : 1) / (1 + 0.7 * l); };
  F.busy = (x, y) => { const z = F.zoneAt(x, y, 6); return ho(C[z], G.tod); };
  // people on foot follow the shops and the trains; parked vehicles leave the market at night and stand at home
  F.people = (x, y) => { const z = F.zoneAt(x, y, 6), h = G.tod, b = ho(C[z], h); return z === 2 ? b * 1.3 : z === 5 ? b * 1.15 : z === 7 ? b : z === 6 ? b * 1.1 : cl(b * 1.08, 0.04, 1); };
  F.parked = (x, y) => { const z = F.zoneAt(x, y, 6), h = G.tod; return z === 2 || z === 6 ? 0.3 + 1.7 * ho(C[z], h) : z === 5 ? 0.8 + 0.4 * ho(C[5], h) : h > 21 || h < 7 ? 1.15 : 0.9; };
  // vehicles by hour: heavy goods mostly at night, slow carts and cycles by day, few autos after midnight
  F.mix = (m, city) => { const h = G.tod, nt = h < 5.5 || h >= 22.5, dk = h < 6 || h > 21; return m.map(([id, w]) => [id, w * (id === 'truck' || id === 'tanker' ? (city ? (nt ? 3 : h < 8 ? 1.4 : 0.45) : nt ? 2.2 : 1) : id === 'bus' ? (h < 5 || h > 23 ? 0.12 : 1) : id === 'auto' ? (nt ? 0.5 : 1) : id === 'toto' ? (nt ? 0.08 : dk ? 0.5 : 1) : id === 'cycle' ? (dk ? 0.12 : h < 9 ? 1.6 : 1) : id === 'camelcart' ? (h < 7 || h > 19 ? 0 : 1) : id === 'tractor' ? (dk ? 0.3 : 1) : id === 'van' ? ((h > 7 && h < 8.6) || (h > 12.8 && h < 14.6) ? 2.4 : nt ? 0.4 : 1) : id === 'pickup' ? (h > 4 && h < 8 ? 2.2 : 1) : id === 'police' ? (nt ? 3 : 1) : id === 'ambulance' ? (nt ? 2 : 1) : id === 'scooter' ? (nt ? 0.45 : 1) : id === 'lux' ? (h > 17 || h < 1 ? 2.2 : 1) : 1)]); };
  // which vehicles use a road: inside the city no highway trucks and farm tractors, even beside open campus or army land
  F.mixKey = (x, y, t) => { const c = Math.abs(x - 9400) < 3300 && Math.abs(y - 10700) < 3700, n = W.densAt(x, y); return W.inOldCity(x, y) && t > 3 ? 'old' : t <= 3 ? (c || n >= 28 ? 'main' : 'big') : c || n >= 25 ? 'city' : 'rural'; };
  // the roads around the player, cut into pieces, each with its number of vehicles
  let RR = 195, tick = 0, S = [], cum = [], sum = 0, lx = -1e9, ly = 0, lh = -1;
  F.scan = () => { const cx = G.cx, cy = G.cy; if (Math.abs(cx - lx) < 25 && Math.abs(cy - ly) < 25 && Math.abs(G.tod - lh) < 0.05) return sum; lx = cx; ly = cy; lh = G.tod; ready(0); RR = Math.min(195, G.q.vehFar + 15); tick++; S = []; cum = []; sum = 0;
    W.eGrid.each(cx - RR, cy - RR, cx + RR, cy + RR, (e) => { if (st[e] === tick) return; st[e] = tick; if (W.edgeWayType(e) >= 9 || W.edgeWidth(e) < 2.6 || W.rFlags[W.eWay[e]] & 8) return; const L = W.eLen[e]; if (L < 6) return; const n = Math.max(1, Math.round(L / 24)), d = L / n, k = (F.dens(e) * d) / 1000; for (let i = 0; i < n; i++) { const s = (i + 0.5) * d; W.edgeAt(e * 2, s, o); const q = Math.hypot(o.x - cx, o.y - cy); if (q > RR) continue; sum += k * (q < 80 ? 1 : Math.max(0.3, 1 - (q - 80) / 120)); S.push([e, s, d]); cum.push(sum); } });
    return sum; };
  F.pick = () => { if (!S.length) return null; const r = Math.random() * sum; let a = 0, b = S.length - 1; while (a < b) { const m = (a + b) >> 1; if (cum[m] < r) a = m + 1; else b = m; } return S[a]; };
  // what the computer can carry: the busiest places may go to three times the normal number
  F.want = () => { const q = G.q.cars; return Math.min(q * 3, Math.max(1, (F.scan() * q) / 46)) * ((G.Story && G.Story.calm) || 1); };
  F.HOT = HOT; F.C = C; F.zone = (e) => { ready(e); return zone[e]; };
})();
