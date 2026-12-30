// The shared city: who is online, where they are, what they look like. Nothing here knows about Cloudflare or Node,
// so the same rules run online (worker.js) and on your own computer (local.mjs).
//
// Words (JSON) from a player:  {t:'hi', v, n: name, look}   {t:'look', look}
//   look = {m: person, c1, c2: colours, v: 0 or [vehicle, colour, colour], w: thing in the hand}
// Words to a player:           {t:'in', id, max, who:[{i,n,look}]}  {t:'+', i, n, look}  {t:'-', i}  {t:'look', i, look}  {t:'no', why}
//   {t:'p', c} -> {t:'p', c, now}: what time is it? All games follow this clock, so that signals, buses and daylight are the same for everybody.
//   {t:'ev', to, a: [[numbers]]} -> {t:'ev', i, a}: something happened to a vehicle or person that player "to" moves (hit, pushed). Numbers only, so it cannot be used for writing.
//   {t:'ms', on: 1, k: key} -> {t:'ms', i, on} to everybody: player i shows himself as the server master, or as a normal player again (on: 0). Without the right key: {t:'noms'}. See master.js.
//   {t:'say', m: text} -> {t:'say', i, m} to everybody online, the writer too. cleanSay() looks at the text first: {t:'nosay', why} means it was not passed on. No text is kept.
// Positions are bytes: a player sends SIZE bytes, the room sends 1, time (4 bytes), then for everybody that moved: id, age in ms (2 bytes), SIZE bytes.
// Behind the position a player may put a block: the traffic, people and police that his game moves (game/js/share.js). The room does not read it. It passes it on
// to everybody close by: 2, time (4 bytes), then for each block: id, length (2 bytes), the block.
import { fingerprint, SHAPE } from './master.js';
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
export function cleanSay(s) {
  if (typeof s !== 'string') return { why: 'empty' }; if (SHAPE.test(s) && /\d/.test(s.match(SHAPE)[0])) return { why: 'key' }; // the key of the server master, pasted into the chat by mistake
  s = s.normalize('NFC').replace(/<3/g, '\u2764\ufe0f').replace(/\s+/gu, ' ').replace(/[^\p{L}\p{M}\p{Nd}\p{Extended_Pictographic}\u200c\u200d\ufe0f\u{1f1e6}-\u{1f1ff}\u{1f3fb}-\u{1f3ff} .,!?'"\u2019\u201c\u201d()+:;&%*=/\u20b9\u0964~^$@#_-]/gu, '').replace(/(\p{M}{3})\p{M}+/gu, '$1').replace(/(.)\1{7,}/gu, '$1$1$1$1').trim();
  s = [...s].slice(0, SAY).join('').trim(); if (!/[\p{L}\p{Nd}\p{Extended_Pictographic}?!]/u.test(s)) return { why: 'empty' };
  if (/https?\b|www\b|:\/\/|\.\s?com\b|[\p{L}\d]\.(in|net|org|io|gg|ly|xyz|app|co|link|site|online|info|tv|shop|club|live)(\/|\b)/iu.test(s) || /\S@\S/.test(s)) return { why: 'link' };
  if ((s.match(/\p{Nd}/gu) || []).length > 6) return { why: 'number' };
  s = s.replace(/(?<![\p{L}\p{M}])\p{L}(?:[ .\-_*]{1,2}\p{L}(?![\p{L}\p{M}])){2,}/gu, (w) => (rude(w.replace(/[^\p{L}\p{M}]/gu, '')) ? '***' : w)); // l i k e  t h i s
  s = s.replace(/(?<![\p{L}\p{M}])(be?he?n|bah[ae]n|bhe?n|bhain|maa?|mada?r|mader|बहन|भेन|भैन|मादर)\s+(ke\s+)?(ch[ou]+d[a-z]*|चोद[\p{L}\p{M}]*)/giu, '***');
  return { m: s.replace(/[\p{L}\p{M}\p{Nd}$!*@\u200c\u200d]+(?:[.\-_*][\p{L}\p{M}\p{Nd}$!*@]+)*/gu, (w) => (rude(w) ? [...w][0] + '***' : w)) };
}
const word = (s) => (typeof s === 'string' && /^[a-z0-9_]{1,16}$/i.test(s) ? s : ''), colour = (c) => (Array.isArray(c) ? [0, 1, 2].map((i) => (Number.isFinite(c[i]) ? Math.round(Math.min(1, Math.max(0, c[i])) * 100) / 100 : 0.5)) : [0.5, 0.5, 0.5]);
export function cleanLook(o) {
  o = o && typeof o === 'object' ? o : {};
  return { m: word(o.m) || 'man', c1: colour(o.c1), c2: colour(o.c2), v: Array.isArray(o.v) && word(o.v[0]) ? [word(o.v[0]), colour(o.v[1]), colour(o.v[2])] : 0, w: word(o.w) || 0 };
}

export class Room {
  // clock: a function that gives the time in ms (the tests use their own)
  constructor(clock = Date.now, perIp = PER_IP, master = '') { this.clock = clock; this.perIp = perIp; this.master = /^[0-9a-f]{64}$/.test(master) ? master : ''; this.all = new Set(); this.ids = new Array(MAX).fill(null); this.count = 0; this.next = 0; }

  // sock = {send(text or bytes), close(code, reason)}; ip only limits how many connections one address can open and is not kept
  open(sock, ip = '') {
    if (ip.includes(':') && !ip.includes('.')) ip = ip.split(':').slice(0, 4).join(':'); // one home has very many IPv6 addresses, all with the same beginning
    let n = 0; if (ip) for (const c of this.all) if (c.ip === ip) n++;
    const c = { sock, ip, id: -1, says: SAYS, sayT: this.clock(), sayL: '', t0: this.clock(), heard: this.clock(), left: BURST, tl: this.clock(), st: null, seq: 0, at: 0, sent: null, wb: [], wn: 0, got: null, ms: 0, sure: false, bad: 0 };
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
    if (typeof d !== 'string') { const b = d instanceof ArrayBuffer ? new Uint8Array(d) : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : null; if (c.id >= 0 && b && b.length >= SIZE && b.length <= SIZE + BLOCK) this.place(c, b, now); return; }
    if (d.length > 600) return this.shut(c, 4003, 'too long'); let o; try { o = JSON.parse(d); } catch { return; } if (!o || typeof o !== 'object') return;
    if (o.t === 'hi' && c.id < 0) return this.hello(c, o); if (o.t === 'p' && c.id >= 0 && Number.isFinite(o.c)) return this.say(c, { t: 'p', c: o.c, now }); if (o.t === 'ev' && c.id >= 0) return this.event(c, o); if (o.t === 'say' && c.id >= 0) return this.chat(c, o, now); if (o.t === 'ms' && c.id >= 0) { this.chief(c, o).catch(() => {}); return; } if (o.t === 'look' && c.id >= 0) { c.look = cleanLook(o.look); this.tell({ t: 'look', i: c.id, look: c.look }, c); }
  }
  // only who has the key becomes the server master. He can switch it off and on again as often as he likes.
  async chief(c, o) {
    if (!o.on) { if (c.ms) { c.ms = 0; this.tell({ t: 'ms', i: c.id, on: 0 }); } return; }
    if (!c.sure) { if (c.bad >= 5) return this.shut(c, 4007, 'key'); c.bad++; if (!this.master || typeof o.k !== 'string' || o.k.length > 60 || (await fingerprint(o.k)) !== this.master) return this.say(c, { t: 'noms' }); if (c.id < 0) return; c.sure = true; c.bad = 0; }
    c.ms = 1; this.tell({ t: 'ms', i: c.id, on: 1 });
  }
  event(c, o) {
    const to = Number.isInteger(o.to) ? this.ids[o.to] : null; if (!to || to === c || !Array.isArray(o.a) || o.a.length > 12) return;
    if (!o.a.every((e) => Array.isArray(e) && e.length > 1 && e.length <= 8 && e.every((n) => Number.isFinite(n) && Math.abs(n) < 1e6))) return; this.say(to, { t: 'ev', i: c.id, a: o.a });
  }
  chat(c, o, now) {
    const no = (why) => this.say(c, { t: 'nosay', why }), r = cleanSay(o.m); if (!r.m) return no(r.why);
    c.says = Math.min(SAYS, c.says + ((now - c.sayT) / 1000) * SAY_RATE); if (r.m === c.sayL && now - c.sayT < 8000) return no('same'); c.sayT = now; if (c.says < 1) return no('fast');
    c.says--; c.sayL = r.m; this.tell({ t: 'say', i: c.id, m: r.m });
  }
  hello(c, o) {
    if (o.v !== VER) { this.say(c, { t: 'no', why: 'old' }); return this.shut(c, 4004, 'old'); }
    let n = cleanName(o.n); if (!n) { this.say(c, { t: 'no', why: 'name' }); return this.shut(c, 4005, 'name'); }
    if (this.count >= MAX) { this.say(c, { t: 'no', why: 'full', max: MAX }); return this.shut(c, 4001, 'full'); }
    const used = new Set(this.ids.filter(Boolean).map((q) => q.n.toLowerCase())); if (used.has(n.toLowerCase())) { const b = [...n].slice(0, 13).join('').trim(); let k = 2; while (used.has((b + ' ' + k).toLowerCase())) k++; n = b + ' ' + k; }
    // a free number, not the one that was given back just now
    let i = this.next; while (this.ids[i]) i = (i + 1) % MAX; this.next = (i + 1) % MAX;
    c.id = i; c.n = n; c.look = cleanLook(o.look); c.sent = new Map(); c.got = new Map(); this.ids[i] = c; this.count++;
    this.say(c, { t: 'in', id: i, n, max: MAX, now: this.clock(), who: this.ids.filter((q) => q && q !== c).map((q) => (q.ms ? { i: q.id, n: q.n, look: q.look, ms: 1 } : { i: q.id, n: q.n, look: q.look })) }); this.tell({ t: '+', i, n, look: c.look }, c);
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
