/**
 * Milbil Clash: one big Milbil that grows.
 *
 * Pick a Milbil and steer it round a big board with the joystick. Berries are
 * everywhere, and the ones near you float into your mouth; every berry makes
 * your Milbil a little bigger and a little faster. Other Milbils roam the board too: a green ring
 * means you're big enough to gobble it, a red ring means it can gobble you.
 * New Milbils keep dropping in all the time, the board grows to make room
 * for them, and a round lasts five minutes.
 *
 * Four modes, after the four in the snake game:
 *   1 Classic          grow, gobble smaller Milbils, keep away from bigger ones
 *   2 Speed Ramp       you speed up twice as fast; golden berries come and go
 *   3 Walls & Portals  walls appear as you grow, portals zip you across
 *   4 Battle Royale    survive five minutes in a ring that shrinks
 *
 * Everything moves in world pixels per second and is drawn at the screen's
 * full resolution, with a camera that glides after you and zooms out as you
 * grow, so nothing steps from square to square or looks blocky.
 */
(function () {
    "use strict";

    const Cast = window.MilbilCast;
    const Shop = window.MillbillShop;
    const FX = window.MillbillFX;
    const Input = window.MillbillInput;

    const $ = (id) => document.getElementById(id);
    const canvas = $("game-canvas");
    const g = canvas.getContext("2d");
    const wrap = $("game-container");
    const isTouch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;

    // ─── Saved between visits ───
    const BEST_KEY = "millbill-best-grow";      // the snake version's bests were in millbill-high-scores
    const CHOSEN_KEY = "millbill-chosen";
    let best = {};
    try { best = JSON.parse(localStorage.getItem(BEST_KEY) || "{}") || {}; } catch (e) {}
    let chosen = null;
    try { chosen = localStorage.getItem(CHOSEN_KEY); } catch (e) {}
    if (!Cast.CAST.some((c) => c.id === chosen)) chosen = Cast.CAST[0].id;
    const saveBest = () => { try { localStorage.setItem(BEST_KEY, JSON.stringify(best)); } catch (e) {} };

    // ─── Tuning ───
    // The board is a square round the middle (MID, MID). It starts START
    // across and grows as more Milbils arrive, up to BIGGEST; S.lo and S.hi
    // are its edges right now.
    const START = 3200;
    const BIGGEST = 10000;
    const MID = BIGGEST / 2;
    const R0 = 22;                // a new Milbil's radius
    const BERRY_R = 9;
    const EAT = 1.15;             // how much bigger you must be to gobble another Milbil
    // Size from how much you've eaten: quick at first, slower the bigger you get.
    const GROW = 0.42;
    const radiusFor = (mass) => R0 * Math.pow(1 + mass / 40, GROW);
    const massFor = (r) => Math.max(0, 40 * (Math.pow(r / R0, 1 / GROW) - 1));
    const START_MASS = 20;                       // you start a bit bigger than the smallest Milbils
    const R_START = radiusFor(START_MASS);
    const sizeOf = (m) => m.r / R_START;         // "Size 2.0×" means twice as big as you started
    const ROUND = 300;            // a round lasts five minutes
    const NEW_EVERY = 2.2;        // about this many seconds between new Milbils dropping in

    const MODES = [
        { n: 1, name: "Classic", color: "#4ade80",
          desc: "Eat berries to grow bigger and faster. Gobble smaller Milbils, run from bigger ones.",
          berries: 1600, rivals: 60, cap: 170, golden: 0.03, chase: 0.55, coinsDiv: 40 },
        { n: 2, name: "Speed Ramp", color: "#38bdf8",
          desc: "You speed up twice as fast. Golden berries pop up for a short time.",
          berries: 1600, rivals: 52, cap: 150, golden: 0.12, goldenLife: 8, speedRamp: true, chase: 0.6, coinsDiv: 32 },
        { n: 3, name: "Walls & Portals", color: "#c084fc",
          desc: "Walls appear as you grow. Portals zip you across the board.",
          berries: 1540, rivals: 55, cap: 150, golden: 0.03, walls: true, chase: 0.5, coinsDiv: 24 },
        { n: 4, name: "Battle Royale", color: "#f87171",
          desc: "You vs 11 rivals, and more keep dropping in. Stay inside the shrinking ring for 5 minutes!",
          berries: 1440, rivals: 0, royale: 11, cap: 40, golden: 0.04, chase: 0.9, coinsDiv: 32 },
    ];

    // ─── Little helpers ───
    const rand = (a, b) => a + Math.random() * (b - a);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const ease = (k, dt) => 1 - Math.exp(-k * dt);
    const backOut = (p) => { const s = 1.7; p -= 1; return 1 + p * p * ((s + 1) * p + s); };

    function withAlpha(color, a) {
        if (/^#[0-9a-f]{6}$/i.test(color)) {
            const n = parseInt(color.slice(1), 16);
            return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
        }
        if (color.startsWith("rgba(")) return color.replace(/,\s*[\d.]+\)$/, `,${a})`);
        if (color.startsWith("hsl(")) return "hsla(" + color.slice(4, -1) + `,${a})`;
        return color;
    }

    function roundRect(c, x, y, w, h, r) {
        c.beginPath();
        c.moveTo(x + r, y);
        c.arcTo(x + w, y, x + w, y + h, r);
        c.arcTo(x + w, y + h, x, y + h, r);
        c.arcTo(x, y + h, x, y, r);
        c.arcTo(x, y, x + w, y, r);
        c.closePath();
    }

    // ─── Pictures baked once ───
    function bakeBerry(light, mid, dark) {
        const c = document.createElement("canvas");
        c.width = c.height = 96;
        const x = c.getContext("2d");
        const glow = x.createRadialGradient(48, 52, 10, 48, 52, 46);
        glow.addColorStop(0, withAlpha(mid, 0.45));
        glow.addColorStop(1, withAlpha(mid, 0));
        x.fillStyle = glow;
        x.fillRect(0, 0, 96, 96);
        const body = x.createRadialGradient(41, 45, 2, 48, 52, 21);
        body.addColorStop(0, light);
        body.addColorStop(0.45, mid);
        body.addColorStop(1, dark);
        x.fillStyle = body;
        x.beginPath(); x.arc(48, 52, 20, 0, Math.PI * 2); x.fill();
        x.fillStyle = "rgba(255,255,255,0.55)";
        x.beginPath(); x.ellipse(41, 45, 6, 3.6, -0.6, 0, Math.PI * 2); x.fill();
        x.strokeStyle = "#65a30d"; x.lineWidth = 3.5; x.lineCap = "round";
        x.beginPath(); x.moveTo(48, 34); x.quadraticCurveTo(49, 27, 52, 23); x.stroke();
        x.fillStyle = "#4ade80";
        x.beginPath(); x.ellipse(58, 25, 8, 3.8, -0.5, 0, Math.PI * 2); x.fill();
        return c;
    }
    const BERRY = { red: bakeBerry("#ffd0d0", "#ef4444", "#7f1d1d"), gold: bakeBerry("#fffbe0", "#facc15", "#92400e") };

    function bakeDot(color) {
        const c = document.createElement("canvas");
        c.width = c.height = 64;
        const x = c.getContext("2d");
        const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
        gr.addColorStop(0, withAlpha(color, 0.2));
        gr.addColorStop(1, withAlpha(color, 0));
        x.fillStyle = gr;
        x.fillRect(0, 0, 64, 64);
        return c;
    }
    const DOTS = ["#4ade80", "#38bdf8", "#c084fc", "#f472b6"].map(bakeDot);
    // The soft lights and specks on the floor: one tile's worth, repeated
    // across the board however big it gets.
    const TILE = 1600;
    const BOKEH = [];
    for (let i = 0; i < 110; i++) {
        BOKEH.push({ x: Math.random() * TILE, y: Math.random() * TILE, r: rand(30, 130), c: i % DOTS.length, p: rand(0, 6.3) });
    }
    const SPECKS = [];
    for (let i = 0; i < 280; i++) SPECKS.push({ x: Math.random() * TILE, y: Math.random() * TILE, p: rand(0, 6.3), s: rand(0.8, 2) });

    // ─── The game ───
    let mode = MODES[0];
    let S = null;                 // everything about the current game
    let T = 0;                    // seconds since the page opened, for idle animation
    const cam = { x: MID, y: MID, zoom: 1 };
    const view = { w: 420, h: 420, dpr: 1 };

    function makeMilbil(id, x, y, mass, isPlayer) {
        const c = Cast.get(id);
        Cast.load(c.id);
        return {
            id: c.id, name: c.name, x, y, vx: 0, vy: 0, mass, r: radiusFor(mass), isPlayer: !!isPlayer,
            alive: true, dying: null, born: S ? S.t : 0, tilt: 0, walk: rand(0, 6), pulse: 0,
            heading: rand(0, Math.PI * 2), think: 0, gx: 0, gy: 0, gk: 0, portalCool: 0, outsideT: 0,
        };
    }

    function newGame(m) {
        mode = m;
        S = {
            state: "ready", t: 0, score: 0, coins: 0, berriesEaten: 0, gobbled: 0, moved: false,
            combo: 0, lastEat: -9, berries: [], rivals: [], walls: [], portals: [], texts: [],
            respawns: [], flash: null, end: null, newBest: false, streaks: [], nextNew: NEW_EVERY, warned: {},
            ring: m.royale ? { x: MID, y: MID, r: START * 0.47 } : null,
            size: START, grow: START, filled: START, lo: MID - START / 2, hi: MID + START / 2, grewStep: 0,
        };
        S.player = makeMilbil(chosen, MID, MID, START_MASS, true);
        S.player.born = -9;

        if (m.royale) {
            const others = Cast.CAST.filter((c) => c.id !== chosen).sort(() => Math.random() - 0.5).slice(0, m.royale);
            const a0 = rand(0, Math.PI * 2), R = START * 0.3;
            S.player.x = MID + Math.cos(a0) * R;
            S.player.y = MID + Math.sin(a0) * R;
            others.forEach((c, i) => {
                const a = a0 + ((i + 1) * Math.PI * 2) / (m.royale + 1);
                const r = makeMilbil(c.id, MID + Math.cos(a) * R, MID + Math.sin(a) * R, START_MASS, false);
                r.born = -9;
                S.rivals.push(r);
            });
        } else {
            for (let i = 0; i < m.rivals; i++) {
                const kind = i % 20;
                const r = spawnRival(massFor(R_START * (kind < 9 ? rand(0.75, 0.85) : kind < 16 ? rand(0.9, 1.1) : rand(1.2, 1.6))), true);
                r.born = -9;
            }
        }
        for (let i = 0; i < m.berries; i++) spawnBerry(true);

        cam.x = S.player.x;
        cam.y = S.player.y;
        cam.zoom = targetZoom();
        FX.clear();
        Input.reset();
        highlightMode();
        lockPicker();
    }

    function randomSpot(margin, away, minD) {
        for (let i = 0; i < 50; i++) {
            let x, y;
            if (S.ring) {
                const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * Math.max(0, S.ring.r - margin);
                x = S.ring.x + Math.cos(a) * d;
                y = S.ring.y + Math.sin(a) * d;
            } else {
                x = rand(S.lo + margin, S.hi - margin);
                y = rand(S.lo + margin, S.hi - margin);
            }
            if (away && Math.hypot(x - away.x, y - away.y) < minD) continue;
            if (insideWall(x, y, margin * 0.5)) continue;
            return { x, y };
        }
        return { x: rand(S.lo + margin, S.hi - margin), y: rand(S.lo + margin, S.hi - margin) };
    }

    function spawnRival(mass, initial, spot) {
        const used = new Set([chosen].concat(S.rivals.filter((r) => r.alive).map((r) => r.id)));
        let pool = Cast.CAST.filter((c) => !used.has(c.id));
        if (!pool.length) pool = Cast.CAST.filter((c) => c.id !== chosen);
        const c = pool[Math.floor(Math.random() * pool.length)];
        // Out of sight, so nobody pops up right on top of you.
        let p = spot;
        for (let i = 0; !p && i < 8; i++) {
            const q = randomSpot(90, S.player, initial ? 600 : 700);
            if (i === 7 || clearOfBigger(q, radiusFor(mass))) p = q;
        }
        const m = makeMilbil(c.id, p.x, p.y, mass, false);
        S.rivals.push(m);
        return m;
    }

    // Mostly Milbils you can gobble, some to run from, sized to how big you are now.
    // Mostly Milbils you can gobble. Now and then one a bit bigger than you,
    // but never more than a handful of those at a time.
    function respawnRival() {
        const P = S.player;
        const big = S.rivals.filter((m) => m.r > P.r * EAT).length;
        const r = big < 5 && Math.random() < 0.3 ? P.r * rand(1.2, 1.5) : P.r * rand(0.45, 0.85);
        spawnRival(massFor(r), false);
    }

    // Nobody arrives right where a bigger Milbil would gobble them at once.
    function clearOfBigger(p, r) {
        for (const m of [S.player].concat(S.rivals)) {
            if (m.alive && m.r > r && Math.hypot(m.x - p.x, m.y - p.y) < m.r * 1.6 + 80) return false;
        }
        return true;
    }

    // How many Milbils the board can hold. In Battle Royale it's fewer as the
    // ring closes in.
    function capNow() {
        // Room for as many as keeps the screen about as busy as mid-game: the
        // board grows to make room until it's as big as it gets, and after
        // that new Milbils only fill gaps.
        if (!S.ring) return Math.min(mode.cap, Math.floor(mode.rivals * Math.pow(BIGGEST / START, 2) / Math.pow(pulledBack(), 1.5)));
        const area = Math.pow(S.ring.r / (START * 0.47), 2);
        return Math.round(mode.royale + (mode.cap - mode.royale) * clamp(area, 0.15, 1));
    }

    // A brand-new Milbil drops in. Half of them land near you, just inside
    // what you can see, with a sparkle so you see them arrive; those are
    // always small enough to gobble. Bigger ones arrive out of sight.
    function dropIn() {
        const P = S.player;
        if (!P.alive || P.dying || Math.random() < 0.5) { respawnRival(); return; }
        const seen = Math.min(view.w, view.h) / 2 / cam.zoom;
        for (let i = 0; i < 10; i++) {
            const a = rand(0, Math.PI * 2), d = Math.max(P.r * 2.5 + 60, seen * rand(0.5, 0.85));
            const x = P.x + Math.cos(a) * d, y = P.y + Math.sin(a) * d;
            if (x < S.lo + 90 || y < S.lo + 90 || x > S.hi - 90 || y > S.hi - 90) continue;
            if (S.ring && dist({ x, y }, S.ring) > S.ring.r - 60) continue;
            if (insideWall(x, y, 40)) continue;
            const r = P.r * rand(0.45, 0.8);
            if (!clearOfBigger({ x, y }, r)) continue;
            const m = spawnRival(massFor(r), false, { x, y });
            FX.emit(x, y, 16, "#fde047", { speed: 2.2, life: 26 });
            return m;
        }
        respawnRival();
    }

    // `outside`: put it beyond the middle square this wide (the new edge of a
    // board that has just grown), if there's room.
    function spawnBerry(initial, outside) {
        const gold = Math.random() < mode.golden;
        let p = randomSpot(30, initial ? null : S.player, 150);
        for (let i = 0; outside && i < 12 && Math.max(Math.abs(p.x - MID), Math.abs(p.y - MID)) < outside / 2; i++) {
            p = randomSpot(30, S.player, 150);
        }
        S.berries.push({
            x: p.x, y: p.y, gold, born: initial ? -9 : S.t, phase: rand(0, 6.3),
            die: gold && mode.goldenLife ? S.t + mode.goldenLife : 0,
        });
    }

    // How much further out the camera is than at the start (1 = not at all).
    // It pulls back nearly as fast as you grow, so even a giant Milbil leaves
    // plenty of board to see round it.
    const PULL = 0.6;
    const pulledBack = () => Math.pow(Math.max(1, S.player.r / R_START), PULL);

    // Berries fill the board, but spread thinner as the camera pulls back, so
    // there are about as many on screen at the end as in the middle.
    function berryTarget() {
        if (!S.ring) return Math.round(mode.berries * Math.pow(S.size / START, 2) / Math.pow(pulledBack(), 1.5));
        return Math.round(mode.berries * clamp(Math.pow(S.ring.r / (START * 0.47), 2), 0.18, 1));
    }

    // ─── Walls and portals (mode 3) ───
    function nearestOnWall(w, x, y) {
        const dx = w.x2 - w.x1, dy = w.y2 - w.y1;
        const t = clamp(((x - w.x1) * dx + (y - w.y1) * dy) / (dx * dx + dy * dy), 0, 1);
        return { x: w.x1 + dx * t, y: w.y1 + dy * t };
    }

    function insideWall(x, y, pad) {
        if (!S || !S.walls.length) return false;
        return S.walls.some((w) => { const p = nearestOnWall(w, x, y); return Math.hypot(x - p.x, y - p.y) < w.w + pad; });
    }

    function hitWalls(m) {
        for (const w of S.walls) {
            const p = nearestOnWall(w, m.x, m.y);
            const dx = m.x - p.x, dy = m.y - p.y, d = Math.hypot(dx, dy) || 0.001;
            const min = w.w + m.r * 0.7;
            if (d < min) {
                const nx = dx / d, ny = dy / d;
                m.x = p.x + nx * min;
                m.y = p.y + ny * min;
                const vn = m.vx * nx + m.vy * ny;
                if (vn < 0) { m.vx -= vn * nx; m.vy -= vn * ny; }
            }
        }
    }

    function addWall() {
        const len = rand(170, 320), ang = rand(0, Math.PI);
        const p = randomSpot(220, S.player, 380);
        const dx = (Math.cos(ang) * len) / 2, dy = (Math.sin(ang) * len) / 2;
        S.walls.push({ x1: p.x - dx, y1: p.y - dy, x2: p.x + dx, y2: p.y + dy, w: 16, born: S.t });
        S.berries = S.berries.filter((b) => !insideWall(b.x, b.y, BERRY_R));
    }

    function addPortals() {
        const a = randomSpot(140, S.player, 320);
        const b = randomSpot(140, a, 900);
        const colors = ["#a855f7", "#06b6d4", "#f97316", "#ec4899"];
        S.portals.push({ a, b, color: colors[S.portals.length % colors.length], born: S.t });
    }

    function usePortals(m) {
        if (m.portalCool > 0) return;
        for (const p of S.portals) {
            for (const [from, to] of [[p.a, p.b], [p.b, p.a]]) {
                if (Math.hypot(m.x - from.x, m.y - from.y) < 30 + m.r * 0.3) {
                    FX.emit(from.x, from.y, 14, p.color, { speed: 3 });
                    m.x = to.x;
                    m.y = to.y;
                    m.portalCool = 1.2;
                    FX.emit(to.x, to.y, 14, p.color, { speed: 3 });
                    if (m.isPlayer) { cam.x = m.x; cam.y = m.y; flash("Whoosh!"); }
                    return;
                }
            }
        }
    }

    // ─── Moving ───
    // You start at BASE speed and every berry makes you a bit faster, up to
    // the cap (Speed Ramp climbs twice as fast and goes higher). Other
    // Milbils slow down a little as they grow.
    const BASE = 220;
    function speedUp() {
        return mode.speedRamp ? Math.min(2.6, 1 + S.berriesEaten * 0.01) : Math.min(2, 1 + S.berriesEaten * 0.005);
    }
    function maxSpeed(m) {
        if (m.isPlayer) return BASE * speedUp();
        return 240 * Math.pow(R0 / m.r, 0.2) * 0.86;
    }

    // (gx, gy) is where it wants to go, with length = how hard (0..1).
    function move(m, gx, gy, k, dt) {
        const top = maxSpeed(m) * k;
        const a = ease(m.isPlayer ? 9 : 6, dt);
        m.vx += (gx * top - m.vx) * a;
        m.vy += (gy * top - m.vy) * a;
        m.x += m.vx * dt;
        m.y += m.vy * dt;

        const pad = m.r * 0.7;
        if (m.x < S.lo + pad) { m.x = S.lo + pad; if (m.vx < 0) m.vx = 0; }
        if (m.x > S.hi - pad) { m.x = S.hi - pad; if (m.vx > 0) m.vx = 0; }
        if (m.y < S.lo + pad) { m.y = S.lo + pad; if (m.vy < 0) m.vy = 0; }
        if (m.y > S.hi - pad) { m.y = S.hi - pad; if (m.vy > 0) m.vy = 0; }
        if (S.walls.length) hitWalls(m);
    }

    // Looks and growth, for everyone, every frame.
    function animate(m, dt) {
        const sp = Math.hypot(m.vx, m.vy);
        m.walk += dt * (2 + sp / 16);
        m.tilt += (clamp(m.vx / 260, -1, 1) * 0.16 - m.tilt) * ease(8, dt);
        m.pulse = Math.max(0, m.pulse - dt * 3);
        m.r += (radiusFor(m.mass) - m.r) * ease(6, dt);
        if (m.portalCool > 0) m.portalCool -= dt;
    }

    // ─── Rival Milbils ───
    function think(m) {
        let fx = 0, fy = 0, scared = false, prey = null, preyD = Infinity;
        for (const o of [S.player].concat(S.rivals)) {
            if (o === m || !o.alive || o.dying) continue;
            const d = dist(m, o) || 1;
            if (o.r > m.r * EAT && d < o.r * 1.2 + 150) {
                const w = 1 - d / (o.r * 1.2 + 150);
                fx += ((m.x - o.x) / d) * w;
                fy += ((m.y - o.y) / d) * w;
                scared = true;
            } else if (m.r > o.r * EAT && d < m.r + 300 && d < preyD) {
                if (o.isPlayer && Math.random() > mode.chase) continue;
                preyD = d;
                prey = o;
            }
        }

        let gx, gy, k;
        if (scared) {
            const l = Math.hypot(fx, fy) || 1;
            gx = fx / l; gy = fy / l; k = 1;
        } else if (prey) {
            gx = (prey.x - m.x) / preyD; gy = (prey.y - m.y) / preyD;
            k = prey.isPlayer ? 0.82 : 0.95;
        } else {
            let bb = null, bd = 400;
            eachBerryNear(m.x, m.y, 320, (b) => {
                const d = Math.abs(b.x - m.x) + Math.abs(b.y - m.y);
                if (d < bd) { bd = d; bb = b; }
            });
            if (bb) {
                const d = Math.hypot(bb.x - m.x, bb.y - m.y) || 1;
                gx = (bb.x - m.x) / d; gy = (bb.y - m.y) / d; k = 0.72;
            } else {
                m.heading += rand(-0.7, 0.7);
                gx = Math.cos(m.heading); gy = Math.sin(m.heading); k = 0.5;
            }
        }

        // Keep off the edges, and inside the ring.
        const edge = 150 + m.r;
        if (m.x < S.lo + edge) gx += 0.8;
        if (m.x > S.hi - edge) gx -= 0.8;
        if (m.y < S.lo + edge) gy += 0.8;
        if (m.y > S.hi - edge) gy -= 0.8;
        if (S.ring && dist(m, S.ring) > S.ring.r - m.r - 90) {
            const d = dist(m, S.ring) || 1;
            gx += ((S.ring.x - m.x) / d) * 1.6;
            gy += ((S.ring.y - m.y) / d) * 1.6;
            k = 1;
        }
        const l = Math.hypot(gx, gy) || 1;
        m.gx = gx / l; m.gy = gy / l; m.gk = k;
    }

    // ─── Eating ───
    function eatBerry(m, b) {
        m.mass += b.gold ? 3 : 1;
        m.pulse = Math.min(1, m.pulse + 0.35);
        if (!m.isPlayer) return;

        const before = Math.floor(speedUp() * 10);
        S.berriesEaten++;
        if (Math.floor(speedUp() * 10) > before) { flash(`Faster! Speed ${Math.round(speedUp() * 100)}%`); m.pulse = 1; }
        S.combo = S.t - S.lastEat < 0.9 ? S.combo + 1 : 1;
        S.lastEat = S.t;
        S.score += b.gold ? 30 : 10;
        FX.emit(b.x, b.y, b.gold ? 14 : 6, b.gold ? "#fde047" : "#f87171", { speed: 1.4, life: 22 });
        if (b.gold) text("+30", b.x, b.y - 10, "#fde047");
        else if (S.combo % 25 === 0) { S.score += 50; text(`${S.combo} in a row! +50`, m.x, m.y - m.r * 1.6, "#fbbf24"); }

        if (mode.walls) {
            if (S.berriesEaten % 25 === 0 && S.walls.length < 14) { addWall(); flash("New wall!"); }
            if (S.berriesEaten % 40 === 0 && S.portals.length < 4) { addPortals(); flash("New portals!"); }
        }
    }

    const CELL = 160, CELLS = Math.ceil(BIGGEST / CELL);
    const grid = Array.from({ length: CELLS * CELLS }, () => []);
    const cellOf = (v) => clamp(Math.floor(v / CELL), 0, CELLS - 1);

    function fillGrid() {
        for (const c of grid) c.length = 0;
        for (const b of S.berries) grid[cellOf(b.y) * CELLS + cellOf(b.x)].push(b);
    }

    // Every berry within `rad` of (x, y), give or take a square.
    function eachBerryNear(x, y, rad, fn) {
        const x0 = cellOf(x - rad), x1 = cellOf(x + rad), y0 = cellOf(y - rad), y1 = cellOf(y + rad);
        for (let cy = y0; cy <= y1; cy++) {
            for (let cx = x0; cx <= x1; cx++) {
                const c = grid[cy * CELLS + cx];
                for (let i = 0; i < c.length; i++) if (!c[i].eaten && fn(c[i]) === false) return;
            }
        }
    }

    function updateBerries(dt) {
        const P = S.player;
        const pullR = 70 + Math.min(P.r, 110) * 1.6;   // berries this close float to you
        const ring = S.ring;
        S.berries = S.berries.filter((b) => !(b.die && S.t > b.die) && !(ring && dist(b, ring) > ring.r - 8));
        fillGrid();

        if (P.alive && !P.dying) {
            eachBerryNear(P.x, P.y, pullR, (b) => {
                const dx = P.x - b.x, dy = P.y - b.y, d = Math.hypot(dx, dy);
                if (d < pullR) {
                    const k = Math.min(1, ((380 * (1 - d / pullR) + 90) * dt) / (d || 1));
                    b.x += dx * k;
                    b.y += dy * k;
                }
            });
        }
        for (const m of [P].concat(S.rivals)) {
            if (!m.alive || m.dying) continue;
            const reach = m.r * 0.8 + BERRY_R;
            eachBerryNear(m.x, m.y, reach, (b) => {
                if (Math.hypot(m.x - b.x, m.y - b.y) < reach) { b.eaten = true; eatBerry(m, b); }
            });
        }
        S.berries = S.berries.filter((b) => !b.eaten);
        const want = berryTarget();
        const grown = S.size > S.filled + 2 ? S.filled : 0;
        while (S.berries.length < want) spawnBerry(false, grown);
        S.filled = S.size;
    }

    function feast() {
        const ms = [S.player].concat(S.rivals);
        for (let i = 0; i < ms.length; i++) {
            for (let j = i + 1; j < ms.length; j++) {
                const a = ms[i], b = ms[j];
                if (!a.alive || a.dying) break;
                if (!b.alive || b.dying) continue;
                const d = dist(a, b);
                const big = a.r >= b.r ? a : b, small = big === a ? b : a;
                if (big.r > small.r * EAT) {
                    if (d < big.r * 0.85) gobble(big, small);
                } else if (d > 0 && d < (a.r + b.r) * 0.55) {
                    // Same size: they bump instead.
                    const push = ((a.r + b.r) * 0.55 - d) / 2, nx = (b.x - a.x) / d, ny = (b.y - a.y) / d;
                    a.x -= nx * push; a.y -= ny * push;
                    b.x += nx * push; b.y += ny * push;
                }
            }
        }
    }

    function gobble(big, small) {
        small.dying = { by: big, t: 0 };
        big.mass += small.mass * 0.25 + 6;     // gobbling helps you grow, but not in giant leaps
        big.pulse = 1;
        FX.emit(small.x, small.y, 22, small.isPlayer ? "#ef4444" : "#fbbf24", { speed: 3, life: 30 });
        if (big.isPlayer) {
            const pts = 50 + Math.round(sizeOf(small) * 40);
            S.score += pts;
            S.gobbled++;
            text(`Gobbled ${small.name}! +${pts}`, small.x, small.y - small.r, "#4ade80");
            FX.shake(5);
        } else if (small.isPlayer) {
            FX.shake(14);
            S.end = { title: "Gobbled!", line: `${big.name} gobbled you up.` };
        } else if (mode.royale) {
            flash(`${big.name} gobbled ${small.name}!`);
        }
    }

    // Out of the ring too long (mode 4).
    function knockOut(m) {
        m.dying = { by: null, t: 0 };
        FX.emit(m.x, m.y, 20, "#f87171", { speed: 3 });
        if (m.isPlayer) {
            FX.shake(12);
            S.end = { title: "Out of the ring!", line: "Stay inside the circle next time." };
        } else {
            flash(`${m.name} is out!`);
        }
    }

    function text(t, x, y, color) { S.texts.push({ t, x, y, color, at: S.t }); }
    function flash(t) { S.flash = { t, at: S.t }; }

    // Where you're steering. The mouse is measured from your Milbil on screen,
    // and slows it down when it's on top of your Milbil.
    function steering() {
        const P = S.player;
        const sx = (P.x - cam.x) * cam.zoom + view.w / 2, sy = (P.y - cam.y) * cam.zoom + view.h / 2;
        return Input.vector(sx, sy, P.r * cam.zoom * 1.6);
    }

    // ─── One step of play ───
    function update(dt) {
        S.t += dt;
        const P = S.player;

        if (P.alive && !P.dying) {
            const v = steering();
            if (v.x || v.y) S.moved = true;
            move(P, v.x, v.y, 1, dt);
        }
        for (const m of S.rivals) {
            if (!m.alive || m.dying) continue;
            m.think -= dt;
            if (m.think <= 0) { think(m); m.think = rand(0.18, 0.38); }
            move(m, m.gx, m.gy, m.gk, dt);
        }
        for (const m of [P].concat(S.rivals)) {
            animate(m, dt);
            if (S.portals.length && m.alive && !m.dying) usePortals(m);
        }

        feast();

        if (S.ring) {
            if (S.t > 6) S.ring.r = Math.max(260, S.ring.r - ((START * 0.47 - 260) / (ROUND - 36)) * dt);
            for (const m of [P].concat(S.rivals)) {
                if (!m.alive || m.dying) continue;
                if (dist(m, S.ring) > S.ring.r) {
                    m.outsideT += dt;
                    m.mass = Math.max(0, m.mass - 3 * dt);
                    if (m.outsideT > 4) knockOut(m);
                } else {
                    m.outsideT = 0;
                }
            }
        }

        // The gobbled shrink away into whoever got them.
        for (const m of [P].concat(S.rivals)) {
            if (!m.dying) continue;
            m.dying.t += dt;
            if (m.dying.t >= 0.35 && m.alive) {
                m.alive = false;
                if (!m.isPlayer) S.respawns.push(S.t + rand(1.5, 3));
            }
        }
        S.rivals = S.rivals.filter((m) => m.alive);

        updateBerries(dt);

        for (let i = S.respawns.length - 1; i >= 0; i--) {
            if (S.t >= S.respawns[i]) { S.respawns.splice(i, 1); if (S.rivals.length < capNow()) respawnRival(); }
        }

        // The board grows as the crowd does, and as you do: the bigger you
        // are, the further the camera pulls back, so the board spreads out to
        // keep what you see about as busy as it was mid-game. Not in Battle
        // Royale, where the ring is what matters. It never shrinks back.
        if (!S.ring) {
            const want = clamp(START * Math.sqrt(S.rivals.length / mode.rivals) * pulledBack(), START, BIGGEST);
            if (want > S.grow) S.grow = want;
            if (S.size < S.grow - 0.5) {
                S.size += (S.grow - S.size) * ease(0.6, dt);
                S.lo = MID - S.size / 2;
                S.hi = MID + S.size / 2;
                const step = Math.floor((S.size - START) / 1000);
                if (step > S.grewStep) { S.grewStep = step; flash("The board is growing!"); }
            }
        }

        // New Milbils keep arriving, all round long.
        S.nextNew -= dt;
        if (S.nextNew <= 0) {
            S.nextNew = NEW_EVERY * rand(0.6, 1.4);
            if (S.rivals.length < capNow()) dropIn();
        }
        S.texts = S.texts.filter((x) => S.t - x.at < 1.2);

        const sp = Math.hypot(P.vx, P.vy);
        if (P.alive && !P.dying && sp > BASE * 1.15 && Math.random() < (sp / BASE - 1.1) * 1.5) {
            S.streaks.push({ x: P.x - (P.vx / sp) * P.r * 0.6 + rand(-P.r, P.r) * 0.7, y: P.y - (P.vy / sp) * P.r * 0.6 + rand(-P.r, P.r) * 0.7, dx: -P.vx / sp, dy: -P.vy / sp, at: S.t, len: P.r * rand(0.8, 1.6) });
        }
        S.streaks = S.streaks.filter((k) => S.t - k.at < 0.35);

        const trail = Shop.getActiveTrail().trailColor;
        if (trail && P.alive && Math.hypot(P.vx, P.vy) > 40) {
            FX.emitTrail(P.x + rand(-P.r, P.r) * 0.4, P.y + P.r * 0.9, trail);
        }
        FX.update();

        const left = ROUND - S.t;
        if (left <= 60 && !S.warned[60]) { S.warned[60] = true; flash("1 minute left!"); }
        if (left <= 10 && !S.warned[10]) { S.warned[10] = true; flash("10 seconds left!"); }

        if (!P.alive) finish();
        else if (left <= 0 && !P.dying) timeUp();
    }

    // You lasted the whole five minutes.
    function timeUp() {
        S.score += 100;
        const size = sizeOf(S.player).toFixed(1);
        S.end = mode.royale
            ? { title: "Time's up!", line: `You stayed in the ring, at size ${size}×!`, win: true }
            : { title: "Time's up!", line: `You grew to size ${size}× and gobbled ${S.gobbled} Milbil${S.gobbled === 1 ? "" : "s"}.`, win: true };
        FX.emit(S.player.x, S.player.y, 40, "#fde047", { speed: 4, life: 40 });
        finish();
    }

    function finish() {
        if (S.state === "dead") return;
        S.state = "dead";
        S.deadAt = performance.now();
        S.coins = Math.floor(S.score / mode.coinsDiv);
        if (S.coins > 0) Shop.addCoins(S.coins);
        const k = "v" + mode.n;
        if (S.score > (best[k] || 0)) { best[k] = S.score; S.newBest = true; saveBest(); }
        lockPicker();
    }

    // ─── Camera ───
    const targetZoom = () => clamp(1 / pulledBack(), 0.12, 1) * Math.pow(Math.sqrt(view.w * view.h) / 430, 0.7);

    function follow(dt) {
        const P = S.player;
        const f = P.dying && P.dying.by ? P.dying.by : P;
        const tx = f.x + f.vx * 0.18, ty = f.y + f.vy * 0.18;
        const a = ease(5, dt);
        cam.x += (tx - cam.x) * a;
        cam.y += (ty - cam.y) * a;
        cam.zoom += (targetZoom() - cam.zoom) * ease(2.2, dt);
    }

    // ─── Drawing ───
    function resize() {
        const cssW = Math.round(Math.min(wrap.clientWidth || 420, 900));
        const cssH = Math.round(Math.max(300, Math.min(cssW, window.innerHeight * 0.86)));
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        view.w = cssW; view.h = cssH; view.dpr = dpr;
        canvas.style.width = cssW + "px";
        canvas.style.height = cssH + "px";
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
    }

    function render() {
        const { w, h, dpr } = view;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.fillStyle = "#05060c";
        g.fillRect(0, 0, w, h);

        g.save();
        FX.applyShake(g);
        g.translate(w / 2, h / 2);
        g.scale(cam.zoom, cam.zoom);
        g.translate(-cam.x, -cam.y);
        const vw = w / 2 / cam.zoom + 160, vh = h / 2 / cam.zoom + 160;
        const box = { x0: cam.x - vw, x1: cam.x + vw, y0: cam.y - vh, y1: cam.y + vh };

        drawFloor(box);
        if (S.ring) drawRing();
        drawWalls();
        drawPortals();
        drawBerries(box);
        drawStreaks();
        drawMilbils(box);
        FX.draw(g);
        drawTexts();
        g.restore();

        drawHud();
        drawStick();
        drawOverlay();
    }

    function drawFloor(box) {
        g.save();
        roundRect(g, S.lo, S.lo, S.size, S.size, 90);
        const floor = g.createRadialGradient(MID, MID, 80, MID, MID, S.size * 0.75);
        floor.addColorStop(0, "#161f46");
        floor.addColorStop(0.6, "#0d1330");
        floor.addColorStop(1, "#080b1d");
        g.fillStyle = floor;
        g.fill();
        g.clip();
        const tx0 = Math.floor((box.x0 - 160) / TILE), tx1 = Math.floor((box.x1 + 160) / TILE);
        const ty0 = Math.floor((box.y0 - 160) / TILE), ty1 = Math.floor((box.y1 + 160) / TILE);
        for (let ty = ty0; ty <= ty1; ty++) {
            for (let tx = tx0; tx <= tx1; tx++) {
                const ox = tx * TILE, oy = ty * TILE;
                for (let i = 0; i < BOKEH.length; i++) {
                    const d = BOKEH[i];
                    const x = ox + d.x + Math.sin(T * 0.15 + d.p) * 30, y = oy + d.y + Math.cos(T * 0.12 + d.p) * 30;
                    if (x + d.r < box.x0 || x - d.r > box.x1 || y + d.r < box.y0 || y - d.r > box.y1) continue;
                    g.drawImage(DOTS[d.c], x - d.r, y - d.r, d.r * 2, d.r * 2);
                }
                if (cam.zoom < 0.5) continue;      // too small to see when you're zoomed far out
                g.fillStyle = "#ffffff";
                for (const sp of SPECKS) {
                    const x = ox + sp.x, y = oy + sp.y;
                    if (x < box.x0 || x > box.x1 || y < box.y0 || y > box.y1) continue;
                    g.globalAlpha = 0.12 + 0.12 * Math.sin(T * 1.3 + sp.p);
                    g.beginPath();
                    g.arc(x, y, sp.s, 0, Math.PI * 2);
                    g.fill();
                }
                g.globalAlpha = 1;
            }
        }
        g.globalAlpha = 1;
        g.restore();

        roundRect(g, S.lo, S.lo, S.size, S.size, 90);
        g.strokeStyle = withAlpha(mode.color, 0.16);
        g.lineWidth = 22 / cam.zoom;
        g.stroke();
        g.strokeStyle = withAlpha(mode.color, 0.75);
        g.lineWidth = 2.5 / cam.zoom;
        g.stroke();
    }

    function drawRing() {
        const r = S.ring;
        g.save();
        g.beginPath();
        g.rect(-2000, -2000, BIGGEST + 4000, BIGGEST + 4000);
        g.arc(r.x, r.y, r.r, 0, Math.PI * 2, true);
        g.fillStyle = "rgba(127,29,29,0.32)";
        g.fill("evenodd");
        const pulse = 0.55 + 0.25 * Math.sin(T * 4);
        g.beginPath();
        g.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        g.strokeStyle = `rgba(248,113,113,${pulse * 0.3})`;
        g.lineWidth = 24 / cam.zoom;
        g.stroke();
        g.strokeStyle = `rgba(254,202,202,${pulse})`;
        g.lineWidth = 3 / cam.zoom;
        g.stroke();
        g.restore();
    }

    function drawWalls() {
        if (!S.walls.length) return;
        g.save();
        g.lineCap = "round";
        for (const w of S.walls) {
            const p = backOut(clamp((S.t - w.born) / 0.5, 0, 1));
            const cx = (w.x1 + w.x2) / 2, cy = (w.y1 + w.y2) / 2;
            const x1 = cx + (w.x1 - cx) * p, y1 = cy + (w.y1 - cy) * p, x2 = cx + (w.x2 - cx) * p, y2 = cy + (w.y2 - cy) * p;
            const seg = () => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
            g.strokeStyle = "rgba(192,132,252,0.16)"; g.lineWidth = w.w * 2 + 22; seg();
            g.strokeStyle = "#1e1b3a"; g.lineWidth = w.w * 2; seg();
            g.strokeStyle = "#3b3470"; g.lineWidth = w.w * 2 - 8; seg();
            g.strokeStyle = "rgba(216,180,254,0.55)"; g.lineWidth = 3; seg();
        }
        g.restore();
    }

    function drawPortals() {
        for (const p of S.portals) {
            const grow = backOut(clamp((S.t - p.born) / 0.6, 0, 1));
            for (const [pt, dir] of [[p.a, 1], [p.b, -1]]) {
                g.save();
                g.translate(pt.x, pt.y);
                g.scale(grow, grow);
                const gr = g.createRadialGradient(0, 0, 4, 0, 0, 56);
                gr.addColorStop(0, withAlpha(p.color, 0.65));
                gr.addColorStop(0.55, withAlpha(p.color, 0.2));
                gr.addColorStop(1, withAlpha(p.color, 0));
                g.fillStyle = gr;
                g.beginPath(); g.arc(0, 0, 56, 0, Math.PI * 2); g.fill();
                g.strokeStyle = p.color;
                g.lineWidth = 4;
                g.lineCap = "round";
                for (let i = 0; i < 3; i++) {
                    const a = T * 2.4 * dir + (i * Math.PI * 2) / 3;
                    g.beginPath(); g.arc(0, 0, 30 - i * 6, a, a + 1.6); g.stroke();
                }
                g.restore();
            }
        }
    }

    function drawBerries(box) {
        for (const b of S.berries) {
            if (b.x < box.x0 || b.x > box.x1 || b.y < box.y0 || b.y > box.y1) continue;
            const pop = b.born < 0 ? 1 : backOut(clamp((S.t - b.born) / 0.35, 0, 1));
            const R = BERRY_R * (b.gold ? 1.3 : 1) * pop;
            const size = (R / 20) * 96;
            const y = b.y + Math.sin(T * 2.2 + b.phase) * 1.6;
            let alpha = 1;
            if (b.die) {
                const left = b.die - S.t;
                if (left < 2) alpha = 0.55 + 0.45 * Math.sin(T * 18);
                g.strokeStyle = "rgba(253,224,71,0.8)";
                g.lineWidth = 2;
                g.beginPath();
                g.arc(b.x, y, R + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(left / mode.goldenLife, 0, 1));
                g.stroke();
            }
            g.globalAlpha = alpha;
            g.drawImage(b.gold ? BERRY.gold : BERRY.red, b.x - size / 2, y - size / 2, size, size);
            g.globalAlpha = 1;
        }
    }

    function drawStreaks() {
        if (!S.streaks.length) return;
        g.save();
        g.lineCap = "round";
        g.lineWidth = Math.max(1.5, 2.5 / cam.zoom);
        for (const k of S.streaks) {
            const p = (S.t - k.at) / 0.35;
            g.strokeStyle = withAlpha(glowColor(), 0.55 * (1 - p));
            g.beginPath();
            g.moveTo(k.x, k.y);
            g.lineTo(k.x + k.dx * k.len * (0.4 + p), k.y + k.dy * k.len * (0.4 + p));
            g.stroke();
        }
        g.restore();
    }

    function glowColor() {
        const s = Shop.getActiveSkin();
        return s.color === "rainbow" ? `hsl(${Math.round(T * 80) % 360},90%,62%)` : s.color;
    }

    function drawMilbils(box) {
        const P = S.player;
        const list = S.rivals.concat([P]).filter((m) => m.alive && m.x + m.r * 2 > box.x0 && m.x - m.r * 2 < box.x1 && m.y + m.r * 2 > box.y0 && m.y - m.r * 2 < box.y1);
        list.sort((a, b) => a.r - b.r);
        for (const m of list) drawMilbil(m);
    }

    function drawMilbil(m) {
        const P = S.player;
        let x = m.x, y = m.y, scale = 1, alpha = 1;
        if (m.born >= 0) scale *= backOut(clamp((S.t - m.born) / 0.4, 0, 1));
        if (m.dying) {
            const p = clamp(m.dying.t / 0.35, 0, 1);
            scale *= 1 - p;
            if (m.dying.by) { x += (m.dying.by.x - x) * p; y += (m.dying.by.y - y) * p; }
            alpha = 1 - p * 0.5;
        }
        scale *= 1 + 0.12 * Math.sin(m.pulse * Math.PI);
        const r = m.r * scale;
        if (r < 0.5) return;
        const moving = Math.hypot(m.vx, m.vy) > 25;
        const bob = moving ? Math.abs(Math.sin(m.walk * 2)) * -0.09 * r : Math.sin(T * 2 + m.walk) * 0.03 * r;
        const squash = moving ? Math.sin(m.walk * 4) * 0.035 : 0;

        g.save();
        g.globalAlpha = alpha;

        // shadow
        g.fillStyle = "rgba(0,0,0,0.32)";
        g.beginPath();
        g.ellipse(x, y + r * 1.15, r * 0.8, r * 0.2, 0, 0, Math.PI * 2);
        g.fill();

        if (m.isPlayer) {
            const col = glowColor();
            const gr = g.createRadialGradient(x, y, r * 0.2, x, y, r * 2.1);
            gr.addColorStop(0, withAlpha(col, 0.5 + 0.1 * Math.sin(T * 3)));
            gr.addColorStop(0.5, withAlpha(col, 0.18));
            gr.addColorStop(1, withAlpha(col, 0));
            g.fillStyle = gr;
            g.beginPath(); g.arc(x, y, r * 2.1, 0, Math.PI * 2); g.fill();
        } else if (P.alive && !m.dying) {
            // red: it can gobble you; green: you can gobble it
            const threat = m.r > P.r * EAT, food = P.r > m.r * EAT;
            if (threat || food) {
                g.strokeStyle = threat ? "rgba(248,113,113,0.7)" : "rgba(74,222,128,0.6)";
                g.lineWidth = Math.max(2, 3 / cam.zoom);
                g.setLineDash(threat ? [] : [6 / cam.zoom, 6 / cam.zoom]);
                g.beginPath();
                g.ellipse(x, y + r * 1.1, r * 0.95, r * 0.3, 0, 0, Math.PI * 2);
                g.stroke();
                g.setLineDash([]);
            }
        }

        if (m.born >= 0 && S.t - m.born < 0.7 && !m.dying) {
            const p = (S.t - m.born) / 0.7;
            g.strokeStyle = `rgba(253,224,71,${0.85 * (1 - p)})`;
            g.lineWidth = Math.max(2, 3 / cam.zoom);
            g.beginPath();
            g.arc(x, y, m.r * (0.8 + p * 1.6), 0, Math.PI * 2);
            g.stroke();
        }

        const spr = Cast.sprite(m.id);
        g.translate(x, y + bob);
        g.rotate(m.tilt);
        g.scale(1 - squash, 1 + squash);
        if (spr) {
            const H = r * 2.5, W = H * (spr.width / spr.height);
            g.drawImage(spr, -W / 2, -H * 0.53, W, H);
        } else {
            roundRect(g, -r * 0.55, -r * 1.1, r * 1.1, r * 1.9, r * 0.12);
            g.strokeStyle = "#a5b4fc";
            g.lineWidth = r * 0.08;
            g.stroke();
        }
        g.restore();

        // names
        if (!m.dying) {
            const fs = 12 / cam.zoom;
            g.font = `700 ${fs}px -apple-system, system-ui, sans-serif`;
            g.textAlign = "center";
            g.fillStyle = m.isPlayer ? withAlpha("#fde047", 0.9) : "rgba(226,232,240,0.7)";
            g.fillText(m.isPlayer ? "You" : m.name, x, y - r * 1.5 + bob);
        }
    }

    function drawTexts() {
        g.textAlign = "center";
        for (const t of S.texts) {
            const p = (S.t - t.at) / 1.2;
            g.globalAlpha = 1 - p;
            g.fillStyle = t.color;
            g.font = `800 ${15 / cam.zoom}px -apple-system, system-ui, sans-serif`;
            g.fillText(t.t, t.x, t.y - p * 40 / cam.zoom);
        }
        g.globalAlpha = 1;
    }

    function label(t, x, y, color, size, align) {
        g.font = `700 ${size}px -apple-system, system-ui, sans-serif`;
        g.textAlign = align || "left";
        g.fillStyle = "rgba(0,0,0,0.45)";
        g.fillText(t, x + 1, y + 1);
        g.fillStyle = color;
        g.fillText(t, x, y);
    }

    function drawHud() {
        const { w, h } = view;
        const P = S.player;
        if (S.state !== "ready") label(`Size ${sizeOf(P).toFixed(1)}×`, 12, 22, "#e2e8f0", 14);
        drawMinimap();

        const left = Math.max(0, ROUND - S.t), secs = Math.ceil(left);
        const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
        const hurry = left <= 10 && S.state === "playing";
        if (hurry) g.globalAlpha = 0.7 + 0.3 * Math.abs(Math.sin(T * 5));
        label(clock, w / 2, 26, hurry ? "#f87171" : left <= 30 ? "#fbbf24" : "#e2e8f0", hurry ? 24 : 19, "center");
        g.globalAlpha = 1;

        if (S.state === "playing") {
            if (S.combo >= 5 && S.t - S.lastEat < 0.9) label(`${S.combo} in a row`, 12, h - 12, "#fbbf24", 13);
            let info = "";
            info = `Speed ${Math.round(speedUp() * 100)}%`;
            if (mode.walls) info += ` · Walls ${S.walls.length}`;
            info += ` · ${S.rivals.length} Milbils`;
            if (info) label(info, w - 12, h - 12, "#94a3b8", 12, "right");

            if (S.flash && S.t - S.flash.at < 1.6) {
                g.globalAlpha = 1 - (S.t - S.flash.at) / 1.6;
                label(S.flash.t, w / 2, 54, "#ffffff", 16, "center");
                g.globalAlpha = 1;
            }
            if (S.ring && P.outsideT > 0 && !P.dying) {
                label(`Back into the ring! ${Math.ceil(4 - P.outsideT)}`, w / 2, h / 2 - P.r * cam.zoom * 1.8, "#fecaca", 18, "center");
            }
            if (!S.moved && S.t < 6) {
                g.globalAlpha = 0.6 + 0.3 * Math.sin(T * 4);
                label(isTouch ? "Slide your finger the way you want to go" : "Point the mouse where you want to go", w / 2, h - 18, "#e2e8f0", 13, "center");
                g.globalAlpha = 1;
            }
        }
    }

    function drawMinimap() {
        const s = Math.round(Math.min(120, view.w * 0.2)), x0 = view.w - s - 10, y0 = 10, k = s / S.size, lo = S.lo;
        g.save();
        roundRect(g, x0, y0, s, s, 10);
        g.fillStyle = "rgba(5,8,20,0.6)";
        g.fill();
        g.strokeStyle = "rgba(255,255,255,0.14)";
        g.lineWidth = 1;
        g.stroke();
        g.clip();
        if (S.ring) {
            g.beginPath();
            g.arc(x0 + (S.ring.x - lo) * k, y0 + (S.ring.y - lo) * k, S.ring.r * k, 0, Math.PI * 2);
            g.strokeStyle = "rgba(248,113,113,0.85)";
            g.stroke();
        }
        const vw = view.w / cam.zoom, vh = view.h / cam.zoom;
        g.strokeStyle = "rgba(255,255,255,0.22)";
        g.strokeRect(x0 + (cam.x - vw / 2 - lo) * k, y0 + (cam.y - vh / 2 - lo) * k, vw * k, vh * k);
        const P = S.player;
        for (const m of S.rivals) {
            if (!m.alive || m.dying) continue;
            g.fillStyle = m.r > P.r * EAT ? "#f87171" : P.r > m.r * EAT ? "#4ade80" : "#cbd5e1";
            g.beginPath(); g.arc(x0 + (m.x - lo) * k, y0 + (m.y - lo) * k, Math.max(1.6, m.r * k * 1.3), 0, Math.PI * 2); g.fill();
        }
        if (P.alive) {
            g.fillStyle = "#fde047";
            g.beginPath(); g.arc(x0 + (P.x - lo) * k, y0 + (P.y - lo) * k, Math.max(2.6, P.r * k * 1.3), 0, Math.PI * 2); g.fill();
        }
        g.restore();
    }

    function drawStick() {
        const st = Input.stick();
        if (!st || S.state !== "playing") return;
        g.save();
        g.fillStyle = "rgba(255,255,255,0.07)";
        g.strokeStyle = "rgba(255,255,255,0.25)";
        g.lineWidth = 2;
        g.beginPath(); g.arc(st.ax, st.ay, st.r, 0, Math.PI * 2); g.fill(); g.stroke();
        const gr = g.createRadialGradient(st.kx - 6, st.ky - 6, 2, st.kx, st.ky, 22);
        gr.addColorStop(0, "rgba(255,255,255,0.75)");
        gr.addColorStop(1, withAlpha(mode.color, 0.45));
        g.fillStyle = gr;
        g.beginPath(); g.arc(st.kx, st.ky, 22, 0, Math.PI * 2); g.fill();
        g.restore();
    }

    function drawOverlay() {
        if (S.state === "playing") return;
        const { w, h } = view;
        g.fillStyle = "rgba(4,6,14,0.6)";
        g.fillRect(0, 0, w, h);

        const c = Cast.get(chosen);
        let title, lines;
        if (S.state === "ready") {
            title = mode.name;
            lines = [`You're ${c.name}!`, mode.royale ? "Stay in the ring for 5 minutes" : "You have 5 minutes to grow as big as you can",
                isTouch ? "Tap, or slide your finger, to start" : "Click to start, then point the mouse"];
        } else if (S.state === "paused") {
            title = "Paused";
            lines = [isTouch ? "Tap to carry on" : "Click or press Space to carry on"];
        } else {
            const e = S.end || { title: "Game over", line: "" };
            title = e.title;
            lines = [e.line, `Score ${S.score}` + (S.coins ? `  ·  +${S.coins} coins` : "") + (S.newBest ? "  ·  New best!" : ""),
                isTouch ? "Tap to play again" : "Click to play again"];
        }

        const cw = Math.min(330, w - 36), ch = 150 + lines.length * 22, x0 = (w - cw) / 2, y0 = (h - ch) / 2;
        g.save();
        roundRect(g, x0, y0, cw, ch, 20);
        g.fillStyle = "rgba(12,16,36,0.9)";
        g.fill();
        g.strokeStyle = withAlpha(mode.color, 0.55);
        g.lineWidth = 1.5;
        g.stroke();

        const spr = Cast.sprite(chosen);
        if (spr) {
            const H = 92, W = H * (spr.width / spr.height), bob = Math.sin(T * 3) * 4;
            g.drawImage(spr, w / 2 - W / 2, y0 + 12 + bob, W, H);
        }
        const titleColor = S.state === "dead" ? (S.end && S.end.win ? "#fde047" : "#f87171") : mode.color;
        label(title, w / 2, y0 + 130, titleColor, 24, "center");
        lines.forEach((t, i) => label(t, w / 2, y0 + 156 + i * 22, i === 0 ? "#e2e8f0" : "#94a3b8", 14, "center"));
        g.restore();
    }

    // ─── Page controls ───
    function start() {
        if (S.state === "ready") S.state = "playing";
        else if (S.state === "paused") S.state = "playing";
        else if (S.state === "dead") {
            if (performance.now() - S.deadAt < 700) return;   // a finger still sliding when you're gobbled
            newGame(mode);
            S.state = "playing";
        }
        lockPicker();
    }

    function togglePause() {
        if (S.state === "playing") S.state = "paused";
        else if (S.state === "paused") S.state = "playing";
        lockPicker();
    }

    function highlightMode() {
        document.querySelectorAll(".version-btn").forEach((b) => b.classList.toggle("active", +b.dataset.mode === mode.n));
        $("version-info").innerHTML = `<strong>${mode.name}:</strong> ${mode.desc}` + (mode.royale ? "" : " New Milbils keep arriving and the board grows. Rounds last 5 minutes.");
    }

    function buildModes() {
        const bar = $("version-bar");
        bar.innerHTML = "";
        MODES.forEach((m) => {
            const b = document.createElement("button");
            b.className = "version-btn";
            b.type = "button";
            b.dataset.mode = m.n;
            b.textContent = `v${m.n} — ${m.name}`;
            b.onclick = () => { newGame(m); $("shop-panel").classList.add("hidden"); };
            bar.appendChild(b);
        });
    }

    function buildPicker() {
        const el = $("picker");
        el.innerHTML = "";
        Cast.CAST.forEach((c) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "pick" + (c.id === chosen ? " on" : "");
            b.dataset.id = c.id;
            b.title = c.name + (c.greta ? " (Greta's drawing)" : "");
            b.innerHTML = `<img src="${Cast.url(c.id)}" alt="" draggable="false"><span>${c.name}</span>` + (c.greta ? "<i>★</i>" : "");
            b.onclick = () => choose(c.id);
            el.appendChild(b);
        });
        showPicked();
        const on = el.querySelector(".pick.on");
        if (on) el.scrollLeft = on.offsetLeft - el.clientWidth / 2 + on.clientWidth / 2;
    }

    function showPicked() {
        const c = Cast.get(chosen);
        $("picked-name").textContent = c.name + (c.greta ? " ★ Greta's drawing" : "");
    }

    function choose(id) {
        if (S.state === "playing" || S.state === "paused") return;
        chosen = id;
        try { localStorage.setItem(CHOSEN_KEY, id); } catch (e) {}
        document.querySelectorAll(".pick").forEach((b) => b.classList.toggle("on", b.dataset.id === id));
        showPicked();
        Cast.load(id).then(() => { if (!$("shop-panel").classList.contains("hidden")) renderShop(); });
        newGame(mode);
    }

    function lockPicker() {
        const busy = S && (S.state === "playing" || S.state === "paused");
        $("picker").classList.toggle("locked", !!busy);
        $("picker-note").textContent = busy ? "Pick another after this game" : "Tap one to play as it";
    }

    function renderShop() {
        const panel = $("shop-content");
        let html = '<div class="shop-section"><h3>Glows</h3><div class="shop-grid">';
        Shop.getSkins().forEach((s) => {
            const on = Shop.getEquipped().skin === s.id;
            const cls = on ? "shop-item equipped" : s.owned ? "shop-item owned" : "shop-item";
            const act = on ? '<span class="shop-badge">Equipped</span>'
                : s.owned ? `<button onclick="MillbillShop.equipSkin('${s.id}');window._mbRenderShop()">Equip</button>`
                : `<button onclick="var r=MillbillShop.buySkin('${s.id}');if(!r.ok)alert(r.msg);window._mbRenderShop()">Buy ${s.price}</button>`;
            html += `<div class="${cls}"><canvas class="shop-glow" width="128" height="112" data-skin="${s.id}"></canvas><div class="shop-name">${s.name}</div><div class="shop-desc">${s.desc}</div>${act}</div>`;
        });
        html += '</div></div><div class="shop-section"><h3>Trails</h3><div class="shop-grid">';
        Shop.getTrails().forEach((t) => {
            const on = Shop.getEquipped().trail === t.id;
            const cls = on ? "shop-item equipped" : t.owned ? "shop-item owned" : "shop-item";
            const act = on ? '<span class="shop-badge">Equipped</span>'
                : t.owned ? `<button onclick="MillbillShop.equipTrail('${t.id}');window._mbRenderShop()">Equip</button>`
                : `<button onclick="var r=MillbillShop.buyTrail('${t.id}');if(!r.ok)alert(r.msg);window._mbRenderShop()">Buy ${t.price}</button>`;
            html += `<div class="${cls}"><div class="shop-preview" style="background:${t.trailColor || "#333"}"></div><div class="shop-name">${t.name}</div><div class="shop-desc">${t.desc}</div>${act}</div>`;
        });
        html += '</div></div><div class="shop-section"><h3>Power-Ups (coming soon)</h3><div class="shop-grid">';
        Shop.getPowerups().forEach((p) => {
            html += `<div class="shop-item"><div class="shop-name">${p.name} (${p.owned}/${p.max})</div><div class="shop-desc">${p.desc}</div>` +
                `<button onclick="var r=MillbillShop.buyPowerup('${p.id}');if(!r.ok)alert(r.msg);window._mbRenderShop()">${p.price} coins</button></div>`;
        });
        html += "</div></div>";
        panel.innerHTML = html;

        const spr = Cast.sprite(chosen);
        panel.querySelectorAll("canvas.shop-glow").forEach((c) => {
            const skin = Shop.getSkins().find((s) => s.id === c.dataset.skin);
            const x = c.getContext("2d"), W = c.width, H = c.height;
            const gr = x.createRadialGradient(W / 2, H * 0.55, 4, W / 2, H * 0.55, H * 0.55);
            if (skin.color === "rainbow") {
                gr.addColorStop(0, "hsla(330,90%,65%,0.85)");
                gr.addColorStop(0.45, "hsla(190,90%,60%,0.4)");
                gr.addColorStop(1, "hsla(60,90%,60%,0)");
            } else {
                gr.addColorStop(0, withAlpha(skin.color, 0.8));
                gr.addColorStop(0.5, withAlpha(skin.color, 0.25));
                gr.addColorStop(1, withAlpha(skin.color, 0));
            }
            x.fillStyle = gr;
            x.fillRect(0, 0, W, H);
            if (spr) {
                const h = H * 0.84, w = h * (spr.width / spr.height);
                x.drawImage(spr, W / 2 - w / 2, H * 0.06, w, h);
            }
        });
        $("coins-display").textContent = Shop.getCoins();
    }

    window._mbRenderShop = renderShop;

    function toggleShop() {
        const panel = $("shop-panel");
        panel.classList.toggle("hidden");
        if (!panel.classList.contains("hidden")) {
            if (S.state === "playing") togglePause();
            renderShop();
        }
    }

    function hud() {
        $("score").textContent = S.score;
        $("high-score").textContent = Math.max(best["v" + mode.n] || 0, S.score);
        $("coins-display").textContent = Shop.getCoins();
    }

    // ─── Start up ───
    let last = performance.now();
    function frame(now) {
        requestAnimationFrame(frame);
        const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
        last = now;
        T += dt;
        if (S.state === "ready") {
            const v = steering();
            if ((v.x || v.y) && v.src !== "mouse") start();
        }
        if (S.state === "playing") update(dt);
        else for (const m of [S.player].concat(S.rivals)) animate(m, dt);
        follow(dt);
        render();
        hud();
    }

    Input.attach(canvas, {
        onTap: () => { if (S.state !== "playing") start(); },
    });
    document.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { start(); e.preventDefault(); }
        if (e.key === " ") { togglePause(); e.preventDefault(); }
    });
    document.addEventListener("visibilitychange", () => {
        if (document.hidden && S.state === "playing") togglePause();
    });
    $("btn-play").onclick = start;
    $("btn-pause").onclick = togglePause;
    $("btn-shop").onclick = toggleShop;
    window.addEventListener("resize", resize);

    window.MillbillGame = {
        chosen: () => chosen, modes: MODES, state: () => S, newGame: (n) => newGame(MODES[n - 1]), start,
        step: (dt) => { if (S.state === "playing") { update(dt); follow(dt); } },   // for testing without the screen
    };

    resize();
    buildModes();
    newGame(MODES[0]);
    buildPicker();
    Cast.load(chosen);
    requestAnimationFrame(frame);
})();
