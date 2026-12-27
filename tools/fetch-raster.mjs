// Reads only the Jodhpur window of three OPEN rasters (HTTP range requests, no full downloads) and resamples them to the game grid.
//  - Google Open Buildings 2.5D Temporal (CC BY 4.0): building height + building coverage, 2 m
//  - Copernicus GLO-30 DEM: terrain, 30 m      - Sentinel-2 L2A (Copernicus): colour + vegetation, 10 m
import { fromUrl } from 'geotiff'; import fs from 'fs';
import { LAT_N, LAT_S, LON_W, LON_E, WORLD_W, WORLD_H, x2lon, y2lat, utm43 } from './geo.mjs';
const OUT = decodeURIComponent(new URL('./src/', import.meta.url).pathname); fs.mkdirSync(OUT, { recursive: true });
const what = process.argv[2] || 'all';
const retry = async (f, n = 6) => { for (let i = 0; ; i++) { try { return await f(); } catch (e) { if (i >= n) throw e; console.log('  retry', e.message); await new Promise((r) => setTimeout(r, 1500 * (i + 1))); } } };
const bil = (g, w, h, u, v) => { const x = Math.max(0, Math.min(w - 1.001, u)), y = Math.max(0, Math.min(h - 1.001, v)), i = x | 0, j = y | 0, a = x - i, b = y - j; return (g[j * w + i] * (1 - a) + g[j * w + i + 1] * a) * (1 - b) + (g[(j + 1) * w + i] * (1 - a) + g[(j + 1) * w + i + 1] * a) * b; };

if (what === 'all' || what === 'dem') {
  const parts = [];
  for (const E of ['072', '073']) {
    const t = await retry(() => fromUrl(`https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N26_00_E${E}_00_DEM/Copernicus_DSM_COG_10_N26_00_E${E}_00_DEM.tif`));
    const im = await t.getImage(), bb = im.getBoundingBox(), rx = (bb[2] - bb[0]) / im.getWidth(), ry = (bb[3] - bb[1]) / im.getHeight();
    const x0 = Math.max(0, Math.floor((LON_W - 0.005 - bb[0]) / rx)), x1 = Math.min(im.getWidth(), Math.ceil((LON_E + 0.005 - bb[0]) / rx)), y0 = Math.floor((bb[3] - LAT_N - 0.005) / ry), y1 = Math.ceil((bb[3] - LAT_S + 0.005) / ry);
    const r = await retry(() => im.readRasters({ window: [x0, y0, x1, y1] })); parts.push({ d: r[0], w: x1 - x0, h: y1 - y0, lon0: bb[0] + (x0 + 0.5) * rx, lat0: bb[3] - (y0 + 0.5) * ry, rx, ry }); console.log('dem part', E, x1 - x0, y1 - y0);
  }
  const [A, B] = parts, w = A.w + B.w, h = A.h, g = new Float32Array(w * h); for (let y = 0; y < h; y++) { g.set(A.d.subarray(y * A.w, (y + 1) * A.w), y * w); g.set(B.d.subarray(y * B.w, (y + 1) * B.w), y * w + A.w); }
  const S = 16, W = Math.ceil(WORLD_W / S) + 1, H = Math.ceil(WORLD_H / S) + 1, o = new Float32Array(W * H); let mn = 1e9, mx = -1e9;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const v = bil(g, w, h, (x2lon(i * S) - A.lon0) / A.rx, (A.lat0 - y2lat(j * S)) / A.ry); o[j * W + i] = v; mn = Math.min(mn, v); mx = Math.max(mx, v); }
  fs.writeFileSync(OUT + 'dsm16.f32', Buffer.from(o.buffer)); fs.writeFileSync(OUT + 'dsm16.json', JSON.stringify({ S, W, H })); console.log('DSM', W, H, 'min', mn.toFixed(1), 'max', mx.toFixed(1));
}
if (what === 'all' || what === 'height') {
  const S = 2, W = Math.ceil(WORLD_W / S), H = Math.ceil(WORLD_H / S), hh = new Uint8Array(W * H), cov = new Uint8Array(W * H);
  const names = ['9C8xIlxOM28', '4la827VFC5c', 'IjSQ32X2AtM', '7x7IRM0krOo', '7iXD0ofEZ6M', 'OVmtvXjELgs', '0dnek8GSDnI', 'lYwAvFhptXg', 'rI3qtiv5G_g'];
  const c = [[0, 0], [WORLD_W, 0], [0, WORLD_H], [WORLD_W, WORLD_H]].map(([x, y]) => utm43(y2lat(y), x2lon(x))); const E0 = Math.min(...c.map((q) => q[0])) - 20, E1 = Math.max(...c.map((q) => q[0])) + 20, N0 = Math.min(...c.map((q) => q[1])) - 20, N1 = Math.max(...c.map((q) => q[1])) + 20;
  const tiles = [];
  for (const n of names) {
    const t = await retry(() => fromUrl(`https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/3941c_2023_06_30/tile_${n}.tif`)); const f = await t.getImage(0), bb = f.getBoundingBox();
    const a0 = Math.max(E0, bb[0]), a1 = Math.min(E1, bb[2]), b0 = Math.max(N0, bb[1]), b1 = Math.min(N1, bb[3]); if (a1 - a0 < 5 || b1 - b0 < 5) continue;
    const cnt = await t.getImageCount(); let im = null; for (let i = 0; i < cnt; i++) { const q = await t.getImage(i); if (q.getWidth() === 6250) im = q; }
    const r = 12500 / 6250, win = [Math.floor((a0 - bb[0]) / r), Math.floor((bb[3] - b1) / r), Math.ceil((a1 - bb[0]) / r), Math.ceil((bb[3] - b0) / r)]; const w = win[2] - win[0], h = win[3] - win[1]; const t0 = Date.now();
    const H1 = new Float32Array(w * h), C1 = new Float32Array(w * h); const ST = 512;
    for (let y = 0; y < h; y += ST) { const ye = Math.min(h, y + ST); const rr = await retry(() => im.readRasters({ window: [win[0], win[1] + y, win[2], win[1] + ye], samples: [1, 2] })); H1.set(rr[0], y * w); C1.set(rr[1], y * w); }
    console.log('height tile', n, w, h, ((Date.now() - t0) / 1000).toFixed(0) + 's'); tiles.push({ bb, r, win, w, h, H1, C1 });
  }
  let filled = 0; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const [e, n] = utm43(y2lat((j + 0.5) * S), x2lon((i + 0.5) * S)); for (const t of tiles) { const u = Math.floor((e - t.bb[0]) / t.r) - t.win[0], v = Math.floor((t.bb[3] - n) / t.r) - t.win[1]; if (u >= 0 && v >= 0 && u < t.w && v < t.h) { const q = t.H1[v * t.w + u], p = t.C1[v * t.w + u]; hh[j * W + i] = q > 0 ? Math.min(255, Math.round(q * 4)) : 0; cov[j * W + i] = p > 0 ? Math.min(255, Math.round(p * 255)) : 0; filled++; break; } } }
  fs.writeFileSync(OUT + 'height2.u8', hh); fs.writeFileSync(OUT + 'presence2.u8', cov); fs.writeFileSync(OUT + 'height2.json', JSON.stringify({ S, W, H })); console.log('height grid', W, H, 'filled', (filled / W / H * 100).toFixed(1) + '%');
}
if (what === 'all' || what === 's2') {
  const q = await (await retry(() => fetch('https://earth-search.aws.element84.com/v1/search', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ collections: ['sentinel-2-l2a'], bbox: [LON_W, LAT_S, LON_E, LAT_N], datetime: '2025-10-01T00:00:00Z/2026-03-31T00:00:00Z', query: { 'eo:cloud_cover': { lt: 2 } }, limit: 40 }) }))).json();
  const fs1 = q.features.map((f) => ({ id: f.id, cc: f.properties['eo:cloud_cover'], nd: f.properties['s2:nodata_pixel_percentage'], a: f.assets, bb: f.bbox })).filter((f) => f.bb[0] <= LON_W && f.bb[2] >= LON_E && f.bb[1] <= LAT_S && f.bb[3] >= LAT_N).sort((a, b) => (a.nd || 0) - (b.nd || 0) || a.cc - b.cc);
  console.log('scenes', q.features.length, 'full cover', fs1.length, fs1.slice(0, 4).map((f) => f.id + ' cc' + f.cc)); const sc = fs1[0]; const S = 8, W = Math.ceil(WORLD_W / S), H = Math.ceil(WORLD_H / S); const out = {};
  for (const b of ['red', 'green', 'blue', 'nir']) {
    const t = await retry(() => fromUrl(sc.a[b].href)); const im = await t.getImage(0), bb = im.getBoundingBox(), r = 10; const c = [[0, 0], [WORLD_W, 0], [0, WORLD_H], [WORLD_W, WORLD_H]].map(([x, y]) => utm43(y2lat(y), x2lon(x)));
    const win = [Math.floor((Math.min(...c.map((q) => q[0])) - bb[0]) / r) - 3, Math.floor((bb[3] - Math.max(...c.map((q) => q[1]))) / r) - 3, Math.ceil((Math.max(...c.map((q) => q[0])) - bb[0]) / r) + 3, Math.ceil((bb[3] - Math.min(...c.map((q) => q[1]))) / r) + 3];
    const d = (await retry(() => im.readRasters({ window: win })))[0], w = win[2] - win[0], h = win[3] - win[1], o = (out[b] = new Float32Array(W * H));
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const [e, n] = utm43(y2lat((j + 0.5) * S), x2lon((i + 0.5) * S)); o[j * W + i] = bil(d, w, h, (e - bb[0]) / r - win[0] - 0.5, (bb[3] - n) / r - win[1] - 0.5); } console.log('band', b, w, h);
  }
  const buf = Buffer.alloc(W * H * 8); for (let k = 0; k < W * H; k++) ['red', 'green', 'blue', 'nir'].forEach((b, m) => buf.writeUInt16LE(Math.max(0, Math.min(65535, Math.round(out[b][k]))), k * 8 + m * 2)); fs.writeFileSync(OUT + 's2_8.u16', buf); fs.writeFileSync(OUT + 's2_8.json', JSON.stringify({ S, W, H, scene: sc.id })); console.log('sentinel grid', W, H, sc.id);
}
