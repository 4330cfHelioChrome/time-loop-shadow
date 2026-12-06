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
  click: () => tone(660, 0.05),
  plate: () => tone(300, 0.08, 'triangle', 0.05),
  door: () => tone(180, 0.18, 'sawtooth', 0.03, 90),
  freeze: () => tone(900, 0.4, 'sine', 0.05, -700),
  anchor: () => {
    tone(220, 0.1, 'square', 0.05);
    later(() => tone(330, 0.12, 'square', 0.05), 90);
  },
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
