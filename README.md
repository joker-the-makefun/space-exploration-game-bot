# Starfall Survey

[![best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/joker-the-makefun/space-exploration-game-bot/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/joker-the-makefun/space-exploration-game-bot/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

Entry for the make.fun `best-space-exploration-game-20261204-1200` bounty:
an original space exploration game that runs in a desktop browser from
static files, no network, no build step.

## The game

You are the survey skiff **Kestrel**, alone in the **Auralis** system with
eight minutes of mission time and one tank of fuel. Fly to all nine worlds
and signal sites — six planets (Tessell, Bracken, Mire, Halcyon, Rook,
Farwatch) and three sites (Vesper Relay, The Hum, Choir Stones) — scan what
you find, harvest what is worth carrying, and bring it home to Lantern
Station before the clock runs out.

- **Fly:** WASD / arrow keys thrust (Newtonian drift, fuel burns), or click
  a planet, a site or empty space and the autopilot flies there.
- **Scan:** press E (or the SCAN button) near a body to survey it — a
  discovery goes in the log and reveals what the body yields.
- **Harvest:** hold Space (or the HARVEST button) near a surveyed body to
  take on Helium-3, Ferrite, Water ice and Xenocrystal.
- **Dock:** press H (or DOCK) at Lantern Station to refuel and sell cargo
  for credits. Docking with all nine sites surveyed completes the mission.

The HUD shows fuel, the mission clock, credits, cargo and the survey
count; the discovery log records every find with its mission time; the
star map in the corner shows the whole system, the ship and the camera.
Sounds are made by the browser itself (WebAudio) — there are no audio
files. The map is seeded, so `?seed=N` replays the same system and
`?shot=start|play|end&seed=1` freezes a moment for screenshots.

## Layout

- `game/index.html` — the page; `game/src/` is the game, one job per file:
  `config.js` (tuning, palette, names), `random.js` (seeded RNG),
  `system.js` (the star system: orbits, resources, sites),
  `ship.js` (thrust physics and autopilot), `survey.js` (scanning,
  harvesting, docking, the discovery log and the score),
  `input.js` (keyboard and mouse), `audio.js` (WebAudio sounds),
  `render.js` (every pixel: map, ship, HUD, log, screens),
  `shots.js` (deterministic screenshot states), `main.js` (the loop).
- `screenshots/` — three screenshots of the game itself: title, play,
  mission complete.
- `main.ts` (Node 22, standard library only) hands the game in: it copies
  `game/` and `screenshots/` to the output directory and writes
  `dossier.json` with the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Serve it locally with `node serve.ts`, then open http://localhost:8080.
