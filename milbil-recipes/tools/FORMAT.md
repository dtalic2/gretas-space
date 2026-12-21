# The recipe files

Every recipe in Milbil.recipes lives in one of the JSON files in `data/`. Each
file is a JSON array of recipe objects. `python3 tools/check_recipes.py` checks
every file; run it after any change.

Recipes are written for a child cooking with a grown-up nearby: clear, short
steps, metric amounts (g, ml, cups, tbsp, tsp), and Australian/British food
words (capsicum, zucchini, eggplant, coriander, mince, thickened cream, icing
sugar, caster sugar, plain flour, self-raising flour, biscuits, chips for hot
chips, ice blocks). Any step with an oven, stove, hot oil, boiling water or a
sharp knife says so ("Ask a grown-up to ...").

## A recipe

```json
{
  "id": "no-bake-cheesecake",
  "name": "Easy No-Bake Cheesecake",
  "level": "easy",
  "mins": 25,
  "wait": "4 hours in the fridge",
  "serves": 8,
  "cat": "cakes",
  "tags": ["cheesecake", "no bake", "cake", "dessert", "cream cheese", "party"],
  "pic": { "kind": "slice", "crust": "#b8854a", "body": "#f7eed8", "top": "#f7eed8", "deco": "none" },
  "ing": [
    "200 g plain sweet biscuits",
    "80 g butter, melted",
    "500 g cream cheese, softened",
    "100 g icing sugar",
    "300 ml thickened cream",
    "1 tsp vanilla extract"
  ],
  "steps": [
    "Crush the biscuits into fine crumbs in a zip-lock bag with a rolling pin.",
    "Mix the crumbs with the melted butter and press them into a 20 cm tin.",
    "Beat the cream cheese, icing sugar and vanilla until smooth.",
    "Whip the cream until thick, then fold it into the cream cheese mix.",
    "Spread it over the base and chill for at least 4 hours."
  ],
  "variants": [
    {
      "name": "No-Bake Strawberry Cheesecake",
      "add": ["250 g strawberries"],
      "tags": ["strawberry", "berries"],
      "step": "Slice the strawberries and arrange them on top just before serving.",
      "pic": { "top": "#e2394a", "deco": "strawberries" }
    }
  ]
}
```

| field | what it is |
|---|---|
| `id` | unique, lowercase, words joined with `-` |
| `name` | the title shown on the card, e.g. "Easy No-Bake Cheesecake" |
| `level` | `"easy"`, `"medium"` or `"hard"`. Hard recipes earn a gem, so keep them for genuinely tricky ones (yeast doughs, pastry, macarons, sushi, layered cakes, deep frying, tempering). Aim for roughly 45% easy, 35% medium, 20% hard. |
| `mins` | hands-on minutes (a number) |
| `wait` | extra time spent waiting (baking, chilling, rising), as words, or `""` |
| `serves` | a number |
| `cat` | one of `cakes`, `sweets`, `desserts`, `breakfast`, `drinks`, `baking`, `lunch`, `snacks`, `dinner` |
| `tags` | 4–10 lowercase search words: the dish type, main ingredients, flavours, other names people use for it, and words like `no bake`, `vegetarian`, `vegan`, `gluten free`, `quick`, `party`, `christmas`, `healthy`, `spicy` when true |
| `pic` | how the picture of the finished dish is drawn: see below |
| `ing` | 3–14 ingredient lines. Start with the amount when there is one ("4 eggs", "200 g plain flour", "1 tbsp olive oil", "2 ripe bananas", "a pinch of salt"). Use the plain everyday name of the food so the game can draw it: say "eggs", "milk", "butter", "strawberries", not brand names. One food per line. |
| `steps` | 3–10 short steps, each one sentence or two |
| `variants` | optional list of other versions of this recipe. Each becomes its own recipe with its own card and picture: `name` (required, the full title), and any of `add` (extra ingredient lines), `remove` (exact ingredient lines from `ing` to leave out), `tags` (extra tags), `step` (one extra step added at the end), `pic` (fields that replace the base picture's), `level`, `mins`, `wait`. Only add variants that are real, sensible dishes. |

## Pictures (`pic`)

Every picture is rendered as a photo of the dish on a plate or in a bowl on a
table. Pick the `kind` that looks most like the finished dish and give its
colours as `#rrggbb` hex. Colours should be the real food's colours (golden
`#d9a35a` for baked dough, `#5a3220` for chocolate cake, `#f7eed8` for
cheesecake filling, `#c8402a` for tomato sauce, and so on).

Every kind also takes `"deco"`: a garnish scattered on top (default `"none"`).

| kind | looks like | fields |
|---|---|---|
| `slice` | a wedge cut from a round cake, cheesecake, pie or tart | `crust` (base colour, or `""` for none), `body`, `top` (top layer colour), `deco` |
| `cake` | a whole round cake on a stand | `body`, `icing`, `layers` (1–3), `deco` |
| `cupcakes` | three cupcakes with swirled icing | `case` (paper case colour), `body`, `icing`, `deco` |
| `muffins` | three domed muffins | `body`, `case`, `deco` |
| `cookies` | a pile of round cookies or biscuits | `body`, `deco` |
| `bars` | square pieces: brownies, slices, fudge, flapjacks | `body`, `top` (or `""`), `base` (or `""`), `deco` |
| `balls` | round balls: truffles, bliss balls, cake pops, arancini | `body`, `coat` (or `""`), `deco` |
| `donuts` | ring donuts | `body`, `icing`, `deco` |
| `pancakes` | a stack of pancakes | `body`, `syrup` (or `""`), `deco` |
| `waffles` | waffles | `body`, `syrup` (or `""`), `deco` |
| `crepes` | folded crepes | `body`, `filling`, `deco` |
| `pie` | a whole round pie, tart or quiche | `crust`, `filling`, `lattice` (true/false, a pastry lattice on top), `deco` |
| `dish` | a rectangular baking dish: lasagne, crumble, mac and cheese, bakes | `fill`, `top`, `deco` |
| `bowl` | a bowl of something | `fill`, `style`, `chunks` (list of 1–4 colours of the pieces in it), `deco`. `style` is `smooth` (soup, porridge, yoghurt, dips, custard), `chunky` (curry, stew, chilli, fruit salad, popcorn), `noodles` (ramen, noodle soup, stir-fried noodles), `grains` (rice dishes, fried rice, risotto, cereal), `leafy` (salads) |
| `pasta` | pasta on a plate | `pasta` (colour of the pasta), `sauce`, `style` (`spaghetti`, `tubes`, `shells`, `bows`), `deco` |
| `plate` | a main meal on a plate | `main` (colour), `shape` (`slab` for steak/schnitzel/fish fillet, `drumsticks`, `pieces` for chunks, `balls` for meatballs/rissoles, `mound` for mash/rice/scrambled things, `roll` for rolled things like sausages), `side` (colour, or `""`), `side2` (colour, or `""`), `sauce` (colour, or `""`), `deco` |
| `pizza` | a round pizza | `sauce`, `cheese`, `toppings` (list of 0–3 colours), `deco` |
| `burger` | a burger | `bun`, `patty`, `cheese` (true/false), `salad` (true/false), `deco` |
| `sandwich` | sandwich triangles showing the layers | `bread`, `fillings` (list of 1–3 colours), `deco` |
| `wraps` | wraps or burritos cut in half | `wrap`, `fillings` (list of 1–3 colours), `deco` |
| `tacos` | tacos | `shell`, `fillings` (list of 1–3 colours), `deco` |
| `toast` | toast with a topping | `bread`, `topping`, `deco` |
| `eggs` | an egg dish | `style` (`fried`, `scrambled`, `omelette`, `boiled`), `deco` |
| `glass` | a tall drink | `liquid`, `liquid2` (a second layer colour, or `""`), `cream` (true/false whipped cream on top), `straw` (true/false), `deco` |
| `mug` | a hot drink | `liquid`, `cream` (true/false), `deco` |
| `jar` | a glass jar or cup with layers: parfaits, overnight oats, trifle, mousse, jelly cups | `layers` (list of 1–4 colours, bottom first), `deco` |
| `icecream` | ice cream | `scoops` (list of 1–3 colours), `cone` (true/false), `deco` |
| `popsicles` | ice blocks on sticks | `colors` (list of 1–3 colours) , `deco` |
| `skewers` | kebabs or fruit on sticks | `chunks` (list of 2–4 colours) |
| `sushi` | sushi | `style` (`rolls` or `nigiri`), `fill` (list of 1–3 colours) |
| `dumplings` | dumplings | `body`, `style` (`steamed` or `fried`), `sauce` (or `""`) |
| `pieces` | finger food on a plate | `body`, `shape` (`sticks` for chips/fries, `nuggets`, `rolls` for sausage rolls/spring rolls, `wedges`, `triangles` for nachos/samosas, `rounds` for fritters/patties/scones), `dip` (colour, or `""`), `deco` |
| `bread` | bread and buns | `crust`, `crumb`, `shape` (`loaf`, `round`, `rolls`, `baguette`, `croissants`, `pretzels`, `scones`, `plait`), `deco` |
| `pudding` | a turned-out pudding: jelly, panna cotta, crème caramel, sticky date pudding | `body`, `sauce` (or `""`), `deco` |
| `meringue` | pavlova or meringues | `style` (`pavlova` or `kisses`), `cream` (colour), `deco` |

`deco` is one of: `none`, `berries`, `strawberries`, `blueberries`,
`raspberries`, `cherries`, `banana`, `lemon`, `orange`, `lime`, `mint`,
`herbs`, `chocolate`, `chips` (chocolate chips), `sprinkles`, `nuts`, `seeds`,
`cream`, `caramel`, `sauce`, `cookie`, `coconut`, `cheese`, `tomato`, `chilli`,
`marshmallows`, `icing-sugar`, `mango`, `kiwi`, `apple`, `peach`,
`passionfruit`, `sesame`, `spring-onion`, `egg`, `avocado`, `candy`, `oreo`,
`pineapple`, `grapes`, `watermelon`, `olives`, `mushroom`, `corn`, `peas`.
