// Shared helpers (main thread and worker): maths, hashing, earcut-style triangulation, spatial grid.
(function (root) {
  const G = (root.G = root.G || {});
  // the public site gives every file a version number (tools/site.mjs fills this in), so that browsers never mix old and new files
  G.ver = null; G.url = (p) => (G.ver ? p + '?v=' + (G.ver.data[p] || G.ver.js) : p);
  // inside the Android app (folder android): its number, else 0
  G.App = typeof navigator === 'undefined' ? 0 : +(/JodhpurApp\/(\d+)/.exec(navigator.userAgent || '') || [0, 0])[1];
  // real coordinates <-> game metres (x to the east, y to the SOUTH), and compass headings (0 north, 90 east) <-> game angles (0 east, PI / 2 south)
  const MX = 111320 * Math.cos((26.3 * Math.PI) / 180), MY = 111200; G.geo = (lat, lon) => [(lon - 72.93) * MX, (26.375 - lat) * MY]; G.real = (x, y) => [26.375 - y / MY, 72.93 + x / MX];
  G.compass = (a) => ((((a * 180) / Math.PI + 90) % 360) + 360) % 360; G.fromCompass = (h) => ((h - 90) * Math.PI) / 180;
  G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  G.lerp = (a, b, t) => a + (b - a) * t;
  G.sstep = (a, b, x) => { const t = G.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  G.hash = (n) => { n = Math.imul((n ^ 61) ^ (n >>> 16), 9); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };
  G.hash2 = (x, y) => G.hash((Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663)) | 0);
  G.rng = (s) => { s = (s * 2654435761) >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  G.rand = (a, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
  G.pick = (a) => a[(Math.random() * a.length) | 0];
  G.angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  G.closestOnSeg = (px, py, ax, ay, bx, by, o) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; o.x = ax + dx * t; o.y = ay + dy * t; o.t = t; return o; };
  G.inPoly = (x, y, xy, a, b) => { let r = false; for (let i = a, j = b - 1; i < b; j = i++) { const yi = xy[i * 2 + 1], yj = xy[j * 2 + 1]; if (yi > y !== yj > y) { const xi = xy[i * 2], xj = xy[j * 2]; if (x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) r = !r; } } return r; };
  G.hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  // ear clipping for small simple polygons; xy flat array of n points, returns triangle indices (visually counter-clockwise = facing up)
  G.triangulate = (xy, n) => {
    const out = []; if (n < 3) return out; let A = 0; for (let i = 0, j = n - 1; i < n; j = i++) A += xy[j * 2] * xy[i * 2 + 1] - xy[i * 2] * xy[j * 2 + 1];
    const V = []; for (let i = 0; i < n; i++) V.push(A > 0 ? n - 1 - i : i); // visually CCW order (y down)
    if (n === 3) return V; let guard = 0, i = 0; const cr = (a, b, c) => (xy[b * 2] - xy[a * 2]) * (xy[c * 2 + 1] - xy[a * 2 + 1]) - (xy[b * 2 + 1] - xy[a * 2 + 1]) * (xy[c * 2] - xy[a * 2]);
    while (V.length > 3 && guard++ < 4000) { const m = V.length, a = V[(i + m - 1) % m], b = V[i % m], c = V[(i + 1) % m]; let ear = cr(a, b, c) < 0;
      if (ear) for (let k = 0; k < m; k++) { const p = V[k]; if (p === a || p === b || p === c) continue; if (cr(a, b, p) <= 0 && cr(b, c, p) <= 0 && cr(c, a, p) <= 0) { ear = false; break; } }
      if (ear) { out.push(a, b, c); V.splice(i % m, 1); guard = 0; if (i >= V.length) i = 0; } else { i = (i + 1) % m; if (guard > m * 2) { out.push(a, b, c); V.splice(i % m, 1); guard = 0; if (i >= V.length) i = 0; } } }
    out.push(V[0], V[1], V[2]); return out; };
  // uniform grid (CSR)
  class Grid { constructor(cell, w, h) { this.cell = cell; this.cols = Math.ceil(w / cell) + 1; this.rows = Math.ceil(h / cell) + 1; }
    build(n, cellsOf) { const nc = this.cols * this.rows, cnt = new Uint32Array(nc + 1), tmp = []; for (let i = 0; i < n; i++) { tmp.length = 0; cellsOf(i, tmp, this); for (let k = 0; k < tmp.length; k++) cnt[tmp[k] + 1]++; } for (let c = 0; c < nc; c++) cnt[c + 1] += cnt[c]; this.start = cnt; this.items = new Uint32Array(cnt[nc]); const pos = cnt.slice(0, nc); for (let i = 0; i < n; i++) { tmp.length = 0; cellsOf(i, tmp, this); for (let k = 0; k < tmp.length; k++) this.items[pos[tmp[k]]++] = i; } this.st = new Uint32Array(n); this.id = 0; return this; }
    cx(x) { const c = Math.floor(x / this.cell); return c < 0 ? 0 : c >= this.cols ? this.cols - 1 : c; } cy(y) { const c = Math.floor(y / this.cell); return c < 0 ? 0 : c >= this.rows ? this.rows - 1 : c; }
    each(x0, y0, x1, y1, fn) { const id = ++this.id, st = this.st, a = this.cx(x0), b = this.cx(x1), c = this.cy(y0), d = this.cy(y1); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const q = j * this.cols + i; for (let k = this.start[q], e = this.start[q + 1]; k < e; k++) { const it = this.items[k]; if (st[it] !== id) { st[it] = id; fn(it); } } } }
    static bbox(bb) { return (i, out, g) => { const a = g.cx(bb[i * 4]), b = g.cx(bb[i * 4 + 2]), c = g.cy(bb[i * 4 + 1]), d = g.cy(bb[i * 4 + 3]); for (let j = c; j <= d; j++) for (let k = a; k <= b; k++) out.push(j * g.cols + k); }; }
    static path(xy, s, e) { return (i, out, g) => { let last = -1; const push = (x, y) => { const c = g.cy(y) * g.cols + g.cx(x); if (c !== last && out.indexOf(c) < 0) out.push(c); last = c; }; for (let p = s(i); p < e(i); p++) { const ax = xy[p * 2], ay = xy[p * 2 + 1], bx = xy[p * 2 + 2], by = xy[p * 2 + 3], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (g.cell * 0.4))); for (let q = 0; q <= n; q++) push(ax + ((bx - ax) * q) / n, ay + ((by - ay) * q) / n); } }; } }
  G.Grid = Grid;
})(typeof self !== 'undefined' ? self : globalThis);
