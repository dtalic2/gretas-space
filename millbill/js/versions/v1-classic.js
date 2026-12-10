/**
 * Version 1 - Classic Milbils
 * The original. Lead your line of Milbils to the berries; each one adds a
 * Milbil. Bump into your own line and it's game over.
 * Now with skins, particles, combos, and coins.
 */
MillbillVersions.register({
    number: 1,
    name: "Classic",
    description: "The original — every berry adds a Milbil to your line. Don't bump into yourself.",

    config: { gridSize: 20, tickRate: 150 },

    init(ctx, game) {
        const mid = Math.floor(ctx.cols / 2);
        game.body = [
            { x: mid, y: Math.floor(ctx.rows / 2) },
            { x: mid - 1, y: Math.floor(ctx.rows / 2) },
            { x: mid - 2, y: Math.floor(ctx.rows / 2) },
        ];
        game.dir = { x: 1, y: 0 };
        game.nextDir = { x: 1, y: 0 };
        game.food = null;
        game.score = 0;
        game.state = "ready";
        game.coinsEarned = 0;
        game.floatingTexts = [];
        this._placeFood(ctx, game);
        if (typeof MillbillFX !== "undefined") MillbillFX.clear();
    },

    _placeFood(ctx, game) {
        const occupied = new Set(game.body.map(s => `${s.x},${s.y}`));
        let pos;
        do {
            pos = { x: Math.floor(Math.random() * ctx.cols), y: Math.floor(Math.random() * ctx.rows) };
        } while (occupied.has(`${pos.x},${pos.y}`));
        game.food = pos;
    },

    onKey(key, game) {
        const dirMap = {
            ArrowUp: { x: 0, y: -1 }, w: { x: 0, y: -1 },
            ArrowDown: { x: 0, y: 1 }, s: { x: 0, y: 1 },
            ArrowLeft: { x: -1, y: 0 }, a: { x: -1, y: 0 },
            ArrowRight: { x: 1, y: 0 }, d: { x: 1, y: 0 },
        };
        if (dirMap[key]) {
            const nd = dirMap[key];
            if (nd.x !== -game.dir.x || nd.y !== -game.dir.y) game.nextDir = nd;
        }
        if (key === "Enter" && game.state === "dead") return "restart";
        if ((key === "Enter" || key === " ") && game.state === "ready") game.state = "playing";
    },

    update(ctx, game) {
        if (game.state !== "playing") return;
        const gs = ctx.gridSize;

        game.dir = { ...game.nextDir };
        const head = game.body[0];
        const newHead = { x: head.x + game.dir.x, y: head.y + game.dir.y };

        if (newHead.x < 0) newHead.x = ctx.cols - 1;
        if (newHead.x >= ctx.cols) newHead.x = 0;
        if (newHead.y < 0) newHead.y = ctx.rows - 1;
        if (newHead.y >= ctx.rows) newHead.y = 0;

        if (game.body.some(s => s.x === newHead.x && s.y === newHead.y)) {
            game.state = "dead";
            // Award coins
            const coins = Math.floor(game.score / 5);
            if (coins > 0 && typeof MillbillShop !== "undefined") {
                MillbillShop.addCoins(coins);
                game.coinsEarned = coins;
            }
            if (typeof MillbillFX !== "undefined") {
                MillbillFX.shake(10);
                MillbillFX.emit(head.x * gs + gs / 2, head.y * gs + gs / 2, 25, "#ef4444", { speed: 3 });
            }
            return;
        }

        game.body.unshift(newHead);

        if (newHead.x === game.food.x && newHead.y === game.food.y) {
            game.score += 10;
            this._placeFood(ctx, game);
            if (typeof MillbillFX !== "undefined") {
                const combo = MillbillFX.onEat();
                const bonus = combo > 1 ? combo * 2 : 0;
                game.score += bonus;
                MillbillFX.emit(newHead.x * gs + gs / 2, newHead.y * gs + gs / 2, 10, "#ef4444");
                if (combo > 1) {
                    game.floatingTexts.push({
                        text: `${combo}x COMBO! +${bonus}`, x: newHead.x * gs + gs / 2,
                        y: newHead.y * gs, life: 30, color: "#fbbf24"
                    });
                }
            }
        } else {
            // Trail particles from tail
            if (typeof MillbillFX !== "undefined" && typeof MillbillShop !== "undefined") {
                const tail = game.body[game.body.length - 1];
                MillbillFX.emitTrail(tail.x * gs + gs / 2, tail.y * gs + gs / 2, MillbillShop.getActiveTrail().trailColor);
            }
            game.body.pop();
        }

        // Floating texts
        for (let i = game.floatingTexts.length - 1; i >= 0; i--) {
            game.floatingTexts[i].y -= 1.2;
            game.floatingTexts[i].life--;
            if (game.floatingTexts[i].life <= 0) game.floatingTexts.splice(i, 1);
        }

        if (typeof MillbillFX !== "undefined") MillbillFX.update();
    },

    draw(ctx, game, canvas) {
        const g = canvas.getContext("2d");
        const gs = ctx.gridSize;

        g.save();
        if (typeof MillbillFX !== "undefined") MillbillFX.applyShake(g);

        // Background
        g.fillStyle = "#0a0a12";
        g.fillRect(0, 0, canvas.width, canvas.height);

        // Grid
        g.strokeStyle = "#141420";
        g.lineWidth = 0.5;
        for (let x = 0; x <= ctx.cols; x++) {
            g.beginPath(); g.moveTo(x * gs, 0); g.lineTo(x * gs, canvas.height); g.stroke();
        }
        for (let y = 0; y <= ctx.rows; y++) {
            g.beginPath(); g.moveTo(0, y * gs); g.lineTo(canvas.width, y * gs); g.stroke();
        }

        // Food (pulsing)
        if (game.food) {
            const pulse = 0.85 + 0.15 * Math.sin(Date.now() / 200);
            MillbillArt.drawBerry(g, game.food.x * gs + gs / 2, game.food.y * gs + gs / 2, (gs / 2 - 3) * pulse);
        }

        // Milbils
        const skin = (typeof MillbillShop !== "undefined") ? MillbillShop.getActiveSkin() : { color: "#4ade80", headColor: "#22c55e" };
        MillbillArt.drawOnGrid(g, game.body, game.dir, gs, skin, { moving: game.state === "playing" });

        // Particles
        if (typeof MillbillFX !== "undefined") MillbillFX.draw(g);

        // Floating texts
        for (const ft of game.floatingTexts) {
            g.globalAlpha = ft.life / 30;
            g.fillStyle = ft.color;
            g.font = "bold 14px -apple-system, sans-serif";
            g.textAlign = "center";
            g.fillText(ft.text, ft.x, ft.y);
        }
        g.globalAlpha = 1;

        // Combo indicator
        if (typeof MillbillFX !== "undefined" && MillbillFX.getCombo() > 1 && game.state === "playing") {
            g.fillStyle = "#fbbf24";
            g.font = "bold 13px -apple-system, sans-serif";
            g.textAlign = "left";
            g.fillText(`Combo: ${MillbillFX.getCombo()}x`, 8, canvas.height - 8);
        }

        g.restore();

        // Overlays
        if (game.state === "ready") {
            this._drawOverlay(g, canvas, "Classic Milbils", "Tap or press Enter to play", "#4ade80");
        }
        if (game.state === "dead") {
            const coinText = game.coinsEarned > 0 ? `  (+${game.coinsEarned} coins)` : "";
            this._drawOverlay(g, canvas, "Game Over", `Score: ${game.score}${coinText}  —  Tap to retry`, "#ef4444");
        }
    },

    _drawOverlay(g, canvas, title, subtitle, accentColor) {
        g.fillStyle = "rgba(0,0,0,0.78)";
        g.fillRect(0, 0, canvas.width, canvas.height);

        // Decorative border
        g.strokeStyle = accentColor || "#4ade80";
        g.lineWidth = 2;
        g.strokeRect(canvas.width / 2 - 140, canvas.height / 2 - 50, 280, 90);

        g.textAlign = "center";
        g.fillStyle = accentColor || "#4ade80";
        g.font = "bold 26px -apple-system, sans-serif";
        g.fillText(title, canvas.width / 2, canvas.height / 2 - 12);
        g.fillStyle = "#bbb";
        g.font = "13px -apple-system, sans-serif";
        g.fillText(subtitle, canvas.width / 2, canvas.height / 2 + 18);
    },
});
