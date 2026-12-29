# The online server

Up to 60 people play in one city. This small server tells each game who else is there, where they are and what they look like. Everything else (traffic, people, police, missions) runs in each player's own game.

| File | What it does |
|---|---|
| `room.js` | The rules: 60 places, names, who is told what. Used by both servers below |
| `worker.js`, `wrangler.toml` | The online server on Cloudflare |
| `local.mjs` | The same on your own computer, for testing or for one Wi-Fi |

## Test on your own computer

```bash
npm run online
```

Open http://localhost:8792 in two windows and join with two names. With `npm run online -- lan` others in the same Wi-Fi can join too; the address is shown.

## Put a server online

The free Cloudflare plan is enough and needs no card.

1. `npm run server-login` opens Cloudflare in the browser. Make a free account or log in, then press **Allow**.
2. `npm run server-up` puts the server online and shows its address.
3. Write the address (`wss://.../ws`) into `CITY` in `game/js/net.js` and the same address without `/ws` into the safety line of `game/index.html`: `connect-src 'self' wss://...`. `npm run check` tells you if the two do not match.

## What the server knows

The name a player typed, the look, the place in the game and the traffic round the player, only while that player is online. Nothing is saved. There is no chat. Names with phone numbers or rude words are refused.

## A new version of the server

A room goes on with its old code as long as people play in it. If the messages changed, give the room a new name in `worker.js` (`jodhpur-eu2`, then `jodhpur-eu3`): everybody who loads the page then meets in the new one.
