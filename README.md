# Lantern of the Sunken Vault

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/cryptorecceh/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/cryptorecceh/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A maze game for make.fun's "Make the best maze game" bounty. Eight drowned
vaults, one lantern, and a map that only fills in where you have walked.

## Play

Serve `game/` with any static server and open `index.html`, or:

```sh
node serve.ts   # then open http://localhost:8080
```

- **WASD / arrow keys** walk corridor to corridor (hold to keep going).
- **Click a corridor** and the bearer pathfinds there; hovering previews the route.
- **P** pause, **R** restart the vault, **M** mute.

## The run

Each vault is a seeded maze with loops braided in, so a wrong turn costs time
rather than the run. From vault 2 the golden EXIT door is locked: find the
golden key first. Gems reward detours into dead ends, torches widen the
lantern's light for 20 seconds, and sentries patrol the corridors — being
caught costs a heart and five seconds. Every run is timed and counted
(time, steps, explored %, gems, score against a par time), best times are
kept per vault, and the right-hand map fills in cell by cell as you explore.

Vaults grow from 13×9 to 27×16, the lantern shrinks, and the sentries
multiply from none to five.

## Layout

- `game/index.html`, `game/style.css` — the page.
- `game/src/maze.js` — carving, braiding, BFS routes, pickup scatter.
- `game/src/levels.js` — the eight vaults and scoring.
- `game/src/render.js` — corridors, lantern fog, minimap, HUD, overlays.
- `game/src/audio.js` — synthesised sound effects, no audio files.
- `game/src/main.js` — state, movement, sentry patrols, input.
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`.
