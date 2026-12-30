// The server master: the owner of the server shows himself in gold with a crown, whenever he likes. Everybody sees it.
// The server decides who that is (server/master.js): this file only sends the key and draws the look, so changing it here gives nobody the crown.
(function () {
  const G = window.G, R = G.R, H = G.HUD, In = G.In, N = G.Net, p = G.Player, P = G.Phys, KEY = 'jodhpur-block-city-master', hyp = Math.hypot;
  const M = (G.Master = { on: 0, COL: '#ffc61a', C1: [1, 0.74, 0.1], C2: [0.86, 0.5, 0.04], SIGN: '<em class="msign">SERVER MASTER</em>' });
  let my = {}, sent = '', quiet = 0, badge = null; try { my = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { my = {}; } const keep = () => localStorage.setItem(KEY, JSON.stringify(my));

  // ---------------------------------------------------------------- the crown
  const CR = [[0, 0.18], [0.27, 0.55], [0.5, 0], [0.73, 0.55], [1, 0.18], [0.88, 1], [0.12, 1]], CSS = `.msign{font-style:normal;font-family:Jr,sans-serif;color:#ffc61a;white-space:nowrap;margin-right:7px}.msign:before{content:'';display:inline-block;width:1.15em;height:.82em;margin-right:5px;background:currentColor;vertical-align:-.04em;clip-path:polygon(${CR.map((c) => c.map((n) => n * 100 + '%').join(' ')).join(',')})}
#ui .tags div.ms{background:linear-gradient(#ffe88a,#ffb300);color:#2b1400;border:2px solid #fff4c8 !important;padding:2px 11px 3px;text-align:center;box-shadow:0 0 16px 2px #ffb300}#ui .tags div.ms .msign{display:block;margin:0 0 -2px;font-size:15px;letter-spacing:1px;color:#8c1010}#ui .tags div.ms small{opacity:.9}#ui .msb,#ui .msb .msign{text-shadow:none}#ui .msb{display:none;font-size:19px;background:linear-gradient(#ffe88a,#ffb300);padding:1px 8px 2px;margin-top:4px;width:max-content;margin-left:auto}#ui .msb .msign{margin:0;color:#2b1400}body.touch #ui .msb{font-size:14px;padding:0 6px 1px}.menu .ply .msign{font-size:17px}`;
  { const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }
  M.crown = (x, X, Y, r) => { x.beginPath(); CR.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](X + (a - 0.5) * 2 * r, Y + (b - 0.5) * 1.6 * r)); x.closePath(); x.lineJoin = 'round'; x.lineWidth = Math.max(3, r * 0.4); x.strokeStyle = '#2b1400'; x.stroke(); x.fillStyle = M.COL; x.fill(); };

  // ---------------------------------------------------------------- on and off
  const show = () => { if (!badge) { badge = document.createElement('div'); badge.className = 'msb'; badge.innerHTML = M.SIGN; document.querySelector('#ui .tr').appendChild(badge); } badge.style.display = M.on ? 'block' : 'none'; };
  const ask = (on, k) => { sent = on ? k || my.k : ''; N.say(on ? { t: 'ms', on: 1, k: sent } : { t: 'ms', on: 0 }); };
  M.joined = () => { M.on = 0; show(); if (my.k && my.on) { quiet = 1; ask(1); } }; M.left = () => { if (M.on) { M.on = 0; show(); } };
  M.flip = () => { if (N.st !== 'in') return H.toast('Play online first'); if (!my.k) return box(); quiet = 0; ask(!M.on); };
  // the answer of the server: 1 yes, 0 a normal player again, -1 wrong key
  M.told = (v) => { if (v < 0) { M.on = 0; show(); if (my.k === sent) { my = {}; keep(); } sent = ''; quiet = 0; return H.toast('This key is not right'); } M.on = v; if (v && sent) my.k = sent; my.on = v; keep(); show(); if (!quiet) H.toast(v ? 'You are the <b>Server Master</b> now' : 'You are a normal player now'); quiet = 0; };
  // a button in the pause menu, only on a device that has the key
  M.label = () => (my.k && N.st === 'in' ? `<button data-a="ms">${M.on ? 'Switch to normal player' : 'Switch to Server Master'}</button>` : '');
  // chat words that are not sent to anybody: /master, and the key itself if it is pasted there
  const SHAPE = /^[A-Z2-7]{5}([ -]?[A-Z2-7]{5}){4}$/i, LIKE = /[A-Z0-9]{4,6}(-[A-Z0-9]{3,6}){3,}|[A-Z0-9]{5}([ -]?[A-Z0-9]{5}){4}/i; // LIKE: with a typing mistake
  M.word = (t) => { const l = t.match(LIKE), key = l && /\d/.test(l[0]); if (!key && !/^\/\s*master\b/i.test(t)) return false; G.Chat.close(); if (key) { if (!SHAPE.test(l[0])) return H.toast('This key is not right. Nobody saw it'), true; quiet = 0; ask(1, l[0]); } else if (/forget/i.test(t)) { if (M.on) ask(0); my = {}; keep(); H.toast('The key is removed from this device'); } else M.flip(); return true; };
  const box = () => { G.state = 'pause'; In.clear(); In.unlock(); const m = H.openMenu(`<div class="box pan"><h2>Server Master</h2><p>Only for the owner of the server. Paste your key:</p><input class="inp nm" type="password" maxlength="60" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Key"><p class="er"></p><button data-a="go">OK</button><button data-a="b">Back</button></div>`), i = m.querySelector('input'), go = () => { const k = i.value.trim(); if (!SHAPE.test(k)) { m.querySelector('.er').textContent = 'A key has 25 letters and digits.'; return; } H.resume(); quiet = 0; ask(1, k); };
    i.onkeydown = i.onkeyup = (e) => { e.stopPropagation(); if (e.type !== 'keydown') return; if (e.code === 'Enter') go(); if (e.code === 'Escape') H.resume(); }; i.focus(); H.onMenu(m, (a) => (a === 'go' ? go() : H.resume())); };

  // ---------------------------------------------------------------- the look: golden clothes, a ring of light on the ground and sparks. Not in missions of the story and not in the wardrobe
  const mine = () => M.on && N.st === 'in' && !G.Story.solo && !G.Dress.on && !(G.cine && G.Missions.cur);
  const gold = (o, k, after) => { const f = o[k]; o[k] = (...a) => { if (!mine()) { const r = f(...a); if (after) after(false); return r; } const c1 = p.c1, c2 = p.c2; p.c1 = M.C1; p.c2 = M.C2; try { return f(...a); } finally { p.c1 = c1; p.c2 = c2; if (after) after(true); } }; };
  const light = (x, y, z, v, a) => { const d = hyp(x - R.cam.x, y - R.cam.y); if (d > 260) return; const T = R.env.time, r = v ? Math.max(v.l, v.w) * 0.62 : 0.95, g = P.ground(x, y, z + 0.3, 0.3), low = z - g < 3; if (low) { R.sprite(1, x, y, g + 0.07, r * 1.5, 1, 0.68, 0.12, 0.5 + 0.12 * Math.sin(T * 3), 3, a); if (d < 90) R.pool(x, y, g + 1.4, g + 0.05, r + 1.6, 1, 0.66, 0.16, 0.34); } if (d > 90) return;
    for (let i = 0; i < 7; i++) { const k = (T * 0.45 + i / 7) % 1, b = i * 2.4 + T * 0.8, q = r * (v ? 0.95 : 0.72); R.sprite(1, x + Math.cos(b) * q, y + Math.sin(b) * q, z + 0.1 + k * (v ? v.h + 0.5 : 2), 0.13 + 0.07 * Math.sin(k * 3.14), 1, 0.84, 0.36, Math.sin(k * 3.14), 1); } };
  gold(G.Veh, 'draw'); gold(p, 'draw', (on) => { if (!on || p.hide || p.ride || p.dead || (!p.veh && (p.fp || p.bino || p.scope)) || (p.veh && p.fp)) return; const v = p.veh; light(v ? v.x : p.x, v ? v.y : p.y, v ? v.z : p.z, v && v.d, v ? v.a : p.a); });
  gold(N, 'draw', () => { if (N.st !== 'in' || G.Story.solo || (G.cine && G.Missions.cur)) return; for (const q of N.all.values()) if (q.ms && q.x !== undefined && q.buf.length && q.rb === undefined && !(q.host >= 0) && !(q.f & 8) && R.visSphere(q.x, q.y, q.z + 1, 4)) light(q.x, q.y, q.z, q.inCar && q.car.d, q.a); });
})();
