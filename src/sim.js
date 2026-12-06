// Deterministic simulation of one 30 second loop. No DOM: runs in Node for the level checker.
//
// A loop is re-simulated from tick 0 every time. Earlier runs ("shadows") replay their recorded
// positions and actions; the live player adds new input. Everything else (plates, doors, guards,
// lasers) is a pure function of time and of where agents stand, so replays always match.

export const TICK_RATE = 30;
export const LOOP_SECONDS = 30;
export const LOOP_TICKS = TICK_RATE * LOOP_SECONDS;
export const MAX_SHADOWS = 4;
export const SPEED = 4.5; // tiles per second
export const RADIUS = 0.3;
export const FREEZE_TICKS = 3 * TICK_RATE; // Time Distorter
export const ANCHOR_TICKS = 5 * TICK_RATE; // Shadow Anchor keeps a plate pressed this long after leaving
export const AUTH_WINDOW = TICK_RATE; // all auth points must be lit within 1 second
export const LASER_HALF = Math.round(1.5 * TICK_RATE); // blinking lasers switch every 1.5 s

// bits stored per recorded tick
export const BIT = { interact: 1, distorter: 2, anchor: 4 };

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Turns the ASCII map of a level into lookup tables. */
export function parseLevel(def) {
  const rows = def.map;
  const level = {
    def,
    w: rows[0].length,
    h: rows.length,
    rows,
    start: null,
    exit: null,
    plates: [], // {x, y, letter}
    auth: [], // {x, y}
    lasers: {}, // "x,y" -> phase 0 | 1
    doorCells: {}, // letter -> [{x,y}]
  };
  rows.forEach((row, y) => {
    [...row].forEach((c, x) => {
      if (c === 'S') level.start = { x: x + 0.5, y: y + 0.5 };
      else if (c === 'E') level.exit = { x, y };
      else if (c >= 'a' && c <= 'c') level.plates.push({ x, y, letter: c.toUpperCase() });
      else if (c === 'x') level.auth.push({ x, y });
      else if (c === 'l') level.lasers[`${x},${y}`] = 0;
      else if (c === 'm') level.lasers[`${x},${y}`] = 1;
      else if ((c >= 'A' && c <= 'C') || c === 'X') (level.doorCells[c] ||= []).push({ x, y });
    });
  });
  return level;
}

export class World {
  /** shadows = [{ frames: [{x, y, bits}] }] recorded in earlier loops. */
  constructor(level, shadows = []) {
    this.level = level;
    this.equip = level.def.equip || {};
    this.t = 0;
    this.over = null; // { type, text, agent? }
    this.events = []; // for sound and particles; cleared by the caller each tick
    this.player = { x: level.start.x, y: level.start.y, used: { distorter: false, anchor: false }, dir: 0 };
    this.shadows = shadows.map((rec) => ({ rec, x: rec.frames[0].x, y: rec.frames[0].y, used: {} }));
    this.plates = level.plates.map((p) => ({ ...p, occupied: false, hold: 0, anchored: false }));
    this.anchors = [];
    this.openDoors = new Set();
    this.authLit = level.auth.map(() => -9999);
    this.authUnlocked = false;
    this.frames = []; // recording of the live player
    this.guards = (level.def.guards || []).map((g) => ({
      path: g.path,
      speed: g.speed ?? 2,
      range: g.range ?? 5,
      fov: ((g.fov ?? 70) * Math.PI) / 180,
      sweep: g.sweep || null,
      x: g.path[0][0] + 0.5,
      y: g.path[0][1] + 0.5,
      next: g.path.length > 1 ? 1 : 0,
      pause: 0,
      clock: 0,
      frozen: 0,
      facing: g.sweep ? g.sweep.base : 0,
      seen: false,
    }));
    this.updateFacing(true);
  }

  // ------------------------------------------------------------------ queries
  tile(x, y) {
    const { w, h, rows } = this.level;
    if (x < 0 || y < 0 || x >= w || y >= h) return '#';
    return rows[y][x];
  }

  /** True when a tile stops agents and line of sight. */
  blocked(tx, ty) {
    const c = this.tile(tx, ty);
    if (c === '#') return true;
    if (c === 'X') return !this.authUnlocked;
    if (c >= 'A' && c <= 'C') return !this.openDoors.has(c);
    return false;
  }

  laserOn(tx, ty, t = this.t) {
    const phase = this.level.lasers[`${tx},${ty}`];
    if (phase === undefined) return false;
    return Math.floor(t / LASER_HALF) % 2 === phase;
  }

  agents() {
    return [{ ref: this.player, shadow: false }, ...this.shadows.map((s) => ({ ref: s, shadow: true }))];
  }

  // ------------------------------------------------------------------ guards
  updateFacing(initial = false) {
    for (const g of this.guards) {
      if (g.sweep) {
        g.facing = g.sweep.base + g.sweep.amp * Math.sin((2 * Math.PI * g.clock) / (g.sweep.period * TICK_RATE));
      } else if (g.path.length > 1) {
        const [tx, ty] = g.path[g.next];
        const want = Math.atan2(ty + 0.5 - g.y, tx + 0.5 - g.x);
        g.facing = initial ? want : g.facing + wrap(want - g.facing) * 0.25;
      }
    }
  }

  stepGuards() {
    for (const g of this.guards) {
      if (g.frozen > 0) {
        g.frozen -= 1;
        continue;
      }
      g.clock += 1;
      if (g.path.length > 1) {
        if (g.pause > 0) {
          g.pause -= 1;
        } else {
          const [tx, ty] = g.path[g.next];
          const dx = tx + 0.5 - g.x;
          const dy = ty + 0.5 - g.y;
          const d = Math.hypot(dx, dy);
          const step = g.speed / TICK_RATE;
          if (d <= step) {
            g.x = tx + 0.5;
            g.y = ty + 0.5;
            g.next = (g.next + 1) % g.path.length;
            g.pause = Math.round(0.5 * TICK_RATE);
          } else {
            g.x += (dx / d) * step;
            g.y += (dy / d) * step;
          }
        }
      }
    }
    this.updateFacing();
  }

  sees(g, ax, ay) {
    if (g.frozen > 0) return false;
    const dx = ax - g.x;
    const dy = ay - g.y;
    const d = Math.hypot(dx, dy);
    if (d > g.range) return false;
    if (d > 0.01 && Math.abs(wrap(Math.atan2(dy, dx) - g.facing)) > g.fov / 2) return false;
    const steps = Math.ceil(d / 0.1);
    for (let i = 1; i < steps; i += 1) {
      const px = g.x + (dx * i) / steps;
      const py = g.y + (dy * i) / steps;
      if (this.blocked(Math.floor(px), Math.floor(py))) return false;
    }
    return true;
  }

  // ------------------------------------------------------------------ movement
  collides(x, y) {
    for (const [ox, oy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      if (this.blocked(Math.floor(x + ox * RADIUS), Math.floor(y + oy * RADIUS))) return true;
    }
    return false;
  }

  movePlayer(dx, dy) {
    const p = this.player;
    const len = Math.hypot(dx, dy);
    if (len === 0) return;
    const step = SPEED / TICK_RATE;
    const mx = (dx / len) * step;
    const my = (dy / len) * step;
    if (!this.collides(p.x + mx, p.y)) p.x += mx;
    if (!this.collides(p.x, p.y + my)) p.y += my;
    p.dir = Math.atan2(dy, dx);
  }

  // ------------------------------------------------------------------ one tick
  /** input = { dx, dy, interact, distorter, anchor }. Returns the world (this.over is set when the loop ends). */
  step(input = {}) {
    if (this.over) return this;
    const t = this.t;
    this.events = [];

    // 1. plates, doors and the auth lock from where agents stood last tick
    const everyone = this.agents().map((a) => a.ref);
    for (const pl of this.plates) {
      const was = pl.occupied || pl.hold > 0;
      pl.occupied = everyone.some((a) => Math.floor(a.x) === pl.x && Math.floor(a.y) === pl.y);
      if (pl.anchored) pl.hold = pl.occupied ? ANCHOR_TICKS : Math.max(0, pl.hold - 1);
      const now = pl.occupied || pl.hold > 0;
      if (now !== was) this.events.push({ kind: now ? 'plateOn' : 'plateOff', x: pl.x, y: pl.y });
    }
    const before = this.openDoors.size;
    this.openDoors = new Set(this.plates.filter((p) => p.occupied || p.hold > 0).map((p) => p.letter));
    if (this.openDoors.size !== before) this.events.push({ kind: 'door' });

    // 2. guards
    this.stepGuards();

    // 3. movement: the player is live, shadows replay their recording
    this.movePlayer(input.dx || 0, input.dy || 0);
    const actions = [{ ref: this.player, bits: (input.interact ? 1 : 0) | (input.distorter ? 2 : 0) | (input.anchor ? 4 : 0) }];
    for (const s of this.shadows) {
      const f = s.rec.frames[Math.min(t, s.rec.frames.length - 1)];
      s.x = f.x;
      s.y = f.y;
      actions.push({ ref: s, bits: t < s.rec.frames.length ? f.bits : 0 });
    }

    // 4. actions
    for (const { ref, bits } of actions) {
      if (bits & BIT.interact) {
        this.level.auth.forEach((a, i) => {
          if (Math.hypot(ref.x - (a.x + 0.5), ref.y - (a.y + 0.5)) < 0.9) {
            this.authLit[i] = t;
            this.events.push({ kind: 'auth', x: a.x, y: a.y });
          }
        });
      }
      if (bits & BIT.distorter && this.equip.distorter && !ref.used.distorter) {
        ref.used.distorter = true;
        for (const g of this.guards) g.frozen = FREEZE_TICKS;
        this.events.push({ kind: 'freeze', x: ref.x, y: ref.y });
      }
      if (bits & BIT.anchor && this.equip.anchor && !ref.used.anchor) {
        const pl = this.plates.find((p) => Math.floor(ref.x) === p.x && Math.floor(ref.y) === p.y);
        if (pl) {
          ref.used.anchor = true;
          pl.anchored = true;
          pl.hold = ANCHOR_TICKS;
          this.anchors.push({ x: pl.x, y: pl.y });
          this.events.push({ kind: 'anchor', x: pl.x, y: pl.y });
        }
      }
    }
    if (this.level.auth.length && !this.authUnlocked) {
      if (this.authLit.every((at) => t - at < AUTH_WINDOW)) {
        this.authUnlocked = true;
        this.events.push({ kind: 'authOk' });
      }
    }

    this.frames.push({ x: this.player.x, y: this.player.y, bits: actions[0].bits });

    // 5. hazards. Anything that touches a laser or is seen ends the loop.
    for (const { ref, shadow } of this.agents()) {
      const tx = Math.floor(ref.x);
      const ty = Math.floor(ref.y);
      if (this.laserOn(tx, ty, t)) {
        this.over = { type: 'laser', text: 'LASER BREACH - the timeline is wiped, all shadows are lost', shadow };
        return this;
      }
      if (shadow && this.blocked(tx, ty)) {
        this.over = { type: 'paradox', text: 'PARADOX - a shadow was blocked by a barrier', shadow };
        return this;
      }
      for (const g of this.guards) {
        if (this.sees(g, ref.x, ref.y)) {
          g.seen = true;
          this.over = shadow
            ? { type: 'paradox', text: 'PARADOX - a guard spotted a shadow', shadow, guard: g }
            : { type: 'spotted', text: 'SPOTTED - a guard saw you', shadow, guard: g };
          return this;
        }
      }
    }
    const { exit } = this.level;
    if (Math.floor(this.player.x) === exit.x && Math.floor(this.player.y) === exit.y) {
      this.over = { type: 'win', text: 'ESCAPED' };
      return this;
    }

    this.t += 1;
    if (this.t >= LOOP_TICKS) this.over = { type: 'time', text: 'LOOP END' };
    return this;
  }

  /** End the loop early on purpose: the player's moves so far become a shadow. */
  commit() {
    if (!this.over && this.frames.length > 0) this.over = { type: 'commit', text: 'LOOP COMMITTED' };
  }

  /** The recording of this run, ready to be used as a shadow in later loops. */
  recording() {
    return { frames: this.frames.slice() };
  }
}
