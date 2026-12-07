import fs from 'fs';
const src = ['src/game.js','src/main.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n');
const re = /\bL\(\s*'((?:[^'\\]|\\.)*)'\s*,/g;
const ui = []; let m;
while ((m = re.exec(src))) { const k = m[1].replace(/\\'/g,"'"); if (!ui.includes(k)) ui.push(k); }
console.log(JSON.stringify(ui));
