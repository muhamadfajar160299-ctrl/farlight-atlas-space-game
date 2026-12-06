# The Farlight Atlas

[![Farlight Atlas](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/muhamadfajar160299-ctrl/farlight-atlas-space-game/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/muhamadfajar160299-ctrl/farlight-atlas-space-game/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

A space exploration game for the [make.fun](https://make.fun/c/best-space-exploration-game-20261204-1200)
"Make the best space exploration game" bounty ($175).

You fly the survey skiff **Wren** with one sol — six minutes — to chart the
Veridia Reach: nine worlds and whatever hides between them. Fuel is finite
and the clock is running, so every burn is a decision and every drift is
free. Scan the dark for hidden fuel caches, hold a planet's dashed orbit
ring to survey it, and follow what your discoveries point at: the far ring
pays for the trip out.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No network, no build step.

- **WASD / arrow keys** — thrust (burns fuel; drifting is free)
- **Click the starfield** — set a course and let the autopilot burn toward it
- **E** (or the SCAN button) — long-range scan, reveals hidden caches and sites
- **Space** — brake
- **Enter** — launch · **R** — fly again after the mission ends

Dock at **Meridian Gate** to refuel. Beware **The Maw**: it drinks fuel from
any ship that comes too close. Chart **Farlight Beacon** to learn the course
to **Haven's Echo**, the earthlike world where the atlas ends.

## Systems

- **Fuel** — thrust and scans cost fuel; caches and home base refill it.
- **Time** — a 360-second sol; the mission ends when it runs out.
- **Survey** — hold an orbit ring to chart a world; each discovery pays
  salvage and data, and some discoveries reveal new places on the map.
- **Ship's log** — every find, scan answer and warning, stamped with sol time.
- **Minimap** — the whole Reach at a glance, with the three rings of the route.

## Layout

- `game/` — the playable game, static files only
  - `game/src/config.js` — tuning numbers
  - `game/src/world.js` — the Veridia Reach and its places
  - `game/src/ship.js` — thrust, drift and braking
  - `game/src/scan.js` — scanning, surveying and discovery effects
  - `game/src/log.js` — the ship's log
  - `game/src/audio.js` — synthesized sound (Web Audio, no files)
  - `game/src/input.js` — keyboard and mouse
  - `game/src/render.js` — canvas drawing: stars, planets, ship, scan rings
  - `game/src/minimap.js` — the corner chart
  - `game/src/demo.js` — scripted states for the maker's screenshots
  - `game/src/main.js` — game loop, state machine and HUD
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json`
- `screenshots/` — screenshots of the game, taken by its maker
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT. All names, art, sounds and music are original.
