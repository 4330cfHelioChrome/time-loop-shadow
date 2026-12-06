// The play screen: input, fixed-step simulation, loop handling (shadows, fails, win) and the HUD.
import { h } from './dom.js';
import { LEVELS } from './levels.js';
import { LOOP_SECONDS, LOOP_TICKS, MAX_SHADOWS, TICK_RATE, World, parseLevel } from './sim.js';
import { H, TILE, W, draw } from './render.js';
import { sfx } from './audio.js';
import { loadProgress, saveStars } from './storage.js';

const STEP = 1 / TICK_RATE;
const MSG = {
  commit: { color: '#5fe6ff', title: 'LOOP COMMITTED' },
  time: { color: '#5fe6ff', title: 'LOOP END' },
  spotted: { color: '#ff4d4d', title: 'SPOTTED' },
  paradox: { color: '#c77dff', title: 'PARADOX' },
  laser: { color: '#ff4d4d', title: 'LASER BREACH' },
};

export const starsFor = (shadowsUsed, par) => (shadowsUsed <= par ? 3 : shadowsUsed <= par + 1 ? 2 : 1);

export function mountGame(root, app, levelIndex) {
  const def = LEVELS[levelIndex];
  const level = parseLevel(def);
  let shadows = [];
  let loopNo = 1;
  let world = new World(level, shadows);
  let mode = 'play'; // play | pause | win
  let pauseLeft = 0;
  let afterPause = null;
  let message = null;
  let flash = 0;
  let flashColor = '255,77,77';
  let shake = 0;
  let alive = true;
  let acc = 0;
  let time = 0;
  const fx = { parts: [], rings: [] };
  const keys = new Set();
  const pending = { interact: false, distorter: false, anchor: false };

  // ---------------------------------------------------------------- DOM
  const canvas = h('canvas', { class: 'stage', width: W, height: H, 'aria-label': 'Facility, top view' });
  const ctx = canvas.getContext('2d');
  const timerText = h('strong', {}, '0.0');
  const loopText = h('strong', {});
  const pips = h('span', { class: 'pips' });
  const distorterBtn = h('span', { class: 'equip' });
  const anchorBtn = h('span', { class: 'equip' });
  const overlay = h('div', { class: 'win hidden' });
  const commitBtn = h('button', { class: 'btn', onclick: () => commit() }, 'COMMIT LOOP [F]');

  root.append(
    h(
      'header',
      { class: 'topbar' },
      h('span', {}, `LEVEL ${def.id}/${LEVELS.length}`),
      h('span', { class: 'name' }, def.name),
      h('span', {}, 'TIME ', timerText, ` / ${LOOP_SECONDS}s`),
      h('span', {}, 'LOOP ', loopText),
      h('span', {}, 'SHADOWS ', pips),
      def.equip.distorter ? distorterBtn : null,
      def.equip.anchor ? anchorBtn : null,
    ),
    h('div', { class: 'stage-wrap' }, canvas, overlay),
    h('p', { class: 'hint' }, def.hint),
    h(
      'div',
      { class: 'btn-row' },
      commitBtn,
      h('button', { class: 'btn', onclick: () => restartLevel() }, 'RESTART LEVEL [R]'),
      h('button', { class: 'btn', onclick: () => leave('title') }, 'MENU [ESC]'),
    ),
    h(
      'p',
      { class: 'dim keys' },
      'MOVE WASD / arrows   ',
      def.equip.distorter ? 'DISTORTER Q   ' : '',
      def.equip.anchor ? 'ANCHOR E (on a plate)   ' : '',
      level.auth.length ? 'PRESS SPACE (at an auth point)   ' : '',
      'COMMIT F   RESTART R',
    ),
  );

  // ---------------------------------------------------------------- loop control
  function startLoop() {
    world = new World(level, shadows);
    mode = 'play';
    message = null;
    acc = 0;
    fx.parts.length = 0;
    fx.rings.length = 0;
  }

  function restartLevel() {
    shadows = [];
    loopNo = 1;
    overlay.classList.add('hidden');
    sfx.click();
    startLoop();
  }

  function leave(screen) {
    alive = false;
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('keyup', onKeyUp);
    app.go(screen);
  }

  function pauseThen(seconds, fn) {
    mode = 'pause';
    pauseLeft = seconds;
    afterPause = fn;
  }

  function commit() {
    if (mode !== 'play') return;
    world.commit();
    handleOver();
  }

  function handleOver() {
    const over = world.over;
    if (!over || mode !== 'play') return;
    const m = MSG[over.type];
    if (over.type === 'commit' || over.type === 'time') {
      shadows.push(world.recording());
      if (shadows.length > MAX_SHADOWS) shadows.shift();
      loopNo += 1;
      sfx.commit();
      message = { ...m, sub: `Shadow ${shadows.length} recorded. It will repeat everything you just did.` };
      pauseThen(1.0, startLoop);
    } else if (over.type === 'win') {
      mode = 'win';
      sfx.win();
      const stars = starsFor(shadows.length, def.par);
      saveStars(def.id, stars);
      showWin(stars);
    } else {
      // spotted / paradox: this run is lost, shadows stay. laser: everything is wiped.
      const wiped = over.type === 'laser';
      if (wiped) shadows = [];
      (wiped ? sfx.laser : sfx.fail)();
      flash = 0.5;
      flashColor = over.type === 'paradox' ? '199,125,255' : '255,77,77';
      shake = 0.5;
      message = { ...m, sub: over.text.split(' - ')[1] || over.text };
      pauseThen(1.6, startLoop);
    }
  }

  function showWin(stars) {
    const best = loadProgress().stars[def.id] || stars;
    const last = levelIndex === LEVELS.length - 1;
    overlay.replaceChildren(
      h('h2', {}, 'ESCAPED'),
      h('p', { class: 'stars' }, '★'.repeat(stars) + '☆'.repeat(3 - stars)),
      h('p', {}, `${shadows.length} shadow${shadows.length === 1 ? '' : 's'} used (par ${def.par}) in ${loopNo} loop${loopNo === 1 ? '' : 's'}.`),
      h('p', { class: 'dim' }, stars === 3 ? 'Perfect run.' : `Try again with ${def.par} shadow${def.par === 1 ? '' : 's'} or fewer for 3 stars. Best: ${best}★`),
      h(
        'div',
        { class: 'btn-row' },
        last
          ? h('button', { class: 'btn primary', onclick: () => leave('title') }, '> ALL LEVELS DONE: MENU')
          : h('button', { class: 'btn primary', onclick: () => next() }, '> NEXT LEVEL'),
        h('button', { class: 'btn', onclick: () => restartLevel() }, 'REPLAY'),
        h('button', { class: 'btn', onclick: () => leave('title') }, 'MENU'),
      ),
    );
    overlay.classList.remove('hidden');
  }

  function next() {
    alive = false;
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('keyup', onKeyUp);
    app.level = levelIndex + 1;
    app.go('game');
  }

  // ---------------------------------------------------------------- input
  const MOVE_KEYS = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
  function onKey(e) {
    if (e.repeat && e.code !== 'Space') return;
    if (MOVE_KEYS[e.code]) {
      keys.add(MOVE_KEYS[e.code]);
      e.preventDefault();
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (mode === 'pause') skipPause();
      else pending.interact = true;
    } else if (e.code === 'KeyQ') pending.distorter = true;
    else if (e.code === 'KeyE') pending.anchor = true;
    else if (e.code === 'KeyF') commit();
    else if (e.code === 'KeyR') restartLevel();
    else if (e.code === 'Escape') leave('title');
    else if (e.code === 'Enter' && mode === 'pause') skipPause();
    else if (e.code === 'Enter' && mode === 'win' && levelIndex < LEVELS.length - 1) next();
  }
  function onKeyUp(e) {
    if (MOVE_KEYS[e.code]) keys.delete(MOVE_KEYS[e.code]);
  }
  document.addEventListener('keydown', onKey);
  document.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => keys.clear());

  function skipPause() {
    if (mode === 'pause' && pauseLeft < 1.2) pauseLeft = 0;
  }

  // ---------------------------------------------------------------- effects
  const burst = (x, y, color, n, speed = 90, life = 0.5) => {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.3 + Math.random() * 0.7);
      fx.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, max: life, color, size: 2 + Math.random() * 2 });
    }
  };
  function applyEvents() {
    for (const ev of world.events) {
      const cx = ev.x !== undefined ? ev.x * TILE + TILE / 2 : 0;
      const cy = ev.y !== undefined ? ev.y * TILE + TILE / 2 : 0;
      if (ev.kind === 'plateOn') {
        sfx.plate();
        burst(cx, cy, '#7dffa3', 10);
      } else if (ev.kind === 'plateOff') burst(cx, cy, '#3f8a58', 5);
      else if (ev.kind === 'door') sfx.door();
      else if (ev.kind === 'freeze') {
        sfx.freeze();
        fx.rings.push({ x: ev.x * TILE, y: ev.y * TILE, radius: 10, life: 0.8, max: 0.8, color: '#5fe6ff' });
      } else if (ev.kind === 'auth') {
        sfx.auth();
        burst(cx, cy, '#5fe6ff', 10);
      } else if (ev.kind === 'authOk') {
        sfx.authOk();
        flash = 0.25;
        flashColor = '95,230,255';
      } else if (ev.kind === 'anchor') {
        sfx.anchor();
        fx.rings.push({ x: cx, y: cy, radius: 8, life: 0.6, max: 0.6, color: '#5fe6ff' });
      }
    }
  }

  // ---------------------------------------------------------------- frame
  function updateHud() {
    timerText.textContent = (world.t / TICK_RATE).toFixed(1);
    timerText.className = world.t > LOOP_TICKS * 0.8 ? 'bad' : '';
    loopText.textContent = loopNo;
    pips.textContent = Array.from({ length: MAX_SHADOWS }, (_, i) => (i < shadows.length ? '◆' : '◇')).join(' ');
    const set = (el, key, name, used) => {
      el.className = `equip${used ? ' used' : ''}`;
      el.textContent = `[${key}] ${name} ${used ? 'USED' : 'READY'}`;
    };
    set(distorterBtn, 'Q', 'DISTORTER', world.player.used.distorter);
    set(anchorBtn, 'E', 'ANCHOR', world.player.used.anchor);
    commitBtn.disabled = mode !== 'play' || world.t === 0;
  }

  let last = performance.now();
  function frame(now) {
    if (!alive) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    time += dt;

    if (mode === 'play') {
      acc += dt;
      while (acc >= STEP && !world.over) {
        acc -= STEP;
        const input = {
          dx: (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0),
          dy: (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0),
          interact: pending.interact,
          distorter: pending.distorter,
          anchor: pending.anchor,
        };
        pending.interact = pending.distorter = pending.anchor = false;
        world.step(input);
        applyEvents();
      }
      if (world.over) handleOver();
    } else if (mode === 'pause') {
      pauseLeft -= dt;
      if (pauseLeft <= 0) afterPause?.();
    }

    for (const p of fx.parts) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    fx.parts = fx.parts.filter((p) => p.life > 0);
    for (const r of fx.rings) {
      r.radius += 220 * dt;
      r.life -= dt;
    }
    fx.rings = fx.rings.filter((r) => r.life > 0);
    flash = Math.max(0, flash - dt * 1.5);
    shake = Math.max(0, shake - dt);

    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 14, (Math.random() - 0.5) * shake * 14);
    draw(ctx, { world, level, time, fx, flash, flashColor, message });
    ctx.restore();
    updateHud();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
