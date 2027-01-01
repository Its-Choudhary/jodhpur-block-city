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

The name a player typed, the look, the place in the game and the traffic round the player, only while that player is online. Names with phone numbers or rude words are refused.

**What is saved:** the chat and the private messages, with the names and the time, in the database of the server (the newest 200,000 lines), the photos that players share (the newest 1,500) with the name, the time and the name of the place in the game, and the photos in private messages (the newest 3,000). For the inbox also a fingerprint of the random number of the device. No address, no phone number, no place.

## The chat

A line of the chat has at most 120 letters and goes to everybody online. `cleanSay` in `room.js` looks at it first: links and phone numbers are refused, rude words in English, Hinglish and Hindi are covered with stars. A player can send four lines at once, then one every 2.5 seconds. Each player can hide the lines of another one, or switch the chat off in the settings. A filter never finds everything: if you know a word that is missing, add it to `RUDE` and run `node tools/test/online.mjs`.

## Private messages

Two players can write to each other without anybody else in the city seeing it: the **Inbox** in the chat window, or **Message** in the list of players. Messages wait for a player who is not online. The rules are in `mail()` and `letter()` in `room.js`, the database is in `post.js`.

- The inbox belongs to the device, not to the name: the game makes a random number once and keeps it. A stranger with the same name does not get the messages.
- The same filter as in the chat, at most 200 letters, five new people at once. **Block** stops all messages from a player.
- **The server master can read everything**, private messages too, also old ones: chat window, **All messages**. The inbox and the page where a player types the name say so. Leave those lines in: people have to know who can read what they write.
- **Photos in private messages** (real ones, from the camera or the gallery) go to one person only, and only to somebody who has answered at least once. The game draws every photo anew before it is sent, so the place and the camera that a phone writes into its photos are not sent along, and the server refuses pictures that contain such data. At most 40 a day from one player. They have a table of their own (`Letters` in `photos.js`) and never appear in City photos.
- A received photo is covered until the player taps it. One report is enough: then nobody but the server master sees it until he has looked at it, and the sender cannot delete it any more. Otherwise the sender can delete it for both. The server master can see and remove every photo, the page where a photo is sent says so. Leave that line in.
- `npm run online` keeps messages and photos only until the program ends.

## City photos
Players can share photos that they took with the phone in the game. Everybody online sees them in **City photos**. The rules are in `photo()` and `piece()` in `room.js`, the database is in `photos.js`.

- Only photos of the game, not files from the device. The server takes only plain JPEG pictures without camera data, at most 170 KB, 20 a day from one player. They travel in small parts, so the game goes on smoothly.
- A player can take the own photo back. Others can report a photo; after three reports nobody sees it until the server master has looked at it.
- The server master can see and remove every photo. The page where a player shares a photo says so. Leave that line in.

## The server master

The owner of a server can show himself in gold with a crown and the words SERVER MASTER, and switch back to a normal player at any time. Everybody sees it. As the server master he can read all messages and remove shared photos, see above.

1. `npm run master-key` makes a long random key. It is saved in a file outside this folder and never shown. Only its fingerprint is written to `wrangler.toml`; nobody can work out the key from it.
2. `npm run server-up`.
3. In the game, online: open the chat, write `/master` and paste the key. That device remembers it, and the pause menu then has a button to switch. `/master forget` removes the key from the device.

The server checks the key, so changing the game files does not help anybody. Names like "Admin" or "Server Master" are refused. If somebody has seen your key: `npm run master-key -- new`, then `npm run server-up`; the old key is dead.

## A new version of the server

A room goes on with its old code as long as people play in it. If the messages changed, give the room a new name in `worker.js` (`jodhpur-eu2`, then `jodhpur-eu3`): everybody who loads the page then meets in the new one.
