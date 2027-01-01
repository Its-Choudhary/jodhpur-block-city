// Full screen in the browser: the button in the menus, X or F11 on a keyboard, FULL on a phone. The game then covers everything, no address bar.
// iPhones do not allow this for a web page. There the game explains the way that works: "Add to Home Screen".
(function () {
  const WEB = location.protocol !== 'app:' && !G.App, D = document, R = D.documentElement, ua = navigator.userAgent, F = (G.Full = { on: false }), T = G.Touch;
  const req = R.requestFullscreen || R.webkitRequestFullscreen, out = D.exitFullscreen || D.webkitExitFullscreen, can = !!req && (D.fullscreenEnabled !== undefined ? D.fullscreenEnabled : D.webkitFullscreenEnabled !== false);
  const app = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || (T.phone && matchMedia('(display-mode: fullscreen)').matches); // started from the home screen: full already
  const now = () => !!(D.fullscreenElement || D.webkitFullscreenElement); let mine = 0, esc = 0, corner, tbtn, backb, told = 0, guard = 0;
  // the Android app tells us that newer game files have arrived: start them now if nobody is playing, else the next time
  F.fresh = () => { if (G.state === 'play' || G.state === 'pause') G.HUD.toast('A newer version of the game is ready. It starts the next time.'); else location.reload(); };
  F.show = WEB && !app; F.want = () => (G.set.full === undefined ? T.phone : !!G.set.full); const keep = (v) => { G.set.full = v ? 1 : 0; G.saveSet(); };
  F.enter = (say) => {
    if (!F.show || now()) return; if (!can) { if (say) F.how(); return; }
    const ok = () => { const o = screen.orientation, k = navigator.keyboard; if (T.on && o && o.lock) o.lock('landscape').catch(() => {}); if (!T.on && k && k.lock) k.lock(['Escape']).then(() => { esc = 1; }, () => {}); }; // Esc stays the pause key; holding it leaves full screen
    const no = () => { if (say) G.HUD.toast('The browser did not allow full screen. Please try once more.'); };
    try { const p = req.call(R, { navigationUI: 'hide' }); p && p.then ? p.then(ok, no) : ok(); } catch (e) { no(); }
  };
  F.leave = () => { mine = 1; try { const p = out && out.call(D); if (p && p.catch) p.catch(() => {}); } catch (e) { /* was not full */ } };
  F.toggle = () => { if (!F.show) return; if (now()) { keep(0); F.leave(); } else { if (can) keep(1); F.enter(1); } };
  // called on every "New game", "Continue" and "Resume": back to full screen if the player likes it
  F.auto = () => { if (F.want()) F.enter(); else if (F.show && can && !T.on && !told) { told = 1; setTimeout(() => { if (G.state === 'play' && !now()) G.HUD.toast('Press X for full screen'); }, 9000); } };
  F.how = () => {
    const ios = /iphone|ipad|ipod/i.test(ua) || (/mac/i.test(ua) && navigator.maxTouchPoints > 1), H = G.HUD, was = G.state === 'play'; if (was) H.pause();
    H.onMenu(H.openMenu(`<div class="box pan"><h2>Full screen</h2>${ios ? '<p>An iPhone always shows the browser bar on a web page. From the home screen the game opens without it:</p><p>1. Tap the Share button of the browser.</p><p>2. Choose "Add to Home Screen".</p><p>3. Open "Jodhpur" from your home screen.</p><p>The game there has its own saved game.</p>' : '<p>This browser does not allow full screen. This happens when a link opens inside another app.</p><p>Open the menu of the app, choose "Open in browser" and take Chrome, Edge, Firefox or Safari.</p>'}<button data-a="b">Back</button></div>`), () => H.back());
  };
  // one step back, as people expect from the back button of a phone: from a menu page to the menu, from the menu to the game, from the game to the pause menu
  F.back = () => { if (G.Pix.close()) return true; if (T.ed) { T.edit(0); return true; } if (G.Phone.on && G.state === 'play') { G.Phone.back(); return true; } const m = D.querySelector('#ui .menu,#ui .map'), b = m && (m.querySelector('[data-a="b"]') || m.querySelector('[data-a="r"]') || m.querySelector('.cl')); if (b) { b.click(); return true; } if (G.state === 'play') { G.HUD.pause(); return true; } return false; };
  // Chrome and its relatives tell a page about the back button through a "CloseWatcher". Other browsers only go back in the history: there a spare entry, made during a tap, catches one press
  const CW = window.CloseWatcher; let cw = null; const busy = () => G.state === 'play' || !!T.ed || !!D.querySelector('#ui .menu,#ui .map');
  const watch = () => { if (!CW || !WEB || !T.on || cw || !busy()) return; try { cw = new CW(); cw.onclose = () => { cw = null; G.In.edge.pause = 0; F.back(); }; } catch (e) { /* not allowed */ } };
  const arm = () => { if (CW || guard || !WEB || !T.on) return; try { history.pushState({ game: 1 }, ''); guard = 1; } catch (e) { /* not allowed */ } };
  addEventListener('popstate', () => { if (!guard) return; guard = 0; if (!F.back()) G.HUD.toast('Press back once more to leave the game'); });
  addEventListener('click', arm, true); addEventListener('touchend', () => { arm(); if (T.on && G.state === 'play' && F.want() && !now()) F.enter(); }, true);
  const change = () => {
    const n = now(); if (n === F.on) return; F.on = n; F.draw(); if (n) { if (G.state === 'play' && !T.on && !G.In.locked) G.In.lock(1); return; }
    const was = mine; if (!mine && esc) keep(0); /* left with a long Esc: on purpose */ mine = esc = 0; if (navigator.keyboard && navigator.keyboard.unlock) navigator.keyboard.unlock(); if (T.on && !was) F.back(); /* in full screen a phone gives the back button to the browser, which then ends full screen */
  };
  let st = ''; F.draw = () => { if (!corner) return; if (!cw) watch(); else if (!busy()) { const q = cw; cw = null; q.onclose = null; q.destroy(); } const m = D.querySelector('#ui .menu,#ui .map'), bk = T.on && m && m.className !== 'map' && m.querySelector('[data-a="b"],[data-a="r"]'), v = G.state === 'title' || (G.state === 'pause' && !(m && m.className === 'map')), s = v + ' ' + now() + (bk ? bk.dataset.a : '') + T.on; if (s === st) return; st = s; if (backb) { backb.style.display = bk ? '' : 'none'; backb.textContent = bk && bk.dataset.a === 'r' ? '\u2039 Resume' : '\u2039 Back'; } corner.style.display = v ? '' : 'none'; corner.lastChild.innerHTML = (now() ? 'Leave' + (T.on ? '<br>' : ' ') + 'full screen' : 'Full screen'); if (tbtn) tbtn.style.display = now() ? 'none' : ''; };
  F.init = () => {
    const s = D.createElement('style'); s.textContent = `#fsb{position:fixed;z-index:8;top:max(10px,var(--it,env(safe-area-inset-top)));right:max(12px,var(--ir,env(safe-area-inset-right)));display:flex;align-items:center;gap:9px;padding:9px 14px;border:3px solid #e8c48f;background:#c2562e;color:#fff6e2;font:19px/1 Px,sans-serif;cursor:pointer;text-shadow:1px 1px 0 #0d1530;-webkit-tap-highlight-color:transparent}#fsb:hover{background:#d8683c}#bkb{position:fixed;z-index:8;top:max(10px,var(--it,env(safe-area-inset-top)));left:max(12px,var(--il,env(safe-area-inset-left)));padding:11px 16px;border:3px solid #e8c48f;background:#1d2b52;color:#fff6e2;font:19px/1 Px,sans-serif;-webkit-tap-highlight-color:transparent}body.touch #fsb{font-size:15px;padding:7px 10px;text-align:left}body.touch .menu{box-sizing:border-box;padding:8px max(142px,var(--ir,env(safe-area-inset-right))) 54px max(142px,var(--il,env(safe-area-inset-left)))}body.touch .menu .box{box-sizing:border-box;width:min(620px,100%);min-width:0;max-width:100%!important;max-height:100%}#fsb svg{width:18px;height:18px;fill:none;stroke:#fff6e2;stroke-width:3}`; D.head.appendChild(s);
    corner = D.createElement('button'); corner.id = 'fsb'; corner.innerHTML = '<svg viewBox="0 0 18 18"><path d="M2 7V2h5M11 2h5v5M16 11v5h-5M7 16H2v-5"/></svg><span></span>'; corner.onclick = () => { corner.blur(); F.toggle(); }; if (F.show) D.body.appendChild(corner);
    backb = D.createElement('button'); backb.id = 'bkb'; backb.style.display = 'none'; backb.onclick = () => F.back(); D.body.appendChild(backb);
    const row = D.querySelector('#tc .row'); if (row && F.show) { tbtn = D.createElement('button'); tbtn.textContent = 'FULL'; tbtn.onpointerdown = (e) => e.stopPropagation(); tbtn.onclick = F.toggle; row.appendChild(tbtn); }
    for (const e of ['fullscreenchange', 'webkitfullscreenchange']) D.addEventListener(e, change);
    if (F.show) addEventListener('keydown', (e) => { if ((e.code !== 'KeyX' && e.code !== 'F11') || e.repeat || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return; if (e.code === 'F11' && !can) return; e.preventDefault(); F.toggle(); }, true); F.draw();
  };
})();
