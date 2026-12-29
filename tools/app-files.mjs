// node tools/app-files.mjs site : puts the finished site (made by tools/site.mjs) into the Android app in the folder android
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const D = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), src = process.argv[2], M = path.join(D, 'android/app/src/main'), to = path.join(M, 'assets/www'); if (!src || !fs.existsSync(path.join(src, 'files.json'))) { console.error('First: node tools/site.mjs site, then: node tools/app-files.mjs site'); process.exit(1); }
const list = JSON.parse(fs.readFileSync(path.join(src, 'files.json'), 'utf8')); fs.rmSync(to, { recursive: true, force: true }); let n = 0;
// the Android tools would unpack a file ending in .gz and rename it, so it gets another ending inside the app
for (const f of ['files.json', ...Object.keys(list.f)]) { const t = path.join(to, f.endsWith('.gz') ? f + '_' : f); fs.mkdirSync(path.dirname(t), { recursive: true }); fs.copyFileSync(path.join(src, f), t); n += fs.statSync(t).size; }
fs.mkdirSync(path.join(M, 'res/drawable-nodpi'), { recursive: true }); fs.copyFileSync(path.join(D, 'game/icon-512.png'), path.join(M, 'res/drawable-nodpi/icon.png'));
console.log(`${Object.keys(list.f).length} files, ${(n / 1e6).toFixed(1)} MB, game version ${list.v}, app ${list.app}`);
