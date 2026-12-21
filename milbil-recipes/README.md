# 🍰 Milbil.recipes

A recipe book with a search bar. Type any food, like *no-bake cheesecake*,
*pancakes* or *pumpkin soup*, and Milbil finds every recipe that matches. Pick
one that looks good and cook it: tick each ingredient as you add it and watch it
go into the bowl (4 eggs crack in one by one, milk pours, butter melts,
strawberries get chopped). Tick the whole list and you earn a ⭐ star, plus a
💎 gem if it was a hard recipe. Spend them in the **Milbil Shop** on Milbils that
stand round the edge of your screen.

**▶ Try it: https://dtalic2.github.io/gretas-space/milbil-recipes/**

No build step and no dependencies. Run it locally with:

```bash
python3 milbil-recipes/serve.py      # http://localhost:8152
```

---

## What's in it

- **962 recipes** in nine kinds: cakes, sweets, desserts, drinks, breakfast,
  baking, lunch, snacks and dinner. Each one has a photo, a level (🟢 easy,
  🟠 medium, 🟣 hard), a time, how many it serves, the ingredients and the steps.
  Recipes that need the oven, the stove or a sharp knife say **Grown-up help**.
- **Search that forgives typos.** *cheescake*, *pancaks*, *choclate chip cookys*
  and *pumkin soop* all find the right thing, and the results say what you
  meant ("Showing recipes for cheesecake, you typed …"). It knows other words
  for the same food (biscuit and cookie, fries and hot chips, icy pole and ice
  block, courgette and zucchini). Typing nonsense shows a grey box: **Sorry, no
  recipes found**.
- **The kitchen.** Every ingredient line is matched to a picture and an action:
  crack, pour, sprinkle, drop, chop, melt, squeeze, crush, scoop, grate or place.
  When you've ticked everything, Milbil stirs the bowl and shows the finished dish.
  Anything it doesn't recognise drops in as a coloured box with a grey **?**.
- **My Recipes** lists everything you've finished, newest first, with a picture
  of what it should look like and every ingredient that went in. Recipes you've
  started but not finished are under **Still cooking**.
- **Rewards.** A finished recipe earns a star once a day (so you can't tick the
  same one over and over); hard recipes earn a gem too. Your first visit comes
  with one free star.
- **The Milbil Shop.** Greta's own five Milbil drawings cost gems; the drawn
  Milbils cost 1 to 10 stars. They fill the border along the top, down the right,
  along the bottom and up the left. Tap one and it hops and says something. They
  all cheer when you finish a recipe. In the shop you can put any of yours away
  and bring it back.

Everything is saved in the browser (`localStorage`, key `milbil-recipes-v1`).

## How it's made

| Folder | What's there |
|---|---|
| `data/*.json` | The recipes, one file per kind. The format is in `tools/FORMAT.md`. A recipe can have **variants** (Lime Posset is a variant of Lemon Posset), which become recipes of their own. |
| `pics/` | One photo per recipe, made in Blender from the recipe's `pic` description (no photos from other websites). |
| `js/search.js` | The search: spelling fixes, word joining (*no bake* = *nobake*), plurals and other words for the same food. |
| `js/kitchen.js` | Which picture and action each ingredient gets, and the bowl animation. |
| `js/main.js` | The pages: home, results, a recipe, My Recipes and the shop. |
| `js/border.js`, `js/store.js` | The Milbils round the edge and what the browser remembers. |
| `js/milbil.js`, `js/cast.js`, `art/` | The Milbils, copied from Milbil Books. |

### Adding recipes

1. Add them to a file in `data/` following `tools/FORMAT.md`.
2. Check them: `python3 milbil-recipes/tools/check_recipes.py`
3. Make their photos with Blender (they were made with Blender 5.2). Only new or changed recipes are rendered:

```bash
blender -b -P milbil-recipes/tools/render_pics.py
```

Add `-- --force` to redo every photo, or `-- --only some-id,another-id` for a few.
The whole book takes about 25 minutes split over two processes
(`-- --part 0/2` and `-- --part 1/2`, then `-- --reindex`).
