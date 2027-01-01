# Jodhpur Block City

The real city of Jodhpur, India, as a free block-style open-world game. Drive, walk and fly through the real streets, on a phone or a laptop.

### [▶ Play now in your browser](https://its-choudhary.github.io/jodhpur-block-city/)

Nothing to install. The first start loads about 14 MB.

### [⬇ Android app (APK)](https://github.com/Its-Choudhary/jodhpur-block-city/releases/latest/download/Jodhpur-Block-City.apk)

The same game as an app: always full screen, as sharp as your screen, starts fast, and gets new versions of the game by itself. About 13 MB, no login. Open the file after the download; Android asks once if it may install apps from this source. Needs Android 8 or newer.

# 👇 Want to fix your street? Copy this message and paste it into your Claude or your AI

```text
Help me improve this game: https://github.com/Its-Choudhary/jodhpur-block-city
It is a block-style game of the real city of Jodhpur. I want to make one street match real life.

I am not a programmer. Do the technical work yourself and explain each step in simple words.
1. Copy (fork and clone) the project. Read CLAUDE.md, docs/BUILD-GUIDE.md and docs/STYLE.md first.
2. Ask me which place I want to fix. Find its real coordinates (latitude, longitude) and check
   with "npm run where" that it is the right spot. Show me how it looks in the game now.
3. Ask me which of these I have: A) my own photos, B) I describe it from memory, C) nothing.
   If I have nothing, open Google Street View in your browser at the same coordinates and look
   north, east, south and west yourself. Tell me what you see before you build. Only look: do
   not save or copy its pictures.
4. Build it with the parts from docs/STYLE.md so that it fits the rest of the game. Run the
   checks, make pictures of the game from the same spots and compare. Fix what I say is wrong.
5. When I am happy, open a pull request to Its-Choudhary/jodhpur-block-city and list what is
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
2. **You name a place.** A circle, a school, a shop, 100 metres of your street. A name, two coordinates or a map link is enough.
3. **It goes to the same spot in the game** and shows you how it looks now.
4. **It finds out how the place really looks,** from your photos, your memory or Street View.
5. **It builds the place and shows you new pictures.** You say what is wrong: "the wall is higher", "the shop is on the other side".
6. **It sends the change here,** as a "pull request". A machine checks it and a person looks at it.
7. **It goes into the game.** A few minutes later everybody can walk through your street. 🎉

## 📍 Jump to your street in the game

The game has the **same coordinates as real life**. So you, your friends and your AI always find the same spot.

1. **Get the two numbers.** In Google Maps or [OpenStreetMap](https://www.openstreetmap.org): right click on the place (on a phone: press long). You see something like `26.2945, 73.0243`.
2. **Put them behind the game address:**
   [`https://its-choudhary.github.io/jodhpur-block-city/?at=26.2945,73.0243`](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2945,73.0243)
   Or in the game: *Famous places → Go to coordinates*. A map link works too.
3. **Look around.** A box shows the real coordinates and what you look at. Press **O** for a picture. Press **I** to copy the place (on a phone, use the buttons in the box), paste it to your AI and write what is wrong: "this house is blue and has 3 floors".

![Builder mode: real coordinates, direction and what you look at](docs/pictures/builder-mode.jpg)

## 📚 The guides

Simple steps, for you and for your AI.

| Guide | What is in it |
|---|---|
| [Make a street match real life](docs/BUILD-GUIDE.md) | the whole way: coordinates, Street View, building, comparing, sending |
| [Style and parts](docs/STYLE.md) | which walls, shops, trees and colours fit, with pictures and the code for each |
| [Run the game on your computer](docs/RUN-THE-GAME.md) | Electron and browser step by step, all commands, help when something fails |
| [Places that need help](docs/AREAS.md) | the list, with coordinates |
| [Rules](CONTRIBUTING.md) | what is allowed and what is not |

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
- Shops you walk into: sweets, samosa, dhabas where you sit down and eat, medical stores, clothes, weapons.
- **Be a boy or a girl** and wear what you like: about 100 pieces from T-shirts, jeans, dresses and co-ord sets to kurta sets, sari, lehenga, bandhgala and safa, plus shoes, caps, glasses, bags and hair styles. Key **0** (or *Menu → Clothes*) opens your wardrobe, also other players see what you wear.
- **Six Zudio shops with walk-in floors** (Paota, SVP Towers, 9th E Road, PWD Colony, Ashok Nagar, Pratap Nagar): stairs, lift, women, men, kids, shoes, trial rooms. The fronts are built by eye; the rooms and prices are our own guess. *Esc → Shops* shows the way to the nearest.
- Health comes back by itself after a few seconds, on foot and in a car. Food and the first aid boxes at 80 hospitals work faster.
- Cars, buses, autos, bikes, traffic that changes with the time of day, police that search, chase and set road blocks, ten story missions, races, day and night.
- Real city bus lines: the 5 electric lines of the official live map and 12 city bus lines. Get on, walk through the bus, sit down, enjoy the view, get off anywhere you like or skip to your stop. Or work as a bus driver or taxi driver.
- Races: Pause, then **Race with friends or the computer** (or the X key). Pick one of 7 tracks on real roads or a mark on the map, the vehicle for everybody, up to 7 friends who are online and up to 7 computer racers. X puts you back on the road when you are stuck.
- Play online: up to 60 people in one city. You see the others in the streets and on the map with their names, and can go straight to a friend. Traffic, people, police, buses, signals and the time of day are the same for everybody; missions and money are your own. You can sit as a passenger in a vehicle that another player drives: stand next to it and press F (GET IN on a phone), E changes the seat. There is a chat (Enter, or the CHAT button on a phone): links, phone numbers and rude words are held back, you can hide a player or switch it off. In the **Inbox** two players write to each other in private, also when one of them is not online, and can send each other real photos from the camera or the gallery. No account. Photos that you take with your phone in the game can be shared on **City photos**, where everybody online sees them; you can take your own back and report others. The server saves the chat, the messages and the photos, and its owner (the Server Master) can see them and remove photos; everything else is forgotten when you leave.
- Made for weak computers: plain JavaScript and WebGL 2, no game engine. There is a "Very low" graphics setting for old laptops and phones.

## Controls

**Phone or tablet:** hold it sideways. Left thumb walks or steers, right side of the screen looks around, buttons do the rest. *Menu → Phone controls* lets you choose: joystick, arrows, W A S D keys, steering wheel or tilting the phone. There you can also move and resize every button. Tap the small map for the big one. The back button of the phone goes one step back in the menus.

**Laptop:** `W A S D` walk and drive, mouse looks, `F` gets in and out of a car, `E` talks, buys and reads, `1` to `7` or the wheel changes the weapon, `R` reloads, `Space` jumps or pulls the handbrake, `Shift` runs, `C` crouches (quiet, hard to see), `Z` puts your hands up when the police are after you, `M` map, `V` camera, `T` fly, `B` binoculars, `O` your phone (camera, selfies with poses, photos you can download), `X` full screen, `Esc` pause. In a bus: `E` sit or stand, `F` get off (anywhere), `G` skip the trip. The full list is under *Controls* in the game.

**Full screen:** press the orange button at the top right, or `X` on a laptop. The game then covers everything, without the browser bar. An iPhone does not allow this for web pages: tap *Share → Add to Home Screen* and open the game from there.

Phones start with *High* graphics. If your phone is too slow for it, the game lowers them by itself. *Settings → Pictures per second → Steady 30* helps weak phones and saves battery. You can also choose *Settings → Graphics → Very low*.

## Why it needs you

Famous places are built by hand, but **most ordinary streets are still guesses** made from open map data. If you live in Jodhpur, you know things no map knows: the colour of that shop, the wall beside the school, the neem tree at the corner.

## Run it on your own computer

Only needed if you want to change it. You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install                        # once: gets Electron, the program that shows the game window
npm start                          # the game in its own window
npm run go -- 26.2945 73.0243      # the same, right at a real place
npm run web                        # or in the browser at http://localhost:8080
```

Never done this before? [Every click is explained here](docs/RUN-THE-GAME.md), with a message your AI can use to do it for you.

How the game works inside: [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md).

## Where the map comes from

Streets, places and many houses: © OpenStreetMap contributors (ODbL). More house outlines: Microsoft (ODbL). House heights: Google Open Buildings 2.5D (CC BY 4.0). Hills: Copernicus DEM. Ground colour: Copernicus Sentinel-2. Some names: Overture Maps. Sounds: CC0 recordings from Freesound. Details and licences: [LICENSE-DATA.md](LICENSE-DATA.md).

Some places were built after looking at the street in Google Street View by eye. No picture or map data from Google Maps is in this project.

Sizes, colours and rooms inside are often estimates. The story and its characters are invented. The game is not connected with any real business, trust or government body. If something here should not be shown, open an issue and it will be taken out.
