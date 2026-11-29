# Alien

A space-colony game in three.js. You start with **2 astronauts and 100 coins**,
buy rockets, satellites and fuel, land crews on planets and asteroids, mine the
periodic table, sell what you dig up, and spread out across the Solar System,
and then to other stars.

It is a plain static folder: HTML, CSS and ES modules, with three.js vendored
in `vendor/`. No build step, no network, no accounts. Progress saves to the
browser, and colonies keep mining while the tab is closed (up to two hours).

## Running it

```bash
python3 serve.py
```

Then open http://localhost:8142. The server only adds no-cache headers and
prints the address to use on a phone on the same Wi-Fi. From the project root,
`.claude/launch.json` has it as **alien**.

## How it plays

1. **Shop → Vessels.** The cheapest rocket, the Hopper, costs 50 🪙 and seats 2.
   Bigger vessels hold more astronauts, fly further, and cost more.
2. **Shop → Fuel.** Every flight burns fuel: more for longer trips and bigger
   vessels, and rockets pay for the trip home too.
3. **Tap a world and launch.** The crew lands and starts mining at once.
4. **Mining.** Each astronaut digs a different amount of each thing: around 20
   a minute of common elements like iron, about 1 a minute of gold, and water
   barely at all. Everything goes into the cargo hold (📦).
5. **Market.** Sell your cargo. Prices drift up and down by about ±35% over a few
   minutes, and a green ▲ means a price is rising.
6. **Shop → Astronauts.** Hire more for 30 🪙 each.

### The rules worth knowing

- **Rockets** land a crew, then fly home to be used again.
- **Satellites** fly one way and stay in orbit. Probes just survey (reveal what
  a world holds). Crewed stations add room for more astronauts, and they are the
  **only way to live at a gas giant**: Jupiter, Saturn, Uranus and Neptune.
- **Range** is measured from your bases. Earth is one. **Any colony sitting on
  water becomes a fuel depot** that flights can launch from, so finding water
  pushes your reach outward. The teal band in the 3D view shows how far the
  vessel you picked can fly.
- **Water** is rare: about 4% of asteroids have any, and Mars, Ceres, Uranus and
  Neptune have some. The Refinery turns 1 💧 into 30 ⛽.
- **Rarity follows real abundance.** Iron, oxygen and silicon are everywhere.
  Precious metals mostly hide in metal (M-type) asteroids. Radioactive trace
  elements like francium and astatine are on **a single rock** in the whole
  Solar System. The 24 synthetic elements (95 to 118) exist **only in other star
  systems**, and the heaviest only in the farthest one.

### Worlds

- **The Solar System**: the 8 planets and exactly **1000 asteroids**. About 20
  are near Earth, about 940 are in the main belt and 40 are Trojans sharing
  Jupiter's orbit. Famous ones (Ceres, Vesta, Psyche, Bennu…) are named.
- **Five more star systems** open once you own a warp saucer that reaches them:
  Alpha Centauri (4.24 ly), Barnard's Star (5.96 ly), Tau Ceti (11.9 ly),
  TRAPPIST-1 (40.7 ly) and Kepler-90 (2,840 ly). Your crew builds a Gateway on
  arrival, and vessels launch from it there.

Distances inside the Solar System are the real ones. Inside the other systems
they are tuned for play.

### Goals

From "buy your first rocket" through "colonise all 8 planets" and "all 1000
asteroids" to "collect all 118 elements". Each goal pays coins. The strip under
the HUD always shows the next one.

### Controls

| | |
|---|---|
| Look around | drag |
| Zoom | scroll / pinch |
| Pick a world | tap or click it |
| Whole system | 🔭 or `H` |
| Panels | `S` shop, `M` market, `F` fleet, `E` explore, `G` goals, `U` star map, `P` periodic table |
| Close | `Esc` |

## The files

| file | what is in it |
|---|---|
| `js/data.js` | **the facts**: all 118 elements and their rarity, vessels, fuel packs, star systems, goals |
| `js/universe.js` | builds every planet and asteroid from a fixed seed, plus orbits and positions |
| `js/state.js` | the save file and the rules: missions, mining, fuel, the market, goals |
| `js/scene.js` | the three.js view: star, planets, asteroid belt, ships, stations, reach rings, picking |
| `js/textures.js` | planet surfaces painted from noise at load time, so there are no image files |
| `js/ui.js` | HUD, shop, market, fleet, explore, goals, star map, periodic table, toasts |
| `js/audio.js` | every sound, synthesised at runtime |
| `js/main.js` | boot and the frame loop |

Balancing lives almost entirely in `data.js`. `TIERS` sets how fast each rarity
is dug and what it sells for, and `VESSELS` sets every price, seat count, range
and fuel burn.
