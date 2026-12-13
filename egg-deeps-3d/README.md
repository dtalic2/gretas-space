# Egg Deeps

A times-tables game in the spirit of **3x3 Eggs**, built on three.js with a
cel-shaded, outlined look. This time the world has a real shape: nine realms
are rocky shelves spiralling **down** inside one giant Hollow. Every realm is
13 m deeper than the last, and the deeper you go, the rarer the eggs.

It is a plain static folder (HTML, CSS and ES modules) with three.js vendored
in `vendor/`. It has no build step, no network calls and no asset files: every
model is built from primitive shapes and every sound is synthesised at runtime.

## Running it

```bash
python3 serve.py
```

Then open http://localhost:8148. From the project root, `.claude/launch.json`
has it as **egg-deeps**.

## The layout

```
 1 🌼 Sunny Shelf        Common · Uncommon · Rare
 2 🌲 Whispering Woods
 3 🍄 Toadstool Hollow
 4 🦴 Rumble Ledge
 5 💧 Glowpool Grotto
 6 💎 Crystal Caverns
 7 ❄️ Frostdeep
 8 🔥 Ember Deep
 9 🌌 The Starcore       Legendary · Mythic · Secret
```

Each realm is laid out the same way, so you always know where you are:

1. **Camp**, just inside where the stairs arrive: the hatching stone, the
   upgrade stall, the lift stone and a signpost. Giants never cross the
   lanterns.
2. **Mossy Nest**, then **Twiggy Nest**, then **Golden Nest**, round the long
   way. Each nest's giant hears better and runs faster than the last, and the
   eggs get rarer.
3. **The Deep Gate** at the far rim. Pay coins and answer three questions, and
   it opens on a staircase down to the next realm.

The gauge down the right of the screen shows all nine depths and where you
are. Click one you have opened to use the lift stone.

## How it plays

- **Sneak to a nest.** Giants listen. Running is loud, tiptoeing (`Shift`) is
  quiet, and a jump lands with a thump. The 👂 ring over a giant fills as it
  starts to hear you.
- **Press E to steal the egg.** That always wakes the giant, and it chases you.
- **Get back inside the lanterns.** If the giant catches you, it takes the egg
  back and tosses you home.
- **Hatch it on the hatching stone** by answering times-tables questions:
  one for Common to Rare, two for Epic and Legendary, three for Mythic and
  Secret.
- Your creatures earn coins every second, even while you're away (half rate,
  up to two hours). Spend them on upgrades and on the Deep Gates.

Shiny creatures (1 in 40) earn triple. There are 45 creatures, five per realm.

## Controls

| | Keyboard | Touch |
|---|---|---|
| Move | WASD / arrows | left joystick |
| Tiptoe | Shift | 🤫 |
| Jump | Space | ⤒ |
| Steal, hatch, use | E | E |
| Look | drag | drag |
| Creature book | B | 📖 |
| Settings | Esc | ⚙️ |

## Files

- `js/hollow.js` builds the Hollow: the spiral of island shelves, stairways,
  camps, nests and gates, plus walkability and collision.
- `js/data.js` has the realms, creatures, rarities, nests and prices.
- `js/giant.js`, `js/player.js`, `js/creature.js`, `js/eggs.js` build and
  animate the characters.
- `js/main.js` runs the game loop; `js/ui.js` is everything on screen that
  isn't 3D.
