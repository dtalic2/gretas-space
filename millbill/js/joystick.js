/**
 * Steering, the way Milbil.io does it.
 *
 * With a mouse your Milbil walks towards the pointer: no pressing, just point
 * where you want to go. Put the pointer on your Milbil and it slows to a stop.
 *
 * On a phone or tablet you drag: put your finger down anywhere on the board
 * and slide it the way you want to go. The direction is measured from a point
 * that trails just behind your finger, so it turns as soon as your finger
 * changes direction. Let go and your Milbil keeps walking the same way.
 * Fingers come through Touch Events with the page's scrolling switched off,
 * because iPhones cancel a Pointer Events touch as soon as they think you
 * might be scrolling (Milbil.io found this out).
 *
 * Arrow keys and WASD steer too, and also keep you walking when you let go.
 *
 *   MillbillInput.attach(canvas, { onTap })   call once
 *   MillbillInput.vector(px, py, slow)        -> { x, y, src } with length 0..1;
 *       (px, py) is your Milbil on the canvas in CSS px, and the mouse slows
 *       it down when it's closer than `slow` CSS px
 *   MillbillInput.stick()     -> the finger ring { ax, ay, kx, ky, r }, or null
 *   MillbillInput.reset()     forget the last game's steering
 */
window.MillbillInput = (function () {
    const REACH = 24;          // CSS px the steering point trails behind your finger
    const DEAD = 6;            // CSS px you have to slide before it counts
    const RING = 46;           // CSS px, the ring's radius on screen
    const KEYS = {
        ArrowLeft: "l", KeyA: "l", ArrowRight: "r", KeyD: "r",
        ArrowUp: "u", KeyW: "u", ArrowDown: "d", KeyS: "d",
    };

    const held = new Set();
    let want = null;           // the way you last steered by finger or keys (radians)
    let mouse = null;          // where the mouse is on the canvas, while it's steering
    let touch = null;          // the finger (or pen) steering: { id, ax, ay, x, y, moved, at }
    let canvas = null;
    let onTap = null;

    const local = (x, y) => {
        const b = canvas.getBoundingClientRect();
        return { x: x - b.left, y: y - b.top };
    };

    function attach(el, opts) {
        canvas = el;
        onTap = (opts && opts.onTap) || null;

        const mine = (e) => touch && [...e.changedTouches].find((t) => t.identifier === touch.id);
        el.addEventListener("touchstart", (e) => {
            e.preventDefault();               // no scrolling, no zoom, no long-press menu
            if (touch) return;                // one finger steers; a second one is ignored
            const t = e.changedTouches[0];
            press(t.identifier, t.clientX, t.clientY);
        }, { passive: false });
        window.addEventListener("touchmove", (e) => {
            const t = mine(e);
            if (!t) return;
            e.preventDefault();
            slide(t.clientX, t.clientY);
        }, { passive: false });
        const lift = (e) => { if (mine(e)) release(); };
        window.addEventListener("touchend", lift);
        window.addEventListener("touchcancel", lift);

        el.addEventListener("pointerdown", (e) => {
            if (e.pointerType === "touch") return;          // fingers are handled above
            if (e.pointerType === "mouse") { aim(e); if (onTap) onTap(); return; }
            if (touch) return;
            press("pen" + e.pointerId, e.clientX, e.clientY);
            try { el.setPointerCapture(e.pointerId); } catch (err) {}
        });
        el.addEventListener("pointermove", (e) => {
            if (e.pointerType === "mouse") aim(e);
            else if (touch && touch.id === "pen" + e.pointerId) slide(e.clientX, e.clientY);
        });
        const penUp = (e) => { if (touch && touch.id === "pen" + e.pointerId) release(); };
        el.addEventListener("pointerup", penUp);
        el.addEventListener("pointercancel", penUp);

        window.addEventListener("keydown", (e) => {
            const k = KEYS[e.code];
            if (!k || (e.target.closest && e.target.closest("input, textarea"))) return;
            e.preventDefault();
            held.add(k);
            mouse = null;                     // the keys take over from the mouse
        });
        window.addEventListener("keyup", (e) => { const k = KEYS[e.code]; if (k) held.delete(k); });
        window.addEventListener("blur", () => { held.clear(); touch = null; });
    }

    function aim(e) {
        mouse = local(e.clientX, e.clientY);
    }

    function press(id, cx, cy) {
        const p = local(cx, cy);
        touch = { id, ax: p.x, ay: p.y, x: p.x, y: p.y, moved: false, at: performance.now() };
        mouse = null;                         // a finger takes over from the mouse
    }

    function slide(cx, cy) {
        const p = local(cx, cy);
        touch.x = p.x;
        touch.y = p.y;
        const dx = p.x - touch.ax, dy = p.y - touch.ay, d = Math.hypot(dx, dy);
        if (d > DEAD) { want = Math.atan2(dy, dx); touch.moved = true; }
        if (d > REACH) { touch.ax = p.x - (dx / d) * REACH; touch.ay = p.y - (dy / d) * REACH; }
    }

    function release() {
        const tap = !touch.moved && performance.now() - touch.at < 300;
        touch = null;
        if (tap && onTap) onTap();
    }

    function vector(px, py, slow) {
        const kx = held.has("r") - held.has("l"), ky = held.has("d") - held.has("u");
        if (kx || ky) {
            want = Math.atan2(ky, kx);
            return { x: Math.cos(want), y: Math.sin(want), src: "keys" };
        }
        if (mouse && !touch) {
            const dx = mouse.x - px, dy = mouse.y - py, d = Math.hypot(dx, dy);
            if (d < 3) return { x: 0, y: 0, src: "mouse" };
            const k = Math.min(1, d / Math.max(slow || 1, 1));
            return { x: (dx / d) * k, y: (dy / d) * k, src: "mouse" };
        }
        if (want !== null) return { x: Math.cos(want), y: Math.sin(want), src: "touch" };
        return { x: 0, y: 0, src: null };
    }

    // The ring sits where the steering point is, and the knob leans the way
    // you're steering (drawn bigger than the real distances, so it's easy to see).
    function stick() {
        if (!touch) return null;
        const k = RING / REACH;
        let kx = (touch.x - touch.ax) * k, ky = (touch.y - touch.ay) * k;
        const d = Math.hypot(kx, ky);
        if (d > RING) { kx *= RING / d; ky *= RING / d; }
        return { ax: touch.ax, ay: touch.ay, kx: touch.ax + kx, ky: touch.ay + ky, r: RING };
    }

    function reset() {
        want = null;
        touch = null;
        held.clear();
    }

    return { attach, vector, stick, reset, usingMouse: () => !!mouse && !touch };
})();
