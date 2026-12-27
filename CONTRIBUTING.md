# How to help build Jodhpur

Pick one small place you know well: one circle, one school, 100 to 200 metres of one street. A small place done right is worth more than a big one done roughly.

## Way 1: just tell us (2 minutes)

[Open an issue](../../issues/new/choose), say where it is and what looks wrong. Add photos **you took yourself** if you have them. No faces or number plates, please.

## Way 2: build it with your own Claude (30 to 60 minutes)

This uses your own Claude account and its usage.

**Quickest way:** paste this into [Claude Code](https://claude.ai/code) or another AI that can work with files. It does the steps below together with you.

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

**Want to know every detail?** The whole way with coordinates, Street View, pictures and comparing is in [docs/BUILD-GUIDE.md](docs/BUILD-GUIDE.md). Starting the game on your computer: [docs/RUN-THE-GAME.md](docs/RUN-THE-GAME.md). Which parts and colours fit: [docs/STYLE.md](docs/STYLE.md).

**Or do it step by step:**

**1. Choose a place.** Look in [docs/AREAS.md](docs/AREAS.md) and in the [open issues](../../issues). Write "I am doing this one" in the issue, or open a new one, so that two people do not build the same street.

**Look at it in the game first.** The game has the same coordinates as real life: open `https://its-choudhary.github.io/jodhpur-block-city/?at=26.2778,72.9915` with the two numbers of your place.

**2. Look at the real place.** Three ways: go there and take a few photos in all directions, write down what you remember, or let your AI look around in Google Street View. Useful things to know:

- What stands on each side, how many floors, which colour?
- What exactly do the boards say, and in which colours?
- Walls, railings, gates, dividers, trees, footpaths, stalls: which side, how high?
- What is lit at night?

**3. Get the project.** Press **Fork** at the top of this page. Then either

- open your copy in [Claude Code on the web](https://claude.ai/code), or
- on your computer: install [Node.js](https://nodejs.org) 20+, Git and [Claude Code](https://claude.com/claude-code), then

```bash
git clone https://github.com/YOUR-NAME/jodhpur-block-city.git
cd jodhpur-block-city
npm install
claude
```

**4. Paste this message** and change the first two lines:

```text
Place: Akhaliya Circle, Chopasni Road, Jodhpur (about 26.2778, 72.9915)
What I know: <write what stands there, or attach your own photos, or write "nothing, look in Street View">

Improve this place in the game so that it matches real life. Read CLAUDE.md first and use the
improve-area skill. Ask me about anything you cannot know, do not guess silently. Build it, run
the checks, show me pictures from the game, and fix what I say is wrong. When I am happy, open a
pull request to Its-Choudhary/jodhpur-block-city and list which parts are facts and which are guesses.
```

**5. Compare.** Claude shows you pictures of your street in the game. Say what is wrong in plain words: "the wall is higher", "the shop is on the other side". Repeat until you recognise it.

**6. Send it.** Claude opens a pull request. A machine checks it, then we look at it. You may get questions. When it is accepted, your street is in the online game a few minutes later.

## Rules

**Allowed sources:** your own visit, your own photos, your own memory, [OpenStreetMap](https://www.openstreetmap.org), street pictures with an open licence such as [Mapillary](https://www.mapillary.com), and official or historical facts that you can link.

**Google Street View: look, do not copy.** You or your AI may open it like any visitor, look around the place and build from what you saw, with your own estimates. Street View can be some years old, so say in the pull request that you used it and which month the picture is from. If you know the place, your word counts more than the picture.

**Not allowed:**

- Copying from Google Maps, Street View or Google Earth: no saved pictures or screenshots, no tracing or measuring, no scripts that walk through many places, no map data. Google's terms do not permit it, and it could get this project taken down.
- Pictures, 3D models or sound files in the game. Everything is built from blocks in code, with the parts in [docs/STYLE.md](docs/STYLE.md). A model from somewhere else would look odd and could belong to somebody.
- Logos, advert pictures, phone numbers, faces, names of private people.
- Military places beyond what anybody sees from the public road. No guards, weapons or signs of units.
- Making fun of any religion, community, shop or person. Statues of gods stay simple and respectful.
- Names, characters, art or music from other games.
- Code that talks to the internet, or changes to the game engine mixed with a map change. Engine fixes are welcome as their own pull request.

**Real words on boards.** Write what the real board says. If you cannot read it, leave it blank and say so.

**Say what you guessed.** Guesses are fine when they are named.

By sending a change you confirm that it is your own work from the sources above, and you agree that it may be used, changed and published as part of this project, with map data under the Open Database Licence.

## What makes a change good

| Good | Not good |
|---|---|
| One place, 1 file in `game/js/areas/` | Half the city in one go |
| You can recognise the street | Nice looking, but invented |
| At its real coordinates | "Somewhere near the circle" |
| Same parts and colours as its neighbours | Looks like from another game |
| Cars and people still get through | Walls or poles on the road |
| Pictures from the game in the pull request | "It works, trust me" |
| Light enough for phones | Thousands of tiny blocks |
