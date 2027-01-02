# 🖨️ Milbil Maker 3D

Design a milbil and 3D-print it. Pick its colours, eyes, mouth, hat, tummy
badge, extras and something to hold, turn it round, and download a file for the
printer.

**▶ Make one: https://dtalic2.github.io/gretas-space/milbil-maker-3d/**

On a computer:

```
python3 milbil-maker-3d/serve.py      # http://localhost:8156
```

## Printing

- **3MF** has a part for each colour, for printers that can swap filament.
  **STL** is one solid piece, for one colour.
- Milbils print lying on their backs, with no supports, then stand up on their
  own feet. Use 0.2 mm layers and 15% infill.
- A plain one is about 5, 7.5 or 10.5 cm tall. Hats and balloons add to that.
- **Up to 4** colours is the usual setting, because that is what a four-spool
  changer holds. The smallest bits borrow the nearest colour that's left.
- Only the front is coloured unless you tick **Colour it all the way to the
  back**. The rest is the outline's colour, which saves a lot of filament swaps.

The colour files have been checked as 3MF and sliced in one colour with
PrusaSlicer. They follow what Bambu Studio and OrcaSlicer read, but haven't
been opened in either yet.

## Files

- `js/data.js` has the colours, the choices and the cast. Chomp, Hattie, Petal,
  Scoop and Sunny come first, made to look like Greta's drawings in `art/`.
- `js/model.js` turns a milbil into solids, one for each colour.
- `js/files.js` writes the 3MF and STL files.
- `js/worker.js` does the shaping away from the page; `js/view.js` shows it;
  `js/main.js` runs the page.
- `vendor/` has three.js and [Manifold](https://github.com/elalish/manifold)
  3.5.5 (Apache 2.0), which joins and cuts the solids.

After changing a shape, run `node milbil-maker-3d/tools/check.mjs`. It makes 376
milbils and checks that each is one watertight piece, lies flat with nothing
overhanging, has colours that fit together exactly, and stands up.
