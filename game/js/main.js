// Boot + main loop
(async function () {
  const $ = (id) => document.getElementById(id), R = G.R; G.testing = /[?&]test/.test(location.search); G.loading = true;
  const say = (t, p) => { const e = $('loadmsg'); if (e) e.textContent = t; const b = $('loadbar'); if (b && p) b.style.width = p * 100 + '%'; };
  G.W.newest();
  if (!G.R.init($('game'))) { say('This phone or computer cannot show the game (it needs WebGL 2). Try a newer browser.'); return; }
  G.R.resize(); addEventListener('resize', G.R.resize);
  const img = new Image(); img.src = G.url('data/overview.jpg'); const ip = img.decode().then(() => { G.R.setOverview(img); G.overview = img; });
  G.progress = (f, b) => say('Loading the city, ' + Math.round(f * 100) + ' %' + (f < 1 && b > 0 && performance.now() > 9000 ? '. Only slow the first time' : ''), 0.04 + 0.4 * f); await G.W.load('', false, say); G.progress = null; await ip; G.R.buildWater(); say('Building the city', 0.65); await new Promise((r) => G.R.startWorker('', r));
  if (G.Game) await G.Game.init(); let last = performance.now(), tell = 0;
  G.step = (dt) => { G.R.env.time += dt; if (G.Game) G.Game.update(dt); G.R.lampGlow(); G.R.placeGlow(); if (G.Signs && G.Signs.glow) G.Signs.glow(); if (G.Builder) G.Builder.mark(); G.R.frame(dt); if (G.Builder) G.Builder.draw(dt); if (G.HUD) G.HUD.draw(dt); if (G.Touch) G.Touch.draw(); if (G.Full) G.Full.draw(); };
  let av = 1 / 60, owe = 0; const loop = (t) => { requestAnimationFrame(loop); R.cap30 = G.set && G.set.fps === 30; if (!G.manual && (R.cap30 ? t - last < 31 : G.Touch && G.Touch.phone && t - last < 10.4)) return; /* phones with a 120 Hz screen: 60 even pictures instead of 120 that make the phone hot and slow */ const raw = Math.min(0.25, Math.max(0.0005, (t - last) / 1000)); last = t; if (G.manual) return; G.R.adapt(raw); /* before drawing: a new size clears the picture */ const c0 = performance.now(); if (raw > 0.09) { av = 1 / 60; owe = 0; } else av += (raw - av) * 0.12; const even = raw > 0.09 ? raw : av + owe * 0.2; owe = raw > 0.09 ? 0 : owe + raw - even; /* a late picture does not make the movement jump: the time runs evenly and catches up softly */ G.step(Math.min(even, 0.05)); G.cpuMs = G.cpuMs ? G.cpuMs * 0.95 + (performance.now() - c0) * 0.05 : performance.now() - c0;
    if (G.loading) { const [r, n] = G.R.progress(); say('Building the city', 0.65 + 0.35 * Math.min(1, r / 60)); if (G.R.nearReady() >= 1 && r > 60) { if (G.Game && G.tuneNeeded()) { if (!tell) { tell = 1; return; } if (tell === 1) { say('Choosing the best graphics for this phone', 1); tell = 2; return; } if (tell++ < 4) return; G.tune(); } G.loading = false; G.ready = true; $('load').style.display = 'none'; if (G.Game) G.Game.start(); if (G.Builder && G.Game) G.Builder.fromLink(); } } };
  requestAnimationFrame(loop);
})();
