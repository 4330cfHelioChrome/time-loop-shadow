// Tiny Web Audio sound effects (no audio files).
import { store } from './safeStorage.js';

let ctx = null;
let muted = store.get('timeloop.muted') === '1';

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur = 0.08, type = 'square', vol = 0.04, slide = 0) {
  if (muted) return;
  const a = audio();
  if (!a) return;
  const now = a.currentTime;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), now + dur);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain).connect(a.destination);
  osc.start(now);
  osc.stop(now + dur);
}
const later = (fn, ms) => setTimeout(fn, ms);

export const sfx = {
  click: () => {
    startMusic();
    tone(660, 0.05);
  },
  plate: () => tone(300, 0.08, 'triangle', 0.05),
  door: () => tone(180, 0.18, 'sawtooth', 0.03, 90),
  freeze: () => tone(900, 0.4, 'sine', 0.05, -700),
  auth: () => tone(1100, 0.07, 'sine', 0.05),
  authOk: () => [660, 880, 1320].forEach((f, i) => later(() => tone(f, 0.1, 'square', 0.05), i * 80)),
  commit: () => {
    tone(520, 0.08, 'square', 0.04);
    later(() => tone(390, 0.12, 'square', 0.04), 90);
  },
  fail: () => tone(200, 0.35, 'sawtooth', 0.06, -140),
  laser: () => [800, 400, 800, 400].forEach((f, i) => later(() => tone(f, 0.08, 'sawtooth', 0.06), i * 70)),
  win: () => [523, 659, 784, 1047].forEach((f, i) => later(() => tone(f, 0.16, 'square', 0.05), i * 120)),
  tick: () => tone(1400, 0.02, 'square', 0.015),
};
export const isMuted = () => muted;
export function setMuted(v) {
  muted = v;
  store.set('timeloop.muted', v ? '1' : '0');
}

// ---- ambient music: a low drone with a slow filter sweep and a soft clock tick (all generated)
let musicOn = store.get('timeloop.music') !== '0';
let drone = null;
export const isMusicOn = () => musicOn;
export function setMusic(v) {
  musicOn = v;
  store.set('timeloop.music', v ? '1' : '0');
  if (v) startMusic();
  else stopMusic();
}
export function startMusic() {
  if (!musicOn || drone) return;
  const a = audio();
  if (!a) return;
  const master = a.createGain();
  master.gain.value = 0;
  master.gain.linearRampToValueAtTime(0.05, a.currentTime + 3);
  const filter = a.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 260;
  filter.Q.value = 3;
  const lfo = a.createOscillator();
  const lfoGain = a.createGain();
  lfo.frequency.value = 0.07;
  lfoGain.gain.value = 120;
  lfo.connect(lfoGain).connect(filter.frequency);
  const oscs = [55, 55.4, 82.4, 110.3].map((f, i) => {
    const o = a.createOscillator();
    o.type = i < 2 ? 'sawtooth' : 'triangle';
    o.frequency.value = f;
    const g = a.createGain();
    g.gain.value = i < 2 ? 0.5 : 0.35;
    o.connect(g).connect(filter);
    o.start();
    return o;
  });
  filter.connect(master).connect(a.destination);
  lfo.start();
  // a soft clock tick every second: the loop is the whole game
  const tick = setInterval(() => {
    if (!musicOn || muted || document.hidden) return;
    tone(90, 0.06, 'sine', 0.035);
  }, 1000);
  drone = { master, oscs, lfo, tick };
}
export function stopMusic() {
  if (!drone) return;
  const a = audio();
  const d = drone;
  drone = null;
  clearInterval(d.tick);
  if (a) d.master.gain.linearRampToValueAtTime(0, a.currentTime + 0.6);
  setTimeout(() => {
    d.oscs.forEach((o) => o.stop());
    d.lfo.stop();
  }, 800);
}
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend();
  else if (drone || !musicOn) ctx.resume();
});
