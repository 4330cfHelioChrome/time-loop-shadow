// Procedural levels: `node scripts/gen-random.mjs [count]`  ->  src/levels-gen2.js
// Random building layouts (rooms in a row, doors, laser curtains, auth vaults, patrol guards, pillars)
// plus a plan. Every level is solved by the shared solver and must stay unsolvable if any shadow is dropped.
import { writeFileSync } from 'node:fs';
import { minimal, robustify, solve } from './solver.mjs';
import { GENERATED } from '../src/levels-gen.js';

const COUNT = Number(process.argv[2]) || 70;
const MAX_MS = (Number(process.argv[3]) || 25) * 60 * 1000;

// small deterministic RNG
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ADJ = ['COLD', 'SILENT', 'GILDED', 'HOLLOW', 'PAPER', 'VELVET', 'IRON', 'MIDNIGHT', 'BROKEN', 'QUIET', 'CRIMSON', 'GLASS', 'FADED', 'LONELY', 'SECOND', 'LAST', 'HIDDEN', 'BLUE', 'SMOKY', 'RAINY', 'NARROW', 'EMPTY', 'WINDING', 'DISTANT', 'BITTER', 'SLOW', 'PALE', 'STOLEN', 'FALSE', 'NIGHT'];
const NOUN = ['ARCHIVE', 'LEDGER', 'GALLERY', 'VAULT', 'LOBBY', 'STAIRWELL', 'CELLAR', 'ATRIUM', 'LIBRARY', 'OFFICE', 'BALCONY', 'CORRIDOR', 'SAFE', 'ROOFTOP', 'PARLOR', 'CLOAKROOM', 'WAREHOUSE', 'ELEVATOR', 'COURTYARD', 'STUDY', 'BANK', 'HOTEL', 'MUSEUM', 'LAB', 'DEPOT', 'CASINO', 'TUNNEL', 'THEATER', 'EMBASSY', 'PENTHOUSE'];

const LETTERS = ['A', 'B', 'C'];

function build(seed, difficulty, layout = 'row') {
  const R = rng(seed * 7919 + 13);
  const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const fold = layout !== 'row';
  const quad = layout === 'quad';
  const g = Array.from({ length: 12 }, (_, y) => Array.from({ length: 20 }, (_, x) => (y === 0 || y === 11 || x === 0 || x === 19 ? '#' : '.')));

  // --- separators between rooms (in travel order)
  const nDoors = ri(2, 3);
  const wantAuth = R() < 0.35 + difficulty * 0.3;
  const nLaser = ri(difficulty > 0.5 ? 1 : 0, difficulty > 0.7 ? 3 : 2);
  const seps = [];
  for (let i = 0; i < nDoors; i += 1) seps.push({ type: 'door', letter: LETTERS[i] });
  for (let i = 0; i < nLaser; i += 1) seps.push({ type: R() < 0.55 && !quad ? 'laser2' : 'laser1' });
  if (R() < 0.3) seps.push({ type: 'gap' });
  if (wantAuth) seps.push({ type: 'auth' });
  for (let i = seps.length - 1; i > 0; i -= 1) {
    const j = Math.floor(R() * (i + 1));
    [seps[i], seps[j]] = [seps[j], seps[i]];
  }
  let letterIdx = 0;
  seps.forEach((s) => {
    if (s.type === 'door') s.letter = LETTERS[letterIdx++];
  });
  const authIdx = seps.findIndex((s) => s.type === 'auth');
  if (authIdx >= 0 && authIdx < seps.length - 1 && R() < 0.8) {
    const [a] = seps.splice(authIdx, 1);
    seps.push(a); // vault door usually guards the exit
  }
  const rooms = seps.length + 1;
  const roomCols = new Array(rooms);
  const roomY = new Array(rooms);
  const reversed = new Array(rooms).fill(false);

  // --- bands: one band for the classic layout, two stacked floors (a snake) for 'fold'
  let bands;
  const folds = []; // separator indexes that are stairs between floors
  if (fold) {
    const nb = layout === 'tower' ? 3 : 2;
    const cand = seps.map((s, i) => ({ s, i })).filter((c) => (c.s.type === 'door' || c.s.type === 'gap') && c.i > 0 && c.i < seps.length - 1).map((c) => c.i);
    if (quad) {
      if (seps.length !== 3 || !cand.includes(1)) return null;
      folds.push(1);
    } else {
      if (cand.length < nb - 1) return null;
      while (folds.length < nb - 1) {
        const c = cand[ri(0, cand.length - 1)];
        if (!folds.includes(c) && folds.every((f) => Math.abs(f - c) > 0)) folds.push(c);
      }
      folds.sort((x, y) => x - y);
      if (folds.some((f, i) => i > 0 && f - folds[i - 1] < 1)) return null;
    }
    const ys = nb === 3 ? [[1, 3], [5, 7], [9, 10]] : [[1, 4], [6, 10]];
    const cuts = [-1, ...folds, seps.length];
    bands = ys.map(([y0, y1], k) => ({
      rooms: Array.from({ length: cuts[k + 1] - cuts[k] }, (_, i) => cuts[k] + 1 + i),
      seps: Array.from({ length: cuts[k + 1] - cuts[k] - 1 }, (_, i) => cuts[k] + 1 + i),
      y0,
      y1,
      reverse: k % 2 === 1,
    }));
    if (bands.some((bd) => !bd.rooms.length)) return null;
    for (let k = 0; k < nb - 1; k += 1) for (let x = 1; x <= 18; x += 1) g[ys[k][1] + 1][x] = '#';
  } else {
    bands = [{ rooms: Array.from({ length: rooms }, (_, i) => i), seps: Array.from({ length: seps.length }, (_, i) => i), y0: 1, y1: 10, reverse: false }];
  }

  const cost = (s) => (s.type === 'laser2' ? 4 : 1);
  const forbid = new Set();
  const mark = (px, py) => forbid.add(`${px},${py}`);
  let quadW = null;
  let stairsFail = false;
  for (const band of bands) {
    const n = band.rooms.length;
    const used = band.seps.reduce((m, i) => m + cost(seps[i]), 0);
    const minW = (k) => (k === 0 || k === n - 1 ? 4 : 3);
    let free = 18 - used - band.rooms.reduce((m, _, k) => m + minW(k), 0);
    if (free < 0) return null;
    const widths = band.rooms.map((_, k) => minW(k));
    while (free > 0) {
      widths[ri(0, n - 1)] += 1;
      free -= 1;
    }
    if (quad) {
      if (band === bands[0]) quadW = widths.slice();
      else widths.splice(0, widths.length, quadW[1], quadW[0]); // second floor runs backwards: same split column
    }
    // physical left-to-right order: rooms and separators interleaved (reversed for the return floor)
    const seq = [];
    band.rooms.forEach((r, k) => {
      seq.push({ room: r, w: widths[k] });
      if (k < n - 1) seq.push({ sep: band.seps[k] });
    });
    if (band.reverse) seq.reverse();
    const H = band.y1 - band.y0 + 1;
    let x = 1;
    for (const it of seq) {
      if (it.room !== undefined) {
        roomCols[it.room] = [x, x + it.w - 1];
        roomY[it.room] = [band.y0, band.y1];
        reversed[it.room] = band.reverse;
        x += it.w;
        continue;
      }
      const s = seps[it.sep];
      s.x = x;
      s.opening = H > 6 ? ri(band.y0 + 1, band.y1 - 1) : ri(band.y0, band.y1);
      if (s.type === 'laser2') {
        for (let y = band.y0; y <= band.y1; y += 1) {
          g[y][x] = 'l';
          g[y][x + 3] = 'm';
        }
        x += 4;
      } else if (s.type === 'laser1') {
        const c = R() < 0.5 ? 'l' : 'm';
        for (let y = band.y0; y <= band.y1; y += 1) g[y][x] = c;
        x += 1;
      } else {
        for (let y = band.y0; y <= band.y1; y += 1) g[y][x] = '#';
        g[s.opening][x] = s.type === 'door' ? s.letter : s.type === 'auth' ? 'X' : '.';
        x += 1;
      }
      for (let dx = -1; dx <= 4; dx += 1) for (let dy = -1; dy <= 1; dy += 1) mark(s.x + dx, s.opening + dy);
    }
  }
  folds.forEach((f, k) => {
    // the stairs: an opening in the wall between two floors, where both end rooms overlap
    const [a0, a1] = roomCols[f];
    const [b0, b1] = roomCols[f + 1];
    const lo = Math.max(a0, b0);
    const hi = Math.min(a1, b1);
    if (hi < lo) { stairsFail = true; return; }
    const px = ri(lo, hi);
    const s = seps[f];
    const wy = bands[k].y1 + 1;
    g[wy][px] = s.type === 'door' ? s.letter : '.';
    for (let dx = -1; dx <= 1; dx += 1) for (let dy = -1; dy <= 1; dy += 1) mark(px + dx, wy + dy);
  });
  if (stairsFail) return null;

  const free_cell = (room) => {
    const [x0, x1] = roomCols[room];
    const [y0, y1] = roomY[room];
    for (let t = 0; t < 40; t += 1) {
      const px = ri(x0, x1);
      const py = ri(y0, y1);
      if (g[py][px] === '.' && !forbid.has(`${px},${py}`)) {
        mark(px, py);
        return [px, py];
      }
    }
    return null;
  };

  // --- start and exit
  const s0 = free_cell(0);
  const [ex0, ex1] = roomCols[rooms - 1];
  const [ey0, ey1] = roomY[rooms - 1];
  const pad = ey1 - ey0 > 6 ? 1 : 0;
  const e = [reversed[rooms - 1] ? ex0 : ex1, ri(ey0 + pad, ey1 - pad)];
  if (!s0) return null;
  g[s0[1]][s0[0]] = 'S';
  g[e[1]][e[0]] = 'E';
  mark(e[0], e[1]);

  // --- plates (one per door), relay order by separator index
  const plan = [];
  const doorSeps = seps.map((s, i) => ({ s, i })).filter((d) => d.s.type === 'door');
  for (const { s, i } of doorSeps) {
    const room = R() < 0.65 ? i : ri(0, i);
    const p = free_cell(room);
    if (!p) return null;
    g[p[1]][p[0]] = s.letter.toLowerCase();
    plan.push({ steps: [['to', p[0], p[1]], ['commit']] });
  }

  // --- terminals
  const T = ri(14, 18);
  if (authIdx >= 0) {
    const sepIdx = seps.findIndex((s) => s.type === 'auth');
    const nTerm = ri(2, 3);
    const terms = [];
    for (let i = 0; i < nTerm; i += 1) {
      const p = free_cell(ri(0, sepIdx));
      if (!p) return null;
      g[p[1]][p[0]] = 'x';
      terms.push(p);
    }
    terms.slice(0, -1).forEach((p) => plan.push({ steps: [['to', p[0], p[1]], ['at', T], ['press', 'interact'], ['commit']] }));
    const last = terms[terms.length - 1];
    plan.push({ steps: [['to', last[0], last[1]], ['at', T], ['press', 'interact'], ['to', e[0], e[1]]] });
  } else {
    plan.push({ steps: [['to', e[0], e[1]]] });
  }
  if (plan.length - 1 > 4) return null;

  // --- closets: wall blocks attached to the top or bottom wall (never free-standing), classic layout only
  for (let room = 0; room < rooms && !fold; room += 1) {
    const [x0, x1] = roomCols[room];
    const width = x1 - x0 + 1;
    if (width < 5 || R() < 0.5) continue;
    const bw = ri(2, Math.min(4, width - 2));
    const bh = ri(2, 3);
    const bx = R() < 0.5 ? x0 : x1 - bw + 1;
    const top = R() < 0.5;
    const by0 = top ? 1 : 10 - bh + 1;
    let ok = true;
    for (let yy = by0 - 1; yy <= by0 + bh; yy += 1) for (let xx = bx - 1; xx <= bx + bw; xx += 1) if (forbid.has(`${xx},${yy}`) || ['S', 'E', 'x'].includes(g[yy]?.[xx]) || /[abc]/.test(g[yy]?.[xx] ?? '')) ok = false;
    if (!ok) continue;
    for (let yy = by0; yy < by0 + bh; yy += 1) for (let xx = bx; xx < bx + bw; xx += 1) g[yy][xx] = '#';
  }

  // --- guards: vertical patrols, or (on the wide floors) horizontal ones
  const guards = [];
  const nGuards = R() < 0.3 + difficulty * 0.5 ? ri(1, difficulty > 0.6 ? 3 : 2) : 0;
  for (let k = 0; k < nGuards; k += 1) {
    const room = ri(1, rooms - 1);
    const [x0, x1] = roomCols[room];
    const [y0, y1] = roomY[room];
    const horizontal = fold && R() < 0.6;
    let path = null;
    for (let t = 0; t < 12 && !path; t += 1) {
      if (horizontal) {
        const gy = ri(y0, y1);
        if (Array.from({ length: x1 - x0 + 1 }, (_, i) => g[gy][x0 + i]).every((c) => c === '.')) path = R() < 0.5 ? [[x0, gy], [x1, gy]] : [[x1, gy], [x0, gy]];
      } else {
        const gx = ri(x0, x1);
        if (Array.from({ length: y1 - y0 + 1 }, (_, i) => g[y0 + i][gx]).every((c) => c === '.')) path = R() < 0.5 ? [[gx, y0], [gx, y1]] : [[gx, y1], [gx, y0]];
      }
    }
    if (!path) continue;
    guards.push({ path, speed: Number((1.7 + R() * 0.7).toFixed(1)), range: Number((3.5 + R() * 1.5).toFixed(1)), fov: ri(55, 80) });
  }

  const rows = g.map((r) => r.join(''));
  const feats = [];
  if (doorSeps.length) feats.push('doors');
  if (seps.some((s) => s.type.startsWith('laser'))) feats.push('lasers');
  if (guards.length) feats.push('guards');
  if (authIdx >= 0) feats.push('auth');
  const hintParts = {
    doors: 'Plates open the doors, but a plate can sit behind another door: record the shadows in the right order.',
    lasers: 'Cross laser curtains only while they are dark, and repeat the same crossing with every shadow.',
    guards: 'Patrolling guards see shadows too: find a gap that is safe for each run.',
    auth: 'The vault door needs every terminal pressed (SPACE) within the same second.',
  };
  const hint = feats.map((f) => hintParts[f]).join(' ') || 'Find the way out.';
  const laserCols = seps.reduce((n, s) => n + (s.type === 'laser2' ? 2 : s.type === 'laser1' ? 1 : 0), 0);
  const score = plan.length * 3 + laserCols * 1.5 + guards.length * 4 + (authIdx >= 0 ? 4 : 0);
  return { rows, plan, guards, hint, score, par: plan.length - 1 };
}

const taken = new Set(GENERATED.map((l) => l.name));
const seen = new Set(GENERATED.map((l) => l.map.join('')));
const MIN_TOL_FINAL = 8; // ticks (1/30 s) every shadow may run early or late and the level still wins
const POOL = Math.round(COUNT * 2);
const MIN_SCORE = 16; // the hand-made levels 20-30 score 15-28
const pool = [];
const start = Date.now();
let seed = 1;
let attempts = 0;
while (pool.length < POOL && Date.now() - start < MAX_MS) {
  seed += 1;
  attempts += 1;
  const difficulty = (seed % 10) / 10;
  const pickL = Math.floor(seed / 10) % 10;
  const layout = pickL < 2 ? 'row' : pickL < 5 ? 'fold' : pickL < 7 ? 'tower' : 'quad';
  const b = build(seed, difficulty, layout);
  if (!b || b.score < MIN_SCORE) continue;
  const mapKey = b.rows.join('');
  if (seen.has(mapKey)) continue;
  const def = { par: b.par, equip: {}, map: b.rows, guards: b.guards };
  const first = solve(def, b.plan, 700, 5);
  if (!first) continue;
  const tuned = robustify(def, first, MIN_TOL_FINAL);
  if (tuned.tol < MIN_TOL_FINAL) continue;
  const runs = tuned.runs;
  if (minimal(def, runs).length) continue;
  seen.add(mapKey);
  pool.push({ layout, hint: b.hint, par: b.par, equip: {}, map: b.rows, guards: b.guards, solution: runs, score: b.score, seed });
  if (pool.length % 10 === 0) console.log(`pool ${pool.length}/${POOL} (seed ${seed}, ${attempts} attempts)`);
}
pool.sort((a, c) => a.score - c.score || a.seed - c.seed);
// keep an even spread from the easiest to the hardest of the pool
const out = [];
for (let i = 0; i < COUNT && pool.length; i += 1) {
  const l = pool[Math.min(pool.length - 1, Math.round((i * (pool.length - 1)) / Math.max(1, COUNT - 1)))];
  if (out.includes(l)) continue;
  const R2 = rng(l.seed);
  let name;
  for (let t = 0; t < 80; t += 1) {
    name = `${ADJ[Math.floor(R2() * ADJ.length)]} ${NOUN[Math.floor(R2() * NOUN.length)]}`;
    if (!taken.has(name)) break;
  }
  if (taken.has(name)) continue;
  taken.add(name);
  out.push({ ...l, name });
}
console.log('scores', out.map((l) => Math.round(l.score)).join(' '));
writeFileSync(new URL('../src/levels-gen2.js', import.meta.url), `// Generated by scripts/gen-random.mjs. Do not edit by hand.\nexport const GENERATED2 = ${JSON.stringify(out.map(({ seed: _s, layout: _l, ...l }) => l))};\n`);
console.log('done', out.length, 'levels from a pool of', pool.length, 'in', attempts, 'attempts');
