import './style.css';
import { clear, h } from './dom.js';
import { LEVELS } from './levels.js';
import { mountGame } from './game.js';
import { startTitleScene } from './titleScene.js';
import { isMuted, isMusicOn, setMuted, setMusic, sfx, startMusic } from './audio.js';
import { loadProgress, resetProgress } from './storage.js';
import { L, LANGS, getLang, levelHint, levelName, setLang } from './i18n.js';

const root = document.getElementById('app');

function mountTitle(root, app) {
  const progress = loadProgress();
  const firstOpen = LEVELS.findIndex((l) => !progress.stars[l.id]);
  const soundBtn = h('button', {
    class: 'btn small',
    onclick: () => {
      setMuted(!isMuted());
      soundBtn.textContent = soundLabel();
      sfx.click();
    },
  });
  const soundLabel = () => (isMuted() ? L('SOUND: OFF', '소리: 끔') : L('SOUND: ON', '소리: 켬'));
  soundBtn.textContent = soundLabel();

  const musicBtn = h('button', {
    class: 'btn small',
    onclick: () => {
      setMusic(!isMusicOn());
      musicBtn.textContent = musicLabel();
      sfx.click();
    },
  });
  const musicLabel = () => (isMusicOn() ? L('MUSIC: ON', '음악: 켬') : L('MUSIC: OFF', '음악: 끔'));
  musicBtn.textContent = musicLabel();

  const openHelp = () => {
    sfx.click();
    const close = () => panel.remove();
    const row = (k, d) => h('div', { class: 'hrow' }, h('b', {}, k), h('span', {}, d));
    const pageA = h('div', { class: 'hpage' },
      h('p', { class: 'hline' }, L('Every 30 second loop you commit becomes a SHADOW that repeats your moves. Up to 4 shadows. Reach the green EXIT.', '확정한 30초 루프는 네 움직임을 반복하는 그림자가 된다. 그림자는 최대 4개. 초록 EXIT에 도달하라.')),
      row(L('Plates', '압력판'), L('Hold a plate to keep the door of the same letter open. A shadow can stand on it for you.', '같은 글자의 문은 판을 누르는 동안 열려 있다. 그림자가 대신 서 있을 수 있다.')),
      row(L('Lasers', '레이저'), L('Beams blink in opposite phases. Touching one wipes ALL shadows. Cross only while dark.', '빔은 서로 반대 주기로 깜빡인다. 닿으면 그림자를 모두 잃는다. 꺼졌을 때만 건너라.')),
      row(L('Guards', '경비'), L('If a guard sees a shadow it is a PARADOX and the run fails. Plan gaps for every shadow.', '경비가 그림자를 보면 패러독스로 그 달리기가 실패한다. 모든 그림자의 틈을 계획하라.')),
      row(L('Terminals', '단말기'), L('Vault doors (X) open only when ALL terminals are pressed within 1 second.', '금고 문(X)은 모든 단말기를 1초 안에 눌러야 열린다.')),
      row(L('Distorter', '교란기'), L('Blinds guards for 3 s, once per loop per agent. Shadows can trigger theirs too.', '경비를 3초간 눈멀게 한다. 요원당 루프마다 1회, 그림자도 쓸 수 있다.')),
    );
    const pageB = h('div', { class: 'hpage off' },
      h('div', { class: 'hsep' }, L('CONTROLS', '조작')),
      row(L('Keyboard', '키보드'), L('WASD / arrows move · SPACE press terminal · Q distorter · F commit · R restart · ESC menu', 'WASD / 방향키 이동 · SPACE 단말기 · Q 교란기 · F 확정 · R 다시 · ESC 메뉴')),
      row(L('Touch', '터치'), L('Left stick moves. USE, BLIND and COMMIT buttons on the right. Rotate the phone for a bigger map.', '왼쪽 스틱으로 이동. 오른쪽 사용·교란·확정 버튼. 폰을 가로로 돌리면 맵이 커진다.')),
      row(L('Stars', '별'), L('3 stars: clear with no more shadows than the level\'s par.', '별 3개: 그림자를 기준 수 이하로 사용해 클리어.')),
    );
    const tabA = h('button', { class: 'btn small on', type: 'button', onclick: () => pick(true) }, L('RULES', '규칙'));
    const tabB = h('button', { class: 'btn small', type: 'button', onclick: () => pick(false) }, L('CONTROLS', '조작'));
    const pick = (a) => {
      pageA.classList.toggle('off', !a);
      pageB.classList.toggle('off', a);
      tabA.classList.toggle('on', a);
      tabB.classList.toggle('on', !a);
    };
    const panel = h(
      'div',
      { class: 'settings-back', onclick: (e) => e.target === panel && close() },
      h(
        'div',
        { class: 'settings help' },
        h('div', { class: 'dtab' }, L('HOW TO PLAY', '플레이 방법')),
        h('div', { class: 'htabs' }, tabA, tabB),
        pageA,
        pageB,
        h('div', { class: 'btn-row' }, h('button', { class: 'btn primary', onclick: close }, L('Close', '닫기'))),
      ),
    );
    root.append(panel);
  };

  const openSettings = () => {
    sfx.click();
    const lang = (code, label) =>
      h('button', { class: `btn small${getLang() === code ? ' on' : ''}`, onclick: () => { setLang(code); sfx.click(); app.go('title'); } }, label);
    const close = () => panel.remove();
    const panel = h(
      'div',
      { class: 'settings-back', onclick: (e) => e.target === panel && close() },
      h(
        'div',
        { class: 'settings' },
        h('div', { class: 'dtab' }, L('SETTINGS', '설정')),
        h('div', { class: 'srow' }, h('span', {}, L('LANGUAGE', '언어')), h('div', { class: 'sopts' }, ...LANGS.map(([c, n]) => lang(c, n)))),
        h('div', { class: 'srow' }, h('span', {}, L('SOUND', '소리')), h('div', { class: 'sopts' }, soundBtn, musicBtn)),
        h(
          'div',
          { class: 'srow' },
          h('span', {}, L('RECORDS', '기록')),
          h('div', { class: 'sopts' }, h('button', { class: 'btn small', onclick: (e) => { if (e.currentTarget.dataset.armed) { resetProgress(); app.go('title'); } else { e.currentTarget.dataset.armed = '1'; e.currentTarget.textContent = L('CLICK AGAIN TO CONFIRM', '한 번 더 눌러 확인'); } } }, L('WIPE RECORDS', '기록 삭제'))),
        ),
        h('div', { class: 'btn-row' }, h('button', { class: 'btn primary', onclick: close }, L('Close', '닫기'))),
      ),
    );
    root.append(panel);
  };

  const CHAPTERS = {
    1: L('CH.1  TRAINING', '1장  훈련'), 11: L('CH.2  FIELD WORK', '2장  현장 작전'), 21: L('CH.3  DEEP INFILTRATION', '3장  심층 침투'), 31: L('CH.4  STAKEOUT', '4장  잠복'), 41: L('CH.5  BLACK MARKET', '5장  암시장'),
    51: L('CH.6  DEAD LETTER', '6장  사서함'), 61: L('CH.7  IRON CURTAIN', '7장  철의 장막'), 71: L('CH.8  SILENT PARTNER', '8장  침묵의 동료'), 81: L('CH.9  FINAL ACT', '9장  마지막 막'), 91: L('CH.10  ENDGAME', '10장  종반전'),
    101: L('CH.11  SLEEPER CELL', '11장  잠복 요원'), 111: L('CH.12  ASHES', '12장  잿더미'), 121: L('CH.13  THE LONG NIGHT', '13장  긴 밤'),
    131: L('CH.14  COLD WAR', '14장  냉전'), 141: L('CH.15  DOUBLE AGENT', '15장  이중 첩자'), 151: L('CH.16  BLACKOUT', '16장  정전'), 161: L('CH.17  VANISHING POINT', '17장  소실점'), 171: L('CH.18  PARADOX', '18장  패러독스'), 181: L('CH.19  LAST WITNESS', '19장  마지막 목격자'), 191: L('CH.20  ZERO HOUR', '20장  영시'),
  };
  const rows = LEVELS.map((l, i) => {
    const s = progress.stars[l.id] || 0;
    const tags = [l.equip.distorter ? L('DISTORTER', '교란기') : '', Object.keys(parseTags(l)).join(' ')]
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
      h('span', { class: 'fno' }, `${L('FILE', '파일')} ${String(l.id).padStart(2, '0')}`),
      h('span', { class: 'fname' }, levelName(l.name)),
      h('span', { class: 'ftag' }, tags || L('plates / doors', '판 / 문')),
      s ? h('span', { class: 'stamp' }, `${L('CLEARED', '완료')} ${'★'.repeat(s)}`) : h('span', { class: 'redact' }),
    );
  });
  // chapters fold on phones: only the chapter you are playing is open
  const phone = window.matchMedia('(max-width: 820px)').matches;
  const fileList = [];
  let chap = null;
  LEVELS.forEach((l, i) => {
    if (CHAPTERS[l.id]) {
      const body = h('div', { class: 'chap-body' });
      const head = h('button', { class: 'chapter', type: 'button', 'aria-expanded': 'true' });
      const sec = h('section', { class: 'chap open' }, head, body);
      chap = { sec, body, head, title: CHAPTERS[l.id], ids: [] };
      const sync = () => {
        const done = chap2done(sec);
        head.textContent = `${sec.classList.contains('open') ? '▾' : '▸'} ${sec.dataset.title}  ${done}`;
        head.setAttribute('aria-expanded', String(sec.classList.contains('open')));
      };
      sec.dataset.title = CHAPTERS[l.id];
      head.addEventListener('click', () => {
        sec.classList.toggle('open');
        sync();
      });
      sec.sync = sync;
      fileList.push(sec);
    }
    chap.body.append(rows[i]);
    chap.ids.push(l.id);
    chap.sec.dataset.ids = chap.ids.join(',');
  });
  function chap2done(sec) {
    const ids = (sec.dataset.ids || '').split(',').map(Number);
    return `${ids.filter((id) => progress.stars[id]).length}/${ids.length}`;
  }
  const currentId = LEVELS[firstOpen < 0 ? 0 : firstOpen].id;
  fileList.forEach((sec) => {
    const ids = sec.dataset.ids.split(',').map(Number);
    if (phone && !ids.includes(currentId)) sec.classList.remove('open');
    sec.sync();
  });

  const cleared = LEVELS.filter((l) => progress.stars[l.id]).length;
  const starSum = LEVELS.reduce((n, l) => n + (progress.stars[l.id] || 0), 0);
  const brief = h('p', { class: 'brief' }, L('Hover a file to read the briefing. Keys 1-9 and 0 open a file, Enter continues.', '파일에 마우스를 올리면 브리핑이 보인다. 1-9, 0 키로 파일을 열고 Enter로 이어 한다.'));
  rows.forEach((row, i) => {
    row.style.setProperty('--i', Math.min(i, 8));
    const show = () => (brief.textContent = levelHint(LEVELS[i].hint));
    row.addEventListener('mouseenter', show);
    row.addEventListener('focus', show);
  });
  const start = () => {
    sfx.click();
    startMusic();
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
        h('div', { class: 'kicker' }, L('CASE Nº 0630 // 30-SECOND LOOP', '사건 Nº 0630 // 30초 루프')),
        h('h1', { class: 'home-title' }, h('span', {}, 'TIME'), h('span', {}, 'LOOP'), h('span', { class: 'red' }, 'SHADOW')),
        h(
          'p',
          { class: 'pitch' },
          L('Every run you commit becomes a shadow that repeats your moves. Hold plates, press buttons together, slip past the light with your own past selves. If a shadow is seen, the timeline collapses.', '확정한 달리기는 네 움직임을 반복하는 그림자가 된다. 판을 누르고, 버튼을 함께 누르고, 과거의 너와 함께 빛을 피하라. 그림자가 들키면 타임라인이 무너진다.'),
        ),
        h(
          'div',
          { class: 'progress' },
          h('span', {}, h('b', {}, `${cleared}/${LEVELS.length}`), L(' FILES CLOSED', ' 파일 완료')),
          h('span', {}, h('b', {}, `${starSum}/${LEVELS.length * 3}`), L(' ★ EARNED', ' ★ 획득')),
          h('span', { class: 'meter' }, h('i', { style: `width:${(starSum / (LEVELS.length * 3)) * 100}%` })),
        ),
        h(
          'div',
          { class: 'btn-row' },
          h('button', { class: 'btn primary', onclick: start }, firstOpen <= 0 ? L('Begin operation', '작전 개시') : L('Resume operation', '작전 재개')),
          h('button', { class: 'btn small', onclick: openHelp }, L('HOW TO PLAY', '플레이 방법')),
          h('button', { class: 'btn small', onclick: openSettings }, L('SETTINGS', '설정')),
        ),
      ),
      h('aside', { class: 'dossier' }, h('div', { class: 'dtab' }, L('OPERATIONS', '작전 목록')), h('div', { class: 'files' }, ...fileList), h('div', { class: 'dbrief' }, h('span', { class: 'note' }, L('BRIEFING', '브리핑')), brief)),
    ),
  );
  startTitleScene(bg);
}

// short tags for the level cards
function parseTags(l) {
  const tags = {};
  const joined = l.map.join('');
  if (/[lm]/.test(joined)) tags[L('LASERS', '레이저')] = 1;
  if (/x/.test(joined)) tags[L('AUTH', '인증')] = 1;
  if (l.guards.length) tags[L('GUARD', '경비')] = 1;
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
