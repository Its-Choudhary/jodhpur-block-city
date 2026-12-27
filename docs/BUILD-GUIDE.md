# Make a street match real life: the whole way

For people and for AI helpers. Each step says what you get and how to see that it is right.

**In one line:** real coordinates → stand there in the game → look at the real place from the same spot → build with the parts of the game → compare → send.

- Start the game: [RUN-THE-GAME.md](RUN-THE-GAME.md)
- Parts and colours that fit: [STYLE.md](STYLE.md)
- All commands and code words: [../CLAUDE.md](../CLAUDE.md)

## 1. Get the coordinates

The game is a true-size map. **A place in the game has the same latitude and longitude as in real life.** So two numbers are all you need, for example `26.2945, 73.0243`.

Where to get them:

| From | How |
|---|---|
| [OpenStreetMap](https://www.openstreetmap.org) (best, the game map comes from it) | right click on the place → *Show address*. The two numbers are in the list and in the page address |
| Google Maps, laptop | right click on the place, click on the numbers |
| Google Maps, phone | press long on the place, the numbers are in the search box |
| Street View | copy the page address, the numbers are after the `@` |
| Your phone, standing there | the compass app or a map app |
| The game | builder mode shows the numbers for every spot |
| Only a name | `npm run where -- "Akhaliya"` looks in the map data of the project |

First the 26 number (north), then the 73 number (east). Give at least 5 digits after the point: that is one metre. If a number from a phone or another map is a few metres off, trust the road and house outlines in the game: they come from the open map.

Use Google Maps to find out *which spot you mean*. Do not collect map data from it. The exact corners of roads and houses come from step 2.

## 2. See what the game has there

```bash
npm run where -- 26.2945 73.0243
```

You get, for this spot:

- the line for your code: `const [X, Y] = G.geo(26.294500, 73.024300);`
- links to the same spot in the online game, your own game, OpenStreetMap, Mapillary and Street View
- places that are already built by hand, and their file. **If there is one, improve that file.** Do not build on top of it
- roads with number, width and direction
- houses with number, height and corners, in metres

Now stand there:

```bash
npm run go -- 26.2945 73.0243
```

And make the "before" pictures, in the four directions:

```bash
npm run shot -- 26.2945 73.0243 --around --name before
```

Choose a spot **on the road or footpath**, where a person could stand, not in the middle of a house: from there you see something, and Street View has pictures there. The files are in the folder `shots/`: `before-north.png`, `before-east.png`, `before-south.png`, `before-west.png`.

![The four pictures of --around](pictures/four-sides.jpg)

## 3. Find out how it really looks

Best first. You need only one of them.

1. **You were there, or have your own photos.** Give them to your AI.
2. **You remember it.** Tell it in simple words.
3. **Google Street View, only to look.** For places where you have nothing.

### How to use Street View

Open this address. Put your two numbers in, and the direction you want to see:

```text
https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=26.2945,73.0243&heading=0
```

`npm run where` prints this link ready to click. `heading` is a compass: **0 north, 90 east, 180 south, 270 west.** The game uses the same numbers, so you can stand on the same spot, look in the same direction in both, and compare side by side.

1. Look to the north. Write down in words what is there, left to right.
2. The same for east, south and west.
3. Move a few metres along the street and do it again. Two to five spots are enough for one place.
4. Note the month and year of the picture. It is written in the corner.

A good note looks like this. It has the spot, the direction, the side, the count, the colour and the words:

```text
Spot 26.29450, 73.02430, picture from March 2023
North (0):   left: 2 floors, pink stone, 4 windows up, 3 shops down with blue shutters.
             Board over the middle shop: SHARMA STORES, white on red.
             right: low cream wall, about 1.5 m, with an iron gate 4 m wide.
East (90):   road, 2 lanes each side, low divider black and white, no trees.
...
Not sure: what is behind the wall.
```

**Only look.** Google does not allow copying, and it could get this project taken down. So: no saved pictures or screenshots of Street View, no tracing or measuring, no scripts that click through many places, nothing from the 3D view. Your notes in words and your own estimates are fine. Leave out faces, number plates and private people. Pictures **of the game** you may save as many as you like.

### Guess sizes from things you know

| Thing | Size |
|---|---|
| one floor | 3.2 m |
| door | 2.1 m high, 1 m wide |
| shop with shutter | 3 m wide |
| car | 4 m long, 1.5 m high |
| auto rickshaw | 2.6 m long, 1.7 m high |
| one lane of a road | 3.5 m |
| boundary wall | 1.5 to 2 m |
| person | 1.7 m |
| kerb stone | 0.2 m high |
| street lamp | 8 to 10 m |

## 4. Write your list: facts and guesses

Before building, write two short lists, and show them to the person who knows the place. "Shop is yellow: fact. Wall behind the school 1.8 m: guess." The guesses go into the pull request later. Nobody minds a guess. A hidden guess is the problem.

## 5. Build it

```bash
cp docs/area-template.js game/js/areas/my-place.js
```

On Windows: `copy docs\area-template.js game\js\areas\my-place.js`

One place is one file. Use small letters, numbers and "-" in the name. In the file:

1. **Name:** change `template_place` to your own name, in all three lines. Small letters, numbers and "_". It may exist only once in the game.
2. **Position:** put your real coordinates into `G.geo(…, …)`. Do not type metres by hand.
3. **Direction:** `ANGLE`. Streets are never straight. `npm run where` prints the direction of the road as `angle`, copy it.
4. **Points:** `P(u, v)` is a point u metres along the street and v metres to its right.
5. **Order:** ground and road, big buildings, walls and gates, divider or circle, boards, trees, small things, lights, parked vehicles.
6. **Parts:** take them from [STYLE.md](STYLE.md), so that your place looks like the rest of the game.

Ordinary houses beside the road are already there. Do not build them again, change them by their number from `npm run where`:

```js
LM.looks.push(['pinkStone', [184735, 184743]]);  // how they look
LM.heights.push([184735, 9.6]);                  // 3 floors x 3.2 m
```

A real point in the code, for example the corner of a wall: `G.geo(26.294612, 73.024355)`.

## 6. Look, compare, correct

```bash
npm run build -- quick
```

```bash
npm run check
```

Then look at it. In the game: press **Y** in builder mode, walk and fly around. As pictures from the same spots as before:

```bash
npm run shot -- 26.2945 73.0243 --around --name after
```

Put real life and the game next to each other, **same spot, same heading**, and go through this list:

- [ ] Same things on the same side? Left and right are the most common mistake
- [ ] Same number of floors, about the same height compared with the houses beside it?
- [ ] Colours: right in the sun, not only in your memory?
- [ ] Words on the boards exactly right, readable, not mirrored?
- [ ] Nothing floats, sinks into the ground or flickers?
- [ ] Cars and buses still get through? Trees do not hide the road?
- [ ] From above (`npm run shot -- my-place` makes six pictures; their names start with the name of your place): does the shape fit the map?
- [ ] At night: are the right things lit, and not too bright?

One picture from an exact spot:

```bash
npm run shot -- 26.2945 73.0243 --heading 90 --name gate
```

More: `--up 2.5` height of the eye in metres, `--pitch 10` look up, `--hour 18` time of day, `--fov 60` closer.

**How a person tells the AI what is wrong.** Stand in front of it in the game, press **I**, paste the text to your AI and add one sentence:

```text
I stand here in the game Jodhpur Block City:
Real place: 26.294510, 73.024310
Looking: north, heading 0
In the middle: map house 100475, 4.8 m high, 3.4 m away
...
This house has 3 floors in real life and is blue.
```

That is enough for the AI to find the exact house. Three or four rounds are normal.

## 7. Send it

```bash
npm run build
```

```bash
npm run check
```

```bash
npm test
```

Then a branch with only your file and one line in [AREAS.md](AREAS.md), and a pull request. Your AI does this: ask it to follow step 5 in `.claude/skills/improve-area/SKILL.md`. In the text: the coordinates, before and after pictures **from the game**, where you know it from, facts, guesses.

A machine checks it, a person looks at it, and a few minutes after it is accepted it is online. Then send your friends the link to your street:

```text
https://its-choudhary.github.io/jodhpur-block-city/?at=26.2945,73.0243&heading=90&hour=18
```

---

## For AI helpers: the loop in short

```text
where LAT LON         → position, roads, house numbers, existing file, links
shot LAT LON --around → before pictures (open them yourself)
sources               → photos / answers of the user / Street View in the browser tool, heading 0, 90, 180, 270, look only
notes                 → facts and guesses, shown to the user
area file             → G.geo(...) for every real point, parts from docs/STYLE.md
build -- quick, check → fix every message
shot --around         → compare with the notes for each heading, fix, repeat
shot my-place         → from above and at night
show the user         → "what is wrong?", repeat
build, check, test    → then ask before you publish the pull request
```

Turning numbers yourself: x = (longitude − 72.93) × 99796.87, y = (26.375 − latitude) × 111200, in metres, y goes south. Game angle in degrees = heading − 90. In code: `G.geo(lat, lon)` → `[x, y]`, `G.real(x, y)` → `[lat, lon]`, `G.fromCompass(heading)` → angle.

No browser tool? Ask the person to open the Street View link and to tell you what they see. No screen? Add `--soft` to `shot` and `test`, and `xvfb-run -a` in front.
