// runs a script inside the real game window (Electron) and gives back what it wrote. Used by shot.mjs and test.mjs.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { spawn } from 'node:child_process';
const T = path.dirname(fileURLToPath(import.meta.url)), D = path.join(T, '..');
export const page = async (code, { out, soft, sec = 120, w = 1280, h = 720 } = {}) => {
  let bin; try { bin = createRequire(import.meta.url)('electron'); } catch { console.error('Electron is missing. Run "npm install" once in the game folder.'); process.exit(1); }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jodhpur-')), js = path.join(tmp, 'run.js'), log = path.join(tmp, 'log.txt'); fs.writeFileSync(log, ''); fs.writeFileSync(js, fs.readFileSync(path.join(T, 'test/lib.js'), 'utf8') + '\n' + code);
  const a = [D, '--user-data-dir=' + path.join(tmp, 'ud'), '--eval=' + js, '--shotdir=' + (out || tmp), '--out=' + log, '--w=' + w, '--h=' + h]; if (soft) a.push('--gl=soft', '--no-sandbox');
  const p = spawn(bin, a, { stdio: 'ignore' }); let late = false; await new Promise((ok) => { const t = setTimeout(() => { late = true; p.kill(); }, sec * 1000); p.on('exit', () => { clearTimeout(t); ok(); }); p.on('error', () => { clearTimeout(t); ok(); }); });
  const s = fs.readFileSync(log, 'utf8').split('\n').filter((l) => l && !/Electron Security|Policy set|this app to|For more info|electronjs\.org|This warning|once the app|^LOADED|^SHOT/.test(l)).map((l) => l.replace(/^\[game\] /, '')).join('\n') + (late ? '\nGAVE UP after ' + sec + ' s' : ''); fs.rmSync(tmp, { recursive: true, force: true }); return s; };
