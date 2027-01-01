// The photo wall "City photos": players share photos that they took with the phone in the game (phone.js), everybody online can look at them.
// The server keeps them (server/photos.js). Only photos of the game can be shared, not files of the device. A photo travels in small parts, so that the city goes on smoothly.
(function () {
  const G = window.G, N = G.Net, H = G.HUD, F = (G.Feed = { on: 0, un: 0, L: [] }), now = () => performance.now(), PART = 8000, small = new Map(), big = new Map(), files = new Map(), SIDE = 1280;
  const WHY = { fast: 'Please wait a little, then share the next one', day: 'You shared 20 photos today. Tomorrow you can share more', size: 'This photo is too large', kind: 'This photo cannot be shared', store: 'The server cannot keep photos right now' };
  let sock = null, view = null, last = 0;
  F.can = () => !!F.on && N.st === 'in'; F.joined = (o) => { F.on = o.pics | 0; if (sock) sock.fail('lost'); }; F.left = () => { F.on = 0; if (sock) sock.fail('lost'); };
  const url = (m, id, b) => { const o = m.get(id); if (o) URL.revokeObjectURL(o); const f = new Blob([b], { type: 'image/jpeg' }), u = URL.createObjectURL(f); m.set(id, u); if (m === big) { files.set(id, f); if (files.size > 8) files.delete(files.keys().next().value); } if (m.size > (m === big ? 6 : 160)) { const [k, v] = m.entries().next().value; URL.revokeObjectURL(v); m.delete(k); } return u; };
  const ago = (t) => { const m = Math.max(0, Math.round((G.Share.time() - t) / 60000)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + (m < 2160 ? ' day ago' : ' days ago'); };
  const el = (t, c, up, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt !== undefined) e.textContent = txt; if (up) up.appendChild(e); return e; };

  // ---------------------------------------------------------------- share
  // only the parts that make up the picture. An iPhone adds blocks of its own (size, colour notes) to everything it saves, and the server takes nothing but plain pictures
  const plain = (b) => { const o = [b.subarray(0, 2)]; let p = 2; while (p + 4 < b.length && b[p] === 255 && b[p + 1] !== 0xda) { const m = b[p + 1], l = (b[p + 2] << 8) | b[p + 3], e = p + 2 + l; if (!(m === 0xfe || (m > 0xe0 && m < 0xf0 && !(m === 0xe2 && l <= 4000)))) o.push(b.subarray(p, e)); p = e; } o.push(b.subarray(p)); const r = new Uint8Array(o.reduce((n, q) => n + q.length, 0)); let k = 0; for (const q of o) { r.set(q, k); k += q.length; } return r; }; F.plain = plain;
  const draw = async (img, side, max, qs) => { let k = Math.min(1, side / Math.max(img.width, img.height)); for (let i = 0; i < 5; i++, k *= 0.8) { const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); for (const q of qs) { const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', q)); if (b && b.size <= max) return { b: plain(new Uint8Array(await b.arrayBuffer())), w: c.width, h: c.height }; } } return null; };
  // to: a person of the inbox; without it the photo goes to the wall
  F.send = async (blob, place, told, to) => {
    if (!F.can()) throw new Error('lost'); if (sock) throw new Error('fast'); const img = blob instanceof Blob ? await createImageBitmap(blob) : blob, j = await draw(img, SIDE, 150000, [0.82, 0.74, 0.66, 0.56]), t = await draw(img, 220, 6400, [0.7, 0.55, 0.4]); if (img.close) img.close(); if (!j || !t) throw new Error('size');
    const all = new Uint8Array(t.b.length + j.b.length); all.set(t.b); all.set(j.b, t.b.length);
    return new Promise((ok, no) => {
      let at = 0, t0 = now(), timer = setInterval(() => { if (now() - t0 > 15000) sock.fail('lost'); }, 1000); const end = () => { clearInterval(timer); sock = null; };
      sock = { ok: (id) => { end(); ok(id); }, fail: (w) => { end(); no(new Error(w)); }, next: (o) => { t0 = now(); at = o; told(Math.round((at / all.length) * 100)); const me = sock; setTimeout(() => { if (sock !== me || !F.can()) return; const d = all.subarray(at, at + PART), b = new Uint8Array(8 + d.length); b.fill(255, 0, 4); new DataView(b.buffer).setUint32(4, at, true); b.set(d, 8); N.raw(b); }, 170); } };
      N.say({ t: 'pu', n: all.length, s: t.b.length, w: j.w, h: j.h, ...(to ? { pm: 1, ...(to.p ? { p: to.p } : { i: to.i }) } : { pl: place || '' }) });
    });
  };
  // the page before sharing: what happens with the photo
  F.ask = (q, blob, back) => {
    style(); const u = URL.createObjectURL(blob), m = H.openMenu(`<div class="box pan"><h2>Share with the city?</h2><img class="phv" style="max-height:38vh" src="${u}"><p>Everybody who plays online can see this photo with your name, <b class="me"></b>. It is kept on the game server. The Server Master can see and remove photos. You can take it back at any time.</p><button data-a="y">Share it</button><button data-a="b">Back</button></div>`); m.querySelector('.me').textContent = N.name; let busy = 0; const bye = () => { URL.revokeObjectURL(u); back(); };
    H.onMenu(m, async (a, b) => { if (a === 'b') return bye(); if (busy) return; busy = 1; b.disabled = true; b.textContent = 'Sending…'; try { await F.send(blob, q.at, (n) => { b.textContent = `Sending… ${n}%`; }); H.toast('Your photo is on the photo wall now'); q.on = 1; if (m.isConnected) F.menu(back); } catch (e) { H.toast(WHY[e.message] || 'The photo did not get through. Try again'); busy = 0; b.disabled = false; b.textContent = 'Share it'; } });
  };

  // ---------------------------------------------------------------- the wall
  const CSS = `.menu .fg{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:8px 0}.menu .fg button{width:100%;margin:0;padding:0;height:138px;background:#141d3c center/cover;position:relative;overflow:hidden;text-align:left}.menu .fg button span{position:absolute;left:0;right:0;bottom:0;padding:12px 7px 3px;font-size:15px;line-height:1.1;background:linear-gradient(transparent,#0b1126e0);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.menu .fg button em{position:absolute;left:5px;top:5px;font-style:normal;font-size:14px;background:#b3261e;padding:1px 6px}@media (max-width:620px),(max-height:470px){.menu .fg button{height:96px}.menu .fg button span{font-size:13px}}`;
  let styled = 0; const style = () => { G.Phone.style(); if (!styled) { styled = 1; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); } };
  const boss = () => G.Master.on, ask = (b) => N.say({ t: 'pf', b: b || 0, r: F.rep && boss() ? 1 : 0 });
  F.menu = (back) => {
    if (!F.can()) { H.toast('Play online first'); return back(); } style(); F.un = 0; F.L = []; const m = H.openMenu(`<div class="box pan"><h2>City photos</h2><p class="inf">Loading…</p>${boss() ? `<button data-a="rep">${F.rep ? 'Show all photos' : 'Show only reported photos'}</button>` : ''}<div class="fg"></div><button data-a="more" style="display:none">Older photos</button><button data-a="my">Share one of my photos</button><button data-a="b">Back</button></div>`);
    view = { m, back, g: m.querySelector('.fg'), inf: m.querySelector('.inf'), more: m.querySelector('[data-a=more]') }; ask();
    H.onMenu(m, (a, b) => { if (a === 'b') { view = null; return back(); } if (a === 'rep') { F.rep = !F.rep; return F.menu(back); } if (a === 'my') { view = null; return G.Phone.menu(() => F.menu(back)); } if (a === 'more' && F.L.length) { b.disabled = true; ask(F.L[F.L.length - 1].id); } });
  };
  const card = (q) => { const b = el('button', '', view.g); b.style.backgroundImage = small.has(String(q.id)) ? `url(${small.get(String(q.id))})` : ''; el('span', '', b, `${q.me ? 'You' : q.n}${q.pl ? ', ' + q.pl : ''}`); if (q.r || q.x) el('em', '', b, q.x ? `Hidden${q.r ? ', reported ' + q.r + 'x' : ''}` : `Reported ${q.r}x`); b.onclick = () => { G.Snd && G.Snd.ui(); open(q); }; };
  const fill = () => { if (!view || !view.m.isConnected || !view.g) return; view.g.textContent = ''; for (const q of F.L) card(q); view.inf.textContent = F.L.length ? 'Photos that players took in the city. Tap one to see it large.' : F.rep && boss() ? 'No reported photos.' : 'No photos yet. Be the first: take one with your phone in the game and share it.'; view.more.style.display = F.more ? '' : 'none'; view.more.disabled = false; };
  // the large one, part by part; private ones (pm) come from the inbox and have numbers of their own
  const jobs = new Map(); F.small = (id) => small.get('p' + id) || ''; F.file = (id) => files.get('p' + id); /* the photo of a message as a file, once it was opened */ F.get = (id, pm) => { const k = (pm ? 'p' : '') + id; return big.has(k) ? Promise.resolve(big.get(k)) : new Promise((ok, no) => { jobs.set(k, { ok, no, b: null }); N.say({ t: 'pg', id, o: 0, ...(pm ? { pm: 1 } : {}) }); }); };
  // one photo, large. The small one is shown until the large one is there
  const open = (q) => {
    const back = view && view.back, again = () => F.menu(back || (() => H.pause())), m = H.openMenu(`<div class="box pan"><img class="phv" style="max-height:52vh"><p class="who"></p><div class="phr">${q.me || boss() ? `<button data-a="rm">${q.me ? 'Take it back' : 'Remove this photo'}</button>` : '<button data-a="rp">Report</button>'}${boss() && (q.x || q.r) ? '<button data-a="ok">It is fine, keep it</button>' : ''}</div><button data-a="b">Back</button></div>`), i = m.querySelector('img'); let sure = 0;
    m.querySelector('.who').textContent = `${q.me ? 'Your photo' : 'By ' + q.n}${q.pl ? ', ' + q.pl : ''}, ${ago(q.at)}${q.x ? '. Hidden: several players reported it' : ''}`; i.style.aspectRatio = `${q.w} / ${q.h}`; i.src = small.get(String(q.id)) || ''; view = { m, back, q }; F.get(q.id).then((u) => { i.src = u; }, () => {});
    H.onMenu(m, (a, b) => { if (a === 'b') return again(); if (a === 'rp' || a === 'rm') { if (!sure) { sure = 1; b.textContent = a === 'rp' ? 'Report it: not OK for others?' : 'Really remove it?'; return; } N.say({ t: a === 'rp' ? 'pr' : 'px', id: q.id }); if (a === 'rp') { H.toast('Reported. Thank you'); } setTimeout(again, 250); } else if (a === 'ok') { N.say({ t: 'ps', id: q.id }); setTimeout(again, 250); } });
  };

  // ---------------------------------------------------------------- what the server says
  F.hear = (o) => {
    if (o.t === 'pk') { if (sock) sock.next(o.at | 0); } else if (o.t === 'pu') { if (sock) sock.ok(o.id); } else if (o.t === 'nopu') { if (sock) sock.fail(o.why); }
    else if (o.t === 'pn') { const q = N.all.get(o.i); F.un++; if (q && now() - last > 20000 && G.set.chat !== 0) { last = now(); H.toast(`${q.n} shared a photo. ${G.Touch.on ? 'PHONE' : 'Phone (O)'}, City photos`); } }
    else if (o.t === 'rep') { if (G.Master.on) H.toast(`Reported photos wait for you: ${[o.n ? o.n + ' private (CHAT, All messages, Reported)' : '', o.w ? o.w + ' in City photos' : ''].filter(Boolean).join(', ')}`); }
    else if (o.t === 'px') { const id = (o.pm ? 'p' : '') + o.id, q = jobs.get(id); for (const k of [small, big]) { const u = k.get(id); if (u) URL.revokeObjectURL(u); k.delete(id); } if (q) { jobs.delete(id); q.no(); } if (o.pm) return G.Pix.gone(o.id); F.L = F.L.filter((q) => q.id !== o.id); if (view && view.q && view.q.id === o.id && view.m.isConnected) { H.toast('This photo is not there any more'); F.menu(view.back); } else fill(); }
    else if (o.t === 'pf') { const L = (Array.isArray(o.L) ? o.L : []).map((r) => ({ id: r.id | 0, n: N.plain(r.n), at: +r.at || 0, pl: String(r.pl || '').slice(0, 40), w: r.w | 0, h: r.h | 0, me: r.me, x: r.x, r: r.r | 0 })); F.L = o.b ? F.L.concat(L) : L; F.more = o.more; fill(); }
  };
  F.bytes = (v) => { const T = v.getUint8(0), n0 = v.getUint32(1, true), id = (T > 4 ? 'p' : '') + n0; if (T === 4 || T === 6) { url(small, id, new Uint8Array(v.buffer, v.byteOffset + 5)); return; }
    const q = jobs.get(id); if (v.byteLength < 13 || !q) return; const o = v.getUint32(5, true), n = v.getUint32(9, true), d = new Uint8Array(v.buffer, v.byteOffset + 13); if (n > 400000 || !d.length) return; if (!q.b) q.b = new Uint8Array(n); if (q.b.length !== n || o + d.length > n) return; q.b.set(d, o); if (o + d.length < n) return N.say({ t: 'pg', id: n0, o: o + d.length, ...(T > 4 ? { pm: 1 } : {}) }); jobs.delete(id); q.ok(url(big, id, q.b)); };
  F.label = () => (F.can() ? `<button data-a="wall">City photos${F.un ? ` (${F.un} new)` : ''}</button>` : '');
})();
