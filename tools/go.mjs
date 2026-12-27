// Opens the desktop game right at a real place, in builder mode.
//   npm run go -- 26.2945 73.0243            stand there and look north
//   npm run go -- 26.2945 73.0243 90 20      look east (0 = north, 90 = east, 180 = south, 270 = west) at 8 in the evening
//   npm run go -- "https://www.google.com/maps/@26.2945,73.0243,3a,75y,92h,90t/..."     the same spot and direction as this map link
//   npm run go -- my-area                    a place by its name in the code, or a file in game/js/areas
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const me = fileURLToPath(import.meta.url), D = path.join(path.dirname(me), '..'), a = process.argv.slice(2), text = a.join(' ').trim(); let exe;
if (!text) { console.log(fs.readFileSync(me, 'utf8').split('\n').slice(0, 5).join('\n')); process.exit(1); }
if (+process.versions.node.split('.')[0] < 20) { console.log(`Your Node.js is ${process.versions.node}. The game needs 20 or newer: https://nodejs.org`); process.exit(1); }
try { exe = createRequire(import.meta.url)('electron'); if (!fs.existsSync(exe)) throw 0; } catch { console.log('The game window (Electron) is not installed yet. Run once:  npm install\nThen try again. If it still fails:  node node_modules/electron/install.js'); process.exit(1); }
let q, m; const ll = (v) => v[0] > 26 && v[0] < 26.5 && v[1] > 72.8 && v[1] < 73.3;
if (/^https?:/.test(text)) { if ((m = text.match(/!3d(-?[\d.]+)!4d(-?[\d.]+)/)) || (m = text.match(/@(-?[\d.]+),(-?[\d.]+)/)) || (m = text.match(/#map=[\d.]+\/(-?[\d.]+)\/(-?[\d.]+)/)) || (m = text.match(/[?&](?:q|query|at|viewpoint)=(-?[\d.]+)(?:,|%2C)\+?(-?[\d.]+)/))) q = [+m[1], +m[2], +(text.match(/,(-?[\d.]+)h[,/]/)?.[1] ?? text.match(/heading=([\d.]+)/)?.[1] ?? 0)]; else { console.log('This link has no numbers in it. Open it in the browser and copy the long address, or copy the two numbers of the place.'); process.exit(1); } }
else if ((m = text.match(/-?\d+(\.\d+)?/g)) && m.length >= 2 && !/[a-z]{3}/i.test(text)) { q = m.map(Number); if (ll([q[1], q[0]])) [q[0], q[1]] = [q[1], q[0]]; }
else { const { load } = await import('./load.mjs'); await load(); const G = globalThis.G, d = G.LM.defs.find((e) => e.id === text || e.src === 'areas/' + text) || G.LM.defs.find((e) => e.id.includes(text.toLowerCase())); if (!d) { console.log(`No hand-made place "${text}". Find its coordinates with:  npm run where -- "${text}"`); process.exit(1); } const s = G.LM.spots[d.id], p = s || d; q = [...G.real(p.x, p.y), s && s.a !== undefined ? G.compass(s.a) : 0]; }
if (!(q[0] > 26.21 && q[0] < 26.375 && q[1] > 72.93 && q[1] < 73.115)) { console.log(`${q[0]}, ${q[1]} is outside the map of the game (26.21 to 26.375 north, 72.93 to 73.115 east).`); process.exit(1); }
const at = `${q[0].toFixed(6)},${q[1].toFixed(6)}`; console.log(`Opening the game at ${at}, looking to ${Math.round(q[2] || 0)} degrees. Keys: U go to a place, O picture (goes to shots/), I copy the position, Y load again after a build, T fly, N close the box.`);
spawn(exe, [D, '--at=' + at, '--heading=' + ((((q[2] || 0) % 360) + 360) % 360).toFixed(0), ...(q[3] !== undefined ? ['--hour=' + q[3]] : [])], { stdio: 'inherit' }).on('exit', (c) => process.exit(c || 0));
