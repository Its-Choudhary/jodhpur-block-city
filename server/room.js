// The shared city: who is online, where they are, what they look like. Nothing here knows about Cloudflare or Node,
// so the same rules run online (worker.js) and on your own computer (local.mjs).
//
// Words (JSON) from a player:  {t:'hi', v, n: name, look}   {t:'look', look}
//   look = {m: person, c1, c2: colours, v: 0 or [vehicle, colour, colour], w: thing in the hand}
// Words to a player:           {t:'in', id, max, who:[{i,n,look}]}  {t:'+', i, n, look}  {t:'-', i}  {t:'look', i, look}  {t:'no', why}
//   {t:'p', c} -> {t:'p', c, now}: what time is it? All games follow this clock, so that signals, buses and daylight are the same for everybody.
//   {t:'ev', to, a: [[numbers]]} -> {t:'ev', i, a}: something happened to a vehicle or person that player "to" moves (hit, pushed). Numbers only, so it cannot be used for writing.
//   {t:'ms', on: 1, k: key} -> {t:'ms', i, on} to everybody: player i shows himself as the server master, or as a normal player again (on: 0). Without the right key: {t:'noms'}. See master.js.
//   {t:'say', m: text} -> {t:'say', i, m} to everybody online, the writer too. cleanSay() looks at the text first: {t:'nosay', why} means it was not passed on.
// Private messages (post.js keeps them). p is the number of a person, i the place of somebody who is online now, -1 if not online:
//   {t:'hi', u} u: the secret number of this device -> {t:'mail', u} how many messages are new. No 'mail': this server has no inbox.
//   {t:'pm', i or p, m} -> {t:'pm', p, n, i, me, id, at, m} to both, or {t:'nopm', why}      {t:'box'} -> {t:'box', L}: all conversations
//   {t:'th', i or p, b} -> {t:'th', p, n, i, x, L, more, b}: a page of one conversation       {t:'rd', p}: read      {t:'bl', i or p, on}: no messages from this person
//   {t:'all', p, q, b} -> {t:'all', L, more, b}, only for the server master: everything that was written; after that {t:'new', r} for each new line
// Positions are bytes: a player sends SIZE bytes, the room sends 1, time (4 bytes), then for everybody that moved: id, age in ms (2 bytes), SIZE bytes.
// The photo wall (photos.js), only if the word 'in' had pics: 1:
//   {t:'pu', n, s, w, h, pl} a photo will come: n bytes in all, the first s of them are the small one, pl: the place -> {t:'pk', at}: send the bytes from here on
//   then bytes: 255 255 255 255, where (4 bytes), up to PART bytes -> {t:'pk', at} ... {t:'pu', id}, or {t:'nopu', why}. Everybody else gets {t:'pn', i, id}
//   {t:'pf', b, r} -> for each small photo the bytes 4, id (4 bytes), JPEG; then {t:'pf', b, more, L}     {t:'pg', id, o} -> bytes 3, id, o, length of the whole, part (3 x 4 bytes)
//   {t:'pr', id}: report it     {t:'px', id}: take the own photo back; the server master can remove every photo     {t:'ps', id}: the server master has looked, it may stay
// The large photos have a server of their own (supabase/functions/photo), if the word 'in' had pics: 3. {t:'pu', far: 1, n, s, w, h ...}: n: bytes of the large one. Only the small one comes here -> {t:'pk', at: s, tk}: with this ticket
//   the large one goes to the album, then {t:'pd'} -> the city asks the album whether it is there -> {t:'pu', id}     {t:'pg', id, far: 1} -> {t:'pv', id, tk}: the ticket to see it there, or the bytes of an older photo
// Photos in private messages (pics: 2): the same words with pm: 1. {t:'pu', pm: 1, p or i: to whom, n, s, w, h}; the parts come as bytes 5 instead of 3, the small ones as bytes 6 before the page 'th' or the word 'pm'.
//   Only to somebody who has answered at least once. {t:'rep', n, w}: to the server master, how many reported photos wait, private and on the wall
// Behind the position a player may put a block: the traffic, people and police that his game moves (game/js/share.js). The room does not read it. It passes it on
// to everybody close by: 2, time (4 bytes), then for each block: id, length (2 bytes), the block.
import { fingerprint, SHAPE } from './master.js';
import { PM } from './post.js';
import { jpeg, BIG, SMALL, SIDE, DAY, LDAY, TEXT } from './photos.js'; import { FAR, WIDE, LIFE, fresh } from './supabase/functions/photo/album.js';
export const MAX = 60, VER = 1, SIZE = 22, TICK = 125, BLOCK = 6000;
const REACH = 700, OLD = 1500, KEEP = 4, FEW = 8, NEAR = 600, SLOW = 1000, SILENT = 45000, HELLO = 10000, PER_IP = 30, BURST = 60, RATE = 16, WORLD = 20000;

// no phone numbers, links or the worst words in names
const BAD = /fuck|shit|bitch|cunt|nigg|faggot|rape|porn|sexy|penis|vagina|dick$|^dick|whore|slut|hitler|^nazi$|madarc|maderc|behenc|bhenc|bhosd|bhosad|chutiy|chutia|choot|chut$|lund$|^lund|gaand|gandu|randi$|harami|kamina|terroris|\bisis\b/;
const CHIEF = /(server|game|city)m[ae]st[ea]?r|^(the|real|official)?(admin|moderator|owner)|(server|game)(owner|admin)/; // nobody can call himself the boss; the server master has his own sign
export function cleanName(s) {
  s = String(s || '').normalize('NFC').replace(/[^\p{L}\p{M}\d _.-]/gu, '').replace(/\s+/g, ' ').trim();
  s = [...s].slice(0, 16).join('').trim();
  const plain = s.toLowerCase().replace(/0/g, 'o').replace(/[1!]/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/[^\p{L}]/gu, '').replace(/(.)\1{2,}/gu, '$1$1');
  if ([...s].length < 2 || (s.match(/\d/g) || []).length > 5 || BAD.test(plain) || CHIEF.test(plain)) return '';
  return s;
}
// ---------------------------------------------------------------- the chat: one line of text, no links, no phone numbers, rude words are covered with stars
export const SAY = 120; const SAYS = 4, SAY_RATE = 0.4; // four lines at once, then one every 2.5 seconds
const RUDE = /fuck|fuk(in|er|u)|shit(?!a)|bitch|cunt|nigg|faggot|^rap(e|ed|es|ing|ist|ists)$|porn|penis|vagina|^dick(s|head)?$|whore|slut|hitler|madarc|maderc|m[ae]d[ae]rch|b(h[ae]+|[ae]h[ae]*)nch|bhosd|bhosad|bosdi|chutiy|chutia|^ch[ou]+t(iya|iye|ia)?$|^lund$|^l(au|aw|av|ou|o)d[aeu]$|ga+nd(u|oo|$)|^randi$|harami|haramkhor|terroris|^(mc|bc|bkl|bsdk|mkc|bhadwa|bhadwe|jhant|jhaant|chodu|kutiya|sexy?|nudes?)$/;
const RUDE_HI = /मादर ?च|बहन ?च|भेन ?च|भैन ?च|भोस|चूति|चुति|^गा[ंँ]ड|^गाण्ड|^लंड$|^लौड़|^लौड|^रंडी|^रण्डी|हरामी|हरामखोर|^कुतिया/;
const flat = (s) => s.toLowerCase().replace(/0/g, 'o').replace(/[1!]/g, 'i').replace(/3/g, 'e').replace(/[4@]/g, 'a').replace(/[5$]/g, 's').replace(/[^a-z]/g, '').replace(/(.)\1{2,}/g, '$1$1'), once = (s) => s.replace(/(.)\1+/g, '$1');
const rude = (w) => { const f = flat(w.replace(/[!*.]+$/, '')); return (f.length > 1 && (RUDE.test(f) || RUDE.test(once(f)))) || RUDE_HI.test(w); };
export function cleanSay(s, max = SAY) {
  if (typeof s !== 'string') return { why: 'empty' }; if (SHAPE.test(s) && /\d/.test(s.match(SHAPE)[0])) return { why: 'key' }; // the key of the server master, pasted into the chat by mistake
  s = s.normalize('NFC').replace(/<3/g, '\u2764\ufe0f').replace(/\s+/gu, ' ').replace(/[^\p{L}\p{M}\p{Nd}\p{Extended_Pictographic}\u200c\u200d\ufe0f\u{1f1e6}-\u{1f1ff}\u{1f3fb}-\u{1f3ff} .,!?'"\u2019\u201c\u201d()+:;&%*=/\u20b9\u0964~^$@#_-]/gu, '').replace(/(\p{M}{3})\p{M}+/gu, '$1').replace(/(.)\1{7,}/gu, '$1$1$1$1').trim();
  s = [...s].slice(0, max).join('').trim(); if (!/[\p{L}\p{Nd}\p{Extended_Pictographic}?!]/u.test(s)) return { why: 'empty' };
  if (/https?\b|www\b|:\/\/|\.\s?com\b|[\p{L}\d]\.(in|net|org|io|gg|ly|xyz|app|co|link|site|online|info|tv|shop|club|live)(\/|\b)/iu.test(s) || /\S@\S/.test(s)) return { why: 'link' };
  if ((s.match(/\p{Nd}/gu) || []).length > 6) return { why: 'number' };
  s = s.replace(/(?<![\p{L}\p{M}])\p{L}(?:[ .\-_*]{1,2}\p{L}(?![\p{L}\p{M}])){2,}/gu, (w) => (rude(w.replace(/[^\p{L}\p{M}]/gu, '')) ? '***' : w)); // l i k e  t h i s
  s = s.replace(/(?<![\p{L}\p{M}])(be?he?n|bah[ae]n|bhe?n|bhain|maa?|mada?r|mader|बहन|भेन|भैन|मादर)\s+(ke\s+)?(ch[ou]+d[a-z]*|चोद[\p{L}\p{M}]*)/giu, '***');
  return { m: s.replace(/[\p{L}\p{M}\p{Nd}$!*@\u200c\u200d]+(?:[.\-_*][\p{L}\p{M}\p{Nd}$!*@]+)*/gu, (w) => (rude(w) ? [...w][0] + '***' : w)) };
}
const PICS = ['pu', 'pd', 'pf', 'pg', 'pr', 'px', 'ps'], DOWN = 24000; export const PART = 8000;
const MAIL = ['pm', 'box', 'th', 'rd', 'bl', 'all'];
const word = (s) => (typeof s === 'string' && /^[a-z0-9_]{1,16}$/i.test(s) ? s : ''), colour = (c) => (Array.isArray(c) ? [0, 1, 2].map((i) => (Number.isFinite(c[i]) ? Math.round(Math.min(1, Math.max(0, c[i])) * 100) / 100 : 0.5)) : [0.5, 0.5, 0.5]);
export function cleanLook(o) {
  o = o && typeof o === 'object' ? o : {};
  return { m: word(o.m) || 'man', c1: colour(o.c1), c2: colour(o.c2), v: Array.isArray(o.v) && word(o.v[0]) ? [word(o.v[0]), colour(o.v[1]), colour(o.v[2])] : 0, w: word(o.w) || 0 };
}

export class Room {
  // clock: a function that gives the time in ms (the tests use their own)
  constructor(clock = Date.now, perIp = PER_IP, master = '', post = null, pics = null, album = null, seal = null) { this.clock = clock; this.post = post; this.pics = post && pics; this.album = this.pics && seal && album; this.seal = seal; this.perIp = perIp; this.master = /^[0-9a-f]{64}$/.test(master) ? master : ''; this.all = new Set(); this.ids = new Array(MAX).fill(null); this.count = 0; this.next = 0; }

  // sock = {send(text or bytes), close(code, reason)}; ip only limits how many connections one address can open and is not kept
  open(sock, ip = '') {
    if (ip.includes(':') && !ip.includes('.')) ip = ip.split(':').slice(0, 4).join(':'); // one home has very many IPv6 addresses, all with the same beginning
    let n = 0; if (ip) for (const c of this.all) if (c.ip === ip) n++;
    const c = { sock, ip, id: -1, says: SAYS, sayT: this.clock(), sayL: '', t0: this.clock(), heard: this.clock(), left: BURST, tl: this.clock(), st: null, seq: 0, at: 0, sent: null, wb: [], wn: 0, got: null, ms: 0, sure: false, bad: 0, u: '', p: 0, eye: 0, pm: 6, pmT: this.clock(), pmL: '', ask: 12, askT: this.clock(), first: 5, firstT: this.clock(), up: null, upT: -1e9, see: 20, seeT: this.clock(), load: 40, loadT: this.clock(), far: 5, farT: this.clock() };
    if (n >= this.perIp || this.all.size >= MAX + 40) { this.say(c, { t: 'no', why: 'full' }); this.shut(c, 4001, 'full'); return null; }
    this.all.add(c); return c;
  }
  say(c, o) { try { c.sock.send(typeof o === 'string' ? o : JSON.stringify(o)); } catch { /* already gone */ } }
  tell(o, not) { const s = JSON.stringify(o); for (const c of this.ids) if (c && c !== not) this.say(c, s); }
  shut(c, code, why) { try { c.sock.close(code, why); } catch { /* already gone */ } this.gone(c); }
  gone(c) { this.all.delete(c); if (c.id >= 0 && this.ids[c.id] === c) { const i = c.id; this.ids[i] = null; c.id = -1; this.count--; for (const q of this.ids) if (q) { q.sent.delete(i); q.got.delete(i); } this.tell({ t: '-', i }); } }

  hear(c, d) {
    if (!this.all.has(c)) return; const now = this.clock(); c.heard = now;
    // everybody may speak about 16 times a second; who floods the room has to leave
    c.left = Math.min(BURST, c.left + ((now - c.tl) / 1000) * RATE); c.tl = now; if (--c.left < 0) return this.shut(c, 4002, 'too fast');
    if (typeof d !== 'string') { const b = d instanceof ArrayBuffer ? new Uint8Array(d) : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : null; if (c.id >= 0 && b && b.length > 8 && b.length <= PART + 8 && b[0] === 255 && b[1] === 255 && b[2] === 255 && b[3] === 255) return this.piece(c, b, now); /* no position starts like this: it is not a number */ if (c.id >= 0 && b && b.length >= SIZE && b.length <= SIZE + BLOCK) this.place(c, b, now); return; }
    if (d.length > 600) return this.shut(c, 4003, 'too long'); let o; try { o = JSON.parse(d); } catch { return; } if (!o || typeof o !== 'object') return;
    if (o.t === 'hi' && c.id < 0) return this.hello(c, o); if (o.t === 'p' && c.id >= 0 && Number.isFinite(o.c)) return this.say(c, { t: 'p', c: o.c, now }); if (o.t === 'ev' && c.id >= 0) return this.event(c, o); if (o.t === 'say' && c.id >= 0) return this.chat(c, o, now); if (o.t === 'ms' && c.id >= 0) { this.chief(c, o).catch(() => {}); return; } if (this.post && c.u && MAIL.includes(o.t)) return this.mail(c, o, now); if (this.pics && c.u && c.id >= 0 && PICS.includes(o.t)) return this.photo(c, o, now); if (o.t === 'look' && c.id >= 0) { c.look = cleanLook(o.look); this.tell({ t: 'look', i: c.id, look: c.look }, c); }
  }
  // only who has the key becomes the server master. He can switch it off and on again as often as he likes.
  async chief(c, o) {
    if (!o.on) { if (c.ms) { c.ms = 0; this.tell({ t: 'ms', i: c.id, on: 0 }); } return; }
    if (!c.sure) { if (c.bad >= 5) return this.shut(c, 4007, 'key'); c.bad++; if (!this.master || typeof o.k !== 'string' || o.k.length > 60 || (await fingerprint(o.k)) !== this.master) return this.say(c, { t: 'noms' }); if (c.id < 0) return; c.sure = true; c.bad = 0; }
    c.ms = 1; this.tell({ t: 'ms', i: c.id, on: 1 }); this.safe(() => this.alarm(c));
  }
  event(c, o) {
    const to = Number.isInteger(o.to) ? this.ids[o.to] : null; if (!to || to === c || !Array.isArray(o.a) || o.a.length > 12) return;
    if (!o.a.every((e) => Array.isArray(e) && e.length > 1 && e.length <= 8 && e.every((n) => Number.isFinite(n) && Math.abs(n) < 1e6))) return; this.say(to, { t: 'ev', i: c.id, a: o.a });
  }
  chat(c, o, now) {
    const no = (why) => this.say(c, { t: 'nosay', why }), r = cleanSay(o.m); if (!r.m) return no(r.why);
    c.says = Math.min(SAYS, c.says + ((now - c.sayT) / 1000) * SAY_RATE); if (r.m === c.sayL && now - c.sayT < 8000) return no('same'); c.sayT = now; if (c.says < 1) return no('fast');
    c.says--; c.sayL = r.m; this.tell({ t: 'say', i: c.id, m: r.m }); if (this.post) this.safe(() => this.watch(this.post.chat(c.p, c.n, r.m)));
  }
  // ---------------------------------------------------------------- private messages
  safe(f, no) { try { return f(); } catch (e) { if (no) no(); return undefined; } } // the database is full or has a break: the game goes on without it
  async link(c, u) { const h = await fingerprint(u, 'device'); if (c.id < 0) return; c.u = h; this.safe(() => { c.p = this.post.person(h, c.n); this.say(c, { t: 'mail', u: this.post.fresh(c.p) }); }); }
  me(c) { if (!c.p) { c.p = this.post.person(c.u, c.n, true); for (const q of this.ids) if (q && q.u === c.u) q.p = c.p; } return c.p; }
  at(p) { const q = p ? this.ids.find((e) => e && e.p === p) : null; return q ? q.id : -1; }
  watch(r) { for (const c of this.ids) if (c && c.ms && c.eye) this.say(c, { t: 'new', r }); }
  fill(c, k, max, rate, now) { c[k] = Math.min(max, c[k] + ((now - c[k + 'T']) / 1000) * rate); c[k + 'T'] = now; return c[k] >= 1; }
  // who is meant: a person of the own inbox (p), or somebody who is online (i). With both, p counts: the place i may belong to somebody else by now.
  // Other numbers are refused, so nobody can write to strangers by guessing
  whom(c, o) {
    if (Number.isInteger(o.p) && o.p > 0) { const q = this.ids[this.at(o.p)]; return c.p && o.p !== c.p && (this.post.known(c.p, o.p) || (q && q.id === o.i)) ? { p: o.p, n: q ? q.n : this.post.name(o.p) } : { why: 'gone' }; }
    if (Number.isInteger(o.i)) { const q = this.ids[o.i]; if (!q) return { why: 'gone' }; if (!q.u) return { why: 'old' }; if (q === c || q.u === c.u) return { why: 'self' }; return { p: this.me(q), n: q.n }; }
    return { why: 'gone' };
  }
  mail(c, o, now) {
    const no = (why) => this.say(c, { t: 'nopm', why }); if (o.t === 'pm') return this.safe(() => this.letter(c, o, now, no), () => no('store'));
    if (!this.fill(c, 'ask', 12, 1, now)) return no('fast'); c.ask--;
    this.safe(() => {
      if (o.t === 'box') return this.say(c, { t: 'box', L: this.post.box(c.p).map((e) => ({ ...e, i: this.at(e.p) })) });
      if (o.t === 'all') { if (!c.ms) return; c.eye = 1; const b = Number.isInteger(o.b) ? o.b : 0; return this.say(c, { t: 'all', b, ...this.post.all({ p: Number.isInteger(o.p) ? o.p : 0, q: typeof o.q === 'string' ? o.q.trim().toLowerCase().slice(0, 40) : '', b, f: o.f === 1 || o.f === 2 ? o.f : 0 }) }); }
      const w = this.whom(c, o); if (w.why) return o.t === 'bl' ? undefined : no(w.why); this.me(c);
      if (o.t === 'rd') return this.post.read(c.p, w.p); if (o.t === 'bl') { this.post.block(c.p, w.p, o.on); return this.say(c, { t: 'bl', p: w.p, on: o.on ? 1 : 0 }); }
      const b = Number.isInteger(o.b) ? o.b : 0, r = this.post.thread(c.p, w.p, b); if (!b) this.post.read(c.p, w.p); for (const e of r.L) if (e[4] > 0) this.thumb([c], e[4]); this.say(c, { t: 'th', p: w.p, n: w.n, i: this.at(w.p), x: this.post.shut(c.p, w.p) ? 1 : 0, b, ...r });
    }, () => no('store'));
  }
  letter(c, o, now, no) {
    const r = cleanSay(o.m, PM); if (!r.m) return no(r.why); if (r.m === c.pmL && now - c.pmT < 5000) return no('same'); if (!this.fill(c, 'pm', 6, 0.7, now)) return no('fast');
    const w = this.whom(c, o); if (w.why) return no(w.why); this.me(c); if (this.post.shut(w.p, c.p)) return no('shut'); if (this.post.shut(c.p, w.p)) return no('mine');
    if (!this.post.known(c.p, w.p)) { if (!this.fill(c, 'first', 5, 1 / 60, now)) return no('many'); c.first--; } // five new people at once, then one each minute
    c.pm--; c.pmL = r.m; const m = this.post.send(c.p, c.n, w.p, w.n, r.m); this.watch(m); this.bring(c, w, m, r.m);
  }
  bring(c, w, m, t, g) {
    for (const q of this.ids) if (q && (q.p === c.p || q.p === w.p)) { const me = q.p === c.p, p = me ? w.p : c.p; this.say(q, { t: 'pm', p, n: me ? w.n : c.n, i: this.at(p), me: me ? 1 : 0, id: m[0], at: m[1], m: t, ...(g ? { g } : {}) }); }
  }
  // ---------------------------------------------------------------- photos: on the wall, and in private messages (pm)
  thumb(to, id) { const t = this.post.pics.small(id); if (!t) return; const a = new Uint8Array(5 + t.length); a[0] = 6; new DataView(a.buffer).setUint32(1, id, true); a.set(t, 5); for (const q of to) try { q.sock.send(a); } catch { /* already gone */ } }
  alarm(c) { const n = this.post.pics.waiting(), w = this.pics ? this.pics.waiting() : 0; if (n + w) for (const q of c ? [c] : this.ids) if (q && q.ms) this.say(q, { t: 'rep', n, w }); } // reported photos wait for the server master
  // may c send a photo to w? The other person has to have answered once, so nobody gets pictures from strangers
  deny(c, w) { return w.why || (this.post.shut(w.p, c.p) ? 'shut' : this.post.shut(c.p, w.p) ? 'mine' : this.post.wrote(w.p, c.p) ? '' : 'first'); }
  // a ticket for the album, and a question to it (album: text -> answer)
  ticket(...a) { return this.seal.make(...a); }
  async ask(kind, k) { return this.album(await this.ticket(kind, k, this.clock() + LIFE)); }
  away(k, n = 0) { this.ask('x', k).catch(() => { if (n < 3) setTimeout(() => this.away(k, n + 1), 20000 * (n + 1)); }); }
  photo(c, o, now) {
    const no = (why) => { c.up = null; this.say(c, { t: 'nopu', why }); }, pm = o.pm ? { pm: 1 } : {}, S = o.pm ? this.post.pics : this.pics, id = Number.isInteger(o.id) ? o.id : 0, int = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;
    this.safe(() => {
      if (o.t === 'pu' && o.far && this.album) {
        if (!int(o.n, 300, FAR) || !int(o.s, 200, SMALL) || !int(o.w, 60, WIDE) || !int(o.h, 60, WIDE)) return no('size'); if (now - c.upT < 10000 || !this.fill(c, 'far', 5, 0.05, now)) return no('fast');
        if (S.today(this.me(c)) >= (o.pm ? LDAY : DAY)) return no('day'); const w = o.pm ? this.whom(c, o) : 0, why = w && this.deny(c, w); if (why) return no(why); c.far--; c.up = { b: new Uint8Array(o.s), at: 0, s: o.s, w: o.w, h: o.h, to: w, pl: w ? '' : cleanSay(o.pl, 40).m || '', n: o.n, k: fresh(16) }; return this.say(c, { t: 'pk', at: 0 });
      }
      if (o.t === 'pd') { const u = c.up; if (!u || !u.k || u.at < u.s || u.end) return; u.end = 1; this.ask('h', u.k).then((r) => { if (c.up !== u) return; if (r !== 'yes') return no('album'); this.keep(c, u, u.b, null, this.clock()); }).catch(() => { if (c.up === u) no('album'); }); return; }
      if (o.t === 'pu') {
        if (!int(o.n, 500, BIG) || !int(o.s, 200, SMALL) || o.s >= o.n || !int(o.w, 60, SIDE) || !int(o.h, 60, SIDE)) return no('size'); if (now - c.upT < 10000) return no('fast');
        if (S.today(this.me(c)) >= (o.pm ? LDAY : DAY)) return no('day'); const w = o.pm ? this.whom(c, o) : 0, why = w && this.deny(c, w); if (why) return no(why); c.up = { b: new Uint8Array(o.n), at: 0, s: o.s, w: o.w, h: o.h, to: w, pl: w ? '' : cleanSay(o.pl, 40).m || '' }; return this.say(c, { t: 'pk', at: 0 });
      }
      if (o.t === 'pg') {
        if (!this.fill(c, 'load', 40, 8, now)) return; c.load--; const k = S.far(id, c.p, c.ms); if (k) { if (o.far && this.album) this.ticket('g', k, now + LIFE).then((tk) => this.say(c, { t: 'pv', id, tk, ...pm })).catch(() => {}); return; } const at = int(o.o, 0, BIG) ? o.o : 0, r = S.part(id, c.p, c.ms, at, DOWN); if (!r) return this.say(c, { t: 'px', id, ...pm });
        const b = new Uint8Array(13 + r.b.length), v = new DataView(b.buffer); b[0] = o.pm ? 5 : 3; v.setUint32(1, id, true); v.setUint32(5, at, true); v.setUint32(9, r.n, true); b.set(r.b, 13); try { c.sock.send(b); } catch { /* already gone */ } return;
      }
      if (!this.fill(c, 'see', 20, 2, now)) return no('fast'); c.see--;
      if (o.t === 'pf') {
        const b = Number.isInteger(o.b) ? o.b : 0, r = this.pics.page(c.p, b, c.ms, o.r); for (const [i, t] of r.T) { const a = new Uint8Array(5 + t.length); a[0] = 4; new DataView(a.buffer).setUint32(1, i, true); a.set(t, 5); try { c.sock.send(a); } catch { /* already gone */ } }
        return this.say(c, { t: 'pf', b, r: c.ms && o.r ? 1 : 0, more: r.more, L: r.L });
      }
      if (o.t === 'pr') { if (S.report(id, this.me(c))) this.alarm(); return this.say(c, { t: 'pr', id, ...pm }); }
      if (o.t === 'px') { const k = S.key(id), r = S.drop(id, c.p, c.ms); if (r && k && this.album) this.away(k); if (r && !o.pm) this.tell({ t: 'px', id }); else if (r) for (const q of this.ids) if (q && (r.includes(q.p) || q.ms)) this.say(q, { t: 'px', id, pm: 1 }); return; }
      if (o.t === 'ps' && c.ms) { S.fine(id); this.say(c, { t: 'ps', id, ...pm }); }
    }, () => no('store'));
  }
  piece(c, b, now) {
    const u = c.up, no = (why) => { c.up = null; this.say(c, { t: 'nopu', why }); }; if (!u) return; const at = new DataView(b.buffer, b.byteOffset, 8).getUint32(4, true), d = b.subarray(8);
    if (at !== u.at || at + d.length > u.b.length) return no('size'); u.b.set(d, at); u.at += d.length; if (u.at < u.b.length) return this.say(c, { t: 'pk', at: u.at });
    if (u.k) { const a = jpeg(u.b); if (!a || a[0] > 400 || a[1] > 400) return no('kind'); this.ticket('u', u.k, now + LIFE, u.n, u.w, u.h).then((tk) => { if (c.up === u) this.say(c, { t: 'pk', at: u.s, tk }); }).catch(() => no('store')); return; }
    const t = u.b.slice(0, u.s), j = u.b.slice(u.s), a = jpeg(t), q = jpeg(j); if (!a || !q || q[0] !== u.w || q[1] !== u.h || a[0] > 400 || a[1] > 400) return no('kind'); this.keep(c, u, t, j, now);
  }
  // it is complete: into the book, and to the people. Without j the large one is in the album
  keep(c, u, t, j, now) {
    const no = (why) => { c.up = null; this.say(c, { t: 'nopu', why }); };
    if (u.to) return this.safe(() => {
      const w = u.to, why = this.deny(c, w); if (why) return no(why); c.up = null; c.upT = now; const m = this.post.send(c.p, c.n, w.p, w.n, TEXT), g = this.post.pics.add(m[0], c.p, w.p, u.w, u.h, t, j, u.k); this.watch([...m, g, 0]); this.thumb(this.ids.filter((q) => q && (q.p === c.p || q.p === w.p)), g); this.bring(c, w, m, TEXT, g); this.say(c, { t: 'pu', id: g, pm: 1 });
    }, () => no('store'));
    this.safe(() => { const id = this.pics.add(this.me(c), c.n, u.pl, u.w, u.h, t, j, u.k); c.up = null; c.upT = now; this.say(c, { t: 'pu', id }); this.tell({ t: 'pn', i: c.id, id }, c); }, () => no('store'));
  }
  hello(c, o) {
    if (o.v !== VER) { this.say(c, { t: 'no', why: 'old' }); return this.shut(c, 4004, 'old'); }
    let n = cleanName(o.n); if (!n) { this.say(c, { t: 'no', why: 'name' }); return this.shut(c, 4005, 'name'); }
    if (this.count >= MAX) { this.say(c, { t: 'no', why: 'full', max: MAX }); return this.shut(c, 4001, 'full'); }
    const used = new Set(this.ids.filter(Boolean).map((q) => q.n.toLowerCase())); if (used.has(n.toLowerCase())) { const b = [...n].slice(0, 13).join('').trim(); let k = 2; while (used.has((b + ' ' + k).toLowerCase())) k++; n = b + ' ' + k; }
    // a free number, not the one that was given back just now
    let i = this.next; while (this.ids[i]) i = (i + 1) % MAX; this.next = (i + 1) % MAX;
    c.id = i; c.n = n; c.look = cleanLook(o.look); c.sent = new Map(); c.got = new Map(); this.ids[i] = c; this.count++;
    this.say(c, { t: 'in', id: i, n, max: MAX, pics: this.album ? 3 : this.pics ? 2 : 0, now: this.clock(), who: this.ids.filter((q) => q && q !== c).map((q) => (q.ms ? { i: q.id, n: q.n, look: q.look, ms: 1 } : { i: q.id, n: q.n, look: q.look })) }); this.tell({ t: '+', i, n, look: c.look }, c);
    if (this.post && typeof o.u === 'string' && /^[0-9a-f]{32}$/.test(o.u)) this.link(c, o.u).catch(() => {});
  }
  place(c, b, now) {
    const v = new DataView(b.buffer, b.byteOffset, SIZE), x = v.getFloat32(0, true), y = v.getFloat32(4, true), z = v.getFloat32(8, true);
    if (!(x > -500 && x < WORLD && y > -500 && y < WORLD && z > -200 && z < 6000)) return;
    c.st = b.slice(0, SIZE); c.x = x; c.y = y; c.seq++; c.at = now;
    if (b.length > SIZE) { c.wb.push({ n: ++c.wn, at: now, b: b.slice(SIZE) }); if (c.wb.length > KEEP) c.wb.shift(); this.pass(c, now); }
  }
  // a block goes on at once, waiting for the next tick would make everything later. Only in a crowd it waits, so that each player gets one message with all of them.
  pass(q, now) {
    const L = this.ids.filter((c) => c && c !== q && c.st && Math.abs(q.x - c.x) <= REACH && Math.abs(q.y - c.y) <= REACH); if (L.length <= FEW) for (const c of L) this.blocksTo(c, [q], now);
  }

  // sends everybody what is new. Close players at every tick, far ones (they are only a dot on the map) once a second.
  tick() {
    const now = this.clock(); for (const c of [...this.all]) { if (c.id < 0 ? now - c.t0 > HELLO : now - c.heard > SILENT) this.shut(c, 4006, 'quiet'); }
    for (const c of this.ids) {
      if (!c) continue; const L = []; for (const q of this.ids) { if (!q || q === c || !q.st) continue; const s = c.sent.get(q.id); if (s && s[0] === q.seq) continue; if (s && now - s[1] < SLOW - 20 && !(c.st && Math.abs(q.x - c.x) < NEAR && Math.abs(q.y - c.y) < NEAR)) continue; c.sent.set(q.id, [q.seq, now]); L.push(q); }
      if (!L.length) continue; const b = new Uint8Array(5 + L.length * (SIZE + 3)), v = new DataView(b.buffer); b[0] = 1; v.setUint32(1, now % 4294967296, true); let p = 5; for (const q of L) { b[p] = q.id; v.setUint16(p + 1, Math.min(65535, now - q.at), true); b.set(q.st, p + 3); p += SIZE + 3; }
      try { c.sock.send(b); } catch { /* already gone */ }
    }
    this.blocks(now);
  }
  // the traffic of the players close by, every block once
  blocks(now) {
    for (const q of this.ids) while (q && q.wb.length && now - q.wb[0].at > OLD) q.wb.shift();
    for (const c of this.ids) if (c && c.st) this.blocksTo(c, this.ids, now);
  }
  blocksTo(c, from, now) {
    const L = []; let n = 5;
    for (const q of from) { if (!q || q === c || !q.wb.length || Math.abs(q.x - c.x) > REACH || Math.abs(q.y - c.y) > REACH) continue; const g = c.got.get(q.id) || 0; for (const w of q.wb) if (w.n > g && now - w.at <= OLD) { L.push([q.id, w.b]); n += 3 + w.b.length; } c.got.set(q.id, q.wn); }
    if (!L.length) return; const b = new Uint8Array(n), v = new DataView(b.buffer); b[0] = 2; v.setUint32(1, now % 4294967296, true); let p = 5; for (const [i, w] of L) { b[p] = i; v.setUint16(p + 1, w.length, true); b.set(w, p + 3); p += 3 + w.length; }
    try { c.sock.send(b); } catch { /* already gone */ }
  }
}
