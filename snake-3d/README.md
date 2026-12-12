# Snake

A 3D arena snake game in three.js. You are a snake that starts on **level 5 at
speed 1**, in a ring full of other snakes: lots of little ones, and some much
bigger. Bite other snakes' tails to take their levels, eat the heads of
smaller ones, keep your own head safe, pick up coins, and spend them on a
higher starting level, a faster starting speed, or skins.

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

- **Levels are food.** They move from snake to snake and are never made out of
  nothing, except when a new snake arrives (newcomers are mostly level 1;
  bosses arrive above you). A level can be part-way: the bar shows how far.
- **Tail bites.** Touch any snake's body with your head, big or small, and you
  bite a piece off its tail: those levels come off it and go to you. The
  further up its body you bite, the bigger the piece, but one bite holds at
  most a quarter of your own level (and always at least 1). A tail bite never
  takes a snake's last level, so a level 1 snake just bounces you off. A
  bitten snake can't be bitten again for 1.5 seconds.
- **Head bites kill.** Only a bigger snake can eat your head, and two heads of
  the same level bump. The eater only gets the head: the rest of the snake
  turns into **snake balls**, worth exactly the levels it had in total (one
  level each, or more for very big snakes, at most 40 balls). Anyone can eat
  them. Uneaten balls fade after 45 seconds.
- **Labels say who is who.** Green is smaller (you can eat its head), orange is
  your level (heads bump), red is bigger (its head eats yours).
- **Coins** 🪙 and gems (worth 5) are scattered on the board, and bitten and
  eaten snakes drop more. Coins are kept even when you are eaten. They never
  give levels.
- **Sprint** with Space, a mouse button or the ⚡ button. It drains the ring and
  refills when you stop. Your sprint is a bit stronger than a rival's.
- **Steer** with the mouse, ← → or A D, or by dragging on a touch screen.

### The shop

| What | Price |
| --- | --- |
| Starting level, L → L+1 | 20 × L^1.55 (242, 321, 408 … from level 5 up to level 30) |
| Starting speed, S → S+1 | 35 × S^1.7 (35, 114, 227 … up to speed 10, 1.9× as fast) |
| Pattern skins (11) | free to 950 |
| Weird & wonderful skins (6) | 2,000 to 9,000 |

The pattern skins repaint the beads: stripes, ladybug spots, checks, tiger,
python, candy cane, zebra, glowing lava, galaxy and rainbow. The weird ones
change what the snake is made of: a **robot** of bolted metal blocks, a
**donut train**, a **bumblebee** with buzzing wings, a **dragon** with spikes,
wings and sparks, a see-through floating **ghost**, and a **unicorn** with a
horn, a rainbow mane and a sparkle trail. Skins are looks only.

Anything you bought can be **ditched** for all its coins back: a skin whole
(if you were wearing it, you go back to Classic Green, which is free and
can't be ditched), or an upgrade one step at a time, getting back what that
step cost. Since you always get the full price back, trying something out
costs nothing.

Everyone starts on level 5 before buying anything. Saves from when the game
started on level 1 get back the coins they spent on levels below 5, the
first time they are loaded.

## The AI, and how it learns

Every computer snake is steered by the same little brain (`js/brain.js`). What
differs is its **genome**: twelve numbers for how much it cares about hunting,
caution, danger distance, vision, coins, snake balls, cutting prey off, picking
juicy bites, sprinting, the wall and wandering. The starting genome is
deliberately naive: short-sighted, and more interested in coins (which never
level you up) than in eating. Saves from before the tail-bite rules keep their
coins, upgrades and skins, but the AI starts learning again.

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
