# Snake

A 3D arena snake game in three.js. You are a snake that starts on **level 1 at
speed 1**, in a ring full of other snakes: lots of little ones, and some much
bigger. Eat snakes your level or lower to level up, pick up coins, and spend
them on a higher starting level, a faster starting speed, or skins.

An AI also plays the game as you, in simulated games, and slowly learns how to
grow faster. What it learns is passed on to the rival snakes in your games.

It is a plain static folder: HTML, CSS and ES modules, with three.js vendored
in `vendor/`. No build step, no network, no accounts. Progress saves to the
browser.

## Running it

```bash
python3 serve.py
```

Then open http://localhost:8144. From the project root, `.claude/launch.json`
has it as **snake**.

## How it plays

- **Eating is done with your head.** Touch any part of another snake with your
  head. If its level is the same as yours or lower, you eat the whole snake.
- **Labels say who is who.** Green is smaller (food), orange is your level (you
  can eat it, and it can eat you), red is bigger.
- **Bigger snakes eat you with their head.** Running your head into a bigger
  snake's body just bounces you off. Two heads of the same level bump.
- **XP.** Eating a snake gives its level in XP, and going from level L to L+1
  takes L XP. So a snake your own level is exactly one level up, and tiny
  snakes barely count once you are big.
- **Coins** 🪙 and gems (worth 5) are scattered on the board, and eaten snakes
  burst into more. Coins are kept even when you are eaten. They never give XP.
- **Sprint** with Space, a mouse button or the ⚡ button. It drains the ring and
  refills when you stop. Your sprint is a bit stronger than a rival's.
- **Steer** with the mouse, ← → or A D, or by dragging on a touch screen.

### The shop

| What | Price |
| --- | --- |
| Starting level, L → L+1 | 20 × L^1.55 (20, 59, 110 … up to level 30) |
| Starting speed, S → S+1 | 35 × S^1.7 (35, 114, 227 … up to speed 10, 1.9× as fast) |
| Pattern skins (11) | free to 950 |
| Weird & wonderful skins (6) | 2,000 to 9,000 |

The pattern skins repaint the beads: stripes, ladybug spots, checks, tiger,
python, candy cane, zebra, glowing lava, galaxy and rainbow. The weird ones
change what the snake is made of: a **robot** of bolted metal blocks, a
**donut train**, a **bumblebee** with buzzing wings, a **dragon** with spikes,
wings and sparks, a see-through floating **ghost**, and a **unicorn** with a
horn, a rainbow mane and a sparkle trail. Skins are looks only.

## The AI, and how it learns

Every computer snake is steered by the same little brain (`js/brain.js`). What
differs is its **genome**: eleven numbers for how much it cares about hunting,
caution, danger distance, vision, coins, cutting prey off, sprinting, the wall
and wandering. The starting genome is deliberately naive: short-sighted, and
more interested in coins (which never level you up) than in eating.

Learning happens in two places, both measured in the same unit, **levels gained
per minute** over the first 150 seconds of a game:

1. **The Sim Lab** (`js/trainer.js`) puts a genome in charge of *your* snake,
   at your starting level and speed, in simulated games that run far faster
   than real time. Each generation it tries five variations of the champion
   (plus one cross with the best rival) on the same four arenas, and keeps
   whichever grew fastest. The lab charts the AI's growth per generation
   against yours, and its best game's level over time against your best game.
   **Watch the AI play** runs the champion as you, in real time.
2. **The rival gene pool.** Each rival that spawns copies a fit genome from
   the pool with small random changes. When it dies, it reports how fast it
   grew, and a fast grower replaces the weakest genome in the pool. Your
   games, the menu's background game and the Sim Lab's games all feed it, and
   the Sim Lab champion is added to it each generation (you can switch that
   off). So the rivals slowly get better at growing their levels the way
   yours grows.

"Forget everything" in the Sim Lab resets both.

## Files

| File | What it does |
| --- | --- |
| `js/world.js` | The rules and the arena as plain numbers, no three.js. Runs both the real game and the simulations. |
| `js/brain.js` | The AI's steering, its genome, mutation, and the rival gene pool. |
| `js/trainer.js` | The Sim Lab: simulated games and the generation loop. |
| `js/render.js` | three.js scene, arena, coins, particles, camera, shop preview. |
| `js/snakeview.js` | One snake's 3D body and head, and every skin. |
| `js/skins.js` | The skin catalogue and prices. |
| `js/state.js` | Coins, upgrades, skins, your recent games, and the AI's memory, saved to localStorage. |
| `js/ui.js` | HUD, scoreboard, minimap, shop and Sim Lab drawing. |
| `js/main.js` | Modes, the frame loop and input. |
