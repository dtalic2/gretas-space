# 📺 The ads

Video ads for every game in Greta's Space, made in Blender 5.2 from Python
scripts. Most are 15 seconds; Milbil Clash and Yo Garden have 30-second ones
that tell a little story. They play on the
games page: <https://dtalic2.github.io/gretas-space/games/#ads>

Each ad is a little 3D scene from its game (with a few things the games don't
have yet), three big captions, a narrator, a made-up tune, and an end card
with the game's icon and title. The videos and their poster pictures are in
`games/ads/` as `<game>.mp4` and `<game>.jpg`.

## Making them again

You need Blender in `/Applications` (`brew install --cask blender`) and a Mac:
the narrator is the Mac's own `say` voice (Karen), and the icons are drawn by
Quick Look.

```bash
games/ads/blender/render_all.sh                 # every ad, about 5 minutes each
games/ads/blender/render_all.sh millbill alien-3d   # just these
```

To look at a few frames without making the whole video:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
  -P games/ads/blender/make_ad.py -- millbill --out /tmp/stills --stills 1.5,5,8.2,12 --samples 8
```

## How it fits together

- `adlib.py` is the toolkit: shapes, materials, text, Greta's neon drawings,
  3D milbils, animation helpers, captions, the end card, the music synth,
  narration and rendering.
- `scenes_*.py` hold one `@ad(...)` per game: its title, link, colours,
  captions (what's on screen and what the narrator says) and music, and a
  function that builds the scene and moves the camera.
- `make_ad.py` renders one ad; `render_all.sh` renders many.

Most ads run 15 s at 24 fps, 1280 × 720: the game scene for 9.75 s, then the
end card. To add a new game, copy an `@ad` block in a `scenes_*.py` file, give
it the game's folder name, and add a button for it in `games/index.html`.

An ad can be longer: `@ad(..., seconds=30, scene_end=26.0)` gives a 30 s ad
whose scene runs to 26 s. Pass explicit times to `bake()` and `cam_follow()`
there, as their defaults are the 15 s ones. Longer ads can also use
`music_cut=(t0, t1)` (the music stops for a cliffhanger), `play_now=True` (a
PLAY NOW button on the end card that a hand taps), `sound(t, name)` for extra
effects, and `tap_hand()` / `tap_path()` to show where to tap.
`scenes_yogarden.py` is a 30 s example.

`hooklib.py` has more hook tools for 30 s ads: `slam()` (huge words that crash
onto the screen), `card()` (a cut-away title card), `shake()`, `flash()`,
`punch()` (a quick zoom), `overlay()`, `hand()` and `tap()`, `counter()` (a
number that climbs), `shots()` (hard camera cuts), `hush()` (the music stops,
as many times as you like), `sfx()` with about twenty sound effects (boom, hit,
thud, gulp, scratch, riser, sad trombone...), and `end_card`, an end card with
a challenge line (`end_hook`) and a PLAY NOW button a finger taps. Use it with
`@ad(..., end_card=H.end_card)`. The Milbil Clash ad in `scenes_snakes.py` is
built with it.
