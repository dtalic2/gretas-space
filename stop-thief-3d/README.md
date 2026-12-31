# Stop, Thief!

A 3D police chase. You are Officer Bobby, and Bobby never stops running: steer,
jump, slide and smash straight through things until you are close enough to dive
on the crook.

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
2. **Keep your speed.** Jump low things, slide under bars and steer round big
   ones. Boxes, glass, laundry, snowmen and balloons can simply be run through.
   A bump slows you down.
3. **Burst through walls.** Crooks leave a crook-shaped hole. You leave a
   policeman-shaped one.
4. **Fill the siren.** Doughnuts, smashes and close shaves fill it. While it is
   on you run faster and smash everything.
5. **Grab!** When you are close and lined up, press the button to dive. Every
   crook wriggles free at least once, so it takes two or three grabs.

Pick-ups: **coffee** (a burst of speed), **a bone** (Biscuit the police dog runs
ahead and slows the crook down) and **a badge** (one free bump).

### The police plane, the drone and the boats

Two bigger pick-ups float in a glowing ring:

- **Police plane.** Bobby hops in and flies for six seconds, over everything low
  and straight through everything else. Up does a barrel roll, down swoops, and
  when the crook is close the big button dives on them from the air. It flies low
  by itself through buildings and leaves a plane-shaped hole in walls.
- **Police drone.** It flies ahead, shines a searchlight on the crook and drops a
  net that halves their speed. If they are in a boat, it breaks the boat.

Every crook has a **boat** for a quick getaway, usually twice in a chase. It is
faster than running and ploughs through whatever is in the road. Captain Crook's
goes in the real water beside the pier, where Bobby cannot grab him until he
comes back ashore.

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
and one for not bumping into much. Stars promote Bobby and unlock things to wear.
**Night patrol** opens after the first catch: arrest as many crooks as you can
before the shift ends.

If a crook gets away, Bobby runs a little faster on the next try.

### Controls

| | Keyboard | Touch | Gamepad |
|---|---|---|---|
| Steer | `←` `→` or `A` `D` | drag | stick or D-pad |
| Jump | `↑` or `W` | swipe up | A |
| Slide | `↓` or `S` | swipe down | B |
| Siren / grab | `Space` or `Enter` | the big button | X or right trigger |
| Barrel roll / swoop (in the plane) | `↑` / `↓` | swipe up / down | A / B |
| Pause | `Esc` or `P` | pause button | |

## The files

| file | what is in it |
|---|---|
| `js/cases.js` | **start here to tune it**: the cases, difficulty levels, ranks, speeds and distances |
| `js/game.js` | one chase: running, obstacles, the crook's brain, grabbing, cutscenes, the camera |
| `js/rides.js` | how the plane, the drone, the net and the boats behave |
| `js/vehicles.js` | what they look like |
| `js/main.js` | boot, the frame loop, picture quality, moving between screens |
| `js/ui.js` | menus, wanted posters, the chase bar, prompts |
| `js/town.js` | the five places: houses, shops, lighting, and the buildings you run through |
| `js/props.js` | obstacles, breakable walls and pick-ups |
| `js/furniture.js` | crates, trees, lamps, cars and other street furniture |
| `js/characters.js` | Bobby, the crooks, Biscuit and the townsfolk, plus how they move |
| `js/world.js` | slides the streets along and draws the wet-road reflections |
| `js/bend.js` | curves the straight road on the graphics card |
| `js/kit.js`, `js/materials.js`, `js/textures.js` | shapes, surfaces and painted textures |
| `js/sky.js`, `js/post.js`, `js/fx.js` | sky and light, picture finishing, debris and weather |
| `js/mugs.js` | takes the wanted-poster photographs |
| `js/audio.js`, `js/input.js`, `js/save.js` | sound, controls, saved progress |

The game logic runs on a dead straight road; only the drawing is curved. Distance
along the road is `s`, sideways is `x`, and world `z` is `-s`.

**Picture** in Options is normally on Auto, which starts from a guess and steps
down if frames are slow. Add `?q=low`, `?q=medium` or `?q=high` to the address to
force one. `window.__app` exposes the running game, and `__app.step(1/60)`
advances it by one frame for testing.
