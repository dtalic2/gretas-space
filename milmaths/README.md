# 🧮 MilMATHS

Four stages of Australian Curriculum maths, thirty rows and a test each, and
one milbil who walks beside you the whole way. Each stage is a journey — the
park, the beach, the swamp, the mountain — and every lesson takes you further
along it.
Every question you answer earns **XP**, and XP buys milbils in the shop — or the
parts to build one of your own.

**▶ Play it: https://dtalic2.github.io/gretas-space/milmaths/**

No build step and no dependencies. Run it locally with:

```bash
python3 milmaths/serve.py      # http://localhost:8134
```

---

## Five tabs

| | | |
| --- | --- | --- |
| 🏠 | **Home** | Your stage: the lesson you are on, the comics in front of it, the test at the end, and the time scale for today. |
| 📚 | **Library** | All forty comics. Anything you have unlocked can be read again whenever you like. |
| 👾 | **Milbils** | The shop, the workshop where you build your own, and the features. |
| 🎮 | **Games** | The arcade: six games, none of which pays anything. |
| ⏳ | **Time** | Where your hours actually went — lessons, games, everywhere else. |

## Four walks

Each stage is a journey somewhere, and every lesson takes you a bit further
along it. Between the lessons you pass things — a noticeboard, the duck pond,
the Ningy-Ningy canteen parked up where it has no business being — each drawn
in SVG against the theme's colours, with a dashed trail running down the page
behind the rows.

**All four walks are in 3D**, built with three.js: drag to turn, pinch to zoom.
Each one has your own milbil standing on a **START pedestal** at the near end of
the path, ten things to find, and two sums carved on stone where you can't miss
them. If the browser cannot do WebGL, each quietly falls back to its flat
drawing.

| Stage | Walk | Some of what stands in it | Sums on the stone |
| --- | --- | --- | --- |
| 1 | **The Park** | the iron gates, the duck pond, the bandstand, the café, the noticeboard, benches and oaks | `7 × 8 = 56`, `−4 + 9 = 5` |
| 2 | **The Beach** | the sea and the shoreline, the pier, the lighthouse, the ice-cream van, deckchairs, a gull, a sandcastle | `3/4 = 75%`, `½ of 18 = 9` |
| 3 | **The Swamp** | the boardwalk, head-high reeds, lilypads, a very large frog, a heron, the ranger's hut on stilts, a rope bridge | `A = l × w`, `360° in a turn` |
| 4 | **The Mountain** | the pines, the falls, a rope bridge, a cairn, boulders, the shelter, the summit with its flag | `x + 7 = 12`, `2 + 3 × 4 = 14` |

The Ningy-Ningy canteen turns up once in every stage, including at nine hundred
metres up a mountain. The driver refuses to explain.

**Nothing moves on its own.** There is no animation loop: a scene draws one
frame when it is built, one when the canvas changes size, and one each time you
move the view. Nothing drifts about behind the lessons you are trying to read,
and four of them on one page cost nothing once they are up. A place is only
built when you scroll it into view, and all four are torn down — contexts,
geometries, textures and all — the moment you leave Home.

The wheel only zooms once you have taken hold of a scene (or are pinching a
trackpad); otherwise it scrolls the page, as it should. The walks sit in the
middle of a long list of lessons, and a scene that swallowed the scroll would
be a menace.

three.js is vendored in `vendor/`, the same copy and the same import map as the
other 3D games on this account. Nothing is fetched from anywhere.

## The four stages

The whole game is Year 6. The four stages are the strands of it, grouped so each
is about a term's worth of work. You start at Stage 1, lesson 1, and nothing
else in the game is reachable.

| | Stage | Year 6 strand | What it covers |
| --- | --- | --- | --- |
| 🔢 | **1 · Integers, Primes and Place Value** | Number | Integers and where they turn up, factors and multiples, prime, composite, square and triangular numbers, decimal place value, multiplying and dividing by powers of 10, rounding and estimating |
| 🍕 | **2 · Fractions, Decimals and Percentages** | Number | Equivalence and simplifying, comparing and ordering, improper fractions, adding and subtracting with related denominators, multiplying by a whole number, percentages of a quantity, discounts, best buys and change |
| 📐 | **3 · Measurement and Space** | Measurement and Space | Metric conversion with decimals, perimeter, area of rectangles and compound shapes, volume and capacity, angles on a line, at a point and vertically opposite, the Cartesian plane and its four quadrants, cross-sections, transformations, timetables |
| 🧮 | **4 · Algebra, Statistics and Chance** | Algebra, Statistics and Probability | Order of operations, finding unknowns in equations with brackets, growing patterns and rules, divisibility, reading and comparing data displays, mode, range and shape, judging statistical claims, probability on the 0–1 scale, chance experiments |

**Every stage is thirty rows: twenty lessons with a comic in front of every
other one.** The stage test sits at the end, after all thirty. That is 80
lessons, 40 comics and 4 tests across the game — **463 questions**.

### What the game says, and what the questions are

**The game labels itself Year 4. The questions are written to Year 6.** That is
deliberate and it is the owner's choice: the work is pitched a couple of years
up, but presented to the player as their own year level so it does not look
daunting. In the source, each stage carries both — `year` is the level the
questions are really written to, and `shownYear` is the label that gets
printed. `year` is the honest record; do not change it to match the display.

### A note on the curriculum codes

Earlier versions printed an AC content-description code (`AC9M6N01` and so on)
against each lesson. They no longer do. ACARA's own site could not be reached
from the machine this was built on, and the secondary sources that could be
reached disagree with each other about which code covers which topic. Naming the
**strand and the topic** — which is not in doubt — is the honest version. If you
want the exact codes back, they are a short job once the official page is
reachable.

## One lesson at a time

- Each lesson has **five or six questions** — short on purpose, because a
  lesson is failed by getting three wrong and because fifteen minutes after
  school does not stretch far.
- Every lesson row says which lesson it is as well as what it is called —
  "Lesson 7 · Prime Numbers".
- The lesson you are on is the green one. Everything below it is locked.
- Every question gives you **two goes**. Get it wrong twice and MilMATHS shows
  you the answer and explains it, which still earns a little.
- You can go back over anything you have already done — but **a lesson only pays
  XP the first time**. Going back is for the stars, not the money.

### Stars

Stars count the questions you did **not** get right first go.

| Stars | Wrong | |
| --- | --- | --- |
| ★★★ | none | everything right first time |
| ★★ | one | |
| ★ | two | |
| ☆☆☆ | **three or more** | **the lesson does not count** |

No stars means the lesson stays open and so does everything behind it. Read the
explanations, go again, and two wrong will do it. Nothing else is lost — the XP
you earned on the way through is yours either way.

## The stage test

At the end of every stage there is a **test of twelve questions**, on exactly the
material the stage taught but asked a step harder: bigger numbers, two steps
instead of one, a fact turned round. It is not a lesson:

- **One go** at each question.
- **Scratch pad only** — no hints, no number line, no times table poster.
- **More than three wrong and the whole stage starts again.** All twenty lessons
  unlock and have to be worked through from lesson 1.

Failing costs you lessons and nothing else. Your XP, your comics, your milbils
and everything you have bought stay exactly where they are, and the lessons you
redo simply pay no XP the second time.

**Passing the test is the only thing that opens the next stage.**

## The comics

Forty of them — ten a stage, one in front of lessons **1, 3, 5, 7, 9, 11, 13,
15, 17 and 19**, so each comic sets up the two lessons that follow it. Each is a
two- or three-page comic in which milbils you have met in the other games work
the idea out loud before you are asked to use it — Chomp staring at a bank
balance of minus twelve dollars, Brainy proving that seven biscuits will not
share, Chef Bil filling a tub with a thousand centimetre cubes, Starry deciding
a coin is bent after ten flips.

The first time you open one is worth 15 XP, the comic in front of a lesson opens
by itself the first time you start that lesson, and every one of them lives in
the **Library** tab afterwards.

The pictures are drawn in SVG against the theme's own colours, so they turn into
chalk on the Blackboard theme without a second copy of anything.

## XP

| | |
| --- | --- |
| **+10** | right first go |
| **+4** | right on the second go |
| **+2** | wrong twice — the game shows you, and you still get something |
| **+20** | finishing a lesson for the first time |
| **+30** | on top, if every question was right first go |
| **+15** | reading a comic for the first time |
| **+10** | per right answer in a stage test (first sitting) |
| **+150** | passing a stage test for the first time |

A clean run of MilMATHS — every lesson, every comic, every test, nothing wrong —
pays about **10,300 XP**, and there is still more than that on the shelves if
you want all of it. You cannot have everything in one pass.

Spending never costs you a rank. MilMATHS keeps two numbers: the XP in your
pocket, which goes down when you buy something, and every XP you have *ever*
earned, which only ever goes up. Ranks — Counter, Adder, Timeser, Fractioneer,
Decimalist, Measurer, Algebraist, Milbil Maths Champion — run off the second.

## Milbils

**Eighteen of them in the shop**, from the Common Milbil you start with up to the
Rainbow Milbil at 5,000 XP. Every single one has turned up in another game on
this account — Milbil Café, Milbil Lunchbox, Milbil Town 3D, Milbil Go,
Milbil.io, Milbil Garden, the Ningy-Ningy Canteen — and each card says where.
Five of them (Chomp, Petal, Sunny, Hattie and Scoop) are Greta's own drawings.

**The workshop** sells the pieces separately: **fifty-one parts** across eight
tabs — colour, hat, eyes, mouth, **outfit**, **shoes**, accessories and a badge.
Outfits run from stripes and overalls up to a raincoat, a party dress and a
tutu; shoes from trainers and sandals to boots, wellies and ballet shoes. Buy a
part once and it is yours to use in any combination for ever. Eleven are free
from the start, so you can build something the moment you arrive. Name it, save
it, and it sits with you like any of the others — and stands on the START
pedestal in the park, in your colour.

**Twelve features**, which actually change the game:

| | Thing | XP | What it does |
| --- | --- | --- | --- |
| 💡 | Hint Button | 250 | A nudge on the questions that have one. Never in a test. |
| ✏️ | Scratch Pad | 350 | Somewhere to work it out with your finger. Allowed in tests. |
| 📏 | Number Line | 400 | −10 up to 20, whenever you want it. |
| 🧾 | Times Table Poster | 500 | The whole 12 × 12 grid. Looking is allowed, except in a test. |
| ↩️ | Second Go | 650 | One wrong answer a lesson stops counting against your stars. |
| ⏱️ | Five More Minutes | 450 | Adds five minutes when the clock runs out. |
| 🔥 | Streak Bonus | 900 | Three right in a row and everything after is worth 2 XP more. |
| ✨ | Double XP | 2000 | Every new lesson pays twice. Worth it if you buy it early. |
| 🎊 | Confetti | 150 | Pure waste of XP. Highly recommended. |
| 🔊 | Sound Effects | 200 | Beeps and bloops. |
| 🌙 | Night Mode | 300 | Dark everything. |
| 🟩 | Blackboard Theme | 700 | Chalk on green. |

## The arcade

Six games behind the 🎮 tab. Four are written here and drill something the
lessons teach; two are whole games from elsewhere in Greta's Space, loaded from
their own folders so you never leave MilMATHS.

| | Game | Drills | Kept |
| --- | --- | --- | --- |
| 🐍 | **Snake Edition** | times tables, division facts, integers | most right |
| 🔢 | **Milbil Place Value** | place value, whole numbers and decimals | most right in 60s |
| ✖️ | **Times Table Tap** | multiples of 3 to 12 | most found |
| 🫧 | **Fraction Catch** | equivalent fractions, decimals, percentages | most caught |
| 🟩 | **Snake** | nothing — it is a break | its own high score |
| 🥚 | **Egg Heist 3D** | nothing — it is a break | its own |

**Nothing in the arcade pays.** No XP, no coins, no stars, no rank, and games
do not move the maths scale on Home either. A game keeps exactly one number —
your best run — and that is all it keeps. This is deliberate: grinding Times
Table Tap for an hour should never out-earn doing a lesson, and a child who
notices that games are the faster way to XP will stop doing lessons. The code
backs it up rather than relying on care: nothing in `games.js` or
`minigames.js` imports `earn`.

The two linked-in games open in a frame from `../snake-3d/` and
`../3x3-eggs-3d/`, which is also why `serve.py` serves the whole of Greta's
Space and opens at `/milmaths/` — from inside `milmaths/` alone those two are
a 404 locally while working perfectly on GitHub Pages.

### Being offered a game

Every third lesson of the day, and again the first time a day's maths goes past
twenty minutes, the results screen offers a game on the way out. It picks the
one that drills what the lesson just taught — a place value lesson offers
Milbil Place Value, an integers lesson offers Snake Edition — and it says
plainly that the game pays no XP, because a break offered honestly is not the
same as a reward dangled.

It never offers one after a lesson you failed. Being sent off to play right
after missing three questions reads as a consolation prize.

## Three different clocks

They measure different things, and the game keeps them apart on purpose.

**The countdown (⏱ at the top)** is how long you are here for today. You set it,
it counts down, and it runs **wherever you are in the game — the shop
included** — because it is measuring the time you have been sitting at the
screen. It stops when you switch away from the tab, and it resets at midnight.
**It never stops you doing anything.**

**The 0–300 minute scale (on Home)** is how long you have actually spent on
maths. It only counts time in a **lesson, a test or a comic**. Browsing the
shop, building a milbil, playing a game and reading the settings do not move it
at all. The little gold mark on the scale is today's suggestion.

**The ⏳ tab** splits the whole visit three ways, for today and for all time:

| | |
| --- | --- |
| **Lessons** | a lesson, a test or a comic was on screen — the same number the Home scale shows |
| **Games** | a game was on screen |
| **Everywhere else** | the map, the library shelf, the shop, the workshop, settings |

The three add up to the time MilMATHS was actually in front of you. All of them
stop when you switch away from the tab or put the tablet down.

### What it suggests, and why

MilMATHS works out a number from three things: **what day it is**, **what time
it is** and **which public holidays are on where you live**.

The day sets the starting figure:

| Day | Suggests |
| --- | --- |
| Christmas Day, Good Friday, New Year's Day, Anzac Day, your birthday | **nothing at all** |
| Christmas Eve | 5 minutes |
| Any other public holiday in your state | 10 minutes |
| School holidays, weekday | 20 minutes |
| Saturday or Sunday | 15 minutes |
| Friday | 10 minutes — you have done a whole week of school |
| Monday to Thursday in term time | 15 minutes |
| Pi Day (14 March) or a leap day | 5 minutes extra, for luck |

The time of day can only ever take minutes *away*:

| Time | Caps it at |
| --- | --- |
| Before 6 am | 5 minutes — go back to bed |
| 6–8:30 am on a school day | 10 minutes — a warm-up, not a lesson |
| 9 am–3 pm on a school day | 5 minutes — you should be at school! |
| 7–8:30 pm | 10 minutes |
| After 8:30 pm | 5 minutes |

### Public holidays

Worked out in the browser, with no website involved, for whichever state you
pick in Settings: New Year's Day, Australia Day, Good Friday, Easter Saturday,
Easter Sunday, Easter Monday, Anzac Day, the King's Birthday, Labour Day (which
is in March, May or October depending on where you live), Christmas Day and
Boxing Day — plus the ones only one state gets: Canberra Day, Adelaide Cup Day,
Western Australia Day, Picnic Day, Melbourne Cup Day, Grand Final Friday, the
Royal Hobart Regatta and the Royal Queensland Show.

Weekend holidays shift properly. Christmas on a Saturday gives you the Monday
*and* the Tuesday, which is the bit most calendars get wrong. Easter is computed
with the anonymous Gregorian algorithm, so it is right in every year rather than
looked up in a table that runs out.

**Two things are deliberately approximate**, and the game says so on the Today
screen: school term dates (they differ by state and move every year, so the four
breaks are averaged) and the handful of holidays proclaimed year by year
(Western Australia's King's Birthday, Brisbane's show day).

### Coming back after a while

If you have not opened MilMATHS for **two days or more**, the next time you do
it says so before anything else:

> ⚠️ **Caution** — You haven't played this game for a long time. We strongly
> recommend that you keep reinforcing your learning.

Nothing is lost when that happens. Your stage, your stars and your XP are
exactly where you left them.

## Your name

You pick it on the way in, and you can change it later in Settings along with
your state, your birthday, the theme and the sound. Your birthday is optional —
MilMATHS just gives you the day off if you tell it.

---

## How it is built

Plain ES modules, no framework, no build step, nothing loaded from anywhere
else. Everything — fonts, pictures, the holiday calendar — is in this folder.

```
milmaths/
├── index.html
├── manifest.json        installable, works offline once loaded
├── icon.svg
├── serve.py             local server: whole site, no-cache, opens at /milmaths/
├── art/                 Greta's drawings: Chomp, Petal, Sunny, Hattie, Scoop
├── vendor/              three.js r160, vendored — nothing is fetched
├── css/style.css        three themes out of one set of variables
└── js/
    ├── curriculum.js    4 stages, 80 lessons, 4 tests, 463 questions
    ├── books.js         the 40 comics, their cast and their pictures
    ├── places.js        the four walks: scenes, landmarks and where they sit
    ├── world3d.js       The four walks as three.js scenes
    ├── games.js         the arcade shelf, the ⏳ tab, and when to offer a game
    ├── minigames.js     the four maths games. Nothing here can earn XP
    ├── shop.js          18 milbils, 51 workshop parts, 12 features, 8 ranks
    ├── clock.js         holidays, recommendations and the countdown
    ├── state.js         everything saved, and all the locking rules
    ├── lesson.js        running a lesson or a test: marking, XP, stars
    ├── milbil.js        drawing milbils (shared with Milbil Café)
    ├── ui.js            sheets, toasts, cards, confetti, sound
    └── main.js          the five tabs and every screen
```

Everything is saved to `localStorage` under `milmaths-v2`. The key moved from
`v1` when the course was rewritten from a Year 3–7 ramp to Year 6 only: a v1
save's finished-lesson flags point at lessons that no longer exist, so starting
clean beats marking the wrong work as done. Settings → **Start MilMATHS again**
wipes it, keeping only your name and your state.

### Checking the maths

The question bank is plain data, so it can be checked by machine. 60 of the 463
questions are bare arithmetic, and those are re-computed from the question text
and compared with the stored answer; the structure of all 463 is checked at the
same time — choices in range, no duplicate options, 4–10 questions a lesson and
10–20 a test, every answer reachable on the keypad, every question explained. The comics are checked the same way:
every character named in a panel exists, every picture referenced is drawn, and
there is exactly one comic in front of every odd-numbered lesson in every stage.

The game has also been played end to end in a real browser — all 80 lessons and
all 4 tests, in order, answering every question correctly — to confirm that the
stages unlock in the right order and that nothing can be reached early. The
awkward paths were driven too: three wrong in a lesson, four wrong in a test, a
reload in the middle, and a save two days old.
