# Pup Runway 🐾

Raise a puppy, level it up in challenges, win clothes and new dogs, then
strut the runway in fashion shows. The best-dressed dog wins **$1,000** in
round 1, **$2,000** in round 2, and so on, plus whatever extra the prize
wheel gives.

It's a single `index.html` with nothing to install. Open it in a browser, or
serve the folder over HTTP. Progress saves in the browser (`localStorage`).

## How it plays

1. **Pick a starter pup**: Golden Retriever, Pug or Corgi.
2. **Challenges** (🏆) earn XP and cash, and each win drops a prize. About
   4 in 5 prizes are a piece of clothing and 1 in 5 is a whole new dog.
   Challenges get harder as your dog levels up.
   - 🦴 **Treat Catch**: slide to catch treats and dodge bees
   - 🏃 **Hurdle Hop**: tap or press Space to jump hurdles (3 hearts)
   - 🌀 **Trick Time**: repeat a growing sequence of tricks
   - 🎾 **Ball Blast**: tap tennis balls, but not the cats
   - 🥤 **Find the Bone**: follow the cup with the bone through the
     shuffle (a 4th cup from level 6)
   - 🃏 **Pup Pairs**: match every pair of cards before the timer ends.
     Every card is shown for a few seconds first
   - 🎵 **Dance Party**: tap each arrow as it reaches its ring, a rhythm
     game with 10 misses allowed
   - 🛁 **Bubble Bath**: drag to scrub mud off your pup. From level 3 new
     splats keep landing
   - 🧩 **Paw Maze**: steer your pup through a maze to the bone. The maze
     grows from 5×7 to 10×12
   - ➕ **Treat Math**: three-choice sums. Counting bones at first, then
     adding and taking away, then times tables. Three wrong answers ends it
   - 🎈 **Balloon Pup**: tap to float through gaps in storm clouds
     (4 hearts; bumping the ground is free)
   - 👗 **Copycat Catwalk**: memorize a model dog's outfit, then pick each
     piece back out of three choices (3 hearts, more pieces as you level)
   - 🐑 **Sheep Roundup**: sheep run from your pup; push them up into the
     pen. Hedges fill the corners beside it, so sheep can't get stuck there
   - 🖼️ **Pup Puzzle**: a sliding-tile puzzle of your own dog in its outfit,
     3×3 that gets more mixed up as you level, then 4×4 from level 8
   - 🍪 **Cookie Stack**: drop sliding cookies onto a tower. Any overhang
     gets trimmed off. Slow cookies, 5 to 10 to stack depending on level
     (4 hearts)
   - 🔍 **Spot the Odd Pup**: find the one dog that's different. A
     different breed at first, then a different piece of clothing in
     grids of up to 5×5. Wrong taps cost 3 seconds
3. **Dress Up** (👗): six slots (hat, glasses, necklace, outfit, shoes,
   capes & wings), 57 items across four rarities.
4. **Fashion Show** (✨): round *N* needs a level *N+1* dog. Each round has
   a theme (Sparkle Night, Beach Party, Royal Ball, …). Three rival dogs
   walk first, then yours, and you tap **POSE!** three times as the marker
   passes through the gold zone. Score =
   outfit rarity + double points for on-theme items + 10 for a full outfit +
   charm (breed + 4 per level) + up to 30 for poses. Winning moves you to
   the next round and restocks the shop.
5. **Prize wheel** (🎡): after every show your dog spins a wheel for its
   cash prize. Slices are multiples of the round prize (`$1,000 × round`):
   - 1st place: 1× to 3× (never less than the round prize, 3× is the jackpot)
   - 2nd place: 0.1× to 0.75×
   - 3rd place: 0.05× to 0.4×
   - 4th place: 0.02× to 0.2×

   The result is rolled and saved before the wheel starts turning, so
   leaving mid-spin never loses the money.
6. **Dogs** (🐶): 14 breeds to collect, from Pug up to Galaxy, Unicorn and
   Golden Gem pups. Each dog levels up on its own.
7. **Shop** (🛍️): two tabs.
   - **Clothes**: six rotating items, restocked after every show you win.
   - **Dogs**: adopt any breed you don't have yet. Common $1,500,
     rare $4,000, epic $10,000, legendary $25,000. A new dog starts at half
     your current dog's level, the same as a dog won as a prize.
