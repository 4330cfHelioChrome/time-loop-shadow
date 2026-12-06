// Level generator: `node scripts/gen-levels.mjs`
// Hand-drawn maps + a short plan per level. A BFS walker turns each plan into exact steps, inserts the
// waits needed to cross blinking lasers, searches start delays so guards never see an agent, and checks that
// removing any shadow makes the level unsolvable by the same plan. Output: src/levels-gen.js
import { writeFileSync } from 'node:fs';
import { GENERATED as PREVIOUS } from '../src/levels-gen.js';
import { LOOP_TICKS, TICK_RATE, World, parseLevel } from '../src/sim.js';
import { SPECS } from './levels-spec.mjs';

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
const darkOk = (kind, t0, t1) => {
  const m = ((t0 % 3) + 3) % 3;
  const len = t1 - t0;
  if (kind === 'l') return m >= 1.5 + 0.06 && m + len <= 3 - 0.06;
  return m >= 0.06 && m + len <= 1.5 - 0.06;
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

function solve(def, plan) {
  const level = parseLevel(def);
  let budget = 1500;
  const delays = [];
  for (let d = 0; d <= 14; d += 0.5) delays.push(d);
  const out = [];
  const go = (i, shadows) => {
    if (i === plan.length) return true;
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
function minimal(def, runs) {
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

const levels = [];
let failures = 0;
SPECS.filter((s) => !process.env.ONLY || process.env.ONLY.split(',').includes(s.name)).forEach((spec) => {
  const rows = spec.map;
  if (rows.length !== 12 || rows.some((r) => r.length !== 20)) {
    console.error(`BAD MAP ${spec.name}: ${rows.map((r) => r.length).join(',')}`);
    failures += 1;
    return;
  }
  const def = { name: spec.name, hint: spec.hint, par: spec.plan.length - 1, equip: spec.equip || {}, map: rows, guards: spec.guards || [] };
  const runs = solve(def, spec.plan);
  if (!runs) {
    console.error(`NO SOLUTION ${spec.name}`);
    failures += 1;
    return;
  }
  const skippable = minimal(def, runs);
  if (skippable.length) console.warn(`WARN ${spec.name}: still wins without run(s) ${skippable.join(',')}`);
  levels.push({ ...def, solution: runs });
  console.log(`ok ${spec.name} (par ${def.par})`);
});
// with ONLY set, keep the other levels as they were
if (process.env.ONLY) {
  const merged = PREVIOUS.map((p) => levels.find((l) => l.name === p.name) || p);
  levels.length = 0;
  levels.push(...merged);
}
const text = `// Generated by scripts/gen-levels.mjs. Do not edit by hand.\nexport const GENERATED = ${JSON.stringify(levels, (k, v) => v, 1)};\n`;
writeFileSync(new URL('../src/levels-gen.js', import.meta.url), text);
console.log(failures ? `${failures} failures` : 'generated', levels.length, 'levels');
void LOOP_TICKS;
