"""The 30-second story ad for Milbil.recipes, built like the Milbil Clash hook
ad: a shock, a fail, a turn, how to do it with a tapping hand, a payoff,
numbers that climb, a cliffhanger with the music stopped, and a challenge.

Story: Chomp crashes into the kitchen (I'M HUNGRY!) - in a panic somebody
types "blorp": Sorry, no recipes found - TRY AGAIN! - "cheescayk" is spelled
all wrong, and still finds 127 recipes - pick a cheesecake, tick the
ingredients and watch them go into the bowl (CRUSH! CRACK! CHOP!) - TA-DA! a
star and a gem, and Chomp eats it - spend them on milbils that fill the edge
of your screen - the music stops: one place left, and Chomp wants it, for
3 gems - can you get Chomp?

Everything here is the site's own (milbil-recipes/): its search really gives
0 recipes for "blorp" and 127 for "cheescayk"; the photos are its photos; New
York Cheesecake with Strawberry Sauce has these ten ingredients and is Hard,
so it earns a star and a gem; Giggle costs 1 star, Party 3, Rainbow 10 and
Chomp 3 gems (js/border.js); and there are 962 recipes.
"""
import math
import os
import random
import re
import subprocess

import bpy
from mathutils import Vector

import adlib as L
import hooklib as H
from adlib import ad
from story_milbils_a import burst, new_hand, press, proj, route, show
from story_more import live_text

PI = math.pi
UP = (PI / 2, 0, 0)
V = Vector
END = 25.5
HIDE = (1e-4, 1e-4, 1e-4)
SITE = os.path.join(L.REPO, 'milbil-recipes')
PICS = os.path.join(SITE, 'pics')
CAST = os.path.join(L.BUILD, 'recipes-cast')

# the site's colours
CREAM, INK2, PINK, ORANGE, LINE = '#fff8ef', '#2b2233', '#e0457b', '#f29a3c', '#f0dcc8'
GREEN, PURPLE, SOFT = '#3fb35a', '#7b3fc4', '#6b5f73'

DISH = 'new-york-cheesecake--new-york-cheesecake-with-strawberry-sauce'
INGREDIENTS = ['250 g plain sweet biscuits', '100 g butter, melted', '750 g cream cheese, softened',
               '3/4 cup caster sugar', '3 eggs', '1 cup sour cream', '2 tbsp plain flour',
               '2 tsp vanilla extract', '250 g strawberries', '2 tbsp caster sugar']


# ------------------------------------------------------------------ the site's milbils

def cast_png(name):
    """One of the site's milbils (js/cast.js) as a picture with a clear
    background. The first call draws them all, with the site's own code run by
    macOS (osascript), into the build folder."""
    p = os.path.join(CAST, name + '.png')
    if os.path.exists(p):
        return p
    os.makedirs(CAST, exist_ok=True)

    def plain(f):
        s = open(os.path.join(SITE, 'js', f), encoding='utf-8').read()
        s = re.sub(r'^import .*?;\s*$', '', s, flags=re.M)
        return re.sub(r'^export ', '', s, flags=re.M)
    js = plain('milbil.js') + '\n' + plain('cast.js') + r'''
ObjC.import('AppKit');
const W = 440, HH = 530;
// #rgba colours come out black here: write them as a colour and an opacity
const clear = (s) => s.replace(/(fill|stroke)="#([0-9a-f])([0-9a-f])([0-9a-f])([0-9a-f])"/gi,
  (m, k, r, g, b, a) => `${k}="#${r}${r}${g}${g}${b}${b}" ${k}-opacity="${parseInt(a, 16) / 15}"`);
for (const c of CAST.filter(c => c.look)) {
  const svg = clear(drawLook(c.look)).replace(/<ellipse cx="40" cy="95"[^>]*>/, '')
    .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + HH + '" ');
  const img = $.NSImage.alloc.initWithData($(svg).dataUsingEncoding($.NSUTF8StringEncoding));
  const rep = $.NSBitmapImageRep.alloc.initWithBitmapDataPlanesPixelsWidePixelsHighBitsPerSampleSamplesPerPixelHasAlphaIsPlanarColorSpaceNameBytesPerRowBitsPerPixel(
    null, W, HH, 8, 4, true, false, $.NSDeviceRGBColorSpace, 0, 0);
  $.NSGraphicsContext.saveGraphicsState;
  $.NSGraphicsContext.setCurrentContext($.NSGraphicsContext.graphicsContextWithBitmapImageRep(rep));
  img.drawInRectFromRectOperationFraction($.NSMakeRect(0, 0, W, HH), $.NSZeroRect, $.NSCompositingOperationSourceOver, 1.0);
  $.NSGraphicsContext.restoreGraphicsState;
  rep.representationUsingTypeProperties($.NSBitmapImageFileTypePNG, $({})).writeToFileAtomically('OUT/' + c.id + '.png', true);
}
'''.replace('OUT/', CAST + '/')
    f = os.path.join(CAST, 'draw.js')
    open(f, 'w', encoding='utf-8').write(js)
    subprocess.run(['osascript', '-l', 'JavaScript', f], check=True, stdout=subprocess.DEVNULL)
    return p


GRETAS = ('chomp', 'hattie', 'petal', 'scoop', 'sunny')


def milbil_pic(name, height, loc, parent, rot=(0, 0, 0)):
    p = os.path.join(SITE, 'art', name + '.png') if name in GRETAS else cast_png(name)
    return L.picture(p, height, loc, rot, parent, anchor='center')


# ------------------------------------------------------------------ flat pieces, for the site's pages

def flat(c):
    return L.glow(c, 1.0)


def words(body, size, x, y, color, parent, align='LEFT', z=0.06, max_w=None):
    return L.text(body, size, (x, y, z), flat(color), 'chewy', extrude=0.01, rot=(0, 0, 0), parent=parent,
                  align=align, max_w=max_w)


def run(parts, x, y, parent, gap=0.07):
    """Words in different colours on one line: parts are (text, size, colour)."""
    for body, size, color in parts:
        o = words(body, size, x, y, color, parent)
        x += L.local_width(o) + gap


def panel(w, h, x, y, color, parent, z=0.03, r=0.12, edge=None, edge_w=0.05):
    if edge:
        L.pill(w + edge_w * 2, h + edge_w * 2, (x, y, z - 0.012), flat(edge), parent, 0.01, r + edge_w)
    return L.pill(w, h, (x, y, z), flat(color), parent, 0.01, r)


def photo(rid, w, x, y, parent, z=0.06, edge='#ffffff', edge_w=0.05):
    """A recipe's photo from the site (4:3) in a rounded white frame; pop the
    empty it returns."""
    e = L.empty((x, y, z), parent, name='Photo')
    panel(w + edge_w * 2, w * 0.75 + edge_w * 2, 0, 0, edge, e, z=0.0, r=0.08 * w)
    L.picture(os.path.join(PICS, rid + '.jpg'), w * 0.75, (0, 0, 0.012), (0, 0, 0), e, anchor='center')
    return e


def tick_mark(s, x, y, parent, z=0.09, color='#ffffff'):
    return L.tube([(x - 0.3 * s, y, z), (x - 0.08 * s, y - 0.24 * s, z), (x + 0.34 * s, y + 0.28 * s, z)], 0.075 * s,
                  flat(color), parent)


def gem(s, loc, parent, m=None, rot=(0, 0, 0)):
    """A cut blue gem about s tall, standing in the parent's XY plane."""
    g = L.empty(loc, parent, rot, s, name='Gem')
    a, b, c = (m,) * 3 if m else (flat('#a5e8ff'), flat('#4cc9f0'), flat('#1c9bd1'))
    t, k, d = 0.42, 0.18, 0.12          # top edge, waist, thickness
    top = [(-0.32, t, 0), (-0.12, t, d), (0.12, t, d), (0.32, t, 0)]
    mid = [(-0.52, k, 0), (-0.2, k, d), (0.2, k, d), (0.52, k, 0)]
    pt = (0, -0.5, 0.03)
    vs = top + mid + [pt]
    for faces, mm in (([(1, 2, 6, 5)], a), ([(0, 1, 5, 4), (5, 6, 8)], b), ([(2, 3, 7, 6), (6, 7, 8)], c), ([(4, 5, 8)], a)):
        L.mesh_from(vs, faces, m=mm, parent=g)
    return g


def star(s, loc, parent):
    return L.star_mesh(loc=loc, m=L.toon('#ffc93c', 0.75), rot=(0, 0, 0), parent=parent, scale=s, depth=0.3)


def lathe(profile, m, parent=None, loc=(0, 0, 0), seg=48, a0=0.0, a1=2 * PI, rot=(0, 0, 0)):
    """Spin a (radius, height) outline round Z: bowls and egg shells."""
    full = abs(a1 - a0 - 2 * PI) < 1e-6
    n = seg if full else seg + 1
    vs = [(r * math.cos(a0 + (a1 - a0) * i / seg), r * math.sin(a0 + (a1 - a0) * i / seg), z) for i in range(n)
          for r, z in profile]
    k = len(profile)
    fs = []
    for i in range(seg):
        j = (i + 1) % n if full else i + 1
        for q in range(k - 1):
            fs.append((i * k + q, j * k + q, j * k + q + 1, i * k + q + 1))
    return L.mesh_from(vs, fs, loc, m, rot, parent, smooth=True)


def wedge(r, ang, z0, z1, m, parent):
    """A slice of a round cake: its point at the origin, opening towards +X."""
    n = 14
    arc = [(r * math.cos(-ang / 2 + ang * i / n), r * math.sin(-ang / 2 + ang * i / n)) for i in range(n + 1)]
    pts = [(0.0, 0.0)] + arc
    k = len(pts)
    vs = [(x, y, z0) for x, y in pts] + [(x, y, z1) for x, y in pts]
    fs = [tuple(range(k))[::-1], tuple(range(k, 2 * k))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)]
    o = L.mesh_from(vs, fs, m=m, parent=parent)
    b = o.modifiers.new('bevel', 'BEVEL')
    b.width, b.segments = 0.025, 2
    return o


BERRY = [(0.0, -0.29), (0.07, -0.25), (0.14, -0.14), (0.19, 0.0), (0.2, 0.09), (0.16, 0.17), (0.08, 0.2), (0.0, 0.2)]


def strawberry(s, loc, parent, half=False):
    """A strawberry, point down; half shows its pale cut side to the front."""
    e = L.empty(loc, parent, scale=s, name='Strawberry')
    b = L.empty((0, 0, 0), e, scale=(1, 0.45 if half else 1, 1))
    lathe(BERRY, L.mat('#e2394a', rough=0.25), b, seg=22)
    if half:
        L.sphere(1, (0, -0.075, -0.01), L.mat('#ffc4cb', rough=0.5), e, seg=16, scale=(0.13, 0.025, 0.18))
    else:
        for i in range(14):
            q = i % 3
            a, (rr, z) = i * 2.4, ((0.2, 0.05), (0.178, -0.07), (0.125, -0.175))[q]
            L.sphere(0.011, (rr * math.cos(a), rr * math.sin(a), z), L.mat('#ffe08a', rough=0.4), b, seg=8)
    for i in range(5):
        a = i * 2 * PI / 5
        L.cone(0.05, 0.17, (0.07 * math.cos(a), 0.07 * math.sin(a), 0.21), L.mat('#2f9e44', rough=0.5), (0, 1.25, a), e, seg=5)
    return e


# ------------------------------------------------------------------ the ad

@ad('milbil-recipes', title='Milbil.recipes', url='milbil-recipes/', icon='milbil-recipes', tint='#e0457b', tint2='#ff9fc0',
    seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook='962 recipes! What will you cook?', cta="LET'S COOK!",
    end_voice="Milbil recipes. Let's cook! It's free!",
    music=dict(bpm=130, root=62, seed=11, lead='square', swing=0.12),
    poster=9.95)
def recipes_story():
    rnd = random.Random(21)
    L.sky('#7a4aa8', '#ffd2a8', ambient='#ffe0d0', strength=0.72)
    L.sun((0.72, -0.25, 0.45), energy=2.3, color='#fff1e0')

    # ================================================= the kitchen
    L.plane((60, 40), (0, 0, 0), L.mat('#e8b98a', rough=0.8))
    L.plane((40, 14), (0, 4.2, 7), L.mat('#6a3f94', rough=0.95), rot=UP)
    for i in range(18):
        for j in range(3):
            L.box((0.96, 0.05, 0.96), (-8.5 + i * 1.0, 4.14, 1.6 + j * 1.0),
                  L.mat('#8a5bb5' if (i + j) % 2 else '#7d4ea8', rough=0.5), bevel=0.04)
    L.box((18, 2.9, 1.0), (0, 0, 0.5), L.mat('#c08457', rough=0.6), bevel=0.05)
    L.box((18.2, 3.1, 0.14), (0, 0, 1.05), L.mat('#f3ddc6', rough=0.35), bevel=0.05)
    TOP = 1.12
    for x, col, h in ((-7.0, '#ff8fab', 0.9), (-6.2, '#ffd43b', 0.7), (6.9, '#74c0fc', 0.95), (7.7, '#8ce99a', 0.7)):
        L.cyl(0.32, h, (x, 0.6, TOP + h / 2), L.mat(col, rough=0.3))
        L.cyl(0.34, 0.12, (x, 0.6, TOP + h + 0.05), L.mat('#ffffff', rough=0.4))

    # Chef Bil behind the counter
    chef = L.empty((4.95, 2.0, 0), name='ChefHolder')
    cb = L.milbil('#f5eef8', '#c86fd8', 3.3, (0, 0, 0), hat='chef', arms='up', parent=chef)
    L.wobble(cb, 0.07, 0.24, axis=1)
    route(chef, [(0.24, (4.95, 2.0, 0)), (0.5, (5.1, 2.0, 0), 0.8), (12.5, (5.1, 2.0, 0)), (12.8, (5.1, 2.0, 0), 0.35),
                 (13.1, (5.1, 2.0, 0), 0.35)])

    # Chomp: Greta's drawing, giant, behind the counter
    chomp = L.empty((-0.2, 1.7, 0), name='Chomp')
    L.billboard(L.drawing('chomp', 6.2, (0, 0, 0), parent=chomp, strength=0.95))

    def chomp_at(t):
        if t < 0.25:
            k = t / 0.25
            return {'loc': (-0.2, 1.7, 2.6 * (1 - k * k) + 0.25), 'scale': (1, 1, 1)}
        if t < 1.6:                        # lands, squashes, roars
            u = t - 0.25
            q = math.exp(-u * 6) * math.cos(u * 22) * 0.16
            r = 0.035 * math.sin(t * 40) * (1 if 0.4 < t < 1.3 else 0)
            return {'loc': (-0.2 + r, 1.7, 0.25), 'scale': (1 + q, 1 + q, 1 - q)}
        if t < 7.5:                        # leans in beside the tablet, bouncing impatiently
            return {'loc': (2.2, 1.6, 0.12 + 0.16 * abs(math.sin(t * 7))), 'scale': (0.95, 0.95, 0.95)}
        return {'loc': (-2.0 + 0.5 * math.sin(t * 1.7), 1.6, 1.0 + 0.14 * abs(math.sin(t * 6.2))), 'scale': (1, 1, 1)}   # peeks over the tablet
    L.bake(chomp, chomp_at, 0.0, 13.25, scale=True)

    # ---- the bowl, like the one on the site's icon
    B = (2.95, -0.25, TOP)
    bowl = L.empty(B, name='Bowl')
    lathe([(0, 0.0), (0.62, 0.0), (1.02, 0.18), (1.3, 0.55), (1.42, 1.0), (1.47, 1.06), (1.42, 1.1), (1.34, 1.04), (1.22, 0.58),
           (0.94, 0.26), (0, 0.16)], L.mat('#58a9cc', rough=0.25), bowl)
    route(bowl, [(0.24, B), (0.5, B, 0.5), (0.7, B, 0.12)])
    # what's in it, higher and another colour after every ingredient
    stages = [(8.3, 0.34, 1.0, '#d9a35a'), (9.0, 0.4, 1.06, '#e8bd63'), (9.75, 0.5, 1.15, '#f3cf5e'), (11.0, 0.58, 1.2, '#f0b08c'),
              (11.45, 0.68, 1.24, '#f7d9bd'), (11.85, 0.78, 1.27, '#fbe3cc'), (12.45, 0.86, 1.29, '#fde4d6')]
    for i, (t, h, r, col) in enumerate(stages):
        d = L.empty((0, 0, h), bowl, name='Mix')
        L.cyl(r, 0.05, (0, 0, 0), L.mat(col, rough=0.5), parent=d)
        for k in range(7):
            a, q = rnd.uniform(0, 6.28), rnd.uniform(0.1, 0.8) * r
            L.sphere(1, (q * math.cos(a), q * math.sin(a), 0.01), L.mat(L.mix_hex(col, '#ffffff', 0.18), rough=0.5), d, seg=12,
                     scale=(0.2, 0.17, 0.05))
        show(d, t, stages[i + 1][0] if i + 1 < len(stages) else None)

    # ---- the tablet: XY of T is its screen, facing us, leaning back a little
    TC, TILT = (-1.9, -0.35, 3.05), PI / 2 - 0.12
    T = L.empty(TC, rot=(TILT, 0, 0), name='Tablet')
    TW, TH = 5.3, 3.6
    L.pill(TW + 0.32, TH + 0.32, (0, 0, -0.1), L.mat('#3b2f4a', rough=0.35), T, 0.16, 0.24)
    L.pill(TW, TH, (0, 0, 0), flat(CREAM), T, 0.02, 0.12)
    stand = L.box((1.6, 0.9, 0.12), (TC[0], TC[1] + 0.25, TOP + 0.06), L.mat('#3b2f4a', rough=0.4), bevel=0.04)

    for o in (T, stand):                   # Chomp has the first shot to himself
        show(o, 1.6)

    def on_tablet(x, y):
        """A point on the tablet's screen, in the world."""
        return (TC[0] + x, TC[1] + y * math.cos(TILT), TC[2] + y * math.sin(TILT))

    # the bar at the top of every page: logo, search box, the pink button
    bar = L.empty((0, 1.5, 0), T, name='Bar')
    run([('Milbil', 0.38, PINK), ('.recipes', 0.38, ORANGE)], -2.5, 0.0, bar, gap=0.03)
    panel(2.55, 0.4, 0.82, 0.0, '#ffffff', bar, r=0.18, edge=LINE)
    panel(0.44, 0.4, 2.32, 0.0, PINK, bar, z=0.045, r=0.14)
    L.torus(0.085, 0.022, (2.3, 0.025, 0.07), flat('#ffffff'), parent=bar)
    L.tube([(2.36, -0.04, 0.07), (2.43, -0.11, 0.07)], 0.025, flat('#ffffff'), bar)
    typed = words('Search', 0.27, -0.36, -0.01, INK2, bar)
    W1, W2 = 'blorp', 'cheescayk'
    S1, S2, STEP1, STEP2 = 1.72, 5.05, 0.085, 0.075

    def typing(t):
        for w, s, step, stop in ((W1, S1, STEP1, 4.4), (W2, S2, STEP2, 7.5)):
            if s <= t < stop:
                n = min(len(w), int((t - s) / step) + 1)
                return w[:n] + ('|' if n < len(w) or int(t * 4) % 2 == 0 else '')
        return 'cheescayk' if t >= 7.5 else ''
    live_text(typed, typing, 0.0, END)
    for w, s, step in ((W1, S1, STEP1), (W2, S2, STEP2)):
        for k in range(len(w)):
            H.sfx(s + k * step, 'tick')

    def page(t0, t1):
        p = L.empty((0, 0, 0), T, name='Page')
        show(p, t0, t1)
        return p

    # ---- the front page
    for t0, t1 in ((1.6, 2.42), (4.6, 6.02)):
        p0 = page(t0, t1)
        words('What shall we cook today?', 0.4, 0, 0.85, INK2, p0, align='CENTER')
        words('Search 962 recipes!', 0.24, 0, 0.45, SOFT, p0, align='CENTER')
        for i, (rid, label) in enumerate((('rainbow-layer-cake', 'Cakes'), ('mango-smoothie', 'Drinks'),
                                          ('fluffy-pancakes', 'Breakfast'), ('homemade-pizza', 'Dinner'))):
            photo(rid, 1.12, -1.9 + i * 1.27, -0.42, p0)
            words(label, 0.22, -1.9 + i * 1.27, -1.08, INK2, p0, align='CENTER')

    # ---- page 1: nothing found
    p1 = page(2.42, 4.6)
    grey = L.empty((0, -0.3, 0), p1)
    panel(4.6, 2.6, 0, 0, '#ececec', grey, r=0.3, edge='#c9c9c9', edge_w=0.07)
    milbil_pic('snooze', 1.35, (0, 0.5, 0.08), grey)
    words('Sorry, no recipes found', 0.42, 0, -0.6, '#6f6f6f', grey, align='CENTER')
    words("We couldn't find anything for blorp.", 0.2, 0, -0.98, '#8a8a8a', grey, align='CENTER')
    L.pop(grey, 2.42, 0.25)

    # ---- page 2: spelled wrong, and it still works
    p2 = page(6.02, 7.5)
    run([('Showing recipes for', 0.22, INK2), ('cheesecake', 0.22, PINK)], -2.45, 1.08, p2)
    words('127 recipes', 0.34, 2.45, 1.07, INK2, p2, align='RIGHT')
    grid = ['no-bake-cheesecake--no-bake-strawberry-cheesecake', 'no-bake-oreo-cheesecake', DISH, 'no-bake-mango-cheesecake',
            'no-bake-lemon-cheesecake--no-bake-lime-cheesecake', 'new-york-cheesecake--new-york-cheesecake-with-blueberries',
            'no-bake-chocolate-cheesecake', 'no-bake-cheesecake--no-bake-raspberry-cheesecake']
    PICK = None
    for i, rid in enumerate(grid):
        x, y = -1.9 + (i % 4) * 1.27, 0.35 - (i // 4) * 1.12
        c = photo(rid, 1.12, x, y, p2, edge='#ffffff' if rid != DISH else '#ffd166', edge_w=0.05)
        L.pop(c, 6.05 + i * 0.045, 0.22, out=None)
        if rid == DISH:
            PICK = (x, y)
            L.key(c, 7.0, scale=1.0)
            L.key(c, 7.12, scale=1.2)
            L.key(c, 7.3, scale=1.15)

    # ---- page 3: the recipe and its tick boxes
    p3 = page(7.5, 13.25)
    photo(DISH, 1.45, 1.62, 0.55, p3)
    words('New York Cheesecake', 0.27, -2.5, 1.1, INK2, p3)
    words('with Strawberry Sauce', 0.2, -2.5, 0.84, SOFT, p3)
    L.disc(0.07, (1.22, -0.23, 0.05), flat(PURPLE), parent=p3)
    words('Hard', 0.22, 1.36, -0.23, PURPLE, p3)
    gem(0.24, (1.98, -0.22, 0.06), p3)
    count = words('0 / 10', 0.7, 1.62, -0.95, PINK, p3, align='CENTER')

    def row_y(i):
        return 0.52 - i * 0.228
    # when each line is ticked: four slowly, then the rest in a rush
    TICK = {0: 7.95, 1: 8.7, 4: 9.35, 8: 10.3, 2: 11.25, 3: 11.45, 5: 11.65, 6: 11.85, 7: 12.05, 9: 12.25}
    for i, line in enumerate(INGREDIENTS):
        y, t = row_y(i), TICK[i]
        panel(0.165, 0.165, -2.38, y, '#ffffff', p3, r=0.03, edge='#cbb8a6', edge_w=0.018)
        a = L.empty((0, 0, 0), p3)
        words(line, 0.185, -2.2, y, INK2, a)
        show(a, 0.0, t)
        b = L.empty((0, 0, 0), p3)
        words(line, 0.185, -2.2, y, '#a89cae', b)
        show(b, t)
        k = L.empty((-2.38, y, 0), p3)
        panel(0.19, 0.19, 0, 0, GREEN, k, z=0.055, r=0.03)
        tick_mark(0.22, 0, 0, k)
        L.pop(k, t, 0.18)
        H.sfx(t + 0.02, 'ding', vol=0.1)
    order = sorted(TICK.values())
    live_text(count, lambda t: '%d / 10' % sum(1 for q in order if t >= q), 0.0, END)

    # ================================================= into the bowl
    def into(o, t0, frm, dur=0.24, spin=0.0, z=0.55, dx=0.0, dy=0.0):
        """o falls from frm into the bowl, and is gone when it lands."""
        to = (B[0] + dx, B[1] + dy, B[2] + z)

        def fn(t):
            k = H.clamp01((t - t0) / dur)
            return {'loc': (frm[0] + (to[0] - frm[0]) * k, frm[1] + (to[1] - frm[1]) * k, frm[2] + (to[2] - frm[2]) * k * k),
                    'rot': (spin * k, spin * 0.6 * k, 0)}
        L.bake(o, fn, max(0, t0 - 0.05), t0 + dur + 0.05, rot=True)
        L.pop(o, t0, 0.08, out=t0 + dur, out_dur=0.06)

    # biscuits, and a rolling pin
    t = TICK[0]
    for k in range(5):
        c = L.empty(name='Biscuit')
        L.cyl(0.26, 0.09, (0, 0, 0), L.mat('#d9a35a', rough=0.7), parent=c)
        for a in range(5):
            L.cyl(0.025, 0.1, (0.14 * math.cos(a * 1.256), 0.14 * math.sin(a * 1.256), 0), L.mat('#a8743a', rough=0.8), parent=c)
        into(c, t + 0.03 * k, (B[0] - 0.7 + 0.35 * k, B[1], 4.6), 0.22, spin=4 + k, dx=-0.5 + 0.25 * k)
    pin = L.empty(name='RollingPin')
    L.cyl(0.21, 1.5, (0, 0, 0), L.mat('#d9a066', rough=0.6), (0, PI / 2, 0), pin)
    for sx in (-1, 1):
        L.cyl(0.08, 0.4, (sx * 0.95, 0, 0), L.mat('#a0522d', rough=0.6), (0, PI / 2, 0), pin)
    WHACKS = (8.22, 8.46)

    def pin_at(t):
        z = 3.3
        for w in WHACKS:
            if w - 0.1 <= t < w + 0.14:
                z = 3.3 - 1.5 * (1 - abs(t - w) / 0.14)
        return {'loc': (B[0], B[1] - 0.1, z)}
    L.bake(pin, pin_at, 8.05, 8.65)
    L.pop(pin, 8.05, 0.1, out=8.62, out_dur=0.08)
    for w in WHACKS:
        burst((B[0], B[1], B[2] + 1.1), w, 10, '#e0b06a', 1.1, 0.06, rnd, glow_s=None)
        H.sfx(w, 'thud', vol=0.6)
        H.shake(w, 0.2, 0.008)

    # butter: in it drops
    but = L.empty(name='Butter')
    L.box((0.62, 0.4, 0.34), (0, 0, 0), L.mat('#f9df7d', rough=0.35), bevel=0.05, parent=but)
    L.box((0.64, 0.42, 0.14), (0, 0, -0.08), L.mat('#74c0fc', rough=0.5), bevel=0.03, parent=but)
    into(but, TICK[1], (B[0], B[1], 4.6), 0.3, spin=2.5)
    H.sfx(TICK[1] + 0.3, 'splash', vol=0.22)
    burst((B[0], B[1], B[2] + 1.0), TICK[1] + 0.3, 9, '#f9df7d', 0.9, 0.07, rnd, glow_s=None)

    # three eggs, cracked one by one
    CRACK = (9.6, 9.8, 10.0)
    shell = L.mat('#f3d2b0', rough=0.45)
    prof = [(0.27 * math.cos(q), 0.27 * math.sin(q)) for q in [i * PI / 2 / 8 for i in range(9)]]
    tall = [(r, z * 1.45) for r, z in prof]
    low = [(r, -z) for r, z in prof]
    for k, tc in enumerate(CRACK):
        c = (B[0] - 0.75 + 0.75 * k, B[1] - 0.3, 3.35)
        egg = L.empty(c, rot=(0, 1.2, 0), name='Egg')
        lathe(tall, shell, egg, seg=24)
        lathe(low, shell, egg, seg=24)
        L.pop(egg, TICK[4] + 0.03 * k, 0.12)
        L.key(egg, tc, scale=1.0)
        L.key(egg, tc + 1 / L.FPS, scale=0.0001)
        for sgn, pr in ((1, tall), (-1, low)):
            hf = L.empty(c, name='Shell')
            lathe(pr, shell, hf, seg=24)
            L.bake(hf, lambda t, sgn=sgn, c=c, tc=tc: {
                'loc': (c[0] + sgn * (0.1 + 0.5 * H.span(t, tc, tc + 0.25)), c[1], c[2] + 0.3 * H.span(t, tc, tc + 0.25)),
                'rot': (0, 1.2 + 0.9 * sgn * H.span(t, tc, tc + 0.25), 0)}, tc, tc + 0.4, rot=True)
            L.pop(hf, tc, 0.02, out=tc + 0.32, out_dur=0.08)
        yolk = L.empty(name='Yolk')
        L.sphere(0.2, (0, 0, 0), L.mat('#ffb400', rough=0.15, emit=0.25), yolk, seg=16)
        L.sphere(1, (0, 0, -0.05), L.mat('#fff6df', rough=0.1, alpha=0.55), yolk, seg=16, scale=(0.32, 0.32, 0.16))
        into(yolk, tc, c, 0.22, dx=-0.5 + 0.5 * k, z=0.6)
        H.sfx(tc, 'hit', vol=0.28)
        H.sfx(tc + 0.22, 'splash', vol=0.12)

    # strawberries: chopped on a board, and in they hop
    BD = (4.75, -1.05, TOP)
    board = L.empty((BD[0], BD[1], BD[2] + 0.06))
    L.box((1.5, 0.95, 0.09), (0, 0, 0), L.mat('#e9c46a', rough=0.7), bevel=0.03, parent=board)
    CHOPS = (10.55, 10.72, 10.89)
    for k, tc in enumerate(CHOPS):
        at_ = (BD[0] - 0.45 + 0.45 * k, BD[1], BD[2] + 0.36)
        whole = strawberry(1.2, at_, None)
        L.pop(whole, TICK[8] + 0.02 * k, 0.12, 1.2, out=tc, out_dur=0.05)
        for sgn in (-1, 1):
            hs = strawberry(1.2, at_, None, half=True)
            to = (B[0] + 0.3 * sgn + 0.15 * k, B[1] - 0.2, B[2] + 0.75)
            t0 = 10.98 + 0.03 * k
            route(hs, [(tc, at_), (tc + 0.1, (at_[0] + 0.13 * sgn, at_[1], at_[2])), (t0, (at_[0] + 0.13 * sgn, at_[1], at_[2])),
                       (t0 + 0.26, to, 1.1)], rot=lambda t, t0=t0: (0, 5 * H.span(t, t0, t0 + 0.26), 0))
            L.pop(hs, tc, 0.03, 1.2, out=t0 + 0.26, out_dur=0.05)
        H.sfx(tc, 'hit', vol=0.25)
    knife = L.empty(name='Knife')
    L.box((0.06, 1.0, 0.36), (0, 0.15, 0), L.mat('#dee2e6', rough=0.15, metal=0.9), bevel=0.02, parent=knife)
    L.box((0.13, 0.55, 0.18), (0, -0.58, 0.05), '#5c3d2e', bevel=0.05, parent=knife)

    def knife_at(t):
        z, x = 2.35, BD[0] - 0.45
        for k, c in enumerate(CHOPS):
            if t >= c - 0.09:
                x = BD[0] - 0.45 + 0.45 * k
            if c - 0.08 <= t < c + 0.08:
                z = 2.35 - 0.75 * (1 - abs(t - c) / 0.08)
        return {'loc': (x, BD[1] - 0.1, z)}
    L.bake(knife, knife_at, 10.35, 11.05)
    L.pop(knife, 10.38, 0.1, out=10.98, out_dur=0.08)

    # the rush: everything else tips in, from both sides
    def packet(kind):
        e = L.empty(name=kind)
        if kind == 'cream cheese':
            L.box((0.75, 0.45, 0.4), (0, 0, 0), L.mat('#ffffff', rough=0.4), bevel=0.05, parent=e)
            L.box((0.77, 0.47, 0.16), (0, 0, 0), L.mat('#4dabf7', rough=0.4), bevel=0.03, parent=e)
        elif kind == 'sour cream':
            L.cone(0.34, 0.5, (0, 0, 0), L.mat('#ffffff', rough=0.35), (PI, 0, 0), e, r2=0.8)
            L.cyl(0.35, 0.1, (0, 0, -0.02), L.mat('#69db7c', rough=0.4), parent=e)
        elif kind == 'vanilla':
            L.cyl(0.16, 0.5, (0, 0, 0), L.mat('#5a3a1e', rough=0.2), parent=e)
            L.cyl(0.08, 0.2, (0, 0, 0.33), L.mat('#ffffff', rough=0.4), parent=e)
        else:
            col = {'SUGAR': '#ff8fab', 'FLOUR': '#ffd8a8'}[kind]
            L.box((0.72, 0.4, 0.95), (0, 0, 0), L.mat('#fffaf2', rough=0.8), bevel=0.07, parent=e)
            L.box((0.74, 0.42, 0.36), (0, 0, -0.05), L.mat(col, rough=0.7), bevel=0.03, parent=e)
            L.text(kind, 0.21, (0, -0.23, -0.05), flat(INK2), 'chewy', extrude=0.01, parent=e)
        return e

    RUSH = [(2, 'cream cheese', '#fffdf5', 0.2, 3), (3, 'SUGAR', '#ffffff', 0.05, 14), (5, 'sour cream', '#fffdf5', 0.17, 4),
            (6, 'FLOUR', '#fff6e6', 0.06, 14), (7, 'vanilla', '#7a4a2a', 0.07, 8), (9, 'SUGAR', '#ffffff', 0.05, 14)]
    for n, (i, kind, col, size, bits) in enumerate(RUSH):
        t0, sgn = TICK[i], (-1 if n % 2 == 0 else 1)
        e = packet(kind)
        x = B[0] + sgn * 0.85
        L.bake(e, lambda t, t0=t0, x=x, sgn=sgn: {
            'loc': (x + sgn * 0.5 * (1 - H.span(t, t0, t0 + 0.1)), B[1], 3.5),
            'rot': (0, -sgn * 2.1 * H.span(t, t0 + 0.03, t0 + 0.13), 0)}, t0, t0 + 0.45, rot=True)
        L.pop(e, t0, 0.08, 1.15, out=t0 + 0.34, out_dur=0.08)
        for k in range(bits):
            b = L.empty(name='Bit')
            L.sphere(size * rnd.uniform(0.8, 1.2), (0, 0, 0), L.mat(col, rough=0.5, emit=0.1), b, seg=10)
            into(b, t0 + 0.12 + 0.14 * k / bits, (x - sgn * (0.4 + rnd.uniform(-0.12, 0.12)), B[1] + rnd.uniform(-0.12, 0.12), 3.3), 0.17,
                 dx=rnd.uniform(-0.3, 0.3), z=0.85)
        H.sfx(t0 + 0.1, 'swoosh', vol=0.2)

    # Chef Bil's spoon goes round and round
    spoon = L.empty((B[0], B[1], B[2] + 0.75), name='Spoon')
    st = L.empty((0, 0, 0), spoon, rot=(0, 0.42, 0))
    L.cyl(0.07, 2.3, (0, 0, 1.0), L.mat('#c98034', rough=0.6), parent=st)
    L.sphere(1, (0, 0, -0.1), L.mat('#c98034', rough=0.6), st, seg=16, scale=(0.24, 0.12, 0.34))
    L.bake(spoon, lambda t: {'loc': (B[0] + 0.45 * math.cos(t * 15), B[1] + 0.45 * math.sin(t * 15), B[2] + 0.75),
                             'rot': (0, 0, t * 15)}, 12.45, 13.25, rot=True)
    L.pop(spoon, 12.45, 0.12)
    for k in range(3):
        burst((B[0], B[1], B[2] + 1.1), 12.55 + 0.2 * k, 8, ('#ffd43b', '#ff8fab', '#ffffff')[k], 1.3, 0.07, rnd)

    # ================================================= TA-DA! and Chomp eats it
    D = (60, 0, 0)
    for i in range(14):
        for j in range(8):
            L.box((1.0, 1.0, 0.1), (D[0] - 6.5 + i, -3.5 + j, -0.05), L.mat('#f6e3ea' if (i + j) % 2 else '#f08bae', rough=0.7), bevel=0)
    H.burst(None, '#c23a72', '#a02a5e', R=30, loc=(D[0], 9, 2.0))
    cake = L.empty(D, name='Slice')
    L.cyl(1.55, 0.07, (0, 0, 0.05), L.mat('#ffffff', rough=0.25), parent=cake, seg=64)
    L.torus(1.5, 0.05, (0, 0, 0.1), L.mat('#ffffff', rough=0.25), parent=cake)
    sl = L.empty((0.95, -0.15, 0.1), cake, rot=(0, 0, PI + 0.55), name='Wedge')
    R_, ANG = 2.1, 0.86
    wedge(R_, ANG, 0.0, 0.2, L.mat('#c8975a', rough=0.85), sl)
    wedge(R_ * 0.995, ANG * 0.99, 0.2, 1.08, L.mat('#f8eabf', rough=0.5), sl)
    wedge(R_ * 1.0, ANG, 1.08, 1.18, L.mat('#e2394a', rough=0.12), sl)
    for x, y in ((1.7, 0.38), (1.75, -0.3), (1.25, 0.05), (0.8, -0.05)):
        strawberry(1.25, (x, y, 1.42), sl)
    LAND = 13.55

    def cake_at(t):
        if t < LAND:
            k = H.clamp01((t - 13.2) / (LAND - 13.2))
            return {'loc': (D[0], 0, 3.6 * (1 - k * k))}
        u = t - LAND
        return {'loc': (D[0], 0, 0.45 * abs(math.sin(u * 9)) * math.exp(-u * 6))}
    L.bake(cake, cake_at, 13.2, 15.2)
    L.bake(sl, lambda t: {'rot': (0, 0, PI + 0.55 + 0.35 * H.span(t, LAND, 15.2, smooth=False))}, 13.2, 15.2, loc=False, rot=True)
    H.sfx(LAND, 'boom', vol=0.5)
    H.sfx(LAND + 0.1, 'sparkle')
    burst((D[0], -0.3, 1.0), LAND, 20, '#ffe066', 2.8, 0.09, rnd)
    GULP = 15.3
    L.key(sl, GULP - 0.02, scale=1.0)
    L.key(sl, GULP + 0.1, scale=0.0001)
    # the reward, up over the slice
    for kind, x, t in (('star', -2.4, 14.05), ('gem', 2.4, 14.45)):
        r = L.empty((x, 0.3, 0.4), L.Ctx.hud, name='Reward')
        if kind == 'star':
            s = star(0.95, (0, 0, 0.1), r)
            L.star_mesh(loc=(0, 0, 0), m=L.toon(L.INK, 1.0), rot=(0, 0, 0), parent=r, scale=1.14, depth=0.2)
        else:
            s = gem(1.7, (0, 0, 0.1), r)
            gem(1.95, (0, 0.01, -0.12), r, m=L.toon(L.INK, 1.0))
        L.text('+1', 1.4, (1.9, 0, 0.2), L.toon('#ffffff', 0.6), 'chewy', extrude=0.1, rot=(0, 0, 0), parent=r, outline=L.INK,
               outline_w=0.08)
        L.hud_obj(r)
        L.pop(r, t, 0.3, 1.0, out=15.1, out_dur=0.12)
        route(r, [(t, (x - 0.6, -0.8, 0.4)), (t + 0.3, (x - 0.6, 2.35, 0.4))])
        H.sfx(t, 'coin' if kind == 'star' else 'levelup')
    # in from the side, gulp
    ch2 = L.empty(name='Chomp2')
    c2 = L.drawing('chomp', 4.1, (0, 0, 0), parent=ch2, strength=0.95)
    L.billboard(c2)

    def lunge(t):
        k = H.span(t, 14.92, GULP)
        x = 7.6 - 6.6 * k
        if t > GULP:
            u = t - GULP
            q = 0.14 * math.exp(-u * 5) * math.cos(u * 20)
            return {'loc': (D[0] + 1.0 - 0.6 * H.span(t, GULP, GULP + 0.2), -0.4, -0.75 + 0.2 * abs(math.sin(u * 9))), 'scale': (1 + q, 1 + q, 1 - q)}
        return {'loc': (D[0] + x, -0.4, -0.75 + 0.5 * math.sin(PI * k)), 'scale': (1, 1, 1)}
    L.bake(ch2, lunge, 14.9, 15.95, scale=True)
    show(ch2, 14.92, 15.95)
    H.sfx(14.95, 'whoosh', dur=0.35)
    H.sfx(GULP, 'gulp', vol=0.8)
    burst((D[0] + 0.3, -0.6, 1.4), GULP + 0.02, 14, '#c8975a', 1.8, 0.08, rnd, glow_s=None)

    # ================================================= the milbils round the edge of the screen
    BO = 15.85
    pg = L.empty((0, 0, -0.4), L.Ctx.hud, name='BorderPage')
    L.plane((24, 14), (0, 0, 0), flat(CREAM), parent=pg)
    show(pg, BO)
    dash = flat('#e9c9ab')
    for i in range(34):
        for y in (-3.62, 3.62):
            L.box((0.24, 0.05, 0.01), (-7.0 + i * 0.424, y, 0.05), dash, bevel=0, parent=pg)
    for i in range(17):
        for x in (-7.15, 7.15):
            L.box((0.05, 0.24, 0.01), (x, -3.4 + i * 0.424, 0.05), dash, bevel=0, parent=pg)
    # the places, in the order the site fills them: along the top, down the
    # right, back along the bottom, up the left. The last one stays empty.
    SX, SY, HX, HY = 7.3, 3.82, 1.215, 1.27
    slots = [(-SX + i * HX, SY) for i in range(13)] + [(SX, 2.55 - i * HY) for i in range(5)]
    slots += [(SX - i * HX, -SY) for i in range(13)] + [(-SX, -2.55 + i * HY) for i in range(5)]
    GAP = (-7.0, slots[-1][1])
    who = ['giggle', 'party', 'rainbow', 'sprouty', 'chef', 'boo', 'floaty', 'royal', 'puddle', 'petal', 'wizzle', 'blossom', 'gus',
           'starry', 'cosy', 'scoop', 'marzi', 'farmer', 'golden', 'zig', 'scoopy', 'common', 'hattie', 'fizz', 'bobbin', 'brainy',
           'toothy', 'sunny', 'doodle', 'freckles', 'snooze', 'bowtie', 'sporty', 'tumble', 'common']
    assert len(who) == len(slots) - 1
    BUYS = (16.35, 16.75, 17.15)
    CHEER = 18.42
    joins = [b + 0.05 for b in BUYS]
    joins += [17.3 + 0.95 * (1 - (1 - k / (len(who) - 3)) ** 0.75) for k in range(len(who) - 3)]
    for k, (name, (x, y), t) in enumerate(zip(who, slots, joins)):
        e = L.empty((x, y, 0.0), L.Ctx.hud, name='Place')
        milbil_pic(name, 1.22, (0, 0, 0), e)
        L.hud_obj(e)
        L.pop(e, t, 0.22)
        if k < 3:                 # the first three fly over from the shop
            route(e, [(t, (-3.6 + 3.6 * k, 0.5, 0.3)), (t + 0.32, (x, y, 0.0), 0.0)])
        H.sfx(t, 'pop', vol=0.22 if k < 3 or k % 2 == 0 else 0.0)

        def hop(t, x=x, y=y, k=k):
            u = t - CHEER - (k % 12) * 0.03
            j = 0.34 * abs(math.sin(u * 9)) if 0 < u < 0.7 else 0.0
            s = 0.05 * math.sin(t * 5 + k)
            return {'loc': (x, y + (j if y < 3 else -j), 0.0), 'rot': (0, 0, s + (0.25 * math.sin(u * 18) if j else 0))}
        L.bake(e, hop, max(CHEER - 0.1, t + 0.4), END, rot=True)
    # the shop
    shop = L.empty((0, 0, 0), L.Ctx.hud, name='Shop')
    ttl = L.text('Milbil Shop', 0.85, (0, 2.45, 0.2), L.toon(PINK, 0.8), 'chewy', extrude=0.05, rot=(0, 0, 0), parent=shop)
    items = [('giggle', 'Giggle', 1), ('party', 'Party', 3), ('rainbow', 'Rainbow', 10)]
    for k, (name, label, price) in enumerate(items):
        x = -3.6 + 3.6 * k
        it = L.empty((x, -0.1, 0), shop)
        panel(3.0, 4.0, 0, 0, '#ffffff', it, z=0.02, r=0.3, edge=LINE, edge_w=0.08)
        pic = L.empty((0, 0.6, 0.06), it)
        milbil_pic(name, 2.1, (0, 0, 0), pic)
        L.key(pic, BUYS[k], scale=1.0)
        L.key(pic, BUYS[k] + 0.06, scale=0.0001)
        words(label, 0.5, 0, -0.75, INK2, it, align='CENTER')
        bt = L.empty((0, -1.4, 0.08), it)
        panel(1.7, 0.72, 0, 0, PINK, bt, z=0.02, r=0.3)
        panel(1.7, 0.72, 0, -0.08, '#b02c5c', bt, z=0.0, r=0.3)
        star(0.24, (-0.32, 0.0, 0.08), bt)
        words(str(price), 0.5, 0.32, 0.0, '#ffffff', bt, align='CENTER', z=0.08)
        L.key(bt, BUYS[k] - 0.05, scale=1.0)
        L.key(bt, BUYS[k], scale=0.86)
        L.key(bt, BUYS[k] + 0.15, scale=1.0)
    L.hud_obj(shop)
    L.pop(shop, BO + 0.02, 0.22, out=17.32, out_dur=0.1)
    # cook more, get more: recipes from the site, one after another
    made = ['fluffy-pancakes--strawberry-pancakes', 'homemade-pizza', 'rainbow-layer-cake', 'beef-tacos',
            'ice-cream-sundae--strawberry-sundae']
    for k, rid in enumerate(made):
        t0 = 17.35 + 0.2 * k
        t1 = t0 + 0.2 if k < len(made) - 1 else 18.95
        m = L.empty((0, 0.2, 0.1), L.Ctx.hud, rot=(0, 0, (-0.05, 0.04, -0.03, 0.05, -0.04)[k]), name='Made')
        photo(rid, 5.0, 0, 0.45, m, edge_w=0.16)
        g = L.empty((2.4, 2.1, 0.2), m)
        L.disc(0.5, (0, 0, 0), flat(GREEN), parent=g)
        tick_mark(0.95, 0, 0, g, z=0.05)
        L.hud_obj(m)
        H._show(m, t0, t1)
        H.sfx(t0, 'coin', vol=0.1)

    # ================================================= one place left
    DARK = 18.95
    veil_ = L.empty((0, 0, 0.12), L.Ctx.hud, name='Veil')
    L.hud_obj(L.plane((24, 14), (0, 0, 0), H.veil('#1c1036', 0.72), parent=veil_))
    show(veil_, DARK)
    night = L.empty((0, 0, -0.2), L.Ctx.hud, name='Night')
    L.hud_obj(L.plane((24, 14), (0, 0, 0), flat('#2a1650'), parent=night))
    show(night, DARK)
    gap = L.empty((GAP[0], GAP[1], 0.3), L.Ctx.hud, name='Gap')
    L.disc(0.62, (0, 0, 0), L.glow('#fff3bf', 1.0), parent=gap)
    L.text('?', 0.95, (0, 0, 0.1), flat(PINK), 'chewy', extrude=0.05, rot=(0, 0, 0), parent=gap)
    L.hud_obj(gap)
    L.pop(gap, DARK + 0.1, 0.3)
    for tr in (19.1, 19.5, 19.9, 20.9, 21.6, 22.6, 23.3, 24.0, 24.7):
        r = L.empty((GAP[0], GAP[1], 0.28), L.Ctx.hud)
        L.torus(0.7, 0.06, (0, 0, 0), L.glow('#ffe066', 1.6), parent=r)
        L.hud_obj(r)
        L.key(r, tr - 1 / L.FPS, scale=0.0001)
        L.key(r, tr, scale=1.0)
        L.key(r, tr + 0.5, scale=1.7)
        L.key(r, tr + 0.52, scale=0.0001)
    big = L.empty((0, -9, 0.35), L.Ctx.hud, name='BigChomp')
    bc = L.drawing('chomp', 7.4, (0, 0, 0), (0, 0, 0), big, glow_img=True, strength=0.75, anchor='center')
    L.hud_obj(big)
    RISE = 20.2

    def big_at(t):
        if t < RISE:
            return {'loc': (0, -9, 0.35), 'rot': (0, 0, 0)}
        k = H.span(t, RISE, RISE + 0.45)
        over = 0.5 * math.sin(H.clamp01((t - RISE) / 0.7) * PI)
        y = -9 + 9.85 * k + over
        s = 0.0
        if t > 22.3:                       # the music's back: he dances
            y += 0.3 * abs(math.sin((t - 22.3) * 7))
            s = 0.07 * math.sin((t - 22.3) * 7)
        x = 0.9 * H.span(t, 22.2, 22.5)
        return {'loc': (x, y, 0.35), 'rot': (0, 0, s)}
    L.bake(big, big_at, RISE - 0.05, END, rot=True)
    show(big, RISE - 0.04)
    H.sfx(RISE + 0.05, 'boom')
    H.shake(RISE + 0.1, 0.5, 0.02)
    # his price: three gems. You've got one, from the cheesecake.
    tag = L.empty((4.45, 0.4, 0.75), L.Ctx.hud, name='Price')
    L.pill(4.0, 1.75, (0, 0, 0), L.toon('#ffffff', 0.9), tag, 0.1, 0.4)
    L.pill(4.24, 1.99, (0.07, -0.1, -0.08), L.toon(L.INK, 1.0), tag, 0.08, 0.48)
    for k in range(3):
        gem(1.0, (-1.2 + 1.2 * k, 0.02, 0.12), tag)
    L.hud_obj(tag)
    L.key(tag, 21.3 - 1 / L.FPS, scale=0.0001)
    L.key(tag, 21.3, scale=2.2)
    L.key(tag, 21.4, scale=0.9)
    L.key(tag, 21.52, scale=1.0)
    for tt in (23.35, 24.15):
        L.key(tag, tt - 0.05, scale=1.0)
        L.key(tag, tt, scale=0.88)
        L.key(tag, tt + 0.16, scale=1.0)

    # ================================================= camera
    def shot_a(t):
        return (H.lerp((0.5, -10.4, 2.9), (0.5, -9.0, 3.0), H.span(t, 0.2, 1.6)), (0.5, 0.5, 3.25))

    def shot_b(t):
        return (H.lerp((-1.0, -8.0, 3.25), (-1.05, -7.4, 3.2), H.span(t, 1.6, 4.2)), (-1.0, 0, 3.05))

    def shot_b2(t):
        return (H.lerp((-1.05, -7.6, 3.2), (-1.2, -6.9, 3.15), H.span(t, 4.95, 7.5)), (-1.1, 0, 3.05))

    def shot_c(t):
        return (H.lerp((0.35, -10.9, 3.7), (0.35, -10.4, 3.6), H.span(t, 7.5, 13.2, smooth=False)), (0.35, 0.2, 2.85))

    def shot_d(t):
        return (H.lerp((D[0] - 0.3, -8.6, 3.2), (D[0] + 0.2, -7.8, 2.9), H.span(t, 13.2, 15.85)), (D[0], 0, 1.0))
    H.shots((0.0, shot_a), (1.6, shot_b), (4.95, shot_b2), (7.5, shot_c), (13.2, shot_d))

    # ================================================= words, hands and sounds
    # 1. Chomp crashes in
    H.sfx(0.0, 'whoosh', dur=0.25)
    H.sfx(0.25, 'boom')
    H.shake(0.25, 0.5, 0.03)
    H.slam("I'M HUNGRY!", 0.42, 1.55, y=-2.6, size=2.5, sound='hit', spoken="I'm hungry!")
    # 2. a panicky search
    h = new_hand(2.08, 2.75, (6.0, -3.0), scale=0.7)
    press(h, 2.32, proj(shot_b, 2.32, on_tablet(2.32, 1.5)))
    H.overlay(2.95, 4.12, alpha=0.22)
    H.hush(2.5, 4.15, drop=False)
    H.sfx(2.5, 'sad')
    H.slam('NO\nRECIPES?!', 2.95, 4.1, x=4.9, y=-1.7, size=1.55, max_w=6.0, sound='scratch', spoken='No recipes?!')
    # 3.
    H.card('TRY AGAIN!', 4.15, 4.95, sound='drop', spoken='Try again!', sub='Spelling mistakes are OK!')
    # 4. spelled wrong, still found
    L.caption('Spell it wrong...', 5.0, 6.0, y=-3.5, spoken='Spell it wrong...')
    h2 = new_hand(5.6, 7.45, (6.0, -3.0), scale=0.7)
    press(h2, 5.92, proj(shot_b2, 5.92, on_tablet(2.32, 1.5)))
    H.slam('127 RECIPES!', 6.12, 7.0, y=-3.3, size=2.0, sound='boom', spoken='And it still works!')
    press(h2, 7.3, proj(shot_b2, 7.3, on_tablet(PICK[0], PICK[1])), glide=0.3)
    # 5. tick, tick, tick
    L.caption('Tick it... and in it goes!', 7.55, 9.2, y=-3.6, size=1.0, spoken='Tick it, and in it goes!')
    h3 = new_hand(7.55, 12.5, proj(shot_c, 7.6, on_tablet(-2.36, -1.0)), scale=0.55)
    h3.rotation_euler = (0, 0, -1.2)       # it reaches in from the left, clear of the list
    for i, t in sorted(TICK.items(), key=lambda q: q[1]):
        press(h3, t, proj(shot_c, t, on_tablet(-2.36, row_y(i))), glide=0.22 if t < 11 else 0.1, sound=t < 11)
    H.slam('CRUSH!', 8.22, 8.75, x=4.3, y=3.2, size=1.7, sound=None, hit=False)
    H.slam('CRACK!', 9.58, 10.25, x=4.3, y=3.2, size=1.9, sound=None, hit=False, spoken='Crack!')
    H.slam('CHOP!', 10.6, 11.15, x=4.3, y=3.2, size=1.9, sound=None, hit=False, spoken='Chop!')
    L.caption('Faster! Faster!', 11.25, 12.35, y=-3.6, size=1.0, spoken='Faster! Faster!')
    H.sfx(11.2, 'riser', dur=1.2)
    H.slam('ALL IN!', 12.45, 13.15, y=-2.7, size=2.4, sound='hit')
    # 6. ta-da
    H.flash(13.2)
    H.slam('TA-DA!', 13.55, 14.0, y=2.7, size=2.3, sound=None, hit=False, spoken='Ta-da!')
    L.caption('A star... and a gem!', 14.08, 15.2, y=-3.4, spoken='A star and a gem!')
    H.slam('YUM!', 15.38, 15.84, y=-2.4, size=2.8, sound=None, hit=True)
    H.say(15.54, 'Yum!')
    # 7. milbils for your screen
    L.caption('Buy milbils...', 15.95, 17.25, y=-3.55, size=1.0, spoken='Buy milbils...')
    h4 = new_hand(16.0, 17.35, (3.0, -3.0), scale=0.62)
    for k, tb in enumerate(BUYS):
        press(h4, tb, (-3.6 + 3.6 * k, -1.55), glide=0.2)
        H.sfx(tb + 0.05, 'coin')
    H.slam('FILL YOUR SCREEN!', 17.5, 18.4, y=-2.35, size=1.6, sound='boom', spoken='and fill your screen!')
    H.slam('HOORAY!', CHEER, 18.93, y=-2.35, size=2.1, sound='levelup', hit=False)
    # 8. one place left
    H.hush(DARK, 22.3, drop=True)
    H.sfx(DARK, 'scratch')
    L.caption('One place left...', 19.15, 20.25, y=-2.2, spoken='One place left...')
    H.slam('CHOMP WANTS IN!', 20.35, 21.25, y=-2.9, size=1.9, sound=None, spoken='Chomp wants in!')
    H.slam('3 GEMS?!', 21.4, 22.25, y=-2.9, size=2.3, sound='hit', spoken='Three gems?!')
    H.sfx(21.35, 'thud')
    H.sfx(21.3, 'riser', dur=1.0)
    # 9. the challenge
    H.flash(22.3, '#ffe3ee')
    H.slam('CAN YOU\nGET CHOMP?', 22.35, END - 0.12, x=-3.2, y=-0.9, size=1.9, sound=None, spoken='Can you get Chomp?', max_w=8.0)
    h5 = new_hand(22.95, END - 0.15, (7.0, -3.0), scale=0.72)
    for tt in (23.35, 24.15):
        press(h5, tt, (4.7, 0.05), glide=0.3)
