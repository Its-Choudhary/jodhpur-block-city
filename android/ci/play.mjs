// node play.mjs first|second : looks into the test version of the app on the emulator and touches its buttons
import { execFileSync } from 'node:child_process'; import fs from 'node:fs';
const which = process.argv[2], adb = (...a) => execFileSync('adb', a, { maxBuffer: 1 << 26 }), sleep = (t) => new Promise((r) => setTimeout(r, t)); let bad = 0, id = 0; const wait = new Map();
const note = (t) => { console.log(t); fs.appendFileSync('emulator/report.txt', t + '\n'); }, ok = (c, t) => { note((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad = 1; }, shot = (n) => fs.writeFileSync(`emulator/${n}.png`, adb('exec-out', 'screencap', '-p'));
const page = (await (await fetch('http://localhost:9222/json')).json()).find((p) => /jodhpur-block-city/.test(p.url)), ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r, f) => { ws.onopen = r; ws.onerror = f; }); ws.onmessage = (e) => { const m = JSON.parse(e.data); if (wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } };
const js = async (s) => { const n = ++id, p = new Promise((r) => wait.set(n, r)); ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression: `(async()=>{${s}})()`, awaitPromise: true, returnByValue: true } })); const m = await p; if (m.result?.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description || 'js'); return m.result.result.value; };
const until = async (s, t) => { const e = Date.now() + t; while (Date.now() < e) { if (await js(`return !!(${s})`)) return true; await sleep(500); } return false; }, back = () => adb('shell', 'input', 'keyevent', 'KEYCODE_BACK');
const tap = async (sel) => { const [x, y] = await js(`const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(),d=devicePixelRatio;return [(r.x+r.width/2)*d,(r.y+r.height/2)*d].map(Math.round)`); adb('shell', 'input', 'tap', String(x), String(y)); await sleep(1500); };
try {
  note(`-- ${which}: ` + await js(`return [navigator.userAgent.match(/Chrome\\/[\\d.]+/)[0],'app',G.App,G.qName,'city',G.R.vw+'x'+G.R.vh,'picture',G.R.gl.canvas.width+'x'+G.R.gl.canvas.height,'page',innerWidth+'x'+innerHeight,'x',devicePixelRatio,'edges',getComputedStyle(document.documentElement).getPropertyValue('--il')||'none'].join(' ')`));
  ok(await js(`return G.App>0&&G.Touch.phone&&!G.Full.show&&!document.querySelector('.ttl .apk')`), 'the game knows that it is the app: no full screen button, no download button');
  if (which === 'first') {
    await tap('.ttl [data-a="new"]'); ok(await until(`G.state==='play'`, 90000), 'New game starts with a touch'); await sleep(3000); if (await js(`return !!G.Dress.on`)) { shot('3-clothes'); await js(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Start').id='startb'`); await tap('#startb'); ok(await until(`!G.Dress.on`, 20000), 'clothes page: Start'); } await sleep(9000); shot('3-play');
    ok(await js(`return new Promise(r=>{const w=new WebSocket('wss://jodhpur-block-city.jodhpur-game.workers.dev/ws');w.onopen=()=>{w.close();r(1)};w.onerror=()=>r(0);setTimeout(()=>r(0),15000)})`), 'the online server can be reached');
    back(); ok(await until(`G.state==='pause'`, 15000), 'back button: pause menu'); shot('4-pause'); back(); ok(await until(`G.state==='play'`, 15000), 'back button again: goes on playing');
    adb('shell', 'input', 'keyevent', 'KEYCODE_HOME'); await sleep(3000); adb('shell', 'am', 'start', '-n', 'io.github.itschoudhary.blockcity/.MainActivity'); await sleep(4000); ok(await js(`return G.state==='pause'&&G.Game.has()`), 'after the home button: paused and saved');
  } else {
    ok(await js(`return !!document.querySelector('.ttl [data-a="load"]')`), 'the saved game is still there after closing the app'); await tap('.ttl [data-a="load"]'); ok(await until(`G.state==='play'`, 90000), 'Continue works'); await sleep(6000); shot('5-continue');
    // the phone in the game: a selfie, and saving it in the photos of the real phone
    await js(`const P=G.Phone;P.open();await new Promise(r=>setTimeout(r,1500));P.app('cam');P.flip();`); await sleep(4000); shot('6-selfie'); await js(`G.Phone.shoot()`); ok(await until(`G.Phone.list.length>0`, 20000), 'a selfie is taken'); await sleep(3000); await js(`G.Phone.close()`);
    ok(await js(`return !!window.AppPhotos&&AppPhotos.save('jodhpur_ci_test.jpg',await new Promise(r=>{const c=document.createElement('canvas');c.width=c.height=64;c.getContext('2d').fillRect(0,0,64,64);r(c.toDataURL('image/jpeg').split(',')[1]);}))`), 'the app saves a photo');
    ok(await js(`return !AppPhotos.save('../x.jpg','AAAA')&&!AppPhotos.save('jodhpur_a.jpg','AAAAAAAA')&&!AppPhotos.save('notes.txt','AAAA')`), 'other names and other files are refused');
    const q = String(adb('shell', 'content query --uri content://media/external/images/media --projection _display_name:relative_path:_size:is_pending')); note(q.trim().slice(0, 300)); ok(/jodhpur_ci_test\.jpg, relative_path=Pictures\/Jodhpur\/, _size=[1-9]/.test(q), 'the photo is in the album Jodhpur of the phone');
    note('gone on with ' + await js(`return G.qName+', '+Math.round(G.R.fps)+' pictures a second without a graphics chip'`));
  }
} catch (e) { ok(false, String(e.stack || e)); }
ws.close(); process.exit(bad);
