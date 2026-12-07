// Canvas drawing. The building (floors, walls, windows, rugs, lamps) is painted once per
// level into an offscreen canvas; every frame only draws the live things on top.
import { FREEZE_TICKS, LASER_HALF, LOOP_TICKS, TICK_RATE } from './sim.js';

export const TILE = 40;
export const COLS = 20;
export const ROWS = 12;
export const W = COLS * TILE;
export const H = ROWS * TILE;

const C = {
  player: '#f4ecd8',
  shadow: '#9db4c4',
  danger: '#e23b2e',
  amber: '#d9a441',
  ink: '#0b0a09',
};
const DOOR_COLORS = { A: '#d9a441', B: '#b58ad6', C: '#e0707f', X: '#9db4c4' };
import { L } from './i18n.js';
const MONO = "'Courier New', 'Malgun Gothic', 'Apple SD Gothic Neo', 'Noto Sans KR', monospace";

const px = (v) => v * TILE;
const rnd = (x, y, k = 0) => {
  let n = (Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663) ^ Math.imul(k + 7, 83492791)) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
  return (n % 10000) / 10000;
};
const isWall = (level, x, y) => y < 0 || x < 0 || y >= level.h || x >= level.w || level.rows[y][x] === '#';
const isDoor = (c) => (c >= 'A' && c <= 'C') || c === 'X';

// ---------------------------------------------------------------- building (static layer)
function findRooms(level) {
  const id = Array.from({ length: level.h }, () => Array(level.w).fill(-1));
  const rooms = [];
  for (let y = 0; y < level.h; y += 1) {
    for (let x = 0; x < level.w; x += 1) {
      const c = level.rows[y][x];
      if (c === '#' || isDoor(c) || id[y][x] >= 0) continue;
      const cells = [];
      const stack = [[x, y]];
      id[y][x] = rooms.length;
      while (stack.length) {
        const [cx, cy] = stack.pop();
        cells.push([cx, cy]);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= level.w || ny >= level.h || id[ny][nx] >= 0) continue;
          const nc = level.rows[ny][nx];
          if (nc === '#' || isDoor(nc)) continue;
          id[ny][nx] = rooms.length;
          stack.push([nx, ny]);
        }
      }
      rooms.push({ cells, style: rooms.length % 3 });
    }
  }
  return { id, rooms };
}

function floorCell(g, x, y, style) {
  const X = x * TILE;
  const Y = y * TILE;
  const v = rnd(x, y);
  if (style === 0) {
    // parquet planks
    for (let i = 0; i < 4; i += 1) {
      const shade = 52 + Math.floor(rnd(x, y, i + 1) * 16);
      g.fillStyle = `rgb(${shade + 14},${shade - 6},${shade - 24})`;
      g.fillRect(X, Y + i * 10, TILE, 10);
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(X, Y + i * 10, TILE, 1);
      const cut = Math.floor(rnd(x, y, i + 9) * 30) + 5;
      g.fillRect(X + cut, Y + i * 10, 1, 10);
    }
  } else if (style === 1) {
    // checker tile
    for (let i = 0; i < 2; i += 1) {
      for (let j = 0; j < 2; j += 1) {
        const dark = (x * 2 + i + y * 2 + j) % 2;
        const s = (dark ? 30 : 46) + Math.floor(v * 6);
        g.fillStyle = `rgb(${s},${s + 2},${s + 3})`;
        g.fillRect(X + i * 20, Y + j * 20, 20, 20);
      }
    }
    g.strokeStyle = 'rgba(0,0,0,0.45)';
    g.lineWidth = 1;
    g.strokeRect(X + 0.5, Y + 0.5, 20, 20);
    g.strokeRect(X + 20.5, Y + 20.5, 19, 19);
  } else {
    // carpet
    const s = 36 + Math.floor(v * 8);
    g.fillStyle = `rgb(${s + 12},${s - 12},${s - 10})`;
    g.fillRect(X, Y, TILE, TILE);
    g.fillStyle = 'rgba(0,0,0,0.18)';
    for (let i = 0; i < 14; i += 1) g.fillRect(X + Math.floor(rnd(x, y, 30 + i) * 38), Y + Math.floor(rnd(x, y, 60 + i) * 38), 2, 2);
  }
}

// Walls are one continuous plaster mass: no per-tile borders, only a lit rim and a dark
// skirting along the sides that face a room.
function wallCell(g, level, x, y) {
  const X = x * TILE;
  const Y = y * TILE;
  g.fillStyle = '#51493c';
  g.fillRect(X, Y, TILE, TILE);
  for (let i = 0; i < 5; i += 1) {
    g.fillStyle = `rgba(0,0,0,${0.05 + rnd(x, y, i) * 0.08})`;
    g.fillRect(X + Math.floor(rnd(x, y, 20 + i) * 34), Y + Math.floor(rnd(x, y, 40 + i) * 36), 6, 1);
  }
  const open = (dx, dy) => !isWall(level, x + dx, y + dy);
  g.fillStyle = '#14110e';
  if (open(0, -1)) g.fillRect(X, Y, TILE, 4);
  if (open(0, 1)) g.fillRect(X, Y + TILE - 4, TILE, 4);
  if (open(-1, 0)) g.fillRect(X, Y, 4, TILE);
  if (open(1, 0)) g.fillRect(X + TILE - 4, Y, 4, TILE);
  g.fillStyle = 'rgba(255,240,210,0.2)';
  if (open(0, -1)) g.fillRect(X, Y + 4, TILE, 2);
  if (open(-1, 0)) g.fillRect(X + 4, Y, 2, TILE);
  g.fillStyle = 'rgba(0,0,0,0.3)';
  if (open(0, 1)) g.fillRect(X, Y + TILE - 6, TILE, 2);
  if (open(1, 0)) g.fillRect(X + TILE - 6, Y, 2, TILE);
}

// things mounted on walls that face a room: windows, bookshelves, a framed picture
function wallDecor(g, level, x, y) {
  const open = (dx, dy) => !isWall(level, x + dx, y + dy) && !isDoor(level.rows[y + dy]?.[x + dx] ?? '#');
  const south = open(0, 1);
  const north = open(0, -1);
  if (!south && !north) return;
  const r = rnd(x, y, 99);
  if (r > 0.5) return;
  const X = x * TILE;
  const Y = y * TILE;
  if (r < 0.2) {
    // window with moonlight spilling into the room
    g.fillStyle = '#0f171c';
    g.fillRect(X + 6, Y + 8, TILE - 12, TILE - 16);
    g.fillStyle = '#34505e';
    g.fillRect(X + 8, Y + 10, TILE - 16, TILE - 20);
    g.fillStyle = '#0f171c';
    g.fillRect(X + TILE / 2 - 1, Y + 10, 2, TILE - 20);
    g.fillStyle = 'rgba(190,220,255,0.35)';
    g.fillRect(X + 9, Y + 11, 6, 3);
    const gr = g.createLinearGradient(0, south ? Y + TILE : Y, 0, south ? Y + TILE + 70 : Y - 70);
    gr.addColorStop(0, 'rgba(160,200,255,0.22)');
    gr.addColorStop(1, 'rgba(160,200,255,0)');
    g.fillStyle = gr;
    g.beginPath();
    const y0 = south ? Y + TILE : Y;
    const y1 = south ? Y + TILE + 70 : Y - 70;
    g.moveTo(X + 8, y0);
    g.lineTo(X + TILE - 8, y0);
    g.lineTo(X + TILE + 8, y1);
    g.lineTo(X - 8, y1);
    g.closePath();
    g.fill();
  } else if (r < 0.35) {
    // bookshelf
    g.fillStyle = '#241a12';
    g.fillRect(X + 4, Y + 8, TILE - 8, TILE - 16);
    for (let row = 0; row < 2; row += 1) {
      for (let i = 0; i < 7; i += 1) {
        const hue = Math.floor(rnd(x, y, row * 9 + i) * 360);
        g.fillStyle = `hsl(${hue},28%,${28 + Math.floor(rnd(x, y, 70 + i) * 12)}%)`;
        g.fillRect(X + 6 + i * 4.2, Y + 10 + row * 10, 3.4, 9);
      }
    }
  } else {
    // framed picture
    g.fillStyle = '#6b5530';
    g.fillRect(X + 10, Y + 10, TILE - 20, TILE - 20);
    g.fillStyle = '#1d2a2e';
    g.fillRect(X + 13, Y + 13, TILE - 26, TILE - 26);
    g.fillStyle = '#c8b98f';
    g.fillRect(X + 15, Y + 22, 10, 2);
  }
}

const staticCache = new WeakMap();

/** Paint the whole building once. Returns an offscreen canvas of W x H. */
export function renderStatic(level) {
  if (staticCache.has(level)) return staticCache.get(level);
  const cv = document.createElement('canvas');
  cv.width = level.w * TILE;
  cv.height = level.h * TILE;
  const g = cv.getContext('2d');
  const { id, rooms } = findRooms(level);

  g.fillStyle = '#0b0a09';
  g.fillRect(0, 0, cv.width, cv.height);

  // floors (door cells get a threshold strip so they never show bare void)
  for (let y = 0; y < level.h; y += 1) {
    for (let x = 0; x < level.w; x += 1) {
      const c = level.rows[y][x];
      if (c === '#') continue;
      if (isDoor(c)) {
        floorCell(g, x, y, 1);
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(x * TILE, y * TILE, TILE, TILE);
      } else floorCell(g, x, y, rooms[id[y][x]]?.style ?? 0);
    }
  }

  // rugs in big rooms
  rooms.forEach((room, i) => {
    if (room.cells.length < 28) return;
    const xs = room.cells.map((c) => c[0]);
    const ys = room.cells.map((c) => c[1]);
    const x0 = Math.min(...xs) + 1.5;
    const x1 = Math.max(...xs) - 0.5;
    const y0 = Math.min(...ys) + 1.5;
    const y1 = Math.max(...ys) - 0.5;
    if (x1 - x0 < 2 || y1 - y0 < 2) return;
    const rx = x0 * TILE;
    const ry = y0 * TILE;
    const rw = (x1 - x0) * TILE;
    const rh = (y1 - y0) * TILE;
    g.fillStyle = i % 2 ? '#3d1b1d' : '#1f2f33';
    g.fillRect(rx, ry, rw, rh);
    g.strokeStyle = '#a98a4a';
    g.lineWidth = 2;
    g.strokeRect(rx + 5, ry + 5, rw - 10, rh - 10);
    g.strokeStyle = 'rgba(169,138,74,0.5)';
    g.lineWidth = 1;
    g.strokeRect(rx + 10, ry + 10, rw - 20, rh - 20);
  });

  // light comes from the top-left: walls cast a soft shadow towards the bottom-right
  {
    const mask = document.createElement('canvas');
    // half resolution: the shadows are blurred anyway, and the blur is 4x cheaper (matters on phones)
    mask.width = cv.width / 2;
    mask.height = cv.height / 2;
    const m = mask.getContext('2d');
    m.scale(0.5, 0.5);
    const paintWalls = (ox, oy) => {
      for (let y = 0; y < level.h; y += 1) for (let x = 0; x < level.w; x += 1) if (level.rows[y][x] === '#') m.fillRect(x * TILE + ox, y * TILE + oy, TILE, TILE);
    };
    m.fillStyle = '#000';
    paintWalls(12, 14);
    const soft = document.createElement('canvas'); // blurred at half resolution, then stretched back
    soft.width = mask.width;
    soft.height = mask.height;
    const sg = soft.getContext('2d');
    const stamp = (blur, alpha) => {
      sg.clearRect(0, 0, soft.width, soft.height);
      sg.filter = `blur(${blur}px)`;
      sg.drawImage(mask, 0, 0);
      g.save();
      g.globalAlpha = alpha;
      g.drawImage(soft, 0, 0, cv.width, cv.height);
      g.restore();
    };
    stamp(3.5, 0.8);
    m.clearRect(0, 0, cv.width, cv.height);
    paintWalls(0, 0);
    stamp(2.5, 0.35); // soft contact shadow all around
  }

  // walls (drawn after the shadows so they stay crisp)
  for (let y = 0; y < level.h; y += 1) for (let x = 0; x < level.w; x += 1) if (level.rows[y][x] === '#') wallCell(g, level, x, y);
  for (let y = 0; y < level.h; y += 1) for (let x = 0; x < level.w; x += 1) if (level.rows[y][x] === '#') wallDecor(g, level, x, y);

  // warm lamp pools
  for (const room of rooms) {
    const n = Math.max(1, Math.round(room.cells.length / 45));
    for (let k = 0; k < n; k += 1) {
      const [cx, cy] = room.cells[Math.floor(((k + 0.5) / n) * room.cells.length) % room.cells.length];
      const x = cx * TILE + TILE / 2;
      const y = cy * TILE + TILE / 2;
      const gr = g.createRadialGradient(x, y, 4, x, y, 150);
      gr.addColorStop(0, 'rgba(255,200,130,0.16)');
      gr.addColorStop(1, 'rgba(255,200,130,0)');
      g.fillStyle = gr;
      g.fillRect(x - 150, y - 150, 300, 300);
    }
  }
  staticCache.set(level, cv);
  return cv;
}

// ---------------------------------------------------------------- live things
function figure(ctx, x, y, dir, o) {
  ctx.save();
  ctx.translate(px(x), px(y));
  ctx.globalAlpha = o.alpha ?? 1;
  // soft drop shadow, same light direction as the walls
  const sg = ctx.createRadialGradient(5, 7, 2, 5, 7, 17);
  sg.addColorStop(0, 'rgba(0,0,0,0.55)');
  sg.addColorStop(0.6, 'rgba(0,0,0,0.28)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(5, 7, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(dir);
  // shoulders
  ctx.fillStyle = o.coat;
  ctx.strokeStyle = o.edge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 6.5, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // arms
  ctx.fillStyle = o.coat;
  ctx.fillRect(2, -13, 9, 4);
  ctx.fillRect(2, 9, 9, 4);
  ctx.fillStyle = o.skin;
  ctx.beginPath();
  ctx.arc(11.5, -11, 2.2, 0, Math.PI * 2);
  ctx.arc(11.5, 11, 2.2, 0, Math.PI * 2);
  ctx.fill();
  if (o.light) {
    ctx.fillStyle = '#2b2b2b';
    ctx.fillRect(10, 9, 8, 4);
    ctx.fillStyle = '#ffe8a0';
    ctx.fillRect(18, 9.5, 2, 3);
  }
  // head + hat
  ctx.fillStyle = o.skin;
  ctx.beginPath();
  ctx.arc(1, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();
  if (o.hat === 'fedora') {
    ctx.fillStyle = o.hatColor;
    ctx.beginPath();
    ctx.ellipse(1.5, 0, 10, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(0.5, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c8b98f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0.5, 0, 6, 0, Math.PI * 2);
    ctx.stroke();
  } else if (o.hat === 'cap') {
    ctx.fillStyle = o.hatColor;
    ctx.beginPath();
    ctx.arc(0.5, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(5, -5, 6, 10);
    ctx.fillStyle = '#e8d9a0';
    ctx.fillRect(-1, -1, 3, 2);
  }
  ctx.restore();
  if (o.label) {
    ctx.save();
    ctx.globalAlpha = o.alpha ?? 1;
    ctx.fillStyle = o.edge;
    ctx.font = `bold 10px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText(o.label, px(x), px(y) - 19);
    ctx.restore();
  }
}

function drawGuardCone(ctx, world, g) {
  const frozen = g.frozen > 0;
  const rays = 36;
  ctx.beginPath();
  ctx.moveTo(px(g.x), px(g.y));
  for (let i = 0; i <= rays; i += 1) {
    const a = g.facing - g.fov / 2 + (g.fov * i) / rays;
    let d = 0;
    while (d < g.range) {
      const nx = g.x + Math.cos(a) * (d + 0.1);
      const ny = g.y + Math.sin(a) * (d + 0.1);
      if (world.blocked(Math.floor(nx), Math.floor(ny))) break;
      d += 0.1;
    }
    ctx.lineTo(px(g.x + Math.cos(a) * d), px(g.y + Math.sin(a) * d));
  }
  ctx.closePath();
  const grad = ctx.createRadialGradient(px(g.x), px(g.y), 4, px(g.x), px(g.y), px(g.range));
  const col = frozen ? '157,180,196' : '255,236,170';
  grad.addColorStop(0, `rgba(${col},${frozen ? 0.12 : 0.55})`);
  grad.addColorStop(1, `rgba(${col},${frozen ? 0.02 : 0.08})`);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = frozen ? 'rgba(157,180,196,0.3)' : 'rgba(226,59,46,0.75)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawGuard(ctx, g) {
  const frozen = g.frozen > 0;
  figure(ctx, g.x, g.y, g.facing, {
    coat: frozen ? '#2c3a44' : '#20252b',
    edge: frozen ? C.shadow : '#0a0c0e',
    skin: '#c99a7a',
    hat: 'cap',
    hatColor: frozen ? '#3f5563' : '#14181c',
    light: true,
  });
  if (frozen) {
    ctx.fillStyle = C.shadow;
    ctx.font = `bold 11px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${L('BLIND', '교란')} ${(g.frozen / TICK_RATE).toFixed(1)}s`, px(g.x), px(g.y) - 20);
    ctx.textAlign = 'left';
  }
}

function drawExit(ctx, level, time) {
  const { x, y } = level.exit;
  const X = x * TILE;
  const Y = y * TILE;
  const pulse = 0.5 + 0.5 * Math.sin(time * 4);
  // stair well: steps going down
  ctx.fillStyle = '#0d0d0c';
  ctx.fillRect(X + 3, Y + 3, TILE - 6, TILE - 6);
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = `rgb(${70 - i * 11},${68 - i * 11},${60 - i * 10})`;
    ctx.fillRect(X + 4, Y + 4 + i * 6.4, TILE - 8, 5.4);
  }
  ctx.strokeStyle = '#8b8272';
  ctx.lineWidth = 2;
  ctx.strokeRect(X + 3, Y + 3, TILE - 6, TILE - 6);
  // glowing exit sign
  ctx.fillStyle = `rgba(80,255,150,${0.16 + pulse * 0.12})`;
  ctx.beginPath();
  ctx.arc(X + TILE / 2, Y + TILE / 2, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0c3a1f';
  ctx.fillRect(X + 6, Y + 14, TILE - 12, 12);
  ctx.fillStyle = `rgb(${120 + pulse * 40},255,${170 + pulse * 30})`;
  ctx.font = `bold 9px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', X + TILE / 2, Y + 23.5);
  ctx.textAlign = 'left';
}

function drawPlate(ctx, pl) {
  const on = pl.occupied;
  const col = DOOR_COLORS[pl.letter];
  const X = pl.x * TILE;
  const Y = pl.y * TILE;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(X + 5, Y + 6, TILE - 10, TILE - 10);
  ctx.fillStyle = on ? '#5a5650' : '#8a857b';
  ctx.fillRect(X + 5, Y + 5, TILE - 10, TILE - 10);
  ctx.fillStyle = on ? '#44413c' : '#aaa59a';
  ctx.fillRect(X + 7, Y + 7, TILE - 14, TILE - 14);
  // tread lines
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(X + 9, Y + 11 + i * 5);
    ctx.lineTo(X + TILE - 9, Y + 11 + i * 5);
    ctx.stroke();
  }
  // indicator lamp
  ctx.fillStyle = on ? col : '#1d1b18';
  ctx.beginPath();
  ctx.arc(X + TILE / 2, Y + TILE / 2, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = on ? C.ink : col;
  ctx.font = `bold 9px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText(pl.letter, X + TILE / 2, Y + TILE / 2 + 3);
  ctx.textAlign = 'left';
}

function drawDoor(ctx, level, letter, cells, open) {
  const col = DOOR_COLORS[letter];
  for (const { x, y } of cells) {
    const X = x * TILE;
    const Y = y * TILE;
    const vertical = isWall(level, x, y - 1) && isWall(level, x, y + 1) ? false : true; // slab runs along the corridor
    void vertical;
    // frame
    ctx.fillStyle = '#14110e';
    ctx.fillRect(X, Y, TILE, TILE);
    if (open) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(X + 4, Y + 4, TILE - 8, TILE - 8);
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.5;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(X + 4.5, Y + 4.5, TILE - 9, TILE - 9);
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      // door slid into the wall
      ctx.fillStyle = '#6c6a64';
      ctx.fillRect(X, Y, 4, TILE);
      ctx.fillRect(X + TILE - 4, Y, 4, TILE);
    } else {
      const sh = ctx.createLinearGradient(X + TILE - 4, 0, X + TILE + 8, 0);
      sh.addColorStop(0, 'rgba(0,0,0,0.45)');
      sh.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sh;
      ctx.fillRect(X + TILE - 4, Y + 4, 12, TILE);
      const g = ctx.createLinearGradient(X, Y, X + TILE, Y + TILE);
      g.addColorStop(0, '#8a8c8e');
      g.addColorStop(0.5, '#5b5e61');
      g.addColorStop(1, '#757779');
      ctx.fillStyle = g;
      ctx.fillRect(X + 2, Y + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 1;
      ctx.strokeRect(X + 2.5, Y + 2.5, TILE - 5, TILE - 5);
      for (let i = 1; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(X + 4, Y + (i * TILE) / 4);
        ctx.lineTo(X + TILE - 4, Y + (i * TILE) / 4);
        ctx.stroke();
      }
      // keycard light bar
      ctx.fillStyle = col;
      ctx.fillRect(X + TILE / 2 - 9, Y + TILE / 2 - 5, 18, 10);
      ctx.fillStyle = C.ink;
      ctx.font = `bold 9px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText(letter === 'X' ? 'AUTH' : letter, X + TILE / 2, Y + TILE / 2 + 3);
      ctx.textAlign = 'left';
    }
  }
}

/** view = { world, level, time, fx, flash, flashColor, message } */
export function draw(ctx, view) {
  const { world, level, time } = view;
  const t = world.t;
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(renderStatic(level), 0, 0);

  drawExit(ctx, level, time);
  for (const pl of world.plates) drawPlate(ctx, pl);
  for (const [letter, cells] of Object.entries(level.doorCells)) {
    drawDoor(ctx, level, letter, cells, letter === 'X' ? world.authUnlocked : world.openDoors.has(letter));
  }

  // auth terminals
  level.auth.forEach((a, i) => {
    const lit = t - world.authLit[i] < 30;
    const X = a.x * TILE;
    const Y = a.y * TILE;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(X + 8, Y + 9, TILE - 14, TILE - 12);
    ctx.fillStyle = '#2b2d30';
    ctx.fillRect(X + 7, Y + 7, TILE - 14, TILE - 14);
    ctx.fillStyle = lit ? DOOR_COLORS.X : '#0e1a20';
    ctx.fillRect(X + 10, Y + 10, TILE - 20, 9);
    ctx.fillStyle = '#6a6d70';
    for (let r = 0; r < 2; r += 1) for (let c = 0; c < 3; c += 1) ctx.fillRect(X + 11 + c * 6, Y + 22 + r * 6, 4, 4);
    ctx.fillStyle = lit ? C.ink : DOOR_COLORS.X;
    ctx.font = `bold 6px ${MONO}`;
    ctx.fillText('SPC', X + 14, Y + 17);
  });

  // lasers with visible emitters
  for (const key of Object.keys(level.lasers)) {
    const [x, y] = key.split(',').map(Number);
    const on = world.laserOn(x, y);
    const left = LASER_HALF - (t % LASER_HALF);
    const soon = left < 10;
    const X = x * TILE;
    const Y = y * TILE;
    const bx = X + TILE / 2;
    if (on) {
      const gr = ctx.createLinearGradient(bx - 9, 0, bx + 9, 0);
      gr.addColorStop(0, 'rgba(226,59,46,0)');
      gr.addColorStop(0.5, 'rgba(226,59,46,0.55)');
      gr.addColorStop(1, 'rgba(226,59,46,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(bx - 9, Y, 18, TILE);
      ctx.fillStyle = '#ffd0c8';
      ctx.fillRect(bx - 1.2, Y, 2.4, TILE);
    } else {
      ctx.fillStyle = `rgba(226,59,46,${soon ? 0.5 : 0.13})`;
      ctx.fillRect(bx - 0.6, Y, 1.2, TILE);
    }
    // emitter boxes on the walls above and below
    ctx.fillStyle = '#2a2a2c';
    ctx.fillRect(bx - 6, Y - 3, 12, 8);
    ctx.fillRect(bx - 6, Y + TILE - 5, 12, 8);
    ctx.fillStyle = on ? '#ff6b5e' : '#4a1f1b';
    ctx.fillRect(bx - 2, Y + 3, 4, 2);
    ctx.fillRect(bx - 2, Y + TILE - 5, 4, 2);
  }

  for (const g of world.guards) drawGuardCone(ctx, world, g);

  // planned paths of shadows (faint)
  for (const s of world.shadows) {
    const fr = s.rec.frames;
    ctx.strokeStyle = 'rgba(157,180,196,0.28)';
    ctx.lineWidth = 2;
    ctx.setLineDash([2, 5]);
    ctx.beginPath();
    for (let i = 0; i < fr.length; i += 3) {
      if (i === 0) ctx.moveTo(px(fr[i].x), px(fr[i].y));
      else ctx.lineTo(px(fr[i].x), px(fr[i].y));
    }
    ctx.stroke();
    ctx.setLineDash([]);
    const last = fr[fr.length - 1];
    ctx.strokeStyle = 'rgba(157,180,196,0.55)';
    ctx.beginPath();
    ctx.arc(px(last.x), px(last.y), 15, 0, Math.PI * 2);
    ctx.setLineDash([3, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const g of world.guards) drawGuard(ctx, g);

  world.shadows.forEach((s, i) => {
    const fr = s.rec.frames;
    const f = fr[Math.min(t, fr.length - 1)];
    const prev = fr[Math.max(0, Math.min(t, fr.length - 1) - 2)];
    const dir = Math.atan2(f.y - prev.y, f.x - prev.x) || 0;
    figure(ctx, s.x, s.y, dir, { coat: '#6f8696', edge: C.shadow, skin: '#8da0ad', hat: 'fedora', hatColor: '#7f95a4', alpha: 0.78, label: `S${i + 1}` });
  });
  figure(ctx, world.player.x, world.player.y, world.player.dir, { coat: '#d9cfb8', edge: '#8b8272', skin: '#d9ae8e', hat: 'fedora', hatColor: '#2b241c' });

  // effects
  for (const p of view.fx.parts) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  for (const r of view.fx.rings) {
    ctx.globalAlpha = Math.max(0, r.life / r.max);
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // room darkness: a soft vignette makes the corners feel like a night-time building
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  // loop timer: a brass strip embedded in the top wall
  const k = Math.min(1, t / LOOP_TICKS);
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(0, 0, W, 8);
  ctx.fillStyle = k > 0.8 ? C.danger : k > 0.6 ? C.amber : '#d9cfb8';
  ctx.fillRect(0, 0, W * k, 8);

  // security-camera readout
  ctx.fillStyle = 'rgba(235,227,208,0.75)';
  ctx.font = `bold 11px ${MONO}`;
  ctx.fillText(`CAM-${String(level.def.id).padStart(2, '0')}`, W - 150, H - 14);
  if (Math.floor(time * 2) % 2 === 0) {
    ctx.fillStyle = C.danger;
    ctx.beginPath();
    ctx.arc(W - 90, H - 18, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(235,227,208,0.75)';
  ctx.fillText(`REC ${String(Math.floor(t / TICK_RATE)).padStart(2, '0')}:${String(Math.floor(((t % TICK_RATE) / TICK_RATE) * 100)).padStart(2, '0')}`, W - 80, H - 14);

  if (view.flash > 0) {
    ctx.fillStyle = `rgba(${view.flashColor},${Math.min(0.5, view.flash)})`;
    ctx.fillRect(0, 0, W, H);
  }

  if (view.message) {
    const m = view.message;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(0, H / 2 - 44, W, 88);
    ctx.fillStyle = m.color;
    ctx.fillRect(0, H / 2 - 44, W, 3);
    ctx.fillRect(0, H / 2 + 41, W, 3);
    ctx.textAlign = 'center';
    ctx.font = `bold 30px ${MONO}`;
    ctx.fillText(m.title, W / 2, H / 2 - 4);
    ctx.font = `14px ${MONO}`;
    ctx.fillStyle = '#ebe3d0';
    ctx.fillText(m.sub, W / 2, H / 2 + 24);
    ctx.textAlign = 'left';
  }
}

export { FREEZE_TICKS };
