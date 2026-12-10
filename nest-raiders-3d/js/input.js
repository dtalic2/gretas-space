// Keyboard, mouse and touch, boiled down to one snapshot per frame.
//
//   WASD move · arrows or right-drag look · Shift/C sneak · Space jump · E act
//   Touch: left-thumb joystick (a light push creeps), drag elsewhere to look.

export class Input {
  constructor(canvas, hooks = {}) {
    this.canvas = canvas;
    this.hooks = hooks;
    this.keys = new Set();
    this.jump = false;
    this.action = false;
    this.lookX = 0;
    this.lookY = 0;
    this.zoom = 1;
    this.sneakToggle = false;
    this.stick = null;          // { id, ox, oy, x, y }
    this.lookPtr = null;        // { id, x, y }
    this.mouseDrag = null;
    this.enabled = true;
    this.touchUsed = false;

    addEventListener('keydown', (e) => this.onKey(e, true));
    addEventListener('keyup', (e) => this.onKey(e, false));
    addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    addEventListener('pointermove', (e) => this.onMove(e));
    addEventListener('pointerup', (e) => this.onUp(e));
    addEventListener('pointercancel', (e) => this.onUp(e));
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoom *= 1 + Math.max(-0.3, Math.min(0.3, e.deltaY * 0.0012));
    }, { passive: false });

    this.base = document.getElementById('stickBase');
    this.knob = document.getElementById('stickKnob');
    const btn = (id, fn) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(el); });
    };
    btn('tJump', () => { this.jump = true; });
    btn('tAct', () => { this.action = true; });
    btn('tSneak', (el) => { this.sneakToggle = !this.sneakToggle; el.classList.toggle('on', this.sneakToggle); });
  }

  onKey(e, down) {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const k = e.code;
    if (down) {
      if (this.hooks.key && this.hooks.key(e)) { e.preventDefault(); return; }
      if (!this.keys.has(k)) {
        if (k === 'Space') this.jump = true;
        if (k === 'KeyE' || k === 'Enter') this.action = true;
      }
      this.keys.add(k);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
    } else {
      this.keys.delete(k);
    }
  }

  onDown(e) {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      this.touchUsed = true;
      this.hooks.touch && this.hooks.touch();
      const leftZone = e.clientX < innerWidth * 0.45 && e.clientY > innerHeight * 0.3;
      if (leftZone && !this.stick) {
        this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY };
        if (this.base) {
          this.base.style.left = `${e.clientX}px`;
          this.base.style.top = `${e.clientY}px`;
          this.base.classList.add('active');
        }
      } else if (!this.lookPtr) {
        this.lookPtr = { id: e.pointerId, x: e.clientX, y: e.clientY };
      }
    } else {
      this.mouseDrag = { x: e.clientX, y: e.clientY };
      this.canvas.setPointerCapture && this.canvas.setPointerCapture(e.pointerId);
    }
  }

  onMove(e) {
    if (this.stick && e.pointerId === this.stick.id) {
      this.stick.x = e.clientX;
      this.stick.y = e.clientY;
      const dx = e.clientX - this.stick.ox, dy = e.clientY - this.stick.oy;
      const d = Math.min(1, Math.hypot(dx, dy) / 60);
      const a = Math.atan2(dy, dx);
      if (this.knob) this.knob.style.transform = `translate(${Math.cos(a) * d * 46}px, ${Math.sin(a) * d * 46}px)`;
    } else if (this.lookPtr && e.pointerId === this.lookPtr.id) {
      this.lookX += (e.clientX - this.lookPtr.x) * 0.008;
      this.lookY += (e.clientY - this.lookPtr.y) * 0.005;
      this.lookPtr.x = e.clientX;
      this.lookPtr.y = e.clientY;
    } else if (this.mouseDrag && e.pointerType === 'mouse') {
      this.lookX += (e.clientX - this.mouseDrag.x) * 0.006;
      this.lookY += (e.clientY - this.mouseDrag.y) * 0.004;
      this.mouseDrag.x = e.clientX;
      this.mouseDrag.y = e.clientY;
    }
  }

  onUp(e) {
    if (this.stick && e.pointerId === this.stick.id) {
      this.stick = null;
      if (this.base) this.base.classList.remove('active');
      if (this.knob) this.knob.style.transform = '';
    }
    if (this.lookPtr && e.pointerId === this.lookPtr.id) this.lookPtr = null;
    if (e.pointerType === 'mouse') this.mouseDrag = null;
  }

  read(dt) {
    const k = this.keys;
    let x = 0, y = 0, analog = false;
    if (k.has('KeyW')) y += 1;
    if (k.has('KeyS')) y -= 1;
    if (k.has('KeyD')) x += 1;
    if (k.has('KeyA')) x -= 1;
    if (this.stick) {
      const dx = this.stick.x - this.stick.ox, dy = this.stick.y - this.stick.oy;
      const d = Math.hypot(dx, dy);
      const mag = Math.min(1, d / 60);
      if (d > 4) { x = (dx / d) * mag; y = (-dy / d) * mag; analog = true; }
    }
    const kl = (k.has('ArrowRight') ? 1 : 0) - (k.has('ArrowLeft') ? 1 : 0);
    const ku = (k.has('ArrowDown') ? 1 : 0) - (k.has('ArrowUp') ? 1 : 0);
    const out = {
      move: { x, y },
      analog,
      sneak: k.has('ShiftLeft') || k.has('ShiftRight') || k.has('KeyC') || k.has('ControlLeft') || this.sneakToggle,
      jump: this.jump,
      action: this.action,
      lookX: this.lookX + kl * 2.2 * dt,
      lookY: this.lookY + ku * 1.2 * dt,
      zoom: this.zoom,
    };
    this.jump = false;
    this.action = false;
    this.lookX = 0;
    this.lookY = 0;
    this.zoom = 1;
    return out;
  }

  resetSneak() {
    this.sneakToggle = false;
    const el = document.getElementById('tSneak');
    if (el) el.classList.remove('on');
  }
}
