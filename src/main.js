import './style.css';
import { clear, h } from './dom.js';
import { LEVELS } from './levels.js';
import { mountGame } from './game.js';
import { startTitleScene } from './titleScene.js';
import { isMuted, setMuted, sfx } from './audio.js';
import { loadProgress, resetProgress } from './storage.js';

const root = document.getElementById('app');

function mountTitle(root, app) {
  const progress = loadProgress();
  const firstOpen = LEVELS.findIndex((l) => !progress.stars[l.id]);
  const soundBtn = h('button', {
    class: 'btn small',
    onclick: () => {
      setMuted(!isMuted());
      soundBtn.textContent = isMuted() ? 'SOUND: OFF' : 'SOUND: ON';
      sfx.click();
    },
  });
  soundBtn.textContent = isMuted() ? 'SOUND: OFF' : 'SOUND: ON';

  const rows = LEVELS.map((l, i) => {
    const s = progress.stars[l.id] || 0;
    const tags = [l.equip.distorter ? 'DISTORTER' : '', l.equip.anchor ? 'ANCHOR' : '', Object.keys(parseTags(l)).join(' ')]
      .filter(Boolean)
      .join(' / ');
    return h(
      'button',
      {
        class: `file${s ? ' done' : ''}`,
        onclick: () => {
          sfx.click();
          app.level = i;
          app.go('game');
        },
      },
      h('span', { class: 'fno' }, `FILE ${String(l.id).padStart(2, '0')}`),
      h('span', { class: 'fname' }, l.name),
      h('span', { class: 'ftag' }, tags || 'plates / doors'),
      s ? h('span', { class: 'stamp' }, `CLEARED ${'★'.repeat(s)}`) : h('span', { class: 'redact' }),
    );
  });

  const bg = h('canvas', { class: 'home-bg', 'aria-hidden': 'true' });
  root.append(
    bg,
    h(
      'section',
      { class: 'home' },
      h(
        'div',
        { class: 'home-left' },
        h('div', { class: 'kicker' }, 'CASE Nº 0630 // 30-SECOND LOOP'),
        h('h1', { class: 'home-title' }, h('span', {}, 'TIME'), h('span', {}, 'LOOP'), h('span', { class: 'red' }, 'SHADOW')),
        h(
          'p',
          { class: 'pitch' },
          'Every run you commit becomes a shadow that repeats your moves. Hold plates, press buttons together, slip past the light with your own past selves. If a shadow is seen, the timeline collapses.',
        ),
        h(
          'div',
          { class: 'btn-row' },
          h(
            'button',
            {
              class: 'btn primary',
              onclick: () => {
                sfx.click();
                app.level = firstOpen < 0 ? 0 : firstOpen;
                app.go('game');
              },
            },
            firstOpen <= 0 ? 'Begin operation' : 'Resume operation',
          ),
          soundBtn,
          h(
            'button',
            {
              class: 'btn small',
              onclick: () => {
                resetProgress();
                app.go('title');
              },
            },
            'WIPE RECORDS',
          ),
        ),
      ),
      h('aside', { class: 'dossier' }, h('div', { class: 'dtab' }, 'OPERATIONS'), ...rows),
    ),
  );
  startTitleScene(bg);
}

// short tags for the level cards
function parseTags(l) {
  const tags = {};
  const joined = l.map.join('');
  if (/[lm]/.test(joined)) tags.LASERS = 1;
  if (/x/.test(joined)) tags.AUTH = 1;
  if (l.guards.length) tags.GUARD = 1;
  return tags;
}

const screens = {
  title: mountTitle,
  game: (r, app) => mountGame(r, app, app.level),
};
const app = {
  level: 0,
  go(name) {
    clear(root);
    root.className = `screen-${name}`;
    window.scrollTo(0, 0);
    screens[name](root, app);
  },
};
app.go('title');
