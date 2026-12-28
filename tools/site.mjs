// node tools/site.mjs out : copies the game into the folder "out" for the public site and gives every file a version number.
// Browsers keep files of a site for a while. With a new number for every changed file, a reload always shows the newest game.
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url'; import { spawnSync } from 'node:child_process';
const D = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2]; if (!out) { console.error('Say where to: node tools/site.mjs site'); process.exit(1); }
if (fs.existsSync(out) && fs.readdirSync(out).length) { console.error('The folder ' + out + ' is not empty.'); process.exit(1); }
fs.cpSync(path.join(D, 'game'), out, { recursive: true });
const hash = (...b) => { const h = createHash('sha256'); for (const x of b) h.update(x); return h.digest('hex').slice(0, 10); }, read = (f) => fs.readFileSync(path.join(out, f)), files = (d) => fs.readdirSync(path.join(out, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(d + '/' + e.name) : [d + '/' + e.name])).sort();
const data = Object.fromEntries(files('data').map((f) => [f, hash(read(f))])), js = hash(read('index.html'), ...files('js').map(read), JSON.stringify(data)), git = spawnSync('git', ['log', '-1', '--format=%cd', '--date=format:%d %b %Y, %H:%M'], { cwd: D, encoding: 'utf8' });
const change = (f, a, b, min) => { let n = 0; const s = read(f).toString('utf8').replace(a, (...m) => { n++; return b(...m); }); if (n < min) { console.error('Nothing to change in ' + f); process.exit(1); } fs.writeFileSync(path.join(out, f), s); return n; };
change('js/util.js', 'G.ver = null;', () => 'G.ver = ' + JSON.stringify({ js, date: (git.stdout || '').trim(), data }) + ';', 1);
const a = change('index.html', /src="(js\/[^"?]+\.js)"/g, (m, f) => 'src="' + f + '?v=' + js + '"', 10), b = change('js/worker.js', /'([a-z0-9-]+(?:\/[a-z0-9-]+)?\.js)'/g, (m, f) => "'" + f + '?v=' + js + "'", 10);
fs.writeFileSync(path.join(out, 'version.txt'), js);
console.log('version ' + js + ', ' + a + ' files in the page, ' + b + ' in the worker, ' + Object.keys(data).length + ' data files');
