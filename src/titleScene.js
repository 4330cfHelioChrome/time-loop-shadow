// Animated backdrop for the main screen: a guard's searchlight sweeps a corridor
// while a runner repeats a 8 second loop and a shadow follows 1.6 s behind.
const W = 960;
const H = 600;
const LOOP = 8;
const PATH = [
  [90, 470], [90, 300], [300, 300], [300, 130], [560, 130], [560, 330], [820, 330], [820, 470], [90, 470],
];
const WALLS = [
  [180, 0, 24, 220], [180, 380, 24, 220], [430, 200, 24, 400], [430, 0, 24, 90], [690, 120, 24, 230], [690, 430, 24, 170],
];

function pathAt(u) {
  const seg = [];
  let total = 0;
  for (let i = 1; i < PATH.length; i += 1) {
    const d = Math.hypot(PATH[i][0] - PATH[i - 1][0], PATH[i][1] - PATH[i - 1][1]);
    seg.push(d);
    total += d;
  }
  let at = (((u % 1) + 1) % 1) * total;
  for (let i = 0; i < seg.length; i += 1) {
    if (at <= seg[i]) {
      const k = at / seg[i];
      return [PATH[i][0] + (PATH[i + 1][0] - PATH[i][0]) * k, PATH[i][1] + (PATH[i + 1][1] - PATH[i][1]) * k];
    }
    at -= seg[i];
  }
  return PATH[0];
}

export function startTitleScene(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = W;
  canvas.height = H;
  const t0 = performance.now();
  const frame = (now) => {
    if (!canvas.isConnected) return; // screen was left
    const t = (now - t0) / 1000;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#14120f';
    ctx.fillRect(0, 0, W, H);

    // searchlight
    const gx = 560;
    const gy = 40;
    const sweep = Math.PI / 2 + Math.sin(t * 0.7) * 0.75;
    const grad = ctx.createRadialGradient(gx, gy, 10, gx, gy, 520);
    grad.addColorStop(0, 'rgba(255,232,160,0.5)');
    grad.addColorStop(1, 'rgba(255,232,160,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.arc(gx, gy, 520, sweep - 0.32, sweep + 0.32);
    ctx.closePath();
    ctx.fill();

    // walls
    ctx.fillStyle = '#2a2620';
    ctx.strokeStyle = '#8b8272';
    ctx.lineWidth = 1;
    for (const [x, y, w, h] of WALLS) {
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    }
    // guard
    ctx.fillStyle = '#2a0b09';
    ctx.strokeStyle = '#e23b2e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(gx, gy, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // loop clock: a hand that sweeps once per loop
    const cx = 790;
    const cy = 190;
    ctx.strokeStyle = 'rgba(235,227,208,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 70, 0, Math.PI * 2);
    ctx.stroke();
    const ang = -Math.PI / 2 + ((t % LOOP) / LOOP) * Math.PI * 2;
    ctx.strokeStyle = '#e23b2e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * 64, cy + Math.sin(ang) * 64);
    ctx.stroke();

    // runner trail + shadow
    const u = (t % LOOP) / LOOP;
    const lag = 1.6 / LOOP;
    const trail = ctx.createLinearGradient(0, 0, 0, 0);
    void trail;
    ctx.strokeStyle = 'rgba(157,180,196,0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    PATH.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    ctx.setLineDash([]);

    const [sx, sy] = pathAt(u - lag);
    ctx.fillStyle = 'rgba(157,180,196,0.55)';
    ctx.beginPath();
    ctx.arc(sx, sy, 12, 0, Math.PI * 2);
    ctx.fill();
    const [px, py] = pathAt(u);
    ctx.fillStyle = '#f4ecd8';
    ctx.beginPath();
    ctx.arc(px, py, 11, 0, Math.PI * 2);
    ctx.fill();

    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
