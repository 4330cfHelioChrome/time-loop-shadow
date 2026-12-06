// Structure audit: free-standing walls, 1-tile stubs, unreachable floor, empty/unused rooms
import { LEVELS } from '../src/levels.js';
const out = [];
for (const d of LEVELS) {
  const m = d.map, H = m.length, W = m[0].length, p = [];
  const at = (x, y) => (m[y]?.[x] ?? '#');
  // wall components not touching the border frame
  const seen = new Set();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (at(x, y) !== '#' || seen.has(x + ',' + y)) continue;
    const comp = [], st = [[x, y]]; seen.add(x + ',' + y); let border = false;
    while (st.length) { const [a, b] = st.pop(); comp.push([a, b]); if (a === 0 || b === 0 || a === W - 1 || b === H - 1) border = true;
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const k = (a+dx)+','+(b+dy); if (a+dx >= 0 && b+dy >= 0 && a+dx < W && b+dy < H && at(a+dx, b+dy) === '#' && !seen.has(k)) { seen.add(k); st.push([a+dx, b+dy]); } } }
    if (!border) p.push(`floating wall x${comp.length} at ${comp[0]}`);
  }
  // reachability treating doors/lasers/auth as passable
  let sx, sy; m.forEach((r, y) => [...r].forEach((c, x) => { if (c === 'S') { sx = x; sy = y; } }));
  const R = new Set([sx + ',' + sy]), q = [[sx, sy]];
  while (q.length) { const [a, b] = q.pop(); for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const k = (a+dx)+','+(b+dy); if (at(a+dx, b+dy) !== '#' && !R.has(k)) { R.add(k); q.push([a+dx, b+dy]); } } }
  let un = 0, floor = 0; m.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '#') { floor++; if (!R.has(x + ',' + y)) un++; } }));
  if (un) p.push(`${un} unreachable tiles`);
  // 1-tile-thick wall bumps on a room edge (wall with 3 open sides)
  let bumps = 0; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (at(x, y) === '#') { const n = [[1,0],[-1,0],[0,1],[0,-1]].filter(([dx,dy]) => at(x+dx, y+dy) !== '#').length; if (n === 3) bumps++; }
  if (bumps) p.push(`${bumps} stub walls`);
  // blocked narrow cells: floor tile with walls on both sides forming 1-wide dead end
  let dead = 0; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (at(x, y) === '.') { const n = [[1,0],[-1,0],[0,1],[0,-1]].filter(([dx,dy]) => at(x+dx, y+dy) === '#').length; if (n === 3) dead++; }
  if (dead > 2) p.push(`${dead} dead-end tiles`);
  const wallPct = Math.round((m.join('').split('#').length - 1) / (W * H) * 100);
  if (wallPct > 45) p.push(`walls ${wallPct}%`);
  if (p.length) out.push(`${d.id} ${d.name}: ${p.join('; ')}`);
}
console.log(out.join('\n') || 'no findings');
