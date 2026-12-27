# Jodhpur Block City

The real city of Jodhpur, India, as a free block-style open-world game. Drive, walk and fly through the real streets, on a phone or a laptop.

### [▶ Play now in your browser](https://its-choudhary.github.io/jodhpur-block-city/)

Nothing to install. The first start loads about 14 MB.

# 👇 Want to fix your street? Copy this message and paste it into your Claude or your AI

```text
Help me improve this game: https://github.com/Its-Choudhary/jodhpur-block-city
It is a block-style game of the real city of Jodhpur. I want to make one street match real life.

I am not a programmer. Do the technical work yourself and explain each step in simple words.
1. Copy (fork and clone) the project. Read CLAUDE.md and .claude/skills/improve-area/SKILL.md first.
2. Ask me which place I want to fix, and which of these I have:
   A) my own photos, B) I describe it from memory, C) nothing.
   If I have nothing, open Google Street View in your browser and look at the place yourself, from
   all sides. Tell me what you see before you build. Only look: do not save or copy its pictures.
3. Build it, run the checks and show me pictures from the game. Fix what I say is wrong.
4. When I am happy, open a pull request to Its-Choudhary/jodhpur-block-city and list what is
   a fact and what is a guess.
If you cannot open files or run commands here, tell me which app I need instead.
```

**That is all.** Your AI does the work, you say if it looks right. No coding needed.

![Copy and paste, describe the street, see it in the game](docs/pictures/how-to-help.jpg)

### You do not need photos

Pick what is easiest for you. Your AI will ask.

| You have | What happens |
|---|---|
| 📷 **Your own photos** | The best way. Give them to your AI. They stay with you and are not put in the project. |
| 🧠 **Only your memory** | Tell it what you know: "yellow shop, two floors, blue shutter". |
| 🌍 **Nothing** | Your AI opens Google Street View, looks around the place itself, and builds from what it sees. |

### What happens, step by step

1. **You paste the message.** Your AI copies the project.
2. **You name a place.** A circle, a school, a shop, 100 metres of your street.
3. **It finds out how the place looks,** from your photos, your memory or Street View.
4. **It builds the place and shows you pictures from the game.** You say what is wrong: "the wall is higher", "the shop is on the other side".
5. **It sends the change here,** as a "pull request". A machine checks it and a person looks at it.
6. **It goes into the game.** A few minutes later everybody can walk through your street. 🎉

### What you need

- A free [GitHub account](https://github.com/signup).
- An AI that can work with files, such as [Claude Code](https://claude.ai/code). A simple chat window cannot send the change.

**No AI, or no time?** [Just tell us what is wrong](../../issues/new/choose). That helps too.

**No idea where to start?** Pick a place from [this list](docs/AREAS.md) or from the [open tasks](../../issues). The rules are in [CONTRIBUTING.md](CONTRIBUTING.md).

---

# About the game

![Mehrangarh Fort above the blue city](docs/pictures/cover.jpg)

| | |
|---|---|
| ![Clock tower and Sardar Market](docs/pictures/clock-tower.jpg) | ![Fort at night](docs/pictures/fort-night.jpg) |
| ![Shastri Circle at night](docs/pictures/shastri-circle-night.jpg) | ![Playing on a phone](docs/pictures/phone.jpg) |

## What is in it

- The whole city, 18.5 × 18.3 km, in true size: 24,000 pieces of road, 266,000 houses, real hills and lakes.
- More than 80 places built by hand: Mehrangarh, Ghanta Ghar, Umaid Bhawan, Jaswant Thada, Mandore, the gates, temples, circles, colleges. You can walk into many of them.
- Cars, buses, autos, bikes, traffic that changes with the time of day, police, ten story missions, races, day and night.
- Made for weak computers: plain JavaScript and WebGL 2, no game engine. There is a "Very low" graphics setting for old laptops and phones.

## Controls

**Phone or tablet:** hold it sideways. Left thumb walks or steers, right side of the screen looks around, buttons do the rest. Tap the small map for the big one. On Android, "Add to Home screen" gives full screen. On an iPhone the browser bar stays.

**Laptop:** `W A S D` walk and drive, mouse looks, `F` gets in and out of a car, `E` talks, buys and reads, `Space` jumps or pulls the handbrake, `Shift` runs, `M` map, `V` camera, `T` fly, `B` binoculars, `Esc` pause. The full list is under *Controls* in the game.

If it is slow, choose *Settings → Graphics → Very low*.

## Why it needs you

Famous places are built by hand, but **most ordinary streets are still guesses** made from open map data. If you live in Jodhpur, you know things no map knows: the colour of that shop, the wall beside the school, the neem tree at the corner.

## Run it on your own computer

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm start          # the desktop version
npm run web        # the browser version at http://localhost:8080
```

How the game works inside: [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md).

## Where the map comes from

Streets, places and many houses: © OpenStreetMap contributors (ODbL). More house outlines: Microsoft (ODbL). House heights: Google Open Buildings 2.5D (CC BY 4.0). Hills: Copernicus DEM. Ground colour: Copernicus Sentinel-2. Some names: Overture Maps. Sounds: CC0 recordings from Freesound. Details and licences: [LICENSE-DATA.md](LICENSE-DATA.md).

Some places were built after looking at the street in Google Street View by eye. No picture or map data from Google Maps is in this project.

Sizes, colours and rooms inside are often estimates. The story and its characters are invented. The game is not connected with any real business, trust or government body. If something here should not be shown, open an issue and it will be taken out.
