# Tumbleworks

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/GHEA12/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/GHEA12/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A physics sandbox game built for the make.fun "Make the best physics sandbox
game" bounty.

Build towers, bridges and machines out of planks, crates, balls, ropes and
springs, then knock them down and build them better. The simulation is a
verlet particle engine written from scratch: every part is particles joined
by constraints, so structures stand, lean, sag and come apart the way real
ones do, and a bridge bows under a rolling ball.

## How to play

- **1–0** pick a tool on the build toolbar: Ball, Wrecker, Crate, Plank,
  Beam, Wheel, Rope, Spring, Anchor, Bomb, Grab, Erase.
- **Click** drops a part; **drag** lays a plank, beam, rope or spring
  between two points.
- **Grab** picks a part up and flings it. **Click a bomb again** to blow it up.
- **Space** pauses, **Up/Down** change gravity, **C** clears the yard,
  **R** resets the scene, **M** mutes, **H** shows help.
- **Mouse** alone is enough to build; the keyboard is for speed.

## The scenes

1. **Free Play** — an open yard. Build anything, no rules, no timer.
2. **Topple the Tower** — a five-storey crate tower with a golden crate on
   top. Bring it down.
3. **Bridge the Gap** — a ball waits on the left cliff and a flag stands on
   the right. Build a bridge and roll the ball across.
4. **Drop Zone** — three balls on a high shelf, one bucket below. Guide all
   three home.

Finishing a challenge pays points and stars; the best score is kept in the
browser.

## Running it

No build step and no network: every file the game loads lives under `game/`.

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. Screenshots are staged
with `?shot=build|collapse|bridge|title&seed=7` — see `shots.json`.
