// Canvas drawing for one frame. Pure painting: it only reads the world.
import { ANCHOR_TICKS, FREEZE_TICKS, LASER_HALF, LOOP_TICKS, TICK_RATE } from './sim.js';

export const TILE = 40;
export const COLS = 20;
export const ROWS = 12;
export const W = COLS * TILE;
export const H = ROWS * TILE;

const C = {
  bg: '#0b0a09',
  floor: '#1a1815',
  grid: 'rgba(235,227,208,0.05)',
  wall: '#2a2620',
  wallEdge: '#8b8272',
  player: '#f4ecd8',
  shadow: '#9db4c4',
  danger: '#e23b2e',
  amber: '#d9a441',
  ink: '#0b0a09',
  paper: '#ebe3d0',
};
const DOOR_COLORS = { A: '#d9a441', B: '#b58ad6', C: '#e0707f', X: '#9db4c4' };

const px = (v) => v * TILE;

function glow() {} // noir: hard edges, no neon glow
const noGlow = (ctx) => {
  ctx.shadowBlur = 0;
};

function drawGuardCone(ctx, world, g, t) {
  const frozen = g.frozen > 0;
  const rays = 28;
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
  const col = frozen ? '157,180,196' : '255,232,160';
  grad.addColorStop(0, `rgba(${col},${frozen ? 0.1 : 0.42})`);
  grad.addColorStop(1, `rgba(${col},${frozen ? 0.02 : 0.06})`);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = frozen ? 'rgba(157,180,196,0.3)' : 'rgba(226,59,46,0.8)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawGuard(ctx, g, time) {
  const frozen = g.frozen > 0;
  ctx.save();
  ctx.translate(px(g.x), px(g.y));
  ctx.rotate(g.facing);
  glow(ctx, frozen ? C.shadow : C.danger, 12);
  ctx.fillStyle = frozen ? '#1a2229' : '#2a0b09';
  ctx.strokeStyle = frozen ? C.shadow : C.danger;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  noGlow(ctx);
  // eye
  ctx.fillStyle = frozen ? C.shadow : '#ffd2cc';
  ctx.beginPath();
  ctx.arc(6, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (frozen) {
    ctx.fillStyle = C.shadow;
    ctx.font = "bold 11px 'Courier New', monospace";
    ctx.textAlign = 'center';
    ctx.fillText(`BLIND ${(g.frozen / TICK_RATE).toFixed(1)}s`, px(g.x), px(g.y) - 18);
    ctx.textAlign = 'left';
  }
}

function drawFigure(ctx, x, y, color, alpha, dir, label) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(px(x), px(y));
  glow(ctx, color, 14);
  ctx.fillStyle = C.ink;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  noGlow(ctx);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(Math.cos(dir) * 5, Math.sin(dir) * 5, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (label) {
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    ctx.font = "10px 'Courier New', monospace";
    ctx.textAlign = 'center';
    ctx.fillText(label, px(x), px(y) - 17);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
}

/** view = { world, level, shadowRecs, time, fx } */
export function draw(ctx, view) {
  const { world, level, time } = view;
  const t = world.t;
  ctx.clearRect(0, 0, W, H);

  // floor + grid
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = C.floor;
  ctx.fillRect(TILE, TILE, W - 2 * TILE, H - 2 * TILE);
  ctx.strokeStyle = C.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= COLS; x += 1) {
    ctx.moveTo(x * TILE + 0.5, 0);
    ctx.lineTo(x * TILE + 0.5, H);
  }
  for (let y = 0; y <= ROWS; y += 1) {
    ctx.moveTo(0, y * TILE + 0.5);
    ctx.lineTo(W, y * TILE + 0.5);
  }
  ctx.stroke();

  // static tiles
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const c = level.rows[y][x];
      const X = x * TILE;
      const Y = y * TILE;
      if (c === '#') {
        ctx.fillStyle = C.wall;
        ctx.fillRect(X, Y, TILE, TILE);
        ctx.strokeStyle = C.wallEdge;
        ctx.strokeRect(X + 0.5, Y + 0.5, TILE - 1, TILE - 1);
      }
    }
  }

  // exit
  {
    const { x, y } = level.exit;
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    glow(ctx, C.player, 10 + pulse * 14);
    ctx.strokeStyle = C.player;
    ctx.lineWidth = 2;
    ctx.strokeRect(x * TILE + 5, y * TILE + 5, TILE - 10, TILE - 10);
    noGlow(ctx);
    ctx.fillStyle = `rgba(244,236,216,${0.12 + pulse * 0.14})`;
    ctx.fillRect(x * TILE + 5, y * TILE + 5, TILE - 10, TILE - 10);
    ctx.fillStyle = C.player;
    ctx.font = "bold 11px 'Courier New', monospace";
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', x * TILE + TILE / 2, y * TILE + TILE / 2 + 4);
    ctx.textAlign = 'left';
  }

  // plates
  for (const pl of world.plates) {
    const on = pl.occupied || pl.hold > 0;
    const col = DOOR_COLORS[pl.letter];
    const X = pl.x * TILE;
    const Y = pl.y * TILE;
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.fillStyle = on ? col : 'rgba(0,0,0,0.5)';
    ctx.globalAlpha = on ? 0.85 : 1;
    ctx.beginPath();
    ctx.rect(X + 6, Y + 6, TILE - 12, TILE - 12);
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = on ? C.ink : col;
    ctx.font = "bold 12px 'Courier New', monospace";
    ctx.textAlign = 'center';
    ctx.fillText(pl.letter, X + TILE / 2, Y + TILE / 2 + 4);
    ctx.textAlign = 'left';
    if (pl.anchored) {
      // anchor ring: shrinks as the hold runs out
      const k = pl.occupied ? 1 : pl.hold / ANCHOR_TICKS;
      ctx.strokeStyle = C.shadow;
      ctx.beginPath();
      ctx.arc(X + TILE / 2, Y + TILE / 2, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
      ctx.stroke();
    }
  }

  // doors
  for (const [letter, cells] of Object.entries(level.doorCells)) {
    const open = letter === 'X' ? world.authUnlocked : world.openDoors.has(letter);
    const col = DOOR_COLORS[letter];
    for (const { x, y } of cells) {
      const X = x * TILE;
      const Y = y * TILE;
      if (open) {
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.35;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(X + 3.5, Y + 3.5, TILE - 7, TILE - 7);
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      } else {
        glow(ctx, col, 8);
        ctx.fillStyle = '#14120f';
        ctx.fillRect(X + 2, Y + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.strokeRect(X + 2, Y + 2, TILE - 4, TILE - 4);
        noGlow(ctx);
        ctx.beginPath();
        for (let i = 1; i < 4; i += 1) {
          ctx.moveTo(X + 2, Y + (i * TILE) / 4);
          ctx.lineTo(X + TILE - 2, Y + (i * TILE) / 4);
        }
        ctx.globalAlpha = 0.45;
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.fillStyle = col;
        ctx.font = "bold 12px 'Courier New', monospace";
        ctx.textAlign = 'center';
        ctx.fillText(letter === 'X' ? 'AUTH' : letter, X + TILE / 2, Y + TILE / 2 + 4);
        ctx.textAlign = 'left';
      }
    }
  }

  // auth points
  level.auth.forEach((a, i) => {
    const lit = t - world.authLit[i] < 30;
    const cx = a.x * TILE + TILE / 2;
    const cy = a.y * TILE + TILE / 2;
    ctx.strokeStyle = DOOR_COLORS.X;
    ctx.lineWidth = 2;
    glow(ctx, DOOR_COLORS.X, lit ? 18 : 4);
    ctx.fillStyle = lit ? DOOR_COLORS.X : 'rgba(0,0,0,0.6)';
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    noGlow(ctx);
    ctx.fillStyle = lit ? C.ink : DOOR_COLORS.X;
    ctx.font = "bold 10px 'Courier New', monospace";
    ctx.textAlign = 'center';
    ctx.fillText('SPC', cx, cy + 3);
    ctx.textAlign = 'left';
  });

  // lasers
  for (const key of Object.keys(level.lasers)) {
    const [x, y] = key.split(',').map(Number);
    const on = world.laserOn(x, y);
    const left = LASER_HALF - (t % LASER_HALF); // ticks until this laser changes state
    const soon = left < 10;
    const X = x * TILE;
    const Y = y * TILE;
    if (on) {
      glow(ctx, C.danger, 14);
      ctx.fillStyle = 'rgba(226,59,46,0.85)';
      ctx.fillRect(X + TILE / 2 - 3, Y, 6, TILE);
      noGlow(ctx);
      ctx.fillStyle = 'rgba(255,215,205,0.9)';
      ctx.fillRect(X + TILE / 2 - 1, Y, 2, TILE);
    } else {
      ctx.fillStyle = `rgba(226,59,46,${soon ? 0.45 : 0.12})`;
      ctx.fillRect(X + TILE / 2 - 1, Y, 2, TILE);
    }
  }

  // anchors are drawn with their plate. Guards' cones first (under figures)
  for (const g of world.guards) drawGuardCone(ctx, world, g, t);

  // future paths of shadows (faint)
  for (const s of world.shadows) {
    const fr = s.rec.frames;
    ctx.strokeStyle = 'rgba(157,180,196,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < fr.length; i += 3) {
      if (i === 0) ctx.moveTo(px(fr[i].x), px(fr[i].y));
      else ctx.lineTo(px(fr[i].x), px(fr[i].y));
    }
    ctx.stroke();
    const last = fr[fr.length - 1];
    ctx.strokeStyle = 'rgba(157,180,196,0.5)';
    ctx.beginPath();
    ctx.arc(px(last.x), px(last.y), 14, 0, Math.PI * 2);
    ctx.setLineDash([3, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const g of world.guards) drawGuard(ctx, g, time);

  world.shadows.forEach((s, i) => {
    const fr = s.rec.frames;
    const f = fr[Math.min(t, fr.length - 1)];
    const prev = fr[Math.max(0, Math.min(t, fr.length - 1) - 2)];
    const dir = Math.atan2(f.y - prev.y, f.x - prev.x) || 0;
    drawFigure(ctx, s.x, s.y, C.shadow, 0.8, dir, `S${i + 1}`);
  });
  drawFigure(ctx, world.player.x, world.player.y, C.player, 1, world.player.dir, null);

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

  // loop timer bar along the top wall
  const k = Math.min(1, t / LOOP_TICKS);
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, W, 8);
  ctx.fillStyle = k > 0.8 ? C.danger : k > 0.6 ? C.amber : C.player;
  ctx.fillRect(0, 0, W * k, 8);

  if (view.flash > 0) {
    ctx.fillStyle = `rgba(${view.flashColor},${Math.min(0.5, view.flash)})`;
    ctx.fillRect(0, 0, W, H);
  }

  // big message
  if (view.message) {
    const m = view.message;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, H / 2 - 44, W, 88);
    ctx.textAlign = 'center';
    ctx.fillStyle = m.color;
    glow(ctx, m.color, 18);
    ctx.font = "bold 30px 'Courier New', monospace";
    ctx.fillText(m.title, W / 2, H / 2 - 4);
    noGlow(ctx);
    ctx.font = "14px 'Courier New', monospace";
    ctx.fillStyle = '#ebe3d0';
    ctx.fillText(m.sub, W / 2, H / 2 + 24);
    ctx.textAlign = 'left';
  }
}

export { FREEZE_TICKS };
