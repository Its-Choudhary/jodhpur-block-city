// Road-graph routing (A*) used by police chases, missions, taxis and the GPS route on the map.
(function () {
  const N = (G.Nav = {});
  let stamp = null, gs = null, prevHE = null, closed = null, cur = 0;
  const heap = { k: [], v: [], n: 0 };
  function hpush(key, val) { let i = heap.n++; heap.k[i] = key; heap.v[i] = val; while (i > 0) { const p = (i - 1) >> 1; if (heap.k[p] <= heap.k[i]) break; [heap.k[p], heap.k[i]] = [heap.k[i], heap.k[p]]; [heap.v[p], heap.v[i]] = [heap.v[i], heap.v[p]]; i = p; } }
  function hpop() { const val = heap.v[0]; heap.n--; if (heap.n > 0) { heap.k[0] = heap.k[heap.n]; heap.v[0] = heap.v[heap.n]; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.n && heap.k[l] < heap.k[m]) m = l; if (r < heap.n && heap.k[r] < heap.k[m]) m = r; if (m === i) break; [heap.k[m], heap.k[i]] = [heap.k[i], heap.k[m]]; [heap.v[m], heap.v[i]] = [heap.v[i], heap.v[m]]; i = m; } } return val; }

  N.init = function () { const n = G.W.nNode; stamp = new Int32Array(n); gs = new Float32Array(n); prevHE = new Int32Array(n); closed = new Int32Array(n); };
  // buses keep to the big roads
  const busCost = (way) => { const t = G.W.rType[way], w = G.W.rWidth[way]; return (t <= 4 ? 1 : t === 5 ? 1.25 : t === 6 ? 2 : 4) * (w < 5 ? 5 : w < 6 ? 1.6 : 1); };
  // nearest graph node to a point (via nearest edge endpoints)
  N.nodeNear = function (x, y, maxD, filter) {
    const W = G.W, ne = W.nearestEdge(x, y, maxD || 80, filter);
    if (!ne) return null;
    const a = W.eA[ne.e], b = W.eB[ne.e];
    return Math.hypot(W.gX[a] - x, W.gY[a] - y) < Math.hypot(W.gX[b] - x, W.gY[b] - y) ? a : b;
  };
  // route from half-edge he0 (we will first finish it) to node target. returns array of half-edges (excluding he0) or null.
  N.route = function (he0, target, opt) {
    const W = G.W; opt = opt || {};
    if (!stamp) N.init();
    cur++; heap.n = 0;
    const start = W.edgeEnd(he0);
    if (start === target) return [];
    const tx = W.gX[target], ty = W.gY[target], maxExp = opt.maxExp || 9000;
    stamp[start] = cur; gs[start] = 0; prevHE[start] = -1;
    hpush(Math.hypot(W.gX[start] - tx, W.gY[start] - ty) / 28, start);
    let exp = 0, found = false;
    while (heap.n > 0 && exp < maxExp) {
      const n = hpop(); if (closed[n] === cur) continue; closed[n] = cur; exp++;
      if (n === target) { found = true; break; }
      const g0 = gs[n];
      for (let k = W.adjStart[n]; k < W.adjStart[n + 1]; k++) {
        const he = W.adj[k], e = he >> 1, way = W.eWay[e];
        if (W.rFlags[way] & 8 || W.rType[way] >= 9 && !opt.foot || W.rWidth[way] < (opt.minW || 0)) continue;
        if (opt.bus && he === ((prevHE[n] < 0 ? he0 : prevHE[n]) ^ 1) && W.adjStart[n + 1] - W.adjStart[n] > 1) continue; // a bus does not turn round in the road
        const m = W.edgeEnd(he); if (closed[m] === cur) continue;
        const spd = Math.max(10, W.rSpeed[way]) / 3.6;
        const g = g0 + (W.eLen[e] / spd) * (opt.bus ? busCost(way) : 1) + (W.gFlag[m] & 1 ? 4 : 0);
        if (stamp[m] !== cur || g < gs[m]) { stamp[m] = cur; gs[m] = g; prevHE[m] = he; hpush(g + Math.hypot(W.gX[m] - tx, W.gY[m] - ty) / 28, m); }
      }
    }
    if (!found) return null;
    const out = []; let n = target;
    while (n !== start && prevHE[n] >= 0) { const he = prevHE[n]; out.push(he); n = W.edgeStart(he); }
    out.reverse(); return out;
  };
  // route between two world points; returns {pts:[x,y,...], len}
  N.routePoints = function (x0, y0, x1, y1) {
    const W = G.W; if (!stamp) N.init();
    const ne = W.nearestEdge(x0, y0, 120); const tn = N.nodeNear(x1, y1, 150); if (!ne || tn === null) return null;
    const he = ne.e * 2 + 0; const r = N.route(he, tn, { maxExp: 30000 }); if (!r) return null;
    const pts = []; let len = 0;
    const push = (he2) => { const e = he2 >> 1; const p0 = W.eP0[e], p1 = W.eP1[e]; if (he2 & 1) for (let p = p1; p >= p0; p--) pts.push(W.rXY[p * 2], W.rXY[p * 2 + 1]); else for (let p = p0; p <= p1; p++) pts.push(W.rXY[p * 2], W.rXY[p * 2 + 1]); len += W.eLen[e]; };
    push(he); for (const h of r) push(h); return { pts, len };
  };
})();
