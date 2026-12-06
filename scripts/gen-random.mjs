// Procedural levels: `node scripts/gen-random.mjs [count]`  ->  src/levels-gen2.js
// Random building layouts (rooms in a row, doors, laser curtains, auth vaults, patrol guards, pillars)
// plus a plan. Every level is solved by the shared solver and must stay unsolvable if any shadow is dropped.
import { writeFileSync } from 'node:fs';
import { minimal, solve } from './solver.mjs';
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

function build(seed, difficulty) {
  const R = rng(seed * 7919 + 13);
  const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(R() * arr.length)];
  const g = Array.from({ length: 12 }, (_, y) => Array.from({ length: 20 }, (_, x) => (y === 0 || y === 11 || x === 0 || x === 19 ? '#' : '.')));

  // --- separators between rooms
  const nDoors = Math.min(3, ri(difficulty < 0.3 ? 1 : 1, difficulty < 0.6 ? 2 : 3));
  const wantAuth = difficulty > 0.35 && R() < 0.5;
  const nLaser = difficulty > 0.15 ? ri(0, difficulty > 0.6 ? 2 : 1) : 0;
  const seps = [];
  for (let i = 0; i < nDoors; i += 1) seps.push({ type: 'door', letter: LETTERS[i] });
  for (let i = 0; i < nLaser; i += 1) seps.push({ type: R() < 0.55 ? 'laser2' : 'laser1' });
  if (R() < 0.3) seps.push({ type: 'gap' });
  if (wantAuth) seps.push({ type: 'auth' });
  // shuffle, but keep letter order A,B,C along the building (door letters ascending), auth last-ish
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

  // --- column budget
  const cost = (s) => (s.type === 'laser2' ? 4 : 1);
  const used = seps.reduce((n, s) => n + cost(s), 0);
  const rooms = seps.length + 1;
  const minW = (i) => (i === 0 || i === rooms - 1 ? 3 : 2);
  let free = 18 - used - Array.from({ length: rooms }, (_, i) => minW(i)).reduce((a, b) => a + b, 0);
  if (free < 0) return null;
  const widths = Array.from({ length: rooms }, (_, i) => minW(i));
  while (free > 0) {
    widths[ri(0, rooms - 1)] += 1;
    free -= 1;
  }

  // --- lay the columns out
  let x = 1;
  const roomCols = [];
  seps.forEach((s) => {
    s.opening = ri(2, 9);
  });
  const sepCols = [];
  for (let i = 0; i < rooms; i += 1) {
    roomCols.push([x, x + widths[i] - 1]);
    x += widths[i];
    if (i < seps.length) {
      const s = seps[i];
      s.x = x;
      sepCols.push(x);
      if (s.type === 'laser2') {
        for (let y = 1; y <= 10; y += 1) {
          g[y][x] = 'l';
          g[y][x + 3] = 'm';
        }
        x += 4;
      } else if (s.type === 'laser1') {
        for (let y = 1; y <= 10; y += 1) g[y][x] = R() < 0.5 ? 'l' : 'm';
        // keep a single phase along the whole column
        const c = g[1][x];
        for (let y = 1; y <= 10; y += 1) g[y][x] = c;
        x += 1;
      } else {
        for (let y = 1; y <= 10; y += 1) g[y][x] = '#';
        g[s.opening][x] = s.type === 'door' ? s.letter : s.type === 'auth' ? 'X' : '.';
        x += 1;
      }
    }
  }
  // laser2 inner floor belongs to the room-less strip: nothing to place there

  const forbid = new Set();
  const mark = (px, py) => forbid.add(`${px},${py}`);
  seps.forEach((s) => {
    for (let dx = -1; dx <= 4; dx += 1) for (let dy = -1; dy <= 1; dy += 1) mark(s.x + dx, s.opening + dy);
  });
  const free_cell = (room) => {
    const [x0, x1] = roomCols[room];
    for (let t = 0; t < 40; t += 1) {
      const px = ri(x0, x1);
      const py = ri(1, 10);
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
  const e = [ex1, ri(2, 9)];
  if (!s0) return null;
  g[s0[1]][s0[0]] = 'S';
  g[e[1]][e[0]] = 'E';
  mark(e[0], e[1]);

  // --- plates (one per door), relay order by separator index
  const plan = [];
  const doorSeps = seps.map((s, i) => ({ s, i })).filter((d) => d.s.type === 'door');
  const shadowsNeeded = [];
  for (const { s, i } of doorSeps) {
    const room = R() < 0.65 ? i : ri(0, i);
    const p = free_cell(room);
    if (!p) return null;
    g[p[1]][p[0]] = s.letter.toLowerCase();
    shadowsNeeded.push(p);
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

  // --- pillars and stubs for variety
  const pillars = ri(2, 6 + Math.floor(difficulty * 4));
  for (let k = 0; k < pillars; k += 1) {
    const room = ri(0, rooms - 1);
    const [x0, x1] = roomCols[room];
    const px = ri(x0, x1);
    const py = ri(1, 10);
    if (g[py][px] === '.' && !forbid.has(`${px},${py}`)) {
      g[py][px] = '#';
      if (R() < 0.4 && g[py + 1]?.[px] === '.' && !forbid.has(`${px},${py + 1}`) && py + 1 <= 10) g[py + 1][px] = '#';
    }
  }

  // --- guards
  const guards = [];
  const nGuards = difficulty > 0.25 && R() < 0.2 + difficulty * 0.55 ? ri(1, difficulty > 0.7 ? 2 : 1) : 0;
  for (let k = 0; k < nGuards; k += 1) {
    const room = ri(1, rooms - 1);
    const [x0, x1] = roomCols[room];
    const gx = ri(x0, x1);
    if (g[1][gx] !== '.' || g[10][gx] !== '.') continue;
    const down = R() < 0.5;
    guards.push({ path: down ? [[gx, 1], [gx, 10]] : [[gx, 10], [gx, 1]], speed: Number((1.7 + R() * 0.7).toFixed(1)), range: Number((3.5 + R() * 1.5).toFixed(1)), fov: ri(55, 80) });
  }
  // clear any pillar that sits in a guard's column so patrols are not cut
  guards.forEach((gd) => {
    const gx = gd.path[0][0];
    for (let y = 1; y <= 10; y += 1) if (g[y][gx] === '#') g[y][gx] = '.';
  });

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
  const score = plan.length * 3 + seps.filter((s) => s.type === 'laser1').length * 2 + seps.filter((s) => s.type === 'laser2').length * 4 + guards.length * 4 + (authIdx >= 0 ? 4 : 0);
  void shadowsNeeded;
  return { rows, plan, guards, hint, score, par: plan.length - 1 };
}

const taken = new Set(GENERATED.map((l) => l.name));
const seen = new Set(GENERATED.map((l) => l.map.join('')));
const out = [];
const start = Date.now();
let seed = 1;
let attempts = 0;
while (out.length < COUNT && Date.now() - start < MAX_MS) {
  seed += 1;
  attempts += 1;
  const difficulty = Math.min(1, (out.length / COUNT) * 0.9 + (seed % 5) * 0.03);
  const b = build(seed, difficulty);
  if (!b) continue;
  const mapKey = b.rows.join('');
  if (seen.has(mapKey)) continue;
  const def = { par: b.par, equip: {}, map: b.rows, guards: b.guards };
  const runs = solve(def, b.plan, 700);
  if (!runs) continue;
  if (minimal(def, runs).length) continue;
  const R2 = rng(seed);
  let name;
  for (let t = 0; t < 50; t += 1) {
    name = `${ADJ[Math.floor(R2() * ADJ.length)]} ${NOUN[Math.floor(R2() * NOUN.length)]}`;
    if (!taken.has(name)) break;
  }
  if (taken.has(name)) continue;
  taken.add(name);
  seen.add(mapKey);
  out.push({ name, hint: b.hint, par: b.par, equip: {}, map: b.rows, guards: b.guards, solution: runs, score: b.score });
  if (out.length % 5 === 0) console.log(`${out.length}/${COUNT} (seed ${seed}, ${attempts} attempts)`);
  if (out.length % 10 === 0) writeFileSync(new URL('../src/levels-gen2.js', import.meta.url), `// Generated by scripts/gen-random.mjs. Do not edit by hand.\nexport const GENERATED2 = ${JSON.stringify(out)};\n`);
}
out.sort((a, c) => a.score - c.score);
writeFileSync(new URL('../src/levels-gen2.js', import.meta.url), `// Generated by scripts/gen-random.mjs. Do not edit by hand.\nexport const GENERATED2 = ${JSON.stringify(out)};\n`);
console.log('done', out.length, 'levels in', attempts, 'attempts');
