// Progress (best stars per level) kept in the browser.
import { store } from './safeStorage.js';

const KEY = 'timeloop.progress.v1';

export function loadProgress() {
  try {
    const p = JSON.parse(store.get(KEY) || '{}');
    return { stars: p.stars || {} };
  } catch {
    return { stars: {} };
  }
}

export function saveStars(levelId, stars) {
  const p = loadProgress();
  p.stars[levelId] = Math.max(p.stars[levelId] || 0, stars);
  store.set(KEY, JSON.stringify(p));
}

export function resetProgress() {
  store.remove(KEY);
}
