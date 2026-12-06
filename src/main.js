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

  const CHAPTERS = { 1: 'CH.1  TRAINING', 11: 'CH.2  FIELD WORK', 21: 'CH.3  DEEP INFILTRATION', 31: 'CH.4  STAKEOUT', 41: 'CH.5  BLACK MARKET', 51: 'CH.6  DEAD LETTER', 61: 'CH.7  IRON CURTAIN', 71: 'CH.8  SILENT PARTNER', 81: 'CH.9  FINAL ACT', 91: 'CH.10  ENDGAME' };
  const rows = LEVELS.map((l, i) => {
    const s = progress.stars[l.id] || 0;
    const tags = [l.equip.distorter ? 'DISTORTER' : '', Object.keys(parseTags(l)).join(' ')]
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
  const fileList = [];
  LEVELS.forEach((l, i) => {
    if (CHAPTERS[l.id]) fileList.push(h('div', { class: 'chapter' }, CHAPTERS[l.id]));
    fileList.push(rows[i]);
  });

  const cleared = LEVELS.filter((l) => progress.stars[l.id]).length;
  const starSum = LEVELS.reduce((n, l) => n + (progress.stars[l.id] || 0), 0);
  const brief = h('p', { class: 'brief' }, 'Hover a file to read the briefing. Keys 1-9 and 0 open a file, Enter continues.');
  rows.forEach((row, i) => {
    row.style.setProperty('--i', Math.min(i, 8));
    const show = () => (brief.textContent = LEVELS[i].hint);
    row.addEventListener('mouseenter', show);
    row.addEventListener('focus', show);
  });
  const start = () => {
    sfx.click();
    app.level = firstOpen < 0 ? 0 : firstOpen;
    app.go('game');
  };
  const onKey = (e) => {
    if (!root.isConnected || !document.querySelector('.home')) return document.removeEventListener('keydown', onKey);
    if (/^[0-9]$/.test(e.key) && LEVELS[(Number(e.key) || 10) - 1]) {
      sfx.click();
      app.level = (Number(e.key) || 10) - 1;
      app.go('game');
    } else if (e.key === 'Enter' && document.activeElement === document.body) start();
  };
  document.addEventListener('keydown', onKey);
  const bg = h('canvas', { class: 'home-bg', 'aria-hidden': 'true' });
  root.append(
    bg,
    h('div', { class: 'home-shade' }),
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
          { class: 'progress' },
          h('span', {}, h('b', {}, `${cleared}/${LEVELS.length}`), ' FILES CLOSED'),
          h('span', {}, h('b', {}, `${starSum}/${LEVELS.length * 3}`), ' ★ EARNED'),
          h('span', { class: 'meter' }, h('i', { style: `width:${(starSum / (LEVELS.length * 3)) * 100}%` })),
        ),
        h(
          'div',
          { class: 'btn-row' },
          h('button', { class: 'btn primary', onclick: start }, firstOpen <= 0 ? 'Begin operation' : 'Resume operation'),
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
      h('aside', { class: 'dossier' }, h('div', { class: 'dtab' }, 'OPERATIONS'), h('div', { class: 'files' }, ...fileList), h('div', { class: 'dbrief' }, h('span', { class: 'note' }, 'BRIEFING'), brief)),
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
