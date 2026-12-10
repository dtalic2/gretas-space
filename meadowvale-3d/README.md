# 🌾 Meadowvale — Township 3D

Five ploughed squares on a headland above the water. Everything else — the
bakery, the houses, the cinema, the people walking between them — you put there.

A township builder in the browser: sow, harvest, process, sell, build, repeat.
No install, no accounts, no files bigger than a text editor can open.

**▶ Play it: https://dtalic2.github.io/gretas-space/meadowvale-3d/**

---

## The loop

1. **Sow.** Tap a field, pick a crop, wait. Wheat takes 20 seconds; strawberries
   take nearly six minutes and are worth thirty times as much. A bubble pops over
   the field when it is ripe — tap it to bring it in, or use **🧺 Reap all**.
2. **Make.** Raw crops are worth very little. A factory is worth building the
   moment you can afford one:

   | | Eats | Becomes | Worth |
   |---|---|---|---|
   | 🍞 Bakery | 2 wheat (🪙 8) | Bread | 🪙 20 |
   | 🍞 Bakery | 2 eggs + sugar + wheat | Cake | 🪙 800 |
   | 🍯 Jam Kitchen | 2 strawberries + sugar | Jam | 🪙 900 |

   Chains run deep: wheat + corn → **feed** → hens lay **eggs**, cows give
   **milk**, sheep grow **wool** → cake, cheese, smoothies, sweaters.
3. **Sell.** The barn shop pays list price. The **🚁 helipad** pays half again
   more, plus XP, and the rate climbs with how happy the township is.
4. **Build.** Coins buy factories and decoration. Houses also need **planks and
   bricks**, and the only source of those is the **🚉 train** — load it with
   goods and it comes back with materials.
5. **Grow.** Residents come with houses; houses need community buildings to be
   licensed; levels push the fence further out. Then you need more fields.

## What catches people out

- **The barn is small.** Seventy items, and every crop and every good takes a
  slot. Processing is not just profitable, it is how you make room — three milk
  become one cheese.
- **Homes are capped.** You can own three, plus two more for every community
  building. The School is not decoration.
- **Leave gaps.** The fence moves out at levels 4, 7 and 10, and a township
  packed corner to corner has nowhere to put the Manor.

## Controls

|  | Mouse | Touch |
|---|---|---|
| Look around | drag | drag |
| Zoom | wheel | pinch |
| Turn / tilt | right-drag, or <kbd>Q</kbd>/<kbd>E</kbd> | twist or slide two fingers |
| Pan | <kbd>WASD</kbd> | — |
| Use a building | click | tap |

<kbd>B</kbd> opens the build menu, <kbd>H</kbd> the instructions, <kbd>M</kbd>
mutes, <kbd>Esc</kbd> backs out of whatever you are doing.

## Running it

```bash
python3 serve.py
```

Then open <http://localhost:8126>. The server prints a LAN address too, so you
can play it on a phone on the same Wi-Fi — it is built for a touchscreen first.

Any static server works; `serve.py` only exists to send no-cache headers (so an
edit to `js/econ.js` actually shows up on reload) and to print that address.

## How it is put together

No build step, no dependencies beyond a vendored copy of three.js. ES modules
straight from the folder.

| File | What it owns |
|---|---|
| `js/econ.js` | **Every number in the game.** Crops, recipes, buildings, prices, levels, quests. Balancing the game means editing this file and nothing else. |
| `js/state.js` | The save object and the rules that move it. No THREE, no DOM — the scene is rebuilt from this alone, which is why a reload puts every crop back at the height it was. |
| `js/world.js` | The valley: terrain, water, woods, the lane, the windmill, and the fence that moves as you level. |
| `js/sky.js` | One number — fraction of a day — drives sun angle, light colour, fog, stars and the clouds. |
| `js/buildings.js` | One function per building, built out of boxes. Chickens, cows, sheep and ducks wander; sails, wheels and clock hands turn. |
| `js/town.js` | Diffs the building list against the meshes on stage. Also owns the theatre: bubbles, the helicopter, the train, the villagers. |
| `js/ui.js` | All the DOM. Panels are strings plus a wiring function. |
| `js/main.js` | Renderer, camera rig, pointer, loop. |
| `js/audio.js` | Every sound is an oscillator and an envelope. There are no audio files. |

Time is accumulated per building in real seconds rather than stored as
wall-clock deadlines, so closing the tab pauses the farm instead of quietly
finishing it while you are away.

The save lives in `localStorage` under `meadowvale.save.v1`. **How to play →
Abandon this township** clears it.
