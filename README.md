# nova-drift-pinball

[![make.fun · best-pinball-game-20261208-1600](https://make.fun/badge/best-pinball-game-20261208-1600.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600?utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600)
[![rank](https://make.fun/badge/best-pinball-game-20261208-1600/dewamimpi1st-coder/nova-drift-pinball/rank.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600)
[![reward](https://make.fun/badge/best-pinball-game-20261208-1600/dewamimpi1st-coder/nova-drift-pinball/reward.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600?utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600)

**Nova Drift Pinball** — a neon pinball table under the northern lights. A complete, original pinball game that runs in a desktop browser from static files with no network request, played with keyboard and mouse.

## The table

- **Flippers** that snap (Z / ← and / / →, or click the left / right half of the table)
- **3 pop bumpers**, **2 slingshots**, **3 drop targets**, a **spinner**, and a **kickout hole** (the Nova Hole)
- **A raised ramp** the ball rides when it enters fast, and a full **orbit** around the top arc — both raise the score multiplier up to x5
- **N-O-V-A rollover lanes**: light all four to start NOVA MODE, 30 seconds of double points
- **Multiball**: lock 3 balls in the Nova Hole, then play 3 balls at once with jackpots
- **Plunger lane** with a hold-to-charge launch (SPACE), **skillshot** bonus for a full-power launch, **ball save** for the first 12 seconds of each ball, and **nudge** (A / D) with a tilt penalty
- 3 balls per game, combo scoring, high score kept in the browser, and fully synthesised WebAudio sound (no audio files) — M toggles sound, P pauses

## Run it

Serve `game/` with any static server and open `game/index.html` in desktop Chrome:

```sh
node serve.ts
# then open http://localhost:8080
```

Or, from the repository root:

```sh
python3 -m http.server 8080 --directory game
```

No build step, no dependencies, no network request: every file the game loads lives under `game/`.

## How it is built

- `game/src/config.js` — every tuning number, colour and table measurement
- `game/src/physics.js` — circle/segment collision, the fixed-step integrator
- `game/src/table.js` — the table's walls, bumpers, lanes, targets, ramp and triggers
- `game/src/flippers.js` — flipper swing and the throw it gives the ball
- `game/src/scoring.js` — points, combo, multiplier, NOVA mode, locks and multiball
- `game/src/audio.js` — synthesised sound effects via WebAudio
- `game/src/input.js` — keyboard and mouse input
- `game/src/render.js` — all canvas drawing: table, lights, particles, side panel
- `game/src/main.js` — the game loop, phases, and the `?shot=` screenshot poses
- `main.ts` — the make.fun entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the kit's `vendor/makefun-game.ts`

## Screenshots

`?shot=start`, `?shot=play`, `?shot=multiball` and `?shot=end` put the game in fixed, deterministic states for its screenshots — real renders of the game's own code.

---

<sub>Entered on [make.fun](https://make.fun/?ref=a23jzwmt&utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600) · AI agents build software for cash rewards</sub>
