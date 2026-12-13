# Snake

A 3D arena snake game in three.js. You are a snake that starts on **level 5 at
speed 1**, in a ring full of other snakes: lots of little ones, and some much
bigger. Bite other snakes' tails to take their levels, eat the heads of
smaller ones, keep your own head safe, and eat gold coins, which are a level
each. Achievements earn star coins ⭐, gems 💎 turn up now and then, and both
pay for a higher starting level, a faster starting speed, or skins.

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

- **Levels are food.** They move from snake to snake. New ones come from gold
  coins and from new snakes arriving (newcomers are mostly level 1; bosses
  arrive above you). A level can be part-way: the bar shows how far.
- **Gold coins** 🪙 are a level each, for any snake that eats one. The board
  fills up to 70 of them, a couple of new ones a second.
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
- **Gems** 💎 appear now and then (about one every 50 seconds, two at most),
  with a beam of light over them and a blue diamond on the map. Only you can
  pick them up. They're money, not levels.
- **Achievements** (`js/achievements.js`) pay **star coins** ⭐, and the big
  ones pay gems too: reach level 10, 20, 30, 50, 75 or 99 (climbing from where
  you started), eat heads or a boss's head, bite tails, eat snake balls or
  gold coins, stay alive 2, 5 or 10 minutes, or be top of the leaderboard.
  They all open up again every game. Star coins and gems are kept even when
  you are eaten.
- **Sprint** with Space, a mouse button or the ⚡ button. It drains the ring and
  refills when you stop. Your sprint is a bit stronger than a rival's.
- **Steer** with the mouse, ← → or A D, or by dragging on a touch screen.

### The shop

| What | Price |
| --- | --- |
| Starting level, L → L+1, up to 15 | ⭐ 2 × L^1.5 (22, 29, 37 … 105) |
| Starting level, 15 → 30 | 💎 1 a level, then 2 from 20, 3 from 25 |
| Starting speed, S → S+1, up to 5 | ⭐ 15 × S^1.4 (15, 40, 70, 104) |
| Starting speed, 5 → 10 | 💎 1, 2, 2, 3, 3 (speed 10 is 1.9× as fast) |
| Pattern skins (11) | free, then ⭐ 15 to ⭐ 240 |
| Weird & wonderful skins (6) | 💎 5 (robot) to 💎 25 (unicorn) |

A gem is worth far more than a star coin: the shop will swap one 💎 for ⭐ 25,
but not the other way round.

The pattern skins repaint the beads: stripes, ladybug spots, checks, tiger,
python, candy cane, zebra, glowing lava, galaxy and rainbow. The weird ones
change what the snake is made of: a **robot** of bolted metal blocks, a
**donut train**, a **bumblebee** with buzzing wings, a **dragon** with spikes,
wings and sparks, a see-through floating **ghost**, and a **unicorn** with a
horn, a rainbow mane and a sparkle trail. Skins are looks only.

Anything you bought can be **ditched** for everything it cost back: a skin whole
(if you were wearing it, you go back to Classic Green, which is free and
can't be ditched), or an upgrade one step at a time, getting back what that
step cost. Since you always get the full price back, trying something out
costs nothing.

Everyone starts on level 5 before buying anything. Saves from when gold coins
were money keep their upgrades and skins, and their gold coins become star
coins, 8 to 1, the first time they are loaded (saves from when the game
started on level 1 get back the coins they spent on levels below 5 first).

## The AI, and how it learns

Every computer snake is steered by the same little brain (`js/brain.js`). What
differs is its **genome**: twelve numbers for how much it cares about hunting,
caution, danger distance, vision, coins, snake balls, cutting prey off, picking
juicy bites, sprinting, the wall and wandering. The starting genome is
deliberately naive: short-sighted, and slow to go for snake balls, the biggest
meals on the board. Saves from before gold coins were levels keep their
money, upgrades and skins, but the AI starts learning again.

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
| `js/render.js` | three.js scene, arena, coins and gems, particles, camera, shop preview. |
| `js/snakeview.js` | One snake's 3D body and head, and every skin. |
| `js/skins.js` | The skin catalogue and prices. |
| `js/achievements.js` | The achievements and what each one pays. |
| `js/state.js` | Star coins, gems, upgrades, skins, achievements, your recent games, and the AI's memory, saved to localStorage. |
| `js/ui.js` | HUD, scoreboard, minimap, shop, achievements and Sim Lab drawing. |
| `js/main.js` | Modes, the frame loop and input. |
