// EXAMPLE SHEET, not a real place: every part of the building kit once, with its name on a board. Pictures of it are in docs/STYLE.md.
// Copy single lines from here into your own area. To see the sheet in the game: copy this file to game/js/areas/, run "npm run build -- quick", then "npm run shot -- parts_walls".
(function (root) {
  const G = root.G, TX = G.TX, LM = G.LM, { def } = LM, { FR, word, tree, bush } = LM.H, F = TX.flat;
  const { wall, rail, kerb, gate, bench, stall, cart, barrel, lampP, mast, lattice, pole, board } = LM.K, { palm, barricade, signal, umbrella, transformer, kiosk, phoneMast } = LM.R, { patchWall, tinFence, booth } = LM.P;
  // free, flat ground without roads and houses. Your own place starts with the real coordinates instead: const [X, Y] = G.geo(26.2945, 73.0243);
  const [X, Y] = G.geo(26.3419, 72.9512), N = [255, 255, 255], BLUE = [32, 84, 150];
  const PINK = [222, 158, 128], CREAM = [244, 232, 208], SAND = [214, 170, 130], RED = [176, 84, 60], IRON = [40, 42, 48], JBLUE = [92, 140, 206];
  const at = (row) => FR(X, Y + row, 0), z0 = G.LM.W ? () => LM.W().terr(X, Y) : 0;
  // a small name board in front of a part. It looks south, the camera stands in the south
  const name = (b, P, u, v, text) => { const z = z0(); word(P, u, v + 1.2, z + 0.36, Math.PI / 2, Math.max(2, text.length * 0.3), 0.6, text, BLUE, N); };
  const flat = (x, y) => Math.abs(x - X) < 46 && Math.abs(y - Y) < 74, opt = { max: 900, own: flat, tidy: 1 };

  // ---------- 1. walls, fences, gates ----------
  def('parts_walls', X, Y - 60, 44, (b) => { const P = at(-60), L = (u, w = 6) => [P(u, 0), P(u + w, 0)];
    wall(b, L(-34), { h: 1.6, c: CREAM, cap: [200, 120, 90] }); name(b, P, -31, 2, 'wall');
    wall(b, L(-26), { h: 1.6, c: [186, 108, 82], t: TX.brick }); name(b, P, -23, 2, 'wall t: TX.brick');
    patchWall(b, L(-18), 5); name(b, P, -15, 2, 'patchWall');
    tinFence(b, L(-10), 5); name(b, P, -7, 2, 'tinFence');
    rail(b, L(-2), { h: 1.2, c: IRON, gap: 0.4, l: 3 }); name(b, P, 1, 2, 'rail');
    rail(b, L(6), { h: 1.4, c: [90, 110, 96], gap: 0.5, l: 3, base: [0.3, 0.4, SAND] }); name(b, P, 9, 2, 'rail base:');
    kerb(b, L(14), [[240, 240, 236], [30, 30, 32]], { l: 1.2, h: 0.25, closed: false }); name(b, P, 17, 2, 'kerb');
    gate(b, P, 26, 0, 0, 5, 2, { c: IRON, post: PINK, open: 1 }); name(b, P, 26, 2.6, 'gate open: 1');
    gate(b, P, 34, 0, 0, 5, 2, { c: RED, post: CREAM }); name(b, P, 34, 2.6, 'gate'); }, opt);

  // ---------- 2. things beside the road ----------
  def('parts_street', X, Y - 40, 44, (b) => { const P = at(-40), p = (u) => P(u, 0);
    bench(b, ...p(-34), 0); name(b, P, -34, 2.2, 'bench'); stall(b, ...p(-29), 0, [214, 92, 50]); name(b, P, -29, 2.6, 'stall'); cart(b, ...p(-24), 0, 0.4); name(b, P, -24, 2.4, 'cart');
    kiosk(b, ...p(-18.5), 0, 3, 1, 'CHAI', [180, 48, 32], [255, 233, 176]); name(b, P, -18.5, 2.8, 'kiosk'); umbrella(b, ...p(-13.5), [214, 60, 60], [240, 200, 80]); name(b, P, -13.5, 2.2, 'umbrella'); barrel(b, ...p(-10), [44, 96, 170]); name(b, P, -10, 1.8, 'barrel');
    booth(b, ...p(-6)); name(b, P, -6, 2.4, 'booth'); barricade(b, ...p(-1.5), 0); name(b, P, -1.5, 2, 'barricade'); signal(b, ...p(3), 0); name(b, P, 3, 2, 'signal'); lampP(b, ...p(7)); name(b, P, 7, 2, 'lampP');
    pole(b, ...p(11), 8, 0.2, [150, 150, 148]); name(b, P, 11, 2, 'pole'); lattice(b, ...p(15.5), 0, 9.5); name(b, P, 15.5, 2, 'lattice'); transformer(b, ...p(21), 0); name(b, P, 21, 2.4, 'transformer'); mast(b, ...p(27), 15); name(b, P, 27, 2, 'mast'); phoneMast(b, ...p(33), 24); name(b, P, 33, 3, 'phoneMast'); }, { ...opt, max: 1500 });

  // ---------- 3. green ----------
  def('parts_green', X, Y - 20, 44, (b) => { const P = at(-20), p = (u) => P(u, 0);
    [[-32, 5], [-25, 7], [-16.5, 9]].forEach(([u, s]) => { tree(b, ...p(u), s); name(b, P, u, 3, `tree ${s} m`); });
    palm(b, ...p(-3), 7); name(b, P, -3, 2.4, 'palm'); bush(b, ...p(3), 1.6, 0.9); name(b, P, 3, 2, 'bush'); bush(b, ...p(8), 1.8, 1.1, [206, 110, 130]); name(b, P, 8, 2, 'bush in flower'); b.m.cyl(...p(19), 2.4, z0() - 0.2, z0() + 0.5, 16, SAND, TX.stone, TX.leaf); name(b, P, 19, 3.4, 'b.m.cyl flower bed'); }, opt);

  // ---------- 4. wall patterns: each square is one 3.2 m bay of a house, painted in the colour you give ----------
  const T1 = ['plaster', 'winA', 'winB', 'winC', 'doorPlain', 'doorA', 'doorB', 'jhar', 'jharB', 'apt', 'aptB'], T2 = ['shopA', 'shopB', 'shopC', 'shopD', 'shutter', 'glass', 'stone', 'arch', 'archDoor', 'jali', 'carve'], T3 = ['brick', 'marble', 'marbleArch', 'fort', 'fortB', 'wood', 'metal', 'shed', 'concrete', 'rock', 'awning'];
  def('parts_patterns', X, Y + 20, 60, (b) => { const z = z0(); [[T1, JBLUE], [T2, PINK], [T3, CREAM]].forEach(([L, c], r) => { const P = at(r * 20); L.forEach((t, i) => { const u = -30 + i * 6; b.box(...P(u, 0), z - 0.3, 3.2, 3.2, 3.5, 0, c, TX[t], TX.roof); name(b, P, u, 3, t); }); }); }, opt);

  // ---------- 5. shapes for old buildings, and boards ----------
  def('parts_shapes', X, Y + 60, 44, (b) => { const P = at(60), z = z0(), p = (u) => P(u, 0);
    b.box(...p(-32), z - 0.3, 3, 3, 3.3, 0, SAND, TX.stone, TX.roof); name(b, P, -32, 3, 'b.box solid'); b.dec(...p(-27), z, 1.4, 1.4, 1.4, 0.5, RED, F, F); name(b, P, -27, 3, 'b.dec only seen');
    b.chhatri(...p(-22), z, 2, SAND, CREAM, 2.6); name(b, P, -22, 3.4, 'b.chhatri'); b.cyl(...p(-16), 2, z - 0.3, z + 2.4, 12, SAND, TX.stone, TX.roof); b.dome(...p(-16), 2, z + 2.4, 1.9, CREAM); name(b, P, -16, 3.2, 'b.cyl + b.dome');
    b.box(...p(-6), z - 0.3, 5, 3, 6.4, 0, PINK, TX.stone, TX.roof); b.jharokha(...P(-6, 1.5), z + 3, Math.PI / 2, 2.2, CREAM); b.merlons(...P(-8.5, 1.3), ...P(-3.5, 1.3), z + 6.1, PINK); name(b, P, -6, 3.4, 'b.jharokha b.merlons');
    b.box(...p(6), z - 0.3, 9, 4, 6.7, 0, CREAM, TX.plaster, TX.roof); for (const u of [3, 6, 9]) b.pic(...P(u, 2.02), z + 4, Math.PI / 2, 1.4, 1.4, TX.winA, 0); word(P, 6, 2.08, z + 3, Math.PI / 2, 7, 0.9, 'SHOP NAME', RED, N); name(b, P, 6, 4, 'b.pic + word');
    board(b, P, 18.5, 0, Math.PI / 2, 4, 1.4, 2.2, { bg: [24, 110, 70] }); word(P, 18.5, 0.1, z + 2.9, Math.PI / 2, 3.4, 0.6, 'ROAD NAME', [24, 110, 70], N); name(b, P, 18.5, 2.4, 'board + word'); b.lamp(...p(24), z + 1.6); name(b, P, 24, 2, 'b.lamp'); b.light(...p(29), z + 2, [1, 0.8, 0.5], 3); name(b, P, 29, 2, 'b.light (night)'); }, opt);
})(typeof self !== 'undefined' ? self : globalThis);
