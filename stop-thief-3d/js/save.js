// ---------- Remembering progress ----------
// One small JSON blob in this browser. If storage is blocked the game still plays.
const KEY = 'stop-thief-3d-v1';
const fresh = () => ({
  stars: {},
  best: 0,
  donuts: 0,
  caught: 0,
  gear: {},
  officer: 'bobby',
  seen: {},
  settings: { sound: true, music: true, level: 'normal', quality: 'auto', rides: 'always' },
});
export function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null'),
      f = fresh();
    return d ? { ...f, ...d, settings: { ...f.settings, ...d.settings } } : f;
  } catch {
    return fresh();
  }
}
export function store(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* private window */
  }
}
export const totalStars = s => Object.values(s.stars).reduce((a, b) => a + b, 0);
