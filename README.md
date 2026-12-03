# Sunset Circuit — Make the best racing game

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/DigitalDreams-Px/racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/DigitalDreams-Px/racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Bounty: [Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000)

Sunset Circuit is a complete top-down circuit racer that plays offline in a desktop
browser from static files — no libraries, no network requests, no assets beyond code.

- A recognisable circuit: a hand-shaped loop with kerbs, a chequered start/finish line,
  a grandstand, trees, tyre stacks and a sand trap, drawn on a 1280×720 canvas.
- Four cars on the grid: you (red #1) against three AI rivals — Mara, Juno and Kip —
  each with its own pace, racing line and cornering.
- A race that means something: 3 laps, a 3-2-1 countdown, live position (1st–4th),
  lap counter, speed in km/h, race timer, best and last lap times, and a results
  screen with the full standings when the chequered flag falls.
- Arcade handling with consequences: steering, acceleration, braking and reverse,
  off-track grass that slows you down and makes the car slide, and car-to-car bumps.
- Extras: a live minimap, pause, restart, best-race time saved in the browser, and
  WebAudio engine hum, countdown beeps and a finish jingle (no audio files).
- Deterministic screenshot scenes: `?shot=start|play|end&seed=N` replays the real
  rules with an autopilot, so the same seed always gives the same frame.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Drive with arrow keys or WASD, Space to brake, P to pause, R to restart, Enter to
start the race or race again. Or hand the entry in:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `main.ts` — the entry program: copies `game/` and `screenshots/` to the output
  directory and writes `dossier.json` (Node 22).
- `game/` — the playable game as static files (`index.html` + ES modules under
  `game/src/`).
- `screenshots/` — real renders of the game's own code (1280×720).
- `vendor/makefun-game.ts` — copied unchanged from the bounty kit.
- `serve.ts` — a tiny static server for local play-testing.
