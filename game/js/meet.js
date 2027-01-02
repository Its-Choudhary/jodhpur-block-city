// Players among themselves: they cannot walk through each other, they can hit each other, and a car that another player drives is solid and can run you over.
// Each game decides only about its own player: who hits somebody tells the other game, and that game takes the health away (never in a menu, never right after joining or coming back).
(function () {
  const G = window.G, N = G.Net, V = G.Veh, p = G.Player, hyp = Math.hypot, clamp = G.clamp, M = (G.Meet = {}), HIT = 20, OUT = 21, BELL = 22, KEEP = 0.62;
  let safe = 0, last = -1, lastT = 0; const box = new Map(), now = () => performance.now();
  // another player who stands or walks in the street
  const afoot = (q) => !G.Story.solo && q.x !== undefined && q.buf.length && !q.inCar && !(q.host >= 0) && q.rb === undefined && !(q.f & 8); M.afoot = afoot;
  M.any = (x, y, r) => { if (N.st !== 'in') return null; let b = null, bd = r; for (const q of N.all.values()) { if (!afoot(q) || q.f & 16) continue; const d = hyp(q.x - x, q.y - y); if (d < bd) { bd = d; b = q; } } return b; };
  // o is the place where I want to go: slide along the other body
  M.push = (o) => { if (N.st !== 'in') return; for (const q of N.all.values()) { if (!afoot(q) || Math.abs(q.z - p.z) > 1.5) continue; const dx = o.x - q.x, dy = o.y - q.y, d = hyp(dx, dy); if (d >= KEEP) continue; if (d > 0.02) { o.x = q.x + (dx / d) * KEEP; o.y = q.y + (dy / d) * KEEP; } else o.x += 0.1; } };

  // ---------------------------------------------------------------- hitting
  const open = (q) => !q.pause && !(q.f & 8), send = (q, dmg, x, y, knock, gun) => { const e = box.get(q.i) || box.set(q.i, [0, x, y, 0, gun, -1e9]).get(q.i); e[0] += dmg; e[1] = x; e[2] = y; e[3] = Math.max(e[3], knock); e[4] = gun; flush(q.i, e); }, flush = (i, e) => { if (!e[0] || now() - e[5] < 200) return; { const q = N.all.get(i); if (q && q.cop && !G.Duty.on) G.Police.crime('copHit', q.x, q.y); /* an officer is a player too */ } N.say({ t: 'ev', to: i, a: [[HIT, Math.round(Math.min(e[0], 150) * 10) / 10, Math.round(e[1] * 10) / 10, Math.round(e[2] * 10) / 10, e[3], e[4]]] }); e[0] = e[3] = 0; e[5] = now(); };
  M.tick = () => { if (N.st !== 'in') { if (box.size) box.clear(); return; } for (const [i, e] of box) { if (!N.all.has(i)) box.delete(i); else flush(i, e); } if (p.dead || G.state !== 'play' || G.cine) safe = Math.max(safe, now() + (p.dead ? 7000 : 1500)); };
  M.joined = () => { safe = now() + 5000; };
  // the fist, a stick or a sword in front of me: true = somebody was there
  M.melee = (c, s, w, big) => { if (N.st !== 'in') return false; for (const q of N.all.values()) { if (!afoot(q) || !open(q)) continue; const dx = q.x - p.x, dy = q.y - p.y, d = hyp(dx, dy); if (d < w.rg + 0.45 && Math.abs(q.z - p.z) < 1.4 && (dx * c + dy * s) / (d || 1) > 0.4) { send(q, w.dmg * (0.85 + Math.random() * 0.4), p.x, p.y, big ? w.knock || 4 : 0, 0); G.Snd && G.Snd.punch(q); G.FX.blood(q.x, q.y, q.z + 1.35); G.HUD.mark = 0.14; q.flinch = 1; return true; } } return false; };
  // does a shot meet a player or his vehicle before L metres?
  M.ray = (x, y, z, dx, dy, dz, L) => { if (N.st !== 'in') return null; let b = null; for (const q of N.all.values()) { if (!q.buf.length || !open(q)) continue; if (q.inCar) { const v = q.car, c = Math.cos(v.a), s = Math.sin(v.a); for (const k of v.d.circ) { const t = (v.x + c * k - x) * dx + (v.y + s * k - y) * dy; if (t < 0.5 || t > L) continue; const px = x + dx * t - v.x - c * k, py = y + dy * t - v.y - s * k, pz = z + dz * t - v.z; if (px * px + py * py < v.d.cr * v.d.cr && pz > 0.1 && pz < v.d.h) { L = t - v.d.cr * 0.8; b = { q, car: 1, L }; } } continue; } if (!afoot(q)) continue; const t = (q.x - x) * dx + (q.y - y) * dy; if (t < 0.4 || t > L) continue; const px = x + dx * t - q.x, py = y + dy * t - q.y, pz = z + dz * t - q.z; if (px * px + py * py < 0.17 && pz > 0 && pz < 1.85 - 0.4 * (q.cr || 0)) { L = t; b = { q, L, head: pz > 1.45 - 0.4 * (q.cr || 0) }; } } return b; };
  M.shot = (h, dmg, X, Y, Z) => { send(h.q, dmg * (h.head ? 1.6 : 0.8), p.x, p.y, 0, 1); if (h.car) G.FX.sparks(X, Y, Z, 4); else G.FX.blood(X, Y, Z); G.HUD.mark = 0.14; };
  // what another game tells mine
  M.heard = (i, k, a) => { const q = N.all.get(i); if (!q || q.x === undefined) return; if (k === OUT) { G.Police.crime(q.cop ? 'copKill' : 'assault', q.x, q.y); return G.HUD.toast(`You knocked out ${q.n}`); } if (k === BELL) { if (p.veh && G.BUSES[p.veh.id]) { G.Snd && G.Snd.beep(1318); G.HUD.toast(`${q.n} wants to get out`); } return; } if (k !== HIT) return;
    const [d0, x, y, kn, gun] = a, d = hyp(q.x - p.x, q.y - p.y); let dmg = clamp(+d0 || 0, 0, 150); if (p.dead || p.god || G.state !== 'play' || G.cine || G.Dress.on || now() < safe || d > (gun ? 380 : 9)) return; last = i; lastT = now();
    if (p.veh) { V.hurt(p.veh, dmg * 0.6, 0); dmg *= 0.25; } p.hurt(dmg, x, y, p.veh || p.ride ? 0 : clamp(+kn || 0, 0, 8)); if (!p.veh) G.FX.blood(p.x, p.y, p.z + 1.3); };
  // called when my player falls: was it another player?
  M.fell = () => { if (last < 0 || now() - lastT > 4000) return; const q = N.all.get(last); last = -1; if (!q) return; G.HUD.toast(`${q.n} knocked you out`); N.say({ t: 'ev', to: q.i, a: [[OUT, 1]] }); };
  M.bell = (q) => N.say({ t: 'ev', to: q.i, a: [[BELL, 1]] });
})();
