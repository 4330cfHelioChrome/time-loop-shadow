import './style.css';
import { clear, h } from './dom.js';
import { LEVELS } from './levels.js';
import { mountGame } from './game.js';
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

  const grid = h(
    'div',
    { class: 'levels' },
    ...LEVELS.map((l, i) => {
      const s = progress.stars[l.id] || 0;
      const tags = [l.equip.distorter ? 'DISTORTER' : '', l.equip.anchor ? 'ANCHOR' : '', Object.keys(parseTags(l)).join(' ')]
        .filter(Boolean)
        .join(' / ');
      return h(
        'button',
        {
          class: 'level',
          onclick: () => {
            sfx.click();
            app.level = i;
            app.go('game');
          },
        },
        h('span', { class: 'num' }, String(l.id).padStart(2, '0')),
        h('strong', {}, l.name),
        h('span', { class: 'dim' }, tags || 'plates and doors'),
        h('span', { class: s ? 'stars' : 'dim' }, s ? '★'.repeat(s) + '☆'.repeat(3 - s) : 'not cleared'),
      );
    }),
  );

  root.append(
    h('h1', { class: 'logo' }, h('img', { src: './logo.svg', alt: 'TIME LOOP SHADOW', class: 'logo-img' })),
    h(
      'p',
      { class: 'pitch' },
      'Break into the facility in a 30 second loop. Every run you commit becomes a SHADOW that repeats your moves exactly. ',
      'Hold plates, press buttons at the same instant, and slip past guards with your own past selves. ',
      'If a shadow is spotted or blocked, the timeline collapses.',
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
        firstOpen <= 0 ? '> START' : '> CONTINUE',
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
        'RESET PROGRESS',
      ),
    ),
    h('div', { class: 'label' }, 'LEVELS'),
    grid,
  );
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
