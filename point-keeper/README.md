# Point Keeper

A points board. Everyone gets an account, you add or subtract points, and
milbils unlock for an account's profile as its points climb.

It is a plain static folder — HTML, CSS and a few scripts. No build step, no
network, no libraries.

## Running it

```bash
python3 serve.py
```

Then open http://localhost:8140. The server only adds no-cache headers and
prints the address to type on a phone on the same Wi-Fi. From the project root,
`.claude/launch.json` has it as **point-keeper**. Double-clicking `index.html`
works too.

## How it works

1. **Add account** and type a name. The account gets a randomly coloured circle
   with the name's first letter in white — "millbill" gets a white **M**. The
   dice on the circle rolls another colour.
2. **Tap an account.** There are two buttons, **Add** and **Subtract**, and the
   point count at the bottom. Press one, type how many points, press Enter.
   The line under the box shows the sum before you commit to it, and the
   message afterwards has an **Undo**.
3. **Milbils unlock a set at a time.** Everyone starts as just their letter.
   Reaching a tier's points unlocks its milbils — the first five at 50 — and
   tapping the profile picture opens the full list to choose from. Locked ones
   show as shadows with the points they need.

| Tier      | Unlocks at | Milbils |
| --------- | ---------: | ------- |
| Common    |         50 | Common Milbil, Sprouty, Freckles, Snooze, Giggle |
| Uncommon  |        100 | Farmer Milbil, Sporty, Cosy, Bowtie, Brainy, Toothy, Party, Gus, Zig, Tumble |
| Rare      |        250 | Blossom, Scoopy, Floaty, Starry, Wizzle, Fizz, Puddle, Doodle, Bobbin, Marzi |
| Epic      |        500 | Royal Milbil, Golden Milbil, Rainbow Milbil, Boo, Chef Bil |
| Legendary |      1,000 | Petal, Chomp, Hattie, Sunny, Scoop |

That is all 35 milbils that have turned up in the milbil games: the same cast
as Milbil Books and its 📰 Stream (`milbil-books/js/cast.js`), so a milbil added
there wants adding here too. The first four tiers are the ones the AI made, for
Milbil Café, MilMATHS, the Ningy-Ningy Canteen and Milbil.io: the page draws
each one the way Greta draws milbils — a tall box with a line across the
middle, stick arms and legs, a glowing outline — plus a hat or a face or
something to hold. The Legendary five are the traditional milbils, **Greta's
own drawings** (the same cut-outs as `milbil-town-3d/art/`), so they are the
rarest and need the most points.

The five rarities and who sits in them come from Milbil GO. The Canteen's eight
and Chef Bil aren't in that game, so they were slotted in by how fancy they
look.

A milbil stands in the profile circle on a night sky tinted with the account's
colour, inside a ring for its tier (the Legendary ring shimmers). The account's
coloured letter stays on as a small tag at the corner, so two accounts wearing
the same milbil are still easy to tell apart.

## Things worth knowing

- **Unlocks are kept.** The ladder goes by the most points an account has ever
  had (`best`), so subtracting points never takes a milbil away. Undo is the
  exception: undoing the add that unlocked a tier locks it again.
- **Points can go below zero**, and as high as you like. They are stored as
  whole numbers of any size, so 999,999,999,999,999,999,999 + 1 is exact. One
  Add or Subtract takes up to 50 digits.
- **Everything is saved in this browser** (`localStorage`, key
  `point-keeper.v1`). A different browser or device has its own separate board,
  and clearing site data clears the board.

## Changing the ladder

`js/pictures.js` is the whole table: each tier's name, the points it unlocks
at, and its milbils. Change the numbers or move milbils between tiers freely;
keep the tiers in climbing order and leave the ids alone, since accounts are
saved with them. A new tier also wants a ring and a chip colour in
`css/style.css` (search for `data-tier` and `.tier--`).

A drawn milbil is one line: an id, a name, and a `look` made of the features
`js/milbil-art.js` knows (`line`, `fill`, `hat`, `eyes`, `mouth`, `extra`,
`hold`, `badge`). Another drawing of Greta's is a PNG in `art/` (see
`tools/cutout.py` in Milbil Town 3D for making one from a photo) plus its
`size` and a `frame`: the circle, in the picture's own pixels, that a round
profile shows.

## Files

- `js/numbers.js` — big whole numbers: parsing, 1,234 grouping, "1.2 million"
- `js/milbil-art.js` — draws a milbil, whole or zoomed to fit a circle
- `js/pictures.js` — the unlock ladder: every milbil and the points it needs
- `js/avatar.js` — colours, initials, and putting the round picture together
- `art/` — Greta's five drawings, as transparent PNGs
- `js/store.js` — the accounts and saving them
- `js/app.js` — the screens and dialogs
