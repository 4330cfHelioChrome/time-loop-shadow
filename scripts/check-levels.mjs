// Level checker: `npm run check`
// Plays each level's scripted solution headlessly. Fails if a level has a bad map or its solution does not work.
import { LEVELS } from '../src/levels.js';
import { LOOP_TICKS, TICK_RATE, World, parseLevel } from '../src/sim.js';

const SPEED_STEP = 4.5 / TICK_RATE;

/** Turns a list of steps into one run: returns the finished world. */
function play(level, shadows, steps) {
  const world = new World(level, shadows);
  let i = 0;
  let waitLeft = 0;
  let pressed = false;
  while (!world.over) {
    const step = steps[i];
    const input = { dx: 0, dy: 0 };
    if (!step) {
      world.commit();
      break;
    }
    const [kind, a, b] = step;
    if (kind === 'goto') {
      const dx = a - world.player.x;
      const dy = b - world.player.y;
      if (Math.hypot(dx, dy) <= SPEED_STEP) {
        world.player.x = a; // snap: walking is exact enough for the check
        world.player.y = b;
        i += 1;
        continue;
      }
      input.dx = dx;
      input.dy = dy;
    } else if (kind === 'wait') {
      waitLeft = waitLeft || Math.round(a * TICK_RATE);
      waitLeft -= 1;
      if (waitLeft <= 0) {
        waitLeft = 0;
        i += 1;
      }
    } else if (kind === 'until') {
      if (world.t >= Math.round(a * TICK_RATE)) {
        i += 1;
        continue;
      }
    } else if (kind === 'press') {
      input[a] = true;
      i += 1;
      pressed = true;
    } else if (kind === 'commit') {
      world.commit();
      break;
    }
    world.step(input);
  }
  return world;
}

let failed = false;
for (const def of LEVELS) {
  const problems = [];
  if (def.map.length !== 12 || def.map.some((r) => r.length !== 20)) problems.push('map must be 20 x 12');
  const level = parseLevel(def);
  if (!level.start) problems.push('no start S');
  if (!level.exit) problems.push('no exit E');
  if (problems.length) {
    failed = true;
    console.error(`FAIL level ${def.id} ${def.name}: ${problems.join(', ')}`);
    continue;
  }
  const shadows = [];
  let result = 'no runs';
  const runs = def.solution;
  runs.forEach((steps, idx) => {
    const w = play(level, shadows, steps);
    const last = idx === runs.length - 1;
    result = `run ${idx + 1}: ${w.over.type} @${(w.t / TICK_RATE).toFixed(1)}s ${w.over.text}`;
    if (!last) {
      if (w.over.type !== 'commit' && w.over.type !== 'time') {
        failed = true;
        console.error(`FAIL level ${def.id} ${def.name}: setup ${result}`);
      }
      shadows.push(w.recording());
    } else if (w.over.type !== 'win') {
      failed = true;
      console.error(`FAIL level ${def.id} ${def.name}: ${result}`);
    }
  });
  // these plans skip a device or a shadow: they must NOT escape
  (def.breaks || []).forEach((runsB, n) => {
    const sh = [];
    let w;
    runsB.forEach((steps) => {
      w = play(level, sh, steps);
      sh.push(w.recording());
    });
    if (w.over.type === 'win') {
      failed = true;
      console.error(`FAIL level ${def.id} ${def.name}: shortcut #${n + 1} also escapes (the puzzle can be skipped)`);
    }
  });
  console.log(`level ${def.id} ${def.name.padEnd(18)} shadows ${shadows.length} (par ${def.par}) -> ${result}`);
}
console.log(failed ? '\nFAILED' : '\nOK');
process.exit(failed ? 1 : 0);
