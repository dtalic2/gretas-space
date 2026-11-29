# Point Keeper

A points board. Everyone gets an account, you add or subtract points, and
profile pictures unlock as an account's points climb.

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
3. **Pictures unlock in fives.** Everyone starts as just their letter. Reaching
   a tier's points unlocks its five pictures, and tapping the profile picture
   opens the full list to choose from. Locked ones show as shadows with the
   points they need.

| Tier      | Unlocks at | Pictures |
| --------- | ---------: | -------- |
| Common    |         50 | 🐶 🐱 🐭 🐹 🐰 |
| Uncommon  |        100 | 🐻 🐼 🐨 🐸 🐵 |
| Rare      |        250 | 🦊 🦁 🐯 🐧 🦉 |
| Epic      |        500 | 🐙 🦈 🐬 🦖 🦩 |
| Legendary |      1,000 | 🤖 👽 👻 🥷 🧙 |
| Mythic    |      2,500 | 🦄 🐉 🧞 🧜‍♀️ 🦸 |
| Champion  |      5,000 | 👑 💎 🏆 🌟 🚀 |

A picture sits on the account's own colour inside a ring for its tier, and the
top three tiers' rings shimmer.

## Things worth knowing

- **Unlocks are kept.** The ladder goes by the most points an account has ever
  had (`best`), so subtracting points never takes a picture away. Undo is the
  exception: undoing the add that unlocked a tier locks it again.
- **Points can go below zero**, and as high as you like. They are stored as
  whole numbers of any size, so 999,999,999,999,999,999,999 + 1 is exact. One
  Add or Subtract takes up to 50 digits.
- **Everything is saved in this browser** (`localStorage`, key
  `point-keeper.v1`). A different browser or device has its own separate board,
  and clearing site data clears the board.

## Changing the ladder

`js/pictures.js` is the whole table: each tier's name, the points it unlocks
at, and its five pictures. Change the numbers or swap pictures freely; keep the
tiers in climbing order and leave picture ids alone, since accounts are saved
with them. A new tier also wants a ring and a chip colour in `css/style.css`
(search for `data-tier` and `.tier--`).

## Files

- `js/numbers.js` — big whole numbers: parsing, 1,234 grouping, "1.2 million"
- `js/pictures.js` — the unlock ladder
- `js/avatar.js` — colours, initials, and drawing the round picture
- `js/store.js` — the accounts and saving them
- `js/app.js` — the screens and dialogs
