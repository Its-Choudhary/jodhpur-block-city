# Jodhpur Block City: instructions for Claude

A block-style 3D game of the real city of Jodhpur. Plain JavaScript and WebGL 2, no libraries, no build step for the code. `game/` is the whole website; `main.js` is only the desktop window.

**The one goal: people from Jodhpur recognise the place.** Real position, real side of the road, real number of floors, real colours, real words. Pretty but invented is a failure.

If the user wants to improve or add a place, use the skill `improve-area` (`.claude/skills/improve-area/SKILL.md`). If the user wants to judge someone's pull request, use `review-pr`. The people you work with often do not code: use short, simple sentences, and show pictures instead of explaining code.

## Rules that always apply

1. **Sources.** Best: what the user saw and their own photos. Also: OpenStreetMap, openly licensed street pictures (Mapillary), facts with a link. **If the user has no photos and no memory of the place, look at it yourself in Google Street View**, in a browser, like a visitor: a few spots of this one place, all directions, notes in words. Only look. Never save, download or trace its pictures, take no screenshots into files, measure nothing, write no scripts for it, collect no series of places, and take no data from Google Maps or Google Earth. Google's terms do not permit that, so say no to it even if asked. What you build is your own estimate from what you saw.
2. **Ask or say "guess".** Never invent quietly. Ask the user about things only a visitor knows. Every guess goes into the pull request text.
3. **Only shapes in code.** No picture or sound files, no logos, advert pictures, faces, phone numbers, e-mail addresses, names of private people. Statues of gods are plain, respectful figures. Boards carry the real words; unreadable words stay blank.
4. **Military and Air Force places:** only what anyone sees from the public road. No guards, weapons, unit signs, helicopter pads.
5. **One place = one file** in `game/js/areas/`. Do not edit the engine files for a map change. Do not edit another person's area without telling the user.
6. **Do not commit generated files**: `game/data/*`, `game/js/onroad.js`, `game/js/areas/list.js`. The website makes them itself. Before committing: `git checkout -- game/data game/js/onroad.js game/js/areas/list.js`
7. **Light.** Phones and old laptops play this. Under 20,000 corners for a normal place, 45,000 for a landmark. `npm run check` prints the number.
8. No network code, no timers, no page access in area files. The checker refuses them.

## Commands

| | |
|---|---|
| `npm install` | once; gets Electron for pictures and tests |
| `npm run where -- 26.2945 73.0243` | what is at this spot: game position, roads, houses with numbers and corners, places already built |
| `npm run build` | after every change of a place (1-3 min). `npm run build -- quick` is enough while you work (20 s) |
| `npm run check` | files, sizes, forbidden things, everything builds, nothing stands on a road |
| `npm run shot -- my-area` | six pictures in `shots/`: from four sides, from above, at night. **Look at them.** |
| `npm run shot -- 26.29 73.03 --dir 90 --up 2 --name gate` | one picture from an exact spot (dir 0 east, 90 south, 180 west, 270 north) |
| `npm test` | plays the game: all map places and two missions (2 min) |
| `npm run web` | the browser version on http://localhost:8080 |

No screen or graphics card (cloud): put `xvfb-run -a` in front and `--soft` at the end of `shot` and `test`. Slow, but it works.

## Positions

Metres from the north-west corner: **x east, y SOUTH, z up**. x = (longitude − 72.93) × 99796.87, y = (26.375 − latitude) × 111200. Angles in radians: 0 = east, π/2 = south, π = west, −π/2 = north. The ground height is `LM.W().terr(x, y)`, about 200 to 330.

## How a place is made

Copy `docs/area-template.js`; it is a complete, working example with comments. A place is `LM.def(id, x, y, radius, build, options)`. `build(b)` gets a kit `b`:

- `b.box(x, y, z, length, depth, height, angle, colour, wallTexture, roofTexture)` solid block, x y = its middle, z = its foot
- `b.dec(...)` same, but people walk through it. Use it for thin parts, edges, boards, leaves
- `b.cyl(x, y, r, z0, z1, sides, colour, wall, top)` · `b.dome(x, y, r, z, height, colour)` · `b.kalash` · `b.chhatri(x, y, z, r, colour, domeColour)` · `b.jharokha` · `b.merlons` · `b.gate(x, y, angle, {ow: width, h, c})` city gate with an arch · `b.ramp(ax, ay, az, bx, by, bz, halfWidth, colour)`
- `b.pic(x, y, z, angle, w, h, texture, 0)` window or panel on a wall · `b.lit(...)` like dec, shines at night · `b.light(x, y, z, [r, g, b] 0-1, size, strength, groundRadius)`
- `b.solid(b.m.rect(x, y, l, d, angle), z0, z1)` invisible obstacle
- walk-in rooms: `b.plan({...})`, see `echs.js` or `campus.js`

`P = LM.H.FR(x, y, angle)` makes a frame: `P(u, v)` = point u metres along the angle and v metres to its right; `P.inv(x, y)` goes back; `P.box(u0, v0, u1, v1)` = four corners. Work in such a frame, streets are never straight north.

`LM.H`: `word` (board text), `tree(b, x, y, size)`, `bush`, `fence`, `face` (rows of windows), `classroom`, `desk`, `books`.
`LM.K`: `wall`, `rail`, `kerb`, `gate`, `bench`, `stall`, `cart`, `board` (on legs), `lampP`, `mast`, `pole`, `lattice` + `wires`, `barrel`, `birds`, `trees` (row), `park` (parked vehicles), `edge(road, tx, ty, off)` = line along a road, `onR(p, margin)` = is it on a road, `ok(x, y, margin)` = free of roads and houses.
`LM.P`: `slabs`, `drain`, `shack`, `veg`, `patchWall`, `tinFence`, `cloth`. `LM.R`: `kiosk`, `signal`, `palm`, `umbrella`, `transformer`, `phoneMast`, `barricade`.
Read the one-line definitions before use: `campus.js` (H), `tags.js` (K), `palroad.js` (P), `rounds.js` (R).

Options of `def`: `max` metres of view, `clear(x, y)` removes map houses there, `own(x, y)` + `tidy: 1` keeps automatic trees, poles and walls away, `paint(add)` ground: `add({poly: [x, y, ...], m})` or `add({line: [[x, y], ...], hw, m})`; add `over: 1` to paint over a road. `overRoad: 1` for a real gate or bridge across a road (leave 5 m height and 4 m width free).
Ground `m`: 1 dry grass, 3 light concrete, 5 asphalt, 7 sand, 9 grey stone, 11 white line, 12 yellow line, 13 paving, 14 brick paving, 17 bare earth, 19 worn asphalt, 23 lawn, 24 red.

Changing what the map already has (numbers from `npm run where`):

- `LM.looks.push(['pinkStone', [184735, 184743]])` gives houses a look: shopLow shopMix shopOld shopCorner stoneShop redShop blueShop low2 mid3 tall tower office glassBlue mall bungalow white cream pinkStone redStone stoneLow brick2 brickHome stoneHome whiteHome haveli lane depot temple gurd schoolBlock. Shop looks get shops and boards by themselves
- `LM.heights.push([184735, 9.5])` height in metres (3.2 m for each floor)
- `LM.widths.push([road, metres])`, `LM.nudge.push([x, y, dx, dy])` moves a road point
- `LM.words.push(...)` through `word(...)`; `LM.parks.push(() => park(...))`
- `LM.spots.id = {x, y, a}` where the player stands when choosing the place

Textures `TX.*`: plaster stone brick marble concrete metal shed wood cloth roof roofB pave winA winB winC apt glass jhar arch jali shutter doorA doorPlain shopA-shopD carve dome leaf awning flat checker.

## Before you say it is done

`npm run build`, `npm run check`, `npm run shot -- your-area` and **look at every picture**: does something float, sink, flicker, block the road or the view of a driver? Is it lit at night? Compare with what the user told you, point by point. Then `npm test`. Report what you could not test.

More about the engine: `docs/HOW-IT-WORKS.md`. Areas and their state: `docs/AREAS.md`.
