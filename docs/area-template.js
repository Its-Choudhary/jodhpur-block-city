// NAME OF THE PLACE, part of the city. Facts from: own visit in January 2027 / own photos / OpenStreetMap. Sizes are estimates.
// Copy this file to game/js/areas/your-place.js, change it, then run:  npm run build   npm run check   npm run shot -- your-place
(function (root) {
  const G = root.G, TX = G.TX, LM = G.LM;
  const { def, plaque } = LM, { FR, word, tree, bush } = LM.H, { wall, rail, kerb, gate, bench, stall, cart, park, trees, lampP, board, ok } = LM.K;
  const ground = (x, y) => LM.W().terr(x, y), FLAT = TX.flat;

  // 1. Where: the REAL coordinates (latitude, longitude) of the middle of the place. "npm run where -- 26.2945 73.0243" shows them for every spot.
  // X, Y are then metres in the game: x to the east, y to the SOUTH. Angle 0 looks east, Math.PI / 2 looks south; G.fromCompass(90) = a compass heading.
  const [X, Y] = G.geo(26.336500, 72.950000), ANGLE = 0; // this example stands on empty ground in the north west: put your own numbers here
  // Another real point in metres, for example the corner of a wall: G.geo(26.267200, 72.980300)
  // P(u, v) = a point u metres along ANGLE and v metres to its right, counted from the middle of the place
  const P = FR(X, Y, ANGLE);
  const inside = (x, y) => { const [u, v] = P.inv(x, y); return Math.abs(u) < 16 && Math.abs(v) < 12; };

  // 2. Colours as you see them in real life, 0-255 red green blue
  const PINK = [222, 158, 128], CREAM = [244, 232, 208], GREEN = [40, 104, 70], DARK = [40, 42, 48];

  // 3. The place. The first word is its name (only once in the whole game), 30 = radius in metres
  def('template_place', X, Y, 30, (b) => {
    const z = ground(X, Y);
    // a house: middle point, height of its foot, length, depth, height, angle, colour, wall pattern, roof pattern. b.box is solid, b.dec is only seen
    b.box(...P(0, -5), z - 0.5, 14, 7, 4.5, ANGLE, PINK, TX.stone, TX.roof);
    b.dec(...P(0, -5), z + 4, 14.6, 7.6, 0.4, ANGLE, CREAM, FLAT, FLAT, { bottom: FLAT });               // edge of the roof
    b.dec(...P(0, -1.45), z, 1.3, 0.12, 2.2, ANGLE, GREEN, FLAT, FLAT);                                   // door
    for (const u of [-5, -2.8, 2.8, 5]) b.pic(...P(u, -1.44), z + 1, ANGLE + Math.PI / 2, 1.3, 1.3, TX.winA, 0); // windows; the angle is the side they look to
    // real words from the real board: middle, height, angle it looks to, width, height, text, colour of the board, colour of the letters
    word(P, 0, -1.35, z + 2.9, Math.PI / 2, 7, 0.8, 'REAL NAME HERE', [32, 84, 150], [255, 255, 255]);
    // wall around the yard, open iron gate, trees, bench, tea stall, lamp
    wall(b, [P(3, 11), P(15, 11), P(15, -11), P(-15, -11), P(-15, 11), P(-3, 11)], { h: 1.6, c: CREAM, cap: [200, 120, 90] });
    gate(b, P, 0, 11, 0, 5, 2, { c: DARK, post: PINK, open: 1 });
    tree(b, ...P(-11, 6), 6.5); tree(b, ...P(11, 6), 5.5); bush(b, ...P(6, 0), 1.6, 0.9);
    bench(b, ...P(-7, 7), ANGLE); stall(b, ...P(8, 6), ANGLE, [214, 92, 50]); lampP(b, ...P(3.5, 9.5));
    // where people land when they choose the place on the map
    LM.spots.template_place = { x: P(0, 8)[0], y: P(0, 8)[1], a: ANGLE - Math.PI / 2 };
    // small text people read when they stand there: name, two plain sentences you know to be true
    plaque('template_place', ...P(1.8, -0.9), z, 'Name of the place', 'What it is and since when. Only facts you can prove.', 3);
  }, {
    max: 900,         // metres from which it is drawn. Small things 300-900, towers 2500
    clear: inside,    // take away the houses of the open map that stand here
    own: inside, tidy: 1, // no automatic trees, poles and walls here
    paint: (add) => { add({ poly: [...P.box(-15, -1, 15, 11)], m: 13 }); add({ line: [P(0, 11), P(0, 16)], hw: 2, m: 13 }); }, // ground: m 13 paving, 17 bare earth, 19 asphalt
  });
  // 4. Parked vehicles: line, distance between them, kinds
  LM.parks.push(() => park([P(-12, 14), P(12, 14)], 3, ['scooter', 'bike', 'auto'], Math.PI / 2, 0.3));
})(typeof self !== 'undefined' ? self : globalThis);
