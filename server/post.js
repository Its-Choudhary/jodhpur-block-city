// The post office: private messages from player to player, kept in the database of the server, and the view of the server master.
// It needs one function, sql(query, ...values) -> rows. The same SQL runs on Cloudflare (worker.js) and on your own computer (local.mjs).
//
// Who is who: a game makes one long random number and keeps it on its device. The server keeps only the fingerprint of it, so an inbox belongs to a device and not to a name:
// somebody else with the same name does not get it. A person is written down only when he opens a conversation or somebody opens one with him.
//
// Every line of the chat and every private message is kept: the newest KEEP. Other players never get to see a private message. The server master can read all of them,
// and the game tells everybody so in the inbox. Please keep it like that: nobody should be read without knowing it.
import { Letters } from './photos.js';
export const PM = 200, KEEP = 200000, PAGE = 40, ALL = 50; // letters of a message, messages kept, messages of one page, lines of one page of the master
const MAKE = [
  'CREATE TABLE IF NOT EXISTS people (id INTEGER PRIMARY KEY AUTOINCREMENT, u TEXT NOT NULL UNIQUE, n TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS msg (id INTEGER PRIMARY KEY AUTOINCREMENT, k TEXT NOT NULL, a INTEGER NOT NULL, an TEXT NOT NULL, b INTEGER NOT NULL, bn TEXT NOT NULL, m TEXT NOT NULL, at INTEGER NOT NULL)', // k: '' for the chat, '3-17' for the messages between 3 and 17
  'CREATE INDEX IF NOT EXISTS msg_k ON msg (k, id)',
  'CREATE TABLE IF NOT EXISTS box (p INTEGER NOT NULL, q INTEGER NOT NULL, last INTEGER NOT NULL, un INTEGER NOT NULL, x INTEGER NOT NULL, PRIMARY KEY (p, q)) WITHOUT ROWID', // the inbox of p: last message with q, how many are new, x: p does not want to hear from q
];
const pair = (a, b) => (a < b ? a + '-' + b : b + '-' + a);

export class Post {
  constructor(sql, clock = Date.now) { this.sql = sql; this.clock = clock; for (const q of MAKE) sql(q); this.pics = new Letters(sql, clock); }
  one(q, ...v) { return this.sql(q, ...v)[0]; }
  // the number of a person, 0: never wrote or got anything. make: write him down now
  person(u, n, make) {
    const r = this.one('SELECT id, n FROM people WHERE u = ?', u); if (r) { if (r.n !== n) this.sql('UPDATE people SET n = ? WHERE id = ?', n, r.id); return r.id; }
    return make ? this.one('INSERT INTO people (u, n) VALUES (?, ?) RETURNING id', u, n).id : 0;
  }
  name(p) { const r = this.one('SELECT n FROM people WHERE id = ?', p); return r ? r.n : ''; }
  keep(k, a, an, b, bn, m) {
    const at = this.clock(), id = this.one('INSERT INTO msg (k, a, an, b, bn, m, at) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id', k, a, an, b, bn, m, at).id;
    if (id % 500 === 0 && id > KEEP) this.sql('DELETE FROM msg WHERE id <= ?', id - KEEP); return { id, at };
  }
  chat(a, an, m) { const r = this.keep('', a, an, 0, '', m); return [r.id, r.at, a, an, 0, '', m]; }
  known(p, q) { return !!this.one('SELECT 1 AS y FROM box WHERE p = ? AND q = ? AND last > 0', p, q); }
  shut(p, q) { const r = this.one('SELECT x FROM box WHERE p = ? AND q = ?', p, q); return !!(r && r.x); } // p does not want to hear from q
  wrote(a, b) { return !!this.one('SELECT 1 AS y FROM msg WHERE k = ? AND a = ? LIMIT 1', pair(a, b), a); } // a has written to b at least once
  block(p, q, on) { this.sql('INSERT INTO box (p, q, last, un, x) VALUES (?, ?, 0, 0, ?) ON CONFLICT (p, q) DO UPDATE SET x = excluded.x, un = CASE WHEN excluded.x THEN 0 ELSE un END', p, q, on ? 1 : 0); }
  send(a, an, b, bn, m) {
    const r = this.keep(pair(a, b), a, an, b, bn, m), up = 'INSERT INTO box (p, q, last, un, x) VALUES (?, ?, ?, ?, 0) ON CONFLICT (p, q) DO UPDATE SET last = excluded.last, un = CASE WHEN excluded.un THEN un + 1 ELSE 0 END';
    this.sql(up, a, b, r.id, 0); this.sql(up, b, a, r.id, 1); return [r.id, r.at, a, an, b, bn, m];
  }
  read(p, q) { this.sql('UPDATE box SET un = 0 WHERE p = ? AND q = ? AND un > 0', p, q); }
  fresh(p) { return p ? this.one('SELECT COALESCE(SUM(un), 0) AS s FROM box WHERE p = ?', p).s : 0; }
  box(p) { return p ? this.sql('SELECT box.q AS p, people.n AS n, box.un AS u, box.x AS x, msg.a AS a, msg.m AS m, msg.at AS at FROM box JOIN people ON people.id = box.q LEFT JOIN msg ON msg.id = box.last WHERE box.p = ? AND box.last > 0 ORDER BY box.last DESC LIMIT 60', p).map((r) => ({ p: r.p, n: r.n, u: r.u, x: r.x, me: r.a === p ? 1 : 0, m: r.m || '', at: r.at || 0 })) : []; }
  // one page of the messages between p and q, the oldest first: number, mine, text, time, number of the photo (-1: reported); before: only older ones than this number
  thread(p, q, before) { const L = this.sql('SELECT msg.id AS id, msg.a AS a, msg.m AS m, msg.at AS at, CASE WHEN ppic.x = 1 THEN -1 ELSE COALESCE(ppic.id, 0) END AS g FROM msg LEFT JOIN ppic ON ppic.msg = msg.id WHERE msg.k = ? AND msg.id < ? ORDER BY msg.id DESC LIMIT ?', pair(p, q), before || 9e15, PAGE + 1); return { more: L.length > PAGE ? 1 : 0, L: L.slice(0, PAGE).reverse().map((r) => [r.id, r.a === p ? 1 : 0, r.m, r.at, r.g]) }; }
  // only for the server master: everything, or only one person (p), or only lines with a word (q) in the text or in a name, f: 1 only photos, 2 only reported ones
  all({ p, q, b, f }) {
    const w = ['msg.id < ?'], v = [b || 9e15]; if (f) w.push(f === 2 ? 'ppic.x = 1' : 'ppic.id > 0'); if (p) { w.push('(msg.a = ? OR msg.b = ?)'); v.push(p, p); } if (q) { w.push('(instr(lower(m), ?) OR instr(lower(an), ?) OR instr(lower(bn), ?))'); v.push(q, q, q); }
    const L = this.sql(`SELECT msg.id AS id, msg.at AS at, msg.a AS a, an, msg.b AS b, bn, m, ppic.id AS g, ppic.x AS x FROM msg ${f ? '' : 'LEFT '}JOIN ppic ON ppic.msg = msg.id WHERE ${w.join(' AND ')} ORDER BY msg.id DESC LIMIT ?`, ...v, ALL + 1); return { more: L.length > ALL ? 1 : 0, L: L.slice(0, ALL).reverse().map((r) => [r.id, r.at, r.a, r.an, r.b, r.bn, r.m, ...(r.g ? [r.g, r.x === 1 ? 1 : 0] : [])]) };
  }
}
