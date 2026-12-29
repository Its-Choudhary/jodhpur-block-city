// npm run build : makes the files that are worked out from the map and from all hand-made places. Run after every change of a place. Takes 1-3 minutes.
//   quick = only the list of areas and the road details:  npm run build -- quick
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { spawnSync } from 'node:child_process';
const D = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), A = path.join(D, 'game/js/areas'), quick = process.argv.includes('quick');
const names = fs.readdirSync(A).filter((f) => f.endsWith('.js') && f !== 'list.js').map((f) => f.slice(0, -3)).sort();
for (const n of names) if (!/^[a-z0-9-]+$/.test(n)) { console.error('File names in game/js/areas may only have small letters, numbers and "-": ' + n); process.exit(1); }
const p = path.join(A, 'list.js'), old = fs.readFileSync(p, 'utf8'), now = old.replace(/self\.AREAS = \[[^\]]*\];/, 'self.AREAS = [\n' + names.map((n) => "  '" + n + "',\n").join('') + '];'); if (now !== old) fs.writeFileSync(p, now);
console.log('areas by contributors: ' + (names.join(', ') || 'none yet'));
const t0 = Date.now(); for (const [t, what] of quick ? [['streets', 'road details'], ['clear', 'houses, boards and signs off the roads']] : [['onroad', 'houses that stand on roads'], ['level', 'level roads on hills'], ['streets', 'road details'], ['clear', 'houses, boards and signs off the roads'], ['lamps', 'street lamps']]) {
  const r = spawnSync(process.execPath, [path.join(D, 'tools', t + '.mjs')], { encoding: 'utf8', maxBuffer: 1 << 26 }); if (r.status !== 0) { console.error((r.stdout || '').slice(-1500) + '\n' + (r.stderr || '').slice(-3000)); console.error('FAILED: ' + what); process.exit(1); }
  console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s  ' + what + ' done'); }
