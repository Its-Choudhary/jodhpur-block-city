# Run the game on your own computer

You only need this if you want to **change** the game. To play, open the [online version](https://its-choudhary.github.io/jodhpur-block-city/).

There are two ways to see your own copy. Both show the same game.

| | Desktop window (**Electron**) | Browser |
|---|---|---|
| Start | `npm start` | `npm run web`, then open http://localhost:8080 |
| Good for | building, pictures, tests | a quick look, testing on your phone |
| Needs | about 350 MB for Electron, once | nothing extra |

Electron is a program that shows a game or website in its own window. You do not have to learn it. One command gets it, one command starts it.

## Let your AI do it

Paste this into Claude Code or another AI that can use files and commands:

```text
Get this game running on my computer: https://github.com/Its-Choudhary/jodhpur-block-city
Read docs/RUN-THE-GAME.md. Check that I have Node.js 20 or newer and Git, and tell me in simple
words what to install if not. Then clone the project, run "npm install", and start it with
"npm start". If the window does not open, use the table "If something goes wrong" in that file.
```

## Do it yourself, step by step

**1. Install Node.js.** Go to [nodejs.org](https://nodejs.org), take the version marked **LTS**, and click through the installer.

**2. Get the project.** With Git:

```bash
git clone https://github.com/Its-Choudhary/jodhpur-block-city.git
```

Without Git: press the green **Code** button on the project page, then **Download ZIP**, and unpack it. That is enough to play and try things. To send a change you need Git.

**3. Open a terminal in the project folder.**

- Windows: open the folder, click into the address line, type `cmd`, press Enter.
- Mac: open *Terminal*, type `cd ` with a space, drag the folder into the window, press Enter.
- Linux: right click in the folder, "Open in Terminal".

**4. Get Electron.** Only once, it takes a few minutes:

```bash
npm install
```

**5. Start the game.**

```bash
npm start
```

A window opens. Close the window to stop the game.

## Open the game right at a real place

```bash
npm run go -- 26.2945 73.0243
```

The two numbers are the real coordinates: latitude, then longitude. You can add the direction to look at (0 north, 90 east, 180 south, 270 west) and the hour:

```bash
npm run go -- 26.2945 73.0243 90 20
```

A map link in quotation marks works too, and so does the name of a hand-made place:

```bash
npm run go -- "https://www.openstreetmap.org/#map=19/26.2945/73.0243"
```

```bash
npm run go -- ghantaghar
```

In the browser it is the address:
`http://localhost:8080/?at=26.2945,73.0243&heading=90&hour=20`
Online, for everybody:
`https://its-choudhary.github.io/jodhpur-block-city/?at=26.2945,73.0243&heading=90&hour=20`

## Builder mode: the box with the real coordinates

It opens by itself when you start at a place. Otherwise press **N**. On a phone: *Famous places → Go to coordinates*.

![Builder mode shows the real coordinates, the direction and what you look at](pictures/builder-mode.jpg)

| Key | What it does |
|---|---|
| **N** | open or close the box |
| **U** | go to other coordinates. Two numbers or a map link |
| **O** | save a picture without the box and the small map. Desktop: into the folder `shots/`. Browser: into your downloads |
| **I** | copy "where I stand and what I look at" as text for your AI |
| **L** | three hours later, to see morning, evening and night |
| **Y** | load the game again at the same spot, to see a change you just built |
| **T** | fly. Space up, C down, Shift fast |

The box shows:

- **Real place**: latitude and longitude where you stand
- **Game place**: the same spot in metres, as the code uses it
- **Looking**: the direction as on a compass, the same number as `heading` in Street View
- **Built by hand**: the name of the place and the file it is in
- **In the middle**: what the centre of the screen points at: house number, height, distance, its coordinates

## Commands in one table

| Command | What it does | Time |
|---|---|---|
| `npm install` | gets Electron, once | minutes |
| `npm start` | the game in its own window | seconds |
| `npm run go -- LAT LON` | the same, right at a place | seconds |
| `npm run web` | the browser version, http://localhost:8080 | seconds |
| `npm run web -- lan` | also for a phone in the same Wi-Fi; it prints the address | seconds |
| `npm run online` | the game with its own small online server, to test playing together (add `-- lan` for others in the same Wi-Fi) | seconds |
| `npm run where -- LAT LON` or `-- "name"` | what is at this place: roads, houses, coordinates, links | seconds |
| `npm run build -- quick` | after a change, while you work | 20 s |
| `npm run build` | the complete build, before you send | 1-3 min |
| `npm run check` | looks for mistakes | seconds |
| `npm run shot -- LAT LON --around` | pictures to north, east, south and west | 20 s |
| `npm test` | the game plays itself | 2 min |

## If something goes wrong

| You see | Do this |
|---|---|
| `npm` is not recognized / command not found | Node.js is missing, or the terminal was open before you installed it. Close it, open a new one |
| Windows: "running scripts is disabled on this system" | Use *Command Prompt* (`cmd`) instead of PowerShell |
| "Electron failed to install correctly" | `node node_modules/electron/install.js`. A company or school network can block the download |
| "Cannot find package.json" | You are in the wrong folder. Go into `jodhpur-block-city` |
| Linux: the window closes with a "sandbox" message | Use the browser version: `npm run web` |
| No screen (cloud computer) | Pictures and tests still work: `xvfb-run -a npm run shot -- LAT LON --around --soft` |
| "Port 8080 is in use" | `npm run web -- 8090`, then open http://localhost:8090 |
| Slow | In the game: Settings → Graphics → Very low |
| Your change is not in the game | Run `npm run build -- quick`, then press **Y** in builder mode |

Tested on a Mac with an M2 chip and in Linux on GitHub. Windows has not been tested yet: if you try it, [tell us](https://github.com/Its-Choudhary/jodhpur-block-city/issues/6).
