// Plays the real game by itself and tells what works (needs "npm install" once).
//   npm test                  places + first missions (about 2 minutes)
//   npm test -- places        every map place: ground under the feet, nobody stuck in a wall
//   npm test -- missions m1 m2     plays story missions (no names = all ten)
//   npm test -- speed low     frames per second (potato = "Very low", low, high)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { page } from './page.mjs';
const T = path.join(path.dirname(fileURLToPath(import.meta.url)), 'test'), a = process.argv.slice(2).filter((x) => x !== '--soft'), soft = process.argv.includes('--soft'), jobs = a.length ? [[a[0], a.slice(1)]] : [['places', []], ['missions', ['m1', 'm2']]]; let bad = 0;
await Promise.all(jobs.map(async ([n, only]) => { const f = path.join(T, n + '.js'); if (!/^[a-z]+$/.test(n) || !fs.existsSync(f)) { console.log('There is no test "' + n + '"'); bad++; return; } const s = (await page((only.length ? 'window.ONLY = ' + JSON.stringify(only) + ';' : '') + fs.readFileSync(f, 'utf8'), { soft, sec: soft ? 1500 : 420 })).split('\n').filter((l) => !/settle|^READY|^EVAL_DONE|window closed/.test(l)).join('\n'); console.log('== ' + n + '\n' + s); if (/STUCK|FAILED|ERROR|GAVE UP|NOT OFFERED|bad [1-9]|^ERR/m.test(s) || !s.trim()) bad++; }));
console.log(bad ? '\nSomething is wrong, see above.' : '\nAll tests passed.'); process.exit(bad ? 1 : 0);
