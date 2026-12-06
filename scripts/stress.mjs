// Random timing stress test: every shadow is shifted by a random -K..+K ticks at once, many trials per level.
import { LEVELS } from '../src/levels.js';
import { parseLevel } from '../src/sim.js';
import { play, replay } from './solver.mjs';
const K = Number(process.argv[2]) || 5;
const TRIALS = 40;
let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const shift = (rec, d) => (d > 0 ? { frames: [...Array(d).fill(rec.frames[0]), ...rec.frames] } : { frames: rec.frames.slice(Math.min(-d, rec.frames.length - 1)) });
let weak = 0;
for (const def of LEVELS) {
  const level = parseLevel(def);
  const sh = replay(level, def.solution);
  const last = def.solution.at(-1);
  let wins = 0;
  for (let t = 0; t < TRIALS; t += 1) {
    const w = play(level, sh.map((s) => shift(s, Math.round((rnd() * 2 - 1) * K))), last);
    if (w.over.type === 'win') wins += 1;
  }
  if (wins < TRIALS) {
    weak += 1;
    console.log(`level ${def.id} ${def.name}: ${wins}/${TRIALS}`);
  }
}
console.log(`K=${K} ticks (${(K / 30).toFixed(2)} s): ${LEVELS.length - weak}/${LEVELS.length} levels won every trial`);
