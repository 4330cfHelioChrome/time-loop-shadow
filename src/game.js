// The play screen: input, fixed-step simulation, loop handling (shadows, fails, win) and the HUD.
import { h } from './dom.js';
import { LEVELS } from './levels.js';
import { LOOP_SECONDS, LOOP_TICKS, MAX_SHADOWS, TICK_RATE, World, parseLevel } from './sim.js';
import { H, TILE, W, draw } from './render.js';
import { sfx } from './audio.js';
import { loadProgress, saveStars } from './storage.js';
import { L, levelHint, levelName, overSub } from './i18n.js';

const STEP = 1 / TICK_RATE;
const MSG = {
  commit: { color: '#9db4c4', title: () => L('LOOP COMMITTED', '루프 확정') },
  time: { color: '#9db4c4', title: () => L('LOOP END', '루프 종료') },
  spotted: { color: '#e23b2e', title: () => L('SPOTTED', '발각') },
  paradox: { color: '#b58ad6', title: () => L('PARADOX', '패러독스') },
  laser: { color: '#e23b2e', title: () => L('LASER BREACH', '레이저 접촉') },
};

export const starsFor = (shadowsUsed, par) => (shadowsUsed <= par ? 3 : shadowsUsed <= par + 1 ? 2 : 1);

// on touch screens the hints talk about the on-screen buttons instead of keys
const isTouch = () => window.matchMedia('(pointer: coarse)').matches;
const hintText = (text) => {
  const t = levelHint(text);
  if (!isTouch()) return t;
  return L(
    t.replace(/press F to commit/gi, 'tap COMMIT').replace(/press Q/gi, 'tap BLIND').replace(/\(SPACE\)/g, '(USE button)').replace(/press F/gi, 'tap COMMIT'),
    t.replace(/F로 루프를 확정하면/g, '확정 버튼을 누르면').replace(/Q로 시간 교란기를 쓰면/g, '교란 버튼을 누르면').replace(/\(SPACE\)/g, '(USE 버튼)'),
  );
};

export function mountGame(root, app, levelIndex) {
  root.classList.add('briefing-on'); // touch controls stay hidden until the player starts
  const def = LEVELS[levelIndex];
  const level = parseLevel(def);
  let shadows = [];
  let loopNo = 1;
  let world = new World(level, shadows);
  let mode = 'brief'; // brief (read the map and hint, clock stopped) | play | pause | win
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
  const touch = { dx: 0, dy: 0 };
  const pending = { interact: false, distorter: false };

  // ---------------------------------------------------------------- DOM
  const canvas = h('canvas', { class: 'stage', width: W, height: H, 'aria-label': L('Facility, top view', '시설 평면도') });
  const ctx = canvas.getContext('2d');
  const timerText = h('strong', {}, '0.0');
  const loopText = h('strong', {});
  const dial = h('div', { class: 'dial' }, h('span', { class: 'dial-in' }, timerText, h('small', {}, `/${LOOP_SECONDS}s`)));
  const slots = Array.from({ length: MAX_SHADOWS }, () => h('span', { class: 'slot' }));
  const distorterBtn = h('span', { class: 'gear' });
  const overlay = h('div', { class: 'win hidden' });
  // briefing: the map stays visible and the clock does not run until the player starts
  const startBtn = h('button', { class: 'btn primary', onclick: () => beginLevel() }, L('Start', '시작'), h('small', {}, L(' (Enter)', ' (Enter)')));
  const hintEl = h('p', { class: 'hint hidden', onclick: () => hintEl.classList.remove('show') }, h('span', { class: 'note' }, L('NOTE', '메모')), hintText(def.hint));
  const briefCard = h(
    'div',
    { class: 'briefing' },
    h('div', { class: 'briefing-head' }, h('span', { class: 'note' }, L('BRIEFING', '브리핑')), h('strong', {}, `${L('FILE', '파일')} ${String(def.id).padStart(2, '0')} · ${levelName(def.name)}`)),
    h('p', {}, hintText(def.hint)),
    h('p', { class: 'briefing-tip' }, L('Tip: rotate your phone for a bigger map.', '팁: 폰을 가로로 돌리면 맵이 더 크게 보인다.')),
    h('div', { class: 'briefing-foot' }, h('span', { class: 'dim' }, L('The 30 s loop starts when you press Start.', '시작을 누르면 30초 루프가 시작된다.')), startBtn),
  );
  const kbtn = (key, text, fn) => h('button', { class: 'kbtn', onclick: fn }, h('span', { class: 'cap' }, key), h('span', { class: 'ktxt' }, text));
  const commitBtn = kbtn('F', L('Commit loop', '루프 확정'), () => commit());

  root.append(
    h(
      'header',
      { class: 'hud' },
      h('div', { class: 'hud-id' }, h('span', { class: 'hud-file' }, `${L('FILE', '파일')} ${String(def.id).padStart(2, '0')} / ${String(LEVELS.length).padStart(2, '0')}`), h('strong', { class: 'hud-name' }, levelName(def.name))),
      h('div', { class: 'hud-clock' }, dial, h('span', { class: 'hud-loop' }, L('LOOP ', '루프 '), loopText)),
      h('div', { class: 'hud-slots' }, h('span', { class: 'hud-cap' }, L('SHADOWS', '그림자')), h('div', { class: 'slots' }, ...slots)),
      h(
        'div',
        { class: 'hud-tools' },
        h('button', { class: 'hud-tool hud-help', type: 'button', 'aria-label': L('Hint', '힌트'), onclick: () => hintEl.classList.toggle('show') }, '?'),
        h('button', { class: 'hud-tool', type: 'button', 'aria-label': L('Restart level', '다시 시작'), onclick: () => restartLevel() }, '↺'),
        h('button', { class: 'hud-tool', type: 'button', 'aria-label': L('Menu', '메뉴'), onclick: () => leave('title') }, '☰'),
      ),
      def.equip.distorter
        ? h('div', { class: 'hud-gear' }, h('span', { class: 'hud-cap' }, L('GEAR', '장비')), h('div', { class: 'gears' }, distorterBtn))
        : null,
    ),
    h('div', { class: 'stage-wrap' }, canvas, overlay),
    briefCard,
    hintEl,
    h(
      'div',
      { class: 'keybar' },
      commitBtn,
      kbtn('R', L('Restart level', '다시 시작'), () => restartLevel()),
      kbtn('Esc', L('Menu', '메뉴'), () => leave('title')),
    ),
    h(
      'p',
      { class: 'dim keys' },
      L('MOVE  WASD / ARROWS', '이동  WASD / 방향키'),
      def.equip.distorter ? L('   ·   Q DISTORTER', '   ·   Q 교란기') : '',
      level.auth.length ? L('   ·   SPACE AUTH POINT', '   ·   SPACE 인증 단말기') : '',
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

  function beginLevel() {
    if (mode !== 'brief') return;
    root.classList.remove('briefing-on');
    briefCard.classList.add('hidden');
    hintEl.classList.remove('hidden');
    sfx.click();
    pending.interact = pending.distorter = false;
    startLoop();
  }

  function restartLevel() {
    if (mode === 'brief') return;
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
    const m0 = MSG[over.type];
    const m = m0 && { color: m0.color, title: m0.title() };
    if (over.type === 'commit' || over.type === 'time') {
      shadows.push(world.recording());
      if (shadows.length > MAX_SHADOWS) shadows.shift();
      loopNo += 1;
      sfx.commit();
      message = { ...m, sub: L(`Shadow ${shadows.length} recorded. It will repeat everything you just did.`, `그림자 ${shadows.length} 기록됨. 방금 한 행동을 그대로 반복한다.`) };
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
      message = { ...m, sub: overSub(over.text.split(' - ')[1] || over.text) };
      pauseThen(1.6, startLoop);
    }
  }

  function showWin(stars) {
    const best = loadProgress().stars[def.id] || stars;
    const last = levelIndex === LEVELS.length - 1;
    overlay.replaceChildren(
      h('h2', {}, L('ESCAPED', '탈출 성공')),
      h('p', { class: 'stars' }, '★'.repeat(stars) + '☆'.repeat(3 - stars)),
      h('p', {}, L(`${shadows.length} shadow${shadows.length === 1 ? '' : 's'} used (par ${def.par}) in ${loopNo} loop${loopNo === 1 ? '' : 's'}.`, `그림자 ${shadows.length}개 사용 (기준 ${def.par}개), ${loopNo}번째 루프.`)),
      h('p', { class: 'dim' }, stars === 3 ? L('Perfect run.', '완벽한 클리어.') : L(`Try again with ${def.par} shadow${def.par === 1 ? '' : 's'} or fewer for 3 stars. Best: ${best}★`, `별 3개는 그림자 ${def.par}개 이하. 최고 기록: ${best}★`)),
      h(
        'div',
        { class: 'btn-row' },
        last
          ? h('button', { class: 'btn primary', onclick: () => leave('title') }, L('All files closed: menu', '모든 파일 완료: 메뉴'))
          : h('button', { class: 'btn primary', onclick: () => next() }, L('Next file', '다음 파일')),
        h('button', { class: 'btn', onclick: () => restartLevel() }, L('Replay', '다시 하기')),
        h('button', { class: 'btn', onclick: () => leave('title') }, L('Menu', '메뉴')),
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
    if (mode === 'brief') {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        beginLevel();
      } else if (e.code === 'Escape') leave('title');
      return;
    }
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

  // ---------------------------------------------------------------- touch controls (shown on phones and tablets)
  {
    const knob = h('div', { class: 'tc-knob' });
    const pad = h('div', { class: 'tc-pad' }, knob);
    let padId = null;
    const setStick = (e) => {
      const r = pad.getBoundingClientRect();
      let vx = e.clientX - (r.left + r.width / 2);
      let vy = e.clientY - (r.top + r.height / 2);
      const max = r.width / 2 - 10;
      const len = Math.hypot(vx, vy);
      if (len > max) {
        vx = (vx / len) * max;
        vy = (vy / len) * max;
      }
      knob.style.transform = `translate(${vx}px, ${vy}px)`;
      const dead = max * 0.28;
      if (len > dead) {
        // 360 degree movement: the exact stick direction
        touch.dx = vx / len;
        touch.dy = vy / len;
      } else {
        touch.dx = 0;
        touch.dy = 0;
      }
    };
    const release = () => {
      padId = null;
      touch.dx = 0;
      touch.dy = 0;
      knob.style.transform = 'translate(0, 0)';
    };
    pad.addEventListener('pointerdown', (e) => {
      padId = e.pointerId;
      pad.setPointerCapture(e.pointerId);
      setStick(e);
      e.preventDefault();
    });
    pad.addEventListener('pointermove', (e) => e.pointerId === padId && setStick(e));
    pad.addEventListener('pointerup', release);
    pad.addEventListener('pointercancel', release);
    const tbtn = (label, cls, fn) => {
      const b = h('button', { class: `tc-btn ${cls}`, type: 'button' }, label);
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        fn();
      });
      return b;
    };
    const acts = h(
      'div',
      { class: 'tc-acts' },
      level.auth.length ? tbtn(L('USE', '사용'), 'use', () => (mode === 'pause' ? skipPause() : (pending.interact = true))) : null,
      def.equip.distorter ? tbtn(L('BLIND', '교란'), 'blind', () => (pending.distorter = true)) : null,
      tbtn(L('COMMIT', '확정'), 'commit', () => commit()),
    );
    root.append(h('div', { class: 'tc' }, pad, acts));
  }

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
        burst(cx, cy, '#f4ecd8', 10);
      } else if (ev.kind === 'plateOff') burst(cx, cy, '#8b8272', 5);
      else if (ev.kind === 'door') sfx.door();
      else if (ev.kind === 'freeze') {
        sfx.freeze();
        fx.rings.push({ x: ev.x * TILE, y: ev.y * TILE, radius: 10, life: 0.8, max: 0.8, color: '#9db4c4' });
      } else if (ev.kind === 'auth') {
        sfx.auth();
        burst(cx, cy, '#9db4c4', 10);
      } else if (ev.kind === 'authOk') {
        sfx.authOk();
        flash = 0.25;
        flashColor = '95,230,255';
      }
    }
  }

  // ---------------------------------------------------------------- frame
  function updateHud() {
    timerText.textContent = (world.t / TICK_RATE).toFixed(1);
    const k = Math.min(1, world.t / LOOP_TICKS);
    dial.style.setProperty('--k', k);
    dial.classList.toggle('late', world.t > LOOP_TICKS * 0.8);
    loopText.textContent = loopNo;
    slots.forEach((el, i) => el.classList.toggle('full', i < shadows.length));
    const set = (el, key, name, used) => {
      el.className = `gear${used ? ' used' : ''}`;
      el.replaceChildren(h('span', { class: 'cap' }, key), h('span', {}, name), h('em', {}, used ? L('USED', '사용함') : L('READY', '준비')));
    };
    set(distorterBtn, 'Q', L('Distorter', '교란기'), world.player.used.distorter);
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
          dx: touch.dx || (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0),
          dy: touch.dy || (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0),
          interact: pending.interact,
          distorter: pending.distorter,
        };
        pending.interact = pending.distorter = false;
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
