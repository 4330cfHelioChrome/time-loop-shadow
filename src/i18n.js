// Tiny i18n: English is the source language. Korean is built in below; ja/zh/es/pt/de/fr live in src/lang/*.js
// as arrays that follow the order of src/lang/keys.js (checked by scripts/i18n-check.mjs).
import { store } from './safeStorage.js';
import KEYS from './lang/keys.js';
import ja from './lang/ja.js';
import zh from './lang/zh.js';
import es from './lang/es.js';
import pt from './lang/pt.js';
import de from './lang/de.js';
import fr from './lang/fr.js';

const KEY = 'tls-lang';
const PACKS = { ja, zh, es, pt, de, fr };
export const LANGS = [['en', 'English'], ['ko', '한국어'], ['ja', '日本語'], ['zh', '简体中文'], ['es', 'Español'], ['pt', 'Português'], ['de', 'Deutsch'], ['fr', 'Français']];
const HTML_LANG = { zh: 'zh-CN' };
const valid = (l) => LANGS.some(([c]) => c === l);

let lang = store.get(KEY) || 'en'; // English unless the player picked another language in Settings
if (!valid(lang)) lang = 'en';

export const getLang = () => lang;
export const setLang = (l) => {
  lang = valid(l) ? l : 'en';
  store.set(KEY, lang);
  document.documentElement.lang = HTML_LANG[lang] || lang;
};
document.documentElement.lang = HTML_LANG[lang] || lang;

// Chinese text is written with ASCII punctuation in the source files; use full-width marks after Chinese characters.
const FULL = { ',': '，', ':': '：', ';': '；' };
const fix = (t) => (lang === 'zh' ? t.replace(/([一-鿿”）)\d])([,:;])/g, (_, a, b) => a + FULL[b]) : t);

const maps = {};
const mapFor = (code) => {
  if (!maps[code]) {
    const m = new Map();
    KEYS.ui.forEach((k, i) => m.set(k, PACKS[code].ui[i]));
    KEYS.hints.forEach((k, i) => m.set(k, PACKS[code].hints[i]));
    maps[code] = m;
  }
  return maps[code];
};

/** L('English', '한국어') picks by the current language; other languages are looked up by the English text. */
export const L = (en, ko) => {
  if (lang === 'en') return en;
  if (lang === 'ko') return ko;
  return fix(mapFor(lang).get(en) ?? en);
};

/** Sentences with numbers in them. */
export const dyn = {
  recorded: (n) => (lang === 'en' ? `Shadow ${n} recorded. It will repeat everything you just did.` : lang === 'ko' ? `그림자 ${n} 기록됨. 방금 한 행동을 그대로 반복한다.` : fix(PACKS[lang].dyn.recorded(n))),
  used: (n, par, loop) =>
    lang === 'en'
      ? `${n} shadow${n === 1 ? '' : 's'} used (par ${par}) in ${loop} loop${loop === 1 ? '' : 's'}.`
      : lang === 'ko'
        ? `그림자 ${n}개 사용 (기준 ${par}개), ${loop}번째 루프.`
        : fix(PACKS[lang].dyn.used(n, par, loop)),
  retry: (par, best) =>
    lang === 'en'
      ? `Try again with ${par} shadow${par === 1 ? '' : 's'} or fewer for 3 stars. Best: ${best}★`
      : lang === 'ko'
        ? `별 3개는 그림자 ${par}개 이하. 최고 기록: ${best}★`
        : fix(PACKS[lang].dyn.retry(par, best)),
};

const ADJ = {
  COLD: '차가운', SILENT: '고요한', GILDED: '금빛', HOLLOW: '텅 빈', PAPER: '종이', VELVET: '벨벳', IRON: '강철', MIDNIGHT: '자정의', BROKEN: '부서진', QUIET: '조용한',
  CRIMSON: '진홍빛', GLASS: '유리', FADED: '빛바랜', LONELY: '외딴', SECOND: '두 번째', LAST: '마지막', HIDDEN: '숨겨진', BLUE: '푸른', SMOKY: '연기 낀', RAINY: '비 오는',
  NARROW: '좁은', EMPTY: '빈', WINDING: '구불구불한', DISTANT: '먼', BITTER: '매서운', SLOW: '더딘', PALE: '창백한', STOLEN: '빼앗긴', FALSE: '가짜', NIGHT: '야간',
};
const NOUN = {
  ARCHIVE: '기록 보관소', LEDGER: '장부실', GALLERY: '화랑', VAULT: '금고', LOBBY: '로비', STAIRWELL: '계단실', CELLAR: '지하 저장고', ATRIUM: '아트리움', LIBRARY: '도서관', OFFICE: '사무실',
  BALCONY: '발코니', CORRIDOR: '복도', SAFE: '금고실', ROOFTOP: '옥상', PARLOR: '응접실', CLOAKROOM: '휴대품 보관소', WAREHOUSE: '창고', ELEVATOR: '엘리베이터', COURTYARD: '안뜰', STUDY: '서재',
  BANK: '은행', HOTEL: '호텔', MUSEUM: '박물관', LAB: '연구소', DEPOT: '집하장', CASINO: '카지노', TUNNEL: '터널', THEATER: '극장', EMBASSY: '대사관', PENTHOUSE: '펜트하우스',
};
const NAMES = {
  'FIRST SHADOW': '첫 번째 그림자', 'BLIND SPOT': '사각지대', 'THREE IS A CROWD': '셋은 많다', RELAY: '이어달리기', BLINK: '깜빡임', SIMULTANEOUS: '동시 작동', 'NIGHT SHIFT': '야간 근무',
  CROSSFIRE: '십자포화', 'DOUBLE EXPOSURE': '이중 노출', 'GRAND HEIST': '대규모 강탈', TAILWIND: '순풍', SWITCHBACK: '지그재그', 'LASER ALLEY': '레이저 골목', 'THE LONG BLINK': '긴 깜빡임',
  'TWO SENTRIES': '두 명의 보초', 'CROSSED WIRES': '엇갈린 선', ELEVATOR: '엘리베이터', 'DROP SHAFT': '낙하 통로', 'PICKET FENCE': '말뚝 울타리', 'SAFE PASSAGE': '안전 통로', CATWALK: '캣워크',
  'QUIET WING': '조용한 별관', 'SPLIT SECOND': '찰나', FLOORS: '층층이', 'TRIPLE LOCK': '삼중 잠금', 'HIGH BEAMS': '상향등', 'DEEP COVER': '위장 잠입', 'BLACK SITE': '비밀 시설',
  'GRAND CENTRAL': '중앙 홀', 'THE LAST LOOP': '마지막 루프',
};
const SPACE_KEY = { es: 'ESPACIO', pt: 'ESPAÇO', de: 'LEERTASTE', fr: 'ESPACE' };
const upper = (t) => (lang === 'ja' || lang === 'zh' ? t : t.toLocaleUpperCase(lang));
const GENDER = { m: 0, f: 1, n: 2 };
const pick = (form, g) => {
  const parts = form.split('/');
  return parts.length === 1 ? parts[0] : parts[GENDER[g] ?? 0] || parts[0];
};
function compose(a, n) {
  const pack = PACKS[lang];
  const adj = pack.adj[KEYS.adj.indexOf(a)];
  const [noun, g] = pack.noun[KEYS.noun.indexOf(n)].split('|');
  if (lang === 'ja' || lang === 'zh') return adj + noun;
  if (lang === 'de') return adj.endsWith('-') ? adj.slice(0, -1) + noun.charAt(0).toLowerCase() + noun.slice(1) : `${pick(adj, g)} ${noun}`;
  const before = adj.startsWith('<');
  const form = pick(before ? adj.slice(1) : adj, g);
  return before ? `${form} ${noun}` : `${noun} ${form}`;
}
export function levelName(name) {
  if (lang === 'en') return name;
  if (lang !== 'ko') {
    const i = KEYS.names.indexOf(name);
    if (i >= 0) return upper(PACKS[lang].names[i]);
    const [a, ...rest] = name.split(' ');
    const n = rest.join(' ');
    return KEYS.adj.includes(a) && KEYS.noun.includes(n) ? upper(compose(a, n)) : name;
  }
  if (NAMES[name]) return NAMES[name];
  const [a, ...rest] = name.split(' ');
  const n = rest.join(' ');
  return ADJ[a] && NOUN[n] ? `${ADJ[a]} ${NOUN[n]}` : name;
}

const HINTS = {
  'A door needs a pressure plate held down. Step on the plate, press F to commit the loop: a shadow will repeat your moves. Then walk to the exit.':
    '문은 압력판을 누르고 있어야 열린다. 판 위에 서서 F로 루프를 확정하면 그림자가 네 움직임을 반복한다. 그다음 출구로 가라.',
  'The sentry sweeps the room. Press Q to use the TIME DISTORTER: guards are blind for 3 seconds (once per loop). Time it, then run.':
    '보초가 방을 훑는다. Q로 시간 교란기를 쓰면 경비가 3초간 눈이 먼다(루프당 1회). 타이밍을 잡고 달려라.',
  'Two doors in a row, one plate each. You can only stand on one plate: let your shadows hold the others. Shadows stay where your run ended.':
    '문 두 개가 연달아 있고 판이 하나씩 있다. 한 판에만 설 수 있으니 나머지는 그림자가 누르게 하라. 그림자는 달리기가 끝난 자리에 남는다.',
  'Door B can only be opened from behind door A. Send a shadow to plate a first; a second shadow can then follow it through to plate b. Order matters: shadows repeat your runs in the order you recorded them.':
    '문 B는 문 A 뒤에서만 열 수 있다. 먼저 그림자를 판 a로 보내라. 두 번째 그림자가 뒤따라 판 b로 간다. 순서가 중요하다. 그림자는 기록한 순서대로 움직인다.',
  'Lasers blink in opposite phases. Touching one wipes ALL your shadows. Cross each laser line only while it is dark, and remember your shadows must cross it too.':
    '레이저는 서로 반대 주기로 깜빡인다. 닿으면 그림자가 전부 사라진다. 꺼져 있을 때만 건너라. 그림자도 같은 시점에 건너야 한다.',
  'The vault door opens only if ALL three auth points are pressed (SPACE) within 1 second. You are one person: be your own accomplice. Mind the sentry behind the door.':
    '금고 문은 인증 단말기 3개를 1초 안에 모두 눌러야(SPACE) 열린다. 혼자이니 스스로 공범이 되어라. 문 뒤 보초를 조심하라.',
  'A patrolling guard walks the vault wing. Shadows repeat your timing exactly, so a route that is safe for you is safe for them too. Plate b opens the closet door B.':
    '순찰 경비가 금고동을 걷는다. 그림자는 타이밍을 그대로 반복하니 네게 안전한 경로는 그림자에게도 안전하다. 판 b는 벽장 문 B를 연다.',
  'Two plates behind the laser curtain, two doors in front of the exit. Each shadow must cross both lasers while they are dark, and the shadow on plate b has to be there before you reach door B.':
    '레이저 장막 뒤에 판 두 개, 출구 앞에 문 두 개. 그림자마다 두 레이저를 꺼진 때 건너야 하고, 판 b의 그림자는 네가 문 B에 닿기 전에 도착해야 한다.',
  'The hall is too long to cross in one 3 second blackout. Every agent has its own Time Distorter, and a new blackout restarts the 3 s: trigger yours, and let a shadow trigger another just before yours ends.':
    '복도가 너무 길어 3초 암전 한 번으로 못 건넌다. 요원마다 시간 교란기가 있고 새 암전은 3초를 다시 시작한다. 네 것을 쓰고, 끝나기 직전에 그림자가 다음 것을 쓰게 하라.',
  'The vault door X needs both terminals pressed (SPACE) within 1 second. One terminal is in the entry hall, the other behind a door and the laser curtain. Plan the whole relay.':
    '금고 문 X는 단말기 둘을 1초 안에 눌러야(SPACE) 열린다. 하나는 입구 홀에, 다른 하나는 문과 레이저 장막 뒤에 있다. 전체 릴레이를 계획하라.',
  'Three doors, three plates, and each plate sits behind the door before it. Record the shadows in order: a, then b, then c.':
    '문 셋, 판 셋. 각 판은 앞 문 뒤에 있다. 그림자를 a, b, c 순서로 기록하라.',
  'The building doubles back on itself: down through A, along to B, back through C. Each floor needs a shadow on its plate before the next one opens.':
    '건물이 꺾여 되돌아간다. A를 지나 내려가고 B까지 가서 C로 돌아온다. 다음 층이 열리려면 각 층 판에 그림자가 있어야 한다.',
  'Plate a is behind the laser curtain, plate b behind plate a. Every shadow must cross the beams in a dark moment, so repeat your crossing exactly.':
    '판 a는 레이저 장막 뒤, 판 b는 판 a 뒤에 있다. 그림자마다 빔이 꺼진 순간에 건너야 하니 같은 방식으로 건너라.',
  'Four laser curtains in a row. Wait between them: the beams are only dark one phase at a time, and your shadow needs the same crossing.':
    '레이저 장막 네 개가 줄지어 있다. 사이에서 기다려라. 빔은 한 번에 한 주기만 꺼지고, 그림자도 같은 방식으로 건너야 한다.',
  'Three vault doors with a laser curtain between each. Mind the order: a shadow can only reach the next plate once the previous door is held open.':
    '금고 문 셋 사이마다 레이저 장막이 있다. 순서를 지켜라. 앞 문이 열려 있어야 그림자가 다음 판에 닿는다.',
  'Three terminals, one vault door X: all must be pressed (SPACE) within a second. One is in the hall, one behind door A, one behind the lasers. Everybody presses at the same moment.':
    '단말기 셋, 금고 문 X 하나. 1초 안에 모두 눌러야(SPACE) 한다. 하나는 홀, 하나는 문 A 뒤, 하나는 레이저 뒤에 있다. 모두 같은 순간에 눌러라.',
  'Two terminals on opposite sides of a laser curtain, pressed within one second of each other. Plan the arrival times, not just the routes.':
    '레이저 장막 양쪽에 단말기가 하나씩 있고, 1초 안에 눌러야 한다. 경로뿐 아니라 도착 시간을 계획하라.',
  'Two guards patrol the hall in opposite directions. A shadow repeats your timing, so find a gap that is safe for it, then another for you.':
    '경비 둘이 홀을 반대 방향으로 순찰한다. 그림자는 네 타이밍을 반복하니 그림자용 틈을 찾고, 그다음 네 틈을 찾아라.',
  'Door C is in the first room but its plate (c) is far away in the second. Plate b is locked in the alcove and opens the exit door B.':
    '문 C는 첫 방에 있지만 판 c는 둘째 방 멀리 있다. 판 b는 벽감에 갇혀 있고 출구 문 B를 연다.',
  'Two sentries watch a long snake of corridors. One blackout lasts 3 s but the route takes far longer. A new blackout restarts the clock: chain every agent you have.':
    '보초 둘이 긴 복도를 지킨다. 암전은 3초뿐인데 경로는 훨씬 길다. 새 암전은 시간을 다시 시작한다. 모든 요원을 이어서 써라.',
  'Three floors, three terminals, one vault door X in the floor. Plate a (top floor, far end) holds door A for the others.':
    '세 층, 단말기 셋, 바닥의 금고 문 X 하나. 판 a(맨 위층 끝)가 다른 이들을 위해 문 A를 붙잡는다.',
  'Three guards share the long hall. Look for the moment all three are facing away; shadows repeat the same gap.':
    '경비 셋이 긴 홀을 나눠 맡는다. 셋 다 등을 돌린 순간을 찾아라. 그림자도 같은 틈을 반복한다.',
  'Down through A, across the beam on the middle floor, down through B. The shadow on plate b has to cross the beam in the dark too.':
    'A로 내려가 중간층 빔을 건너고 B로 내려간다. 판 b의 그림자도 빔이 꺼진 때 건너야 한다.',
  'The beams are only two tiles apart: you have well under a second between them. Shadows repeat the whole crossing, so aim for a clean rhythm.':
    '빔 간격이 두 칸뿐이라 그 사이 시간이 1초도 안 된다. 그림자가 전체 횡단을 반복하니 깔끔한 리듬을 노려라.',
  'A laser curtain, then a patrolled hall. The gaps you need are the ones the shadows will repeat.':
    '레이저 장막, 그리고 순찰 홀. 네게 필요한 틈은 그림자가 반복할 틈이기도 하다.',
  'Five floors, four doors. The last door is another A: the plate you left on the first floor still holds it open.':
    '다섯 층, 문 넷. 마지막 문도 A다. 1층에 둔 판이 계속 열어 둔다.',
  'Four shadows, the maximum: two hold plates, two press terminals, and you press the last one. Every press has to land inside the same second.':
    '최대치인 그림자 넷. 둘은 판을 누르고 둘은 단말기를 누르며 마지막은 네가 누른다. 모든 입력이 같은 1초 안에 들어가야 한다.',
  'Beams first, then a guard patrolling the vault hall. Two crossings of the beams, two crossings of the hall: all of them have to be perfectly timed.':
    '먼저 빔, 그다음 금고 홀을 도는 경비. 빔 두 번, 홀 두 번 건너야 하고 모두 정확해야 한다.',
  'Terminals on both sides of the beams and a vault door that wants all three at once. Cross the curtain with every shadow and press together.':
    '빔 양쪽에 단말기가 있고 금고 문은 셋을 동시에 원한다. 그림자와 함께 장막을 건너 같이 눌러라.',
  'Every gadget at once: plates, beams, a patrolled hall and two terminals for the vault. Take your time. You have all 30 seconds and four shadows.':
    '모든 장치가 한꺼번에. 판, 빔, 순찰 홀, 금고용 단말기 둘. 서두르지 마라. 30초 전부와 그림자 넷이 있다.',
  'Every gadget at once: plates, beams, a patrolled hall and two terminals for the vault. Take your time: you have all 30 seconds and three shadows.':
    '모든 장치가 한꺼번에. 판, 빔, 순찰 홀, 금고용 단말기 둘. 서두르지 마라. 30초 전부와 그림자 셋이 있다.',
  'Every gadget at once: plates, beams, a patrolled hall and two terminals for the vault door. Take your time: you have all 30 seconds and three shadows.':
    '모든 장치가 한꺼번에. 판, 빔, 순찰 홀, 금고 문용 단말기 둘. 서두르지 마라. 30초 전부와 그림자 셋이 있다.',
  'Plates open the doors, but a plate can sit behind another door: record the shadows in the right order.': '판이 문을 열지만 판이 다른 문 뒤에 있을 수 있다. 그림자를 올바른 순서로 기록하라.',
  'Cross laser curtains only while they are dark, and repeat the same crossing with every shadow.': '레이저 장막은 꺼져 있을 때만 건너고, 그림자마다 같은 방식으로 건너라.',
  'Patrolling guards see shadows too: find a gap that is safe for each run.': '순찰 경비는 그림자도 본다. 매 달리기마다 안전한 틈을 찾아라.',
  'The vault door needs every terminal pressed (SPACE) within the same second.': '금고 문은 모든 단말기를 같은 1초 안에 눌러야(SPACE) 열린다.',
  'Find the way out.': '출구를 찾아라.',
};
export function levelHint(text, touch = false) {
  if (lang === 'en') return text;
  let out = text;
  if (lang === 'ko') {
    if (HINTS[text]) return HINTS[text];
    Object.keys(HINTS).forEach((k) => {
      if (out.includes(k)) out = out.replace(k, HINTS[k]);
    });
    return out;
  }
  const m = mapFor(lang);
  KEYS.hints.forEach((k) => {
    if (out.includes(k)) out = out.replace(k, m.get(k));
  });
  const tk = PACKS[lang].tk;
  out = out.replace(/\{(F|Q|SPACE)\}/g, (_, key) => (touch ? tk[key] : key === 'SPACE' ? SPACE_KEY[lang] || 'SPACE' : key));
  return fix(out);
}

const OVER = {
  'the timeline is wiped, all shadows are lost': '타임라인이 지워져 그림자를 모두 잃었다',
  'a shadow was blocked by a barrier': '그림자가 장벽에 막혔다',
  'a guard spotted a shadow': '경비가 그림자를 발견했다',
  'a guard saw you': '경비가 너를 봤다',
};
export const overSub = (sub) => {
  if (lang === 'ko') return OVER[sub] || sub;
  const i = KEYS.over.indexOf(sub);
  return lang !== 'en' && i >= 0 ? fix(PACKS[lang].over[i]) : sub;
};
