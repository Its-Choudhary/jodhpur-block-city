// The album on Supabase: a function that holds the line to the game, and a private store ("photos") that nobody can open from outside. Put online with: npm run photos-up
import { Album, serve, FAR } from './album.js'; import { CITY } from './city.js';
const url = Deno.env.get('SUPABASE_URL') + '/storage/v1', key = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '', head = { apikey: key, ...(key.startsWith('eyJ') ? { authorization: 'Bearer ' + key } : {}) }, J = { 'content-type': 'application/json' };
const go = (method, path, body, more = {}) => fetch(url + path, { method, headers: { ...head, ...more }, body }), one = (k) => `/object/photos/${k}.jpg`, safe = (k) => `/object/authenticated/photos/${k}.jpg`;
const why = async (r) => `${r.status} ${(await r.text()).slice(0, 160)}`;
const store = {
  async put(k, b, again) {
    const r = await go('POST', one(k), b, { 'content-type': 'image/jpeg' }); if (r.ok) { await r.body?.cancel(); return true; } const w = await why(r); if (/exist|duplicate/i.test(w)) return false; if (again || !/bucket/i.test(w)) throw new Error(w);
    const m = await go('POST', '/bucket', JSON.stringify({ id: 'photos', name: 'photos', public: false, file_size_limit: FAR, allowed_mime_types: ['image/jpeg'] }), J); if (!m.ok) { const v = await why(m); if (!/exist|duplicate/i.test(v)) throw new Error(v); } else await m.body?.cancel(); return store.put(k, b, 1);
  },
  async get(k) { const r = await go('GET', safe(k)); if (r.ok) return new Uint8Array(await r.arrayBuffer()); const w = await why(r); if (/^40[04]/.test(w)) return null; throw new Error(w); },
  async has(k) { const r = await go('HEAD', safe(k)); await r.body?.cancel(); if (r.ok) return true; if (r.status === 400 || r.status === 404) return false; throw new Error('' + r.status); },
  async drop(k) { const r = await go('DELETE', one(k)), w = await why(r); if (!r.ok && !/^40[04]/.test(w)) throw new Error(w); },
  async trim(n) { const r = await go('POST', '/object/list/photos', JSON.stringify({ prefix: '', limit: 100, offset: n, sortBy: { column: 'created_at', order: 'desc' } }), J), L = r.ok ? (await r.json()).map((q) => q.name) : []; if (L.length) await (await go('DELETE', '/object/photos', JSON.stringify({ prefixes: L }), J)).body?.cancel(); },
};
const album = new Album(store, CITY);
Deno.serve(async (q) => {
  if ((q.headers.get('upgrade') || '').toLowerCase() === 'websocket') {
    const { socket, response } = Deno.upgradeWebSocket(q); socket.binaryType = 'arraybuffer'; const s = serve((d) => socket.send(d), () => socket.close(1000), album); socket.onmessage = (e) => s.hear(e.data);
    const gone = new Promise((f) => { socket.onclose = socket.onerror = () => { s.end(); f(); }; }); if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(gone); return response; // without this the line may be cut while a photo is on its way
  }
  if (q.method === 'POST') { const t = await q.text(); try { return new Response(t.length < 300 ? await album.ask(t) : 'no'); } catch (e) { console.log('ask: ' + e.message); return new Response('store', { status: 503 }); } }
  return new Response('The photos of Jodhpur Block City.');
});
