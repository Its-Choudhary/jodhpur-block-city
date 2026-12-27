// Blue City Outlaws — convert real OpenStreetMap data of Jodhpur (18.4 x 18.3 km) into a compact binary world.
// Output: game/data/world.bin (typed arrays) + game/data/world.json (names, POIs, districts, meta) + tools/osm/debug-data.png
// Coordinates are METRES (x east, y south) from the NW corner of the box — the game plays at true 1:1 scale.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { LAT_N, LAT_S, LON_W, LON_E } from './geo.mjs';
const BC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'blue-city', 'tools'); // raw OSM / Microsoft downloads are kept once, in blue-city
import { writePNG } from './png.mjs'; // copied helpers
import { LANDMARKS, DISTRICTS_FALLBACK } from './landmarks-data.mjs';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const OSM = path.join(BC, 'osm');
const OUTDIR = path.join(__dir, 'src', 'base');
fs.mkdirSync(OUTDIR, { recursive: true });

const MY = 111200, MX = 111320 * Math.cos((26.3 * Math.PI) / 180);
const WORLD_W = (LON_E - LON_W) * MX, WORLD_H = (LAT_N - LAT_S) * MY;
const X = (lon) => (lon - LON_W) * MX, Y = (lat) => (LAT_N - lat) * MY;
const inWorld = (x, y) => x >= 0 && y >= 0 && x <= WORLD_W && y <= WORLD_H;
console.log('world', WORLD_W.toFixed(0), 'x', WORLD_H.toFixed(0), 'm');

// ---------- helpers ----------
function loadJson(f) {
  const p = path.join(OSM, f);
  if (!fs.existsSync(p)) return null;
  const b = fs.readFileSync(p);
  if (b[0] !== 123) return null;
  try { return JSON.parse(b.toString()); } catch (e) { return null; }
}
function loadMany(test) {
  const out = new Map();
  for (const f of fs.readdirSync(OSM).sort()) {
    if (!f.endsWith('.json') || !test(f)) continue;
    const j = loadJson(f);
    if (!j) { console.log('  skip bad', f); continue; }
    for (const e of j.elements || []) { const k = e.type[0] + e.id; if (!out.has(k)) out.set(k, e); }
  }
  return [...out.values()];
}
let seed = 12345;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const hash32 = (n) => { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return n >>> 0; };
const hid = (e) => hash32((e.id % 2147483647) | 0);
const isClosed = (g) => g.length > 3 && g[0].lat === g[g.length - 1].lat && g[0].lon === g[g.length - 1].lon;
const toXY = (g) => g.map((p) => [X(p.lon), Y(p.lat)]);

function stitch(ways) {
  const rings = [];
  const pool = ways.filter((w) => w && w.length > 1).map((w) => w.slice());
  while (pool.length) {
    let cur = pool.pop(), guard = 0;
    while (!isClosed(cur) && guard++ < 5000) {
      const end = cur[cur.length - 1];
      let found = -1, rev = false;
      for (let i = 0; i < pool.length; i++) {
        const w = pool[i];
        if (w[0].lat === end.lat && w[0].lon === end.lon) { found = i; break; }
        if (w[w.length - 1].lat === end.lat && w[w.length - 1].lon === end.lon) { found = i; rev = true; break; }
      }
      if (found < 0) break;
      let w = pool.splice(found, 1)[0];
      if (rev) w = w.slice().reverse();
      cur = cur.concat(w.slice(1));
    }
    if (isClosed(cur)) rings.push(cur);
  }
  return rings;
}
// element -> [{outer:[xy], inners:[[xy]]}]
function polysOf(e) {
  const out = [];
  if (e.type === 'way' && e.geometry && isClosed(e.geometry)) out.push({ outer: toXY(e.geometry), inners: [] });
  else if (e.type === 'relation' && e.members) {
    const outer = stitch(e.members.filter((m) => m.type === 'way' && m.role !== 'inner' && m.geometry).map((m) => m.geometry));
    const inner = stitch(e.members.filter((m) => m.type === 'way' && m.role === 'inner' && m.geometry).map((m) => m.geometry));
    for (const o of outer) out.push({ outer: toXY(o), inners: inner.map(toXY) });
  }
  return out;
}
const signedArea = (r) => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
function cleanRing(r, tol = 0.25) {
  // drop closing duplicate, near-duplicate and collinear points
  let pts = r.slice();
  if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
  const out = [];
  for (const p of pts) { const q = out[out.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.15) out.push(p); }
  if (out.length > 1 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) <= 0.15) out.pop();
  let changed = true;
  while (changed && out.length > 3) {
    changed = false;
    for (let i = 0; i < out.length && out.length > 3; i++) {
      const a = out[(i + out.length - 1) % out.length], b = out[i], c = out[(i + 1) % out.length];
      const dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy) || 1;
      const d = Math.abs((b[0] - a[0]) * dy - (b[1] - a[1]) * dx) / L;
      if (d < tol) { out.splice(i, 1); changed = true; i--; }
    }
  }
  return out;
}
// Douglas–Peucker for open polylines
function simplifyLine(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop();
    let md = 0, mi = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / L; if (d > md) { md = d; mi = i; } }
    if (md > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
function pointInPoly(x, y, r) {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function segSegIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
  const d1x = bx - ax, d1y = by - ay, d2x = dx - cx, d2y = dy - cy;
  const den = d1x * d2y - d1y * d2x;
  if (Math.abs(den) < 1e-12) return false;
  const t = ((cx - ax) * d2y - (cy - ay) * d2x) / den;
  const u = ((cx - ax) * d1y - (cy - ay) * d1x) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}
function distPtSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function convexHull(pts) {
  pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [];
  for (const p of pts) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  const up = [];
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  up.pop(); lo.pop();
  return lo.concat(up);
}

// ---------- uniform spatial grid over polygons / segments ----------
class Grid {
  constructor(cell) { this.cell = cell; this.map = new Map(); }
  key(cx, cy) { return cx * 100003 + cy; }
  addBox(id, x0, y0, x1, y1) {
    const c = this.cell;
    for (let cx = Math.floor(x0 / c); cx <= Math.floor(x1 / c); cx++)
      for (let cy = Math.floor(y0 / c); cy <= Math.floor(y1 / c); cy++) {
        const k = this.key(cx, cy); let a = this.map.get(k); if (!a) this.map.set(k, (a = [])); a.push(id);
      }
  }
  query(x0, y0, x1, y1, out = new Set()) {
    const c = this.cell;
    for (let cx = Math.floor(x0 / c); cx <= Math.floor(x1 / c); cx++)
      for (let cy = Math.floor(y0 / c); cy <= Math.floor(y1 / c); cy++) { const a = this.map.get(this.key(cx, cy)); if (a) for (const i of a) out.add(i); }
    return out;
  }
}

// =====================================================================
// 1. ROADS
// =====================================================================
const RC = { motorway: 0, trunk: 1, primary: 2, secondary: 3, tertiary: 4, unclassified: 5, residential: 6, service: 7, track: 8, ped: 9, rail: 10 };
const ROAD_DEF = [ // default width, kmh
  [14, 80], [14, 70], [12, 60], [10, 50], [8.5, 45], [7, 40], [6, 30], [4.6, 20], [4.2, 25], [2.2, 6], [3, 0],
];
const HW = {
  motorway: 0, motorway_link: 0, trunk: 1, trunk_link: 1, primary: 2, primary_link: 2, secondary: 3, secondary_link: 3, tertiary: 4, tertiary_link: 4,
  unclassified: 5, residential: 6, road: 6, living_street: 7, service: 7, track: 8, pedestrian: 9, footway: 9, path: 9, steps: 9, cycleway: 9, bridleway: 9,
};
console.log('loading roads…');
const roadEls = loadMany((f) => f.startsWith('roads'));
const roads = []; // {cls, flags, lanes, width, layer, speed, name, pts:[[x,y]], nodes:[ids]}
const names = ['']; const nameIdx = new Map([['', 0]]);
const nameId = (s) => { if (!s) return 0; let i = nameIdx.get(s); if (i === undefined) { i = names.length; names.push(s); nameIdx.set(s, i); } return i; };
for (const e of roadEls) {
  if (e.type !== 'way' || !e.geometry || e.geometry.length < 2) continue;
  const t = e.tags || {};
  let cls, flags = 0;
  if (t.railway === 'rail') { cls = RC.rail; flags |= 16; if (t.service) continue; }
  else if (t.railway) continue;
  else if (t.highway) {
    cls = HW[t.highway];
    if (cls === undefined) continue;
    if (t.area === 'yes') continue;
  } else continue;
  if (cls === 9) flags |= 8;
  if (t.access === 'no' || t.access === 'private') { if (cls === 7) flags |= 8; }
  if (t.motor_vehicle === 'no' && cls < 9) flags |= 8;
  let pts = toXY(e.geometry), nodes = (e.nodes || []).slice();
  if (!pts.some(([x, y]) => inWorld(x, y))) continue;
  const ow = t.oneway;
  const roundabout = t.junction === 'roundabout' || t.junction === 'circular';
  if (ow === 'yes' || ow === '1' || ow === 'true' || roundabout) flags |= 1;
  else if (ow === '-1' || ow === 'reverse') { flags |= 1; pts.reverse(); nodes.reverse(); }
  if (t.bridge && t.bridge !== 'no') flags |= 2;
  if ((t.tunnel && t.tunnel !== 'no') || t.covered === 'yes') flags |= 4;
  if (/unpaved|dirt|sand|gravel|ground|earth|compacted|mud|grass/.test(t.surface || '') || cls === 8) flags |= 32;
  let lanes = parseInt(t.lanes) || 0;
  let width = ROAD_DEF[cls][0];
  if (lanes && cls < 9) width = Math.max(3.2, lanes * 3.3 + (flags & 1 ? 0 : 0.6));
  if (t.width && parseFloat(t.width) > 1) width = Math.min(30, parseFloat(t.width));
  if (/_link/.test(t.highway || '')) width *= 0.8;
  let speed = ROAD_DEF[cls][1];
  if (t.maxspeed && parseInt(t.maxspeed) > 0) speed = Math.min(100, parseInt(t.maxspeed));
  if (flags & 1 && cls <= 3 && !lanes) width = Math.max(width * 0.6, 7); // each carriageway of a dual road
  const layer = parseInt(t.layer) || ((flags & 2) ? 1 : (flags & 4) ? -1 : 0);
  roads.push({ id: e.id, cls, flags, lanes: lanes || (cls <= 3 ? 2 : 1), width, layer, speed, name: nameId(t.name || t['name:en'] || ''), ref: t.ref || '', pts, nodes, roundabout });
}
console.log('roads kept', roads.length);

// =====================================================================
// 2. BUILDINGS
// =====================================================================
console.log('loading buildings…');
const bldEls = loadMany((f) => f.startsWith('bld') || f.startsWith('land') || f.startsWith('named') || f.startsWith('poi_'));
const BK = { house: 0, apt: 1, shop: 2, industrial: 3, temple: 4, mosque: 5, church: 6, hospital: 7, school: 8, hotel: 9, heritage: 10, stadium: 11, station: 12, military: 13, shed: 14, civic: 15, gurudwara: 16, jain: 17, bank: 18, mall: 19, hangar: 20 };
let buildings = []; // {pts, h(m), kind, col, name, id, area}
const seenB = new Set();
function bkind(t) {
  const b = t.building || '';
  const am = t.amenity || '', tr = t.tourism || '', hs = t.historic || '', sh = t.shop || '';
  const rel = t.religion || '', den = (t.denomination || '').toLowerCase();
  if (am === 'place_of_worship' || /temple|mosque|church|chapel|shrine|cathedral|synagogue|gurdwara|gurudwara/.test(b)) {
    if (rel === 'muslim' || b === 'mosque') return BK.mosque;
    if (rel === 'christian' || /church|chapel|cathedral/.test(b)) return BK.church;
    if (rel === 'sikh' || /gurdwara|gurudwara/.test(b) || den === 'sikh') return BK.gurudwara;
    if (rel === 'jain' || den === 'jain') return BK.jain;
    return BK.temple;
  }
  if (hs === 'castle' || hs === 'fort' || hs === 'palace' || hs === 'monument' || hs === 'memorial' || hs === 'city_gate' || hs === 'manor' || hs === 'ruins' || b === 'palace' || tr === 'attraction' || tr === 'museum') return BK.heritage;
  if (am === 'hospital' || am === 'clinic' || b === 'hospital' || am === 'doctors') return BK.hospital;
  if (am === 'school' || am === 'college' || am === 'university' || b === 'school' || b === 'college' || b === 'university' || b === 'kindergarten') return BK.school;
  if (am === 'bank' || b === 'bank') return BK.bank;
  if (tr === 'hotel' || tr === 'guest_house' || tr === 'hostel' || b === 'hotel') return BK.hotel;
  if (b === 'stadium' || t.leisure === 'stadium') return BK.stadium;
  if (b === 'train_station' || t.railway === 'station' || t.aeroway === 'terminal' || b === 'transportation') return BK.station;
  if (b === 'hangar') return BK.hangar;
  if (b === 'bunker' || b === 'military' || t.military) return BK.military;
  if (sh === 'mall' || b === 'mall') return BK.mall;
  if (b === 'industrial' || b === 'warehouse' || b === 'factory' || b === 'manufacture' || b === 'service' || t.man_made === 'works') return BK.industrial;
  if (b === 'apartments' || b === 'residential' || b === 'dormitory') return BK.apt;
  if (b === 'retail' || b === 'commercial' || b === 'supermarket' || b === 'kiosk' || b === 'office' || sh || am === 'restaurant' || am === 'fast_food' || am === 'cafe' || am === 'marketplace' || am === 'cinema' || am === 'theatre') return BK.shop;
  if (b === 'public' || b === 'government' || b === 'civic' || am === 'police' || am === 'fire_station' || am === 'townhall' || am === 'courthouse' || am === 'community_centre') return BK.civic;
  if (b === 'roof' || b === 'shed' || b === 'garage' || b === 'garages' || b === 'carport' || b === 'hut' || b === 'cabin' || am === 'shelter' || b === 'static_caravan') return BK.shed;
  return BK.house;
}
const isBuildingEl = (t) => t && (t.building || (t.amenity && /place_of_worship|hospital|school|college|university|police|fire_station|townhall|courthouse|bank|cinema|theatre|marketplace/.test(t.amenity) && false));
for (const e of bldEls) {
  const t = e.tags || {};
  if (!t.building || t.building === 'no') continue;
  if (e.type === 'node') continue;
  const k = e.type[0] + e.id;
  if (seenB.has(k)) continue;
  seenB.add(k);
  for (const p of polysOf(e)) {
    let r = cleanRing(p.outer);
    if (r.length < 3) continue;
    if (!r.some(([x, y]) => inWorld(x, y))) continue;
    let a = signedArea(r);
    if (Math.abs(a) < 7) continue;
    if (a < 0) { r.reverse(); a = -a; }
    const kind = bkind(t);
    let name = t.name || t['name:en'] || '';
    buildings.push({ pts: r, kind, name, id: e.id, area: a, tags: t, hh: hid(e) });
  }
}
console.log('buildings raw', buildings.length);

// =====================================================================
// 3. LAND / WATER / WALLS
// =====================================================================
console.log('loading land…');
const landEls = loadMany((f) => f.startsWith('land') || f.startsWith('water') || f.startsWith('poi_') || f.startsWith('named'));
const LT = { GROUND: 0, RESIDENTIAL: 1, COMMERCIAL: 2, INDUSTRIAL: 3, FARM: 4, GRASS: 5, FOREST: 6, SCRUB: 7, ROCK: 8, SAND: 9, WATER: 10, QUARRY: 11, MILITARY: 12, RAILLAND: 13, CEMETERY: 14, CONSTRUCTION: 15, PITCH: 16, GOLF: 17, PARKING: 18, ALLOT: 19, PLAZA: 20, CLIFF: 21, AIRFIELD: 22 };
function landType(t) {
  if (t.natural === 'water' || t.landuse === 'reservoir' || t.landuse === 'basin' || t.water) return LT.WATER;
  if (t.waterway === 'riverbank') return LT.WATER;
  if (t.landuse) {
    switch (t.landuse) {
      case 'residential': case 'garages': return LT.RESIDENTIAL;
      case 'commercial': case 'retail': case 'institutional': return LT.COMMERCIAL;
      case 'industrial': case 'depot': case 'port': return LT.INDUSTRIAL;
      case 'farmland': case 'farmyard': case 'orchard': case 'vineyard': case 'greenhouse_horticulture': case 'plant_nursery': return LT.FARM;
      case 'grass': case 'meadow': case 'village_green': case 'recreation_ground': case 'flowerbed': return LT.GRASS;
      case 'forest': return LT.FOREST;
      case 'quarry': return LT.QUARRY;
      case 'military': return LT.MILITARY;
      case 'railway': return LT.RAILLAND;
      case 'cemetery': case 'religious': return LT.CEMETERY;
      case 'construction': case 'brownfield': case 'greenfield': case 'landfill': return LT.CONSTRUCTION;
      case 'allotments': return LT.ALLOT;
      case 'scrub': return LT.SCRUB;
      default: return null;
    }
  }
  if (t.natural) {
    switch (t.natural) {
      case 'scrub': case 'heath': return LT.SCRUB;
      case 'bare_rock': case 'rock': case 'scree': case 'stone': return LT.ROCK;
      case 'cliff': return LT.CLIFF;
      case 'sand': case 'beach': return LT.SAND;
      case 'wood': case 'tree_row': return LT.FOREST;
      case 'grassland': case 'fell': return LT.GRASS;
      case 'wetland': return LT.GRASS;
      default: return null;
    }
  }
  if (t.leisure) {
    switch (t.leisure) {
      case 'park': case 'garden': case 'recreation_ground': case 'nature_reserve': case 'playground': return LT.GRASS;
      case 'pitch': case 'track': case 'stadium': case 'sports_centre': return LT.PITCH;
      case 'golf_course': return LT.GOLF;
      case 'swimming_pool': return LT.WATER;
      default: return null;
    }
  }
  if (t.amenity === 'parking' || t.amenity === 'bicycle_parking') return LT.PARKING;
  if (t.aeroway === 'aerodrome' || t.aeroway === 'runway' || t.aeroway === 'apron' || t.aeroway === 'taxiway') return LT.AIRFIELD;
  if (t.tourism === 'zoo' || t.tourism === 'camp_site') return LT.GRASS;
  if (t.amenity === 'university' || t.amenity === 'school' || t.amenity === 'college' || t.amenity === 'hospital') return LT.PLAZA;
  if (t.place === 'square' || t.highway === 'pedestrian' && t.area === 'yes') return LT.PLAZA;
  return null;
}
const ZORD = [0, 1, 2, 3, 4, 5, 6, 3, 4, 2, 9, 5, 5, 3, 3, 3, 6, 6, 3, 3, 4, 4, 2];
const lands = []; // {type, rings:[[xy]...] (outer first), area, name}
const seenL = new Set();
for (const e of landEls) {
  const t = e.tags || {};
  if (t.building && !t.landuse && !t.natural && !t.leisure) continue;
  if (e.type === 'node') continue;
  const lt = landType(t);
  if (lt === null) continue;
  const k = e.type[0] + e.id; if (seenL.has(k)) continue; seenL.add(k);
  for (const p of polysOf(e)) {
    const outer = cleanRing(p.outer, 0.6);
    if (outer.length < 3) continue;
    const a = Math.abs(signedArea(outer));
    if (a < 40) continue;
    const rings = [outer, ...p.inners.map((r) => cleanRing(r, 0.6)).filter((r) => r.length >= 3)];
    lands.push({ type: lt, rings, area: a, name: t.name || '' });
  }
}
lands.sort((a, b) => ZORD[a.type] - ZORD[b.type] || b.area - a.area);
console.log('land polygons', lands.length);

// waterways (lines) + walls
const wlines = []; // {type: 0 stream,1 canal/river,2 drain, pts}
const walls = [];  // {pts, kind: 0 city wall,1 wall,2 fence, w}
const gates = [];  // historic city gates (x,y,name)
for (const e of landEls) {
  const t = e.tags || {};
  if (e.type !== 'way' || !e.geometry) continue;
  if (t.waterway && /stream|river|canal|drain|ditch/.test(t.waterway)) {
    wlines.push({ type: t.waterway === 'drain' || t.waterway === 'ditch' ? 2 : t.waterway === 'stream' ? 0 : 1, pts: simplifyLine(toXY(e.geometry), 1.0) });
  } else if (t.barrier === 'city_wall' || t.historic === 'citywalls') {
    walls.push({ pts: simplifyLine(toXY(e.geometry), 0.6), kind: 0, w: 2.6, name: t.name || '' });
  } else if (t.barrier === 'wall' || t.barrier === 'retaining_wall') {
    walls.push({ pts: simplifyLine(toXY(e.geometry), 0.5), kind: 1, w: 0.7, name: t.name || '' });
  }
}
console.log('waterlines', wlines.length, 'walls', walls.length);

// =====================================================================
// 4. POIs
// =====================================================================
const pois = []; // {n,k,x,y,r?}
const seenP = new Set();
function poiKind(t) {
  const am = t.amenity, tr = t.tourism, hs = t.historic, sh = t.shop, le = t.leisure;
  if (am === 'hospital' || am === 'clinic') return 'hospital';
  if (am === 'police') return 'police';
  if (am === 'fire_station') return 'fire';
  if (am === 'bank') return 'bank';
  if (am === 'fuel') return 'fuel';
  if (am === 'pharmacy' || am === 'doctors' || am === 'dentist') return 'clinic';
  if (am === 'university' || am === 'college') return 'college';
  if (am === 'school') return 'school';
  if (am === 'place_of_worship') return t.religion === 'muslim' ? 'mosque' : t.religion === 'christian' ? 'church' : t.religion === 'sikh' ? 'gurudwara' : t.religion === 'jain' ? 'jain' : 'temple';
  if (am === 'marketplace') return 'market';
  if (am === 'cinema' || am === 'theatre') return 'cinema';
  if (am === 'restaurant' || am === 'fast_food' || am === 'cafe' || am === 'food_court' || am === 'ice_cream') return 'food';
  if (am === 'bar' || am === 'pub') return 'bar';
  if (am === 'bus_station') return 'bus';
  if (am === 'townhall' || am === 'courthouse' || am === 'post_office') return 'civic';
  if (am === 'atm') return 'atm';
  if (hs === 'castle' || hs === 'fort' || hs === 'palace') return 'fort';
  if (hs === 'city_gate') return 'gate';
  if (hs || tr === 'attraction' || tr === 'museum' || tr === 'viewpoint') return 'heritage';
  if (tr === 'hotel' || tr === 'guest_house' || tr === 'hostel' || tr === 'motel') return 'hotel';
  if (tr === 'zoo') return 'zoo';
  if (sh === 'mall' || sh === 'supermarket' || sh === 'department_store') return 'mall';
  if (sh) return 'shop';
  if (le === 'stadium' || le === 'sports_centre') return 'stadium';
  if (le === 'park' || le === 'garden') return 'park';
  if (le === 'golf_course') return 'golf';
  if (t.railway === 'station' || t.railway === 'halt') return 'station';
  if (t.aeroway === 'aerodrome' || t.aeroway === 'terminal') return 'airport';
  if (t.highway === 'bus_stop') return 'busstop';
  if (t.highway === 'traffic_signals') return 'signal';
  if (t.place) return 'place:' + t.place;
  if (t.man_made) return 'manmade';
  if (t.military || t.landuse === 'military') return 'military';
  return null;
}
for (const e of loadMany((f) => f.startsWith('named') || f.startsWith('poi_') || f.startsWith('land') || f.startsWith('bld'))) {
  const t = e.tags || {};
  const k = poiKind(t);
  if (!k) continue;
  if (e.type === 'way' && e.tags && !t.name && !/fuel|police|fire|bank|hospital|atm|signal/.test(k)) continue;
  if (k === 'busstop' && !t.name) continue;
  let lat, lon;
  if (e.type === 'node') { lat = e.lat; lon = e.lon; }
  else if (e.center) { lat = e.center.lat; lon = e.center.lon; }
  else if (e.bounds) { lat = (e.bounds.minlat + e.bounds.maxlat) / 2; lon = (e.bounds.minlon + e.bounds.maxlon) / 2; }
  else if (e.geometry) { const g = e.geometry; lat = g.reduce((s, p) => s + p.lat, 0) / g.length; lon = g.reduce((s, p) => s + p.lon, 0) / g.length; }
  else continue;
  const x = X(lon), y = Y(lat);
  if (!inWorld(x, y)) continue;
  const n = t.name || t['name:en'] || '';
  const key = k + '|' + n + '|' + Math.round(x / 8) + '|' + Math.round(y / 8);
  if (seenP.has(key)) continue; seenP.add(key);
  pois.push({ n, k, x: +x.toFixed(1), y: +y.toFixed(1), id: e.id, rel: t.religion || '' });
}
console.log('pois', pois.length, [...new Set(pois.map((p) => p.k))].map((k) => k + ':' + pois.filter((p) => p.k === k).length).join(' '));

// curated landmarks (lat/lon) — overrides / supplements; snap to OSM positions by name when found
const landmarks = [];
for (const L of LANDMARKS) {
  let x = X(L.lon), y = Y(L.lat);
  if (L.osm) { const m = pois.find((p) => p.n && p.n.toLowerCase().includes(L.osm.toLowerCase())); if (m) { x = m.x; y = m.y; } }
  if (!inWorld(x, y)) continue;
  landmarks.push({ id: L.id, n: L.n, k: L.k, x: +x.toFixed(1), y: +y.toFixed(1), r: L.r || 30, d: L.d || '' });
}

// =====================================================================
// 5. Old-city polygon (blue zone), from the real city wall
// =====================================================================
let oldCity = [];
{
  const cw = walls.filter((w) => w.kind === 0).flatMap((w) => w.pts);
  const gx = pois.filter((p) => p.k === 'gate').map((p) => [p.x, p.y]);
  const lg = landmarks.filter((l) => l.k === 'gate' || l.id === 'junction').map((l) => [l.x, l.y]);
  const pts = cw.concat(gx, lg).filter(([x, y]) => Math.hypot(x - X(73.0225), y - Y(26.2965)) < 4200);
  if (pts.length > 10) {
    const hull = convexHull(pts);
    const cx = hull.reduce((s, p) => s + p[0], 0) / hull.length, cy = hull.reduce((s, p) => s + p[1], 0) / hull.length;
    oldCity = hull.map(([x, y]) => { const d = Math.hypot(x - cx, y - cy) || 1; return [x + ((x - cx) / d) * 130, y + ((y - cy) / d) * 130]; });
  }
  if (oldCity.length < 5) { const cx = X(73.0225), cy = Y(26.2965); oldCity = []; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; oldCity.push([cx + Math.cos(a) * 1700, cy + Math.sin(a) * 1500]); } }
  console.log('old city hull', oldCity.length, 'area km2', (Math.abs(signedArea(oldCity)) / 1e6).toFixed(2));
}

// =====================================================================
// 5b. Real building outlines: Microsoft GlobalMLBuildingFootprints (ODbL, derived from satellite imagery) fill everything OSM
//     has not mapped. OSM wins wherever it already has a building (it carries names/types); OSM "campus slabs" (one giant
//     polygon for a whole hospital / college) are replaced by the individual real buildings inside them.
// =====================================================================
const msStats = { lines: 0, inBox: 0, lowConf: 0, tiny: 0, dupOsm: 0, added: 0, slabsReplaced: 0, slabsKept: 0 };
{
  const MS_FILE = path.join(BC, 'ms', 'jodhpur-buildings.csv.gz');
  if (fs.existsSync(MS_FILE) && !process.env.NO_MS) {
    console.log('loading Microsoft footprints…');
    const buf = zlib.gunzipSync(fs.readFileSync(MS_FILE));
    const og = new Grid(64);
    buildings.forEach((b, i) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of b.pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } b.bb = [x0, y0, x1, y1]; og.addBox(i, x0, y0, x1, y1); });
    const lg = new Grid(256); lands.forEach((l, i) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of l.rings[0]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } l.bb = [x0, y0, x1, y1]; lg.addBox(i, x0, y0, x1, y1); });
    const landAt = (x, y) => { let t = -1; for (const li of lg.query(x, y, x, y)) { const l = lands[li]; if (x < l.bb[0] || x > l.bb[2] || y < l.bb[1] || y > l.bb[3]) continue; let ins = pointInPoly(x, y, l.rings[0]); for (let k = 1; k < l.rings.length; k++) if (pointInPoly(x, y, l.rings[k])) ins = !ins; if (ins && (t < 0 || l.type === LT.INDUSTRIAL || l.type === LT.COMMERCIAL || l.type === LT.MILITARY)) t = l.type; } return t; };
    const SLAB_KINDS = new Set([BK.hospital, BK.school, BK.civic, BK.house, BK.shop, BK.apt]);
    const isSlab = (b) => b.area > 7000 && b.pts.length <= 40 && SLAB_KINDS.has(b.kind) && !/stadium|palace|fort|pol\b|bhawan|gate/i.test(b.name || '');
    const slabHits = new Map(); const fresh = [];
    const samples = (pts, cx, cy) => { const out = [[cx, cy]]; for (const [x, y] of pts.slice(0, 10)) out.push([cx + (x - cx) * 0.7, cy + (y - cy) * 0.7]); return out; };
    let p0 = 0; const len = buf.length;
    while (p0 < len) {
      let p1 = buf.indexOf(10, p0); if (p1 < 0) p1 = len;
      if (p1 - p0 > 40) {
        msStats.lines++;
        const line = buf.toString('utf8', p0, p1);
        // cheap reject before JSON.parse: first vertex must be inside the box
        const m = /\[\[\[(-?[\d.]+), (-?[\d.]+)\]/.exec(line);
        if (m) {
          const lon0 = +m[1], lat0 = +m[2];
          if (lon0 > LON_W - 0.001 && lon0 < LON_E + 0.001 && lat0 > LAT_S - 0.001 && lat0 < LAT_N + 0.001) {
            let f = null; try { f = JSON.parse(line); } catch (e) { f = null; }
            if (f && f.geometry && f.geometry.type === 'Polygon') {
              const conf = f.properties && f.properties.confidence !== undefined ? f.properties.confidence : 1;
              const ring = f.geometry.coordinates[0].map(([lo, la]) => [X(lo), Y(la)]);
              let r = cleanRing(ring, 0.3);
              if (r.length >= 3 && r.some(([x, y]) => inWorld(x, y))) {
                msStats.inBox++;
                let a = signedArea(r); if (a < 0) { r.reverse(); a = -a; }
                if (conf < 0.62) msStats.lowConf++;
                else if (a < 12) msStats.tiny++;
                else {
                  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, cx = 0, cy = 0; for (const [x, y] of r) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; cx += x; cy += y; } cx /= r.length; cy /= r.length;
                  const sm = samples(r, cx, cy);
                  let owner = -1, slab = -1;
                  for (const oi of og.query(x0, y0, x1, y1)) {
                    const o = buildings[oi]; if (!o || o.bb[2] < x0 || o.bb[0] > x1 || o.bb[3] < y0 || o.bb[1] > y1) continue;
                    let n = 0; for (const [sx, sy] of sm) if (pointInPoly(sx, sy, o.pts)) n++;
                    const ocx = (o.bb[0] + o.bb[2]) / 2, ocy = (o.bb[1] + o.bb[3]) / 2;
                    if (n >= 2 || (n >= 1 && pointInPoly(ocx, ocy, r)) || (o.area < a * 0.8 && pointInPoly(ocx, ocy, r))) { if (isSlab(o)) slab = oi; else { owner = oi; break; } }
                  }
                  if (owner >= 0) msStats.dupOsm++;
                  else {
                    const nb = { pts: r, kind: BK.house, name: '', id: 7e9 + fresh.length, area: a, tags: {}, hh: hash32(Math.floor(cx * 7) ^ Math.floor(cy * 13)), ms: true, bb: [x0, y0, x1, y1] };
                    const h = f.properties && f.properties.height > 0 ? f.properties.height : 0; if (h > 0) nb.tags = { height: String(h) };
                    if (slab >= 0) { let arr = slabHits.get(slab); if (!arr) slabHits.set(slab, (arr = [])); arr.push(nb); }
                    else fresh.push(nb);
                  }
                }
              }
            }
          }
        }
      }
      p0 = p1 + 1;
    }
    // campus slabs: swap for the real buildings inside when there are enough of them
    const drop = new Set();
    buildings.forEach((b, i) => { if (isSlab(b) && !slabHits.has(i)) console.log('  campus slab with NO footprint hits:', b.name || '(unnamed)', Math.round(b.area), 'm2 at', Math.round(b.bb[0]), Math.round(b.bb[1])); });
    for (const [si, hits] of slabHits) {
      const slab = buildings[si];
      const hitArea = hits.reduce((q, h) => q + h.area, 0);
      if (hits.length >= 3 || hitArea >= 0.35 * slab.area) {
        drop.add(si); msStats.slabsReplaced++;
        hits.sort((p, q) => q.area - p.area);
        hits.forEach((h, k) => { if (slab.kind === BK.hospital || slab.kind === BK.school || slab.kind === BK.civic) h.kind = slab.kind; if (k === 0) h.name = slab.name || ''; fresh.push(h); });
        console.log('  campus slab replaced:', slab.name || '(unnamed)', Math.round(slab.area), 'm2 ->', hits.length, 'buildings');
      } else { msStats.slabsKept++; console.log('  campus slab KEPT:', slab.name || '(unnamed)', Math.round(slab.area), 'm2, kind', slab.kind, 'at', Math.round(slab.bb[0]), Math.round(slab.bb[1]), 'hits', hits.length, 'hit area', Math.round(hits.reduce((q, h) => q + h.area, 0))); }
    }
    // classify by land use around the building
    for (const b of fresh) {
      const cx = (b.bb[0] + b.bb[2]) / 2, cy = (b.bb[1] + b.bb[3]) / 2, t = landAt(cx, cy);
      if (b.kind !== BK.house) continue;
      if (t === LT.INDUSTRIAL && b.area > 90) b.kind = BK.industrial;
      else if (t === LT.COMMERCIAL && b.area > 60) b.kind = BK.shop;
      else if (t === LT.MILITARY) b.kind = BK.military;
      else if (b.area > 700 && (t === LT.RESIDENTIAL || t < 0)) b.kind = BK.apt;
    }
    buildings = buildings.filter((_, i) => !drop.has(i));
    for (const b of fresh) buildings.push(b);
    msStats.added = fresh.length;
    console.log('Microsoft footprints:', JSON.stringify(msStats), '→ buildings now', buildings.length);
  } else console.log('no Microsoft footprint file — keeping OSM + procedural infill');
}

// =====================================================================
// 6. Spatial grid for buildings -> cull on road + road clearance
// =====================================================================
const bGrid = new Grid(64);
buildings.forEach((b, i) => {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of b.pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  b.bb = [x0, y0, x1, y1];
  bGrid.addBox(i, x0, y0, x1, y1);
});
function polyEdgeDist(x, y, r) {
  let d = 1e9;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const q = distPtSeg(x, y, r[j][0], r[j][1], r[i][0], r[i][1]); if (q < d) d = q; }
  return d;
}
const dead = new Uint8Array(buildings.length);
let culled = 0;
for (const rd of roads) {
  if (rd.cls >= 8) continue;               // only real drivable roads carve buildings
  if (rd.flags & (2 | 4)) continue;        // bridges / tunnels do not touch the ground
  for (let i = 0; i < rd.pts.length - 1; i++) {
    const [ax, ay] = rd.pts[i], [bx, by] = rd.pts[i + 1];
    const cand = bGrid.query(Math.min(ax, bx) - 1, Math.min(ay, by) - 1, Math.max(ax, bx) + 1, Math.max(ay, by) + 1);
    for (const bi of cand) {
      if (dead[bi]) continue;
      const b = buildings[bi];
      const bb = b.bb;
      if (Math.max(ax, bx) < bb[0] || Math.min(ax, bx) > bb[2] || Math.max(ay, by) < bb[1] || Math.min(ay, by) > bb[3]) continue;
      if (b.kind === BK.heritage && b.area > 800 && rd.cls > 4) continue;
      let hit = false;
      if (pointInPoly(ax, ay, b.pts) || pointInPoly(bx, by, b.pts)) hit = true;
      else for (let k = 0, m = b.pts.length - 1; k < b.pts.length; m = k++) if (segSegIntersect(ax, ay, bx, by, b.pts[m][0], b.pts[m][1], b.pts[k][0], b.pts[k][1])) { hit = true; break; }
      if (hit) { dead[bi] = 1; culled++; }
    }
  }
}
console.log('buildings culled on roads', culled, '(' + ((culled / buildings.length) * 100).toFixed(1) + '%)');

// clearance-based width for narrow lanes
const MINW = [9, 9, 8, 7, 6, 4.6, 3.4, 3.0, 3.0, 1.6, 3];
for (const rd of roads) {
  if (rd.cls >= 9) continue;
  const samples = [];
  let acc = 0;
  for (let i = 0; i < rd.pts.length - 1; i++) {
    const [ax, ay] = rd.pts[i], [bx, by] = rd.pts[i + 1];
    const L = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.ceil(L / 10));
    for (let s = 0; s < n; s++) samples.push([ax + ((bx - ax) * s) / n, ay + ((by - ay) * s) / n]);
  }
  samples.push(rd.pts[rd.pts.length - 1]);
  const R = rd.width / 2 + 2.5;
  const cl = [];
  for (const [x, y] of samples) {
    let d = 1e9;
    for (const bi of bGrid.query(x - R, y - R, x + R, y + R)) {
      if (dead[bi]) continue;
      const q = polyEdgeDist(x, y, buildings[bi].pts);
      if (q < d) d = q;
    }
    cl.push(d);
  }
  cl.sort((a, b) => a - b);
  const c = cl[Math.floor(cl.length * 0.2)];
  if (c < rd.width / 2 + 0.3) rd.width = Math.max(MINW[rd.cls], Math.min(rd.width, 2 * c - 0.3));
  if (rd.flags & 1 && rd.cls <= 3) rd.width = Math.max(rd.width, 6);
  rd.width = Math.round(rd.width * 10) / 10;
  if (rd.width < 4.2 && rd.cls < 8) rd.flags |= 64; // narrow lane: small vehicles only
}
buildings = buildings.filter((_, i) => !dead[i]);

// ---- carve gaps in walls where drivable roads pass through (gates, openings) ----
{
  const rg = new Grid(64);
  roads.forEach((r, ri) => { if (r.cls > 7 || (r.flags & (2 | 4 | 8))) return; for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1]; rg.addBox(ri * 4096 + i, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])); } });
  const out = []; let cuts = 0;
  for (const w of walls) {
    let cur = [w.pts[0]];
    for (let i = 0; i < w.pts.length - 1; i++) {
      const a = w.pts[i], b = w.pts[i + 1];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
      const cand = rg.query(Math.min(a[0], b[0]) - 1, Math.min(a[1], b[1]) - 1, Math.max(a[0], b[0]) + 1, Math.max(a[1], b[1]) + 1);
      const gaps = [];
      for (const id of cand) {
        const ri = Math.floor(id / 4096), k = id % 4096, r = roads[ri], c = r.pts[k], d = r.pts[k + 1];
        const den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
        if (Math.abs(den) < 1e-9) continue;
        const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den;
        const u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den;
        if (t < 0 || t > 1 || u < 0 || u > 1) continue;
        const half = r.width / 2 + w.w / 2 + 1.2;
        gaps.push([t * L - half, t * L + half]);
      }
      if (!gaps.length) { cur.push(b); continue; }
      gaps.sort((p, q) => p[0] - q[0]);
      let pos = 0;
      for (const [g0, g1] of gaps) {
        if (g0 > pos + 0.3) { cur.push([a[0] + ux * g0, a[1] + uy * g0]); }
        if (cur.length > 1) out.push({ ...w, pts: cur });
        cur = [];
        pos = Math.max(pos, g1); cuts++;
        if (g1 < L) cur = [[a[0] + ux * Math.min(L, g1), a[1] + uy * Math.min(L, g1)]];
      }
      if (cur.length) cur.push(b);
      else cur = [b];
    }
    if (cur.length > 1) out.push({ ...w, pts: cur });
  }
  walls.length = 0; walls.push(...out);
  console.log('wall gaps cut', cuts, 'wall pieces', walls.length);
}

// =====================================================================
// 6a. Hero landmarks: OSM has the outline of Mehrangarh, Jaswant Thada, Raika Bagh ... but not their buildings. Build them from the real outlines.
// =====================================================================
if (process.env.HERO) {
  const best = new Map();
  for (const f of fs.readdirSync(OSM)) { if (!f.endsWith('.json') || f === 'dem.json') continue; const j = loadJson(f); if (!j) continue; for (const e of j.elements || []) { const k = e.type[0] + e.id; const o = best.get(k); if (!o || (!o.geometry && e.geometry)) best.set(k, e); } }
  const outline = (id) => { const e = best.get('w' + id); return e && e.geometry ? cleanRing(toXY(e.geometry), 0.8) : null; };
  const hrng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  // road index for gaps
  const hrg = new Grid(32);
  roads.forEach((r, ri) => { if (r.cls > 8 || (r.flags & (2 | 4))) return; for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b2 = r.pts[i + 1]; hrg.addBox(ri * 4096 + i, Math.min(a[0], b2[0]) - 1, Math.min(a[1], b2[1]) - 1, Math.max(a[0], b2[0]) + 1, Math.max(a[1], b2[1]) + 1); } });
  const roadDist = (x, y, m) => { let d = 1e9; for (const id of hrg.query(x - m, y - m, x + m, y + m)) { const ri = Math.floor(id / 4096), k = id % 4096, r = roads[ri]; const q = distPtSeg(x, y, r.pts[k][0], r.pts[k][1], r.pts[k + 1][0], r.pts[k + 1][1]) - r.width / 2; if (q < d) d = q; } return d; };
  const hbg = new Grid(48); buildings.forEach((b, i) => hbg.addBox(i, b.bb[0], b.bb[1], b.bb[2], b.bb[3]));
  const inBld = (x, y) => { for (const bi of hbg.query(x, y, x, y)) { const b = buildings[bi]; if (x < b.bb[0] || x > b.bb[2] || y < b.bb[1] || y > b.bb[3]) continue; if (pointInPoly(x, y, b.pts)) return true; } return false; };
  let heroCount = 0;
  const addB = (pts, h, name, kind, cols) => {
    pts = cleanRing(pts, 0.05); if (pts.length < 3) return null; if (signedArea(pts) < 0) pts.reverse();
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const b = { pts, kind: kind === undefined ? BK.heritage : kind, name: name || '', id: 8e9 + heroCount, area: Math.abs(signedArea(pts)), tags: { height: String(h) }, hh: hash32(heroCount * 7919 + 13), hero: true, fixedCol: cols, bb: [x0, y0, x1, y1] };
    buildings.push(b); hbg.addBox(buildings.length - 1, x0, y0, x1, y1); heroCount++; return b;
  };
  const rect = (cx, cy, w, d, ang) => { const c = Math.cos(ang), s = Math.sin(ang); return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([u, v]) => [cx + u * c - v * s, cy + u * s + v * c]); };
  const oct = (cx, cy, r) => { const o = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return o; };

  // ---------- Mehrangarh Fort ----------
  {
    let ring = outline(31725311);
    if (ring && ring.length > 8) {
      ring = simplifyLine(ring, 1.6);
      const n = ring.length; const rng = hrng(777); console.log('Mehrangarh ring pts', n);
      let cx = 0, cy = 0; for (const [x, y] of ring) { cx += x; cy += y; } cx /= n; cy /= n;
      // dominant direction for the palaces = direction of the longest wall
      let longest = 0, dom = 0; for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > longest) { longest = L; dom = Math.atan2(b[1] - a[1], b[0] - a[0]); } }
      // fort floor (sandstone plaza)
      lands.push({ type: LT.PLAZA, rings: [ring.concat([ring[0]])], area: Math.abs(signedArea(ring)), name: 'Mehrangarh Fort' });
      // perimeter walls with gaps where a road enters
      let walled = 0, gapped = 0, sinceBastion = 0;
      for (let i = 0; i < n; i++) {
        const a = ring[i], b = ring[(i + 1) % n]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1.2) continue;
        const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, nx = -uy, ny = ux; const T = 4.4;
        // split into pieces of <=24 m, testing each piece against roads
        const pieces = Math.max(1, Math.ceil(L / 24));
        for (let p = 0; p < pieces; p++) {
          const t0 = (p / pieces) * L, t1 = ((p + 1) / pieces) * L; const mx = a[0] + ux * ((t0 + t1) / 2), my = a[1] + uy * ((t0 + t1) / 2);
          if (roadDist(mx, my, 14) < 4.5 || roadDist(a[0] + ux * t0, a[1] + uy * t0, 14) < 2.5 || roadDist(a[0] + ux * t1, a[1] + uy * t1, 14) < 2.5) { gapped++; continue; }
          const p0 = [a[0] + ux * t0, a[1] + uy * t0], p1 = [a[0] + ux * t1, a[1] + uy * t1];
          addB([[p0[0] + nx * T / 2, p0[1] + ny * T / 2], [p1[0] + nx * T / 2, p1[1] + ny * T / 2], [p1[0] - nx * T / 2, p1[1] - ny * T / 2], [p0[0] - nx * T / 2, p0[1] - ny * T / 2]], 19 + rng() * 5, 'Mehrangarh rampart', BK.heritage); walled++;
        }
        sinceBastion += L; const turn = (() => { const pr = ring[(i + n - 1) % n]; const a1 = Math.atan2(a[1] - pr[1], a[0] - pr[0]), a2 = Math.atan2(b[1] - a[1], b[0] - a[0]); let d = a2 - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d); })();
        if ((turn > 0.5 || sinceBastion > 70) && roadDist(a[0], a[1], 16) > 6) { addB(oct(a[0], a[1], 5.8 + rng() * 1.6), 27 + rng() * 5, 'Mehrangarh bastion', BK.heritage); sinceBastion = 0; }
      }
      // palaces and courts inside
      const names = ['Moti Mahal', 'Phool Mahal', 'Sheesh Mahal', 'Zenana Mahal', 'Takhat Vilas', 'Daulat Khana', 'Sileh Khana', 'Jhanki Mahal', 'Dipak Mahal', 'Sringar Chowki'];
      let placed = 0; const spots = [];
      const bbx = ring.reduce((m, p) => Math.min(m, p[0]), 1e9), bby = ring.reduce((m, p) => Math.min(m, p[1]), 1e9), bbx2 = ring.reduce((m, p) => Math.max(m, p[0]), -1e9), bby2 = ring.reduce((m, p) => Math.max(m, p[1]), -1e9);
      for (let gy = bby + 14; gy < bby2; gy += 30) for (let gx = bbx + 14; gx < bbx2; gx += 30) {
        const x = gx + (rng() - 0.5) * 12, y = gy + (rng() - 0.5) * 12; if (!pointInPoly(x, y, ring)) continue;
        let near = 1e9; for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; near = Math.min(near, distPtSeg(x, y, a[0], a[1], b[0], b[1])); }
        if (near < 16) continue; if (rng() < 0.28) continue;
        const w = 17 + rng() * 22, d = 13 + rng() * 14, ang = dom + (rng() < 0.5 ? 0 : Math.PI / 2) * (rng() < 0.2 ? 1 : 0) + (rng() - 0.5) * 0.08;
        const pts = rect(x, y, w, d, ang);
        let bad = false; for (const [px, py] of pts.concat([[x, y]])) { if (!pointInPoly(px, py, ring) || roadDist(px, py, 12) < 2.2 || inBld(px, py)) { bad = true; break; } } if (bad) continue;
        if (spots.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < 22)) continue;
        spots.push([x, y]); const h = 11 + rng() * 11 + (placed < 4 ? 4 : 0);
        addB(pts, h, placed < names.length ? names[placed] : 'Mehrangarh palace block', BK.heritage); placed++;
      }
      // a few chhatris on the highest terraces
      for (let k = 0; k < 7 && spots.length; k++) { const s2 = spots[Math.floor(rng() * spots.length)]; const x = s2[0] + (rng() - 0.5) * 18, y = s2[1] + (rng() - 0.5) * 18; if (pointInPoly(x, y, ring) && !inBld(x, y)) addB(oct(x, y, 2.4), 16 + rng() * 4, 'Chhatri', BK.heritage); }
      console.log('Mehrangarh: wall pieces', walled, 'gaps', gapped, 'palace blocks', placed);
    } else console.log('Mehrangarh outline missing');
  }

  // ---------- Jaswant Thada (white marble cenotaph) ----------
  {
    let ring = outline(373401671);
    if (!ring) { const c = [X(73.0253), Y(26.3044)]; ring = rect(c[0], c[1], 40, 52, -0.3); }
    let cx = 0, cy = 0; for (const [x, y] of ring) { cx += x; cy += y; } cx /= ring.length; cy /= ring.length;
    let longest = 0, dom = 0; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > longest) { longest = L; dom = Math.atan2(b[1] - a[1], b[0] - a[0]); } }
    // garden around the monument
    lands.push({ type: LT.GRASS, rings: [rect(cx, cy, 92, 100, dom)], area: 9200, name: 'Jaswant Thada gardens' });
    lands.push({ type: LT.PLAZA, rings: [rect(cx, cy, 62, 62, dom)], area: 3800, name: '' });
    const marble = 64; // colour flag: white marble
    addB(rect(cx, cy, 40, 40, dom), 3.2, 'Jaswant Thada', BK.heritage, marble);
    addB(rect(cx, cy, 24, 24, dom), 13, 'Jaswant Thada', BK.heritage, marble);
    for (const [u, v] of [[-17, -17], [17, -17], [17, 17], [-17, 17]]) { const c = Math.cos(dom), s = Math.sin(dom); addB(oct(cx + u * c - v * s, cy + u * s + v * c, 2.6), 9.5, 'Jaswant Thada chhatri', BK.heritage, marble); }
    for (const [u, v] of [[0, -17], [17, 0], [0, 17], [-17, 0]]) { const c = Math.cos(dom), s = Math.sin(dom); addB(oct(cx + u * c - v * s, cy + u * s + v * c, 2.0), 8.0, 'Jaswant Thada chhatri', BK.heritage, marble); }
    console.log('Jaswant Thada built at', Math.round(cx), Math.round(cy));
  }
  console.log('hero buildings added', heroCount);
}

// =====================================================================
// 6b. Procedural infill: OSM's building coverage is patchy in Jodhpur's newer colonies. Where the street network is dense
//     but footprints are missing, add plausible row-houses along the lanes so the districts do not look empty.
// =====================================================================
if (!msStats.added || process.env.INFILL) {
  const bg = new Grid(48);
  buildings.forEach((b, i) => { bg.addBox(i, b.bb[0], b.bb[1], b.bb[2], b.bb[3]); });
  const DC2 = 50, DW2 = Math.ceil(WORLD_W / DC2), DH2 = Math.ceil(WORLD_H / DC2);
  const cov = new Float32Array(DW2 * DH2), roadLen = new Float32Array(DW2 * DH2);
  for (const b of buildings) { const cx = Math.floor(((b.bb[0] + b.bb[2]) / 2) / DC2), cy = Math.floor(((b.bb[1] + b.bb[3]) / 2) / DC2); if (cx >= 0 && cy >= 0 && cx < DW2 && cy < DH2) cov[cy * DW2 + cx] += b.area; }
  for (const r of roads) { if (r.cls > 7) continue; for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b2 = r.pts[i + 1]; const cx = Math.floor(((a[0] + b2[0]) / 2) / DC2), cy = Math.floor(((a[1] + b2[1]) / 2) / DC2); if (cx >= 0 && cy >= 0 && cx < DW2 && cy < DH2) roadLen[cy * DW2 + cx] += Math.hypot(b2[0] - a[0], b2[1] - a[1]); } }
  const cellAvg = (arr, x, y) => { const cx = Math.floor(x / DC2), cy = Math.floor(y / DC2); let s = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = cx + dx, yy = cy + dy; if (xx >= 0 && yy >= 0 && xx < DW2 && yy < DH2) { s += arr[yy * DW2 + xx]; n++; } } return n ? s / n : 0; };
  // road segment grid
  const rg = new Grid(32);
  roads.forEach((r, ri) => { if (r.cls > 8 || (r.flags & 4)) return; for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b2 = r.pts[i + 1]; rg.addBox(ri * 4096 + i, Math.min(a[0], b2[0]) - 1, Math.min(a[1], b2[1]) - 1, Math.max(a[0], b2[0]) + 1, Math.max(a[1], b2[1]) + 1); } });
  // land grid for exclusion zones
  const lgrid = new Grid(256); lands.forEach((l, i) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of l.rings[0]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } l.bb = [x0, y0, x1, y1]; lgrid.addBox(i, x0, y0, x1, y1); });
  const EXCL = new Set([LT.WATER, LT.ROCK, LT.CLIFF, LT.QUARRY, LT.GRASS, LT.FOREST, LT.CEMETERY, LT.PITCH, LT.GOLF, LT.MILITARY, LT.AIRFIELD, LT.FARM, LT.RAILLAND, LT.PARKING, LT.ALLOT]);
  const excluded = (x, y) => { for (const li of lgrid.query(x, y, x, y)) { const l = lands[li]; if (!EXCL.has(l.type)) continue; if (x < l.bb[0] || x > l.bb[2] || y < l.bb[1] || y > l.bb[3]) continue; let ins = pointInPoly(x, y, l.rings[0]); for (let k = 1; k < l.rings.length; k++) if (pointInPoly(x, y, l.rings[k])) ins = !ins; if (ins) return true; } return false; };
  const insideAny = (x, y) => { for (const bi of bg.query(x, y, x, y)) { const b = buildings[bi]; if (x < b.bb[0] || x > b.bb[2] || y < b.bb[1] || y > b.bb[3]) continue; if (pointInPoly(x, y, b.pts)) return true; } return false; };
  const roadNear = (x, y, m) => { for (const id of rg.query(x - m, y - m, x + m, y + m)) { const ri = Math.floor(id / 4096), k = id % 4096, r = roads[ri]; const q = distPtSeg(x, y, r.pts[k][0], r.pts[k][1], r.pts[k + 1][0], r.pts[k + 1][1]); if (q < r.width / 2 + m) return true; } return false; };
  let made = 0; let irng = 987654321; const rr = () => { irng = (irng * 1664525 + 1013904223) >>> 0; return irng / 4294967296; };
  for (const r of roads) {
    if (r.cls < 5 || r.cls > 7 || (r.flags & (2 | 4 | 8 | 16))) continue;
    if (r.width < 3.2) continue;
    // total length
    for (const side of [-1, 1]) {
      let carry = rr() * 6;
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [ax, ay] = r.pts[i], [bx, by] = r.pts[i + 1]; const L = Math.hypot(bx - ax, by - ay); if (L < 1) continue; const ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy * side, ny = ux * side;
        let s = carry;
        while (s < L) {
          const lw = 6.5 + rr() * 5.5, dp = 7 + rr() * 8; const along = s + lw / 2; if (along > L) { carry = s - L; break; }
          s += lw;
          const cx = ax + ux * along + nx * (r.width / 2 + 0.9 + dp / 2), cy = ay + uy * along + ny * (r.width / 2 + 0.9 + dp / 2);
          if (cx < 8 || cy < 8 || cx > WORLD_W - 8 || cy > WORLD_H - 8) continue;
          if (cellAvg(cov, cx, cy) / (DC2 * DC2) > 0.11) continue;      // already well covered by OSM
          if (cellAvg(roadLen, cx, cy) < 70) continue;                    // not an urban lane network
          if (rr() > 0.8) continue;                                       // gaps / courtyards / plots
          if (excluded(cx, cy)) continue;
          const hw = lw / 2 - 0.15, hd = dp / 2;
          const corners = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([u, v]) => [cx + ux * u + nx * v, cy + uy * u + ny * v]);
          let bad = false;
          for (const [x, y] of corners.concat([[cx, cy]])) { if (insideAny(x, y) || roadNear(x, y, 0.5)) { bad = true; break; } }
          if (bad) continue;
          // an existing polygon vertex inside the new rectangle?
          const bq = bg.query(cx - dp - lw, cy - dp - lw, cx + dp + lw, cy + dp + lw);
          for (const bi of bq) { for (const q of buildings[bi].pts) { const dx = q[0] - cx, dy = q[1] - cy; const u = dx * ux + dy * uy, v = dx * nx + dy * ny; if (Math.abs(u) < hw && Math.abs(v) < hd) { bad = true; break; } } if (bad) break; }
          if (bad) continue;
          const area = (hw * 2) * (hd * 2); const pts = corners; const k = cx * 31 + cy;
          // orientation: positive signed area
          if (signedArea(pts) < 0) pts.reverse();
          const b = { pts, kind: BK.house, name: '', id: 9e9 + made, area, tags: {}, hh: hash32(Math.floor(cx * 7) ^ Math.floor(cy * 13)), infill: true };
          let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } b.bb = [x0, y0, x1, y1];
          buildings.push(b); bg.addBox(buildings.length - 1, x0, y0, x1, y1); made++;
        }
        carry = s - L;
      }
    }
  }
  console.log('infill houses generated', made);
}

// =====================================================================
// 6c. Green areas found in satellite imagery (tools/sat/veg.json: parks, lawns, wooded campuses, orchards, irrigated fields).
//     OSM maps only a fraction of them. Skipped where OSM already has green/water/etc., or where buildings dominate.
// =====================================================================
const vegStats = { read: 0, kept: 0, farm: 0, grass: 0, forest: 0, skipLand: 0, skipBld: 0 };
{
  const VEG = path.join(__dir, 'no-esri-layer');
  if (fs.existsSync(VEG) && !process.env.NO_VEG) {
    const veg = JSON.parse(fs.readFileSync(VEG, 'utf8'));
    const lg = new Grid(256); lands.forEach((l, i) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of l.rings[0]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } l.bb = [x0, y0, x1, y1]; lg.addBox(i, x0, y0, x1, y1); });
    const SKIP = new Set([LT.WATER, LT.ROCK, LT.CLIFF, LT.QUARRY, LT.AIRFIELD, LT.RAILLAND, LT.CEMETERY, LT.GOLF, LT.PITCH, LT.GRASS, LT.FOREST, LT.FARM, LT.ALLOT]);
    const landHit = (x, y) => { for (const li of lg.query(x, y, x, y)) { const l = lands[li]; if (x < l.bb[0] || x > l.bb[2] || y < l.bb[1] || y > l.bb[3]) continue; if (!(SKIP.has(l.type) || (l.type === LT.PLAZA && /Mehrangarh|Jaswant/.test(l.name || '')))) continue; let ins = pointInPoly(x, y, l.rings[0]); for (let k = 1; k < l.rings.length; k++) if (pointInPoly(x, y, l.rings[k])) ins = !ins; if (ins) return true; } return false; };
    const vbg = new Grid(48); buildings.forEach((b, i) => { vbg.addBox(i, b.bb[0], b.bb[1], b.bb[2], b.bb[3]); });
    const vrg = new Grid(96); roads.forEach((r, ri) => { if (r.cls > 7 || (r.flags & (2 | 4 | 16))) return; for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b2 = r.pts[i + 1]; vrg.addBox(ri * 4096 + i, Math.min(a[0], b2[0]), Math.min(a[1], b2[1]), Math.max(a[0], b2[0]), Math.max(a[1], b2[1])); } });
    for (const v of veg) {
      vegStats.read++;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, cx = 0, cy = 0; for (const [x, y] of v.pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; cx += x; cy += y; } cx /= v.pts.length; cy /= v.pts.length;
      if (x1 < 0 || y1 < 0 || x0 > WORLD_W || y0 > WORLD_H) continue;
      // a representative inside point (the centroid of a concave blob can fall outside it)
      let ix = cx, iy = cy; if (!pointInPoly(ix, iy, v.pts)) { let found = false; for (let k = 0; k < v.pts.length && !found; k++) { const a = v.pts[k], b = v.pts[(k + 2) % v.pts.length]; const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (pointInPoly(mx, my, v.pts)) { ix = mx; iy = my; found = true; } } if (!found) continue; }
      if (landHit(ix, iy)) { vegStats.skipLand++; continue; }
      // building cover inside the blob
      let bcov = 0; for (const bi of vbg.query(x0, y0, x1, y1)) { const b = buildings[bi]; const bx = (b.bb[0] + b.bb[2]) / 2, by = (b.bb[1] + b.bb[3]) / 2; if (bx < x0 || bx > x1 || by < y0 || by > y1) continue; if (pointInPoly(bx, by, v.pts)) bcov += b.area; }
      if (bcov / v.area > 0.35) { vegStats.skipBld++; continue; }
      // urban (roads close by) -> park / woodland; remote -> field
      let rs = 0; for (const id of vrg.query(cx - 150, cy - 150, cx + 150, cy + 150)) rs++;
      const urban = rs >= 14 || bcov / v.area > 0.04;
      let type = LT.GRASS;
      if (v.t === 'forest' && v.area >= 2500) type = LT.FOREST;
      else if (!urban && v.area > 5000) type = LT.FARM;
      lands.push({ type, rings: [v.pts.concat([v.pts[0]])], area: v.area, name: '', sat: true });
      vegStats.kept++; if (type === LT.FARM) vegStats.farm++; else if (type === LT.FOREST) vegStats.forest++; else vegStats.grass++;
    }
    lands.sort((a, b) => ZORD[a.type] - ZORD[b.type] || b.area - a.area);
    console.log('satellite green areas:', JSON.stringify(vegStats), '→ land polygons', lands.length);
  } else console.log('no satellite green-area file');
}

// =====================================================================
// 6d. Shopfronts. OSM tags very few buildings as shops, but Jodhpur's arterial roads and old-city bazaar lanes are lined with
//     them. Small buildings whose wall touches such a road become shops (drawn with striped awnings in the game).
// =====================================================================
{
  const sg = new Grid(48);
  roads.forEach((r, ri) => { if (r.cls > 6 || (r.flags & (2 | 4 | 8 | 16))) return; for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b2 = r.pts[i + 1]; sg.addBox(ri * 4096 + i, Math.min(a[0], b2[0]) - 8, Math.min(a[1], b2[1]) - 8, Math.max(a[0], b2[0]) + 8, Math.max(a[1], b2[1]) + 8); } });
  let made = 0, seenShops = 0;
  for (const b of buildings) {
    if (b.kind === BK.shop) { seenShops++; continue; }
    if (b.kind !== BK.house && b.kind !== BK.apt) continue;
    if (b.hero || b.area < 30 || b.area > 700) continue;
    // nearest road (by class) fronting one of the walls
    let bestCls = 99, bestGap = 99; const pts = b.pts;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const mx = (pts[i][0] + pts[j][0]) / 2, my = (pts[i][1] + pts[j][1]) / 2; if (Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) < 3) continue;
      for (const id of sg.query(mx - 6, my - 6, mx + 6, my + 6)) { const ri = Math.floor(id / 4096), k = id % 4096, r = roads[ri]; const gap = distPtSeg(mx, my, r.pts[k][0], r.pts[k][1], r.pts[k + 1][0], r.pts[k + 1][1]) - r.width / 2; if (gap < 3.2 && r.cls < bestCls) { bestCls = r.cls; bestGap = gap; } }
    }
    if (bestCls === 99) continue;
    const old = pointInPoly(pts[0][0], pts[0][1], oldCity);
    const p = bestCls <= 3 ? 0.5 : bestCls === 4 ? 0.42 : old ? 0.46 : bestCls <= 6 ? 0.06 : 0;
    if (((b.hh >>> 5) % 1000) / 1000 < p) { b.kind = BK.shop; made++; }
  }
  console.log('shopfronts: OSM shops', seenShops, '+ road-front shops', made);
}

// =====================================================================
// 7. Heights, colours, POI↔building binding
// =====================================================================
const inOld = (x, y) => pointInPoly(x, y, oldCity);
const bGrid2 = new Grid(64);
buildings.forEach((b, i) => bGrid2.addBox(i, b.bb[0], b.bb[1], b.bb[2], b.bb[3]));
for (const p of pois) {
  if (p.k.startsWith('place:') || p.k === 'signal' || p.k === 'busstop' || p.k === 'atm') continue;
  for (const bi of bGrid2.query(p.x, p.y, p.x, p.y)) {
    const b = buildings[bi];
    if (pointInPoly(p.x, p.y, b.pts)) {
      if (!b.name && p.n) b.name = p.n;
      if (b.kind === BK.house || b.kind === BK.shed || b.kind === BK.shop) {
        const m = { hospital: BK.hospital, police: BK.civic, fire: BK.civic, bank: BK.bank, school: BK.school, college: BK.school, temple: BK.temple, mosque: BK.mosque, church: BK.church, gurudwara: BK.gurudwara, jain: BK.jain, hotel: BK.hotel, fort: BK.heritage, heritage: BK.heritage, mall: BK.mall, station: BK.station, market: BK.shop, food: BK.shop, shop: BK.shop, cinema: BK.shop, stadium: BK.stadium, civic: BK.civic };
        if (m[p.k] !== undefined) b.kind = m[p.k];
      }
      b.poi = p.k;
      break;
    }
  }
}
function buildingHeight(b) {
  const t = b.tags;
  let h = parseFloat(t.height);
  if (!(h > 0)) { const lv = parseFloat(t['building:levels']); if (lv > 0) h = lv * 3.1 + 1; }
  if (!(h > 0)) {
    const r = (b.hh % 1000) / 1000;
    const cx = b.pts[0][0], cy = b.pts[0][1];
    const old = inOld(cx, cy);
    switch (b.kind) {
      case BK.apt: h = 12 + r * 14; break;
      case BK.hotel: h = 9 + r * 9; break;
      case BK.hospital: h = 11 + r * 8; break;
      case BK.school: h = 7 + r * 4; break;
      case BK.industrial: h = 6 + r * 3; break;
      case BK.hangar: h = 12; break;
      case BK.shed: h = 3; break;
      case BK.temple: case BK.jain: h = 9 + r * 6; break;
      case BK.mosque: h = 9 + r * 4; break;
      case BK.church: h = 10; break;
      case BK.gurudwara: h = 10 + r * 3; break;
      case BK.heritage: h = 12 + r * 6; break;
      case BK.stadium: h = 14; break;
      case BK.station: h = 10; break;
      case BK.mall: h = 16 + r * 8; break;
      case BK.bank: h = 9 + r * 4; break;
      case BK.civic: h = 8 + r * 4; break;
      case BK.shop: h = 6 + r * 6; break;
      case BK.military: h = 4; break;
      default:
        if (old) h = 7 + r * 8 + (b.area > 150 ? 3 : 0);
        else h = 3.6 + r * r * 8 + (b.area > 200 ? 2.5 : 0);
    }
  }
  const nm = (b.name || '').toLowerCase();
  if (/umaid bhawan/.test(nm)) h = 38;
  if (/mehrangarh|fort/.test(nm) && b.area > 300) h = Math.max(h, 24);
  if (/jaswant thada/.test(nm)) h = 14;
  if (/ghanta|clock/.test(nm)) h = 26;
  return Math.max(2.5, Math.min(60, h));
}
for (const b of buildings) {
  b.h = buildingHeight(b);
  const old = inOld(b.pts[0][0], b.pts[0][1]);
  let col = b.hh % 16;
  const nm = (b.name || '').toLowerCase();
  if (old && b.kind <= BK.shop) col |= 16;                       // blue-washed
  if (b.kind === BK.heritage || /palace|mahal|fort|garh|haveli|gate|pol\b/.test(nm)) col |= 32; // sandstone
  if (/jaswant thada|marble|jain temple|mosque/.test(nm) || b.kind === BK.mosque) col |= 64; // white marble
  if (b.fixedCol) col = (col & 15) | b.fixedCol;
  b.col = col;
}

// =====================================================================
// 8. Road graph
// =====================================================================
console.log('building graph…');
const drivable = roads.filter((r) => r.cls <= 8 && !(r.flags & 8));
const nodeCount = new Map();
for (const r of drivable) {
  const seenHere = new Set();
  r.nodes.forEach((id, i) => {
    const ends = i === 0 || i === r.nodes.length - 1;
    const c = nodeCount.get(id) || 0;
    nodeCount.set(id, c + (ends ? 2 : seenHere.has(id) ? 2 : 1));
    seenHere.add(id);
  });
}
const gIndex = new Map(); const gx = [], gy = [];
const gNode = (id, p) => { let i = gIndex.get(id); if (i === undefined) { i = gx.length; gIndex.set(id, i); gx.push(p[0]); gy.push(p[1]); } return i; };
const edges = []; // {a,b,way,i0,i1,len}
roads.forEach((r, ri) => { r.ri = ri; });
// assign ids for points arrays first (global point index) — build after final order
let P = 0; for (const r of roads) { r.p0 = P; P += r.pts.length; }
for (const r of drivable) {
  let start = 0;
  for (let i = 1; i < r.nodes.length; i++) {
    const id = r.nodes[i];
    const isJ = i === r.nodes.length - 1 || (nodeCount.get(id) || 0) >= 2;
    if (!isJ) continue;
    let len = 0; for (let k = start; k < i; k++) len += Math.hypot(r.pts[k + 1][0] - r.pts[k][0], r.pts[k + 1][1] - r.pts[k][1]);
    if (len > 0.5) edges.push({ a: gNode(r.nodes[start], r.pts[start]), b: gNode(id, r.pts[i]), way: r.ri, i0: r.p0 + start, i1: r.p0 + i, len });
    start = i;
  }
}
console.log('graph nodes', gx.length, 'edges', edges.length);
// traffic signals → snap to nearest graph node
const gflag = new Uint8Array(gx.length);
{
  const ng = new Grid(40);
  for (let i = 0; i < gx.length; i++) ng.addBox(i, gx[i], gy[i], gx[i], gy[i]);
  const deg = new Uint8Array(gx.length);
  for (const e of edges) { deg[e.a]++; deg[e.b]++; }
  let sig = 0;
  for (const p of pois) if (p.k === 'signal') {
    let best = -1, bd = 14;
    for (const i of ng.query(p.x - 14, p.y - 14, p.x + 14, p.y + 14)) { const d = Math.hypot(gx[i] - p.x, gy[i] - p.y); if (d < bd && deg[i] >= 3) { bd = d; best = i; } }
    if (best >= 0) { gflag[best] |= 1; sig++; }
  }
  for (let i = 0; i < gx.length; i++) if (deg[i] >= 3) gflag[i] |= 2; // junction
  // infer signals at big junctions where two or more arterial ways meet (OSM carries almost none for Jodhpur)
  const arterial = new Map();
  for (const e of edges) { const r = roads[e.way]; if (r.cls <= 3) { for (const n of [e.a, e.b]) { let s = arterial.get(n); if (!s) arterial.set(n, (s = new Set())); s.add(e.way); } } }
  let inferred = 0;
  for (const [n, s] of arterial) if (s.size >= 2 && deg[n] >= 4 && !(gflag[n] & 1)) {
    // not on a roundabout
    let rb = false; for (const e of edges) if ((e.a === n || e.b === n) && roads[e.way].roundabout) { rb = true; break; }
    if (!rb) { gflag[n] |= 1; inferred++; }
  }
  console.log('signals inferred', inferred);
  console.log('signals snapped', sig);
}

// =====================================================================
// 9. Density grid (50 m) and DEM
// =====================================================================
const DC = 50, DW = Math.ceil(WORLD_W / DC), DH = Math.ceil(WORLD_H / DC);
const dens = new Float32Array(DW * DH);
for (const b of buildings) {
  const cx = Math.floor((b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length) / DC), cy = Math.floor((b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length) / DC);
  if (cx >= 0 && cy >= 0 && cx < DW && cy < DH) dens[cy * DW + cx] += b.area;
}
const densU8 = new Uint8Array(DW * DH);
// blur 3x3 and normalise (coverage 0..1 → 0..255)
for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) {
  let s = 0, n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < DW && yy < DH) { s += dens[yy * DW + xx]; n++; } }
  densU8[y * DW + x] = Math.min(255, Math.round((s / n / (DC * DC)) * 255 * 1.6));
}
const dem = loadJson('dem.json');
let demOut = null;
if (dem) {
  // old grid: cols x rows samples, 'step' old 12 m tiles apart; origin at old raster (0,0)=NW
  demOut = { step: dem.step * 12, cols: dem.cols, rows: dem.rows, data: Int16Array.from(dem.data) };
}

// =====================================================================
// 10. Write binary
// =====================================================================
const roadsFinal = roads;
const sections = [];
const add = (name, arr) => sections.push({ name, arr });
add('rType', Uint8Array.from(roadsFinal.map((r) => r.cls)));
add('rFlags', Uint8Array.from(roadsFinal.map((r) => r.flags)));
add('rLanes', Uint8Array.from(roadsFinal.map((r) => r.lanes)));
add('rWidth', Float32Array.from(roadsFinal.map((r) => r.width)));
add('rLayer', Int8Array.from(roadsFinal.map((r) => r.layer)));
add('rSpeed', Uint8Array.from(roadsFinal.map((r) => r.speed)));
add('rName', Uint16Array.from(roadsFinal.map((r) => r.name)));
{
  const st = new Uint32Array(roadsFinal.length + 1); let k = 0;
  roadsFinal.forEach((r, i) => { st[i] = k; k += r.pts.length; }); st[roadsFinal.length] = k;
  const xy = new Float32Array(k * 2); k = 0;
  for (const r of roadsFinal) for (const p of r.pts) { xy[k++] = p[0]; xy[k++] = p[1]; }
  add('rPt', st); add('rXY', xy);
}
add('gX', Float32Array.from(gx)); add('gY', Float32Array.from(gy)); add('gFlag', gflag);
add('eA', Uint32Array.from(edges.map((e) => e.a))); add('eB', Uint32Array.from(edges.map((e) => e.b)));
add('eWay', Uint32Array.from(edges.map((e) => e.way))); add('eP0', Uint32Array.from(edges.map((e) => e.i0))); add('eP1', Uint32Array.from(edges.map((e) => e.i1)));
add('eLen', Float32Array.from(edges.map((e) => e.len)));

// buildings
{
  const n = buildings.length;
  const st = new Uint32Array(n + 1); let k = 0;
  buildings.forEach((b, i) => { st[i] = k; k += b.pts.length; }); st[n] = k;
  const xy = new Float32Array(k * 2); k = 0;
  for (const b of buildings) for (const p of b.pts) { xy[k++] = p[0]; xy[k++] = p[1]; }
  add('bPt', st); add('bXY', xy);
  add('bH', Uint8Array.from(buildings.map((b) => Math.round(b.h * 2))));
  add('bKind', Uint8Array.from(buildings.map((b) => b.kind)));
  add('bCol', Uint8Array.from(buildings.map((b) => b.col)));
  const bn = []; const bnIdx = [];
  buildings.forEach((b, i) => { if (b.name) { bnIdx.push(i); bn.push(nameId(b.name)); } });
  add('bNameIdx', Uint32Array.from(bnIdx)); add('bNameId', Uint16Array.from(bn));
}
// land
{
  const n = lands.length; const ringStart = [0]; const ptStart = [0]; let rings = 0, pts = 0; const xy = [];
  lands.forEach((l) => { for (const r of l.rings) { for (const p of r) { xy.push(p[0], p[1]); pts++; } ptStart.push(pts); rings++; } ringStart.push(rings); });
  add('lType', Uint8Array.from(lands.map((l) => l.type)));
  add('lRing', Uint32Array.from(ringStart)); add('lPt', Uint32Array.from(ptStart)); add('lXY', Float32Array.from(xy));
}
// water lines & walls
function addLines(prefix, arr, typeFn) {
  const st = [0]; const xy = []; let k = 0;
  for (const l of arr) { for (const p of l.pts) { xy.push(p[0], p[1]); k++; } st.push(k); }
  add(prefix + 'Type', Uint8Array.from(arr.map(typeFn))); add(prefix + 'Pt', Uint32Array.from(st)); add(prefix + 'XY', Float32Array.from(xy));
}
addLines('wl', wlines, (l) => l.type);
addLines('wa', walls, (l) => l.kind);
add('dens', densU8);
if (demOut) add('dem', demOut.data);

// serialise
const header = { sections: [], meta: {} };
let offset = 0; const bufs = [];
for (const s of sections) {
  const b = Buffer.from(s.arr.buffer, s.arr.byteOffset, s.arr.byteLength);
  const pad = (4 - (b.length % 4)) % 4;
  header.sections.push({ name: s.name, type: s.arr.constructor.name, off: offset, len: s.arr.length });
  bufs.push(b); if (pad) bufs.push(Buffer.alloc(pad));
  offset += b.length + pad;
}
header.meta = { W: WORLD_W, H: WORLD_H, LAT_N, LAT_S, LON_W, LON_E, MX, MY, DC, DW, DH, demStep: demOut ? demOut.step : 0, demCols: demOut ? demOut.cols : 0, demRows: demOut ? demOut.rows : 0 };
const hj = Buffer.from(JSON.stringify(header));
const hpad = (4 - ((hj.length + 4) % 4)) % 4;
const hlen = Buffer.alloc(4); hlen.writeUInt32LE(hj.length + hpad);
fs.writeFileSync(path.join(OUTDIR, 'world.bin'), Buffer.concat([hlen, hj, Buffer.alloc(hpad, 32), ...bufs]));

// JSON side-car
const poiOut = pois.filter((p) => p.k !== 'signal' && !p.k.startsWith('place:') && p.k !== 'manmade').map((p) => ({ n: p.n, k: p.k, x: p.x, y: p.y, r: p.rel }));
const places = pois.filter((p) => p.k.startsWith('place:')).map((p) => ({ n: p.n, t: p.k.slice(6), x: p.x, y: p.y })).filter((p) => p.n);
const gateOut = pois.filter((p) => p.k === 'gate').map((p) => ({ n: p.n, x: p.x, y: p.y }));
const side = { meta: header.meta, names, pois: poiOut, places, landmarks, gates: gateOut, oldCity: oldCity.map((p) => [+p[0].toFixed(1), +p[1].toFixed(1)]), districtsFallback: DISTRICTS_FALLBACK.map((d) => ({ n: d.n, x: +X(d.lon).toFixed(1), y: +Y(d.lat).toFixed(1), r: d.r })) };
fs.writeFileSync(path.join(OUTDIR, 'world.json'), JSON.stringify(side));
const sz = fs.statSync(path.join(OUTDIR, 'world.bin')).size;
console.log('wrote world.bin', (sz / 1048576).toFixed(1), 'MB; buildings', buildings.length, 'roads', roads.length, 'edges', edges.length, 'lands', lands.length);

// =====================================================================
// 11. Debug PNG (12 m / px)
// =====================================================================
{
  const S = 12, w = Math.ceil(WORLD_W / S), h = Math.ceil(WORLD_H / S);
  const px = new Uint8Array(w * h * 4);
  const put = (x, y, c) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255; };
  for (let i = 0; i < w * h; i++) { px[i * 4] = 226; px[i * 4 + 1] = 200; px[i * 4 + 2] = 150; px[i * 4 + 3] = 255; }
  const fill = (ring, c) => { let y0 = 1e9, y1 = -1e9; for (const p of ring) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } for (let y = Math.max(0, Math.floor(y0 / S)); y <= Math.min(h - 1, Math.floor(y1 / S)); y++) { const sy = (y + 0.5) * S; const xs = []; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[j], b = ring[i]; if ((a[1] <= sy && b[1] > sy) || (b[1] <= sy && a[1] > sy)) xs.push(a[0] + ((sy - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); } xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.floor(xs[k] / S); x <= Math.floor(xs[k + 1] / S); x++) put(x, y, c); } };
  const LC = { 10: [90, 150, 220], 8: [160, 110, 80], 5: [120, 170, 90], 6: [90, 140, 70], 7: [200, 180, 120], 11: [110, 90, 80], 12: [140, 150, 110], 1: [215, 195, 160], 3: [190, 180, 170] };
  for (const l of lands) fill(l.rings[0], LC[l.type] || [216, 192, 146]);
  for (const b of buildings) fill(b.pts, b.col & 16 ? [70, 110, 190] : [150, 120, 100]);
  const line = (a, b, c) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / S) + 1; for (let i = 0; i <= n; i++) put((a[0] + ((b[0] - a[0]) * i) / n) / S, (a[1] + ((b[1] - a[1]) * i) / n) / S, c); };
  for (const r of roads) { const c = r.cls === 10 ? [40, 40, 40] : r.cls <= 3 ? [60, 60, 70] : r.cls <= 6 ? [90, 90, 100] : [130, 130, 130]; for (let i = 0; i < r.pts.length - 1; i++) line(r.pts[i], r.pts[i + 1], c); }
  for (const w2 of walls) if (w2.kind === 0) for (let i = 0; i < w2.pts.length - 1; i++) line(w2.pts[i], w2.pts[i + 1], [255, 0, 0]);
  for (let i = 0; i < oldCity.length; i++) line(oldCity[i], oldCity[(i + 1) % oldCity.length], [255, 0, 255]);
  for (const L of landmarks) for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) put(L.x / S + a, L.y / S + b, [255, 0, 0]);
  writePNG(path.join(OUTDIR, 'debug-data.png'), w, h, px);
}
console.log('done');
