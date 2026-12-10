# Nest Raiders 3D

A times-tables game in the style of **3x3 Eggs** on timestables.com, built
fresh on three.js: giants doze beside their nests, you sneak up, grab an egg
and run for your pen, and every egg hatches only when you answer a
times-tables question.

It is a plain static folder (HTML, CSS and ES modules) with three.js vendored
in `vendor/`. It has no build step, no network calls and no asset files.
Every model is built from primitive shapes, and every sound is synthesised at
runtime.

## Running it

```bash
python3 serve.py
```

Then open http://localhost:8138. From the project root, `.claude/launch.json`
has it as **nest-raiders**. The server only adds no-cache headers and prints a
LAN address you can open on a phone.

## How it plays

1. **Sneak to a nest.** Giants listen rather than look. Running is loud,
   sneaking (`Shift`, or a light push on the joystick) is quiet, and landing a
   jump makes a thump. The 👂 ring over a giant fills as it starts to hear you.
2. **Press E to steal the egg.** That always wakes the giant, and it gets up
   and chases you.
3. **Get back inside your pen.** Giants never cross the fence. If one catches
   you, it takes its egg back and throws you home. That's the only penalty.
4. **Hatch it.** Stand by the big nest in the pen and press E. Answer the
   question and the egg hatches. If you get it wrong, the game shows the
   answer and asks another question. The fact you missed comes back a few
   questions later.
5. **Animals earn coins every second.** You spend coins at the three stalls:
   **Speed**, **Soft Steps** (giants hear you less) and **Lucky Clover** (rarer
   eggs). Every purchase also costs one correct answer.
6. **Speed opens the world.** Each realm's gate needs a speed level. Walk
   through the glowing gate at the far end, or travel from the 🗺️ board.

Eggs come in five rarities: Common, Uncommon, Rare, Epic and Legendary. Nests
further from the pen lay rarer eggs, and a beam over a nest shows a Rare egg
or better.

### Realms

There are 18 realms across two worlds, and each has **six animals to unlock**
(two Common, then one each of Uncommon, Rare, Epic and Legendary). That makes
108 animals in all.

| World | Realms |
|---|---|
| The Wildlands | Clover Meadow · Pinewood Forest · Mushroom Hollow · Sunbaked Dunes · Rustrock Canyon · Misty Marsh · Frostpeak Tundra · Coral Lagoon · Ember Volcano |
| The Far Reaches | Crystal Caverns · Cloudtop Kingdom · Sugarfrost Hills · Gearwork Ruins · Bamboo Peaks · Lantern Grove · Moonrise Base · Nebula Drift · Star Station |

The space realms have low gravity, so you jump higher there.

### Controls

| | Keyboard / mouse | Touch |
|---|---|---|
| Move | `W A S D` | left-thumb joystick |
| Sneak | hold `Shift` or `C` | 🤫, or push the stick gently |
| Jump | `Space` | ⤒ |
| Steal / hatch / buy | `E` | `E` |
| Look | drag, or arrow keys | drag on the right |
| Zoom | mouse wheel | |
| Collection, settings, sound | `B`, `Esc`, `M` | buttons, top right |

## The files

| file | what is in it |
|---|---|
| `js/data.js` | rarities, the two worlds, the 18 realms and their 108 animals |
| `js/main.js` | boot, the loop, and the raid: steal, deliver, hatch, buy, travel |
| `js/world.js` | builds a realm: terrain, sky, pen, nests, gate, scenery, collision |
| `js/props.js` | every scenery prop, plus the static-mesh merge and instanced scatter |
| `js/giant.js` | giant models, hearing, waking, chasing, giving up |
| `js/player.js` | the six raiders, movement, noise, carrying, the camera |
| `js/animals.js` | the animal model builder, animation, the pen, collection portraits |
| `js/eggs.js` | egg looks and the rarity roll |
| `js/quiz.js` | which fact to ask next (Leitner boxes plus a retry queue) |
| `js/save.js` | the save file and every economy number |
| `js/ui.js` | HUD, prompts, the number pad, shop, map, collection, settings |
| `js/audio.js` | sound effects and the little generative tune |
| `js/fx.js` | sparkles, confetti, dust, hearts |

Progress saves to `localStorage` every few seconds. While you're away your
animals keep earning, up to two hours' worth.

`window.__nest` exposes the state and a `step(n)` function that advances the
game by fixed frames, which is useful for testing when the tab is throttled.
