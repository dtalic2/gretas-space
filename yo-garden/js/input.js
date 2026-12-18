// Keyboard, mouse and touch boiled down: a move vector, look drags, zoom,
// taps (a press that didn't drag) and where the pointer is.
//
//   WASD / arrows walk · drag to look · wheel or pinch to zoom · E to use
//   Touch: left-thumb joystick, drag elsewhere to look, tap to pick.

export class Input {
  constructor(canvas, hooks = {}) {
    this.canvas = canvas;
    this.hooks = hooks;
    this.keys = new Set();
    this.action = false;
    this.lookX = 0;
    this.lookY = 0;
    this.zoom = 1;
    this.stick = null;
    this.drag = null;
    this.pointer = { x: -1, y: -1, inside: false };
    this.taps = [];
    this.touches = new Map();
    this.pinch = null;

    addEventListener('keydown', (e) => this.onKey(e, true));
    addEventListener('keyup', (e) => this.onKey(e, false));
    addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    addEventListener('pointermove', (e) => this.onMove(e));
    addEventListener('pointerup', (e) => this.onUp(e));
    addEventListener('pointercancel', (e) => this.onUp(e, true));
    canvas.addEventListener('pointerleave', () => { this.pointer.inside = false; });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoom *= 1 + Math.max(-0.25, Math.min(0.25, e.deltaY * 0.0012));
    }, { passive: false });
    this.base = document.getElementById('stickBase');
    this.knob = document.getElementById('stickKnob');
    const act = document.getElementById('tAct');
    act.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.action = true; });
  }

  onKey(e, down) {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const k = e.code;
    if (down) {
      if (this.hooks.key && this.hooks.key(e)) { e.preventDefault(); return; }
      if (!this.keys.has(k) && (k === 'KeyE' || k === 'Enter' || k === 'Space')) this.action = true;
      this.keys.add(k);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
    } else this.keys.delete(k);
  }

  onDown(e) {
    this.canvas.setPointerCapture?.(e.pointerId);
    const touch = e.pointerType === 'touch' || e.pointerType === 'pen';
    if (touch) {
      if (!document.body.classList.contains('touch')) document.body.classList.add('touch');
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.touches.size === 2 && !this.stick) {
        const [a, b] = [...this.touches.values()];
        this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: this.zoom };
        this.drag = null;
        return;
      }
      const leftZone = e.clientX < innerWidth * 0.4 && e.clientY > innerHeight * 0.45 && !(this.hooks.noStick && this.hooks.noStick());
      if (leftZone && !this.stick) {
        this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY };
        this.base.style.left = `${e.clientX}px`;
        this.base.style.top = `${e.clientY}px`;
        this.base.classList.add('active');
        return;
      }
    }
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: 0, t: performance.now(), button: e.button };
    this.pointer = { x: e.clientX, y: e.clientY, inside: true };
  }

  onMove(e) {
    if (e.target === this.canvas || this.drag) this.pointer = { x: e.clientX, y: e.clientY, inside: e.target === this.canvas };
    if (this.touches.has(e.pointerId)) this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pinch && this.touches.size >= 2) {
      const [a, b] = [...this.touches.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      this.zoom = Math.max(0.4, Math.min(2.5, this.pinch.z * this.pinch.d / Math.max(30, d)));
      return;
    }
    if (this.stick && e.pointerId === this.stick.id) {
      this.stick.x = e.clientX; this.stick.y = e.clientY;
      let dx = this.stick.x - this.stick.ox, dy = this.stick.y - this.stick.oy;
      const d = Math.hypot(dx, dy), max = 50;
      if (d > max) { dx *= max / d; dy *= max / d; }
      this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
      return;
    }
    if (this.drag && e.pointerId === this.drag.id) {
      const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
      this.drag.x = e.clientX; this.drag.y = e.clientY;
      this.drag.moved += Math.abs(dx) + Math.abs(dy);
      if (this.drag.moved > 6) { this.lookX += dx; this.lookY += dy; }
    }
  }

  onUp(e, cancel = false) {
    this.touches.delete(e.pointerId);
    if (this.touches.size < 2) this.pinch = null;
    if (this.stick && e.pointerId === this.stick.id) {
      this.stick = null;
      this.knob.style.transform = '';
      this.base.classList.remove('active');
      return;
    }
    if (this.drag && e.pointerId === this.drag.id) {
      if (!cancel && this.drag.moved < 10 && performance.now() - this.drag.t < 600) this.taps.push({ x: e.clientX, y: e.clientY, button: this.drag.button });
      this.drag = null;
    }
  }

  // movement as { x: right, y: forward }, length 0..1
  move() {
    let x = 0, y = 0;
    const k = this.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (this.stick) {
      const dx = this.stick.x - this.stick.ox, dy = this.stick.y - this.stick.oy;
      const d = Math.hypot(dx, dy);
      if (d > 6) { x = dx / Math.max(d, 50); y = -dy / Math.max(d, 50); }
    }
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    return { x, y };
  }

  consumeLook() { const v = { x: this.lookX, y: this.lookY }; this.lookX = 0; this.lookY = 0; return v; }
  consumeTaps() { const t = this.taps; this.taps = []; return t; }
  consumeAction() { const a = this.action; this.action = false; return a; }
}
