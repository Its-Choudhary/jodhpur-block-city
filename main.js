// Jodhpur Block City — Electron shell. Serves ./game through a private app:// scheme so the renderer can fetch() its binary world data.
const { app, BrowserWindow, Menu, shell, protocol } = require('electron');
const path = require('path');
const fs = require('fs');

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);

const args = process.argv.slice(process.defaultApp ? 2 : 1);
const argVal = (name) => { const a = args.find((x) => x.startsWith('--' + name + '=')); return a ? a.split('=').slice(1).join('=') : null; };
const SELFTEST = args.includes('--selftest');
const SHOT = argVal('screenshot');
const OUT = argVal('out');
const EVAL = argVal('eval');         // JS file executed in the page (test harness)
const SHOTDIR = argVal('shotdir');   // where harness screenshots go
const note = (m) => { try { if (OUT) fs.appendFileSync(OUT, m + '\n'); } catch (e) { /* ignore */ } console.log(m); };
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.bin': 'application/octet-stream', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.gz': 'application/octet-stream', '.css': 'text/css', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };

function createWindow() {
  const win = new BrowserWindow({
    width: +(argVal('w') || 1280), height: +(argVal('h') || 720), useContentSize: true, minWidth: 900, minHeight: 560,
    backgroundColor: '#20345c',
    title: 'Jodhpur Block City',
    show: !SELFTEST && !SHOT && !EVAL,
    webPreferences: { contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' },
  });
  win.setMenuBarVisibility(false);
  // npm start -- --at=26.29451,73.02431 --heading=90 --hour=20      opens the game right at this real place
  const at = /^-?[\d.]+,\s*-?[\d.]+$/.test(argVal('at') || '') ? '?at=' + argVal('at').replace(/\s/g, '') + ['heading', 'hour', 'up'].map((k) => (/^[\d.]+$/.test(argVal(k) || '') ? `&${k}=${argVal(k)}` : '')).join('') : '';
  win.loadURL('app://game/index.html' + ((EVAL || SELFTEST) && !args.includes('--live') ? '?test' : at));
  // pictures saved in builder mode (key O) go to the folder shots/ of the project, where your AI finds them
  if (!app.isPackaged) win.webContents.session.on('will-download', (_e, item) => { const f = path.basename(item.getFilename()); if (!/^jodhpur_[\w.-]+\.(jpg|zip)$/.test(f)) { item.cancel(); return; } const d = path.join(__dirname, 'shots'); fs.mkdirSync(d, { recursive: true }); item.setSavePath(path.join(d, f)); item.once('done', (_v, st) => note(st === 'completed' ? 'Picture: shots/' + f : 'Picture not saved: ' + st)); });
  const thr = +(argVal('throttle') || 0); if (thr > 1) win.webContents.once('did-start-loading', () => { try { win.webContents.debugger.attach('1.3'); win.webContents.debugger.sendCommand('Emulation.setCPUThrottlingRate', { rate: thr }); note('THROTTLE ' + thr); } catch (e) { note('THROTTLE_FAIL ' + e); } });
  win.on('close', () => note('Game window closed.')); win.webContents.on('render-process-gone', (_e, d) => { if (EVAL || SELFTEST || SHOT) return; console.log('The game stopped: ' + d.reason + '. Starting it again.'); if (d.reason !== 'clean-exit') win.reload(); });
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });

  if (SELFTEST || SHOT || EVAL) {
    win.webContents.on('console-message', (_e, _lvl, msg) => note('[game] ' + msg));
    win.webContents.on('render-process-gone', (_e, d) => note('RENDER_GONE ' + JSON.stringify(d)));
    win.webContents.on('did-fail-load', (_e, code, desc) => note('LOAD_FAIL ' + code + ' ' + desc));
    win.webContents.once('did-finish-load', async () => {
      note('LOADED');
      const waitReady = async (ms) => {
        const t0 = Date.now();
        while (Date.now() - t0 < ms) { if (await win.webContents.executeJavaScript('!!(window.G && G.ready)').catch(() => false)) return true; await new Promise((r) => setTimeout(r, 200)); }
        return false;
      };
      if (EVAL) {
        try {
          const ok = await waitReady(60000); note('READY ' + ok);
          const code = fs.readFileSync(EVAL, 'utf8');
          win.webContents.executeJavaScript(
            'window.shot = (n) => new Promise((res) => { window.__wantShot = n; const iv = setInterval(() => { if (!window.__wantShot) { clearInterval(iv); res(); } }, 40); });' +
            '(async () => { try { ' + code + ' } catch (e) { console.log("EVAL_ERROR " + (e && e.stack || e)); } window.__done = true; })();'
          );
          const t0 = Date.now();
          for (;;) {
            await new Promise((r) => setTimeout(r, 100));
            const want = await win.webContents.executeJavaScript('window.__wantShot || null');
            if (want) {
              const img = await win.webContents.capturePage();
              fs.mkdirSync(SHOTDIR || '/tmp', { recursive: true });
              fs.writeFileSync(path.join(SHOTDIR || '/tmp', want + '.png'), img.toPNG());
              note('SHOT ' + want);
              await win.webContents.executeJavaScript('window.__wantShot = null');
            }
            if (await win.webContents.executeJavaScript('!!window.__done')) break;
            if (Date.now() - t0 > 900000) { note('EVAL_TIMEOUT'); break; }
          }
        } catch (e) { note('EVAL_FAIL ' + e); }
        note('EVAL_DONE'); app.quit(); return;
      }
      try {
        const ok = await waitReady(60000); note('READY ' + ok);
        await new Promise((r) => setTimeout(r, 1500));
        if (SELFTEST) { const out = await win.webContents.executeJavaScript('window.G && G.selfTest ? G.selfTest() : "no selftest"'); note('SELFTEST_RESULT ' + JSON.stringify(out)); }
        if (SHOT) { const img = await win.webContents.capturePage(); fs.writeFileSync(SHOT, img.toPNG()); note('SCREENSHOT_SAVED ' + SHOT + ' ' + img.getSize().width + 'x' + img.getSize().height); }
      } catch (e) { note('SELFTEST_ERROR ' + e); }
      app.quit();
    });
  }
}

function buildMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{ label: 'Jodhpur Block City', submenu: [{ role: 'about' }, { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' }, { role: 'quit' }] }] : []),
    { label: 'Game', submenu: [
      { label: 'Toggle Fullscreen', accelerator: 'F11', click: (_i, w) => w && w.setFullScreen(!w.isFullScreen()) },
      { label: 'Reload', click: (_i, w) => w && w.reload() },
      { type: 'separator' }, { label: 'Close Game', click: () => app.quit() } ] }, // no Cmd+W: W is the walking key
    ...(isMac ? [{ label: 'Edit', submenu: [{ role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] }] : []), // without this Cmd+V does nothing on a Mac. Not on Windows: Ctrl is a game key there
    { label: 'View', submenu: [{ role: 'togglefullscreen' }, { role: 'toggleDevTools' }] },
    { label: 'Window', submenu: [{ role: 'minimize' }, { role: 'zoom' }] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

if (argVal('gl') === 'soft') { app.commandLine.appendSwitch('use-gl', 'angle'); app.commandLine.appendSwitch('use-angle', 'swiftshader'); app.commandLine.appendSwitch('enable-unsafe-swiftshader'); }
if (args.includes('--nosync')) { app.commandLine.appendSwitch('disable-frame-rate-limit'); app.commandLine.appendSwitch('disable-gpu-vsync'); }
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.whenReady().then(() => {
  protocol.handle('app', async (req) => {
    try {
      const u = new URL(req.url);
      let rel = decodeURIComponent(u.pathname).replace(/^\/+/, '');
      const file = path.normalize(path.join(__dirname, 'game', rel));
      if (!file.startsWith(path.join(__dirname, 'game'))) return new Response('forbidden', { status: 403 });
      const buf = await fs.promises.readFile(file);
      return new Response(buf, { headers: { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' } });
    } catch (e) { return new Response('not found', { status: 404 }); }
  });
  buildMenu();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => app.quit());
