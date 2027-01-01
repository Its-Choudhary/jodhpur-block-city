// The album: a server of its own for the large photos, so that the city never has to carry them. It runs on Supabase (index.js). The game opens one short line for each photo, apart from the game itself.
// The city decides who may do what and signs a ticket. The album only knows the public half of that key (city.js), so there is no secret to pass around:
//   'u.key.until.bytes.width.height.sign'  this photo may be put in. Then the JPEG as one message of bytes -> 'ok' or 'no.why'
//   'g.key.until.sign'                     this photo may be seen -> the JPEG, or 'no.gone'
// The city itself asks without a line: 'h.key.until.sign' is it there? 'x.key.until.sign' away with it. -> 'yes' or 'no'
import { jpeg } from './jpeg.js';
export const FAR = 300000, WIDE = 1600, CAP = 3000, LIFE = 120000; // bytes and longest side of a photo, photos kept (1 GB is free), how long a ticket is good
const hex = (b) => [...new Uint8Array(b)].map((v) => v.toString(16).padStart(2, '0')).join(''), from = (s) => new Uint8Array(s.match(/../g).map((v) => parseInt(v, 16))), text = (s) => new TextEncoder().encode(s), ALG = { name: 'Ed25519' };
export const fresh = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
// the key of the city, made once and kept in its own database
export class Seal {
  constructor(sql) { this.sql = sql; this.k = null; sql('CREATE TABLE IF NOT EXISTS own (k TEXT PRIMARY KEY, v TEXT NOT NULL)'); }
  async load() {
    const r = this.sql("SELECT v FROM own WHERE k = 'album'")[0]; let j = r && JSON.parse(r.v); if (!j) { const q = await crypto.subtle.generateKey(ALG, true, ['sign', 'verify']); j = await crypto.subtle.exportKey('jwk', q.privateKey); this.sql("INSERT INTO own (k, v) VALUES ('album', ?)", JSON.stringify(j)); }
    return { x: j.x, key: await crypto.subtle.importKey('jwk', { kty: 'OKP', crv: 'Ed25519', x: j.x, d: j.d }, ALG, false, ['sign']) };
  }
  own() { if (!this.k) this.k = this.load().catch((e) => { this.k = null; throw e; }); return this.k; }
  async open() { return (await this.own()).x; } // the public half
  async make(...a) { const t = a.join('.'); return t + '.' + hex(await crypto.subtle.sign(ALG, (await this.own()).key, text(t))); }
}
// store: put(key, bytes) -> false if it is there already, get(key) -> bytes or null, has(key), drop(key), trim(n): only the newest n stay. x: the public half
export class Album {
  constructor(store, x, clock = Date.now) { this.store = store; this.clock = clock; this.x = x; this.k = null; this.n = 0; }
  // the parts of a good ticket, or null
  async read(t, kind, n) {
    const a = typeof t === 'string' && t.length < 300 ? t.split('.') : []; if (a.length !== n + 2 || a[0] !== kind || !/^[0-9a-f]{32}$/.test(a[1]) || !/^\d{1,15}$/.test(a[2]) || !/^[0-9a-f]{128}$/.test(a[n + 1])) return null;
    if (!this.k) this.k = Promise.resolve(typeof this.x === 'function' ? this.x() : this.x).then((x) => crypto.subtle.importKey('jwk', { kty: 'OKP', crv: 'Ed25519', x }, ALG, false, ['verify'])).catch((e) => { this.k = null; throw e; });
    return (await crypto.subtle.verify(ALG, await this.k, from(a[n + 1]), text(a.slice(0, -1).join('.')))) && +a[2] >= this.clock() ? a.slice(1, -1) : null;
  }
  async put(t, d) {
    const a = await this.read(t, 'u', 5), b = d instanceof Uint8Array ? d : new Uint8Array(d); if (!a) return 'no.old'; if (b.length !== +a[2] || b.length > FAR) return 'no.size'; const s = jpeg(b); if (!s || s[0] !== +a[3] || s[1] !== +a[4]) return 'no.kind';
    if (!(await this.store.put(a[0], b))) return 'no.old'; if (this.n++ % 8 === 0) await this.store.trim(CAP).catch(() => {}); return 'ok';
  }
  async get(t) { const a = await this.read(t, 'g', 2); return a ? this.store.get(a[0]) : null; }
  async ask(t) { let a = await this.read(t, 'h', 2); if (a) return (await this.store.has(a[0])) ? 'yes' : 'no'; a = await this.read(t, 'x', 2); if (a) await this.store.drop(a[0]); return a ? 'yes' : 'no'; }
}
// one line: a ticket, then perhaps a photo; one answer; the end
export const serve = (send, close, album) => {
  let tk = '', busy = 0, over = 0, t = 0; const end = () => { if (over) return; over = 1; clearTimeout(t); try { close(); } catch { /* already gone */ } }, say = (d) => { if (over) return; try { send(d); } catch { /* already gone */ } }, wait = (ms) => { clearTimeout(t); t = setTimeout(end, ms); }; wait(10000);
  return { end, hear: async (d) => { if (over || busy) return; try { if (typeof d === 'string') { if (tk || d.length > 300) return end(); tk = d; wait(60000); if (tk.startsWith('g.')) { busy = 1; say((await album.get(tk)) || 'no.gone'); } else if (!tk.startsWith('u.')) end(); } else { if (!tk || d.byteLength > FAR) return end(); busy = 1; say(await album.put(tk, d)); } } catch (e) { console.log('album: ' + e.message); say('no.store'); } } };
};
