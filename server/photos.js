// The photo wall: photos that players took with the phone in the game and share with the city. Kept in the database of the server.
// It needs the same function as post.js, sql(query, ...values) -> rows. Pictures go in and out as Uint8Array.
//
// Only JPEG pictures without extra data are taken, so no file can carry a place or a camera name along. Who shared a photo can take it back, other players can report it:
// after HIDE reports by different people nobody sees it until the server master has looked at it. The game says so on the page where a photo is shared. Please keep it like that.
export const BIG = 170000, SMALL = 6500, SIDE = 1600, PAGE = 6, KEEP = 1500, DAY = 20, HIDE = 3; // bytes of a photo with its small one, bytes of the small one, longest side, photos of one page, photos kept, photos of one player in 24 hours
const MAKE = [
  'CREATE TABLE IF NOT EXISTS pic (id INTEGER PRIMARY KEY AUTOINCREMENT, a INTEGER NOT NULL, n TEXT NOT NULL, at INTEGER NOT NULL, pl TEXT NOT NULL, w INTEGER NOT NULL, h INTEGER NOT NULL, t BLOB NOT NULL, j BLOB NOT NULL, r INTEGER NOT NULL DEFAULT 0, x INTEGER NOT NULL DEFAULT 0)', // r: reports, x: 0 shown, 1 hidden, 2 looked at and fine
  'CREATE INDEX IF NOT EXISTS pic_a ON pic (a, at)',
  'CREATE TABLE IF NOT EXISTS picrep (pic INTEGER NOT NULL, p INTEGER NOT NULL, PRIMARY KEY (pic, p)) WITHOUT ROWID',
];
const bytes = (b) => (b instanceof Uint8Array ? b : new Uint8Array(b));
// a plain JPEG? Gives [width, height], or 0. Parts that carry other data (camera, place, comments) are refused, and so is anything behind the end of the picture.
export function jpeg(b) {
  const n = b.length; if (n < 120 || b[0] !== 0xff || b[1] !== 0xd8 || b[n - 2] !== 0xff || b[n - 1] !== 0xd9) return 0; let p = 2, size = 0;
  while (p + 4 < n) {
    if (b[p] !== 0xff) return 0; const m = b[p + 1], l = (b[p + 2] << 8) | b[p + 3]; if (l < 2 || p + 2 + l > n) return 0;
    if ((m >= 0xc0 && m <= 0xc2) && l >= 8) size = [(b[p + 7] << 8) | b[p + 8], (b[p + 5] << 8) | b[p + 6]];
    else if (!(m === 0xe0 || m === 0xe2 || m === 0xdb || m === 0xc4 || m === 0xdd || m === 0xda) || (m === 0xe2 && l > 4000)) return 0; // e2: colours
    p += 2 + l; if (m !== 0xda) continue; if (!size) return 0;
    for (let i = p; i < n - 2; i++) if (b[i] === 0xff && b[i + 1] === 0xd9) return 0; return size;
  }
  return 0;
}

export class Photos {
  constructor(sql, clock = Date.now) { this.sql = sql; this.clock = clock; for (const q of MAKE) sql(q); }
  one(q, ...v) { return this.sql(q, ...v)[0]; }
  today(a) { return this.one('SELECT COUNT(*) AS c FROM pic WHERE a = ? AND at > ?', a, this.clock() - 86400000).c; }
  add(a, n, pl, w, h, t, j) {
    const id = this.one('INSERT INTO pic (a, n, at, pl, w, h, t, j) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id', a, n, this.clock(), pl, w, h, t, j).id;
    if (id > KEEP) { this.sql('DELETE FROM pic WHERE id <= ?', id - KEEP); this.sql('DELETE FROM picrep WHERE pic <= ?', id - KEEP); } return id;
  }
  // one page, the newest first. before: only older ones. boss: also the hidden ones, rep: only those that somebody reported
  page(p, before, boss, rep) {
    const L = this.sql(`SELECT id, a, n, at, pl, w, h, r, x, t FROM pic WHERE id < ?${boss ? '' : ' AND (x <> 1 OR a = ?)'}${boss && rep ? ' AND r > 0 AND x <> 2' : ''} ORDER BY id DESC LIMIT ?`, before || 9e15, ...(boss ? [] : [p]), PAGE + 1);
    return { more: L.length > PAGE ? 1 : 0, L: L.slice(0, PAGE).map((r) => ({ id: r.id, n: r.n, at: r.at, pl: r.pl, w: r.w, h: r.h, me: r.a === p ? 1 : 0, x: r.x === 1 ? 1 : 0, ...(boss ? { r: r.r } : {}) })), T: L.slice(0, PAGE).map((r) => [r.id, bytes(r.t)]) };
  }
  part(id, p, boss, o, len) { const r = this.one('SELECT a, x, length(j) AS n, substr(j, ?, ?) AS b FROM pic WHERE id = ?', o + 1, len, id); return r && (boss || r.x !== 1 || r.a === p) ? { n: r.n, b: bytes(r.b) } : null; }
  report(id, p) {
    const r = this.one('SELECT a, x FROM pic WHERE id = ?', id); if (!r || r.a === p || this.one('SELECT 1 AS y FROM picrep WHERE pic = ? AND p = ?', id, p)) return false;
    this.sql('INSERT INTO picrep (pic, p) VALUES (?, ?)', id, p); this.sql('UPDATE pic SET r = r + 1, x = CASE WHEN x = 0 AND r + 1 >= ? THEN 1 ELSE x END WHERE id = ?', HIDE, id); return true;
  }
  drop(id, p, boss) { const r = this.one('SELECT a FROM pic WHERE id = ?', id); if (!r || (!boss && r.a !== p)) return false; this.sql('DELETE FROM pic WHERE id = ?', id); this.sql('DELETE FROM picrep WHERE pic = ?', id); return true; }
  waiting() { return this.one('SELECT COUNT(*) AS c FROM pic WHERE r > 0 AND x <> 2').c; }
  fine(id) { this.sql('UPDATE pic SET x = 2 WHERE id = ?', id); } // the server master has looked at it: it stays, whatever is reported
}

// Photos in private messages: real pictures from the camera or the gallery of a phone, for one person only. They have a table of their own, so the photo wall can never show one.
// x: 0 shown, 1 the other person reported it: nobody but the server master sees it until he has looked, 2 looked at and fine. The window where a photo is sent says who can see it.
export const LKEEP = 3000, LDAY = 40, TEXT = '[Photo]'; // photos kept, photos of one person in 24 hours, the line that old versions of the game show
export class Letters {
  constructor(sql, clock = Date.now) {
    this.sql = sql; this.clock = clock; sql('CREATE TABLE IF NOT EXISTS ppic (id INTEGER PRIMARY KEY AUTOINCREMENT, msg INTEGER NOT NULL UNIQUE, a INTEGER NOT NULL, b INTEGER NOT NULL, at INTEGER NOT NULL, w INTEGER NOT NULL, h INTEGER NOT NULL, t BLOB NOT NULL, j BLOB NOT NULL, x INTEGER NOT NULL DEFAULT 0)'); sql('CREATE INDEX IF NOT EXISTS ppic_a ON ppic (a, at)');
  }
  one(q, ...v) { return this.sql(q, ...v)[0]; }
  today(a) { return this.one('SELECT COUNT(*) AS c FROM ppic WHERE a = ? AND at > ?', a, this.clock() - 86400000).c; }
  add(msg, a, b, w, h, t, j) { const id = this.one('INSERT INTO ppic (msg, a, b, at, w, h, t, j) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id', msg, a, b, this.clock(), w, h, t, j).id; if (id > LKEEP) this.sql('DELETE FROM ppic WHERE id <= ?', id - LKEEP); return id; }
  may(r, p, boss) { return !!r && (!!boss || (p > 0 && r.x !== 1 && (r.a === p || r.b === p))); }
  small(id) { const r = this.one('SELECT t FROM ppic WHERE id = ?', id); return r ? bytes(r.t) : null; }
  part(id, p, boss, o, len) { const r = this.one('SELECT a, b, x, length(j) AS n, substr(j, ?, ?) AS d FROM ppic WHERE id = ?', o + 1, len, id); return this.may(r, p, boss) ? { n: r.n, b: bytes(r.d) } : null; }
  report(id, p) { const r = this.one('SELECT b, x FROM ppic WHERE id = ?', id); if (!r || r.b !== p || r.x) return false; this.sql('UPDATE ppic SET x = 1 WHERE id = ?', id); return true; }
  // who sent it can delete it for both, but not after it was reported. Gives the two people, or null
  drop(id, p, boss) { const r = this.one('SELECT msg, a, b, x FROM ppic WHERE id = ?', id); if (!r || (!boss && (r.a !== p || r.x === 1))) return null; this.sql('DELETE FROM ppic WHERE id = ?', id); this.sql('UPDATE msg SET m = ? WHERE id = ?', '[Photo deleted]', r.msg); return [r.a, r.b]; }
  fine(id) { this.sql('UPDATE ppic SET x = 2 WHERE id = ?', id); }
  waiting() { return this.one('SELECT COUNT(*) AS c FROM ppic WHERE x = 1').c; }
}
