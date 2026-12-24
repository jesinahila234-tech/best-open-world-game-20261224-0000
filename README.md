# Emberwick Vale — The Lantern Post

[![make.fun bounty](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/jesinahila234-tech/best-open-world-game-20261224-0000/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/jesinahila234-tech/best-open-world-game-20261224-0000/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

An original open-world courier game that runs in desktop Chrome from static
files — no build step, no network requests, no external assets. Every sprite
is drawn in code and every sound is synthesized with WebAudio.

You are the Lantern Post courier of Emberwick Vale: a 160×160-tile world of
meadows, pine forest, desert, snow peaks, a winding river and a southern
coast, stitched together by lantern-lit roads and one wooden bridge. Five
landmarks anchor the vale — **Lantern Village** and its windmill, **Brinewick
Harbor**, the **Glimmerpoint Light** lighthouse, **Aurel Observatory** in the
snow, and the **Shrine of First Ember** in the old pines. Deliver five
parcels between them, on foot, by pony cart or by sailboat, then free-roam to
recover the 24 fallen star shards.

## How to play

- Follow the amber dashed route and the quest tracker (top left) to each
  pickup and delivery ring.
- Route choice matters: roads and the bridge are fastest, forest/desert/snow
  slow your feet, and the river is a highway if you take the boat.
- A full day/night cycle (7 minutes), rain in the lowlands, snow on the
  peaks, wandering villagers with advice, a compass, a minimap and a full
  world map keep you oriented.

## Controls

| Action | Keys |
| --- | --- |
| Move | WASD or arrow keys |
| Sprint | Hold Shift (drains stamina) |
| Ride / talk | E near the pony cart, sailboat or a villager |
| Drive & sail | W/S throttle · A/D steer · E step off |
| World map | M (click the map to pin a waypoint) |
| Waypoint | Click anywhere in the world |
| Zoom | Mouse wheel |
| Help · Pause · Mute · Restart | H · P · N · R |

## Run it

```sh
node serve.ts          # serves game/ at http://127.0.0.1:8080
```

Or serve the `game/` folder with any static HTTP server and open
`index.html`. Screenshot scenes are built in: `?shot=cover`, `?shot=map`,
`?shot=vehicle`, `?shot=night` (see `shots.json`).

## Layout

- `game/index.html`, `game/style.css` — page shell
- `game/src/world.js` — seeded world generation, biomes, roads, route finding
- `game/src/render.js` — terrain, landmarks, characters, sky, weather, night
- `game/src/player.js` — movement, stamina, cart, boat, camera
- `game/src/quests.js` — the delivery chain and villagers
- `game/src/minimap.js` — minimap, full map, compass
- `game/src/hud.js` — quest tracker and screens
- `game/src/audio.js` — synthesized music, ambience and SFX
- `game/src/main.js` — state, input, main loop, screenshot scenes
- `main.ts` — hand-in program (copies `game/` + `screenshots/`, writes `dossier.json`)

MIT licensed — see `LICENSE`.
