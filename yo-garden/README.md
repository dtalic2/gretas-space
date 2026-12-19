# Yo Garden

A 3D gardening game where plants grow in real time, over real days.

Make your gardener (face, hair, clothes, hats and glasses), walk down the path
to **Yo Market**, take a trolley, look along the shelves and fill it with
seeds, young plants, pots, potting mix and floor tiles. Pay Kiki at the
checkout, carry it all home and set up your garden. Then come back over the
next days to water, pick and use what grows.

Play it at <https://dtalic2.github.io/gretas-space/yo-garden/>.

## What you can do

- **The market.** Five aisles: Potting Mix, Pots, Floor Tiles, Flowers and
  Fruits. Walk up to a shelf and press <kbd>E</kbd> (or tap it) to look along
  it. Tap anything to see what it does and put it in your trolley. You can't
  leave with an unpaid trolley.
- **Pots and room.** A little pot has room 1, a round pot 2, a big pot 4, a
  trough 6 and a raised bed 9. Every plant needs room: a strawberry 1, a rose 2,
  a blueberry bush 4, a pumpkin 6. Squash too many into one pot and the game
  warns you: crowded plants grow slower and lose stars.
- **Potting mix.** Fill a pot before you plant. Compost-rich mix grows 20%
  faster and one star better, water-keeper mix stays wet twice as long, and
  berry & citrus mix suits blueberries, lemons and oranges.
- **Growing.** Seeds sprout in about four minutes, so you see something on the
  first visit. After that a plant takes most of a day to a few days to be ready,
  and fruit trees take longest. Water keeps a pot damp for 18 hours; dry soil
  stops growth and costs a star.
- **Tap a plant** to see how many percent grown it is, what stage it's at, how
  long is left, its stars, and everything it's for: what Mr Bloom pays for it,
  which recipes use it, and whether it can become perfume (and why not, if not).
  There is a time-lapse of each plant in the garden book, with the real-life
  day count ticking up.
- **Selling.** Mr Bloom at the "We buy!" counter buys your harvest, your baking
  and your perfume. More stars sell for more.
- **Baking.** Flour, sugar, milk, bread, butter and eggs are free in the outdoor
  kitchen. Put them in the bowl with what you grew; when it matches a recipe it
  bakes, and baked goods are worth more than their fruit.
- **Perfume.** Three ★★★★ (or better) flowers or fruits go in the still. Only
  plants whose scent can really be taken out work: rose, lavender, jasmine,
  chamomile, lemon and orange. The others explain why not.
- **Dig it bigger.** Pay Digby to dig an extra row or column onto your garden.
  Each dig costs a bit more than the last.

## Controls

- Walk: the joystick in the bottom-left corner (push it with a finger or drag
  it with the mouse; on a touch screen a thumb anywhere in that corner works),
  or <kbd>WASD</kbd> / arrow keys.
- Look around: drag anywhere else on the screen. Zoom: scroll or pinch.
- Tap a pot, a plant, a shelf or a person to use it; you walk over by yourself.
- Use what's in front of you: <kbd>E</kbd>, <kbd>Space</kbd> or the big button.
- Bag <kbd>B</kbd>, garden book <kbd>P</kbd>, sound <kbd>M</kbd>,
  <kbd>Esc</kbd> to close things.

The game saves in the browser (`localStorage`, key `yoGarden.v1`) and works out
how much everything grew while you were away when you come back.

## How the plants grow

Each plant is built in code from its growth stage, so it grows a little at a
time, with more stems, leaves, buds, flowers and fruit as it goes, the way the
time-lapse films show it. The stages and their order come from real growing
guides and time-lapses:

- Sunflowers push up a single stalk, make a bud that faces the sun, then open
  at about 70–80 days.
- Lavender spikes open from the bottom upwards.
- Tulips come up from a bulb and open their cup last.
- Tomatoes flower in trusses up a stake; fruit goes green, orange, then red.
- Strawberries send out runners and set fruit that swells white, then reddens.
- Pumpkins and watermelons are vines that spill over the pot rim.
- Lemons, oranges and apples are small trees that blossom, then hang fruit
  that takes months to ripen.

Game time is squashed: an hour in the game stands for about three days
outside, so a sunflower that takes 77 days in real life is ready in about
27 hours.

### Sources

Time-lapses:

- [Plants-in-Motion](https://plantsinmotion.bio.indiana.edu/), Indiana University
- [A sunflower opening over 10 days](https://petapixel.com/2021/09/04/a-timelapse-of-a-sunflower-opening-over-10-days/), PetaPixel
- [Seed growing into a sunflower](https://laughingsquid.com/seed-growing-into-sunflower-plant/), Laughing Squid
- [A seed turning into a 1,300-pound pumpkin](https://boingboing.net/2022/01/06/time-lapse-of-a-wee-little-seed-turning-into-a-1300-pound-pumpkin.html/amp), Boing Boing
- [15 years of plant time-lapse videos](https://kottke.org/24/06/15-years-of-plant-time-lapse-videos), kottke.org

Growing guides:

- Sunflower: [NDSU stages of sunflower development](https://www.ag.ndsu.edu/publications/crops/stages-of-sunflower-development/a1145.pdf/view), [UMN Extension](https://extension.umn.edu/flowers/sunflowers)
- Marigold: [UMN Extension](https://extension.umn.edu/flowers/marigolds), [Johnny's Seeds](https://www.johnnyseeds.com/growers-library/flowers/marigolds/marigold-key-growing-information.html)
- Daisy: [Illinois Extension](https://extension.illinois.edu/flowers/shasta-daisy)
- Chamomile: [Johnny's Seeds](https://www.johnnyseeds.com/herbs/chamomile/common-chamomile-herb-seed-914.html)
- Lavender: [USU Extension](https://extension.usu.edu/yardandgarden/research/english-lavender-in-the-garden), [Johnny's Seeds](https://johnnyseeds.com/herbs/lavender/munstead-type-lavender-seed-943.html)
- Tulip: [UMD Extension](https://extension.umd.edu/resource/production-tulips-cut-flowers)
- Rose: [OSU Extension](https://extension.oregonstate.edu/catalog/em-9474-planting-bare-root-roses-spring)
- Jasmine: [RHS](https://www.rhs.org.uk/plants/popular/jasmine/growing-guide)
- Strawberry: [Penn State Extension](https://extension.psu.edu/growing-strawberries), [RHS](https://www.rhs.org.uk/fruit/strawberries), [Manitoba Agriculture](https://gov.mb.ca/agriculture/crops/crop-management/fruit-crops/strawberry-the-plant.html)
- Tomato: [Iowa State Extension](https://yardandgarden.extension.iastate.edu/faq/what-proper-spacing-when-planting-tomatoes-garden)
- Blueberry: [OSU Extension](https://extension.oregonstate.edu/catalog/ec-1304-growing-blueberries-your-home-garden), [UGA Extension](https://fieldreport.caes.uga.edu/publications/C1294/blueberry-fruit-set-development-and-ripening/)
- Raspberry: [OSU Extension](https://extension.oregonstate.edu/catalog/ec-1306-growing-raspberries-your-home-garden), [UMD Extension](https://extension.umd.edu/resource/growing-selecting-and-planting-raspberries-and-blackberries)
- Watermelon: [USU Extension](https://extension.usu.edu/yardandgarden/research/watermelon-in-the-garden), [UGA Extension](https://fieldreport.caes.uga.edu/publications/B996/commercial-watermelon-production/)
- Pumpkin: [Illinois Extension](https://extension.illinois.edu/gardening/pumpkin), [Mississippi State Extension](https://extension.msstate.edu/publications/growing-pumpkins-for-the-home-garden)
- Citrus: [UC ANR](https://ucanr.edu/blog/napa-master-gardener-column/article/citrus-tidbits)
- Apple: [RHS rootstocks](https://www.rhs.org.uk/fruit/fruit-trees/rootstocks)
- Perfume plants: [Galimard, Grasse](https://galimard.com/en/blog/perfume-plants-grasse-jasmine)

## Running it locally

```bash
python3 yo-garden/serve.py 8150
```

Then open <http://localhost:8150>. `serve.py` is `http.server` with no-cache
headers, so edits show up on reload.

Everything is in the repo: three.js is in `vendor/`, and there are no fonts,
images or scripts from other sites.

## Files

- `js/main.js`: start-up, the game loop, walking, the camera, what you can use
- `js/data.js`: plants, pots, potting mixes, tiles, recipes and prices
- `js/game.js`: the save, growing over real time, and every game action
- `js/plants.js`: the plant models at every growth stage
- `js/character.js`: the gardener and the people you meet
- `js/creator.js`: the "make your gardener" screen
- `js/world.js`: the cottage, kitchen, perfume table, path and Yo Market
- `js/market.js`: shelves, products, the trolley and looking along a shelf
- `js/garden3d.js`: the garden beds, pots, tiles and Digby
- `js/ui.js`, `js/craft.js`: panels, the bag, the book, checkout, selling,
  the kitchen and the perfume still
- `js/timelapse.js`: the time-lapse viewer in the garden book
