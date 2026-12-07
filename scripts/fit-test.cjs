const { chromium, devices } = require('playwright');
const VIEWS = [
  ['d1280x720', 1280, 720, false], ['d1280x600', 1280, 600, false], ['d960x540', 960, 540, false], ['d1024x640', 1024, 640, false],
  ['d1366x768', 1366, 768, false], ['d1920x1080', 1920, 1080, false], ['d800x600', 800, 600, false],
  ['m390x844', 390, 844, true], ['m360x640', 360, 640, true], ['m320x568', 320, 568, true], ['m412x915', 412, 915, true],
  ['L844x390', 844, 390, true], ['L667x375', 667, 375, true], ['L740x360', 740, 360, true], ['L915x412', 915, 412, true],
];
const only = process.argv[2];
const hold = async (p, k, ms) => { await p.keyboard.down(k); await p.waitForTimeout(ms); await p.keyboard.up(k); };
const open = async (p, n) => {
  await p.goto('http://localhost:4175/'); await p.waitForTimeout(500);
  await p.evaluate((i) => { document.querySelectorAll('button.chapter').forEach((c) => c.parentElement.classList.contains('open') || c.click()); document.querySelectorAll('.file')[i].click(); }, n);
  await p.waitForTimeout(500);
};
// how far the page / overlay extends outside the viewport
const page = (p) => p.evaluate(() => ({ over: document.documentElement.scrollHeight - innerHeight, overW: document.documentElement.scrollWidth - innerWidth }));
const overlay = (p, sel) => p.evaluate((s) => {
  const e = document.querySelector(s); if (!e) return { missing: true };
  const r = e.getBoundingClientRect();
  const kids = [...e.querySelectorAll('button, .btn')].map((k) => k.getBoundingClientRect());
  const maxB = Math.max(r.bottom, ...kids.map((k) => k.bottom));
  return { top: Math.round(r.top), bottom: Math.round(maxB), inner: e.scrollHeight - e.clientHeight, vh: innerHeight, over: Math.round(Math.max(0, maxB - innerHeight, -r.top)) };
}, sel);
(async () => {
  const b = await chromium.launch();
  const bad = [];
  for (const [name, w, h, touch] of VIEWS) {
    if (only && !name.startsWith(only)) continue;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
    await ctx.addInitScript((c) => localStorage.setItem('tls-lang', c), process.env.LANGC || 'en'); const p = await ctx.newPage();
    const res = {};
    await open(p, 63); res.brief = await page(p);
    const startBtn = await p.evaluate(() => { const s = [...document.querySelectorAll('button')].find((x) => /^start|^시작/i.test(x.textContent.trim())); if (!s) return null; const r = s.getBoundingClientRect(); return Math.round(r.bottom - innerHeight); });
    res.startBelow = startBtn;
    await p.keyboard.press('Enter'); await p.waitForTimeout(500); res.play = await page(p);
    // clear level 1 for the win overlay + pause
    await open(p, 0); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    await hold(p, 'KeyD', 230); await hold(p, 'KeyS', 1400); await p.keyboard.press('KeyF'); await p.waitForTimeout(1200);
    res.pause = await page(p);
    await hold(p, 'KeyS', 700); await hold(p, 'KeyD', 4200); await p.waitForTimeout(900);
    res.win = await overlay(p, '.win');
    if (res.win.missing || res.win.bottom === 0) res.win = { missing: true };
    // settings + help from the menu
    await p.goto('http://localhost:4175/'); await p.waitForTimeout(500);
    await p.locator('.home .btn-row .btn.small').nth(1).click().catch(() => {}); await p.waitForTimeout(300);
    res.settings = await overlay(p, '.settings');
    await p.locator('.settings .btn.primary').first().click().catch(() => {});
    await p.locator('.home .btn-row .btn.small').nth(0).click().catch(() => {}); await p.waitForTimeout(300);
    res.help = await overlay(p, '.settings');
    const flags = [];
    for (const k of ['brief', 'play', 'pause']) if (res[k].over > 1) flags.push(`${k}:+${res[k].over}`);
    if (res.startBelow > 0) flags.push(`start:+${res.startBelow}`);
    for (const k of ['win', 'settings', 'help']) { const r = res[k]; if (r.missing) flags.push(`${k}:missing`); else if (r.over > 1 || r.inner > 1) flags.push(`${k}:over${r.over}/inner${r.inner}`); }
    for (const k of ['brief', 'play', 'pause']) if (res[k].overW > 0) flags.push(`${k}:W+${res[k].overW}`);
    console.log(name.padEnd(11), flags.length ? 'CUT ' + flags.join(' ') : 'ok', JSON.stringify({ win: res.win.bottom, set: res.settings.bottom, help: res.help.bottom }));
    await ctx.close();
  }
  await b.close();
})();
