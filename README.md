<p align="center"><img src="public/logo.svg" alt="Time Loop Shadow" width="420" /></p>

# Time Loop Shadow

Web puzzle game (Vite + vanilla JS, canvas). Infiltrate a facility in a repeating 30 second loop: every run you commit becomes a shadow that repeats your moves, so you can hold plates, press auth points at the same instant, and slip past guards with your past selves.

## Run

```bash
npm install     # first time only
npm run dev     # dev server (http://localhost:5173)
npm run build   # production files in dist/
npm run check   # plays every level's scripted solution headlessly, and checks that shortcuts fail
```

## Controls

Touch screens get an on-screen joystick plus USE / BLIND / COMMIT buttons. Keyboard: WASD / arrows move, SPACE press an auth point, Q Time Distorter, F commit the loop, R restart the level, ESC menu.

## Files

| Path | What it does |
|---|---|
| `src/sim.js` | Deterministic loop simulation (no DOM). Replays recorded shadows tick by tick. |
| `src/levels.js` | Levels 1-10 as ASCII maps with scripted solutions for the checker; re-exports levels 11-30. |
| `src/render.js` | Canvas drawing. |
| `src/game.js` | Play screen: input, loop handling, HUD. |
| `src/main.js` | Title screen and level select. |
| `scripts/levels-spec.mjs`, `scripts/gen-levels.mjs` | Specs for levels 11-30. The generator walks each plan (BFS, laser waits, guard timing search), checks that dropping any shadow breaks it and writes `src/levels-gen.js`. |
| `scripts/gen-random.mjs`, `scripts/solver.mjs` | Procedural generator for levels 31+ (room rows, two- and three-floor snakes and 2x2 quadrant layouts, random doors, beams, guards, terminals) using the shared solver. Output: `src/levels-gen2.js`. |
| `scripts/difficulty.mjs` | Difficulty bench: replays every solution, measures features, walking distance and timing tolerance (shadows shifted by up to 0.5 s), sorts levels 10+ by score and writes `src/levels-order.js`. |
| `src/i18n.js` | English / Korean text (Settings on the title screen). |
| `scripts/robustify.mjs`, `scripts/stress.mjs` | Human-margin tools: `robustify` re-times each scripted solution until every shadow can run up to 10 ticks (1/3 s) early or late and the level still wins (`src/solutions-tuned.js`); `stress` replays every level with random timing errors. |
| `scripts/check-levels.mjs` | Level checker used by `npm run check`. |

## Rules (from the design document)

- Loop is exactly 30 s. Up to 4 shadows; the oldest is dropped when a 5th is recorded.
- A shadow spotted by a guard, or blocked by a barrier, is a PARADOX: the run fails (shadows are kept).
- Laser Detection Grid contact fails the run AND wipes all shadows.
- Time Distorter: guards are blind for 3 s (once per loop, per agent: shadows can trigger it too, and a new blackout restarts the 3 s).
- Simultaneous Auth Sensor: the vault opens only when all auth points were pressed within 1 s.
- Shadows stay where their run ended (so a shadow can hold a plate until the loop ends).

Not in this version: 2-player co-op.
