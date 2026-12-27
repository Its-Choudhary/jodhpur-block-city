// Builder mode: go to real coordinates, see where you stand and what you look at, tell it to your AI, save clean pictures.
//   In the game: key N, or "Go to coordinates" in the menu "Famous places".
//   From outside: ...github.io/jodhpur-block-city/?at=26.29451,73.02431&heading=90&hour=20      (also &up=30 to stand 30 m high)
// Headings are compass degrees as in Street View: 0 north, 90 east, 180 south, 270 west.
(function () {
  const G = window.G, R = G.R, W = G.W, P = G.Phys, LM = G.LM, In = G.In, B = (G.Builder = { on: false, spot: null, pic: 0 }), hy = Math.hypot;
  const SITE = 'https://its-choudhary.github.io/jodhpur-block-city/', NAMES = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  const num = (v, n = 1) => (+v).toFixed(n), side = (h) => NAMES[Math.round(h / 45) % 8];
  let el = null, tick = 0, seen = null;

  // text -> { x, y, heading } or { err }. Takes "26.2945, 73.0243", 26°17'40"N 73°01'27"E, game metres, and links from Google Maps, Street View or OpenStreetMap
  B.parse = (text) => {
    const s = String(text || '').trim(), n = '(-?\\d+(?:\\.\\d+)?)', find = (re) => { const m = s.match(new RegExp(re, 'i')); return m && [+m[1], +m[2]]; };
    if (!s) return { err: 'Type or paste two numbers first.' };
    if (/goo\.gl|g\.co\//i.test(s)) return { err: 'This short link has no numbers in it. Open it, then copy the coordinates of the place.' };
    const d = s.match(/(\d+)\s*°\s*(\d+)\s*['′’]\s*([\d.]+)\s*["″”]?\s*N[\s,]*(\d+)\s*°\s*(\d+)\s*['′’]\s*([\d.]+)\s*["″”]?\s*E/i);
    let q = d ? [+d[1] + d[2] / 60 + d[3] / 3600, +d[4] + d[5] / 60 + d[6] / 3600] : /,3a,|map_action=pano/.test(s) ? find(`@${n},${n}`) || find(`viewpoint=${n}(?:,|%2C)${n}`) : find(`!3d${n}!4d${n}`);
    q = q || find(`mlat=${n}&(?:amp;)?mlon=${n}`) || find(`#map=[\\d.]+/${n}/${n}`) || find(`[?&](?:at|q|query|ll|viewpoint)=${n}(?:,|%2C)\\+?${n}`) || find(`@${n},${n}`) || (/^https?:/i.test(s) ? null : find(`${n}[\\s,;]+${n}`));
    if (!q) return { err: 'No coordinates found in this text. It should look like 26.2945, 73.0243' };
    let [a, b] = q; if (a > 70 && a < 76 && b > 24 && b < 29) [a, b] = [b, a]; // written the other way round
    const [x, y] = a > 180 || b > 180 ? [a, b] : G.geo(a, b), h = s.match(/,([\d.]+)h,/) || s.match(/heading=([\d.]+)/);
    if (!(x > 0 && y > 0 && x < W.w && y < W.h)) return { err: 'This place is outside the map of the game. The map goes from 26.21 to 26.375 north and 72.93 to 73.115 east.' };
    return { x, y, heading: h ? +h[1] % 360 : undefined };
  };

  // stand at this place. Inside a house you get to the nearest road and look at it. Then done(metres from the place)
  B.go = (q, done) => {
    if (G.Missions.cur || G.Police.level) { G.HUD.toast('Finish the mission or lose the police first.'); return; }
    let { x, y } = q, a = q.heading === undefined ? G.Player.yaw || 0 : G.fromCompass(q.heading); const inside = LM.K.inH(x, y, 0.8), o = {};
    if (inside && !q.up) { const e = W.nearestEdge(x, y, 120, () => true); if (e) { W.edgeAt(e.e * 2, e.s, o); x = o.x; y = o.y; if (q.heading === undefined) a = Math.atan2(q.y - y, q.x - x); } }
    B.spot = { x: q.x, y: q.y, z: W.terr(q.x, q.y) }; B.on = true; panel();
    G.Game.travel(x, y, a, () => { const p = G.Player; p.yaw = p.a = a; if (q.up) { if (!p.fly) In.sim('fly', 1); p.z = W.terr(x, y) + q.up; } const m = hy(p.x - q.x, p.y - q.y); G.HUD.toast(m > 3 ? `The place is ${Math.round(m)} m to the ${NAMES[Math.round(G.compass(Math.atan2(q.y - p.y, q.x - p.x)) / 45) % 8]}. The light shows it.` : 'You are there. The ring on the ground is the place.'); if (done) done(m); });
  };

  B.ask = () => { style();
    const H = G.HUD, m = H.openMenu(`<div class="box pan"><h2>Go to coordinates</h2><p>Paste the two numbers of a real place, or a map link.</p><p>Google Maps: right click on the place (phone: press long) and copy the numbers. OpenStreetMap: right click, "Show address".</p><input class="inp" type="text" inputmode="text" autocomplete="off" spellcheck="false" placeholder="26.2945, 73.0243"><p class="er"></p><button data-a="go">Go there</button><button data-a="b">Back</button></div>`), i = m.querySelector('input');
    for (const k of ['keydown', 'keyup']) i.addEventListener(k, (e) => { e.stopPropagation(); if (k === 'keydown' && e.key === 'Enter') act('go'); if (k === 'keydown' && e.key === 'Escape') act('b'); });
    const act = (a) => { if (a === 'b') return H.back(); const q = B.parse(i.value); if (q.err) { m.querySelector('.er').textContent = q.err; return; } if (G.state === 'title') G.Game.play(G.Game.has() ? true : null); else H.resume(); H.closeMenu(); G.state = 'play'; In.lock(); B.go(q); };
    H.onMenu(m, act); setTimeout(() => i.focus(), 60);
  };

  // what is in the middle of the picture
  B.look = () => {
    const c = R.cam, cp = Math.cos(c.pitch), d = [Math.cos(c.yaw) * cp, Math.sin(c.yaw) * cp, Math.sin(c.pitch)], p = G.Player, s0 = Math.max(0.6, hy(c.x - p.x, c.y - p.y) + 0.6); let x, y, z, hit = '';
    for (let s = s0; s < 260; s += s < 40 ? 0.2 : 0.5) { x = c.x + d[0] * s; y = c.y + d[1] * s; z = c.z + d[2] * s; if (z <= W.terr(x, y) + 0.03) { hit = 'ground'; break; } if (P.solidAt(x, y, z)) { hit = 'solid'; break; } }
    if (!hit) return null; const o = { hit, x, y, z, up: z - W.terr(x, y), far: hy(x - p.x, y - p.y), house: -1, place: B.place(x, y) }; if (hit === 'solid') W.bGrid.each(x - 1, y - 1, x + 1, y + 1, (i) => { if (o.house >= 0 || W.bKind[i] === 255) return; for (const [u, v] of [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) if (G.inPoly(x + u, y + v, W.bXY, W.bPt[i], W.bPt[i + 1])) o.house = i; });
    return o;
  };
  B.place = (x, y) => { let r = null, b = 1e9; for (const d of LM.defs) { const e = hy(d.x - x, d.y - y); if (e < d.r && d.r < b && !/^(looks|heights)/.test(d.id)) { b = d.r; r = d; } } return r; };

  const lines = () => { const p = G.Player, c = R.cam, [la, lo] = G.real(p.x, p.y), h = G.compass(c.yaw), l = (seen = B.look()), q = B.place(p.x, p.y), f = (d) => `${d.id}${d.src ? ', file ' + d.src + '.js' : ''}`;
    const L = [['Real place', `${num(la, 6)}, ${num(lo, 6)}`], ['Game place', `x ${num(p.x)}  y ${num(p.y)}  height ${num(p.z - W.terr(p.x, p.y))} m`], ['Looking', `${side(h)}, heading ${Math.round(h)}`], ['Built by hand', q ? f(q) : 'no, this spot is free']];
    if (l) { const [a, b] = G.real(l.x, l.y); L.push(['In the middle', `${l.house >= 0 ? `map house ${l.house}, ${num(W.bH[l.house] / 4)} m high` : l.hit === 'ground' ? 'ground' : 'a shape' + (l.place ? ' of ' + l.place.id : '')}, ${num(l.far)} m away, ${num(l.up)} m up`], ['', `x ${num(l.x)}  y ${num(l.y)}  =  ${num(a, 6)}, ${num(b, 6)}`]); } return L; };
  const at = () => G.real(G.Player.x, G.Player.y).map((v) => num(v, 6)).join(' ');
  const link = () => { const p = G.Player, [la, lo] = G.real(p.x, p.y); return `?at=${num(la, 6)},${num(lo, 6)}&heading=${Math.round(G.compass(R.cam.yaw))}&hour=${num(G.tod)}`; };
  B.text = () => 'I stand here in the game Jodhpur Block City:\n' + lines().map(([k, v]) => (k ? k + ': ' : '   at ') + v).join('\n') + '\nOpen the same view: ' + SITE + link() + `\nCommands in the project folder: npm run where -- ${at()}   |   npm run shot -- ${at()} --heading ${Math.round(G.compass(R.cam.yaw))}   |   npm run go -- ${at()}`;

  const copy = async (t) => { try { await navigator.clipboard.writeText(t); return true; } catch { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* not allowed here */ } a.remove(); return ok; } };
  B.act = async (k) => {
    if (k === 'copy') G.HUD.toast((await copy(B.text())) ? 'Copied. Paste it to your AI and write what is wrong here.' : 'This browser does not allow copying.');
    else if (k === 'pic') B.pic = 2;
    else if (k === 'time') { G.tod = (Math.floor(G.tod / 3) * 3 + 3) % 24; G.HUD.toast('Time: ' + G.tod + ':00'); }
    else if (k === 'again') location.search = link();
    else if (k === 'go') { if (G.state === 'play') { G.HUD.pause(); B.ask(); } }
    else if (k === 'x') { B.on = false; panel(); }
  };
  const style = () => { if (document.getElementById('bldcss')) return; const st = document.createElement('style'); st.textContent = `.bld{position:absolute;right:22px;top:150px;width:390px;padding:10px 14px;font-size:19px;line-height:1.16}.bld i{font-style:normal;color:#ffd36b;display:block}.bld div{margin-bottom:5px}.bld .bt{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin:8px 0 0}.bld button{font:19px Jr;color:#fff6e2;background:#2a3d72;border:2px solid #5d86c8;padding:4px 8px;text-align:left;cursor:pointer;pointer-events:auto;text-shadow:none}.bld button b{color:#ffd36b;font-weight:400;margin-right:6px}.menu .inp{width:100%;font:26px Jr;color:#1d2b52;background:#fff6e2;border:3px solid #e8c48f;padding:8px 12px;margin:6px 0}.menu .er{color:#ffb08a;min-height:22px}
body.touch .bld{right:auto;top:auto;left:50%;bottom:4px;transform:translateX(-50%);width:min(44vw,360px);font-size:12px;padding:5px 8px;line-height:1.1}body.touch .bld div{margin-bottom:1px}body.touch .bld i{display:inline}body.touch .bld i::after{content:": "}body.touch .bld .bt{grid-template-columns:repeat(5,1fr);gap:4px;margin-top:4px}body.touch .bld button{font-size:13px;padding:6px 2px;text-align:center}body.touch .bld button b,body.touch .bld .k5,body.touch .bld .k3,body.touch .bld .ag{display:none}`; st.id = 'bldcss'; document.head.appendChild(st); };
  const panel = () => { style();
    if (!el) { el = document.createElement('div'); el.className = 'bld pan'; el.innerHTML = '<div class="tx"></div><div class="bt"><button data-k="copy"><b>I</b>Copy for AI</button><button data-k="pic"><b>O</b>Picture</button><button data-k="time"><b>L</b>Time</button><button data-k="go"><b>U</b>Go to</button><button data-k="again" class="ag"><b>Y</b>Load again</button><button data-k="x"><b>N</b>Close</button></div>'; for (const b of el.querySelectorAll('button')) b.addEventListener('click', () => B.act(b.dataset.k)); document.getElementById('ui').appendChild(el); }
    el.style.display = B.on ? '' : 'none'; tick = 0; if (!B.on) B.spot = null;
  };

  B.keys = () => { if (G.state !== 'play') return; if (In.hit('bld')) { B.on = !B.on; panel(); if (B.on) G.HUD.toast('Builder mode. N closes it.'); } if (B.on) for (const [k, a] of [['bcopy', 'copy'], ['bpic', 'pic'], ['btime', 'time'], ['bgo', 'go'], ['bagain', 'again']]) if (In.hit(k)) B.act(a); };
  // before the picture is drawn: a column of light over the place you asked for (not while a picture is saved)
  B.mark = () => { if (!B.on || !B.spot || B.pic) return; const s = B.spot, d = hy(s.x - R.cam.x, s.y - R.cam.y); if (d > 260) return; const w = 0.5 + d * 0.012; if (hy(s.x - G.Player.x, s.y - G.Player.y) > 7) for (let i = 0; i < 16; i++) R.sprite(1, s.x, s.y, s.z + 0.4 + i * 0.9, w * 1.6, 1, 0.78, 0.25, 0.5 - i * 0.024, 0, 0); R.sprite(1, s.x, s.y, s.z + 0.12, 1.4, 1, 0.7, 0.2, 0.7, 3, 0); };
  // after the picture is drawn
  B.draw = (dt) => {
    if (B.pic && --B.pic === 0) { const p = G.Player, [la, lo] = G.real(p.x, p.y), name = `jodhpur_${num(la, 5)}_${num(lo, 5)}_heading${Math.round(G.compass(R.cam.yaw))}_${Math.floor(G.tod)}h.jpg`; document.getElementById('game').toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; B.last = { name, size: b.size }; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); G.HUD.toast('Picture saved: ' + name); }, 'image/jpeg', 0.92); }
    if (!B.on || !el || G.state !== 'play') { if (el && B.on) el.style.display = G.state === 'play' ? '' : 'none'; return; } if ((tick -= dt) > 0) return; tick = 0.25; el.style.display = '';
    el.firstChild.innerHTML = lines().map(([k, v], i) => `<div class="k${i}">${k ? `<i>${k}</i>` : ''}${v}</div>`).join('');
  };
  // an address with ?at=... opens the game right there
  B.fromLink = () => { const u = new URLSearchParams(location.search), at = u.get('at'); if (!at) return; const q = B.parse(at); if (q.err) { G.HUD.toast(q.err); return; } if (u.get('heading') !== null) q.heading = ((+u.get('heading') || 0) + 360) % 360; if (u.get('hour')) G.tod = Math.min(23.99, Math.max(0, +u.get('hour') || 0)); if (u.get('up')) q.up = Math.min(400, Math.max(0, +u.get('up') || 0)); G.Game.play(G.Game.has() ? true : null); if (u.get('hour')) G.tod = Math.min(23.99, Math.max(0, +u.get('hour') || 0)); addEventListener('pointerdown', () => G.Snd && G.Snd.resume && G.Snd.resume(), { once: true }); B.go(q); };
})();
