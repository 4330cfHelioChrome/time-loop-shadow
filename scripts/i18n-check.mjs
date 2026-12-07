// Checks every src/lang/<code>.js against keys.js: array lengths, numbers, key tokens, edge whitespace.
import fs from 'fs';
import keys from '../src/lang/keys.js';

const args = process.argv.slice(2);
const codes = args.length ? args : fs.readdirSync('src/lang').filter((f) => !['keys.js', 'index.js'].includes(f)).map((f) => f.replace('.js', ''));
const digits = (s) => s.match(/\d+/g) || [];
let bad = 0;
const fail = (...a) => { console.log(...a); bad++; };

for (const c of codes) {
  const d = (await import(`../src/lang/${c}.js`)).default;
  for (const k of ['ui', 'adj', 'noun', 'names', 'hints', 'over']) {
    if (d[k].length !== keys[k].length) { fail(c, k, 'LENGTH', d[k].length, keys[k].length); continue; }
    if (k !== 'ui' && k !== 'hints') continue;
    d[k].forEach((t, i) => {
      const en = keys[k][i];
      if (!digits(en).every((n) => digits(t).includes(n))) fail(c, k, i, 'DIGITS', en.slice(0, 50), '=>', t.slice(0, 60));
      if (/^\s/.test(en) !== /^\s/.test(t)) fail(c, k, i, 'LEADSPACE', JSON.stringify(t.slice(0, 12)));
      if (/\s$/.test(en) !== /\s$/.test(t)) fail(c, k, i, 'TRAILSPACE', JSON.stringify(t));
      if (k === 'hints') {
        const want = (en.match(/\(SPACE\)/g) || []).length + (/press [FQ]/i.test(en) ? 1 : 0);
        const got = (t.match(/\{\w+\}/g) || []).length;
        if (want !== got) fail(c, 'hints', i, 'TOKENS want', want, 'got', got);
      }
    });
  }
}
console.log(bad ? `PROBLEMS ${bad}` : 'OK');
