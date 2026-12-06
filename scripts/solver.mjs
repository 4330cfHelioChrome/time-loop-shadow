// Shared solver for the level generators (gen-levels.mjs and gen-random.mjs)
// Hand-drawn maps + a short plan per level. A BFS walker turns each plan into exact steps, inserts the
// waits needed to cross blinking lasers, searches start delays so guards never see an agent, and checks that
// removing any shadow makes the level unsolvable by the same plan. Output: src/levels-gen.js
import { LOOP_TICKS, TICK_RATE, World, parseLevel } from '../src/sim.js';

const SPEED_STEP = 4.5 / TICK_RATE;

export function play(level, shadows, steps) {
  const world = new World(level, shadows);
  let i = 0;
  let waitLeft = 0;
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
        world.player.x = a;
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
    } else if (kind === 'commit') {
      world.commit();
      break;
    }
    world.step(input);
  }
  return world;
}

const wallish = (level, x, y) => y < 0 || x < 0 || y >= level.h || x >= level.w || level.rows[y][x] === '#';

function bfs(level, from, to) {
  const key = (x, y) => y * level.w + x;
  const dist = new Map([[key(...from), 0]]);
  const prev = new Map();
  const queue = [[...from, 0]];
  // Dijkstra-ish: lasers cost extra so the walker prefers to go around
  const heap = [[0, ...from]];
  while (heap.length) {
    heap.sort((a, b) => a[0] - b[0]);
    const [d, x, y] = heap.shift();
    if (d > (dist.get(key(x, y)) ?? Infinity)) continue;
    if (x === to[0] && y === to[1]) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (wallish(level, nx, ny)) continue;
      const c = level.rows[ny][nx];
      const cost = 1 + (c === 'l' || c === 'm' ? 6 : 0);
      const nd = d + cost;
      if (nd < (dist.get(key(nx, ny)) ?? Infinity)) {
        dist.set(key(nx, ny), nd);
        prev.set(key(nx, ny), [x, y]);
        heap.push([nd, nx, ny]);
      }
    }
  }
  void queue;
  const path = [to];
  let cur = to;
  while (key(...cur) !== key(...from)) {
    cur = prev.get(key(...cur));
    if (!cur) return null;
    path.push(cur);
  }
  return path.reverse();
}

// time (s) at which a laser cell of this kind is dark for [t0, t1]
const LASER_MARGIN = Number(process.env.LASER_MARGIN ?? 0.3); // seconds of room on both sides of a crossing, for human timing
const darkOk = (kind, t0, t1) => {
  const m = ((t0 % 3) + 3) % 3;
  const len = t1 - t0;
  if (kind === 'l') return m >= 1.5 + LASER_MARGIN && m + len <= 3 - LASER_MARGIN;
  return m >= LASER_MARGIN && m + len <= 1.5 - LASER_MARGIN;
};

/** Expand one run of the plan into exact steps (start delay d). */
function expandRun(level, shadows, run, d) {
  const steps = d > 0 ? [['until', d]] : [];
  let cur = [Math.floor(level.start.x), Math.floor(level.start.y)];
  const nowT = () => play(level, shadows, steps).t / TICK_RATE;
  for (const item of run) {
    const [kind, a, b] = item;
    if (kind === 'to') {
      const path = bfs(level, cur, [a, b]);
      if (!path) return null;
      for (let i = 1; i < path.length; i += 1) {
        const [x, y] = path[i];
        const c = level.rows[y][x];
        if (c === 'l' || c === 'm') {
          // we stand on the previous cell centre; entering the laser cell takes ~0.11 s, leaving it ~0.33 s
          steps.push(['goto', path[i - 1][0] + 0.5, path[i - 1][1] + 0.5]);
          const t0 = nowT();
          let w = t0;
          while (!darkOk(c, w + 0.11 - 0.05, w + 0.34 + 0.05) && w < t0 + 6) w += 0.05;
          steps.push(['until', Number(w.toFixed(2))]);
        }
        steps.push(['goto', x + 0.5, y + 0.5]);
      }
      cur = [a, b];
    } else if (kind === 'at') steps.push(['until', a]);
    else if (kind === 'wait') steps.push(['wait', a]);
    else if (kind === 'press') steps.push(['press', a]);
    else if (kind === 'commit') steps.push(['commit']);
  }
  return steps;
}

export function solve(def, plan, maxBudget = 1500, minTol = 0) {
  const level = parseLevel(def);
  let budget = maxBudget;
  const delays = [];
  for (let d = 0; d <= 14; d += 0.5) delays.push(d);
  const out = [];
  const go = (i, shadows) => {
    if (i === plan.length) return !minTol || tolerance(level, out.slice(), minTol) >= minTol;
    const last = i === plan.length - 1;
    const cands = plan[i].fixed ? [0] : delays;
    for (const d of cands) {
      if (budget-- <= 0) return false;
      const steps = expandRun(level, shadows, plan[i].steps, d);
      if (!steps) continue;
      const w = play(level, shadows, steps);
      const ok = last ? w.over.type === 'win' : w.over.type === 'commit';
      if (process.env.DEBUG && (i >= Number(process.env.DEBUG) || !ok)) console.log('run', i, 'd', d, w.over.type, (w.t / TICK_RATE).toFixed(1), w.over.text);
      if (!ok) continue;
      out[i] = steps;
      if (go(i + 1, last ? shadows : [...shadows, w.recording()])) return true;
    }
    return false;
  };
  const ok = go(0, []);
  return ok ? out : null;
}

/** A plan must not still win when a shadow run is dropped. */
export function minimal(def, runs) {
  const level = parseLevel(def);
  const bad = [];
  for (let skip = 0; skip < runs.length - 1; skip += 1) {
    const sh = [];
    let w;
    runs.forEach((steps, i) => {
      if (i === skip) return;
      w = play(level, sh, steps);
      if (i < runs.length - 1) sh.push(w.recording());
    });
    if (w.over.type === 'win') bad.push(skip + 1);
  }
  return bad;
}


// ---------------------------------------------------------------- timing tolerance (human margin)
export const MAX_SHIFT = 15;
const shiftRec = (rec, d) => {
  const f = rec.frames;
  if (d > 0) return { frames: [...Array(d).fill(f[0]), ...f] };
  return { frames: f.slice(Math.min(-d, f.length - 1)) };
};

/** Plays all runs; null if a setup run fails or the last run does not win. Returns the shadow recordings. */
export function replay(level, runs) {
  const shadows = [];
  for (let i = 0; i < runs.length; i += 1) {
    const w = play(level, shadows, runs[i]);
    if (i < runs.length - 1) {
      if (w.over.type !== 'commit' && w.over.type !== 'time') return null;
      shadows.push(w.recording());
    } else if (w.over.type !== 'win') return null;
  }
  return shadows;
}

/**
 * How many ticks (1 tick = 1/30 s) each shadow can run earlier or later than recorded while the final run
 * still wins. cap limits the search. Small numbers mean a puzzle that needs frame-perfect play.
 */
export function tolerance(level, runs, cap = MAX_SHIFT) {
  const shadows = replay(level, runs);
  if (!shadows) return -1;
  const last = runs[runs.length - 1];
  let tol = cap;
  for (let i = 0; i < shadows.length && tol > 0; i += 1) {
    for (const sign of [1, -1]) {
      let d = 0;
      while (d < tol && play(level, shadows.map((s, j) => (j === i ? shiftRec(s, sign * (d + 1)) : s)), last).over.type === 'win') d += 1;
      tol = Math.min(tol, d);
    }
  }
  return tol;
}

/** Per (shadow, direction) tolerances: [min, sum]. The sum lets the search climb out of plateaus. */
export function tolScore(level, runs, cap = MAX_SHIFT) {
  const shadows = replay(level, runs);
  if (!shadows) return [-1, -1];
  const last = runs[runs.length - 1];
  let min = cap;
  let sum = 0;
  for (let i = 0; i < shadows.length; i += 1) {
    for (const sign of [1, -1]) {
      let d = 0;
      while (d < cap && play(level, shadows.map((s, j) => (j === i ? shiftRec(s, sign * (d + 1)) : s)), last).over.type === 'win') d += 1;
      min = Math.min(min, d);
      sum += d;
    }
  }
  return [min, sum];
}
const better = (a, b) => a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);

/** Coordinate descent over every `until`/`wait` time: keeps the level solved, maximises the tolerance. */
export function robustify(def, runs, target = 10, passes = 6) {
  const level = parseLevel(def);
  let best = runs.map((r) => r.map((s) => [...s]));
  let score = tolScore(level, best, target);
  if (score[0] >= target) return { runs: best, tol: score[0] };
  const tryCand = (cand) => {
    const t = tolScore(level, cand, target);
    if (better(t, score)) {
      best = cand;
      score = t;
      return true;
    }
    return false;
  };
  const deltas = process.env.FINE ? [-0.5, -0.4, -0.3, -0.2, -0.15, -0.1, -0.05, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5] : [-0.9, -0.6, -0.4, -0.3, -0.2, -0.1, 0.1, 0.2, 0.3, 0.4, 0.6, 0.9];
  const dStep = process.env.FINE ? 0.1 : 0.25;
  for (let pass = 0; pass < passes && score[0] < target; pass += 1) {
    let improved = false;
    // single timed steps
    for (let r = 0; r < best.length; r += 1) {
      for (let s = 0; s < best[r].length; s += 1) {
        const step = best[r][s];
        if (step[0] !== 'until' && step[0] !== 'wait') continue;
        for (const dl of deltas) {
          const v = Number((step[1] + dl).toFixed(2));
          if (v < 0.05 || v > 29.5) continue;
          const cand = best.map((x) => x.slice());
          cand[r] = best[r].slice();
          cand[r][s] = [step[0], v];
          if (tryCand(cand)) {
            improved = true;
            break;
          }
        }
      }
    }
    // start delays: add or change a wait at the very start of a run
    for (let r = 0; r < best.length; r += 1) {
      for (let d = dStep; d <= 14; d += dStep) {
        const cand = best.map((x) => x.slice());
        cand[r] = best[r][0]?.[0] === 'until' ? [['until', Number(d.toFixed(2))], ...best[r].slice(1)] : [['until', Number(d.toFixed(2))], ...best[r]];
        if (tryCand(cand)) improved = true;
      }
    }
    // whole-run moves: shift every timed step of one run together
    for (let r = 0; r < best.length; r += 1) {
      for (const dl of [-1.2, -0.9, -0.6, -0.45, -0.3, -0.15, 0.15, 0.3, 0.45, 0.6, 0.9, 1.2]) {
        const cand = best.map((x) => x.slice());
        let ok = true;
        cand[r] = best[r].map((st) => {
          if (st[0] !== 'until' && st[0] !== 'wait') return st;
          const v = Number((st[1] + dl).toFixed(2));
          if (v < 0.05 || v > 29.5) ok = false;
          return [st[0], v];
        });
        if (ok && tryCand(cand)) improved = true;
      }
    }
    if (!improved) break;
  }
  return { runs: best, tol: score[0] };
}
