# How the game works

Plain JavaScript and WebGL 2. The folder `game/` is a normal website: any web server can show it, and there is nothing to compile. `main.js` puts the same folder into a desktop window (Electron).

## Files

| Part | Files in `game/js` |
|---|---|
| City data: loads roads, houses, hills | `data.js` |
| Turning the city into pictures, in a worker thread | `worker.js`, `raster.js` (ground), `mesher.js` (houses), `streets.js` (dividers, walls, wires, lamps) |
| How houses beside the road look | `scenes.js` |
| Hand-made places | `landmarks.js` (the kit), `places.js`, `fort.js`, `famous.js`, ... and `areas/` for contributors |
| Drawing | `render.js`, `glow.js` (light at night), `signs.js`, `textures.js` (all textures are drawn by code) |
| Cars and traffic | `cars.js`, `veh.js`, `drive.js`, `cab.js`, `nav.js`, `flow.js`, `traffic.js`, `road.js` (how traffic drives: lanes, distance, giving way), `far.js` |
| City buses: the two models inside and outside, signs and doors | `buses.js`, `busdraw.js` |
| City buses: lines and stops (made by `npm run buses` from `tools/buslines.mjs`) | `busdata.js` |
| City buses: timetable, stops, passengers; riding along | `busline.js`, `busride.js` |
| Taxi and bus driver jobs | `jobs.js` |
| Mall escalators, lifts, cinema film, trampolines | `mallfun.js` |
| Playing online: names, other players, player list | `net.js`, server in the folder `server` |
| The same traffic, people, police and time for everybody online | `share.js` |
| Sitting as a passenger in another player's vehicle | `sit.js` |
| People, missions | `life.js`, `missions.js` |
| Police: stars, witnesses, searching, cars, road blocks | `police.js` |
| Police: officers on foot (eyes, cover, arrests) | `cops.js` |
| Police: helicopter; patrols, check points, thief chases | `heli.js`, `patrol.js` |
| Police: everything they say (add your own lines here) | `coptalk.js` |
| Shops you can walk into: one line per shop. What they sell: `MENU` in `missions.js` | `shops.js` |
| Player, keyboard, touch, menus | `player.js`, `input.js`, `touch.js`, `hud.js`, `map.js` (small and big map) |
| Full screen, back button of a phone | `screen.js` |
| Builder mode: real coordinates, jump, pictures | `builder.js` |
| Sound | `audio.js`, `radio.js` |

The world is cut into blocks. Near the player they have full detail, further away simpler ones, and the far city is one light picture.

## Data

| File in `game/data` | What | Made by |
|---|---|---|
| `city.bin.gz`, `city.json`, `overview.jpg` | roads, houses, hills, names | `tools/bake.mjs` from about 230 MB of raw pictures that are not in this project (`tools/fetch-raster.mjs`, `tools/fetch-s2.mjs` get them). You never need this to change a place |
| `level.json.gz` | takes the sideways lean out of roads on hills | `tools/level.mjs` |
| `streets.json.gz` | true road widths, dividers, walls, boards, house looks | `tools/streets.mjs` |
| `lamps.bin.gz` | street lamps | `tools/lamps.mjs` |
| `sounds.bin` | recordings | `tools/sounds/` |

`npm run build` makes the last three map files and `game/js/onroad.js` (houses that stand on a road in the open data) again. The website does the same after every accepted change, so contributors leave these files out.

`tools/areas.txt` has short notes about 171 spots seen by eye. They decide which walls, trees and house styles a normal street gets.

## Useful tools

- `node tools/road-audit.mjs` which roads are closed by houses
- `node tools/stray-audit.mjs 0 1` trees, poles and walls that stand on a road or in a house, for the whole city
- `node tools/street-work/road-by-name.mjs "Name" 140` the line of a road by its name
- `node tools/street-work/blocked-lanes.mjs` walls across small lanes
- `node tools/check.mjs --worst` older places with something solid on a road
- `node tools/site.mjs site` the copy for the public site, made by GitHub after every change: every file gets a version number, so that players see an update after a normal reload. The title screen shows the date of the version

## Speed

Aim: smooth on an old laptop with built-in graphics and on a normal phone. Measured on an Apple M2 (1280 × 720, night, busy places): 60 pictures a second on every level, one frame costs about 1.5-2 ms on "Very low" and 3-4 ms on "High". In a phone simulation with a processor five times slower it still ran at 60, but **real weak phones and PCs have not been tested yet**. Reports are welcome.

On laptops with a fine screen "High" draws up to 4.1 million points, about every point of the screen (`G.PRE` in `game.js`); on the same Apple M2 that also ran at 60. When a computer is too slow, the game first draws fewer points and then steps down one level. When fewer points do not help, it goes back to the sharp picture (`R.adapt` in `render.js`).
