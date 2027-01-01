// The game server on Cloudflare. All players of the city meet in one Durable Object ("City"), 60 at most. The large photos are on a server of their own (folder "supabase") and never pass through here.
import { DurableObject } from 'cloudflare:workers';
import { Room, MAX, TICK } from './room.js';
import { Post } from './post.js';
import { Photos } from './photos.js';
import { Seal } from './supabase/functions/photo/album.js';

const raw = (b) => (b instanceof Uint8Array ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b);
// a question to the album. No answer in time: the game sends a smaller photo through the city
const album = (url) => async (t) => { const r = await fetch(url, { method: 'POST', body: t, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error('album ' + r.status); return r.text(); };

export class City extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); let post = null, pics = null, far = null; this.seal = null; const sql = (q, ...v) => ctx.storage.sql.exec(q, ...v.map(raw)).toArray(); try { post = new Post(sql); pics = new Photos(sql); this.seal = new Seal(sql); if (env.PHOTOS) far = album(env.PHOTOS); } catch (e) { console.log('no inbox: ' + e.message); } // the game runs without it too
    this.room = new Room(Date.now, +env.PER_IP || undefined, env.MASTER, post, pics, far, this.seal); this.timer = null;
  }
  async fetch(req) {
    const u = new URL(req.url), head = { 'access-control-allow-origin': '*', 'cache-control': 'no-store' };
    if (u.pathname === '/key') return new Response(this.seal ? await this.seal.open() : '', { headers: head }); // the public half, for city.js of the album
    if (u.pathname !== '/ws') return Response.json({ online: this.room.count, max: MAX }, { headers: head });
    const [mine, theirs] = Object.values(new WebSocketPair()); mine.accept(); mine.binaryType = 'arraybuffer';
    const c = this.room.open(mine, req.headers.get('cf-connecting-ip') || '');
    if (c) { mine.addEventListener('message', (e) => this.room.hear(c, e.data)); const bye = () => { this.room.gone(c); this.rest(); }; mine.addEventListener('close', bye); mine.addEventListener('error', bye); if (!this.timer) this.timer = setInterval(() => { this.room.tick(); this.rest(); }, TICK); }
    return new Response(null, { status: 101, webSocket: theirs });
  }
  // nobody there: stop the clock, so an empty city costs nothing
  rest() { if (!this.room.all.size && this.timer) { clearInterval(this.timer); this.timer = null; } }
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (!['/ws', '/', '/key'].includes(u.pathname)) return new Response('not found', { status: 404 });
    if (u.pathname === '/ws' && (req.headers.get('upgrade') || '').toLowerCase() !== 'websocket') return new Response('This address is for the game.', { status: 426 });
    // Indian lines reach this address through France (measured in Jodhpur), so Western Europe is the shortest way. The place is fixed when a name is used first: a new place needs a new name.
    return env.CITY.get(env.CITY.idFromName('jodhpur-eu2'), { locationHint: 'weur' }).fetch(req);
  },
};
