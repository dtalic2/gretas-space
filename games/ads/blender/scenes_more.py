"""Ads for Ningy-Ningy Canteen, Milbil Books, MilMATHS, Point Keeper,
Mom Soundscape and the Roulette Wheel."""
import math
import random

import adlib as L
from adlib import ad, F, SCENE_END

PI = math.pi


def _ease(u):
    u = max(0.0, min(1.0, u))
    return u * u * (3 - 2 * u)


def _lerp(a, b, u):
    return tuple(x + (y - x) * u for x, y in zip(a, b))


def _blob(r, loc, m, parent, scale):
    """A squashed sphere inside an empty, so the empty can pop uniformly."""
    h = L.empty(loc, parent)
    L.sphere(r, (0, 0, 0), m, h, seg=24, scale=scale)
    return h


def _ring_pulse(ring, t0, dur=0.9, grow=1.6, base=1.0):
    """A ring that appears at t0, grows, and vanishes."""
    def f(t):
        if t < t0 or t > t0 + dur:
            return {'scale': 0.0001}
        return {'scale': base * (1 + grow * (t - t0) / dur)}
    L.bake(ring, f, max(0.0, t0 - 0.1), min(SCENE_END + 3, t0 + dur + 0.1), scale=True)


def _bounce(obj, t, size=1.0):
    L.key(obj, t, scale=size)
    L.key(obj, t + 0.08, scale=size * 0.82)
    L.key(obj, t + 0.22, scale=size * 1.14)
    L.key(obj, t + 0.38, scale=size)


# ================================================================== Ningy-Ningy Canteen

def _truck(parent=None):
    r = L.empty((0, 0, 0), parent, name='Truck')
    cream = L.mat('#fff4e6', rough=0.45)
    red = L.mat('#e03131', rough=0.4)
    glass = L.mat('#a5d8ff', rough=0.08, emit=0.25)
    L.box((4.2, 2.0, 2.1), (-0.5, 0, 1.6), cream, bevel=0.18, parent=r)
    L.box((4.24, 2.04, 0.34), (-0.5, 0, 0.74), red, bevel=0.06, parent=r)
    L.box((1.6, 1.9, 1.55), (2.35, 0, 1.25), red, bevel=0.22, parent=r)
    L.box((0.12, 1.55, 0.6), (3.12, 0, 1.62), glass, bevel=0.05, parent=r)
    for sy in (-1, 1):
        L.box((0.75, 0.08, 0.55), (2.45, sy * 0.95, 1.62), glass, bevel=0.05, parent=r)
    L.box((0.2, 1.9, 0.3), (3.18, 0, 0.62), '#adb5bd', bevel=0.06, parent=r)
    for sy in (-0.65, 0.65):
        L.sphere(0.12, (3.22, sy, 0.95), L.glow('#fff3bf', 3), r, seg=12)
    # the serving hatch faces -Y
    L.box((2.3, 0.08, 1.05), (-0.5, -1.0, 1.85), L.mat('#4a2f22', rough=0.9), bevel=0.05, parent=r)
    L.box((2.5, 0.45, 0.1), (-0.5, -1.2, 1.3), L.mat('#fab005', rough=0.5), bevel=0.03, parent=r)
    for i, c in enumerate(['#d9480f', '#f783ac', '#82c91e', '#ffd43b']):
        L.sphere(0.14, (-1.25 + i * 0.5, -1.2, 1.48), L.mat(c, rough=0.5), r, seg=16)
    for i in range(7):
        L.box((0.36, 0.95, 0.06), (-1.58 + i * 0.36, -1.42, 2.55),
              L.mat('#e03131' if i % 2 == 0 else '#ffffff', rough=0.6), bevel=0.0, rot=(0.38, 0, 0), parent=r)
    wheels = []
    for x in (-1.9, -0.2, 2.35):
        for sy in (-1, 1):
            w = L.empty((x, sy * 1.0, 0.48), r)
            L.cyl(0.48, 0.32, (0, 0, 0), L.mat('#212529', rough=0.8), rot=(PI / 2, 0, 0), parent=w)
            L.cyl(0.24, 0.34, (0, 0, 0), L.mat('#ced4da', rough=0.3, metal=0.5), rot=(PI / 2, 0, 0), parent=w)
            L.box((0.1, 0.36, 0.42), (0, 0, 0), '#868e96', bevel=0.02, parent=w)
            wheels.append(w)
    # the sign on the roof
    sg = L.empty((-0.5, 0, 2.66), r)
    for x in (-1.2, 1.2):
        L.cyl(0.05, 0.4, (x, 0, 0.2), '#868e96', parent=sg)
    L.box((3.7, 0.16, 0.8), (0, 0, 0.78), L.mat('#ffffff', rough=0.5, emit=0.2), bevel=0.12, parent=sg)
    L.box((3.88, 0.12, 0.96), (0, 0.04, 0.78), red, bevel=0.14, parent=sg)
    L.text('NINGY-NINGY', 0.5, (0, -0.1, 0.78), L.toon('#e03131', 0.6), extrude=0.06, parent=sg, max_w=3.3)
    L.text('NINGY-NINGY', 0.5, (0, 0.1, 0.78), L.toon('#e03131', 0.6), extrude=0.06, parent=sg,
           rot=(PI / 2, 0, PI), max_w=3.3)
    return r, wheels


def _tx(t):
    u = min(1.0, t / 3.2)
    return -14 + 14 * (1 - (1 - u) ** 3)


@ad('ningy-ningy-canteen', title='Ningy-Ningy Canteen', url='ningy-ningy-canteen/', icon='ningy-ningy-canteen',
    tint='#e8590c', tint2='#ffa94d',
    captions=[('Drive the canteen truck!', 'Drive the Ningy Ningy truck, around Milbil Town!'),
              ('Set your own prices!', "Shop at Billy's, and set your own prices!"),
              ('Serve the queue!', 'Then serve the hungry queue!')],
    end_voice="Play Ningy Ningy Canteen, free, in Greta's Space!",
    music=dict(bpm=118, root=64, seed=7, lead='square', swing=0.12),
    poster=8.4)
def ningy_ningy():
    L.sky('#74c0fc', '#fff4e6')
    L.sun((0.85, 0.2, 0.5), energy=3.4)
    rnd = random.Random(21)
    L.plane((300, 300), (0, 0, 0), L.mat('#8fd17a', rough=0.95))
    L.box((120, 4.4, 0.04), (0, 0, 0.02), L.mat('#6c757d', rough=0.9), bevel=0)
    for i in range(40):
        L.box((1.2, 0.14, 0.02), (-60 + i * 3, 0, 0.045), '#fff3bf', bevel=0)
    L.box((120, 2.6, 0.12), (0, -3.5, 0.06), L.mat('#dee2e6', rough=0.9), bevel=0.02)
    # Milbil Town behind the road
    cols = [('#fff3e0', '#e5533d'), ('#e7f5ff', '#1971c2'), ('#fff9db', '#2f9e44'), ('#f3f0ff', '#7048e8'),
            ('#fff0f6', '#d6336c'), ('#e6fcf5', '#0c8599')]
    for i, x in enumerate(range(-30, 32, 5)):
        if -9 < x < -2:
            continue
        w, rf = cols[i % len(cols)]
        L.house((x + rnd.uniform(-0.5, 0.5), 7.5 + rnd.uniform(-0.5, 1.5), 0), rnd.uniform(2.2, 3.0), wall=w, roof=rf)
        L.tree((x + 2.5, 5.0 + rnd.uniform(0, 1.0), 0), rnd.uniform(1.6, 2.4))
    # Billy's Supermarket
    bl = L.empty((-5.5, 7.2, 0))
    L.box((6.5, 4, 3.2), (0, 0, 1.6), L.mat('#e7f5ff', rough=0.6), bevel=0.1, parent=bl)
    L.box((6.7, 4.2, 0.3), (0, 0, 3.25), '#1c7ed6', bevel=0.05, parent=bl)
    L.box((4.2, 0.1, 1.6), (0, -2.0, 1.0), L.mat('#a5d8ff', rough=0.1, emit=0.25), bevel=0.05, parent=bl)
    sign = L.empty((0, -2.15, 2.55), bl)
    L.box((4.6, 0.12, 0.8), (0, 0.05, 0), L.mat('#ffffff', emit=0.2), bevel=0.15, parent=sign)
    L.text("Billy's Supermarket", 0.42, (0, -0.06, 0), L.toon('#c92a2a', 0.6), parent=sign, extrude=0.05, max_w=4.3)
    for x in (-20, -12, 12, 22):
        L.cloud((x, 30, 12 + rnd.uniform(-1, 2)), rnd.uniform(1.4, 2.2))

    truck, wheels = _truck()
    L.bake(truck, lambda t: {'loc': (_tx(t), 0, 0.03 * math.sin(t * 22) * (1 - min(1, t / 3.2)))})
    for w in wheels:
        L.bake(w, lambda t: {'rot': (0, _tx(t) / 0.48, 0)})

    # the menu board, prices going up
    mb = L.empty((-3.3, -2.6, 0.12), rot=(0, 0, 0.35))
    bd = L.empty((0, 0, 1.45), mb, rot=(-0.1, 0, 0))
    wood = L.mat('#a0522d', rough=0.7)
    for x in (-0.8, 0.8):
        L.box((0.12, 0.12, 2.6), (x, 0.12, -0.2), wood, bevel=0.03, parent=bd)
    L.box((2.1, 0.1, 2.4), (0, 0.04, 0), wood, bevel=0.08, parent=bd)
    L.box((1.9, 0.1, 2.2), (0, -0.02, 0), L.mat('#2b3a2f', rough=0.95), bevel=0.04, parent=bd)
    L.text('MENU', 0.38, (0, -0.1, 0.78), L.toon('#ffd43b', 0.6), 'permanentmarker', extrude=0.04, parent=bd)
    rows = [('Pie', '$2.50', '$3.00', 4.7), ('Juice', '$1.00', '$1.50', 5.2), ('Cake', '$2.00', '$2.50', 5.7)]
    chalk = L.toon('#ffffff', 0.7)
    for k, (item, p0, p1, tc) in enumerate(rows):
        z = 0.25 - k * 0.48
        it = L.text(item, 0.28, (-0.8, -0.1, z), chalk, 'permanentmarker', extrude=0.03, parent=bd, align='LEFT')
        L.pop(it, 3.6 + k * 0.2, 0.25)
        a = L.text(p0, 0.28, (0.82, -0.1, z), chalk, 'permanentmarker', extrude=0.03, parent=bd, align='RIGHT')
        L.pop(a, 3.7 + k * 0.2, 0.25, out=tc)
        b = L.text(p1, 0.28, (0.82, -0.1, z), L.toon('#8ce99a', 0.7), 'permanentmarker', extrude=0.03, parent=bd,
                   align='RIGHT')
        L.pop(b, tc + 0.2, 0.3)
        arrow_h = L.empty((0.98, -0.12, z), bd)
        L.cone(0.09, 0.2, (0, 0, 0), L.glow('#40c057', 2.0), parent=arrow_h, seg=12)
        L.pop(arrow_h, tc + 0.15, 0.25, out=tc + 0.9)
    L.pop(mb, 3.45, 0.35)

    # a queue of milbils walks up to the hatch
    looks = [('#ffffff', '#7048e8'), ('#fff3bf', '#e8590c'), ('#e7f5ff', '#1c7ed6'), ('#fff0f6', '#d6336c'),
             ('#ebfbee', '#2f9e44')]
    first = None
    for i, (bc, lc) in enumerate(looks):
        m = L.milbil(body=bc, line=lc, height=1.25, arms='down' if i else 'up')
        x1 = -0.3 + i * 1.2
        x0 = 9.0 + i * 1.4
        t0, t1 = 6.0 + i * 0.12, 7.2 + i * 0.12

        def walk(t, x0=x0, x1=x1, t0=t0, t1=t1, i=i):
            u = _ease((t - t0) / (t1 - t0))
            moving = 0 < (t - t0) < (t1 - t0)
            return {'loc': (x0 + (x1 - x0) * u, -2.55 - (i % 2) * 0.12, 0.12 + (0.08 * abs(math.sin(t * 11)) if moving else 0)),
                    'rot': (0, 0, -1.0)}
        L.bake(m, walk, 5.9, SCENE_END, rot=True)
        L.pop(m, 5.95, 0.2)
        if i == 0:
            first = m
    # lunch handed over, and paid for
    pie = L.empty((-0.72, -2.85, 0.95))
    L.cyl(0.32, 0.16, (0, 0, 0), L.mat('#d9902f', rough=0.6), parent=pie)
    L.cyl(0.26, 0.04, (0, 0, 0.09), L.mat('#c92a2a', rough=0.5), parent=pie)
    L.pop(pie, 7.9, 0.3)
    for k in range(4):
        c = L.coin((0, 0, 0), 0.22)
        L.bake(c, lambda t, k=k: {'loc': (-0.4 + k * 0.28, -2.6, 1.7 + max(0, t - 8.2 - k * 0.12) * 1.6)}, 8.1, SCENE_END)
        L.spin(c, 0.2, axis=2, base=k)
        L.pop(c, 8.2 + k * 0.12, 0.2)
    pay = L.text('+$3.00', 0.5, (0.9, -2.8, 2.9), L.toon('#ffd43b', 0.6), outline=L.INK, outline_w=0.08,
                 rot=(PI / 2 - 0.25, 0, 0))
    L.pop(pay, 8.4, 0.3)

    def cam(t):
        if t < 3.45:
            x = _tx(t)
            return ((x + 2.8, -11.8, 4.0), (x + 0.4, 0, 1.25))
        if t < 6.5:
            u = t - 3.45
            return ((-1.6 + u * 0.12, -8.9 + u * 0.15, 3.0), (-2.4, -1.2, 0.95))
        u = t - 6.5
        return ((3.0 - u * 0.35, -11.2 + u * 0.35, 4.1), (1.0, -1.2, 1.1))
    L.cam_follow(cam)


# ================================================================== Milbil Books

def _bubble(body, loc, parent=None, w=1.2, h=0.75, size=0.38, tail_x=-0.25, fnt='chewy'):
    r = L.empty(loc, parent, name='Bubble')
    L.sphere(1, (0, 0, 0), L.mat('#ffffff', rough=0.6, emit=0.35), r, seg=32, scale=(w / 2, 0.05, h / 2))
    L.sphere(1, (0, 0.03, 0), L.mat(L.INK, rough=0.6), r, seg=32, scale=(w / 2 + 0.05, 0.04, h / 2 + 0.05))
    L.cone(0.13, 0.32, (tail_x * w, 0.0, -h / 2 - 0.08), L.mat('#ffffff', rough=0.6, emit=0.35), (PI, 0.35, 0), r, seg=12)
    L.text(body, size, (0, -0.07, 0.0), L.toon(L.INK, 1.0), fnt, extrude=0.04, parent=r, max_w=w * 0.85)
    return r


def _cover(loc, color, art, title, parent=None):
    c = L.empty(loc, parent, name='Cover')
    L.box((1.6, 0.2, 2.1), (0, 0, 1.05), L.mat(color, rough=0.5), bevel=0.06, parent=c)
    L.box((1.3, 0.05, 1.3), (0, -0.11, 0.98), L.mat('#15132b', rough=0.8), bevel=0.05, parent=c)
    L.drawing(art, 1.15, (0, -0.15, 0.4), parent=c)
    L.text(title, 0.24, (0, -0.13, 1.86), L.toon('#ffffff', 0.7), extrude=0.04, parent=c, max_w=1.4)
    return c


@ad('milbil-books', title='Milbil Books', url='milbil-books/', icon='milbil-books', tint='#6741d9', tint2='#9775fa',
    captions=[('Make your own comics!', 'Make your own comic books, starring Milbils!'),
              ('Bubbles, sounds, doodles!', 'Add speech bubbles, sounds, and doodles!'),
              ('A new comic every day!', 'And read a new comic, every day!')],
    end_voice="Play Milbil Books, free, in Greta's Space!",
    music=dict(bpm=108, root=67, seed=8, lead='tri', swing=0.15),
    poster=2.7)
def milbil_books():
    L.sky('#5f3dc4', '#d0bfff', ambient='#e5dbff')
    L.sun((0.7, 0.1, 0.4), energy=3.0)
    L.lamp((-3, -6, 6), 900, '#fff4e6', 1.5)
    L.plane((200, 200), (0, 0, 0), L.mat('#c08552', rough=0.7))
    # the open book, standing like a reading stand
    B = L.empty((0, 0, 0.35), rot=(-0.12, 0, 0), name='Book')
    L.box((7.1, 0.25, 4.7), (0, 0.22, 2.35), L.mat('#7b5cff', rough=0.5), bevel=0.12, parent=B)
    page = L.mat('#fffdf8', rough=0.85, emit=0.08)
    L.box((3.35, 0.12, 4.4), (-1.7, 0, 2.35), page, bevel=0.04, parent=B)
    L.box((3.35, 0.12, 4.4), (1.7, 0, 2.35), page, bevel=0.04, parent=B)
    L.box((0.06, 0.14, 4.4), (0, -0.01, 2.35), '#d0bfff', bevel=0.0, parent=B)
    # left page: the cover star
    L.text('MY COMIC', 0.46, (-1.7, -0.1, 4.05), L.toon('#7048e8', 0.6), 'bungee', extrude=0.05, parent=B, max_w=3.0)
    L.box((2.7, 0.05, 2.9), (-1.7, -0.07, 2.3), L.mat('#15132b', rough=0.8), bevel=0.08, parent=B)
    L.drawing('petal', 2.4, (-1.7, -0.11, 1.05), parent=B)
    L.text('by me!', 0.3, (-1.7, -0.1, 0.65), L.toon('#495057', 0.8), 'permanentmarker', extrude=0.03, parent=B)
    # right page: four panels pop in, then milbils, then bubbles
    panels = [((0.92, 3.3), '#241a4a', 'chomp'), ((2.48, 3.3), '#0f2a44', 'sunny'),
              ((0.92, 1.35), '#3a1530', 'hattie'), ((2.48, 1.35), '#13331f', 'scoop')]
    for k, ((x, z), col, art) in enumerate(panels):
        p = L.empty((x, -0.08, z), B)
        L.box((1.42, 0.05, 1.82), (0, 0, 0), L.mat(col, rough=0.8), bevel=0.02, parent=p)
        L.box((1.52, 0.04, 1.92), (0, 0.03, 0), L.mat(L.INK, rough=0.8), bevel=0.02, parent=p)
        L.pop(p, 0.5 + k * 0.22, 0.3)
        d = L.empty((0, -0.04, -0.85), p)
        L.drawing(art, 1.3, (0, 0, 0), parent=d)
        L.pop(d, 1.1 + k * 0.22, 0.3)
    b1 = _bubble('Hi!', (1.42, -0.2, 4.02), B, 0.9, 0.58, 0.36, -0.3)
    L.pop(b1, 2.0, 0.3)
    b2 = _bubble('Yum!', (2.05, -0.2, 3.95), B, 1.05, 0.6, 0.36, 0.25)
    L.pop(b2, 2.35, 0.3)
    b3 = _bubble('Wow!', (1.3, -0.2, 2.0), B, 1.0, 0.6, 0.36, -0.25)
    L.pop(b3, 2.7, 0.3)
    # POW!
    pw = L.empty((3.05, -0.3, 4.05), B)
    L.star_mesh(10, 0.62, 0.4, 0.1, (0, 0, 0), L.toon('#ffd43b', 0.75), parent=pw)
    L.star_mesh(10, 0.74, 0.5, 0.08, (0, 0.05, 0), L.toon('#f03e3e', 0.8), parent=pw)
    L.text('POW!', 0.3, (0, -0.1, -0.02), L.toon('#c92a2a', 0.7), 'bungee', extrude=0.04, parent=pw)
    L.pop(pw, 3.75, 0.35, spin=0.8)
    # a sound button with waves
    sb = L.empty((0.5, -0.22, 3.75), B)
    pl = L.pill(0.75, 0.75, (0, 0, 0), L.toon('#ffd43b', 0.75), sb, 0.1, 0.2)
    pl.rotation_euler = (PI / 2, 0, 0)
    L.box((0.17, 0.1, 0.2), (-0.1, -0.08, 0), L.toon(L.INK, 1.0), bevel=0.02, parent=sb)
    L.cone(0.21, 0.17, (0.05, -0.08, 0), L.toon(L.INK, 1.0), (0, -PI / 2, 0), sb, seg=16)
    L.pop(sb, 4.25, 0.3)
    for k, rr in enumerate((0.38, 0.55)):
        arc = L.empty((0.55, -0.24, 3.75), B)
        pts = [(rr * math.cos(a), 0, rr * math.sin(a)) for a in [math.radians(d) for d in range(-45, 50, 10)]]
        L.tube(pts, 0.03, L.glow('#7048e8', 2), arc)
        for j in range(3):
            L.pop(arc, 4.5 + k * 0.15 + j * 0.55, 0.15, out=4.75 + k * 0.15 + j * 0.55, out_dur=0.12)
    # a pencil doodles a squiggle across the last panel
    pts = [(0.45 + i * 0.062, -0.16, 2.72 + 0.16 * math.sin(i * 0.45)) for i in range(42)]
    sq = L.tube(pts, 0.035, L.mat('#f03e3e', rough=0.4, emit=0.3), B)
    cu = sq.data
    cu.bevel_factor_mapping_end = 'SPLINE'
    cu.bevel_factor_end = 0.0
    cu.keyframe_insert('bevel_factor_end', frame=F(4.7))
    cu.bevel_factor_end = 1.0
    cu.keyframe_insert('bevel_factor_end', frame=F(6.1))
    L.set_interp(cu, 'LINEAR')
    pen = L.empty((0, 0, 0), B)
    tip = L.empty((0, 0, 0), pen, rot=(0.5, 0.45, 0))
    L.cone(0.07, 0.22, (0, 0, 0.11), L.mat('#f1c27d', rough=0.6), (PI, 0, 0), tip, seg=12)
    L.cyl(0.075, 1.1, (0, 0, 0.77), L.mat('#ffd43b', rough=0.5), parent=tip, seg=6)
    L.cyl(0.08, 0.18, (0, 0, 1.38), L.mat('#f783ac', rough=0.6), parent=tip, seg=16)

    def pen_at(t):
        u = max(0.0, min(1.0, (t - 4.7) / 1.4))
        f = u * (len(pts) - 1)
        i = min(int(f), len(pts) - 2)
        a, b = pts[i], pts[i + 1]
        p = _lerp(a, b, f - i)
        return {'loc': (p[0], p[1] - 0.03, p[2])}
    L.bake(pen, pen_at, 4.4, 6.45)
    L.pop(pen, 4.5, 0.25, out=6.3)

    # the library: a shelf of finished books, and today's comic arrives
    S = (100, 0, 0)
    L.box((9.5, 0.4, 5.6), (S[0], 0.6, 2.8), L.mat('#8d5a3b', rough=0.7), bevel=0.08)
    for z in (0.15, 2.75, 5.45):
        L.box((9.7, 1.4, 0.22), (S[0], 0.0, z), L.mat('#a9714b', rough=0.7), bevel=0.05)
    covers = [(-3.4, '#e64980', 'chomp', 'Chomp at Sea'), (-1.4, '#1c7ed6', 'sunny', 'Sunny Day'),
              (2.6, '#2f9e44', 'hattie', "Hattie's Hat")]
    for x, col, art, title in covers:
        _cover((S[0] + x, -0.1, 2.86), col, art, title)
    rnd = random.Random(4)
    x = S[0] - 4.5
    while x < S[0] + 4.3:
        w = rnd.uniform(0.25, 0.45)
        h = rnd.uniform(1.6, 2.3)
        L.box((w, 1.0, h), (x + w / 2, 0.1, 0.26 + h / 2), L.mat(rnd.choice(['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa', '#f783ac', '#ffa94d']), rough=0.6), bevel=0.03)
        x += w + 0.04
    new = _cover((0, 0, 0), '#f59f00', 'scoop', "Today's Comic")
    L.bake(new, lambda t: {'loc': _lerp((S[0] + 7.5, -2.0, 3.6), (S[0] + 0.6, -0.1, 2.86), _ease((t - 6.7) / 0.8)),
                           'rot': (0, 0, -0.9 * (1 - _ease((t - 6.7) / 0.8)))}, 6.5, SCENE_END, rot=True)
    badge = L.empty((S[0] + 1.5, -0.5, 5.05))
    L.star_mesh(8, 0.55, 0.38, 0.1, (0, 0, 0), L.toon('#ff6b6b', 0.75), parent=badge)
    L.text('NEW!', 0.26, (0, -0.08, -0.02), L.toon('#ffffff', 0.8), 'bungee', extrude=0.04, parent=badge)
    L.pop(badge, 7.6, 0.35, spin=0.7)
    L.wobble(badge, 0.12, 0.2, axis=1)
    for i in range(6):
        st = L.star_mesh(loc=(S[0] - 3.9 + i * 1.56, -0.8, 5.95 + (i % 2) * 0.3), m=L.toon('#fff3bf', 0.7), scale=0.2)
        L.pop(st, 7.7 + i * 0.1, 0.3, 0.2)

    def cam(t):
        if t < 3.45:
            u = t / 3.45
            return (_lerp((-0.3, -12.5, 3.4), (0.4, -10.4, 3.1), u), (0.2, 0, 2.05))
        if t < 6.5:
            u = (t - 3.45) / 3.0
            return (_lerp((1.8, -6.6, 4.3), (1.7, -6.0, 4.15), u), (1.75, 0, 3.05))
        u = (t - 6.5) / 3.25
        return (_lerp((S[0] + 0.6, -10.6, 4.3), (S[0] + 0.3, -9.8, 4.2), u), (S[0] + 0.1, 0, 3.25))
    L.cam_follow(cam)


# ================================================================== MilMATHS

def _sum_stone(loc, body, t_pop, t_tick):
    s = L.empty(loc, name='SumStone')
    L.box((2.4, 0.45, 0.25), (0, 0, 0.12), L.mat('#868e96', rough=0.9), bevel=0.05, parent=s)
    L.box((2.2, 0.35, 1.15), (0, 0, 0.82), L.mat('#ced4da', rough=0.85), bevel=0.14, parent=s)
    L.text(body, 0.44, (0, -0.2, 0.82), L.toon('#1c3d6e', 0.8), extrude=0.05, parent=s, max_w=1.95)
    L.pop(s, t_pop, 0.35)
    tick = L.empty((1.4, -0.25, 1.55), s, rot=(0, 0, 0))
    g = L.glow('#40c057', 2.2)
    L.box((0.12, 0.1, 0.32), (-0.12, 0, -0.04), g, bevel=0.03, rot=(0, 0.75, 0), parent=tick)
    L.box((0.12, 0.1, 0.62), (0.12, 0, 0.08), g, bevel=0.03, rot=(0, -0.5, 0), parent=tick)
    L.pop(tick, t_tick, 0.3)
    return s


def _xp_burst(loc, t0):
    lbl = L.empty(loc)
    L.text('+10 XP', 0.42, (0, 0, 0), L.toon('#ffd43b', 0.6), outline=L.INK, outline_w=0.08, parent=lbl)
    L.bake(lbl, lambda t: {'loc': (loc[0], loc[1], loc[2] + max(0, t - t0) * 0.5)}, t0 - 0.05, t0 + 1.2)
    L.pop(lbl, t0, 0.3, out=t0 + 1.0)
    for k in range(5):
        st = L.star_mesh(m=L.toon('#ffd43b', 0.7), scale=0.16)
        a = k * 2 * PI / 5

        def fly(t, a=a):
            u = max(0, t - t0)
            return {'loc': (loc[0] + math.cos(a) * u * 1.4, loc[1], loc[2] - 0.4 + math.sin(a) * u * 1.2 + u * 0.5)}
        L.bake(st, fly, t0 - 0.05, t0 + 1.0)
        L.pop(st, t0, 0.2, 0.16, out=t0 + 0.75)


def _mx(t):
    if t < 3.45:
        return -23 + 2.25 * min(t, 2.6)
    if t < 6.5:
        return -9 + 5.4 * (t - 3.45)
    return 14.3 + 1.3 * _ease((t - 6.5) / 1.1)


@ad('milmaths', title='MilMATHS', url='milmaths/', icon='milmaths', tint='#1c7ed6', tint2='#4dabf7',
    captions=[('Learn maths with a Milbil!', 'Learn maths, with a Milbil by your side!'),
              ('Park, beach, swamp, mountain!', 'Walk the park, the beach, the swamp, and the mountain!'),
              ('Earn XP for new Milbils!', 'Earn XP, and spend it on new Milbils!')],
    end_voice="Play Mil Maths, free, in Greta's Space!",
    music=dict(bpm=116, root=62, seed=9, lead='tri'),
    poster=2.6)
def milmaths():
    L.sky('#4dabf7', '#e7f5ff')
    L.sun((0.85, 0.15, 0.55), energy=3.4)
    rnd = random.Random(13)
    L.plane((400, 400), (0, 0, -0.6), L.mat('#74c0fc', rough=0.2, spec=0.6))
    zones = [(-18, '#8ce99a'), (-6, '#ffe8a3'), (6, '#7c9a4e'), (18, '#dee2e6')]
    for x, c in zones:
        L.box((12, 16, 0.8), (x, 2, -0.4), L.mat(c, rough=0.95), bevel=0.05)
    for i in range(54):
        L.box((0.5, 0.28, 0.03), (-23.8 + i * 0.9, 0, 0.015), '#fff9db', bevel=0)
    # the park: trees, a duck pond, a bench
    for i in range(7):
        L.tree((-23.5 + i * 1.9, rnd.uniform(4.5, 8.5), 0), rnd.uniform(1.8, 2.8))
    L.disc(2.0, (-14.5, 3.6, 0.02), L.mat('#4dabf7', rough=0.15, spec=0.6))
    duck = L.empty((-14.2, 3.4, 0.1))
    L.sphere(0.3, (0, 0, 0.2), L.mat('#ffd43b', rough=0.5), duck, seg=16, scale=(0.36, 0.26, 0.24))
    L.sphere(0.18, (-0.25, 0, 0.45), L.mat('#ffd43b', rough=0.5), duck, seg=16)
    L.cone(0.07, 0.18, (-0.45, 0, 0.42), L.mat('#ff922b', rough=0.5), (0, -PI / 2, 0), duck, seg=8)
    L.bob(duck, 0.05, 0.2)
    L.box((1.6, 0.5, 0.12), (-20.5, 1.9, 0.5), '#a0522d', bevel=0.03)
    for dx in (-0.6, 0.6):
        L.box((0.1, 0.4, 0.5), (-20.5 + dx, 1.9, 0.25), '#495057', bevel=0.02)
    # the beach: sea, umbrella, beach ball
    L.box((12, 6, 0.1), (-6, 7.5, 0.02), L.mat('#339af0', rough=0.1, spec=0.7), bevel=0)
    um = L.empty((-7.5, 2.8, 0))
    L.cyl(0.05, 2.2, (0, 0, 1.1), '#f8f9fa', parent=um)
    L.cone(1.2, 0.6, (0, 0, 2.2), L.mat('#f03e3e', rough=0.5), parent=um, seg=16)
    ball = L.sphere(0.35, (-4.0, 2.2, 0.35), L.mat('#fa5252', rough=0.4), seg=24)
    L.bob(ball, 0.6, 0.22, base=0.35)
    for i in range(3):
        L.sphere(0.12, (-9 + i * 2.6, 1.6 + rnd.uniform(0, 1), 0.05), L.mat('#ffc9c9', rough=0.5), seg=12)
    # the swamp: murky pools, lily pads, reeds, a log
    for x, y, r in [(4, 3.5, 1.8), (8, 5.5, 2.2), (2.5, 7, 1.4)]:
        L.disc(r, (x, y, 0.02), L.mat('#2f4f3a', rough=0.15, spec=0.6))
        for k in range(3):
            a = rnd.uniform(0, 2 * PI)
            L.disc(0.35, (x + r * 0.6 * math.cos(a), y + r * 0.6 * math.sin(a), 0.04), L.mat('#69db7c', rough=0.6), seg=16)
    for i in range(14):
        L.cyl(0.04, rnd.uniform(0.8, 1.6), (rnd.uniform(1, 11), rnd.uniform(1.5, 8), 0.5), L.mat('#5c7c3a', rough=0.8), seg=6)
    L.cyl(0.3, 2.6, (9.5, 2.0, 0.3), L.mat('#6f4e37', rough=0.9), (0, PI / 2, 0.3), seg=12)
    # the mountain
    for x, y, r, h in [(16, 9, 4.5, 7), (21, 10, 5, 9), (12.5, 10, 3, 5)]:
        L.cone(r, h, (x, y, h / 2), L.mat('#adb5bd', rough=0.9), seg=24)
        L.cone(r * 0.32, h * 0.32, (x, y, h * 0.84), L.mat('#ffffff', rough=0.7), seg=24)
    for i in range(5):
        L.tree((12.5 + i * 2.2, rnd.uniform(4.5, 6), 0), rnd.uniform(1.6, 2.4), leaf='#2b8a3e', kind='pine')

    # sums carved in stone, ticked off as the milbil passes
    _sum_stone((-15.8, 1.6, 0), '6 + 7 = 13', 0.8, 2.2)
    _xp_burst((-15.0, 1.2, 3.0), 2.45)
    _sum_stone((-3.8, 1.6, 0), '5 x 3 = 15', 3.55, 4.25)
    _xp_burst((-3.0, 1.2, 2.9), 4.35)
    _sum_stone((4.6, 1.6, 0), '20 - 8 = 12', 4.4, 5.2)
    _xp_burst((5.4, 1.2, 2.9), 5.3)

    me = L.milbil(body='#ffffff', line='#2f80ed', height=1.3, arms='down')
    L.text('x +', 0.2, (0, -0.26, 0.52), L.toon('#2f80ed', 0.8), extrude=0.03, parent=me)

    def walk(t):
        x = _mx(t)
        moving = (t < 2.6) or (3.45 <= t < 6.5) or (6.5 <= t < 7.6)
        return {'loc': (x, -0.15, 0.07 * abs(math.sin(t * 10)) if moving else 0.0), 'rot': (0, 0, 0.97)}
    L.bake(me, walk, rot=True)
    # the milbil shop on the mountain: pick a new friend
    shop = [('#ffdeeb', '#e64980', None), ('#fff3bf', '#f08c00', 'chef'), ('#d3f9d8', '#2f9e44', 'straw'),
            ('#e5dbff', '#7048e8', None)]
    for i, (bc, lc, hat) in enumerate(shop):
        x = 16.6 + i * 1.6
        L.cyl(0.55, 0.5, (x, 1.3, 0.25), L.mat('#ffd43b', rough=0.4, metal=0.3), seg=24)
        m = L.milbil(body=bc, line=lc, height=1.15, loc=(x, 1.3, 0.5), arms='up', hat=hat)
        L.pop(m, 7.0 + i * 0.25, 0.3)
        tag = L.empty((x, 0.65, 0.25))
        pl = L.pill(1.05, 0.38, (0, 0, 0), L.toon('#1c7ed6', 0.8), tag, 0.06)
        pl.rotation_euler = (PI / 2, 0, 0)
        L.text('%d XP' % (50 * (i + 1)), 0.22, (0, -0.06, 0), L.toon('#ffffff', 0.8), extrude=0.03, parent=tag)
        L.pop(tag, 7.2 + i * 0.25, 0.25)
    for k in range(8):
        st = L.star_mesh(loc=(16.0 + k * 0.75, -0.2, 3.1 + 0.4 * math.sin(k)), m=L.toon('#ffd43b', 0.7), scale=0.2)
        L.pop(st, 8.0 + k * 0.08, 0.3, 0.2)
        L.spin(st, 0.08, axis=1)

    def cam(t):
        x = _mx(t)
        if t < 3.45:
            return ((x + 2.6, -8.6, 3.1), (x + 1.6, 0.6, 0.85))
        if t < 6.5:
            return ((x - 1.5, -12.5, 7.6), (x + 3.5, 1.5, -0.2))
        u = t - 6.5
        return ((18.6 - u * 0.15, -9.0 + u * 0.12, 3.4), (18.7, 0.8, 1.05))
    L.cam_follow(cam)


# ================================================================== Point Keeper

def _pk_value(t_list, parent, x, z):
    """Texts that swap as the points change: [(value, t_from, t_to)]."""
    for val, a, b in t_list:
        v = L.text(str(val), 0.5, (x, -0.16, z), L.toon('#ffd43b', 0.6), extrude=0.05, parent=parent, align='RIGHT')
        L.pop(v, max(0.02, a), 0.25, out=b)


@ad('point-keeper', title='Point Keeper', url='point-keeper/', icon='point-keeper', tint='#5f3dc4', tint2='#845ef7',
    captions=[('Keep score for everyone!', 'Keep points, for everyone!'),
              ('Watch the points climb!', 'Watch the points climb, and climb!'),
              ('Unlock Milbils!', 'And unlock Milbils, as you go!')],
    end_voice="Play Point Keeper, free, in Greta's Space!",
    music=dict(bpm=126, root=65, seed=10, lead='square'),
    bloom=dict(threshold=0.9, strength=0.6, size=0.65), poster=8.6)
def point_keeper():
    L.sky('#2b1a66', '#6741d9', ambient='#9775fa', strength=0.9)
    L.sun((0.8, 0.2, 0.3), energy=2.6)
    L.lamp((0, -5, 6), 700, '#fff3bf', 2.0)
    L.disc(60, (0, 0, 0), L.mat('#3b2a85', rough=0.25, spec=0.6))
    rnd = random.Random(8)
    # the points board
    bd = L.empty((-2.6, 0, 2.9), name='Board')
    pl = L.pill(5.6, 4.4, (0, 0.15, 0), L.mat('#4c2a9e', rough=0.6, emit=0.2), bd, 0.2, 0.45)
    pl.rotation_euler = (PI / 2, 0, 0)
    pl2 = L.pill(5.85, 4.65, (0, 0.28, 0), L.mat('#ffd43b', rough=0.4, emit=0.3), bd, 0.12, 0.55)
    pl2.rotation_euler = (PI / 2, 0, 0)
    L.text('POINTS', 0.55, (0, -0.15, 1.6), L.toon('#ffd43b', 0.6), 'bungee', extrude=0.05, parent=bd)
    people = [('Greta', 'G', '#e64980', [(40, 0, 1.2), (90, 1.2, 4.0), (260, 4.0, 6.2), (1000, 6.2, None)]),
              ('Chomp', 'C', '#1c7ed6', [(30, 0, 1.8), (55, 1.8, 4.6), (120, 4.6, None)]),
              ('Sunny', 'S', '#f59f00', [(20, 0, 2.4), (45, 2.4, 5.2), (75, 5.2, None)])]
    for k, (name, letter, col, vals) in enumerate(people):
        z = 0.75 - k * 0.95
        row = L.empty((0, 0, z), bd)
        L.cyl(0.38, 0.12, (-2.1, -0.12, 0), L.mat(col, rough=0.4, emit=0.25), (PI / 2, 0, 0), row)
        L.text(letter, 0.44, (-2.1, -0.22, 0.0), L.toon('#ffffff', 0.8), extrude=0.04, parent=row)
        L.text(name, 0.46, (-1.55, -0.16, 0.0), L.toon('#ffffff', 0.7), extrude=0.05, parent=row, align='LEFT')
        L.pop(row, 0.15 + k * 0.15, 0.3)
        _pk_value([(v, a, b) for v, a, b in vals], row, 2.45, 0.0)
        # +points popping up beside the row
        for (v0, _, _), (v1, a1, _) in zip(vals, vals[1:]):
            plus = L.text('+%d' % (v1 - v0), 0.42, (0, 0, 0), L.toon('#8ce99a', 0.6), outline=L.INK, outline_w=0.08)
            L.bake(plus, lambda t, a1=a1, z=z: {'loc': (-2.6 + 2.35, -0.7, 2.9 + z + 0.5 + max(0, t - a1) * 0.6)},
                   a1 - 0.05, a1 + 1.0)
            L.pop(plus, a1, 0.25, out=a1 + 0.7, out_dur=0.2)
        # a bar for each person on the right
        bar = L.empty((1.9 + k * 1.35, 0.3, 0.9))
        L.box((0.95, 0.95, 1.0), (0, 0, 0.5), L.mat(col, rough=0.35, emit=0.2), bevel=0.08, parent=bar)
        hs = [0.13 * math.sqrt(v) for v, _, _ in vals]
        L.key(bar, 0.0, scale=(1, 1, hs[0]))
        for (h0, h1), (_, a1, _) in zip(zip(hs, hs[1:]), vals[1:]):
            L.key(bar, a1, scale=(1, 1, h0))
            L.key(bar, a1 + 0.45, scale=(1, 1, h1))
        top = L.empty((0, 0, 0))
        L.bake(top, lambda t, k=k, hs=hs, vals=vals: {'loc': (1.9 + k * 1.35, 0.3, 0.9 + _bar_h(t, hs, vals) + 0.05)})
        L.cyl(0.36, 0.1, (0, -0.0, 0.42), L.mat(col, rough=0.4, emit=0.3), (PI / 2, 0, 0), top)
        L.text(letter, 0.4, (0, -0.08, 0.42), L.toon('#ffffff', 0.8), extrude=0.04, parent=top)
        if k == 0:
            crown = L.empty((0, 0, 0.95), top)
            L.cyl(0.32, 0.18, (0, 0, 0), L.mat('#ffd43b', rough=0.25, metal=0.6, emit=0.3), parent=crown, seg=24)
            for j in range(5):
                a = j * 2 * PI / 5
                L.cone(0.08, 0.28, (0.27 * math.cos(a), 0.27 * math.sin(a), 0.2), L.mat('#ffd43b', rough=0.25, metal=0.6, emit=0.3), parent=crown, seg=8)
            L.pop(crown, 6.45, 0.35, spin=0.6)
    L.box((4.4, 1.5, 0.9), (3.25, 0.3, 0.45), L.mat('#2b1a66', rough=0.4, emit=0.1), bevel=0.1)
    L.box((4.5, 1.6, 0.08), (3.25, 0.3, 0.9), L.mat('#ffd43b', rough=0.4, emit=0.3), bevel=0.03)
    # the milbil unlocks: five cards flip over to show Greta's own milbils
    U = (100, 0, 0)
    L.disc(40, (U[0], 0, 0), L.mat('#3b2a85', rough=0.25, spec=0.6))
    for i, art in enumerate(['petal', 'chomp', 'hattie', 'sunny', 'scoop']):
        card = L.empty((U[0] - 4.0 + i * 2.0, 0, 1.95), rot=(0, 0, PI))
        L.box((1.75, 0.12, 2.5), (0, 0, 0), L.mat('#14122b', rough=0.5), bevel=0.12, parent=card)
        L.box((1.85, 0.1, 2.6), (0, 0.01, 0), L.mat('#ffd43b', rough=0.4, emit=0.4), bevel=0.14, parent=card)
        L.drawing(art, 2.0, (0, -0.08, -1.0), parent=card, strength=1.1)
        back = L.empty((0, 0.08, 0), card, rot=(0, 0, PI))
        L.box((1.6, 0.04, 2.35), (0, 0, 0), L.mat('#7048e8', rough=0.5, emit=0.2), bevel=0.1, parent=back)
        L.text('?', 1.2, (0, -0.06, 0.1), L.toon('#ffffff', 0.8), 'bungee', extrude=0.05, parent=back)
        L.text('1000', 0.3, (0, -0.06, -0.8), L.toon('#ffd43b', 0.7), extrude=0.04, parent=back)
        t0 = 6.9 + i * 0.3
        L.key(card, t0, rot=(0, 0, PI))
        L.key(card, t0 + 0.45, rot=(0, 0, 0))
        L.bob(card, 0.08, 0.12, phase=i, base=1.95)
    leg = L.text('LEGENDARY!', 0.62, (U[0], -0.3, 3.85), L.toon('#ffd43b', 0.6), 'bungee', outline=L.INK, outline_w=0.07)
    L.pop(leg, 8.4, 0.35)
    for k in range(10):
        st = L.star_mesh(loc=(U[0] + rnd.uniform(-5, 5), -0.6, rnd.uniform(3.2, 4.4)), m=L.toon('#fff3bf', 0.7), scale=0.18)
        L.pop(st, 8.3 + k * 0.07, 0.3, rnd.uniform(0.14, 0.24))

    def cam(t):
        if t < 3.45:
            u = t / 3.45
            return (_lerp((-2.6, -10.4, 3.5), (-2.3, -9.6, 3.4), u), (-2.3, 0, 2.6))
        if t < 6.5:
            u = (t - 3.45) / 3.05
            return (_lerp((0.4, -12.8, 3.9), (0.7, -12.0, 4.1), u), (0.3, 0, 2.5))
        u = (t - 6.5) / 3.25
        return (_lerp((U[0] + 0.5, -10.2, 2.6), (U[0], -9.6, 2.6), u), (U[0], 0, 2.15))
    L.cam_follow(cam)


def _bar_h(t, hs, vals):
    h = hs[0]
    for (h0, h1), (_, a1, _) in zip(zip(hs, hs[1:]), vals[1:]):
        if t >= a1:
            u = _ease((t - a1) / 0.45)
            h = h0 + (h1 - h0) * u
    return h


# ================================================================== Mom Soundscape

def _heart(loc, parent, m, s=1.0):
    h = L.empty(loc, parent, scale=s)
    L.sphere(0.25, (-0.17, 0, 0.12), m, h, seg=32)
    L.sphere(0.25, (0.17, 0, 0.12), m, h, seg=32)
    L.cone(0.36, 0.42, (0, 0, -0.18), m, (PI, 0, 0), h, seg=32)
    return h


def _note(loc, parent, m, s=1.0):
    n = L.empty(loc, parent, scale=s)
    L.sphere(0.2, (0, 0, 0), m, n, seg=16, scale=(0.22, 0.15, 0.16))
    L.box((0.05, 0.05, 0.6), (0.18, 0, 0.3), m, bevel=0.01, parent=n)
    L.box((0.22, 0.05, 0.08), (0.28, 0, 0.56), m, bevel=0.01, rot=(0, 0.5, 0), parent=n)
    return n


@ad('mom-soundscape', title='Mom Soundscape', url='mom-soundscape/', icon='mom-soundscape', tint='#e64980',
    tint2='#f783ac',
    captions=[('Record any sound!', 'Record any sound you like!'),
              ('Make your own buttons!', 'Turn it into your very own button!'),
              ('Tap them all at once!', 'Then tap them, all at once!')],
    end_voice="Play Mom Soundscape, free, in Greta's Space!",
    music=dict(bpm=100, root=60, seed=11, lead='sine', swing=0.1),
    bloom=dict(threshold=0.9, strength=0.6, size=0.65), poster=7.3)
def mom_soundscape():
    L.sky('#f783ac', '#fff0f6', ambient='#ffe3ec')
    L.sun((0.75, 0.2, 0.4), energy=3.0)
    L.plane((300, 300), (0, 0, 0), L.mat('#fcc2d7', rough=0.6))
    # the big red record button
    rb = L.empty((0, 0, 2.35), name='Record')
    L.cyl(1.75, 0.4, (0, 0.15, 0), L.mat('#a61e4d', rough=0.4), (PI / 2, 0, 0), rb, seg=48)
    L.torus(1.75, 0.1, (0, -0.05, 0), L.mat('#ffffff', rough=0.3, emit=0.2), (PI / 2, 0, 0), rb)
    cap = L.empty((0, 0, 0), rb)
    L.sphere(1, (0, 0, 0), L.mat('#f03e3e', rough=0.25, emit=0.25), cap, seg=48, scale=(1.5, 0.4, 1.5))
    _heart((0, -0.42, 0.05), cap, L.mat('#ffffff', rough=0.4, emit=0.3), 1.4)
    L.key(cap, 0.7, loc=(0, 0, 0))
    L.key(cap, 0.85, loc=(0, 0.25, 0))
    L.key(cap, 1.05, loc=(0, 0, 0))
    L.pop(rb, 0.05, 0.35)
    for k in range(7):
        ring = L.torus(1.9, 0.07, (0, -0.1, 2.35), L.glow('#f06595', 2.5), (PI / 2, 0, 0))
        _ring_pulse(ring, 0.95 + k * 0.36, 0.9, 1.2)
    # the level bars, bouncing while it records
    for side in (-1, 1):
        for j in range(4):
            x = side * (2.5 + j * 0.55)
            bar = L.empty((x, 0, 1.2))
            L.box((0.34, 0.34, 1.0), (0, 0, 0.5), L.mat(['#ff8787', '#ffa94d', '#ffd43b', '#69db7c'][j], rough=0.4, emit=0.3), bevel=0.08, parent=bar)
            L.drive(bar, 'scale', 2, '0.25+(frame>22)*(frame<84)*abs(sin(frame*%f+%f))*%f' % (0.3 + 0.07 * j, j * 1.7 + side, 2.4 - j * 0.45))
    # the soundboard: six buttons
    G = (11, 0, 0)
    btns = [('Hello!', '#f03e3e', 'heart'), ('Moo', '#f59f00', 'note'), ('Boing', '#40c057', 'ball'),
            ('La la', '#1c7ed6', 'note'), ('Woof', '#7048e8', 'star'), ('Giggle', '#e64980', 'heart')]
    buttons = []
    for i, (lbl, col, kind) in enumerate(btns):
        cx = G[0] + (-2.3, 0, 2.3)[i % 3]
        cz = 3.55 if i < 3 else 1.55
        b = L.empty((cx, 0, cz), name='Button')
        p = L.pill(1.95, 1.75, (0, 0, 0), L.mat(col, rough=0.35, emit=0.2), b, 0.4, 0.45)
        p.rotation_euler = (PI / 2, 0, 0)
        p2 = L.pill(2.1, 1.9, (0, 0.12, -0.05), L.mat(L.mix_hex(col, '#000000', 0.35), rough=0.5), b, 0.35, 0.5)
        p2.rotation_euler = (PI / 2, 0, 0)
        wm = L.mat('#ffffff', rough=0.4, emit=0.35)
        if kind == 'heart':
            _heart((0, -0.25, 0.3), b, wm, 0.8)
        elif kind == 'note':
            _note((-0.1, -0.25, 0.1), b, wm, 0.85)
        elif kind == 'star':
            L.star_mesh(5, 0.4, 0.18, 0.15, (0, -0.25, 0.3), wm, parent=b)
        else:
            L.sphere(0.3, (0, -0.3, 0.3), wm, b, seg=20)
        L.text(lbl, 0.36, (0, -0.25, -0.5), L.toon('#ffffff', 0.75), extrude=0.04, parent=b, max_w=1.7)
        L.pop(b, 3.55 + i * 0.14, 0.3)
        buttons.append(b)
        L.wobble(b, 0.05, 0.15, axis=1, phase=i)
    # tap, tap, tap: they all play together
    for i, b in enumerate(buttons):
        for tt in (6.65 + i * 0.3, 8.6 + i * 0.12):
            _bounce(b, tt)
            ring = L.torus(1.05, 0.03, (b.location.x, -0.35, b.location.z), L.glow(L.mix_hex(btns[i][1], '#ffffff', 0.5), 1.6), (PI / 2, 0, 0))
            _ring_pulse(ring, tt, 0.5, 0.45)
        n = _note((0, 0, 0), None, L.glow(['#ffd43b', '#ffffff', '#ff8787'][i % 3], 2.0), 0.7)
        bx, bz = b.location.x, b.location.z
        L.bake(n, lambda t, i=i, bx=bx, bz=bz: {'loc': (bx + 0.75 + 0.3 * math.sin((t - 6.7) * 3 + i), -0.8, bz + 0.75 + max(0, t - 6.7 - i * 0.3) * 1.1)},
               6.5, SCENE_END)
        L.pop(n, 6.75 + i * 0.3, 0.25, 0.7)

    def cam(t):
        if t < 3.45:
            u = t / 3.45
            return (_lerp((0.6, -9.2, 2.8), (0.2, -8.0, 2.7), u), (0, 0, 1.75))
        if t < 6.5:
            u = (t - 3.45) / 3.05
            return (_lerp((G[0] - 0.4, -9.6, 3.0), (G[0], -9.0, 3.0), u), (G[0], 0, 1.95))
        u = t - 6.5
        return ((G[0] + 1.6 * math.sin(u * 0.5), -10.4 + u * 0.1, 3.4), (G[0], 0, 2.0))
    L.cam_follow(cam)


# ================================================================== Roulette Wheel

ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9,
         22, 18, 29, 7, 28, 12, 35, 3, 26]
REDS = {1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36}


def _num_col(n):
    return '#2f9e44' if n == 0 else ('#e03131' if n in REDS else '#212529')


def _wedges(idx, r0, r1, z, m, parent):
    n = len(ORDER)
    verts, faces = [], []
    for i in idx:
        a0 = 2 * PI * i / n
        a1 = 2 * PI * (i + 1) / n
        b = len(verts)
        verts += [(r0 * math.cos(a0), r0 * math.sin(a0), z), (r1 * math.cos(a0), r1 * math.sin(a0), z),
                  (r1 * math.cos(a1), r1 * math.sin(a1), z), (r0 * math.cos(a1), r0 * math.sin(a1), z)]
        faces.append((b, b + 1, b + 2, b + 3))
    return L.mesh_from(verts, faces, m=m, parent=parent, name='Wedges')


def _wheel(loc=(0, 0, 0), parent=None, s=1.0, numbers=True, rot=(0, 0, 0)):
    """A roulette wheel lying flat, centred on loc. Returns (root, spinner)."""
    root = L.empty(loc, parent, rot, scale=s, name='Wheel')
    L.cyl(3.6, 0.55, (0, 0, 0.27), L.mat('#6b3a1e', rough=0.5), parent=root, seg=64)
    L.torus(3.5, 0.14, (0, 0, 0.56), L.mat('#d4a35a', rough=0.3, metal=0.5), parent=root)
    L.cyl(3.32, 0.04, (0, 0, 0.56), L.mat('#a0682f', rough=0.4), parent=root, seg=64)
    sp = L.empty((0, 0, 0.58), root, name='Spinner')
    L.cyl(2.98, 0.06, (0, 0, 0.0), L.mat('#1a1a1a', rough=0.5), parent=sp, seg=64)
    groups = {}
    for i, n in enumerate(ORDER):
        groups.setdefault(_num_col(n), []).append(i)
    for col, idx in groups.items():
        _wedges(idx, 1.6, 2.45, 0.04, L.mat(col, rough=0.35), sp)
        _wedges(idx, 2.5, 2.95, 0.05, L.mat(col, rough=0.35, emit=0.1), sp)
    gold = L.mat('#e0b354', rough=0.25, metal=0.7)
    for i in range(len(ORDER)):
        a = 2 * PI * i / len(ORDER)
        L.box((0.85, 0.035, 0.12), (2.05 * math.cos(a), 2.05 * math.sin(a), 0.1), gold, bevel=0.0, rot=(0, 0, a), parent=sp)
        if numbers:
            ac = a + PI / len(ORDER)
            L.text(str(ORDER[i]), 0.22, (2.73 * math.cos(ac), 2.73 * math.sin(ac), 0.085), L.toon('#ffffff', 0.9),
                   extrude=0.0, rot=(0, 0, ac - PI / 2), parent=sp)
    L.cone(1.6, 0.5, (0, 0, 0.29), L.mat('#8b4513', rough=0.4), parent=sp, seg=48)
    L.cone(0.7, 0.5, (0, 0, 0.6), gold, parent=sp, seg=32)
    L.cyl(0.08, 0.6, (0, 0, 0.95), gold, parent=sp, seg=12)
    for j in range(4):
        a = j * PI / 2
        L.box((0.9, 0.08, 0.08), (0.45 * math.cos(a), 0.45 * math.sin(a), 1.15), gold, bevel=0.02, rot=(0, 0, a), parent=sp)
        L.sphere(0.12, (0.9 * math.cos(a), 0.9 * math.sin(a), 1.15), gold, sp, seg=12)
    return root, sp


def _roulette_prop(parent):
    """End card: a little wheel facing the camera, spinning on its own axle."""
    root = L.empty((0, -0.3, 1.75), parent)
    holder = L.empty((0, 0, 0), root, rot=(PI / 2 - 0.3, 0, 0))
    L.drive(holder, 'rotation_euler', 2, '-frame*0.02')   # undo the end card's turntable spin
    _, sp = _wheel((0, 0, -0.3), holder, 0.42, numbers=False)
    L.drive(sp, 'rotation_euler', 2, 'frame*0.09')
    return root


def _chip_stack(loc, col, t0, n=3):
    st = L.empty(loc)
    for k in range(n):
        L.cyl(0.3, 0.08, (0, 0, 0.04 + k * 0.085), L.mat(col, rough=0.35), parent=st, seg=32)
        L.torus(0.25, 0.022, (0, 0, 0.085 + k * 0.085), L.mat('#ffffff', rough=0.4, emit=0.2), parent=st, seg=32)

    def fall(t):
        u = t - t0
        if u < 0:
            z = 5.0
        elif u < 0.45:
            z = 5.0 * (1 - (u / 0.45) ** 2)
        elif u < 0.75:
            v = (u - 0.45) / 0.3
            z = 0.35 * 4 * v * (1 - v)
        else:
            z = 0.0
        return {'loc': (loc[0], loc[1], loc[2] + z)}
    L.bake(st, fall, max(0, t0 - 0.1), t0 + 0.9)
    L.pop(st, t0, 0.1)
    return st


@ad('roulette', title='Roulette Wheel', url='roulette/', icon=None, tint='#087f5b', tint2='#20c997',
    captions=[('Pick your numbers!', 'Put your chips on your lucky numbers!'),
              ('Spin the wheel!', 'Spin the wheel!'),
              ('Where will it land?', 'Where will it land? Lucky seven!')],
    end_voice="Play Roulette Wheel, free, in Greta's Space!",
    end_prop=_roulette_prop,
    music=dict(bpm=132, root=58, seed=12, lead='saw'),
    bloom=dict(threshold=0.9, strength=0.6, size=0.65), poster=8.3)
def roulette():
    L.sky('#2b1b4f', '#5f3dc4', ambient='#b197fc', strength=0.9)
    L.sun((0.7, 0.2, 0.5), energy=3.0, color='#fff4e0')
    L.lamp((0, -3, 7), 900, '#fff3bf', 2.5)
    rnd = random.Random(17)
    # the betting table
    L.box((13.5, 6.5, 0.5), (0, 0.2, -0.25), L.mat('#0b7a4b', rough=0.85), bevel=0.15)
    L.box((14.2, 7.2, 0.4), (0, 0.2, -0.35), L.mat('#6b3a1e', rough=0.5), bevel=0.2)
    L.box((10.4, 2.85, 0.03), (-0.4, 0.0, 0.015), L.mat('#ffffff', rough=0.6, emit=0.2), bevel=0)
    L.box((0.74, 2.64, 0.06), (-5.2, 0.0, 0.03), L.mat('#2f9e44', rough=0.5), bevel=0.02)
    L.text('0', 0.42, (-5.2, 0.0, 0.07), L.toon('#ffffff', 0.9), extrude=0.0, rot=(0, 0, 0))
    for c in range(12):
        for r in range(3):
            n = 3 * c + 3 - r
            x, y = -4.4 + c * 0.8, 0.9 - r * 0.9
            L.box((0.74, 0.84, 0.06), (x, y, 0.03), L.mat(_num_col(n), rough=0.5), bevel=0.02)
            L.text(str(n), 0.34, (x, y, 0.07), L.toon('#ffffff', 0.9), extrude=0.0, rot=(0, 0, 0))
    for (c, r), col, t0 in [((2, 2), '#1c7ed6', 0.7), ((5, 1), '#f59f00', 1.2), ((7, 1), '#e64980', 1.7),
                            ((10, 0), '#7048e8', 2.2)]:
        _chip_stack((-4.4 + c * 0.8, 0.9 - r * 0.9, 0.06), col, t0)
    # the wheel itself, on its own table
    W = (60.0, 0.0, 0.0)
    L.box((12, 12, 0.5), (W[0], 0, -0.25), L.mat('#0b7a4b', rough=0.85), bevel=0.15)
    wroot, sp = _wheel(W)
    T0, TL = 3.45, 7.55
    pocket = ORDER.index(7)
    phi = 2 * PI * (pocket + 0.5) / len(ORDER)

    # the wheel slows to a stop with the 7 at the far side, facing the camera
    D = 5.2
    AMAX = PI / 2 - phi + 6 * PI

    def A(t):
        u = min(D, max(0.0, t - T0))
        return AMAX * (1 - (1 - u / D) ** 2)

    L.bake(sp, lambda t: {'rot': (0, 0, A(t))}, T0 - 0.05, SCENE_END)
    ball = L.sphere(0.13, (0, 0, 0), L.mat('#f8f9fa', rough=0.15, emit=0.15), seg=20)

    def ball_at(t):
        if t >= TL:
            ang, r, z = A(t) + phi, 2.05, 0.58 + 0.04 + 0.13
        else:
            d = TL - t
            ang = A(t) + phi + 1.3 * d * d + 2.2 * d
            k = _ease((0.95 - d) / 0.95) if d < 0.95 else 0.0
            r = 3.12 + (2.05 - 3.12) * k
            hop = 0.25 * abs(math.sin(k * PI * 2.0)) * (1 - k)
            z = 0.69 + (0.75 - 0.69) * k + hop
        return {'loc': (W[0] + r * math.cos(ang), W[1] + r * math.sin(ang), z)}
    L.bake(ball, ball_at, T0 - 0.05, SCENE_END)
    seven = L.text('7!', 2.4, (W[0], 2.9, 1.5), L.toon('#ff6b6b', 0.6), 'bungee', outline=L.INK, outline_w=0.07,
                   rot=(PI / 2 - 0.55, 0, 0))
    L.pop(seven, TL + 0.35, 0.4, spin=0.5)
    L.wobble(seven, 0.1, 0.2, axis=1)
    lucky = L.text('LUCKY', 0.95, (W[0], 2.95, 2.55), L.toon('#ffd43b', 0.6), 'bungee', outline=L.INK, outline_w=0.08,
                   rot=(PI / 2 - 0.55, 0, 0))
    L.pop(lucky, TL + 0.6, 0.35)
    for k in range(14):
        st = L.star_mesh(m=L.toon(rnd.choice(['#ffd43b', '#ff8787', '#74c0fc', '#8ce99a']), 0.7), scale=0.2)
        a = rnd.uniform(0, 2 * PI)
        sp_ = rnd.uniform(1.5, 3.0)

        def fly(t, a=a, sp_=sp_):
            u = max(0, t - TL - 0.3)
            return {'loc': (W[0] + math.cos(a) * u * sp_, 2.4 + math.sin(a) * 0.3, 2.7 + math.sin(a) * u * sp_ * 0.7 - u * u * 0.8)}
        L.bake(st, fly, TL, SCENE_END)
        L.pop(st, TL + 0.35, 0.2, 0.2)
        L.spin(st, rnd.uniform(-0.15, 0.15), axis=1)

    def cam(t):
        if t < 3.45:
            u = t / 3.45
            return (_lerp((-1.0, -6.6, 8.4), (-0.4, -6.0, 7.9), u), (-0.4, -0.9, 0))
        if t < 6.55:
            u = t - T0
            a = -PI / 2 - 0.5 + u * 0.18
            return ((W[0] + 7.8 * math.cos(a), 7.8 * math.sin(a), 6.2), (W[0], 0.4, -0.4))
        u = t - 6.55
        return ((W[0] + 0.5 - u * 0.1, -6.6 + u * 0.12, 5.6), (W[0], 1.8, 0.85))
    L.cam_follow(cam)
