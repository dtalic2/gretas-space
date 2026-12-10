/**
 * Drawing Milbils.
 *
 * Milbils are Greta's own creatures, drawn the way she draws them: glowing
 * neon lines on black, a tall box with a line across the middle (face on top,
 * tummy below), stick arms and stick legs. This game's line of Milbils is the
 * snake: your Milbil leads, and every berry adds another one to the line.
 *
 *   - The leader is you: bigger, a small upright eye and a big leaf-shaped
 *     eye looking where it's going, a grin across two teeth, one arm waving.
 *   - The rest take turns being five of Greta's drawings: Chomp (cross
 *     eyebrows, two big teeth), Hattie (a hat), Sunny (two big round eyes and
 *     a pattern on the tummy), Petal (happy eyes, holding up a flower) and
 *     Scoop (a tuft of hair, holding an ice cream).
 *   - Everyone in the line holds their arms out, hand to hand.
 *
 * A neon line is three passes with a blurred glow, too slow to draw for a
 * hundred Milbils every frame, so each look is baked into a small sprite the
 * first time it's needed and reused after that.
 *
 *   MillbillArt.drawOnGrid(g, cells, dir, gs, skin, opts)   for the game boards
 *   MillbillArt.draw(g, points, opts)   points are pixel centres, leader first
 *   MillbillArt.drawBerry(g, x, y, r, color)   the food
 *   MillbillArt.drawPreview(canvas, skin)       a little line for the shop
 */
window.MillbillArt = (function () {
    const FRAMES = 4;          // walk cycle
    const BAKE = 2;            // sprites are baked at 2x and drawn at 1x
    const PAD = 40;            // design units of room round the 100-unit cell
    const LEAD_SCALE = 1.35;
    const FOLLOWERS = ["chomp", "hattie", "sunny", "petal", "scoop"];

    // The sketches' own neon colours, for faces and the things they hold.
    const INK = {
        lime: "#a3e635", cyan: "#22d3ee", purple: "#c084fc", pink: "#f472b6",
        yellow: "#fde047", legs: "#fb7185", green: "#4ade80", blue: "#3b82f6",
        cone: "#f59e0b", scoop: "#f9a8d4", inside: "rgba(6,6,12,0.94)",
    };

    const cache = new Map();

    // ── Neon primitives (design units; k = sprite pixels per unit) ──

    function line(pts, close) {
        const p = new Path2D();
        p.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
        if (close) p.closePath();
        return p;
    }

    function oval(x, y, rx, ry, rot) {
        const p = new Path2D();
        p.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2);
        return p;
    }

    function neon(c, path, color, w, k, glow) {
        glow = glow == null ? 1 : glow;
        c.save();
        c.lineCap = "round";
        c.lineJoin = "round";
        c.strokeStyle = color;
        c.shadowColor = color;
        c.globalAlpha = 0.35; c.shadowBlur = 9 * k * glow; c.lineWidth = w * 2.2; c.stroke(path);
        c.globalAlpha = 1;    c.shadowBlur = 4 * k * glow; c.lineWidth = w;       c.stroke(path);
        c.strokeStyle = "#fff";
        c.globalAlpha = 0.7;  c.shadowBlur = 0;            c.lineWidth = w * 0.35; c.stroke(path);
        c.restore();
    }

    function dot(c, x, y, r, color, k) {
        c.save();
        c.fillStyle = color;
        c.shadowColor = color;
        c.shadowBlur = 5 * k;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
        c.restore();
    }

    // ── One Milbil, in a 100x100 cell ──

    function milbil(c, k, kind, pal, frame, look) {
        const ph = (frame / FRAMES) * Math.PI * 2;
        const kick = Math.sin(ph) * 5;
        const hop = -Math.abs(Math.cos(ph)) * 2.5;
        const wave = Math.sin(ph) * 6;

        c.save();
        c.translate(0, hop);

        // legs, mid-step
        neon(c, line([[40, 71], [39 - kick * 0.3, 85], [33 - kick, 94]]), pal.legs, 5, k);
        neon(c, line([[60, 71], [61 + kick * 0.3, 85], [67 + kick, 94]]), pal.legs, 5, k);

        // left arm, out to hold the next hand
        neon(c, line([[25, 42], [12, 39 + kick * 0.3], [1, 41]]), pal.arms, 5, k);

        // right arm: waving for the leader, holding something for Petal and
        // Scoop, out to the side for everyone else
        if (kind === "lead") {
            const hx = 93 + wave * 0.5, hy = 13 - wave * 0.3;
            neon(c, line([[75, 42], [87, 31], [hx, hy]]), pal.arms, 5, k);
            const fingers = new Path2D();
            for (const [fx, fy] of [[hx - 6, hy - 8], [hx + 1, hy - 10], [hx + 7, hy - 6]]) {
                fingers.moveTo(hx, hy); fingers.lineTo(fx, fy);
            }
            neon(c, fingers, INK.cyan, 3.5, k);
        } else if (kind === "petal") {
            neon(c, line([[75, 42], [86, 28], [89 + wave * 0.3, 14]]), pal.arms, 5, k);
            const fx = 89 + wave * 0.3, fy = 8;
            for (let a = 0; a < 5; a++) {
                const ang = (a / 5) * Math.PI * 2 - Math.PI / 2;
                dot(c, fx + Math.cos(ang) * 5, fy + Math.sin(ang) * 5, 3.6, INK.pink, k);
            }
            dot(c, fx, fy, 3, INK.yellow, k);
        } else if (kind === "scoop") {
            neon(c, line([[75, 42], [86, 41], [92, 44]]), pal.arms, 5, k);
            neon(c, line([[86, 38], [97, 38], [91.5, 52]], true), INK.cone, 3.5, k);
            dot(c, 91.5, 32, 6, INK.scoop, k);
        } else {
            neon(c, line([[75, 42], [88, 39 - kick * 0.3], [99, 41]]), pal.arms, 5, k);
        }

        // the box: a little wonky, dark inside so it hides what's behind
        const box = line([[25, 6], [76, 7.5], [75, 72], [24.5, 70.5]], true);
        c.fillStyle = INK.inside;
        c.fill(box);
        neon(c, box, pal.body, 6, k, 1.2);
        neon(c, line([[25, 40], [75, 39]]), pal.body, 4.5, k);   // the tummy line

        face(c, k, kind, look);
        c.restore();
    }

    function face(c, k, kind, look) {
        switch (kind) {
            case "lead": {
                // a small upright eye and a big leaf-shaped one, both looking ahead
                const lx = look.x * 2.2, ly = look.y * 2.2;
                neon(c, oval(38, 20, 4.5, 6.5), INK.lime, 3.2, k);
                neon(c, oval(58.5, 18, 9.5, 6.5, -0.12), INK.cyan, 3.4, k);
                dot(c, 38 + lx, 21 + ly, 2, "#fff", k);
                dot(c, 59 + lx, 18.5 + ly, 2.3, "#fff", k);
                // two teeth, then the grin across them
                neon(c, line([[42, 31], [42, 37], [49, 37], [49, 31]]), INK.yellow, 3, k);
                neon(c, line([[50.5, 31], [50.5, 37], [57.5, 37], [57.5, 31]]), INK.yellow, 3, k);
                neon(c, line([[30, 31.5], [50, 30.5], [70, 29]]), INK.cyan, 3.4, k);
                break;
            }
            case "chomp":
                neon(c, line([[30, 10], [45, 15]]), INK.pink, 3.4, k);   // cross eyebrows
                neon(c, line([[70, 10], [55, 15]]), INK.pink, 3.4, k);
                neon(c, oval(39, 21, 5, 4.5), INK.green, 3, k);
                neon(c, oval(61, 21, 5.5, 5), INK.cyan, 3, k);
                dot(c, 39, 21, 1.4, "#fff", k);
                dot(c, 61, 21, 1.4, "#fff", k);
                neon(c, line([[31, 30], [69, 30]]), INK.pink, 3.2, k);
                neon(c, line([[42, 30], [42, 37], [49, 37], [49, 30]]), INK.yellow, 3, k);
                neon(c, line([[51, 30], [51, 37], [58, 37], [58, 30]]), INK.yellow, 3, k);
                break;
            case "hattie": {
                const dome = new Path2D();
                dome.moveTo(22, 8);
                dome.bezierCurveTo(22, -16, 78, -16, 78, 8);
                neon(c, dome, INK.green, 4.5, k);
                neon(c, line([[13, 9], [87, 6.5]]), INK.blue, 5, k);   // the brim
                neon(c, line([[41, 17], [41, 23]]), INK.cyan, 3, k);
                neon(c, line([[59, 17], [59, 23]]), INK.cyan, 3, k);
                neon(c, line([[44, 28], [50, 33], [56, 28]]), INK.lime, 3, k);
                break;
            }
            case "sunny":
                neon(c, oval(39, 20, 7.5, 9), INK.cyan, 3.2, k);
                neon(c, oval(61, 20, 7, 9), INK.purple, 3.2, k);
                neon(c, line([[48, 32], [50, 35], [52, 32]]), INK.lime, 2.6, k);
                neon(c, oval(38, 55, 7, 9, 0.2), INK.cyan, 3.4, k);              // tummy pattern
                neon(c, line([[56, 50], [63, 46], [63, 64]]), INK.purple, 4, k);
                break;
            case "petal":
                neon(c, line([[33, 23], [38, 16], [43, 23]]), INK.lime, 3.2, k);   // happy eyes
                neon(c, line([[56, 23], [61, 16], [66, 23]]), INK.green, 3.2, k);
                neon(c, line([[47, 28], [50, 33], [53, 28]]), INK.cyan, 3, k);
                break;
            case "scoop": {
                const tuft = new Path2D();
                tuft.moveTo(32, 5);
                for (let x = 32; x < 66; x += 8) tuft.quadraticCurveTo(x + 4, -9, x + 8, 5);
                neon(c, tuft, INK.lime, 3.4, k);
                neon(c, oval(40, 21, 6, 6.5), INK.pink, 3.2, k);
                neon(c, oval(60, 21, 6, 6.5), INK.purple, 3.2, k);
                dot(c, 40, 22, 1.4, "#fff", k);
                dot(c, 60, 22, 1.4, "#fff", k);
                neon(c, line([[47, 29], [50, 34], [53, 29]]), INK.yellow, 3, k);
                break;
            }
        }
    }

    // ── Sprites ──

    function sprite(kind, pal, frame, cellPx, look) {
        const key = [kind, pal.body, pal.arms, pal.legs, frame, cellPx, look.x, look.y].join("|");
        let s = cache.get(key);
        if (s) return s;
        if (cache.size > 2000) cache.clear();

        const k = (cellPx * BAKE) / 100;
        const cv = document.createElement("canvas");
        cv.width = cv.height = Math.ceil((100 + PAD * 2) * k);
        const c = cv.getContext("2d");
        c.translate(PAD * k, PAD * k);
        c.scale(k, k);
        milbil(c, k, kind, pal, frame, look);

        s = { canvas: cv, off: PAD * cellPx / 100, size: cv.width / BAKE };
        cache.set(key, s);
        return s;
    }

    // ── Colours ──

    function palettes(o, n) {
        const t = o.t != null ? o.t : Date.now() / 1000;
        const pals = new Array(n);
        for (let i = 0; i < n; i++) {
            if (i === 0) {
                pals[i] = { body: o.headColor || o.color, arms: o.rainbow ? INK.yellow : o.color, legs: INK.legs };
            } else if (o.rainbow) {
                // stepped hues, so the rainbow can come from a handful of sprites
                const hue = (Math.round(((i / Math.max(n, 1)) * 360) / 30) * 30 + Math.floor(t * 2) * 30) % 360;
                pals[i] = { body: "hsl(" + hue + ", 85%, 62%)", arms: "hsl(" + ((hue + 60) % 360) + ", 85%, 66%)", legs: INK.legs };
            } else {
                pals[i] = { body: o.color, arms: o.headColor || o.color, legs: INK.legs };
            }
        }
        return pals;
    }

    function sign(v) { return v > 0.3 ? 1 : v < -0.3 ? -1 : 0; }

    /**
     * opts:
     *   size       cell size in px (the leader is drawn bigger)
     *   leadScale  how much bigger the leader is (default 1.35)
     *   headDir    {x,y} where the leader is looking
     *   color, headColor, rainbow (bool)
     *   moving     walk briskly when true, shuffle slowly when false
     *   alpha      overall opacity
     *   t          time in seconds (default: now)
     */
    function draw(g, pts, o) {
        const n = pts.length;
        if (!n) return;
        const t = o.t != null ? o.t : Date.now() / 1000;
        const tick = Math.floor(t * (o.moving ? 8 : 2));
        const pals = palettes(o, n);
        const look = o.headDir ? { x: sign(o.headDir.x), y: sign(o.headDir.y) } : { x: 0, y: 0 };
        const still = { x: 0, y: 0 };

        g.save();
        g.globalAlpha = o.alpha != null ? o.alpha : 1;
        for (let i = n - 1; i >= 0; i--) {
            const lead = i === 0;
            const cell = Math.round(o.size * (lead ? (o.leadScale || LEAD_SCALE) : 1));
            const kind = lead ? "lead" : FOLLOWERS[(i - 1) % FOLLOWERS.length];
            const s = sprite(kind, pals[i], (tick + i) % FRAMES, cell, lead ? look : still);
            g.drawImage(s.canvas, pts[i].x - cell / 2 - s.off, pts[i].y - cell / 2 - s.off, s.size, s.size);
        }
        g.restore();
    }

    function drawOnGrid(g, cells, dir, gs, skin, opts) {
        opts = opts || {};
        draw(g, cells.map((c) => ({ x: c.x * gs + gs / 2, y: c.y * gs + gs / 2 })), {
            size: gs,
            headDir: dir,
            color: skin.color === "rainbow" ? skin.headColor : skin.color,
            headColor: skin.headColor,
            rainbow: skin.color === "rainbow",
            moving: opts.moving,
            alpha: opts.alpha,
        });
    }

    function drawBerry(g, x, y, rad, color) {
        color = color || "#ef4444";
        g.save();
        g.shadowColor = color;
        g.shadowBlur = rad * 1.1;
        g.fillStyle = color;
        g.beginPath();
        g.arc(x, y + rad * 0.1, rad, 0, Math.PI * 2);
        g.fill();
        g.shadowBlur = 0;
        g.fillStyle = "rgba(255,255,255,0.45)";
        g.beginPath();
        g.ellipse(x - rad * 0.35, y - rad * 0.15, rad * 0.28, rad * 0.18, -0.6, 0, Math.PI * 2);
        g.fill();
        // stalk and leaf
        g.strokeStyle = "#65a30d";
        g.lineWidth = Math.max(1, rad * 0.18);
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(x, y - rad * 0.75);
        g.lineTo(x + rad * 0.1, y - rad * 1.15);
        g.stroke();
        g.fillStyle = "#4ade80";
        g.beginPath();
        g.ellipse(x + rad * 0.45, y - rad * 1.0, rad * 0.42, rad * 0.2, -0.5, 0, Math.PI * 2);
        g.fill();
        g.restore();
    }

    // The leader and two followers, walking right, for the shop cards.
    function drawPreview(canvas, skin) {
        const g = canvas.getContext("2d");
        const W = canvas.width, H = canvas.height;
        g.clearRect(0, 0, W, H);
        const size = H * 0.5;
        const y = H * 0.52;
        draw(g, [{ x: W * 0.72, y: y - size * 0.05 }, { x: W * 0.72 - size * 1.1, y }, { x: W * 0.72 - size * 2.15, y }], {
            size, headDir: { x: 1, y: 0 },
            color: skin.color === "rainbow" ? skin.headColor : skin.color,
            headColor: skin.headColor,
            rainbow: skin.color === "rainbow",
            moving: false, t: 0,
        });
    }

    return { draw, drawOnGrid, drawBerry, drawPreview };
})();
