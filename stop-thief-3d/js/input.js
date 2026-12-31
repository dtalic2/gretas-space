// ---------- Controls ----------
// Keyboard, touch (drag to steer, flick up/down) and gamepads all end up as the same
// few things: steer (-1..1), drag (metres), and jump / slide / action presses.

export class Input {
  constructor(el) {
    this.keys = new Set();
    this.drag = 0;
    this.queue = [];
    this.touch = matchMedia('(pointer:coarse)').matches;
    this.on = {};
    const press = a => {
      this.queue.push({ a, t: performance.now() });
      if (this.queue.length > 4) this.queue.shift();
    };
    this.press = press;
    addEventListener('keydown', e => {
      if (e.target.matches?.('input,select')) return;
      const k = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(k) && this.playing) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(k);
      this.touch = false;
      if (this.playing && document.activeElement?.blur) document.activeElement.blur();
      if (k === 'ArrowUp' || k === 'KeyW') press('jump');
      if (k === 'ArrowDown' || k === 'KeyS') press('slide');
      if (['Space', 'Enter', 'ShiftLeft', 'ShiftRight', 'KeyE', 'KeyF'].includes(k)) press('action');
      if (k === 'Escape' || k === 'KeyP') this.on.pause?.();
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => {
      this.keys.clear();
      this.on.blur?.();
    });
    const ptr = new Map();
    const down = e => {
      if (e.pointerType === 'mouse' && e.button) return;
      ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, t: performance.now(), fired: 0, seen: performance.now() });
      if (e.pointerType !== 'mouse') this.touch = true;
      el.setPointerCapture?.(e.pointerId);
    };
    const move = e => {
      const p = ptr.get(e.pointerId);
      if (!p) return;
      const now = performance.now(),
        dx = e.clientX - p.x;
      // a flick is measured over the last moment only, starting from the previous point, so
      // it still counts when a slow device delivers the whole swipe as one big move
      if (now - p.t > 170) {
        p.ox = p.x;
        p.oy = p.y;
        p.t = p.seen;
      }
      p.x = e.clientX;
      p.y = e.clientY;
      p.seen = now;
      const w = Math.min(innerWidth, 760);
      this.drag += (dx * 9.5) / (w * 0.55);
      const vy = e.clientY - p.oy,
        vx = e.clientX - p.ox,
        th = Math.max(18, Math.min(innerHeight, innerWidth) * 0.045);
      if (Math.abs(vy) > th && Math.abs(vy) > Math.abs(vx) * 1.1 && now - p.fired > 160) {
        press(vy < 0 ? 'jump' : 'slide');
        p.fired = now;
        p.ox = e.clientX;
        p.oy = e.clientY;
        p.t = now;
      }
    };
    const up = e => ptr.delete(e.pointerId);
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    for (const t of ['contextmenu', 'gesturestart', 'dblclick']) el.addEventListener(t, e => e.preventDefault());
    el.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
    this.pad = {};
  }
  poll() {
    const g = navigator.getGamepads?.()[0];
    let steer = 0;
    if (g) {
      const ax = g.axes[0] || 0;
      if (Math.abs(ax) > 0.2) steer = ax;
      if (g.buttons[14]?.pressed) steer = -1;
      if (g.buttons[15]?.pressed) steer = 1;
      for (const [i, a] of [
        [0, 'jump'],
        [12, 'jump'],
        [1, 'slide'],
        [13, 'slide'],
        [2, 'action'],
        [7, 'action'],
      ]) {
        const d = g.buttons[i]?.pressed;
        if (d && !this.pad[i]) this.press(a);
        this.pad[i] = d;
      }
    }
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) steer = -1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) steer = steer < 0 ? 0 : 1;
    this.steer = steer;
    const d = this.drag;
    this.drag = 0;
    return { steer, drag: d };
  }
  /** Take a press if there is a fresh one waiting (small buffer makes jumps forgiving). */
  take(a, ms = 180) {
    const now = performance.now();
    this.queue = this.queue.filter(q => now - q.t < ms);
    const i = this.queue.findIndex(q => q.a === a);
    if (i < 0) return false;
    this.queue.splice(i, 1);
    return true;
  }
  clear() {
    this.queue.length = 0;
    this.drag = 0;
  }
}
