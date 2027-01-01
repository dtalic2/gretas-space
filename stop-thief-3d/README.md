# Stop, Thief!

A 3D police chase. Choose your police officer, hop in the police plane and chase
five cheeky crooks through town: steer, roll, swoop and smash straight through
things until you are close enough to dive on the crook. The police drone flies
along and rains handcuffs on them the whole time.

It is a plain static folder (HTML, CSS and ES modules) with three.js and the
fonts bundled in the repo. There is no build step and nothing is loaded from
another website. Every character, building and texture is made in code, and every
sound is synthesised while you play.

## Running it

```bash
python3 serve.py
```

Then open http://localhost:8154. From the project root, `.claude/launch.json`
has it as **stop-thief**. The server only adds no-cache headers and prints a LAN
address you can open on a phone.

## How it plays

1. **Chase.** The bar at the top shows how far ahead the crook is, and the thin
   red line shows how close they are to the getaway van. If they reach it, they
   get away.
2. **Fly.** Everything low on the road goes by underneath and everything else
   gets smashed. Steer round storm clouds and hot-air balloons, roll right
   through them, or swoop underneath. A bump slows you down. Fly through the
   giant doughnuts for a burst of speed.
3. **Burst through walls.** Crooks leave a crook-shaped hole. You leave a
   plane-shaped one.
4. **Fill the siren.** Doughnuts, smashes, close shaves and handcuffs picked up
   off the road fill it. While it is on you go faster and smash everything.
5. **Grab!** When you are close and lined up, press the button to dive out of the
   plane. Every crook wriggles free at least once, so it takes two or three
   grabs. The plane comes straight back for you.

Pick-ups: **coffee** (a burst of speed), **a bone** (Biscuit the police dog runs
ahead and slows the crook down) and **a badge** (one free bump).

### The officers

**Choose your officer** on the title screen shows each one in 3D: use the arrows
or tap a face, and drag to turn them round. They are all just as fast. Each has a
plane in their own colours, and things unlocked with stars fit everybody.

| Officer | |
|---|---|
| Bobby | the one with the moustache |
| Greta | plaits, freckles and a pink plane |
| Amara | curly puffs and an orange plane |
| Arjun | a beard and a police turban |
| Gladys | seventy years young, with a knitting needle in her bun |
| Bolt | a robot who runs on doughnuts |

They are in `OFFICERS` in `js/characters.js`; add a line there to add another.

### The plane, the drone and the boats

**Plane and drone** in Options has two settings:

- **All the time** (the usual one). You fly the whole chase, and the drone hovers
  over the crook dropping handcuffs. A pair that lands slows the crook down until
  they wriggle out, two pairs stop a boat, and the ones that miss can be picked
  up again. `js/air.js` has this way of playing and `RIDES.always` in
  `js/cases.js` has its numbers.
- **From rings**. You run, jump and slide, and fetch the plane (six seconds) and
  the drone (one net) from glowing rings along the road.

Every crook has a **boat** for a quick getaway, usually twice in a chase. It is
faster than running and ploughs through whatever is in the road. Captain Crook's
goes in the real water beside the pier, where he cannot be grabbed until he comes
back ashore.

| Crook | Boat |
|---|---|
| Sticky Stan | a rowing boat on pram wheels, with a doughnut on the sail |
| Captain Crook | a little pirate ship |
| Frosty Fingers | an ice boat on skis with a candy-cane mast |
| Lady Lightfinger | a neon hover speedboat |
| Professor Prank | a giant rubber duck |

How long they last, how fast they are and how often they turn up are all in
`RIDES` in `js/cases.js`.

### The cases

| Case | Place | Crook | Their trick |
|---|---|---|---|
| 1 | Market Street | Sticky Stan | drops banana skins |
| 2 | Golden Harbour | Captain Crook | rolls barrels at you |
| 3 | Snowflake Village | Frosty Fingers | bowls giant snowballs |
| 4 | Neon Nights | Lady Lightfinger | drops smoke bombs |
| 5 | Moonlight Funfair | Professor Prank | leaves jack-in-the-boxes |

Each case gives three stars: one for the catch, one for smashing enough things
and one for not bumping into much. Stars promote you and unlock things to wear.
**Night patrol** opens after the first catch: arrest as many crooks as you can
before the shift ends.

If a crook gets away, you are a little faster on the next try.

### Controls

| | Keyboard | Touch | Gamepad |
|---|---|---|---|
| Steer | `←` `→` or `A` `D` | drag | stick or D-pad |
| Barrel roll (jump, on foot) | `↑` or `W` | swipe up | A |
| Swoop (slide, on foot) | `↓` or `S` | swipe down | B |
| Siren / grab | `Space` or `Enter` | the big button | X or right trigger |
| Pause | `Esc` or `P` | pause button | |

## The files

| file | what is in it |
|---|---|
| `js/cases.js` | **start here to tune it**: the cases, difficulty levels, ranks, speeds and distances |
| `js/game.js` | one chase: running, obstacles, the crook's brain, grabbing, cutscenes, the camera |
| `js/rides.js` | how the plane, the drone, the net and the boats behave |
| `js/air.js` | flying the whole chase: things in the sky and the drone's handcuffs |
| `js/vehicles.js` | what the plane, drone and boats look like |
| `js/main.js` | boot, the frame loop, picture quality, moving between screens |
| `js/ui.js` | menus, wanted posters, the chase bar, prompts |
| `js/town.js` | the five places: houses, shops, lighting, and the buildings you run through |
| `js/props.js` | obstacles, breakable walls and pick-ups |
| `js/furniture.js` | crates, trees, lamps, cars and other street furniture |
| `js/characters.js` | the officers, the crooks, Biscuit and the townsfolk, plus how they move |
| `js/world.js` | slides the streets along and draws the wet-road reflections |
| `js/bend.js` | curves the straight road on the graphics card |
| `js/kit.js`, `js/materials.js`, `js/textures.js` | shapes, surfaces and painted textures |
| `js/sky.js`, `js/post.js`, `js/fx.js` | sky and light, picture finishing, debris and weather |
| `js/mugs.js` | photographs the crooks and the officers |
| `js/audio.js`, `js/input.js`, `js/save.js` | sound, controls, saved progress |

The game logic runs on a dead straight road; only the drawing is curved. Distance
along the road is `s`, sideways is `x`, and world `z` is `-s`.

**Picture** in Options is normally on Auto, which starts from a guess and steps
down if frames are slow. Add `?q=low`, `?q=medium` or `?q=high` to the address to
force one. `window.__app` exposes the running game, and `__app.step(1/60)`
advances it by one frame for testing.
