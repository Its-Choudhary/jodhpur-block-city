# Style: which parts to use, so that nothing looks odd

Everything in the game is made of simple blocks in code. There are **no 3D models, no pictures and no downloads**. If you use the parts on this page, your street will look like the rest of the city by itself.

Every part below is a working line of code in [`parts-example.js`](parts-example.js). Look at the picture, find the name, copy the line.

## Rules of the look

1. **Blocks, not models.** Do not add files from Blender, Sketchfab, asset packs or AI generators. The checker refuses them.
2. **True size.** Metres, like in real life. A floor is 3.2 m, a door 2.1 m. Nothing "a bit bigger to look good".
3. **One plain colour per part,** and a pattern from the list on it. No colour gradients, nothing shiny.
4. **Few parts, right shape.** From 20 metres you recognise a building by its height, colour, roof line, windows and board. Build these. Leave out what is smaller than about 10 cm, except railings.
5. **Dusty colours.** Jodhpur is sand, pink stone, cream and soft blue. Full red, green or yellow only on boards, cloth, shutters and vehicles.
6. **Old and new are different.** Old city: stone, arches, jharokha, domes. New areas: plaster, square windows, flat roof with a water tank.
7. **Not everything the same.** Change height, colour and small things a little from house to house: `G.hash(i)` gives a number 0-1 that is always the same for the same i.
8. **Light.** Below 20,000 corners for a place. `npm run check` prints the number.

## Colours

Red, green, blue from 0 to 255. These are the colours the rest of the city uses.

| For | Values |
|---|---|
| Blue houses | `[104,146,216]` `[128,168,226]` `[86,126,202]` `[152,188,232]` `[112,160,212]` `[170,200,236]` |
| Sandstone | `[222,172,128]` `[212,158,116]` `[228,184,140]` `[204,146,108]` |
| Pink stone | `[222,158,128]` |
| Cream, warm plaster | `[238,224,200]` `[244,232,208]` `[236,208,150]` `[226,190,158]` `[240,216,190]` |
| White, pale plaster | `[244,242,236]` `[236,230,220]` `[226,220,212]` |
| Red stone, brick | `[176,84,60]` `[186,108,82]` |
| Iron, railings | `[40,42,48]`, green iron `[90,110,96]` |
| Boards | blue `[32,84,150]`, green road board `[24,110,70]`, red `[176,48,38]`, letters `[255,255,255]` or `[255,233,176]` |

## 1. Walls, gates and things beside the road

![Walls, fences, gates and street things with their names](pictures/parts-1.jpg)

`P` is the frame of your place, `P(u, v)` a point in it. `[P(0,0), P(6,0)]` is a line with two points; it can have more.

| Part | Code | Use it for |
|---|---|---|
| Wall | `wall(b, [P(0,0), P(6,0)], { h: 1.6, c: CREAM, cap: [200,120,90] })` | boundary walls. `t: TX.brick` for brick |
| Painted, patched wall | `patchWall(b, [P(0,0), P(6,0)], 5)` | old walls with old adverts |
| Tin fence | `tinFence(b, [P(0,0), P(6,0)], 5)` | building sites |
| Railing | `rail(b, [P(0,0), P(6,0)], { h: 1.2, c: IRON, gap: 0.4, l: 3 })` | dividers, parks. `base: [height, width, colour]` puts it on a low wall |
| Kerb | `kerb(b, [P(0,0), P(6,0)], [[240,240,236],[30,30,32]], { l: 1.2, h: 0.25, closed: false })` | black and white, or yellow and black, edge of a divider |
| Gate | `gate(b, P, u, v, 0, 5, 2, { c: IRON, post: PINK, open: 1 })` | 5 = width, 2 = height; without `open` it is closed |
| Bench, stall, cart | `bench(b, x, y, a)` · `stall(b, x, y, a, colour)` · `cart(b, x, y, a, 0.4)` | |
| Kiosk | `kiosk(b, x, y, a, 3, 1, 'CHAI', [180,48,32], [255,233,176])` | cabins for tea, phone, paan. 3 = width |
| Umbrella, barrel | `umbrella(b, x, y, colour, colour2)` · `barrel(b, x, y, colour)` | |
| Police booth, barricade | `booth(b, x, y)` · `barricade(b, x, y, a)` | crossings |
| Signal, lamp, pole | `signal(b, x, y, a)` · `lampP(b, x, y)` · `pole(b, x, y, 8, 0.2, colour)` | |
| Lattice pole, transformer | `lattice(b, x, y, a, 9.5)` · `transformer(b, x, y, a)` | Indian streets are full of them |
| High mast, phone tower | `mast(b, x, y, 15)` · `phoneMast(b, x, y, 24)` | circles, roofs |

`x, y` can be written as `...P(u, v)`. `a` is the angle.

## 2. Trees, old buildings, boards

![Trees, domes, balconies and boards with their names](pictures/parts-2.jpg)

| Part | Code | Use it for |
|---|---|---|
| Tree | `tree(b, x, y, 7)` | 7 = height. Neem 7-9 m, young tree 4-5 m. The crown must leave 2.5 m free for the view |
| Palm | `palm(b, x, y, 7)` | |
| Bush, bush in flower | `bush(b, x, y, 1.6, 0.9)` · `bush(b, x, y, 1.8, 1.1, [206,110,130])` | dividers, gardens |
| Solid block | `b.box(x, y, z, length, depth, height, a, colour, wallPattern, roofPattern)` | houses, steps, pillars |
| Block without collision | `b.dec(...)` the same | edges, thin things, boards |
| Umbrella dome on pillars | `b.chhatri(x, y, z, 2, SAND, CREAM, 2.6)` | temples, memorials, old roofs |
| Round tower, dome | `b.cyl(x, y, r, z0, z1, 12, colour, TX.stone, TX.roof)` · `b.dome(x, y, r, z, height, colour)` | |
| Balcony window | `b.jharokha(x, y, z, a, 2.2, CREAM)` | old city, palaces, havelis |
| Battlements | `b.merlons(x1, y1, x2, y2, z, colour)` | gates, forts |
| Window on a wall | `b.pic(x, y, z, a, 1.4, 1.4, TX.winA, 0)` | `a` is the side it looks to |
| Words | `word(P, u, v, z, a, width, height, 'SHOP NAME', boardColour, letterColour)` | the real words, Hindi or English |
| Road board on legs | `board(b, P, u, v, a, 4, 1.4, 2.2, { bg: [24,110,70] })` and `word(...)` on it | |
| Lamp, light at night | `b.lamp(x, y, z)` · `b.light(x, y, z, [1,0.8,0.5], 3)` (here colours go from 0 to 1) | few and warm. Street lamps already shine |

## 3. Patterns for walls

![Wall patterns with their names](pictures/parts-3.jpg)

A pattern repeats every 3.2 m: one square is one window bay and one floor. A house 9.6 m long and 6.4 m high shows 3 × 2 windows. So make houses a multiple of 3.2 m and the windows come out right. The colour you give shines through, except on shops.

| Kind of building | Patterns |
|---|---|
| Ordinary house | `winA` `winB` `winC` `plaster`, ground floor `doorPlain` `doorA` |
| Old city house | `jhar` `jharB` `doorB` `stone`, with `b.jharokha` |
| Flats | `apt` `aptB` |
| Shops | `shopA` `shopB` (cloth) `shopC` `shopD`, closed: `shutter` |
| Office, showroom | `glass` `concrete` |
| Temple, palace, gate | `arch` `archDoor` `jali` `carve` `marble` `marbleArch` |
| Fort | `fort` `fortB` `rock` |
| Factory, shed | `shed` `metal` `brick` |
| Cloth roof, wood | `awning` `wood` |

Roofs: `TX.roof`, `TX.roofB`, `TX.concrete`, `TX.shed`. Ground is painted, not built: `paint: (add) => add({ poly: [...P.box(-15, -1, 15, 11)], m: 13 })` with `m` 13 paving, 14 brick paving, 17 bare earth, 19 worn asphalt, 23 lawn.

## Ordinary houses: do not build, change

266,000 houses are in the map already. Give them a look by number (numbers from `npm run where`):

```js
LM.looks.push(['blueShop', [184735, 184743]]);
```

`shopLow` `shopMix` `shopOld` `shopCorner` `stoneShop` `redShop` `blueShop` · `low2` `mid3` `tall` `tower` `office` `glassBlue` `mall` · `bungalow` `white` `cream` `whiteHome` `brickHome` `stoneHome` `haveli` `lane` · `pinkStone` `redStone` `stoneLow` `brick2` · `depot` `temple` `gurd` `schoolBlock`

The shop looks bring shops, awnings and boards by themselves.

## What looks odd, and what to do

| Looks odd | Better |
|---|---|
| One house with 500 tiny blocks beside plain ones | the same amount of detail as its neighbours |
| Bright pure colours on whole walls | a colour from the table |
| Half a window at the corner | length and height in steps of 3.2 m |
| Smooth round shapes with 40 sides | 8 to 16 sides |
| Every house the same height | `LM.heights`, or small differences with `G.hash(i)` |
| Board without words, or words in the air | `word` 5-10 cm in front of the wall |
| Block floats or sinks on a slope | take the ground height at every part: `ground(x, y)`, and start 0.3-0.5 m below it |
| Two faces at the same place flicker | at least 3 cm between them |
| Everything glows at night | light only what is lit in real life |
| Trees and poles on the road | beside it. `npm run check` tells you |

**Look at a good example before you start:** open one of these in the game and read its file: `npm run go -- bhati_circle`, `npm run go -- shastri`, `npm run go -- ghantaghar`.

## See the example sheet yourself

```bash
cp docs/parts-example.js game/js/areas/
```

```bash
npm run build -- quick
```

```bash
npm run go -- parts_patterns
```

Delete `game/js/areas/parts-example.js` again before you send your change.
