// Shared geography: metres from the north-west corner of the box (x east, y south). Same box as the other Jodhpur games.
export const LAT_N = 26.375, LAT_S = 26.21, LON_W = 72.93, LON_E = 73.115;
export const MY = 111200, MX = 111320 * Math.cos((26.3 * Math.PI) / 180);
export const WORLD_W = (LON_E - LON_W) * MX, WORLD_H = (LAT_N - LAT_S) * MY;
export const lon2x = (l) => (l - LON_W) * MX, lat2y = (l) => (LAT_N - l) * MY, x2lon = (x) => LON_W + x / MX, y2lat = (y) => LAT_N - y / MY;
export function utm43(lat, lon) { // WGS84 -> UTM zone 43N
  const a = 6378137, f = 1 / 298.257223563, k0 = 0.9996, e2 = f * (2 - f), ep = e2 / (1 - e2), p = (lat * Math.PI) / 180, l = ((lon - 75) * Math.PI) / 180;
  const s = Math.sin(p), c = Math.cos(p), t = Math.tan(p), N = a / Math.sqrt(1 - e2 * s * s), T = t * t, C = ep * c * c, A = c * l;
  const M = a * ((1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 ** 3) / 256) * p - ((3 * e2) / 8 + (3 * e2 * e2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * p) + ((15 * e2 * e2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * p) - ((35 * e2 ** 3) / 3072) * Math.sin(6 * p));
  return [500000 + k0 * N * (A + ((1 - T + C) * A ** 3) / 6 + ((5 - 18 * T + T * T + 72 * C - 58 * ep) * A ** 5) / 120), k0 * (M + N * t * ((A * A) / 2 + ((5 - T + 9 * C + 4 * C * C) * A ** 4) / 24 + ((61 - 58 * T + T * T + 600 * C - 330 * ep) * A ** 6) / 720))];
}
