// Main-screen backdrop: a night-time building seen from above. Guards sweep searchlights,
// rain streaks past the windows, dust drifts in the lamp light, and a runner repeats a loop
// while a shadow follows a moment behind.
import { renderStatic, TILE } from './render.js';
import { parseLevel } from './sim.js';

const MAP = [
  '####################',
  '#.......#..........#',
  '#.......#..........#',
  '#.......A..........#',
  '#.......#..........#',
  '####.#####.#########',
  '#..........#.......#',
  '#..........B.......#',
  '#..........#.......#',
  '#..........#...a...#',
  '#.....S....#.......#',
  '####################',
];
const LOOP = 9;
const LAG = 1.7;
const PATH = [[2.5, 9.5], [2.5, 6.5], [4.5, 6.5], [4.5, 3.5], [16.5, 3.5], [16.5, 1.5], [12.5, 1.5], [12.5, 3.5], [10.5, 3.5], [10.5, 6.5], [15.5, 6.5], [15.5, 9.5]];
const GUARDS = [
  { x: 5.5, y: 1.2, base: Math.PI / 2, range: 4.6, speed: 0.9 },
  { x: 14.5, y: 5.6, base: -Math.PI / 2, range: 4.4, speed: 0.7 },
  { x: 6.5, y: 10.3, base: -Math.PI / 2 + 0.3, range: 5, speed: 1.1 },
];

function pathAt(u) {
  const segs = [];
  let total = 0;
  for (let i = 1; i < PATH.length; i += 1) {
    const d = Math.hypot(PATH[i][0] - PATH[i - 1][0], PATH[i][1] - PATH[i - 1][1]);
    segs.push(d);
    total += d;
  }
  let at = Math.max(0, u) * total;
  for (let i = 0; i < segs.length; i += 1) {
    if (at <= segs[i]) {
      const k = at / segs[i];
      return [PATH[i][0] + (PATH[i + 1][0] - PATH[i][0]) * k, PATH[i][1] + (PATH[i + 1][1] - PATH[i][1]) * k, Math.atan2(PATH[i + 1][1] - PATH[i][1], PATH[i + 1][0] - PATH[i][0])];
    }
    at -= segs[i];
  }
  return [...PATH[PATH.length - 1], 0];
}

export function startTitleScene(canvas) {
  const level = parseLevel({ map: MAP, id: 0, guards: [], equip: {} });
  const bg = renderStatic(level);
  const W = level.w * TILE;
  const H = level.h * TILE;
  // phones draw the animated backdrop at half resolution (4x fewer pixels); CSS stretches it back
  const S = window.matchMedia('(pointer: coarse)').matches ? 0.5 : 1;
  canvas.width = W * S;
  canvas.height = H * S;
  const ctx = canvas.getContext('2d');
  const drops = Array.from({ length: 70 }, (_, i) => ({ x: (i * 97) % W, y: (i * 53) % H, v: 380 + (i % 7) * 40, l: 10 + (i % 5) * 4 }));
  const dust = Array.from({ length: 40 }, (_, i) => ({ x: (i * 131) % W, y: (i * 71) % H, v: 6 + (i % 5) * 3, p: i }));
  const t0 = performance.now();
  let prev = t0;

  const person = (x, y, dir, coat, a, hat) => {
    ctx.save();
    ctx.translate(x * TILE, y * TILE);
    ctx.globalAlpha = a;
    const sg = ctx.createRadialGradient(5, 7, 2, 5, 7, 17);
    sg.addColorStop(0, 'rgba(0,0,0,0.55)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(5, 7, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(dir);
    ctx.fillStyle = coat;
    ctx.beginPath();
    ctx.ellipse(0, 0, 6.5, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9ae8e';
    ctx.beginPath();
    ctx.arc(1, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hat;
    ctx.beginPath();
    ctx.ellipse(1.5, 0, 10, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // phones: 30 fps is plenty for rain and dust, and halves the paint/battery cost of the menu
  const minGap = window.matchMedia('(pointer: coarse)').matches ? 30 : 0;
  const frame = (now) => {
    if (!canvas.isConnected) return;
    if (document.hidden || now - prev < minGap) return void requestAnimationFrame(frame);
    const t = (now - t0) / 1000;
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    ctx.setTransform(S, 0, 0, S, 0, 0);
    ctx.drawImage(bg, 0, 0);

    // searchlights
    for (const g of GUARDS) {
      const a = g.base + Math.sin(t * g.speed + g.x) * 0.8;
      const R = g.range * TILE;
      const grad = ctx.createRadialGradient(g.x * TILE, g.y * TILE, 6, g.x * TILE, g.y * TILE, R);
      grad.addColorStop(0, 'rgba(255,236,170,0.6)');
      grad.addColorStop(1, 'rgba(255,236,170,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(g.x * TILE, g.y * TILE);
      ctx.arc(g.x * TILE, g.y * TILE, R, a - 0.3, a + 0.3);
      ctx.closePath();
      ctx.fill();
      person(g.x, g.y, a, '#20252b', 1, '#14181c');
    }

    // the runner and the shadow that repeats it
    const u = (t % LOOP) / LOOP;
    const [sx, sy, sd] = pathAt(u - LAG / LOOP);
    if (u > LAG / LOOP) person(sx, sy, sd, '#6f8696', 0.7, '#7f95a4');
    const [rx, ry, rd] = pathAt(u);
    person(rx, ry, rd, '#d9cfb8', 1, '#2b241c');
    if (u < 0.02) {
      ctx.strokeStyle = `rgba(226,59,46,${1 - u / 0.02})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(PATH[0][0] * TILE, PATH[0][1] * TILE, 12 + u * 1500, 0, Math.PI * 2);
      ctx.stroke();
    }

    // dust in the lamp light
    ctx.fillStyle = 'rgba(255,230,180,0.35)';
    for (const d of dust) {
      d.y -= d.v * dt;
      if (d.y < 0) d.y = H;
      ctx.fillRect(d.x + Math.sin(t + d.p) * 8, d.y, 2, 2);
    }
    // rain
    ctx.strokeStyle = 'rgba(180,210,255,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const r of drops) {
      r.y += r.v * dt;
      r.x -= 60 * dt;
      if (r.y > H) {
        r.y = -r.l;
        r.x = Math.random() * W;
      }
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x + 3, r.y + r.l);
    }
    ctx.stroke();

    // distant lightning flicker
    const fl = Math.max(0, Math.sin(t * 0.37) * Math.sin(t * 2.9) - 0.82) * 1.6;
    if (fl > 0) {
      ctx.fillStyle = `rgba(190,215,255,${fl * 0.18})`;
      ctx.fillRect(0, 0, W, H);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
