# 📚 Milbil Books

Make your own comic books, starring milbils. Pull the panels on a page to the
size you want, put milbils in them, give them speech bubbles, write captions in
any of nine text styles, record your own voice onto the bubbles, put 🔊 sound
buttons anywhere, and draw anything you like in any colour. The pages
number themselves. When a book is finished, tap **✓ Done** and it goes on the
shelf in the **Library** — where **🔊 Read Aloud** reads it to you, and you can
open it up and **✏️ Edit** it again whenever you like. Record yourself reading
it with **🎙️ Soundtrack**, and it's in **🎧 Soundtracks** to listen to when
there isn't time to read. And every day there's a new comic, made by the
milbils, in the **📰 Stream** — or ask them for one of your own in
**📮 Requests**.

**▶ Play it: https://dtalic2.github.io/gretas-space/milbil-books/**

No build step and no dependencies. Run it locally with:

```bash
python3 milbil-books/serve.py      # http://localhost:8135
```

---

## Five tabs

| | | |
| --- | --- | --- |
| ✏️ | **Create** | Start a new book, or carry on with one you're making. |
| 📚 | **Library** | Every finished book, on a shelf. Tap one to read it, 🔊 Read Aloud to have it read to you, ✏️ Edit to change it. |
| 📰 | **Stream** | A new comic every day, made by the milbils. Read it, have it read to you, or make your own copy to change. |
| 📮 | **Requests** | Ask the milbils to make a comic about anything you like. |
| 🎧 | **Soundtracks** | Every book somebody has recorded themselves reading, to listen to — or 📖 read along, with the pages turning by themselves. |

## Making a book

**✨ Start a new book** asks three things — what it's called (🎲 thinks of a title
for you), who made it, and what colour the cover is — and who's on the cover.
Then the book opens with its first page ready: one panel at the top, already
picked up so its corner dots are showing.

Along the top are the pages: the cover, then page 1, 2, 3… and **＋** to add
another. Tap the page you are on to move it, copy it or throw it away. Along the
bottom are the tools.

| | Tool | |
| --- | --- | --- |
| 👆 | **Move** | Tap a panel, a milbil or a bubble to pick it up. |
| ✏️ | **Draw** | A pen. Any colour, any thickness. |
| 🧽 | **Rubber** | Rubs out drawing — and only drawing. |
| 🔲 | **Panel** | A new panel, in the biggest gap on the page. |
| 👾 | **Milbil** | Somebody to go in a panel. |
| 💬 | **Words** | A speech bubble for a milbil. |
| 📜 | **Caption** | Words with nobody talking, like a storyteller. |
| 🔊 | **Sound** | A sound button: record anything, and tap it to hear it. |

↩️ and ↪️ at the top undo and redo anything at all. **🎙️ Soundtrack**, next to
them, records you reading the book (see [Soundtracks](#-soundtracks)).

### Panels

The boxes on a page. A page is a grid of 12 squares across by 16 down, and a
panel covers some of them, so whatever you do the page stays tidy.

- **Change its size** by dragging any of the four blue dots on its corners. A
  faint grid appears while you drag so you can see where it will snap to.
- **Move it** by dragging the middle.
- **Panels never overlap.** Drag one into another and it stops at the edge,
  as big as it can be.
- **🎨 Colour**: plain, sky, outside, beach, indoors, a starry night (Greta's
  glowing milbils look best on that one), snow, sunshine, pink, lilac, mint, or
  see-through.

New pages can start blank or from eight layouts — one big panel, two, three in a
stack, one big and two small, four squares, six like a real comic.

### Milbils

Tap **👾 Add a milbil** in the middle of an empty panel (or 👾 on the toolbar) and
pick somebody. **If the panel is too small for everybody in it, it grows** — as
far as the panels round it allow — and says so. Make a panel tiny, put Chomp in
it, and it stretches to fit him; put Sunny in next to him and it widens again. If
there's no panel on the page at all, one is made just the right size.

A second milbil stands the same height as the first. If there's no gap wide
enough, everybody shuffles along to make room, taking their speech bubbles with
them.

Pick a milbil up to **💬 Talk**, **↔️ Turn** them round, make them **➕ bigger**
or **➖ smaller** (or drag the pink dot), bring them to the **⏫ Front**, or take
them out. Drag one into a different panel and they move into it, words and all.

**36 milbils** to choose from: Greta's own five drawings — Chomp, Hattie, Petal,
Scoop and Sunny — and everybody from Milbil Café, MilMATHS, the Ningy-Ningy
Canteen and Milbil.io, drawn exactly the way those games draw them.

### Words

Pick a milbil and tap **💬 Talk**, type what they say, and pick a bubble:

| | | |
| --- | --- | --- |
| 💬 | **Talk** | An oval with a tail pointing at whoever is talking. |
| 💭 | **Think** | A cloud, with little puffs trailing back to them. |
| 💥 | **Shout** | A spiky yellow burst. |

…small, middle or big writing, and a text style (see [Text styles](#text-styles)).
A new bubble goes as close as it can to just above the milbil's head without
covering another bubble, anybody's face or a caption. The tail always points at the speaker, wherever either of them is
dragged. Tap a bubble twice to change the words.

**Bigger or smaller — as big as you like.** Tap a bubble and drag the pink dot
on its corner — out to make it bigger, in to make it smaller — or tap ➕ and ➖.
The writing and the bubble grow together, keeping the same words on each line,
from tiny right up to as big as the whole page: one giant BOOM! right across
it, if that's what the page needs. A big bubble can cover other panels, the
way a big milbil can.

The page is the only limit. Words keep growing until their bubble (spikes and
bumps and all) wouldn't fit on the page any more, or until a word would have
to be split in two to fit across it; then ➕ says "That's as big as it can go",
and so does the pink dot if your finger goes further than that. Captions work
the same way: a caption box can be as big as the page, and a strip along the
top or the bottom of a panel as big as its panel (make the panel bigger for
bigger words). So can a 🔊 sound button.

Big words that stop fitting — more words typed into them, a Talk bubble turned
into a spikier Shout, or copied into a bigger panel — are made just small
enough to fit, still with no word split in two. Words no bigger than Big are
never made smaller.

### Captions

The **📜 Caption** tool is for words with nobody talking — the storyteller:
"Once upon a time…", "Meanwhile, at the beach…", "Uh oh."

Pick which panel it goes in (a little map of the page shows them all), type the
words, and pick where:

| | | |
| --- | --- | --- |
| ⬆️ | **Top** | A strip right along the top of the panel, like a comic. |
| ⬇️ | **Bottom** | A strip right along the bottom, like the words under a picture in a picture book. This is where it starts. |
| ✋ | **Anywhere** | A box you can drag wherever you like. |

…and a colour (yellow, white, pink, sky or mint), small, middle or big writing,
and a text style.

A strip always runs the whole width of its panel, just inside the frame. Make the
panel bigger or smaller and the strip goes with it, the words wrapping again to
fit. Two strips on the same edge stack up. Drag a strip and it jumps to the top
or the bottom of whichever panel your finger is over. Tap it twice to change it.

**A caption doesn't cover anybody up.** If a new strip would sit on top of a
milbil, the panel grows to make room for it, like it does for milbils. If there's
no room to grow, the milbils step up and stand on the strip instead (a bit
smaller, if that's what it takes), and bubbles move out from under it.

### Text styles

Words in bubbles and captions can be written nine ways. The box you type in
changes as you pick, so you can see what it will look like:

| | |
| --- | --- |
| **Comic** | Comic-book writing. Everything starts in this. |
| **Bubbly** | Round and chunky (Chewy — the titles' writing). |
| **Marker** | Felt-tip capitals (Permanent Marker). |
| **Fancy** | Joined-up and bold (Lobster). |
| **Swirly** | Joined-up and loopy (Pacifico). |
| **Blocky** | Big square capitals (Bungee). |
| **Storybook** | Like an old fairy-tale book (Abril Fatface). |
| **Spooky** | Dripping letters (Creepster). |
| **Pixel** | Like an old video game (Press Start 2P). |

The next words start in the style you picked last — one for bubbles and one for
captions — so a whole spooky book doesn't need picking every time. Each style is
sized so Middle looks about as big in all of them, and the bubble is measured in
the style itself, so it fits round the words.

**The title** has a style of its own: tap the title on the cover (or **✏️ title
and cover** at the top). Titles start in Bubbly, as they always were. Each style
is fitted to the cover — a short title in Pixel is as big as it is in Bubbly; a
long one is smaller, so it still fits across.

Every font is in `fonts/` with its licence (SIL Open Font License or Apache
2.0); nothing is fetched from anywhere else.

### Your own voice on a bubble

When you type what somebody says, or a caption, the card has a **Voice** row.
Tap **🔴 Record**, say it, and tap **⏹ Stop**: ▶️ plays it back, **🔴 Again**
records it again and 🗑️ takes it off. (The first time, the browser asks whether
Milbil Books may use the microphone.)

A bubble with a voice on it gets a pink **🔊** on its edge. Tap it — in the
editor, the reader or the soundtrack studio — to hear it, and tap it again to
stop it. **🔊 Read Aloud plays your voice** for that bubble instead of reading
the words out itself, so a book can be read in everybody's own voices.

You don't have to type anything: a bubble can be **all voice**, with just a big
🔊 in it — handy before you can spell everything you want to say. A caption
can have a voice too, for a storyteller voice.

### 🔊 Sound buttons

The **🔊 Sound** tool puts a sound button on the page: a round gold button with
any sound you like recorded on it — a roar, a splash, a song, "the end!". It
starts in the top corner of the panel; drag it anywhere. Tap it to hear it.
Picked up, it has **▶️ Play**, **🎙️ Record again**, ➕ ➖ (or the pink dot) to
make it bigger or smaller — as big as the page, if you like — and 🗑️. Read
Aloud plays it when it gets to it.

A recording can be up to a minute long. Copying a page, or copying things to
another panel with ⚙️ Settings, copies their voices too.

### Drawing

Pick **✏️ Draw** and draw anywhere on the page — inside the panels, outside them,
over everything.

- **Colour**: the four you used last are right there; the big button opens
  eighteen more, plus 🌈 for any colour at all.
- **Thickness**: the slider, with a dot beside it showing exactly how thick the
  line will be on the page.
- **✨ Glow pen**: draws in light, a bright line with a coloured haze round it —
  the same look as Greta's milbils.
- **⬇️ Behind**: draws *behind* the milbils and bubbles, for skies, grass and
  houses. **⬆️ In front** draws on top of everything.

The **🧽 Rubber** has its own size, rubs out drawing in front and behind, and
never touches milbils or words. **🧹 Rub out the lot** clears a page's drawing in
one go (and ↩️ brings it back).

### ⚙️ Settings: copying things to another panel

**⚙️ Settings** is in the row above the tools (whenever 👆 Move is on). It shows
everything in one panel, each with a tick:

- every milbil, with whatever they're saying;
- every caption;
- **the drawing** — everything drawn in that panel, with a little picture of it.

Untick anything you don't want, pick where to send the rest — **any page** (the
cover too), then **any panel** on it, from a little map — and tap:

| | | |
| --- | --- | --- |
| 📄 | **Copy** | Puts a copy there and leaves these where they are. |
| ➡️ | **Move** | Takes them out of this panel and puts them there. |

If the two panels are different sizes, everything is made bigger or smaller to
fit (the words not quite so much, so they can still be read). The game then goes
to the panel they went to, so you can see them. Copy a whole panel to the next
one, change what everybody says, and you have the next picture of your comic.

Whatever was picked up when you opened Settings is what starts off ticked — a
milbil, say. If nothing was, everything is. Settings also has the panel's
colour. ↩️ Undo takes back a copy or a move in one go, even one to another page.

### Page numbers

Every page has its number at the bottom, and so does the page strip. Add a page,
move one, copy one or throw one away and the numbers sort themselves out. The
cover has no number; it has your name instead.

## Done, the Library, and Edit

**✓ Done** checks the title and who made it, then sends the book to the Library:
the cover spins across the screen onto the shelf. (A book with no title is called
"Greta's Book" — whoever made it.)

In the Library, tap a book to read it — swipe, tap the edges or use the arrows to
turn the page — and after the last page comes **The End**.

### 🔊 Read Aloud

**🔊 Read Aloud** is under every book on the shelf and along the bottom of the
book you're reading. It reads the book to you from wherever you are, turning the
pages by itself:

- the title and who made it, from the cover;
- the captions, in the storyteller's voice;
- the words in every bubble, just as they're written — "I'm so hungry!", not
  "Chomp says: I'm so hungry!";
- any bubble, caption or sound button with a voice recorded on it plays that
  voice instead, its 🔊 lighting up;
- and **The End**.

You can tell who's talking by their voice: every milbil has one of their own —
Chomp low and rumbly, Petal high and small, everybody else somewhere in between
— and thinking is said a little quieter. Each bubble and caption lights up while it's being read. A page with
only pictures on it gets a moment to be looked at before the page turns.

It reads a page top to bottom and left to right: the strips along a panel's top,
then the bubbles a row at a time, then the strips along its bottom. A new milbil
stands to the right of the ones already in a panel, so the order you make them
talk is the order they're read.

Tap **⏹ Stop reading** to stop. **⚙️ Settings** has the speed — 🐢 slow,
🙂 normal or 🐇 fast — and ▶️ to try it. It uses the device's own voice (an
Australian one if it has one), so nothing is sent anywhere and it works without
the internet. If a browser can't speak at all, the button doesn't appear.

**✏️ Edit this book** is always along the bottom of the reader, next to 🔊 Read
Aloud (and under every book on the shelf). It opens the book straight back up. It stays on the shelf
while you change it, and ✓ Done puts it back.

Books you haven't finished wait in Create under **Books you're making**.

## 📰 The Stream

A new comic comes out every day in the **📰 Stream**, made by the milbils —
Chomp's very big pancake, a game of hide-and-seek that Snooze wins by falling
asleep up a tree, Brainy's snow machine that makes ice cream instead. Today's is
at the top, with **📖 Read it** and **🔊 Read Aloud**, and every one before it
is underneath. A comic you haven't opened yet says **NEW**, and a pink dot on
the 📰 tab means there's a new one to read.

They read just like your own books — swipe through, 🔊 Read Aloud reads them in
everybody's voices, The End at the end — but they aren't yours to change or
throw away, so instead of ✏️ Edit there's **✏️ Make my own copy**: it puts a copy
in Create as a book of your own, to change however you like.

Each comic is a short script in [`stream/comics/`](stream/), named after the
day it comes out. The game puts it together on the device reading it, exactly
the way the editor lays out a book you make: milbils spread out in their panels,
every bubble as near as it'll go to just above whoever is talking (and always
where it reads after what was said before it), captions along the edges. A
comic appears on its day by the device's own clock, so they can be written a
few days ahead and wait. Every comic also has a link of its own, which opens it
straight away whatever its day —
`https://dtalic2.github.io/gretas-space/milbil-books/?comic=2026-12-10` opens
*Chomp and the Massive Water Slide* — and that's what gets sent when one is
made. A new one is written every day by a scheduled job;
[`stream/README.md`](stream/README.md) is how — the script's format, who's who,
what makes a good one, and the checks every comic has to pass before it goes
out. The comics come over the internet, so the Stream says so if it can't
reach them.

## 📮 Requests

The Stream decides what it makes. **📮 Requests** is where you ask for
something in particular — *Chomp and a massive water slide* — and it comes out
in the Stream like any other comic.

A request is three things, and only the first is needed:

| | |
| --- | --- |
| **What it's about** | Anything at all, in your own words. 🎲 thinks of something if you're stuck. |
| **Who's in it** | Up to four milbils, from the same cast as your own books. Leave it and the milbils choose. |
| **What sort of story** | A mix-up, a mystery, a race, a party, making something, a day out, a silly invention, a game, a wish, the weather, a show, an adventure — or nothing, and it's up to them. |

**📮 Ask the milbils** puts it in the list underneath, with a code of its own
like `R-7F3K`, and offers to send it.

### Getting it to the milbils

Nothing is sent anywhere by itself: a request sits on the device until a
grown-up passes it on. There are two ways:

- **📮 Post on GitHub** opens a new issue in [the repository](https://github.com/dtalic2/gretas-space/issues)
  with it all written out, to submit while signed in to GitHub. The milbils'
  daily job looks there every night (`stream/check.js --requests`), makes the
  comic, puts the link to it on the issue and closes it, so it's ready by the
  next morning. It only takes requests from the repository's owner and
  collaborators, since anybody can open an issue on a public repository.
- **📤 Send it** gives you the same words to pass on any other way — the
  tablet's own share (a message, an email, whatever is on there), or, where
  there isn't one, copied to paste anywhere. Paste them to whoever makes the
  comics and it can be made there and then.

Either way it's a few lines saying what the comic should be about, who's in it,
what sort of story, and the code.

### ✅ Made!

Whoever writes the comic puts the request's code in its script
(`"request": "R-7F3K"` — see [`stream/README.md`](stream/README.md)). The code
comes down with the rest of the Stream, so as soon as the comic is made the
request turns green, says **✅ Made!**, and the button on it opens the comic —
straight away, even if its day in the Stream is tomorrow. A pink dot on the 📮
tab means something you asked for has turned up.

Requests are kept in localStorage under `milbil-books-requests-v1`, newest
first, up to sixty of them.

## 💾 Keeping the books safe

The books are kept by the browser, on the device — nothing is sent anywhere —
and a browser can throw them away:

- **Safari clears what a website keeps if it isn't opened for seven days**
  (days Safari is used, that is). A game added to the Home Screen is exempt.
- Everything made in a **Private** tab goes when the tab is closed.
- **Clearing History and Website Data** in Safari's settings clears it too.
- A game added to the **Home Screen** keeps its books apart from Safari's, and
  another browser or another device has its own — so the books are only where
  they were made.

**⚙️ Settings → 💾 Save a copy** puts every book in one file — `Milbil Books
2026-11-21.json` — with their soundtracks and the voices on their bubbles. On an
iPad it goes to Files (Downloads). **📂 Bring books back** reads one, on this
device or any other, and puts back every book in it that isn't there already,
or is newer than the one there. Bringing the same copy back twice changes
nothing. That's also the way to move books from Safari to the Home Screen game,
or from one iPad to another.

The game also looks after itself: when it opens it gathers books from
everywhere it might have kept them — the database, and the small store it falls
back on on a day the database won't open — and puts any it finds outside the
database back into it. It waits up to eight seconds for the database ("📚
Finding your books…"), and if the database turns up even later than that, its
books are added as soon as it does.

## 🎧 Soundtracks

A soundtrack is somebody reading a book out loud, recorded and kept with the
book. It's named after it: a book called **Chomp** has the **Chomp
Soundtrack**.

**Recording one.** While you're making or changing a book, tap **🎙️ Soundtrack**
at the top (just 🎙️ on a phone). The studio shows the book a page at a time,
like the reader. Tap **🔴 Record** — the first time, the browser asks whether
Milbil Books may use the microphone — and after 3, 2, 1, read the book out loud
from the cover, turning the pages as you go (swipe, or ‹ and ›). A red dot and a
clock show it's recording, and a bar jumps about with your voice. Tap **⏹ Stop**
and it's saved. **▶️ Listen** plays it back there and then.

**Replacing it.** A soundtrack can always be replaced by a new one — after
adding pages to the book, say. The game keeps count of which pages each
soundtrack has (every page that was showing while it was recorded), and when
the book has pages its soundtrack hasn't, it says so: adding a page says the
soundtrack doesn't have it yet, the 🎙️ button's dot turns from red to amber,
and the studio and 🎧 Soundtracks both say "📄 Page 3 isn't in the soundtrack
yet."

**🔴 Record a new one** in the studio — or **🔴 New recording** under the
soundtrack in 🎧 Soundtracks, which opens the studio straight from the list —
records the whole book again. The old one stays until the new one is finished:
while recording, **✕ Cancel** throws the new one away and keeps the old one,
and once ⏹ Stop has saved the new one, **Undo** brings the old one back. 🗑️
throws a soundtrack away altogether.

**Listening.** **🎧 Soundtracks** lists every book that has one, newest first.
**▶️ Listen** plays it right there, with a bar showing how far through it is —
for when there isn't time to read. **📖 Read along** (or tapping the cover)
opens the book and plays it, and **the pages turn by themselves**, in exactly
the places they were turned while it was being recorded. A book with a
soundtrack also has **🎧 Soundtrack** along the bottom of the reader; tap a page
dot while it's playing and it skips to where that page is read.

The recording never leaves the device: the browser records it and keeps it in
its own database, like the books. Throwing a book away throws its soundtrack
away too. A soundtrack can be up to 20 minutes long.

---

## How it is built

Plain ES modules, no framework, no build step, nothing loaded from anywhere
else. Greta's drawings and every font are in this folder.

```
milbil-books/
├── index.html
├── manifest.json        installable, works offline once loaded
├── icon.svg
├── serve.py             local server with no-cache headers
├── art/                 Greta's drawings: Chomp, Petal, Sunny, Hattie, Scoop
├── fonts/               the text styles' fonts, each with its licence
├── css/style.css
├── stream/              📰 the Stream: a comic a day — see stream/README.md
│   ├── comics/          one script each, named after the day it comes out
│   ├── index.json       the list of them (written by check.js)
│   └── check.js         checks a comic, draws its pages, writes index.json
└── js/
    ├── cast.js          the 36 milbils
    ├── milbil.js        drawing milbils (shared with MilMATHS and Milbil Café)
    ├── model.js         books, pages, panels: the grid, growing, making room,
    │                    where bubbles go, caption strips, copying between panels
    ├── bubbles.js       measuring words, and drawing the bubbles and captions
    ├── sizing.js        how big words come out, and how big they may get
    ├── stream.js        📰 the Stream: putting a day's comic together, and checking it
    ├── requests.js      📮 asking for a comic: the list, the codes, the words to send
    ├── styles.js        the nine text styles, and loading their fonts
    ├── ink.js           pen, glow pen and rubber
    ├── view.js          drawing a page, at any size
    ├── editor.js        Create: picking up, dragging, the tools, undo
    ├── reader.js        the Library's reader
    ├── aloud.js         Read Aloud: what to say, in what order, in whose voice
    ├── studio.js        🎙️ recording a soundtrack
    ├── tracks.js        soundtracks: names, page turns, playing them
    ├── mic.js           the microphone: asking for it, the level, recording
    ├── voice.js         voices on bubbles and sound buttons: recording, playing, tidying
    ├── store.js         where books (and soundtracks) are kept, and finding them again
    ├── backup.js        💾 Save a copy and 📂 Bring books back
    ├── ui.js            sheets, cards, toasts, sound, confetti
    └── main.js          the five tabs, new books, Done
```

**One page, every size.** A page is 1200 × 1600 units and everything on it is
measured in those, then drawn in percentages of the page, with text sized in
hundredths of the page's width. The thumbnail in the page strip, the cover on
the shelf, the editor and the full-screen reader are all the same code drawing
the same page. Drawing is kept as lines rather than pictures, so it is redrawn
crisply at every size too.

**Where books are kept.** In the browser's own database (IndexedDB) on the
device, never sent anywhere — see [Keeping the books safe](#-keeping-the-books-safe). localStorage is shared between every game on
dtalic2.github.io and only holds about five megabytes between all of them; a
few books with drawings in could fill it. Soundtracks and the voices on bubbles
are in a second database, `milbil-books-sounds`, so saving a book (every few
seconds while you make it) never carries the sound along with it. A bubble just
says which recording is its own; a recording nothing uses any more is cleared
away a day later (not straight away, in case ↩️ Undo wants it back). Your name, the sound, your pen and the
last text styles you picked are in localStorage under `milbil-books-v1`, and
what you've asked for in 📮 Requests under `milbil-books-requests-v1`.

### Checking it

Played end to end in a real browser, on a phone-sized screen with a mouse and on
an iPad-sized screen with touch: a panel resized from each corner; a panel made
tiny and then grown by three milbils in turn; three milbils squeezed into one
short panel; a milbil dragged into another panel; talk, think, shout and caption
bubbles; pen, glow pen, drawing behind, rubber and undo; pages added from a
layout, copied, moved, thrown away and brought back; the cover's title and
colour changed; ✓ Done, the Library, the reader, The End and ✏️ Edit; and a
reload in the middle, which comes back to the same page of the same book. Also
looked at on a desktop, a phone turned sideways, a 320-pixel phone, and with the
browser pretending it is too old for container units.

⚙️ Settings and resizing were checked in the same browser: a whole panel —
milbil, bubble, caption strip, glow-pen drawing — copied to the panel below,
then moved to a panel half the width on another page (and scaled to fit), undone
and redone; just the drawing moved; a milbil copied onto the cover; only the
milbil ticked when one was picked up; and a bubble made bigger with ➕, bigger
again with its dot, and smaller with ➖. The Settings sheet was looked at on a
320-pixel phone too.

Captions were checked the same way: strips along the top and the bottom, a
panel growing to make room for one, milbils stepping up onto one when it
couldn't, strips stacking, rewrapping when their panel got narrower, and being
dragged from one panel to another. Read Aloud was checked with a stand-in for
the browser's voice that writes down everything it's asked to say: the order,
who says what, each milbil's voice, the pages turning, the bubble that lights
up, The End, and stopping half way. (What the real voice sounds like depends on
the device.)

Big words were checked on an iPad-sized screen: "BOOM!" made bigger with ➕
until it said it couldn't go any bigger (from 48 to 241 — the old limit was 130
— and the bubble nearly as wide as the page, all of it on it, BOOM! still in
one piece), made a Shout (just small enough for its spikes to fit), ten BOOMs
typed into it (smaller, just enough for them all to fit, none split), the pink
dot dragged a little (a little bigger), right off the page to the corner of the
screen (as big as it goes, and it says so), and back in (small again), undone
and redone; a caption strip as big as its panel, a caption box much bigger
than its panel, a sound button as big as the page, a thought in Pixel with
every bump on the page, and big words copied into a panel twice the size
(just small enough to fit). After a reload every size was still there, and the
reader, on a screen turned sideways, drew every word with the same lines as the
editor.

Text styles were checked by writing a bubble, a caption and a title in every
one: each bubble measured in its own font and fitting round its words, the next
bubble starting in the last style, captions keeping their own, titles short and
long (and in capitals) fitting the cover in all nine, undo, and a reload.

Soundtracks were checked with the browser's pretend microphone (it beeps): the
countdown, the clock and the level bar, three page turns written down, the
recording saved with the book, played back in the studio with the pages
turning, in 🎧 Soundtracks with ▶️ and pause, and read along in the reader all
the way to The End; skipping by tapping a page dot; a new recording cancelled
part way (the old one kept), throwing it away, a reload, the microphone being
refused, and a book thrown away taking its soundtrack with it.

Replacing one was checked by recording a soundtrack of a cover and two pages,
adding a third page (the toast, the amber dot, the studio's "Page 3 isn't in
the soundtrack yet"), cancelling a new recording part way (the old one exactly
as it was), recording a new one all the way through (it takes the old one's
place and nothing is missing), Undo (the old one back, page 3 missing again),
🔴 New recording from 🎧 Soundtracks (the studio opens on its own, and closing
it goes back to the list, now with nothing missing), and a soundtrack from
before the game kept count finding out which pages it has.

Voices on bubbles were checked the same way: a voice recorded on Chomp's bubble
and played back in the card, its 🔊 playing in the editor and going out when it
ends; a bubble that's all voice; a caption strip with a voice; a sound button
recorded, made bigger, dragged, undone and redone, and played in the reader;
Read Aloud playing all four recordings (and not reading those words out
itself), lighting each one up; a reload; old unused recordings being tidied
away while new ones stay; the microphone being refused; and all of it on a
320-pixel phone and an iPad-sized screen.

Keeping books safe was checked by making books in every version of the game
there has been and opening them in the newest (all there, every time); by
putting books where the game falls back to on a day the database won't open
(found, and moved into the database); by making the database take eleven
seconds to open (the game says it's finding the books, carries on at eight
seconds, and adds them when the database arrives); by throwing a book away
(it doesn't come back from anywhere); and by saving a copy with a voice in it
and bringing it back in a different browser — once, then again (no second
copy), and from a file that isn't a copy at all.
