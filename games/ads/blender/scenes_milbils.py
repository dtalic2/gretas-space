"""Ads for the Milbil games: Milbil Town 3D, Milbil Café, Milbil Cooking,
Milbil.io, Milbil GO, M-I-L-B-I-L Garden and Lunchbox Simulator."""
import math
import random

import adlib as L
from adlib import ad, F, SCENE_END

PI = math.pi
UP = (PI / 2, 0, 0)


# ------------------------------------------------------------------ helpers

def _cuts(*shots):
    """Camera shots: (start time, fn(u) -> (cam, target)), u counts from the start."""
    def f(t):
        cur = shots[0]
        for s in shots:
            if t >= s[0]:
                cur = s
        return cur[1](t - cur[0])
    return f


def _lerp(a, b, k):
    return tuple(x + (y - x) * k for x, y in zip(a, b))


def _ease(k):
    k = max(0.0, min(1.0, k))
    return k * k * (3 - 2 * k)


def _drop(obj, t0, land, h=3.0, dur=0.4, pop=True):
    """Fall from h above land at t0, with a little bounce."""
    x, y, z = land

    def fn(t):
        u = t - t0
        if u <= 0:
            return {'loc': (x, y, z + h)}
        if u < dur:
            k = u / dur
            return {'loc': (x, y, z + h * (1 - k * k))}
        v = u - dur
        return {'loc': (x, y, z + 0.12 * h * abs(math.sin(v * 10)) * math.exp(-v * 7))}
    L.bake(obj, fn, max(0.0, t0 - 0.05), min(SCENE_END, t0 + dur + 0.9))
    if pop:
        L.pop(obj, t0, 0.15)


def _walk(obj, fn, t0=0.0, t1=SCENE_END, hop=0.06, speed=9.0, face=True):
    """Bake a walk along fn(t) -> (x, y, z), bobbing and turning to face the way it goes."""
    def g(t):
        p = fn(t)
        a = fn(t - 0.03)
        b = fn(t + 0.03)
        d = math.hypot(b[0] - a[0], b[1] - a[1])
        rz = math.atan2(b[1] - a[1], b[0] - a[0]) + PI / 2 if (face and d > 1e-3) else 0.0
        bounce = hop * abs(math.sin(t * speed)) if d > 1e-3 else 0.0
        return {'loc': (p[0], p[1], p[2] + bounce), 'rot': (0, 0, rz)}
    L.bake(obj, g, t0, t1, rot=True)


def _burst(center, t0, n=14, color='#ffd43b', r=1.6, size=0.12, rnd=None, glow_s=3.0, up=0.6):
    """Sparkle burst: little balls flying out from center at t0."""
    rnd = rnd or random.Random(1)
    m = L.glow(color, glow_s) if glow_s else L.mat(color, rough=0.4)
    for i in range(n):
        a = 2 * PI * i / n + rnd.uniform(-0.2, 0.2)
        el = rnd.uniform(-0.4, 1.0)
        d = (math.cos(a) * math.cos(el), math.sin(a) * math.cos(el) * 0.5, math.sin(el) + up)
        h = L.empty(center)
        L.sphere(size, (0, 0, 0), m, h, seg=10)
        L.bake(h, lambda t, d=d: {'loc': (center[0] + d[0] * r * _ease((t - t0) / 0.5),
                                          center[1] + d[1] * r * _ease((t - t0) / 0.5),
                                          center[2] + d[2] * r * _ease((t - t0) / 0.5) - 0.6 * max(0, t - t0) ** 2)},
               t0, min(SCENE_END, t0 + 0.9))
        L.pop(h, t0, 0.1, 1.0, out=t0 + 0.55, out_dur=0.25)


def _label(body, loc, color='#ffffff', size=0.5, parent=None, plate='#7048e8', fnt='chewy', w=None):
    """A sign: a rounded plate standing up (facing -Y) with text on it."""
    root = L.empty(loc, parent, UP)
    t = L.text(body, size, (0, 0, 0.06), L.toon(color, 0.7), fnt, extrude=0.06, rot=(0, 0, 0), parent=root)
    ww = w or (L.local_width(t) + size * 0.9)
    L.pill(ww, size * 1.5, (0, 0, 0), L.toon(plate, 0.8), root, 0.08)
    L.pill(ww + 0.12, size * 1.5 + 0.12, (0.03, -0.05, -0.05), L.toon(L.INK, 1.0), root, 0.06)
    return root


def _pop_text(body, loc, t, out=None, size=0.7, color='#ffffff', fnt='chewy', parent=None):
    o = L.text(body, size, loc, L.toon(color, 0.6), fnt, extrude=0.12, outline=L.INK, outline_w=0.08, parent=parent)
    L.pop(o, t, 0.3, o.scale.x, out=out)
    return o


def _confetti(center, t0, t1, n=60, spread=5.0, h=6.0, rnd=None):
    rnd = rnd or random.Random(3)
    cols = ['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#da77f2', '#ffa94d']
    for i in range(n):
        c = L.box((0.14, 0.02, 0.09), (0, 0, 0), L.mat(rnd.choice(cols), rough=0.5, emit=0.3), bevel=0)
        x0 = center[0] + rnd.uniform(-spread, spread)
        y0 = center[1] + rnd.uniform(-1.5, 1.5)
        ph = rnd.uniform(0, 6)
        sp = rnd.uniform(1.2, 2.2)
        st = t0 + rnd.uniform(0, 0.6)
        L.bake(c, lambda t, x0=x0, y0=y0, ph=ph, sp=sp, st=st: {
            'loc': (x0 + 0.3 * math.sin(t * 3 + ph), y0, center[2] + h - sp * max(0, t - st)),
            'rot': (t * 4 + ph, t * 3, t * 2 + ph)}, t0, t1, rot=True)
        L.pop(c, st, 0.1)


# food models -------------------------------------------------------

def _toast(loc=(0, 0, 0), s=1.0, parent=None, face=True, rot=(0, 0, 0)):
    r = L.empty(loc, parent, rot)
    L.box((0.9 * s, 0.18 * s, 0.8 * s), (0, 0, 0.4 * s), L.mat('#c98034', rough=0.7), bevel=0.12 * s, parent=r)
    L.sphere(1, (0, 0, 0.85 * s), L.mat('#c98034', rough=0.7), r, seg=20, scale=(0.48 * s, 0.09 * s, 0.22 * s))
    L.box((0.74 * s, 0.2 * s, 0.66 * s), (0, -0.01 * s, 0.39 * s), L.mat('#f7d38b', rough=0.8), bevel=0.1 * s, parent=r)
    L.sphere(1, (0, -0.01 * s, 0.8 * s), L.mat('#f7d38b', rough=0.8), r, seg=20, scale=(0.4 * s, 0.1 * s, 0.17 * s))
    if face:
        ink = L.mat(L.INK, rough=0.3)
        for sx in (-1, 1):
            L.sphere(1, (sx * 0.15 * s, -0.12 * s, 0.55 * s), ink, r, seg=12, scale=(0.05 * s, 0.03 * s, 0.06 * s))
            L.sphere(1, (sx * 0.27 * s, -0.11 * s, 0.42 * s), L.mat('#ff8fb1', rough=0.6), r, seg=12,
                     scale=(0.06 * s, 0.02 * s, 0.035 * s))
        L.tube([(-0.08 * s, -0.12 * s, 0.42 * s), (0, -0.12 * s, 0.37 * s), (0.08 * s, -0.12 * s, 0.42 * s)], 0.018 * s, ink, r)
    return r


def _pancakes(loc=(0, 0, 0), s=1.0, parent=None):
    r = L.empty(loc, parent)
    for i in range(4):
        L.cyl(0.5 * s, 0.13 * s, (0, 0, 0.07 * s + i * 0.13 * s), L.mat('#e0a458', rough=0.6), parent=r)
    L.cyl(0.42 * s, 0.03 * s, (0, 0, 0.55 * s), L.mat('#8b4513', rough=0.1, spec=0.8), parent=r)
    L.box((0.22 * s, 0.22 * s, 0.12 * s), (0, 0, 0.62 * s), L.mat('#ffe066', rough=0.3), bevel=0.03 * s, parent=r)
    return r


def _juice(loc=(0, 0, 0), s=1.0, parent=None, color='#ff922b'):
    r = L.empty(loc, parent)
    L.cyl(0.24 * s, 0.6 * s, (0, 0, 0.3 * s), L.mat('#e7f5ff', rough=0.05, alpha=0.18), parent=r)
    L.cyl(0.21 * s, 0.48 * s, (0, 0, 0.25 * s), L.mat(color, rough=0.2, emit=0.2), parent=r)
    L.tube([(0.08 * s, 0, 0.3 * s), (0.12 * s, 0, 0.75 * s), (0.25 * s, 0, 0.85 * s)], 0.025 * s, '#ff6b9d', r)
    return r


def _apple(loc=(0, 0, 0), s=1.0, parent=None, color='#e03131'):
    r = L.empty(loc, parent)
    L.sphere(0.3 * s, (0, 0, 0.28 * s), L.mat(color, rough=0.25), r, seg=24)
    L.cyl(0.025 * s, 0.18 * s, (0, 0, 0.62 * s), '#5c3d2e', parent=r)
    L.sphere(1, (0.09 * s, 0, 0.64 * s), L.mat('#40c057', rough=0.5), r, seg=12, scale=(0.1 * s, 0.04 * s, 0.05 * s))
    return r


def _sandwich(loc=(0, 0, 0), s=1.0, parent=None, rot=(0, 0, 0)):
    r = L.empty(loc, parent, rot)
    w, d = 0.9 * s, 0.9 * s

    def tri(z0, z1, m, inset=0.0):
        v = [(-w / 2 + inset, -d / 2 + inset, z0), (w / 2 - inset, -d / 2 + inset, z0), (-w / 2 + inset, d / 2 - inset, z0),
             (-w / 2 + inset, -d / 2 + inset, z1), (w / 2 - inset, -d / 2 + inset, z1), (-w / 2 + inset, d / 2 - inset, z1)]
        L.mesh_from(v, [(0, 2, 1), (3, 4, 5), (0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)], m=m, parent=r)
    tri(0, 0.12 * s, L.mat('#f4d58d', rough=0.8))
    tri(0.12 * s, 0.17 * s, L.mat('#69db7c', rough=0.6), -0.04 * s)
    tri(0.17 * s, 0.22 * s, L.mat('#ff8787', rough=0.6), -0.02 * s)
    tri(0.22 * s, 0.34 * s, L.mat('#f4d58d', rough=0.8))
    return r


def _carrot(loc=(0, 0, 0), s=1.0, parent=None, rot=(0, 0, 0)):
    r = L.empty(loc, parent, rot)
    L.cone(0.12 * s, 0.6 * s, (0, 0, 0.3 * s), L.mat('#ff922b', rough=0.5), (PI, 0, 0), r, seg=12)
    for a in (-0.4, 0, 0.4):
        L.cone(0.04 * s, 0.3 * s, (0.1 * s * math.sin(a), 0, 0.72 * s), L.mat('#40c057', rough=0.6), (0, a, 0), r, seg=8)
    return r


def _bread(loc=(0, 0, 0), s=1.0, parent=None):
    r = L.empty(loc, parent)
    L.sphere(1, (0, 0, 0.2 * s), L.mat('#d9902f', rough=0.6), r, seg=20, scale=(0.45 * s, 0.25 * s, 0.22 * s))
    for i in range(3):
        L.box((0.05 * s, 0.3 * s, 0.03 * s), (-0.15 * s + i * 0.15 * s, -0.05 * s, 0.39 * s), L.mat('#f4c27a', rough=0.7),
              bevel=0.01, rot=(0, 0, 0.4), parent=r)
    return r


def _cake(loc=(0, 0, 0), s=1.0, parent=None):
    r = L.empty(loc, parent)
    L.cyl(0.4 * s, 0.35 * s, (0, 0, 0.18 * s), L.mat('#ffdeeb', rough=0.5), parent=r)
    L.cyl(0.42 * s, 0.08 * s, (0, 0, 0.37 * s), L.mat('#f783ac', rough=0.4), parent=r)
    L.sphere(0.1 * s, (0, 0, 0.5 * s), L.mat('#e03131', rough=0.2), r)
    return r


# ------------------------------------------------------------------ Milbil Town 3D

def _helicopter(loc=(0, 0, 0), parent=None):
    r = L.empty(loc, parent)
    L.sphere(1, (0, 0, 0.75), L.mat('#ff6b6b', rough=0.35), r, seg=28, scale=(0.65, 0.95, 0.6))
    L.sphere(1, (0, -0.45, 0.85), L.mat('#a5d8ff', rough=0.05, emit=0.3), r, seg=20, scale=(0.55, 0.35, 0.4))
    L.cyl(0.12, 1.6, (0, 1.3, 0.85), L.mat('#ff6b6b', rough=0.35), (PI / 2, 0, 0), r)
    L.box((0.06, 0.3, 0.5), (0.08, 2.05, 1.0), '#ffd43b', bevel=0.02, parent=r)
    for sx in (-1, 1):
        L.box((0.08, 1.6, 0.08), (sx * 0.55, 0, 0.05), '#495057', bevel=0.03, parent=r)
        L.box((0.06, 0.06, 0.25), (sx * 0.5, 0, 0.2), '#495057', bevel=0.0, parent=r)
    L.cyl(0.06, 0.3, (0, 0, 1.45), '#495057', parent=r)
    rot = L.empty((0, 0, 1.6), r)
    L.box((3.4, 0.16, 0.04), (0, 0, 0), '#343a40', bevel=0.02, parent=rot)
    L.box((0.16, 3.4, 0.04), (0, 0, 0), '#343a40', bevel=0.02, parent=rot)
    L.spin(rot, 0.9, axis=2)
    return r


def _mushroom_home(loc, parent=None):
    r = L.empty(loc, parent)
    L.cyl(0.45, 0.9, (0, 0, 0.45), L.mat('#fff4e6', rough=0.8), parent=r)
    L.sphere(1, (0, 0, 0.95), L.mat('#e03131', rough=0.5), r, seg=28, scale=(0.95, 0.95, 0.6))
    for a, z in [(0.3, 1.3), (2.0, 1.15), (4.0, 1.25), (5.2, 1.05)]:
        L.sphere(0.12, (0.6 * math.cos(a), 0.6 * math.sin(a), z), L.mat('#ffffff', rough=0.6), r, seg=12)
    L.box((0.3, 0.06, 0.45), (0, -0.45, 0.23), '#8a5a3b', bevel=0.05, parent=r)
    return r


def _sky_tower(loc, parent=None):
    r = L.empty(loc, parent)
    for i, c in enumerate(['#e5dbff', '#d0bfff', '#b197fc']):
        L.box((0.9 - i * 0.15, 0.9 - i * 0.15, 0.8), (0, 0, 0.4 + i * 0.8), c, bevel=0.08, parent=r)
        for sx in (-1, 1):
            L.box((0.14, 0.04, 0.2), (sx * 0.2, -(0.45 - i * 0.075), 0.45 + i * 0.8), L.mat('#ffe066', emit=1.2), bevel=0.01, parent=r)
    L.cone(0.45, 0.6, (0, 0, 2.7), L.mat('#7048e8', rough=0.5), parent=r)
    return r


def _lantern(loc, parent=None):
    r = L.empty(loc, parent)
    L.cyl(0.03, 0.9, (0, 0, 0.45), '#495057', parent=r)
    L.sphere(0.12, (0, 0, 0.95), L.glow('#ffd43b', 4), r, seg=12)
    return r


@ad('milbil-town-3d', title='Milbil Town 3D', url='milbil-town-3d/', icon='milbil-town-3d', tint='#1c7ed6', tint2='#74c0fc',
    captions=[('Build a floating town!', 'Build a whole town, on a floating island!'),
              ('Grow it! Bake it!', 'Grow crops, and bake them into treats!'),
              ('Visitors fly in!', 'And welcome visitors, by helicopter!')],
    end_voice="Play Milbil Town 3D, free, in Greta's Space!",
    music=dict(bpm=116, root=64, seed=7, lead='tri'),
    poster=8.6)
def milbil_town():
    L.sky('#4dabf7', '#d0ebff', ambient='#cfe8ff')
    L.sun((0.75, 0.2, 0.8), energy=3.4)
    rnd = random.Random(21)
    # the floating island
    L.cyl(6.2, 0.5, (0, 0, 0.05), L.mat('#69db7c', rough=0.9), seg=64)
    L.cyl(6.25, 0.5, (0, 0, -0.4), L.mat('#a87444', rough=0.95), seg=64)
    L.cone(6.25, 5.5, (0, 0, -3.4), L.mat('#8d5b3a', rough=0.95), (PI, 0, 0), seg=40)
    for i in range(7):
        a = rnd.uniform(0, 2 * PI)
        L.sphere(1, (4.5 * math.cos(a), 4.5 * math.sin(a), -1.2 - rnd.uniform(0, 1.5)), L.mat('#7a4f2e', rough=1), seg=12,
                 scale=(rnd.uniform(0.8, 1.5),) * 3)
    for (x, y, z, s) in [(-14, 6, -3, 2.2), (12, 10, -2, 1.8), (-10, -8, -5, 1.6), (15, -4, 1.5, 1.4), (-6, 14, 2, 2.0),
                         (6, -12, -6, 2.4), (-18, -2, 2, 1.5)]:
        c = L.cloud((x, y, z), s)
        L.drive(c, 'location', 0, '%f+0.01*frame' % x)
    # paths
    L.box((0.8, 9, 0.04), (0.6, 0, 0.31), L.mat('#f1e3c6', rough=0.9), bevel=0.02)
    L.box((9, 0.8, 0.04), (0, 1.4, 0.31), L.mat('#f1e3c6', rough=0.9), bevel=0.02)
    # barn
    barn = L.house((-3.2, 3.2, 0.3), 2.0, wall='#e03131', roof='#f1f3f5')
    L.box((0.55, 0.05, 0.75), (-3.2, 2.27, 0.68), '#ffffff', bevel=0.02)
    # homes pop in during the first beat
    homes = [(L.house, (2.6, 3.6, 0.3), 1.3, '#fff3bf', '#5c7cfa'), (_mushroom_home, (-0.8, 4.2, 0.3)),
             (_sky_tower, (3.9, 1.6, 0.3)), (L.house, (-4.4, 0.6, 0.3), 1.2, '#fff0f6', '#d6336c')]
    for i, h in enumerate(homes):
        if h[0] is L.house:
            o = L.house(h[1], h[2], wall=h[3], roof=h[4])
        else:
            o = h[0](h[1])
        L.pop(o, 0.8 + i * 0.45, 0.4)
    for i, (x, y) in enumerate([(1.3, -4.2), (-0.2, -4.4), (1.4, 0.4), (-1.0, 0.5), (4.6, -0.5)]):
        L.pop(_lantern((x, y, 0.3)), 1.6 + i * 0.2, 0.3)
    for a in (0.15, 1.2, 2.75, 3.2, 4.4, 5.9):
        L.tree((5.3 * math.cos(a), 5.3 * math.sin(a), 0.3), rnd.uniform(1.0, 1.5))
    # fields: wheat and berries grow, then bread and cake come out of the bakery
    F0 = (-2.6, -2.0)
    for i, (dx, dy, kind) in enumerate([(-1.0, 0.0, 'wheat'), (0.6, 0.0, 'wheat'), (-1.0, -1.6, 'berry'), (0.6, -1.6, 'berry')]):
        cx, cy = F0[0] + dx, F0[1] + dy
        L.box((1.4, 1.4, 0.16), (cx, cy, 0.36), L.mat('#7a4f2e', rough=1), bevel=0.04)
        crop = L.empty((cx, cy, 0.44))
        for gx in range(3):
            for gy in range(3):
                p = (-0.45 + gx * 0.45, -0.45 + gy * 0.45, 0)
                if kind == 'wheat':
                    L.cone(0.08, 0.6, (p[0], p[1], 0.3), L.mat('#fcc419', rough=0.6), parent=crop, seg=6)
                else:
                    L.cyl(0.03, 0.3, (p[0], p[1], 0.15), '#2f9e44', parent=crop, seg=6)
                    L.sphere(0.11, (p[0], p[1], 0.33), L.mat('#d6336c', rough=0.3), crop, seg=12)
        L.key(crop, 0.0, scale=(1, 1, 0.01))
        L.key(crop, 3.6 + i * 0.2, scale=(1, 1, 0.01))
        L.key(crop, 4.4 + i * 0.2, scale=(1, 1, 1))
    bakery = L.empty((-0.5, -0.9, 0.3))
    L.box((1.3, 1.1, 1.0), (0, 0, 0.5), '#ffe8cc', bevel=0.08, parent=bakery)
    L.cone(0.95, 0.6, (0, 0, 1.3), L.mat('#f08c00', rough=0.6), parent=bakery, seg=4, r2=0.0)
    L.box((0.2, 0.2, 0.5), (0.35, 0.2, 1.5), '#adb5bd', bevel=0.03, parent=bakery)
    L.box((0.5, 0.05, 0.4), (0, -0.56, 0.6), L.mat('#ffd43b', emit=0.8), bevel=0.04, parent=bakery)
    for i, mk in enumerate([_bread, _cake, _bread]):
        holder = L.empty((-1.9 + i * 0.9, -2.6, 1.7))
        mk((0, 0, 0), 0.9, holder)
        L.pop(holder, 5.0 + i * 0.3, 0.3)
        L.bob(holder, 0.08, 0.2, phase=i)
    _burst((-1.0, -2.6, 1.8), 5.0, 12, '#ffe066', 1.5, 0.08, rnd)
    # three milbils out for a walk
    for i, (col, line) in enumerate([('#ffffff', '#7048e8'), ('#fff3bf', '#f08c00'), ('#e3fafc', '#1098ad')]):
        m = L.milbil(col, line, 0.7, arms='down')
        _walk(m, lambda t, i=i: (0.6 + 0.15 * i + 0.3 * math.sin(t * 0.7 + i), -3.5 + i * 2.3 + 0.9 * math.sin(t * 0.5 + i * 2), 0.32),
              hop=0.05)
    # helipad + helicopter bringing Petal
    P = (2.9, -2.4, 0.32)
    L.cyl(1.1, 0.06, P, L.mat('#868e96', rough=0.6))
    L.torus(0.95, 0.05, (P[0], P[1], P[2] + 0.04), L.mat('#ffd43b', rough=0.4, emit=0.5))
    L.text('H', 0.9, (P[0], P[1], P[2] + 0.04), L.mat('#ffffff', rough=0.5), rot=(0, 0, 0), extrude=0.02)
    heli = _helicopter((P[0], P[1], 8))
    L.bake(heli, lambda t: {'loc': (P[0] + 2.5 * (1 - _ease((t - 6.3) / 1.9)), P[1] + 1.0 * (1 - _ease((t - 6.3) / 1.9)),
                                    P[2] + 0.02 + 7.0 * (1 - _ease((t - 6.3) / 1.9)) ** 1.3),
                            'rot': (0, -0.15 * (1 - _ease((t - 6.3) / 1.9)), 0.4 * (1 - _ease((t - 6.3) / 1.9)))},
           0.0, SCENE_END, rot=True)
    pw = L.empty((P[0] - 1.6, P[1] - 0.5, P[2]))
    petal = L.drawing('petal', 1.25, (0, 0, 0), parent=pw, strength=0.9)
    L.billboard(petal)
    L.pop(pw, 8.4, 0.35)
    _burst((P[0] - 1.6, P[1] - 0.5, P[2] + 0.8), 8.4, 12, '#f783ac', 1.3, 0.07, rnd)
    lst = _label('Bread x2', (P[0] - 1.6, P[1] - 0.6, P[2] + 1.75), size=0.22, plate='#ffffff', color=L.INK)
    L.billboard(lst)
    L.pop(lst, 8.8, 0.3)

    L.cam_follow(_cuts(
        (0.0, lambda u: ((15 * math.cos(-1.95 + u * 0.12), 15 * math.sin(-1.95 + u * 0.12), 6.5 - u * 0.5), (0, 0, -0.2 + u * 0.1))),
        (3.5, lambda u: ((-1.6 + u * 0.25, -8.4 + u * 0.3, 3.6), (-2.0 + u * 0.15, -2.3, 0.9))),
        (6.55, lambda u: ((P[0] - 2.0 - u * 0.3, P[1] - 8.2 + u * 0.35, 3.6 + 1.2 * (1 - _ease(u / 2.0))),
                          (P[0] - 0.6, P[1], 0.9 + 2.4 * (1 - _ease(u / 2.0))))),
    ))


# ------------------------------------------------------------------ Milbil Café

@ad('milbil-cafe', title='Milbil Café', url='milbil-cafe/', icon='milbil-cafe', tint='#6f3fd8', tint2='#9b6cf0',
    captions=[('Serve breakfast!', 'Serve breakfast, to hungry Milbils!'),
              ('Answer to restock!', 'Answer questions, to restock your food!'),
              ('Race for 1st place!', 'And race ten other cafés, for first place!')],
    end_voice="Play Milbil Café, free, in Greta's Space!",
    music=dict(bpm=126, root=62, seed=11, lead='square'),
    poster=2.3)
def milbil_cafe():
    L.sky('#3b1a85', '#8a47e6', ambient='#d8c8ff', strength=1.1)
    L.sun((0.6, -0.3, 0.3), energy=3.0)
    rnd = random.Random(8)
    # café: back wall, floor, counter
    L.plane((60, 40), (0, 0, 0), L.mat('#5f2eb8', rough=0.8))
    L.plane((30, 8), (0, 4.5, 4), L.mat('#7c4ddb', rough=0.9), rot=(PI / 2, 0, 0))
    for i in range(14):
        L.disc(0.35, (-12 + i * 1.9, 4.45, 1.2 + (i % 3) * 1.6), L.mat('#8f63e6', rough=0.9), rot=(PI / 2, 0, 0))
    sign = L.text('MILBIL CAFÉ', 0.75, (0, 4.35, 4.95), L.toon('#ffe066', 0.6), 'bungee', extrude=0.12, outline=L.INK, outline_w=0.07)
    L.box((12, 1.3, 0.8), (0, 0, 0.4), L.mat('#c98034', rough=0.6), bevel=0.06)
    L.box((12.2, 1.5, 0.14), (0, 0, 0.85), L.mat('#ffe8cc', rough=0.4), bevel=0.05)
    # customers waiting behind the counter, each thinking of a food
    custs = [('#ffffff', '#7048e8', -3.2), ('#fff3bf', '#e8590c', 0.0), ('#e6fcf5', '#0ca678', 3.2)]
    foods = [_toast, _pancakes, _juice]
    for i, (col, line, x) in enumerate(custs):
        m = L.milbil(col, line, 2.1, (x, 1.8, 0), arms='up' if i == 0 else 'down')
        L.bob(m, 0.12, 0.25 + i * 0.05, phase=i)
        bub = L.empty((x + 1.1, 1.4, 3.55))
        L.disc(0.55, (0, 0, 0), L.mat('#ffffff', rough=0.6, emit=0.4), UP, bub)
        L.sphere(0.12, (-0.45, 0.05, -0.55), L.mat('#ffffff', rough=0.6, emit=0.4), bub, seg=10)
        L.sphere(0.07, (-0.65, 0.05, -0.78), L.mat('#ffffff', rough=0.6, emit=0.4), bub, seg=10)
        foods[i]((0, -0.25, -0.35), (0.6, 0.7, 0.85)[i], bub)
        L.pop(bub, 0.5 + i * 0.3, 0.3, out=3.3)
    # plates of toast slide along the counter to each customer
    for i, (col, line, x) in enumerate(custs):
        plate = L.empty((0, 0, 0.95))
        L.cyl(0.55, 0.05, (0, 0, 0.02), L.mat('#ffffff', rough=0.3), parent=plate)
        foods[i]((0, 0, 0.05), 0.55, plate)
        t0 = 0.9 + i * 0.7
        L.bake(plate, lambda t, x=x, t0=t0: {'loc': (-7.5 + (x - 0.0 + 7.5) * _ease((t - t0) / 0.5), -0.15, 0.93)}, 0.0, 3.4)
        L.pop(plate, t0, 0.2, out=3.35)
        coin = L.coin((x, -0.2, 1.9), 0.28)
        L.bake(coin, lambda t, x=x, t0=t0: {'loc': (x - 0.9, -0.4, 1.7 + 0.8 * _ease((t - t0 - 0.55) / 0.5))}, 0.0, 3.4)
        L.spin(coin, 0.2, axis=2)
        L.pop(coin, t0 + 0.55, 0.25, out=3.3)
        _pop_text('+$%d' % (2, 6, 9)[i], (x - 0.9, -0.5, 2.9), t0 + 0.6, out=3.3, size=0.45, color='#ffe066')
    # question with four answer boxes, on a stage of its own
    Q = (100, 0, 0)
    L.plane((40, 30), (Q[0], 2, 0), L.mat('#5f2eb8', rough=0.8))
    qb = L.empty((Q[0], 0, 5.1), rot=UP)
    L.pill(7.0, 1.3, (0, 0, 0), L.toon('#ffffff', 0.85), qb, 0.15)
    L.text('3 x 4 = ?', 0.95, (0, 0, 0.12), L.toon(L.INK, 1.0), 'bungee', extrude=0.05, rot=(0, 0, 0), parent=qb)
    L.pop(qb, 3.55, 0.35)
    answers = [('12', '#ffb703', -1.75, 3.75, True), ('7', '#219ebc', 1.75, 3.75, False),
               ('15', '#ef476f', -1.75, 2.55, False), ('9', '#06d6a0', 1.75, 2.55, False)]
    for i, (lab, col, x, z, right) in enumerate(answers):
        a = L.empty((Q[0] + x, 0, z), rot=UP)
        L.pill(3.2, 1.0, (0, 0, 0), L.toon(col, 0.8), a, 0.2)
        L.text(lab, 0.85, (0, 0, 0.14), L.toon('#ffffff', 0.7), 'bungee', extrude=0.05, rot=(0, 0, 0), parent=a, outline=L.INK, outline_w=0.05)
        L.pop(a, 3.75 + i * 0.12, 0.3)
        if right:
            L.key(a, 4.9, scale=1.0)
            L.key(a, 5.1, scale=1.25)
            L.key(a, 5.3, scale=1.08)
        else:
            L.key(a, 4.9, scale=1.0)
            L.key(a, 5.2, scale=0.0001)
    ck = L.empty((Q[0] + 0.55, -0.3, 3.75), rot=UP)
    L.disc(0.45, (0, 0, 0), L.toon('#2f9e44', 0.8), (0, 0, 0), ck)
    L.tube([(-0.2, 0.0, 0.06), (-0.05, -0.17, 0.06), (0.22, 0.18, 0.06)], 0.06, L.toon('#ffffff'), ck)
    L.pop(ck, 5.0, 0.3)
    _burst((Q[0] - 1.75, -0.4, 3.75), 5.0, 14, '#ffe066', 1.8, 0.09, rnd)
    # toast stack refills beside the answers
    for side in (-1, 1):
        for k in range(5):
            h = L.empty((Q[0] + side * 4.3, -0.3, 0.9 + k * 0.78))
            _toast((0, 0, 0), 0.85, h, face=(k == 4))
            L.pop(h, 5.35 + k * 0.12, 0.25)
    # race podium
    R = (200, 0, 0)
    L.plane((60, 40), (R[0], 2, 0), L.mat('#5f2eb8', rough=0.8))
    for x, hgt, col, place, mcol, mline in [(-2.4, 1.2, '#ced4da', '2', '#fff3bf', '#f08c00'), (0, 1.9, '#ffd43b', '1', '#ffffff', '#7048e8'),
                                           (2.4, 0.8, '#e8a46c', '3', '#e6fcf5', '#0ca678')]:
        blk = L.empty((R[0] + x, 0, 0))
        L.box((2.1, 1.8, hgt), (0, 0, hgt / 2), L.mat(col, rough=0.35, metal=0.3), bevel=0.08, parent=blk)
        L.text(place, 0.8, (0, -0.95, hgt * 0.5), L.toon(L.INK, 1.0), 'bungee', extrude=0.04, parent=blk)
        m = L.milbil(mcol, mline, 1.3, (0, 0, hgt), arms='up' if place == '1' else 'down', parent=blk)
        L.pop(blk, 6.6 + (0.5 if place == '1' else 0.15 * int(place)), 0.35)
        if place == '1':
            L.bob(m, 0.18, 0.35, base=hgt)
            cup = L.empty((0.0, -0.1, hgt + 1.75), blk)
            L.cyl(0.25, 0.4, (0, 0, 0.2), L.mat('#ffd43b', rough=0.2, metal=0.8), parent=cup)
            L.torus(0.16, 0.04, (0.3, 0, 0.25), L.mat('#ffd43b', rough=0.2, metal=0.8), (PI / 2, 0, 0), cup)
            L.torus(0.16, 0.04, (-0.3, 0, 0.25), L.mat('#ffd43b', rough=0.2, metal=0.8), (PI / 2, 0, 0), cup)
            L.cyl(0.08, 0.2, (0, 0, -0.08), L.mat('#ffd43b', rough=0.2, metal=0.8), parent=cup)
            L.pop(cup, 7.5, 0.3)
    for i in range(26):
        c = L.coin((0, 0, 0), 0.22)
        x0, y0 = R[0] + rnd.uniform(-4.5, 4.5), rnd.uniform(-1.5, 1.0)
        st = 7.2 + rnd.uniform(0, 1.8)
        L.bake(c, lambda t, x0=x0, y0=y0, st=st: {'loc': (x0, y0, max(0.2, 7.5 - 6.0 * max(0, t - st))),
                                                     'rot': (PI / 2, 0, t * 6 + x0)}, 6.5, SCENE_END, rot=True)
        L.pop(c, st, 0.1)
    _pop_text('$1,240', (R[0] - 2.3, -1.2, 3.45), 7.8, size=0.8, color='#ffe066', fnt='bungee')

    L.cam_follow(_cuts(
        (0.0, lambda u: ((-1.5 + u * 0.6, -9.6 + u * 0.4, 3.4), (-0.5 + u * 0.4, 1.5, 2.3))),
        (3.5, lambda u: ((Q[0] + 0.3, -11.2 + u * 0.4, 3.6), (Q[0], 0, 3.1))),
        (6.55, lambda u: ((R[0] + 2.0 - u * 0.6, -9.0 + u * 0.5, 2.6 + u * 0.3), (R[0], 0, 2.4))),
    ))


# ------------------------------------------------------------------ Milbil Cooking

def _palace(loc, parent=None):
    r = L.empty(loc, parent)
    pink, gold, purple = L.mat('#fcc2d7', rough=0.5), L.mat('#ffd43b', rough=0.25, metal=0.6), L.mat('#9775fa', rough=0.4)
    parts = []
    base = L.empty((0, 0, 0), r)
    L.box((6, 3.2, 2.4), (0, 0, 1.2), pink, bevel=0.1, parent=base)
    L.box((1.4, 0.1, 1.6), (0, -1.62, 0.8), L.mat('#862e9c', rough=0.5), bevel=0.3, parent=base)
    for x in (-2.4, -1.2, 1.2, 2.4):
        L.box((0.5, 0.1, 0.6), (x, -1.62, 1.6), L.mat('#a5d8ff', emit=0.5), bevel=0.1, parent=base)
    parts.append(base)
    mid = L.empty((0, 0.3, 2.4), r)
    L.box((3.6, 2.4, 1.6), (0, 0, 0.8), pink, bevel=0.08, parent=mid)
    L.sphere(1.25, (0, 0, 1.9), gold, mid, seg=32)
    L.cone(0.12, 0.8, (0, 0, 3.4), gold, parent=mid)
    parts.append(mid)
    for x in (-3.2, 3.2):
        tw = L.empty((x, 0, 0), r)
        L.cyl(0.75, 4.2, (0, 0, 2.1), pink, parent=tw)
        L.cone(0.95, 1.6, (0, 0, 5.0), purple, parent=tw)
        L.cyl(0.03, 0.8, (0, 0, 6.1), '#495057', parent=tw)
        L.box((0.6, 0.03, 0.35), (0.3, 0, 6.35), '#ff6b6b', bevel=0.01, parent=tw)
        L.box((0.3, 0.05, 0.5), (0, -0.74, 3.2), L.mat('#a5d8ff', emit=0.5), bevel=0.1, parent=tw)
        parts.append(tw)
    return r, parts


@ad('milbil-cooking', title='Milbil Cooking', url='milbil-cooking/', icon='milbil-cooking', tint='#f76707', tint2='#ffa94d',
    font='pacifico',
    captions=[('Chop! Mash! Stir!', 'Chop! Mash! Stir!'),
              ('Cook for hungry Milbils!', 'Follow the recipe, and cook for hungry Milbils!'),
              ('Build the Milbil Palace!', 'Then grow all the way, to the Milbil Palace!')],
    end_voice="Play Milbil Cooking, free, in Greta's Space!",
    music=dict(bpm=132, root=65, seed=4, lead='square', swing=0.15),
    poster=1.6)
def milbil_cooking():
    L.sky('#ffa94d', '#ffe8cc', ambient='#ffe3c4')
    L.sun((0.7, -0.2, 0.5), energy=3.2, color='#fff1e0')
    rnd = random.Random(12)
    # kitchen
    L.plane((60, 40), (0, 0, 0), L.mat('#e8b98a', rough=0.8))
    L.plane((24, 8), (0, 3.0, 4), L.mat('#ffd8a8', rough=0.9), rot=(PI / 2, 0, 0))
    for i in range(12):
        for j in range(3):
            L.box((0.95, 0.04, 0.95), (-5.5 + i * 1.0, 2.96, 2.0 + j * 1.0), L.mat('#fff4e6' if (i + j) % 2 else '#ffe8cc', rough=0.5), bevel=0.04)
    L.box((10, 2.0, 1.0), (0, 0, 0.5), L.mat('#c08457', rough=0.6), bevel=0.05)
    L.box((10.2, 2.2, 0.12), (0, 0, 1.06), L.mat('#f8f9fa', rough=0.3), bevel=0.04)
    chef = L.milbil('#ffdeeb', '#e64980', 2.4, (-0.35, 1.5, 0), hat='chef', arms='up')
    L.wobble(chef, 0.08, 0.2, axis=1)
    # cutting board, tomato, knife
    B = (-1.9, -0.3, 1.15)
    L.box((1.9, 1.2, 0.09), B, L.mat('#e9c46a', rough=0.7), bevel=0.04)
    tom = L.empty((B[0], B[1], B[2] + 0.05))
    L.sphere(0.36, (0, 0, 0.32), L.mat('#e03131', rough=0.25), tom, seg=24)
    L.cone(0.14, 0.08, (0, 0, 0.68), L.mat('#2f9e44', rough=0.5), parent=tom, seg=6)
    L.pop(tom, 0.2, 0.3, out=1.0, out_dur=0.08)
    for k in range(4):
        sl = L.empty((B[0] - 0.45 + k * 0.3, B[1], B[2] + 0.35))
        L.cyl(0.33, 0.08, (0, 0, 0), L.mat('#e03131', rough=0.3), (0, PI / 2, 0), sl)
        L.cyl(0.27, 0.09, (0, 0, 0), L.mat('#ff8787', rough=0.5), (0, PI / 2, 0), sl)
        L.pop(sl, 1.0 + k * 0.08, 0.15)
        L.key(sl, 1.6, loc=(B[0] - 0.45 + k * 0.3, B[1], B[2] + 0.35))
        L.key(sl, 1.8, loc=(B[0] - 0.6 + k * 0.4, B[1], B[2] + 0.35))
    knife = L.empty((B[0] + 0.2, B[1] - 0.1, B[2] + 1.2))
    L.box((0.08, 1.2, 0.35), (0, 0.2, 0), L.mat('#dee2e6', rough=0.15, metal=0.9), bevel=0.02, parent=knife)
    L.box((0.14, 0.7, 0.2), (0, -0.7, 0.05), '#5c3d2e', bevel=0.05, parent=knife)
    L.bake(knife, lambda t: {'loc': (B[0] + 0.5 - 0.35 * min(t, 2.6), B[1] - 0.1, B[2] + 0.55 + 0.5 * abs(math.sin(t * 7)))}, 0.0, 3.4)
    # mash bowl
    bowl = L.empty((0.65, -0.5, 1.12))
    L.sphere(1, (0, 0, 0.25), L.mat('#74c0fc', rough=0.3), bowl, seg=28, scale=(0.6, 0.6, 0.35))
    L.cyl(0.5, 0.02, (0, 0, 0.48), L.mat('#fff3bf', rough=0.7), parent=bowl)
    masher = L.empty((0.65, -0.5, 1.9))
    L.cyl(0.05, 0.9, (0, 0, 0.3), '#adb5bd', parent=masher)
    L.box((0.5, 0.5, 0.05), (0, 0, -0.15), L.mat('#adb5bd', metal=0.8, rough=0.2), bevel=0.02, parent=masher)
    L.bake(masher, lambda t: {'loc': (0.65, -0.5, 1.6 + 0.25 * abs(math.sin(t * 6)))}, 0.0, 3.4)
    # pot with a stirring spoon and steam
    Pt = (2.35, -0.2, 1.12)
    L.cyl(0.6, 0.75, (Pt[0], Pt[1], Pt[2] + 0.37), L.mat('#495057', rough=0.3, metal=0.7))
    L.cyl(0.55, 0.02, (Pt[0], Pt[1], Pt[2] + 0.72), L.mat('#ff922b', rough=0.3, emit=0.3))
    stir = L.empty((Pt[0], Pt[1], Pt[2] + 0.7))
    L.cyl(0.05, 1.1, (0.3, 0, 0.45), L.mat('#c98034', rough=0.6), (0, -0.35, 0), stir)
    L.spin(stir, 0.35, axis=2)
    steam = L.mat('#ffffff', rough=1, emit=0.6, alpha=0.6)
    for i in range(7):
        s = L.sphere(0.2, (0, 0, 0), steam, seg=12)
        ph = i * 0.45
        L.bake(s, lambda t, ph=ph, i=i: {'loc': (Pt[0] + 0.2 * math.sin(t * 2 + i), Pt[1], Pt[2] + 0.8 + math.fmod(t + ph, 3.2) * 0.7),
                                         'scale': 0.1 + 0.07 * math.fmod(t + ph, 3.2)}, 0.0, 3.4, scale=True)
    # dining room: a pink milbil gets its dish
    D = (60, 0, 0)
    L.plane((40, 30), (D[0], 0, 0), L.mat('#e8b98a', rough=0.8))
    L.plane((24, 8), (D[0], 3.0, 4), L.mat('#ffc9c9', rough=0.9), rot=(PI / 2, 0, 0))
    _sign = _label('The Hungry Milbil', (D[0], 2.9, 3.55), size=0.5, plate='#e64980', fnt='pacifico')
    L.cyl(1.4, 0.12, (D[0], 0, 0.75), L.mat('#ffffff', rough=0.5))
    L.cyl(0.15, 0.75, (D[0], 0, 0.37), '#868e96')
    cust = L.milbil('#d0ebff', '#1c7ed6', 2.1, (D[0], 1.15, 0), arms='down')
    L.wobble(cust, 0.1, 0.3, axis=1)
    dish = L.empty((D[0], -0.2, 0.83))
    L.cyl(0.6, 0.05, (0, 0, 0.02), L.mat('#ffffff', rough=0.3), parent=dish)
    L.sphere(1, (0, 0, 0.12), L.mat('#ffe066', rough=0.5), dish, seg=20, scale=(0.45, 0.45, 0.16))
    L.sphere(1, (0.05, -0.05, 0.25), L.mat('#e03131', rough=0.3), dish, seg=16, scale=(0.15, 0.15, 0.08))
    L.sphere(1, (-0.15, 0.1, 0.24), L.mat('#40c057', rough=0.5), dish, seg=12, scale=(0.12, 0.12, 0.06))
    _drop(dish, 4.0, (D[0], -0.2, 0.83), h=2.0)
    for i in range(5):
        hx = D[0] + (-2.0, -1.35, 0.0, 1.35, 2.0)[i]
        h = L.empty((hx, -0.4, 2.4))
        L.star_mesh(points=5, r1=0.24, r2=0.12, depth=0.1, m=L.toon('#ff6b9d', 0.7), parent=h, loc=(0, 0, 0))
        L.bake(h, lambda t, i=i, hx=hx: {'loc': (hx, -0.4, (2.3 if i == 2 else 1.8) + 0.45 * _ease((t - 4.6 - i * 0.1) / 0.6) + 0.15 * (i % 2))}, 4.4, 6.5)
        L.pop(h, 4.6 + i * 0.1, 0.25)
    for i in range(4):
        c = L.coin((D[0] + 0.85, -0.45, 0.9 + i * 0.075), 0.3, rot=(0, 0, 0))
        L.pop(c, 5.0 + i * 0.15, 0.2)
    _pop_text('+$35', (D[0] + 2.2, -0.5, 1.7), 5.2, size=0.55, color='#ffe066')
    # palace
    Pp = (120, 0, 0)
    L.disc(40, (Pp[0], 0, 0), L.mat('#8ce99a', rough=0.9))
    L.box((1.6, 12, 0.03), (Pp[0], -7, 0.02), L.mat('#f1e3c6', rough=0.9), bevel=0)
    cafe = L.house((Pp[0], 0, 0), 1.6, wall='#fff3bf', roof='#f76707')
    L.key(cafe, 6.55, scale=1.0)
    L.key(cafe, 7.15, scale=1.0)
    L.key(cafe, 7.35, scale=0.0001)
    pal, parts = _palace((Pp[0], 0.5, 0))
    for i, p in enumerate(parts):
        L.pop(p, 7.3 + i * 0.2, 0.35)
    for i in range(4):
        L.tree((Pp[0] + (-6 if i < 2 else 6), -2 + (i % 2) * 3, 0), 2.2)
    for k, (x, z, col) in enumerate([(-5.0, 4.4, '#ff6b6b'), (5.0, 4.8, '#4dabf7'), (-1.9, 5.8, '#ffd43b'), (1.9, 5.5, '#da77f2'), (-4.6, 5.6, '#69db7c'), (4.6, 4.2, '#ffd43b')]):
        _burst((Pp[0] + x, -0.5, z), 7.8 + k * 0.28, 18, col, 1.6, 0.15, rnd, up=0.15)

    L.cam_follow(_cuts(
        (0.0, lambda u: ((-0.6 + u * 0.4, -6.6 + u * 0.15, 3.4), (-0.2 + u * 0.25, 0.0, 1.6))),
        (3.5, lambda u: ((D[0] - 1.0 + u * 0.4, -9.0 + u * 0.3, 2.6), (D[0], 0.4, 1.4))),
        (6.55, lambda u: ((Pp[0] + 4.0 - u * 1.3, -12.5 - u * 1.2, 2.4 + u * 0.5), (Pp[0], 0, 1.6 + u * 0.3))),
    ))


# ------------------------------------------------------------------ Milbil.io

def _poly_land(pts, color, z=0.02, edge=None, strength=0.7):
    """A flat glowing patch of land with a bright edge, origin at its middle."""
    cx = sum(p[0] for p in pts) / len(pts)
    cy = sum(p[1] for p in pts) / len(pts)
    root = L.empty((cx, cy, z))
    L.mesh_from([(p[0] - cx, p[1] - cy, 0) for p in pts], [tuple(range(len(pts)))], m=L.glow(color, strength), parent=root)
    L.tube([(p[0] - cx, p[1] - cy, 0.03) for p in pts + [pts[0]]], 0.06, L.glow(edge or color, 3.0), root)
    return root


def _poly_path(pts, speed):
    """Position along a polyline at constant speed: returns (fn(t), length, times at corners)."""
    segs = []
    tot = 0.0
    for a, b in zip(pts, pts[1:]):
        d = math.hypot(b[0] - a[0], b[1] - a[1])
        segs.append((a, b, tot, d))
        tot += d

    def fn(s):
        s = max(0.0, min(tot, s * speed))
        for a, b, s0, d in segs:
            if s <= s0 + d or (a, b) == segs[-1][:2]:
                k = 0 if d == 0 else (s - s0) / d
                return (a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, 0)
        return (pts[-1][0], pts[-1][1], 0)
    return fn, tot


def _trail(fn, t0, t1, color, gone, step=0.12):
    """Dots dropped behind a walker from t0 to t1; all vanish at gone."""
    m = L.glow(color, 3.5)
    t = t0
    while t < t1:
        p = fn(t)
        d = L.sphere(0.09, (p[0], p[1], 0.06), m, seg=8)
        L.pop(d, t, 0.08, 0.09, out=gone + (t - t0) * 0.02, out_dur=0.12)
        t += step


@ad('milbil-io', title='Milbil.io', url='milbil-io/', icon='milbil-io', tint='#5f3dc4', tint2='#845ef7',
    captions=[('Walk out. Make a loop!', 'Walk out of your land, and make a loop!'),
              ('Grab the land!', 'Everything inside is yours!'),
              ('Cut their trails!', 'Cut through a trail, to catch a Milbil!')],
    end_voice="Play Milbil dot I O, free, in Greta's Space!",
    music=dict(bpm=128, root=60, minor=True, seed=5, lead='square'),
    bloom=dict(threshold=0.7, strength=0.85, size=0.75), poster=4.2)
def milbil_io():
    L.sky('#2b1466', '#120826', ambient='#2a2050', strength=0.5)
    L.sun(energy=0.8)
    rnd = random.Random(31)
    # the round black island floating in purple
    L.cyl(9.0, 0.6, (0, 0, -0.3), L.mat('#08080e', rough=0.7), seg=96)
    L.torus(9.0, 0.08, (0, 0, 0.0), L.glow('#9775fa', 3))
    for i in range(50):
        a = rnd.uniform(0, 2 * PI)
        r = rnd.uniform(10.5, 30)
        L.sphere(rnd.uniform(0.04, 0.1), (r * math.cos(a), r * math.sin(a), rnd.uniform(-6, -1)), L.glow('#d0bfff', 3), seg=6)
    # rivals' lands
    pink_land = [(1.8, 2.6), (5.6, 2.4), (6.0, 5.6), (2.4, 6.0)]
    _poly_land(pink_land, '#f06595', edge='#ff8cc6')
    _poly_land([(-6.5, 2.0), (-3.4, 2.4), (-3.0, 5.4), (-6.8, 5.0)], '#fab005', edge='#ffe066')
    _poly_land([(2.8, -6.5), (6.4, -5.4), (5.2, -2.6), (2.4, -3.2)], '#40c057', edge='#8ce99a')
    # my land: a little square, then a big loop
    home = [(-3.9, -4.4), (-1.3, -4.4), (-1.3, -1.9), (-3.9, -1.9)]
    _poly_land(home, '#22b8cf', edge='#66d9e8')
    loop = [(-1.9, -2.5), (-1.0, -2.6), (2.0, -2.6), (2.0, 0.9), (-1.6, 0.9), (-1.6, -2.0)]
    walk1, len1 = _poly_path(loop, 4.2)
    T0, T1 = 0.5, 0.5 + len1 / 4.2
    big = _poly_land([(-1.6, -2.6), (2.0, -2.6), (2.0, 0.9), (-1.6, 0.9)], '#22b8cf', edge='#66d9e8')
    L.pop(big, T1, 0.3)
    _trail(lambda t: walk1(t - T0), T0, T1, '#66d9e8', T1)
    # second walk: out to cut pink's trail
    hunt = [(-0.5, 0.3), (-0.2, 1.4), (1.0, 3.0), (1.2, 4.4)]
    walk2, len2 = _poly_path(hunt, 2.6)
    T2 = 6.9
    # pink milbil out of its land, leaving a trail
    pink_path = [(3.0, 3.0), (2.2, 2.0), (0.0, 2.0), (-1.6, 2.4)]
    pwalk, plen = _poly_path(pink_path, 1.5)
    PT0 = 4.6
    _trail(lambda t: pwalk(t - PT0), PT0, 7.65, '#ff8cc6', 7.65)
    CUT = 7.65

    def me(t):
        if t < T0:
            return walk1(0)
        if t < T1:
            return walk1(t - T0)
        if t < T2:
            k = _ease((t - T1) / (T2 - T1))
            a = walk1(len1)
            return _lerp(a, (-0.5, 0.3, 0), k)
        return walk2(t - T2)
    hero = L.empty((0, 0, 0))
    L.bake(hero, lambda t: {'loc': me(t)})
    d = L.drawing('chomp', 1.5, (0, 0, 0), parent=hero, strength=1.1)
    L.billboard(d)
    _trail(lambda t: me(t), T2 + 0.1, SCENE_END, '#66d9e8', SCENE_END + 1)

    pink = L.empty((0, 0, 0))
    L.bake(pink, lambda t: {'loc': pwalk(t - PT0) if t >= PT0 else (3.0, 3.0, 0)})
    pd = L.drawing('petal', 1.2, (0, 0, 0), parent=pink, strength=1.1)
    L.billboard(pd)
    L.key(pink, CUT, scale=1.0)
    L.key(pink, CUT + 0.12, scale=1.3)
    L.key(pink, CUT + 0.3, scale=0.0001)
    pp = pwalk(CUT - PT0)
    _burst((pp[0], pp[1], 0.8), CUT + 0.1, 18, '#ff8cc6', 2.2, 0.07, rnd, 1.6)
    _pop_text('CAUGHT!', (pp[0], pp[1] - 0.6, 2.6), CUT + 0.15, size=0.6, color='#ff8cc6')
    took = _poly_land(pink_land, '#22b8cf', edge='#66d9e8', z=0.04)
    L.pop(took, CUT + 0.6, 0.35)
    # wanderers on the other lands
    for name, c, ph in [('sunny', (-5.0, 3.6), 0.0), ('scoop', (4.4, -4.6), 1.3)]:
        h = L.empty((0, 0, 0))
        L.bake(h, lambda t, c=c, ph=ph: {'loc': (c[0] + 0.8 * math.sin(t * 0.8 + ph), c[1] + 0.6 * math.cos(t * 0.9 + ph), 0)})
        dd = L.drawing(name, 1.1, (0, 0, 0), parent=h, strength=1.1)
        L.billboard(dd)

    def cam(t):
        p = me(t)
        if t < 6.55:
            return ((p[0] * 0.4, p[1] * 0.4 - 9.0, 9.5 - t * 0.15), (p[0] * 0.5, p[1] * 0.5 + 0.5, 0.0))
        u = t - 6.55
        return ((0.3 + u * 0.1, -4.4 + u * 0.2, 6.8 - u * 0.2), (0.1, 2.3, 0.4))
    L.cam_follow(cam)


# ------------------------------------------------------------------ Milbil GO

def _map_pin(loc, color='#4dabf7', parent=None):
    r = L.empty(loc, parent)
    L.cone(0.25, 0.7, (0, 0, 0.35), L.mat(color, rough=0.3), (PI, 0, 0), r, seg=16)
    L.sphere(0.38, (0, 0, 0.95), L.mat(color, rough=0.3), r, seg=20)
    L.sphere(0.16, (0, -0.3, 1.0), L.glow('#ffffff', 2), r, seg=12)
    return r


@ad('milbil-go', title='Milbil GO', url='milbil-go/', icon='milbil-go', tint='#0c8599', tint2='#3bc9db',
    captions=[('Walk for real!', 'Go outside, and walk for real!'),
              ('Catch Milbils!', 'Throw a bubble, and catch Milbils!'),
              ('Grow your garden!', 'Then grow your own garden!')],
    end_voice="Play Milbil Go, free, in Greta's Space!",
    music=dict(bpm=120, root=67, seed=9, lead='square'),
    poster=4.9)
def milbil_go():
    L.sky('#4dabf7', '#c5f6fa', ambient='#a9c7dc')
    L.sun((0.7, 0.2, 0.4), energy=2.6)
    rnd = random.Random(41)
    # a map of the streets
    L.plane((120, 120), (0, 0, 0), L.mat('#69db7c', rough=0.95))
    road = L.mat('#dee2e6', rough=0.8)
    for x in (-8, 0, 8, 16):
        L.box((1.6, 80, 0.04), (x, 10, 0.02), road, bevel=0)
    for y in (-6, 2, 10, 18, 26):
        L.box((80, 1.6, 0.04), (4, y, 0.02), road, bevel=0)
    cols = ['#ffc078', '#b197fc', '#74c0fc', '#f783ac', '#ffe066', '#63e6be']
    for bx in (-12, -4, 4, 12, 20):
        for by in (-2, 6, 14, 22):
            if (bx, by) in ((4, 6), (-4, -2)):
                continue
            for k in range(rnd.randint(1, 3)):
                h = rnd.uniform(0.4, 1.6)
                L.box((rnd.uniform(1.6, 2.8), rnd.uniform(1.6, 2.8), h),
                      (bx + rnd.uniform(-1.2, 1.2), by + rnd.uniform(-1.2, 1.2), h / 2), rnd.choice(cols), bevel=0.15)
    # a park with a pond
    L.disc(2.4, (4, 6, 0.03), L.mat('#40c057', rough=0.9))
    L.disc(1.3, (4.4, 6.4, 0.05), L.mat('#4dabf7', rough=0.1, spec=0.7))
    for i in range(5):
        L.tree((2.5 + i * 0.7, 4.3 + (i % 2) * 2.8, 0.0), 1.1)
    for i, (x, y, c) in enumerate([(-8.0, 10.0, '#4dabf7'), (8.0, 18.0, '#cc5de8'), (16.0, 2.0, '#4dabf7'), (-8.0, 26.0, '#cc5de8')]):
        p = _map_pin((x + 1.1, y + 1.1, 0))
        L.bob(p, 0.25, 0.12, phase=i)
    # me, walking along the street with my ring
    path = [(0.0, -10.0), (0.0, 1.0), (3.0, 2.0)]
    walk, ln = _poly_path(path, 3.2)
    me = L.empty((0, 0, 0))
    _walk(me, lambda t: walk(t), 0.0, 3.6, hop=0.08, speed=11)
    L.milbil('#ffffff', '#7950f2', 1.1, (0, 0, 0), parent=me, arms='down')
    ring = L.torus(1.2, 0.05, (0, 0, 0.06), L.glow('#3bc9db', 3), parent=None)
    L.bake(ring, lambda t: {'loc': (walk(t)[0], walk(t)[1], 0.06)}, 0.0, 3.6)
    for i in range(10):
        p = walk(0.2 + i * 0.3)
        fp = L.empty((p[0] + (0.15 if i % 2 else -0.15), p[1], 0.05))
        L.sphere(1, (0, 0, 0), L.mat('#adb5bd', rough=0.9), fp, seg=10, scale=(0.08, 0.13, 0.02))
        L.pop(fp, 0.2 + i * 0.3, 0.15)
    wild = L.empty((3.4, 3.4, 0.05))
    wd = L.drawing('hattie', 1.8, (0, 0, 0), parent=wild, strength=0.9)
    L.billboard(wd)
    L.pop(wild, 2.4, 0.35)
    _burst((3.4, 3.4, 1.0), 2.4, 12, '#fcc419', 1.4, 0.07, rnd)
    # catch: up close, the ring breathes and the bubble flies
    C = (80, 0, 0)
    L.disc(30, (C[0], 0, 0), L.mat('#69db7c', rough=0.95))
    L.box((2.0, 40, 0.04), (C[0] - 3.5, 0, 0.02), road, bevel=0)
    for i in range(4):
        L.tree((C[0] + 4 + i * 1.6, 5 + (i % 2) * 1.5, 0), 1.8)
    L.house((C[0] - 6.5, 7, 0), 2.5, wall='#e5dbff', roof='#7950f2')
    wild2 = L.empty((C[0], 2.0, 0.0))
    wd2 = L.drawing('hattie', 2.2, (0, 0, 0), parent=wild2, strength=0.9)
    for i in range(7):
        L.sphere(1, (C[0] - 4.5 + i * 1.5, 6.0, 0.6), L.mat('#2b8a3e', rough=0.9), seg=16, scale=(1.0, 0.8, 1.1))
    L.billboard(wd2)
    L.bob(wild2, 0.15, 0.25, base=0.0)
    cr = L.empty((C[0], 2.0, 0.08))
    cring = L.torus(1.3, 0.07, (0, 0, 0), L.glow('#40c057', 3), parent=cr)
    L.drive(cring, 'scale', 0, '1.3*(0.55+0.45*abs(cos(frame*0.12)))')
    L.drive(cring, 'scale', 1, '1.3*(0.55+0.45*abs(cos(frame*0.12)))')
    L.key(cr, 5.0, scale=1.0)
    L.key(cr, 5.1, scale=0.0001)
    HIT = 4.9
    bub = L.empty((0, 0, 0))
    bsc = L.empty((0, 0, 0), bub)
    L.sphere(0.45, (0, 0, 0), L.mat('#a5d8ff', rough=0.03, alpha=0.4, spec=0.9), bsc, seg=32)
    L.sphere(0.06, (-0.2, -0.36, 0.2), L.glow('#ffffff', 2.0), bsc, seg=10)

    def bpath(t):
        k = _ease((t - 4.0) / (HIT - 4.0))
        a, b = (C[0] + 0.5, -4.2, 0.6), (C[0], 1.8, 1.2)
        p = _lerp(a, b, k)
        return (p[0], p[1], p[2] + 3.0 * math.sin(PI * k))
    L.bake(bub, lambda t: {'loc': bpath(t) if t < HIT else (C[0], 1.8, 1.2)}, 4.0, 5.6)
    L.pop(bsc, 4.0, 0.15)
    L.key(bsc, HIT, scale=1.0)
    L.key(bsc, HIT + 0.25, scale=3.1)
    L.key(wild2, HIT, scale=1.0)
    L.key(wild2, HIT + 0.3, scale=0.55)
    _pop_text('Excellent!', (C[0], 1.2, 3.1), 5.25, size=0.7, color='#fcc419')
    _burst((C[0], 1.6, 1.4), 5.1, 16, '#fcc419', 2.0, 0.1, rnd)
    # garden: 3 x 3 beds growing, a watering can pouring
    G = (160, 0, 0)
    L.disc(30, (G[0], 0, 0), L.mat('#69db7c', rough=0.95))
    plants = ['#e03131', '#fab005', '#cc5de8', '#e03131', '#ff922b', '#cc5de8', '#fab005', '#e03131', '#ff922b']
    for i in range(3):
        for j in range(3):
            x, y = G[0] - 1.4 + i * 1.4, -1.0 + j * 1.4
            L.box((1.2, 1.2, 0.25), (x, y, 0.12), L.mat('#7a4f2e', rough=1), bevel=0.05)
            pl = L.empty((x, y, 0.25))
            L.cyl(0.05, 0.6, (0, 0, 0.3), '#2f9e44', parent=pl, seg=8)
            for a in (0.6, 2.6, 4.6):
                L.sphere(1, (0.18 * math.cos(a), 0.18 * math.sin(a), 0.35), L.mat('#40c057', rough=0.6), pl, seg=10,
                         scale=(0.16, 0.08, 0.05))
            L.sphere(0.18, (0, 0, 0.7), L.mat(plants[i * 3 + j], rough=0.35), pl, seg=16)
            L.pop(pl, 6.7 + (i + j) * 0.18, 0.4)
    can = L.empty((G[0] + 2.6, -1.0, 2.0), rot=(0, -0.5, 0))
    L.cyl(0.35, 0.6, (0, 0, 0), L.mat('#74c0fc', rough=0.3, metal=0.3), parent=can)
    L.cyl(0.05, 0.8, (-0.5, 0, 0.15), L.mat('#74c0fc', rough=0.3, metal=0.3), (0, -1.0, 0), can)
    L.torus(0.22, 0.04, (0.25, 0, 0.25), L.mat('#74c0fc', rough=0.3, metal=0.3), (PI / 2, 0, 0), can)
    L.bake(can, lambda t: {'loc': (G[0] + 2.6 - 2.2 * _ease((t - 6.6) / 2.5), -1.0, 2.0)}, 6.5, SCENE_END)
    drops = L.mat('#4dabf7', rough=0.1, emit=0.4)
    for k in range(18):
        dr = L.sphere(0.06, (0, 0, 0), drops, seg=8)
        ph = k * 0.11
        L.bake(dr, lambda t, ph=ph, k=k: {'loc': (G[0] + 2.6 - 2.2 * _ease((t - 6.6) / 2.5) - 0.95 + 0.05 * (k % 3),
                                                  -1.0 + 0.06 * ((k * 7) % 5 - 2), 1.75 - 3.0 * math.fmod(t + ph, 0.5))},
               6.6, SCENE_END)
        L.pop(dr, 6.8, 0.1, 0.06)
    gm = L.milbil('#ffffff', '#7950f2', 1.3, (G[0] - 2.4, 1.9, 0), arms='up')
    L.bob(gm, 0.12, 0.3, base=0.0)

    L.cam_follow(_cuts(
        (0.0, lambda u: ((walk(u)[0] + 1.6, walk(u)[1] - 8.0, 6.2), (walk(u)[0] + 0.6, walk(u)[1] + 1.4, 0.4))),
        (3.5, lambda u: ((C[0] + 0.3 - u * 0.1, -6.8 + u * 0.2, 1.3), (C[0], 1.5, 1.25))),
        (6.55, lambda u: ((G[0] + 1.5 - u * 0.6, -6.5 + u * 0.3, 4.0), (G[0], 0, 0.6))),
    ))


# ------------------------------------------------------------------ M-I-L-B-I-L Garden

def _stall(loc, color, name, parent=None):
    r = L.empty(loc, parent)
    L.box((2.6, 1.2, 1.0), (0, 0, 0.5), L.mat('#c98034', rough=0.6), bevel=0.05, parent=r)
    for sx in (-1, 1):
        L.cyl(0.07, 2.4, (sx * 1.2, 0.4, 1.2), '#8a5a3b', parent=r)
    for i in range(6):
        L.box((0.46, 1.5, 0.1), (-1.15 + i * 0.46, 0.0, 2.45), L.mat(color if i % 2 == 0 else '#ffffff', rough=0.6),
              bevel=0.02, rot=(0.25, 0, 0), parent=r)
    s = _label(name, (0, -0.65, 0.55), size=0.3, plate='#fff9db', color=L.INK, parent=r)
    return r


@ad('milbil-garden', title='M-I-L-B-I-L Garden', url='milbil-garden/', icon='milbil-garden', tint='#c2255c', tint2='#f06595',
    captions=[('Grow your crops!', 'Grow crops on your very own farm!'),
              ('Beat the rival farmers!', 'Set your prices, and beat the rival farmers!'),
              ('Build greenhouses!', 'Then build greenhouses, for exotic fruit!')],
    end_voice="Play M. I. L. B. I. L. Garden, free, in Greta's Space!",
    music=dict(bpm=108, root=60, seed=13, lead='tri', swing=0.2),
    poster=5.0)
def milbil_garden():
    L.sky('#74c0fc', '#e7f5ff', ambient='#d6cfb8')
    L.sun((0.85, 0.1, 1.0), energy=3.2, color='#fff3d6')
    rnd = random.Random(51)
    L.plane((160, 160), (0, 0, 0), L.mat('#94d82d', rough=0.95))
    # four plots of crops
    kinds = ['carrot', 'berry', 'pumpkin', 'corn']
    for i, (x, y) in enumerate([(-1.7, 0.2), (1.7, 0.2), (-1.7, 3.0), (1.7, 3.0)]):
        L.box((3.0, 2.4, 0.3), (x, y, 0.15), L.mat('#7a4f2e', rough=1), bevel=0.06)
        for r_ in range(2):
            for c_ in range(3):
                px, py = x - 0.9 + c_ * 0.9, y - 0.55 + r_ * 1.1
                pl = L.empty((px, py, 0.3))
                k = kinds[i]
                if k == 'carrot':
                    _carrot((0, 0, -0.35), 1.1, pl)
                elif k == 'berry':
                    L.sphere(1, (0, 0, 0.18), L.mat('#2f9e44', rough=0.7), pl, seg=12, scale=(0.3, 0.3, 0.18))
                    for a in range(3):
                        L.sphere(0.1, (0.18 * math.cos(a * 2.1), 0.18 * math.sin(a * 2.1), 0.32), L.mat('#e03131', rough=0.3), pl, seg=10)
                elif k == 'pumpkin':
                    L.sphere(1, (0, 0, 0.25), L.mat('#fd7e14', rough=0.5), pl, seg=20, scale=(0.36, 0.36, 0.26))
                    L.cyl(0.04, 0.15, (0, 0, 0.55), '#5c3d2e', parent=pl)
                else:
                    L.cyl(0.05, 1.0, (0, 0, 0.5), '#2f9e44', parent=pl, seg=8)
                    L.sphere(1, (0.08, 0, 0.75), L.mat('#ffd43b', rough=0.5), pl, seg=12, scale=(0.1, 0.1, 0.22))
                L.pop(pl, 0.5 + i * 0.4 + (r_ * 3 + c_) * 0.06, 0.4)
    for i in range(14):
        a = 2 * PI * i / 14
        L.box((0.12, 0.12, 0.8), (6 * math.cos(a), 1.6 + 4.5 * math.sin(a), 0.4), '#c08457', bevel=0.03)
    farmer = L.milbil('#ffc9de', '#d6336c', 1.6, (2.4, -1.55, 0), hat='straw', arms='up')
    L.bob(farmer, 0.15, 0.3, base=0.0)
    L.house((-5.5, 6.5, 0), 2.2, wall='#fff3bf', roof='#e8590c')
    for x in (-8, 7, 9):
        L.tree((x, 5 + rnd.uniform(-1, 2), 0), rnd.uniform(2, 3))
    _pop_text('+10 coins', (1.0, -1.6, 2.6), 0.9, out=3.3, size=0.5, color='#ffe066')
    # the market
    M = (60, 0, 0)
    L.box((16, 4, 0.06), (M[0], 1.0, 0.03), L.mat('#dee2e6', rough=0.8), bevel=0)
    stalls = [(-3.2, '#4dabf7', 'Bramble', '$5'), (0.0, '#e64980', "Greta's", '$3'), (3.2, '#fab005', 'Thistle', '$4')]
    for x, col, name, price in stalls:
        st = _stall((M[0] + x, 1.0, 0), col, name)
        for k in range(3):
            _carrot((-0.6 + k * 0.6, 0.1, 0.95), 0.9, st, rot=(0, 1.3, 0.2 * k))
        tag = _label(price, (M[0] + x, 0.2, 3.25), size=0.45, plate='#2f9e44' if name == "Greta's" else '#e03131', fnt='bungee')
        L.pop(tag, 3.7 + 0.2 * abs(x), 0.3)
        keeper = L.milbil('#ffffff' if name != "Greta's" else '#ffc9de', col, 1.1, (M[0] + x, 1.9, 0), arms='down')
        if name == "Greta's":
            L.bob(keeper, 0.2, 0.35, base=0.0)
    for i in range(3):
        sh = L.milbil(rnd.choice(['#e6fcf5', '#fff3bf', '#e5dbff']), rnd.choice(['#0ca678', '#f08c00', '#7048e8']), 1.0, arms='down')
        x0 = M[0] + (-6 if i % 2 else 6) + i * 0.5
        _walk(sh, lambda t, x0=x0, i=i: (x0 + (M[0] - 0.3 + i * 0.5 - x0) * _ease((t - 3.6 - i * 0.2) / 1.6), -1.2 - i * 0.35, 0),
              3.4, 6.5, hop=0.06)
    _pop_text('Ka-ching!', (M[0] + 1.6, -1.0, 3.75), 5.3, out=6.45, size=0.55, color='#ffe066')
    for i in range(5):
        c = L.coin((M[0] - 0.8 + i * 0.4, -0.7, 1.75), 0.22)
        L.spin(c, 0.18, axis=2, base=i)
        L.pop(c, 5.3 + i * 0.08, 0.2)
    # greenhouse full of exotic fruit
    G = (120, 0, 0)
    L.plane((80, 80), (G[0], 0, 0), L.mat('#94d82d', rough=0.95))
    for x in (-7.5, 6.5, 8.5):
        L.tree((G[0] + x, 5 + rnd.uniform(-1, 2), 0), rnd.uniform(2, 3))
    gh = L.empty((G[0], 1.0, 0))
    glass = L.mat('#a5d8ff', rough=0.05, alpha=0.12, spec=0.5)
    frame = L.mat('#ffffff', rough=0.4)
    L.box((5, 3.5, 2.2), (0, 0, 1.1), glass, bevel=0.0, parent=gh)
    for x in (-2.5, -1.25, 0, 1.25, 2.5):
        L.box((0.08, 3.6, 0.08), (x, 0, 2.2), frame, bevel=0, parent=gh)
        L.box((0.08, 0.08, 2.2), (x, -1.75, 1.1), frame, bevel=0, parent=gh)
    L.box((5.1, 0.08, 0.08), (0, -1.75, 2.2), frame, bevel=0, parent=gh)
    for sy in (-1, 1):
        L.box((5.1, 2.0, 0.05), (0, sy * 0.85, 2.7), glass, bevel=0, rot=(-sy * 0.5, 0, 0), parent=gh)
    L.box((5.1, 0.1, 0.1), (0, 0, 3.2), frame, bevel=0, parent=gh)
    L.pop(gh, 6.6, 0.45)
    fruits = []
    for i in range(5):
        f = L.empty((G[0] - 1.8 + i * 0.9, -0.3, 0.6))
        k = i % 3
        if k == 0:  # pineapple
            L.sphere(1, (0, 0, 0.35), L.mat('#fab005', rough=0.6), f, seg=16, scale=(0.25, 0.25, 0.35))
            for a in (-0.4, 0, 0.4):
                L.cone(0.07, 0.35, (0.1 * math.sin(a), 0, 0.8), L.mat('#2f9e44', rough=0.6), (0, a, 0), f, seg=6)
        elif k == 1:  # dragon fruit
            L.sphere(1, (0, 0, 0.3), L.mat('#e64980', rough=0.4), f, seg=16, scale=(0.3, 0.3, 0.32))
            for a in range(4):
                L.cone(0.06, 0.25, (0.25 * math.cos(a * 1.57), 0.25 * math.sin(a * 1.57), 0.35), L.mat('#94d82d', rough=0.5),
                       (0, 1.2, a * 1.57), f, seg=6)
        else:  # mango
            L.sphere(1, (0, 0, 0.28), L.mat('#ff922b', rough=0.4), f, seg=16, scale=(0.3, 0.22, 0.28))
            L.sphere(1, (0.1, 0, 0.2), L.mat('#e03131', rough=0.4), f, seg=12, scale=(0.18, 0.2, 0.18))
        L.pop(f, 7.4 + i * 0.2, 0.3)
        L.bob(f, 0.12, 0.2, phase=i, base=0.6)
    L.box((4.4, 1.0, 0.5), (G[0], -0.3, 0.25), L.mat('#7a4f2e', rough=1), bevel=0.05)
    gfarm = L.milbil('#ffc9de', '#d6336c', 1.4, (G[0] + 2.9, -1.0, 0), hat='straw', arms='up')
    L.bob(gfarm, 0.15, 0.3, base=0.0)
    shed = L.house((G[0] - 4.6, 1.8, 0), 1.8, wall='#c0eb75', roof='#5c940d')
    L.pop(shed, 6.9, 0.35)

    L.cam_follow(_cuts(
        (0.0, lambda u: ((9.5 * math.cos(-1.85 + u * 0.12), 1.4 + 9.5 * math.sin(-1.85 + u * 0.12), 4.8), (0, 1.0, 0.8))),
        (3.5, lambda u: ((M[0] + 0.6 - u * 0.2, -9.8 + u * 0.3, 2.5), (M[0], 0.8, 1.45))),
        (6.55, lambda u: ((G[0] + 2.0 - u * 0.4, -8.6 + u * 0.6, 3.0), (G[0] + 0.5, 0.2, 1.25))),
    ))


# ------------------------------------------------------------------ Lunchbox Simulator

@ad('milbil-lunchbox', title='Lunchbox Simulator', url='milbil-lunchbox/', icon='milbil-lunchbox', tint='#e03131', tint2='#ff8787',
    captions=[('Pack the lunchbox!', "Pack a Milbil's lunchbox!"),
              ('Shop around!', 'Shop around, for the best prices!'),
              ('Score 30 out of 30!', 'Three judges. Can you score thirty, out of thirty?')],
    end_voice="Play Lunchbox Simulator, free, in Greta's Space!",
    music=dict(bpm=118, root=63, seed=15, lead='square', swing=0.1),
    poster=2.8)
def milbil_lunchbox():
    L.sky('#ff8787', '#ffe3e3', ambient='#d9b3a6')
    L.sun((0.8, -0.2, 0.6), energy=2.8)
    rnd = random.Random(61)
    # the table and the open lunchbox
    L.plane((80, 60), (0, 0, -1.0), L.mat('#ffe8d6', rough=0.9))
    L.box((12, 7, 0.4), (0, 1.0, -0.2), L.mat('#e9c46a', rough=0.6), bevel=0.08)
    red = L.mat('#e03131', rough=0.35)
    W_, D_, H_ = 4.0, 2.6, 0.7
    L.box((W_, D_, 0.12), (0, 0.6, 0.06), red, bevel=0.05)
    L.box((W_, 0.12, H_), (0, 0.6 - D_ / 2, H_ / 2), red, bevel=0.04)
    L.box((W_, 0.12, H_), (0, 0.6 + D_ / 2, H_ / 2), red, bevel=0.04)
    for sx in (-1, 1):
        L.box((0.12, D_, H_), (sx * W_ / 2, 0.6, H_ / 2), red, bevel=0.04)
    inner = L.mat('#fff5f5', rough=0.5)
    L.box((W_ - 0.2, D_ - 0.2, 0.05), (0, 0.6, 0.13), inner, bevel=0.0)
    L.box((0.08, D_ - 0.2, H_ * 0.8), (-0.4, 0.6, H_ * 0.4), inner, bevel=0.02)
    L.box((W_ / 2 + 0.3, 0.08, H_ * 0.8), (0.85, 0.6, H_ * 0.4), inner, bevel=0.02)
    lid = L.empty((0, 0.6 + D_ / 2, H_))
    L.box((W_, D_, 0.18), (0, -D_ / 2, 0.09), red, bevel=0.06, parent=lid)
    L.box((1.2, 0.3, 0.2), (0, -D_ / 2, 0.26), L.mat('#ffd43b', rough=0.3), bevel=0.08, parent=lid)
    L.key(lid, 0.0, rot=(-1.95, 0, 0))
    L.key(lid, 2.9, rot=(-1.95, 0, 0))
    L.key(lid, 3.3, rot=(0, 0, 0))
    # the note
    note = L.empty((0.0, -1.25, -0.02), rot=(PI, 0, 0.06), parent=lid)
    L.box((1.9, 1.15, 0.03), (0, 0, 0.0), L.mat('#fff9db', rough=0.8), bevel=0.01, parent=note)
    L.text('Please pack:\nan apple!', 0.27, (0, 0, 0.03), L.toon('#1c7ed6', 1.0), rot=(0, 0, 0), extrude=0.0, parent=note)
    # food drops in, one per compartment
    drops = [(_sandwich, (-1.2, 0.6, 0.15), 0.4, {}), (_apple, (0.9, 1.25, 0.15), 1.0, {}),
             (_juice, (1.55, -0.05, 0.15), 1.5, {'color': '#ff922b'}), (_carrot, (0.4, -0.05, 0.25), 1.9, {})]
    for mk, land, t0, kw in drops:
        h = L.empty(land)
        if mk is _carrot:
            for k in range(3):
                _carrot((k * 0.25 - 0.25, 0, 0), 0.9, h, rot=(0, PI / 2, 0.1 * k))
        elif mk is _sandwich:
            mk((0, 0, 0), 1.3, h)
        else:
            mk((0, 0, 0), 1.2, h, **kw)
        _drop(h, t0, land, h=3.5, dur=0.4)
    # three shops, three prices for an apple
    S = (60, 0, 0)
    L.plane((60, 40), (S[0], 4, 0), L.mat('#d3f9d8', rough=0.9))
    L.box((14, 2.4, 0.05), (S[0], -1.6, 0.03), L.mat('#dee2e6', rough=0.8), bevel=0)
    shops = [(-4.0, "Bill's", '#fab005', '$1', True), (0.0, "Billy's", '#4dabf7', '$2', False), (4.0, 'Lebelibs', '#9775fa', '$3', False)]
    walls = {"Bill's": '#ffe8cc', "Billy's": '#d0ebff', 'Lebelibs': '#e5dbff'}
    for x, name, col, price, best in shops:
        x *= 0.88
        L.house((S[0] + x, 1.8, 0), 2.5, wall=walls[name], roof=col)
        _label(name, (S[0] + x, 0.3, 3.55), size=0.4, plate=col, fnt='chewy')
        stand = L.empty((S[0] + x, -0.9, 0))
        L.box((1.4, 0.8, 0.75), (0, 0, 0.375), L.mat('#c98034', rough=0.6), bevel=0.04, parent=stand)
        _apple((0, 0, 0.75), 1.0, stand)
        tag = _label(price, (S[0] + x, -1.4, 2.25), size=0.5, plate='#ffffff', color=L.INK, fnt='bungee')
        L.pop(tag, 3.7 + (x + 4) * 0.08, 0.3)
        L.wobble(tag, 0.08, 0.2, axis=1, phase=x)
        if best:
            b = _label('BEST', (S[0] + x + 0.95, -1.6, 1.75), size=0.3, plate='#2f9e44', fnt='bungee')
            L.pop(b, 4.6, 0.3)
            L.wobble(b, 0.15, 0.25, axis=1)
    shopper = L.milbil('#ffffff', '#e03131', 1.4, arms='down')
    _walk(shopper, lambda t: (S[0] + 5.5 - 8.9 * _ease((t - 3.6) / 1.8), -2.2, 0), 3.5, 6.5, hop=0.07)
    _pop_text('Ka-ching!', (S[0] - 2.0, -2.0, 1.9), 5.6, out=6.45, size=0.5, color='#ffe066')
    # the judges
    J = (120, 0, 0)
    L.plane((60, 40), (J[0], 4, 0), L.mat('#ffc9c9', rough=0.9))
    L.plane((30, 10), (J[0], 4.0, 4), L.mat('#f783ac', rough=0.9), rot=(PI / 2, 0, 0))
    for k in range(7):
        L.disc(0.5, (J[0] - 6 + k * 2, 3.95, 3.4 + (k % 2) * 1.1), L.mat('#faa2c1', rough=0.9), rot=(PI / 2, 0, 0))
    L.box((9, 1.2, 1.1), (J[0], 0, 0.55), L.mat('#ffffff', rough=0.5), bevel=0.06)
    L.box((9.1, 1.25, 0.1), (J[0], 0, 1.08), L.mat('#e03131', rough=0.4), bevel=0.02)
    box2 = L.empty((J[0] - 1.5, -0.1, 1.13))
    L.box((1.3, 0.85, 0.4), (0, 0, 0.2), red, bevel=0.05, parent=box2)
    L.box((0.5, 0.15, 0.12), (0, 0, 0.45), L.mat('#ffd43b', rough=0.3), bevel=0.04, parent=box2)
    judges = [(-3.0, 'Munch', '#fff3bf', '#f08c00'), (0.0, 'Nurse Pip', '#ffffff', '#1c7ed6'), (3.0, 'Tidy', '#e6fcf5', '#0ca678')]
    for i, (x, name, col, line) in enumerate(judges):
        m = L.milbil(col, line, 2.2, (J[0] + x, 0.85, 0.0), arms='up')
        if name == 'Nurse Pip':
            L.box((0.5, 0.36, 0.24), (0, 0, 2.32), '#ffffff', bevel=0.05, parent=m)
            L.box((0.22, 0.05, 0.07), (0, -0.19, 2.33), '#e03131', bevel=0, parent=m)
            L.box((0.07, 0.05, 0.2), (0, -0.19, 2.33), '#e03131', bevel=0, parent=m)
        _label(name, (J[0] + x, -0.68, 0.72), size=0.28, plate='#fff9db', color=L.INK)
        card = L.empty((J[0] + x + 0.8, 0.2, 2.85), rot=UP)
        L.pill(1.1, 1.1, (0, 0, 0), L.toon('#ffffff', 0.9), card, 0.06, r=0.15)
        L.text('10', 0.6, (0, 0, 0.05), L.toon('#e03131', 1.0), 'bungee', extrude=0.04, rot=(0, 0, 0), parent=card)
        L.pop(card, 6.8 + i * 0.45, 0.3, spin=0.5)
    big = _pop_text('30/30', (J[0], -1.8, 3.65), 8.3, size=1.1, color='#ffe066', fnt='bungee')
    _confetti((J[0], -1.0, 0.0), 8.2, SCENE_END, n=70, spread=5.0, h=6.0, rnd=rnd)

    L.cam_follow(_cuts(
        (0.0, lambda u: ((0.4 + u * 0.15, -6.3 + u * 0.2, 4.6 - u * 0.2), (0.0, 0.7, 0.55))),
        (3.5, lambda u: ((S[0] + 1.4 - u * 0.5, -11.0 + u * 0.3, 2.6), (S[0], 0, 1.75))),
        (6.55, lambda u: ((J[0] + 0.3, -11.0 + u * 0.4, 2.5), (J[0], 0, 1.9))),
    ))
