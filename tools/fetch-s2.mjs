// Sentinel-2 L2A (Copernicus, open): colour + near-infrared of Jodhpur, 10 m, mosaicked over the MGRS tiles that cover the box. All reads run in parallel.
import { fromUrl } from 'geotiff'; import fs from 'fs';
import { LAT_N, LAT_S, LON_W, LON_E, WORLD_W, WORLD_H, x2lon, y2lat, utm43 } from './geo.mjs';
const OUT = decodeURIComponent(new URL('./src/', import.meta.url).pathname);
const retry = async (f, n = 5) => { for (let i = 0; ; i++) { try { return await f(); } catch (e) { if (i >= n) throw e; await new Promise((r) => setTimeout(r, 1000 * (i + 1))); } } };
const q = await (await fetch('https://earth-search.aws.element84.com/v1/search', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ collections: ['sentinel-2-l2a'], bbox: [LON_W, LAT_S, LON_E, LAT_N], datetime: '2025-10-01T00:00:00Z/2026-03-31T00:00:00Z', query: { 'eo:cloud_cover': { lt: 1 } }, limit: 100 }) })).json();
const by = {}; for (const f of q.features) { const id = f.id.split('_'); const d = f.properties.datetime.slice(0, 10); ((by[d] ||= {})[id[1]] = f); }
for (const [d, m] of Object.entries(by)) console.log(d, Object.entries(m).map(([t, f]) => `${t} epsg${f.properties['proj:epsg'] || f.properties['proj:code']} cc${f.properties['eo:cloud_cover'].toFixed(2)} nd${(f.properties['s2:nodata_pixel_percentage'] || 0).toFixed(0)}`).join(' | '));
if (process.argv[2] === 'list') process.exit();
const S = 8, W = Math.ceil(WORLD_W / S), H = Math.ceil(WORLD_H / S); const E = new Float64Array(W * H), N = new Float64Array(W * H); let e0 = 1e9, e1 = 0, n0 = 1e9, n1 = 0;
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const [e, n] = utm43(y2lat((j + 0.5) * S), x2lon((i + 0.5) * S)), k = j * W + i; E[k] = e; N[k] = n; e0 = Math.min(e0, e); e1 = Math.max(e1, e); n0 = Math.min(n0, n); n1 = Math.max(n1, n); }
const day = process.argv[2] || Object.keys(by).sort((a, b) => Object.keys(by[b]).length - Object.keys(by[a]).length)[0]; const scenes = Object.values(by[day]).filter((f) => String(f.properties['proj:epsg'] || f.properties['proj:code']).includes('32643')); const r = 10;
const bands = ['red', 'green', 'blue', 'nir']; const out = bands.map(() => new Float32Array(W * H));
await Promise.all(scenes.flatMap((sc) => bands.map(async (b, bi) => {
  const t = await retry(() => fromUrl(sc.assets[b].href)), im = await t.getImage(0), bb = im.getBoundingBox();
  const x0 = Math.max(0, Math.floor((e0 - bb[0]) / r) - 2), x1 = Math.min(im.getWidth(), Math.ceil((e1 - bb[0]) / r) + 2), y0 = Math.max(0, Math.floor((bb[3] - n1) / r) - 2), y1 = Math.min(im.getHeight(), Math.ceil((bb[3] - n0) / r) + 2); if (x1 - x0 < 3 || y1 - y0 < 3) return;
  const d = (await retry(() => im.readRasters({ window: [x0, y0, x1, y1] })))[0], w = x1 - x0, h = y1 - y0, o = out[bi]; let hit = 0;
  for (let k = 0; k < W * H; k++) { const u = (E[k] - bb[0]) / r - x0 - 0.5, v = (bb[3] - N[k]) / r - y0 - 0.5; if (u < 0 || v < 0 || u >= w - 1 || v >= h - 1 || o[k] > 0) continue; const i = u | 0, j = v | 0, a = u - i, c = v - j, p = j * w + i; if (!d[p] || !d[p + 1] || !d[p + w] || !d[p + w + 1]) continue; o[k] = (d[p] * (1 - a) + d[p + 1] * a) * (1 - c) + (d[p + w] * (1 - a) + d[p + w + 1] * a) * c; hit++; }
  console.log(sc.id, b, w, h, 'filled', (hit / W / H * 100).toFixed(0) + '%');
})));
const buf = new Uint16Array(W * H * 4); let miss = 0; for (let k = 0; k < W * H; k++) { for (let m = 0; m < 4; m++) buf[k * 4 + m] = Math.min(65535, Math.round(out[m][k])); if (!out[0][k]) miss++; }
fs.writeFileSync(OUT + 's2_8.u16', Buffer.from(buf.buffer)); fs.writeFileSync(OUT + 's2_8.json', JSON.stringify({ S, W, H, day, scenes: scenes.map((s) => s.id) })); console.log('grid', W, H, day, 'missing', miss);
