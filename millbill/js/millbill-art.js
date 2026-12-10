/**
 * Millbill drawing.
 *
 * A millbill is a round, many-legged bug with a little duck bill for a mouth:
 * a chain of bead segments, two pairs of legs on every segment that ripple as
 * it walks, big eyes, two antennae with bobbles, and the bill out in front.
 *
 *   MillbillArt.draw(g, points, opts)   points are pixel centres, head first
 *   MillbillArt.drawOnGrid(g, cells, dir, gs, skin, opts)   for the game boards
 *   MillbillArt.drawBerry(g, x, y, r, color)   the food
 *   MillbillArt.drawPreview(canvas, skin)       a little millbill for the shop
 */
window.MillbillArt = (function () {
    const DEFAULT_BILL = "#fb923c";

    function unit(x, y) {
        const l = Math.hypot(x, y);
        return l > 0 ? { x: x / l, y: y / l } : { x: 1, y: 0 };
    }

    // Lighten (amt > 0) or darken (amt < 0) a #rrggbb colour. Anything else
    // (rgba, hsl) comes back unchanged.
    function shade(color, amt) {
        if (typeof color !== "string" || !/^#[0-9a-f]{6}$/i.test(color)) return color;
        const n = parseInt(color.slice(1), 16);
        const mix = (c) => Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt);
        const r = mix((n >> 16) & 255), gr = mix((n >> 8) & 255), b = mix(n & 255);
        return "#" + ((1 << 24) | (r << 16) | (gr << 8) | b).toString(16).slice(1);
    }

    /**
     * opts:
     *   r          segment radius in px
     *   maxLink    neighbours further apart than this aren't joined (wrap, portals)
     *   headDir    {x,y} the way the head faces; defaults to away from segment 2
     *   color, headColor, billColor, legColor
     *   rainbow    fn(i, n) -> colour, overrides color per segment
     *   moving     legs walk fast when true, idle-wiggle when false
     *   alpha      overall opacity
     *   glow       soft glow round the head (default true)
     *   t          time in seconds (default: now)
     */
    function draw(g, pts, o) {
        const n = pts.length;
        if (!n) return;
        const r = o.r;
        const t = o.t != null ? o.t : Date.now() / 1000;
        const maxLink = o.maxLink || r * 3;
        const headColor = o.headColor || o.color;
        const billColor = o.billColor || DEFAULT_BILL;
        const colorAt = (i) => (o.rainbow ? o.rainbow(i, n) : i === 0 ? headColor : o.color);
        const radiusAt = (i) => {
            if (i === 0) return r * 1.1;
            if (n > 3 && i === n - 1) return r * 0.72;
            if (n > 4 && i === n - 2) return r * 0.88;
            return r;
        };

        // Which way each segment faces, and whether it touches the one ahead.
        const dirs = new Array(n);
        const linked = new Array(n).fill(false);
        dirs[0] = o.headDir ? unit(o.headDir.x, o.headDir.y)
            : n > 1 ? unit(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : { x: 1, y: 0 };
        for (let i = 1; i < n; i++) {
            const dx = pts[i - 1].x - pts[i].x, dy = pts[i - 1].y - pts[i].y;
            const d = Math.hypot(dx, dy);
            if (d > 0 && d <= maxLink) {
                dirs[i] = { x: dx / d, y: dy / d };
                linked[i] = true;
            } else {
                dirs[i] = dirs[i - 1];
            }
        }

        g.save();
        g.globalAlpha = o.alpha != null ? o.alpha : 1;
        g.lineCap = "round";
        g.lineJoin = "round";

        // ── Legs, under everything. Two pairs per segment; the ripple runs
        // down the body like a real millipede's.
        const speed = o.moving ? 16 : 3;
        const legLen = r * 0.72;
        g.lineWidth = Math.max(1.3, r * 0.2);
        for (let i = n - 1; i >= 1; i--) {
            const p = pts[i], d = dirs[i], s = { x: -d.y, y: d.x };
            const rad = radiusAt(i);
            g.strokeStyle = o.legColor || shade(colorAt(i), -0.25);
            for (let pair = 0; pair < 2; pair++) {
                const along = (pair === 0 ? 0.38 : -0.38) * rad;
                const swing = Math.sin(t * speed - i * 1.1 - pair * 1.6) * r * 0.42;
                for (let side = -1; side <= 1; side += 2) {
                    const bx = p.x + d.x * along + s.x * side * rad * 0.6;
                    const by = p.y + d.y * along + s.y * side * rad * 0.6;
                    const sw = swing * side;
                    const kx = bx + s.x * side * legLen * 0.75 + d.x * sw * 0.4;
                    const ky = by + s.y * side * legLen * 0.75 + d.y * sw * 0.4;
                    const fx = bx + s.x * side * (rad * 0.4 + legLen) + d.x * sw - d.x * r * 0.15;
                    const fy = by + s.y * side * (rad * 0.4 + legLen) + d.y * sw - d.y * r * 0.15;
                    g.beginPath();
                    g.moveTo(bx, by);
                    g.quadraticCurveTo(kx, ky, fx, fy);
                    g.stroke();
                }
            }
        }

        // ── Joins between neighbouring segments, so the body reads as one bug.
        for (let i = n - 1; i >= 1; i--) {
            if (!linked[i]) continue;
            g.strokeStyle = colorAt(i);
            g.lineWidth = radiusAt(i) * 1.2;
            g.beginPath();
            g.moveTo(pts[i].x, pts[i].y);
            g.lineTo(pts[i - 1].x, pts[i - 1].y);
            g.stroke();
        }

        // ── Body segments, tail first so each one tucks under the next.
        for (let i = n - 1; i >= 1; i--) {
            bead(g, pts[i], radiusAt(i), colorAt(i), dirs[i]);
        }

        // ── Head: bill first so the face sits over its back edge.
        const h = pts[0], d = dirs[0], s = { x: -d.y, y: d.x };
        const hr = radiusAt(0);
        const ang = Math.atan2(d.y, d.x);

        // The glow goes down first, so it lights the board round the head
        // without tinting the bill.
        if (o.glow !== false) {
            g.shadowColor = headColor;
            g.shadowBlur = r * 0.9;
            g.fillStyle = colorAt(0);
            g.beginPath();
            g.arc(h.x, h.y, hr * 0.95, 0, Math.PI * 2);
            g.fill();
            g.shadowBlur = 0;
        }

        g.fillStyle = billColor;
        g.strokeStyle = shade(billColor, -0.35);
        g.lineWidth = Math.max(1, r * 0.1);
        g.beginPath();
        g.ellipse(h.x + d.x * hr * 1.05, h.y + d.y * hr * 1.05, hr * 0.72, hr * 0.6, ang, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        // nostrils
        g.fillStyle = "rgba(0,0,0,0.35)";
        for (let side = -1; side <= 1; side += 2) {
            g.beginPath();
            g.arc(h.x + d.x * hr * 1.3 + s.x * side * hr * 0.2, h.y + d.y * hr * 1.3 + s.y * side * hr * 0.2,
                Math.max(0.8, hr * 0.08), 0, Math.PI * 2);
            g.fill();
        }

        bead(g, h, hr, colorAt(0), d);

        // cheeks
        g.fillStyle = "rgba(244,114,182,0.45)";
        for (let side = -1; side <= 1; side += 2) {
            g.beginPath();
            g.arc(h.x + d.x * hr * 0.3 + s.x * side * hr * 0.68, h.y + d.y * hr * 0.3 + s.y * side * hr * 0.68,
                hr * 0.17, 0, Math.PI * 2);
            g.fill();
        }

        // eyes, looking where it's going
        for (let side = -1; side <= 1; side += 2) {
            const ex = h.x - d.x * hr * 0.05 + s.x * side * hr * 0.4;
            const ey = h.y - d.y * hr * 0.05 + s.y * side * hr * 0.4;
            g.fillStyle = "#fff";
            g.beginPath(); g.arc(ex, ey, hr * 0.33, 0, Math.PI * 2); g.fill();
            g.fillStyle = "#111";
            g.beginPath(); g.arc(ex + d.x * hr * 0.13, ey + d.y * hr * 0.13, hr * 0.17, 0, Math.PI * 2); g.fill();
            g.fillStyle = "#fff";
            g.beginPath(); g.arc(ex + d.x * hr * 0.06 - s.x * hr * 0.06, ey + d.y * hr * 0.06 - s.y * hr * 0.06, hr * 0.06, 0, Math.PI * 2); g.fill();
        }

        // antennae, bobbing
        g.strokeStyle = shade(headColor, -0.3);
        g.lineWidth = Math.max(1, r * 0.14);
        for (let side = -1; side <= 1; side += 2) {
            const bob = Math.sin(t * 5 + side) * hr * 0.18;
            const bx = h.x - d.x * hr * 0.35 + s.x * side * hr * 0.35;
            const by = h.y - d.y * hr * 0.35 + s.y * side * hr * 0.35;
            const tx = h.x + d.x * hr * 0.15 + s.x * side * (hr * 1.45 + bob);
            const ty = h.y + d.y * hr * 0.15 + s.y * side * (hr * 1.45 + bob);
            g.beginPath();
            g.moveTo(bx, by);
            g.quadraticCurveTo(bx + s.x * side * hr * 0.9 - d.x * hr * 0.4, by + s.y * side * hr * 0.9 - d.y * hr * 0.4, tx, ty);
            g.stroke();
            g.fillStyle = billColor;
            g.beginPath(); g.arc(tx, ty, Math.max(1.2, hr * 0.17), 0, Math.PI * 2); g.fill();
        }

        g.restore();
    }

    // One round segment: fill, a darker band at the back, rim, shine.
    function bead(g, p, rad, color, d) {
        g.fillStyle = color;
        g.beginPath();
        g.arc(p.x, p.y, rad, 0, Math.PI * 2);
        g.fill();

        g.fillStyle = "rgba(0,0,0,0.16)";
        g.beginPath();
        g.arc(p.x, p.y, rad, Math.atan2(d.y, d.x) + Math.PI * 0.62, Math.atan2(d.y, d.x) + Math.PI * 1.38);
        g.closePath();
        g.fill();

        g.strokeStyle = "rgba(0,0,0,0.3)";
        g.lineWidth = Math.max(1, rad * 0.1);
        g.beginPath();
        g.arc(p.x, p.y, rad, 0, Math.PI * 2);
        g.stroke();

        g.fillStyle = "rgba(255,255,255,0.28)";
        g.beginPath();
        g.ellipse(p.x - rad * 0.3, p.y - rad * 0.35, rad * 0.32, rad * 0.2, -0.5, 0, Math.PI * 2);
        g.fill();
    }

    function rainbowFor(skin) {
        if (skin.color !== "rainbow") return null;
        return (i, n) => (typeof MillbillShop !== "undefined"
            ? MillbillShop.getRainbowColor(i, n)
            : "hsl(" + ((i / Math.max(n, 1)) * 360) + ",80%,55%)");
    }

    function drawOnGrid(g, cells, dir, gs, skin, opts) {
        opts = opts || {};
        const pts = cells.map((c) => ({ x: c.x * gs + gs / 2, y: c.y * gs + gs / 2 }));
        draw(g, pts, {
            r: gs * 0.46,
            maxLink: gs * 1.1,
            headDir: dir,
            color: skin.color === "rainbow" ? skin.headColor : skin.color,
            headColor: skin.headColor,
            billColor: skin.billColor,
            rainbow: rainbowFor(skin),
            moving: opts.moving,
            alpha: opts.alpha,
            glow: opts.glow,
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

    // A 4-segment millbill walking right, for the shop cards.
    function drawPreview(canvas, skin) {
        const g = canvas.getContext("2d");
        const W = canvas.width, H = canvas.height;
        g.clearRect(0, 0, W, H);
        const r = H * 0.2;
        const step = r * 2.05;
        const pts = [];
        for (let i = 0; i < 4; i++) {
            pts.push({ x: W * 0.68 - i * step, y: H / 2 + Math.sin(i * 1.3) * r * 0.35 });
        }
        draw(g, pts, {
            r, maxLink: step * 1.5, headDir: { x: 1, y: 0 },
            color: skin.color === "rainbow" ? skin.headColor : skin.color,
            headColor: skin.headColor, billColor: skin.billColor,
            rainbow: rainbowFor(skin), moving: false, glow: false,
        });
    }

    return { draw, drawOnGrid, drawBerry, drawPreview, shade };
})();
