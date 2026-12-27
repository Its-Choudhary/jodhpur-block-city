---
name: improve-area
description: Make one real place or street of Jodhpur accurate in the game. Use when the user names a place, a street, coordinates or shares photos and wants the game to match real life, or wants to contribute to the map.
---

# Improve one area

Work in small rounds and let the user see pictures early. The user knows the place, you know the code.

## 1. Find it

- Read `docs/BUILD-GUIDE.md` and `docs/STYLE.md` once. They explain every step below in detail.
- Get the real coordinates: from the user, from a link they give, `npm run where -- "name"`, or search OpenStreetMap (`https://nominatim.openstreetmap.org/search?q=...&format=json`, one polite request).
- `npm run where -- LAT LON`. Right spot? Compare road and place names with what the user said. Is there already a hand-made place? Then improve that file instead of building on top, and tell the user.
- `npm run shot -- LAT LON --around --name before`: north, east, south, west from this spot. Look at them, show the user what stands there now, keep them for the pull request.
- The user wants to look around too? `npm run go -- LAT LON`, or the online link with `?at=LAT,LON`.
- Limit the job: one circle, one building, or 100-200 m of one street. Suggest a cut if it is more.

## 2. Collect facts

First ask which one the user has:

- **A, own photos:** look at every one (see below).
- **B, memory:** ask the questions below.
- **C, nothing:** look in Google Street View yourself.

**How to do C.** Open the place in your browser tool (`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=LAT,LON&heading=0`, heading 0 = north, 90 = east). Stand at 2 to 5 spots of this one place and look at heading 0, 90, 180 and 270. These are the same directions as in your `--around` pictures, so compare one by one. For each side write down in words: buildings, floors, colours, boards, walls, dividers, trees. Note the month and year of the picture; it can be old. Only look: no saved pictures, no tracing or measuring, no scripts, no series of places. Do not sign in, and leave a page that asks for a robot check. Do not write down faces, number plates or private people. Then tell the user what you saw and ask what has changed since. No browser tool, or no Street View there? Ask the user to open it and tell you what they see, or use Mapillary.

Then ask in one short list, only what is missing. Good questions:

- Standing at X and looking north/east/south/west: what do you see, left to right?
- How many floors? Colour of wall, doors, shutters? Flat roof, dome, tin roof?
- What do the boards say exactly? Colour of board and letters? Hindi or English?
- Divider: railing, low wall, bushes, nothing? Circle: what stands in the middle?
- Wall, gate, footpath, trees, stalls, parked vehicles, wires: where and how high?
- What is lit at night?

If photos are given: look at every one and write a plan in words, by side of the road and distance. Estimate sizes from known things: a floor 3.2 m, a door 2.1 m, a car 4 m long, an auto 1.7 m high, a lane 3.5 m. Photos stay outside the project.

Tell the user the list "facts / guesses" before building.

## 3. Build

- `cp docs/area-template.js game/js/areas/<short-name>.js` (small letters, numbers, "-"). First comment line: what it is and the sources. Middle of the place: `G.geo(LAT, LON)`, and every other real point too.
- Build in this order: ground and roads, big buildings, walls and gates, circle or divider, boards, trees, small things, lights, parked vehicles. Keep lines short enough to read.
- Set `clear` for map houses that you replace. For ordinary houses beside the road do not build new ones: use `LM.looks` and `LM.heights` with the house numbers.
- Nothing solid on a road. Trees stand beside the road; crowns start above 2.5 m so that drivers can see.
- Use the parts, patterns and colours of `docs/STYLE.md`. Same amount of detail as the neighbours. Reuse the helpers. Repeat things with loops and `G.hash(i)` for small differences.

## 4. Look and correct

```bash
npm run build -- quick && npm run check && npm run shot -- <short-name>
```

And `npm run shot -- LAT LON --around --name after` from the same spots as before. Open every picture yourself first and compare it with your notes, heading by heading. Common mistakes: wrong side of the road (y goes SOUTH), text on the back of a board (angle = the side it looks to), floating or sunken parts on a slope (take `ground(x, y)` at each part), too bright at night, a wall across a lane.

Then show the user the pictures and ask "what is wrong?". Repeat until they say it looks like the real place. Usually three or four rounds.

## 5. Finish

1. `npm run build`, `npm run check`, `npm test` (missions still work).
2. Add one line to the table "Built by contributors" in `docs/AREAS.md`.
3. Take the generated files out: `git checkout -- game/data game/js/onroad.js game/js/areas/list.js`
4. New branch, commit only your area file and the line in AREAS.md. Use the user's own GitHub no-reply address if they have not chosen another one.
5. Ask the user before publishing, then open the pull request with `gh pr create` to `Its-Choudhary/jodhpur-block-city`. Fill in the template: before and after pictures (the user drags them into the web page), sources, facts, guesses, what was not tested.
