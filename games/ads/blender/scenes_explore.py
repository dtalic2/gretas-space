"""Ads for the build-and-explore games: Alien, High Water and Meadowvale."""
import math
import random

import adlib as L
from adlib import ad, F, SCENE_END


def fmod_(a, b):
    return math.fmod(a, b)


# ------------------------------------------------------------------ Alien

def rocket(loc=(0, 0, 0), s=1.0, body='#f1f3f5', trim='#e8590c', parent=None):
    r = L.empty(loc, parent, name='Rocket')
    L.cyl(0.45 * s, 2.0 * s, (0, 0, 1.4 * s), L.mat(body, rough=0.3, metal=0.2), parent=r)
    L.cone(0.45 * s, 0.9 * s, (0, 0, 2.85 * s), L.mat(trim, rough=0.35), parent=r)
    L.cyl(0.46 * s, 0.25 * s, (0, 0, 0.55 * s), L.mat(trim, rough=0.35), parent=r)
    L.sphere(0.2 * s, (0, -0.42 * s, 1.9 * s), L.mat('#74c0fc', rough=0.1, emit=0.4), r, scale=(0.2 * s, 0.06 * s, 0.2 * s))
    for a in range(3):
        ang = a * 2 * math.pi / 3
        L.box((0.08 * s, 0.6 * s, 0.7 * s), (0.5 * s * math.cos(ang), 0.5 * s * math.sin(ang), 0.55 * s), trim,
              bevel=0.02, rot=(0, 0, ang + math.pi / 2), parent=r)
    flame = L.empty((0, 0, 0), r, name='Flame')
    L.cone(0.32 * s, 0.9 * s, (0, 0, 0.0), L.glow('#ffa94d', 5), (math.pi, 0, 0), flame)
    L.cone(0.18 * s, 0.6 * s, (0, 0, 0.05), L.glow('#fff3bf', 6), (math.pi, 0, 0), flame)
    return r, flame


def astronaut(loc=(0, 0, 0), s=1.0, parent=None, suit='#ffffff'):
    r = L.empty(loc, parent, name='Astro')
    L.box((0.5 * s, 0.35 * s, 0.6 * s), (0, 0, 0.75 * s), L.mat(suit, rough=0.5), bevel=0.12 * s, parent=r)
    L.sphere(0.32 * s, (0, 0, 1.3 * s), L.mat(suit, rough=0.4), r)
    L.sphere(0.24 * s, (0, -0.15 * s, 1.32 * s), L.mat('#ffc947', rough=0.15, emit=0.6), r,
             scale=(0.24 * s, 0.14 * s, 0.18 * s))
    L.box((0.4 * s, 0.2 * s, 0.45 * s), (0, 0.25 * s, 0.85 * s), '#adb5bd', bevel=0.06 * s, parent=r)
    for sx in (-1, 1):
        L.cyl(0.1 * s, 0.45 * s, (sx * 0.13 * s, 0, 0.25 * s), L.mat(suit, rough=0.5), parent=r)
        L.cyl(0.08 * s, 0.4 * s, (sx * 0.32 * s, 0, 0.75 * s), L.mat(suit, rough=0.5), (0, sx * 0.4, 0), r)
    return r


@ad('alien-3d', title='Alien', url='alien-3d/', icon='alien-3d', tint='#4c2a9e', tint2='#7048e8',
    captions=[('Blast off!', 'Blast off, into space!'),
              ('Land on planets!', 'Land your astronauts, on planets and asteroids!'),
              ('Mine the elements!', 'And mine the whole periodic table!')],
    end_voice="Play Alien, free, in Greta's Space!",
    music=dict(bpm=110, root=57, minor=True, seed=2, lead='saw'),
    bloom=dict(threshold=0.8, strength=0.7, size=0.7), poster=4.6)
def alien():
    L.sky('#05061a', '#1a1450', ambient='#3b3a6a', strength=0.8)
    L.sun((0.9, -0.2, 0.4), energy=4.0, color='#fff4e0')
    rnd = random.Random(4)
    # stars on a big dome
    sm = L.glow('#ffffff', 3)
    for i in range(420):
        th = rnd.uniform(0, 2 * math.pi)
        ph = rnd.uniform(0.02, 0.7)
        R = 300
        L.sphere(rnd.uniform(0.6, 1.5), (R * math.cos(th) * math.cos(ph), R * math.sin(th) * math.cos(ph), R * math.sin(ph) - 40), sm, seg=8)
    # launch pad on a moon-ish rock
    L.disc(60, (0, 0, 0), L.mat('#495057', rough=0.95))
    L.cyl(2.2, 0.3, (0, 0, 0.15), L.mat('#868e96', rough=0.6))
    for i in range(10):
        a = rnd.uniform(0, 2 * math.pi)
        d = rnd.uniform(5, 30)
        L.sphere(rnd.uniform(0.6, 2.0), (d * math.cos(a), d * math.sin(a), -0.3), L.mat('#5c636a', rough=1), seg=12,
                 scale=(rnd.uniform(1, 2.2), rnd.uniform(1, 2.2), rnd.uniform(0.4, 0.9)))
    rk, flame = rocket((0, 0, 0.3), 1.0)
    L.bake(rk, lambda t: {'loc': (0, 0, 0.3 + (max(0, t - 0.8) ** 2) * 3.0)}, 0, 3.6)
    L.pop(flame, 0.6, 0.3, 1.0)
    L.wobble(flame, 0.06, 1.3, axis=0)
    # smoke puffs
    for i in range(12):
        p = L.sphere(0.6, (rnd.uniform(-1.6, 1.6), rnd.uniform(-1.6, 1.6), 0.6), L.mat('#dee2e6', rough=1), seg=12)
        L.pop(p, 0.7 + i * 0.06, 0.6, rnd.uniform(0.7, 1.3))
    # big ringed planet + its surface for landing
    P = (-34, 150, 30)
    L.sphere(30, (-60, 800, 48), L.mat('#9775fa', rough=0.8), seg=48)
    L.torus(46, 2.0, (-60, 800, 48), L.mat('#e5dbff', rough=0.6, emit=0.3), (1.3, -0.25, 0))
    L.sphere(22, P, L.mat('#f08c5a', rough=0.8), seg=48)
    L.torus(34, 1.6, P, L.mat('#f1e2bd', rough=0.6, emit=0.2), (1.25, 0.2, 0))
    L.sphere(5, (-40, 90, 45), L.mat('#74c0fc', rough=0.7), seg=32)
    # landing site: a red rocky surface far away
    S = (0, 600, 0)
    L.disc(80, S, L.mat('#c0573a', rough=0.95))
    for i in range(14):
        a = rnd.uniform(0, 2 * math.pi)
        d = rnd.uniform(4, 30)
        L.sphere(rnd.uniform(0.5, 1.8), (S[0] + d * math.cos(a), S[1] + d * math.sin(a), -0.2), L.mat('#a9442c', rough=1),
                 seg=12, scale=(rnd.uniform(1, 2), rnd.uniform(1, 2), rnd.uniform(0.4, 0.8)))
    lr, lflame = rocket((S[0], S[1] + 2, 0), 0.9)
    L.bake(lr, lambda t: {'loc': (S[0], S[1] + 2, max(0.0, (4.6 - t) * 4.0))}, 3.4, 6.5)
    L.key(lflame, 4.6, scale=1.0)
    L.key(lflame, 4.8, scale=0.0001)
    for i, x in enumerate((-1.6, 1.4, 2.6)):
        a = astronaut((S[0] + x, S[1] - 1.0 - i * 0.6, 0), 0.9)
        L.pop(a, 5.0 + i * 0.25, 0.3, 1.0)
        L.bob(a, 0.12, 0.35, phase=i)
        # flags
    flag = L.empty((S[0] - 3.2, S[1] + 0.5, 0))
    L.cyl(0.04, 2.2, (0, 0, 1.1), '#dee2e6', parent=flag)
    L.box((0.9, 0.04, 0.55), (0.45, 0, 1.9), '#40c057', bevel=0.02, parent=flag)
    L.pop(flag, 5.6, 0.3)
    # element tiles rising out of a mine
    els = [('Fe', '#ff8787'), ('Au', '#ffd43b'), ('C', '#69db7c'), ('Si', '#74c0fc'), ('Cu', '#ffa94d'), ('He', '#da77f2')]
    for i, (sym, col) in enumerate(els):
        tile = L.empty((S[0] - 2.5 + i, S[1] - 2.5, 0.5))
        L.box((0.8, 0.15, 0.8), (0, 0, 0), L.mat(col, rough=0.4, emit=0.4), bevel=0.08, parent=tile)
        L.text(sym, 0.42, (0, -0.1, -0.03), L.toon('#2b2140', 1.0), parent=tile, extrude=0.08)
        t0 = 6.6 + i * 0.25
        L.bake(tile, lambda t, i=i, t0=t0: {'loc': (S[0] - 3.0 + i * 1.2, S[1] - 3.2,
                                                     0.3 + max(0, min(1, (t - t0) / 0.5)) * 2.4 + 0.15 * math.sin(t * 3 + i))},
               t0 - 0.05, SCENE_END)
        L.pop(tile, t0, 0.3)
    L.cyl(0.9, 0.3, (S[0], S[1] - 3.2, 0.1), L.mat('#343a40', rough=1))

    def cam(t):
        if t < 3.4:
            z = 0.3 + (max(0, t - 0.8) ** 2) * 3.0
            return ((6 + t * 0.5, -9, 2.5 + z * 0.55), (0, 0, 1.5 + z * 0.9))
        if t < 6.5:
            u = t - 3.4
            return ((S[0] + 7 - u * 0.5, S[1] - 9, 3.0), (S[0], S[1], 1.6))
        u = t - 6.5
        return ((S[0] + 2 - u * 0.3, S[1] - 9.5, 2.6), (S[0], S[1] - 3, 2.0))
    L.cam_follow(cam)


# ------------------------------------------------------------------ High Water

@ad('flood-survival-3d', title='High Water', url='flood-survival-3d/', icon='flood-survival-3d',
    tint='#1c4e80', tint2='#3b82c4',
    captions=[('The water is rising!', 'Ten days of rain. The water is rising!'),
              ('Build your way up!', 'Build your way up, higher and higher!'),
              ('Survive the surge!', 'Can you survive the surge?')],
    end_voice="Play High Water, free, in Greta's Space!",
    music=dict(bpm=104, root=55, minor=True, seed=1, lead='tri'),
    poster=4.8)
def high_water():
    L.sky('#5b6b7c', '#a3b1bf', ambient='#8a99a8', strength=1.0)
    L.sun((0.9, 0.3, 0.5), energy=2.2, color='#e9eef5')
    rnd = random.Random(9)
    # valley: hills either side, a ridge in the middle with a little house on it
    L.disc(80, (0, 0, -3), L.mat('#4b7f52', rough=0.95))
    for x, y, r, h in [(-18, 10, 12, 5), (20, 14, 14, 6), (0, 30, 20, 9), (-30, -5, 10, 4), (30, -8, 10, 4)]:
        L.sphere(1, (x, y, -1.5), L.mat('#5b8c5a', rough=0.95), seg=24, scale=(r, r * 0.8, h))
    L.sphere(1, (0, 0, -2.2), L.mat('#6a994e', rough=0.95), seg=32, scale=(6, 5, 3.2))
    for i in range(10):
        a = rnd.uniform(0, 2 * math.pi)
        d = rnd.uniform(10, 26)
        L.tree((d * math.cos(a), d * math.sin(a) + 8, rnd.uniform(-0.5, 1.5)), rnd.uniform(2, 3), leaf='#2f6b3a', kind='pine')
    # the tower you build, floor by floor
    T = L.empty((0, 0, 0.9))
    wood = L.mat('#b07a48', rough=0.8)
    for k in range(5):
        z = k * 1.2
        lvl = L.empty((0, 0, z), T)
        for sx in (-1, 1):
            for sy in (-1, 1):
                L.box((0.18, 0.18, 1.2), (sx * 1.1, sy * 1.1, 0.6), wood, bevel=0.03, parent=lvl)
        L.box((2.6, 2.6, 0.16), (0, 0, 1.2), L.mat('#c9925a', rough=0.8), bevel=0.04, parent=lvl)
        L.pop(lvl, 3.6 + k * 0.55, 0.35, 1.0)
    # the hut on top rises with the tower
    hut = L.house((0, 0, 0), 1.6, wall='#d9b88f', roof='#5c3d2e')
    L.bake(hut, lambda t: {'loc': (0, 0, 0.9 + 1.2 * max(0, min(5, (t - 3.9) / 0.55 + 1)))}, 0, SCENE_END)
    mil = L.milbil(body='#ffffff', line='#3b82c4', height=0.8, arms='up')
    L.bake(mil, lambda t: {'loc': (0.85, -0.85, 0.9 + 1.2 * max(0, min(5, (t - 3.9) / 0.55 + 1)))}, 0, SCENE_END)
    # rain
    rain = L.glow('#c5d3ea', 0.9)
    for i in range(160):
        x, y = rnd.uniform(-14, 14), rnd.uniform(-10, 14)
        d = L.box((0.03, 0.03, 0.6), (x, y, 0), rain, bevel=0)
        ph = rnd.uniform(0, 12)
        L.drive(d, 'location', 2, '12-fmod(frame*0.6+%f,14)' % ph)
    # water rises
    water = L.plane((200, 200), (0, 0, -1.5), L.mat('#3b6e8f', rough=0.08, spec=0.6))
    L.bake(water, lambda t: {'loc': (0, 0, -1.2 + 6.8 * (t / SCENE_END) ** 1.3)}, 0, SCENE_END)
    # floating junk
    for i in range(8):
        j = L.box((rnd.uniform(0.4, 1.2), rnd.uniform(0.3, 0.8), 0.2), (0, 0, 0), rnd.choice(['#8d6e63', '#a1887f', '#e9c46a']), bevel=0.04)
        x0, y0 = rnd.uniform(-9, 9), rnd.uniform(-7, 6)
        L.bake(j, lambda t, x0=x0, y0=y0, i=i: {'loc': (x0 + 0.3 * t, y0, -1.1 + 6.8 * (t / SCENE_END) ** 1.3 + 0.08 * math.sin(t * 2 + i)),
                                                 'rot': (0.1 * math.sin(t + i), 0.1 * math.cos(t * 1.3 + i), 0.2 * t + i)}, rot=True)
    # day counter board
    # day counter in the corner of the screen
    for k, (d0, d1) in enumerate([(0.0, 3.3), (3.3, 6.5), (6.5, SCENE_END)]):
        sign = L.empty((-6.0, 3.5, 0), L.Ctx.hud)
        L.pill(2.6, 1.0, (0, 0, 0), L.toon('#fff3bf', 0.8), sign)
        L.pill(2.8, 1.2, (0.06, -0.08, -0.06), L.toon(L.INK, 1.0), sign)
        L.text('Day %d' % (1, 5, 10)[k], 0.62, (0, 0, 0.12), L.toon('#1c4e80', 1.0), parent=sign, extrude=0.06, rot=(0, 0, 0))
        L.hud_obj(sign)
        L.pop(sign, max(0.05, d0), 0.25, 1.0, out=d1 - 0.2)

    def hut_z(t):
        return 0.9 + 1.2 * max(0, min(5, (t - 3.9) / 0.55 + 1))

    def cam(t):
        a = -1.9 + t * 0.07
        r = 13.5 - t * 0.2
        hz = hut_z(t)
        return ((r * math.cos(a), r * math.sin(a), hz + 2.8), (0, 0, hz - 0.2))
    L.cam_follow(cam)


# ------------------------------------------------------------------ Meadowvale

@ad('meadowvale-3d', title='Meadowvale', url='meadowvale-3d/', icon='meadowvale-3d', tint='#2b8a3e', tint2='#8ce99a',
    captions=[('Sow and harvest!', 'Sow your fields, and harvest the wheat!'),
              ('Bake and sell!', 'Bake it into bread, and sell it!'),
              ('Build a township!', 'Then build a whole township!')],
    end_voice="Play Meadowvale, free, in Greta's Space!",
    music=dict(bpm=112, root=65, seed=4, lead='tri'),
    poster=8.0)
def meadowvale():
    L.sky('#6cc0f5', '#e7f5ff')
    L.sun((0.8, 0.15, 0.7), energy=3.5)
    rnd = random.Random(2)
    # headland above the water
    L.plane((400, 400), (0, 0, -1.2), L.mat('#4dabf7', rough=0.15, spec=0.6))
    L.cyl(22, 3, (0, 4, -0.5), L.mat('#8fbf5a', rough=0.95), seg=64)
    L.cyl(22.3, 2.4, (0, 4, -0.9), L.mat('#c9a37a', rough=0.95), seg=64)
    # five ploughed squares, then wheat
    plots = [(-6, -4), (-3, -4), (0, -4), (3, -4), (6, -4)]
    for i, (x, y) in enumerate(plots):
        L.box((2.6, 2.6, 0.2), (x, y, 1.05), L.mat('#7a4f2e', rough=1), bevel=0.05)
        for r_ in range(3):
            L.box((2.4, 0.18, 0.08), (x, y - 0.8 + r_ * 0.8, 1.17), L.mat('#5c3a20', rough=1), bevel=0.02)
        field = L.empty((x, y, 1.15))
        wm = L.mat('#e0b33a', rough=0.7)
        em = L.mat('#f6d365', rough=0.6)
        for gx in range(5):
            for gy in range(5):
                L.cyl(0.035, 0.8, (-1.0 + gx * 0.5, -1.0 + gy * 0.5, 0.4), wm, parent=field, seg=6)
                L.sphere(0.1, (-1.0 + gx * 0.5, -1.0 + gy * 0.5, 0.85), em, field, seg=8, scale=(0.08, 0.08, 0.2))
        L.key(field, 0.0, scale=(1, 1, 0.01))
        L.key(field, 0.4 + i * 0.25, scale=(1, 1, 0.01))
        L.key(field, 1.6 + i * 0.25, scale=(1, 1, 1))
        # harvested at ~2.8 s
        L.key(field, 2.7 + i * 0.12, scale=(1, 1, 1))
        L.key(field, 3.0 + i * 0.12, scale=(1, 1, 0.01))
        # sacks pop out
        sack = L.empty((x, y - 1.8, 1.5))
        L.sphere(0.4, (0, 0, 0), L.mat('#e9d8a6', rough=0.9), sack, seg=16, scale=(0.35, 0.3, 0.42))
        L.pop(sack, 3.0 + i * 0.12, 0.3, 1.0)
    # bakery with bread
    bak = L.house((-4, 4, 1.0), 3.0, wall='#ffe8cc', roof='#e8590c')
    L.box((0.5, 0.5, 1.4), (0.8, 0.6, 3.6), '#a0522d', bevel=0.04, parent=bak)
    L.box((2.4, 0.15, 0.6), (0, -1.45, 2.65), L.mat('#fff3bf', emit=0.3), bevel=0.08, parent=bak)
    L.text('BAKERY', 0.4, (0, -1.56, 2.65), L.toon('#c2410c', 1.0), parent=bak, extrude=0.05)
    L.pop(bak, 3.5, 0.4)
    for i in range(6):
        puff = L.sphere(0.3, (-3.2, 4.6, 5.0), L.mat('#f1f3f5', rough=1), seg=12)
        L.bake(puff, lambda t, i=i: {'loc': (-3.2 + 0.3 * math.sin(t + i), 4.6, 4.8 + fmod_(t * 0.8 + i * 0.5, 3.0)),
                                       'scale': 0.0001 if t < 3.9 else 0.25 + 0.15 * fmod_(t * 0.8 + i * 0.5, 3.0)},
               3.5, SCENE_END, scale=True)
    for i in range(4):
        bread = L.empty((-5.2 + i * 0.8, 1.9, 1.6))
        L.sphere(0.3, (0, 0, 0), L.mat('#d9902f', rough=0.6), bread, seg=16, scale=(0.35, 0.22, 0.2))
        L.pop(bread, 4.2 + i * 0.2, 0.3, 1.0)
    for i in range(6):
        c = L.coin((2.5 + i * 0.5, 1.5, 2.0), 0.25)
        L.spin(c, 0.15, axis=2, base=i)
        L.pop(c, 5.2 + i * 0.1, 0.25)
    # township pops up
    spots = [(4, 4, '#fff3e0', '#c92a2a'), (7, 6, '#e7f5ff', '#1971c2'), (1, 8, '#fff9db', '#2f9e44'),
             (-7, 9, '#f3f0ff', '#7048e8'), (9, 10, '#fff0f6', '#d6336c'), (-2, 12, '#e6fcf5', '#0c8599')]
    for i, (x, y, w, r) in enumerate(spots):
        h = L.house((x, y, 1.0), rnd.uniform(1.8, 2.4), wall=w, roof=r)
        L.pop(h, 6.6 + i * 0.22, 0.35)
    # cinema
    cin = L.empty((4, 12, 1.0))
    L.box((4, 2.5, 2.4), (0, 0, 1.2), '#5f3dc4', bevel=0.1, parent=cin)
    L.box((3.4, 0.2, 0.7), (0, -1.3, 2.0), L.mat('#ffd43b', emit=1.0), bevel=0.06, parent=cin)
    L.text('CINEMA', 0.45, (0, -1.45, 2.0), L.toon('#c92a2a', 1.0), parent=cin, extrude=0.05)
    L.pop(cin, 7.8, 0.4)
    for i in range(8):
        a = rnd.uniform(0, 2 * math.pi)
        d = rnd.uniform(13, 19)
        L.tree((d * math.cos(a), 4 + d * math.sin(a) * 0.6, 1.0), rnd.uniform(1.5, 2.5))
    # townsfolk walking about
    for i in range(5):
        m = L.milbil(body=rnd.choice(['#ffffff', '#fff3bf', '#e5dbff']), line=rnd.choice(['#7048e8', '#e8590c', '#1c7ed6']),
                     height=0.9, arms='down')
        x0 = rnd.uniform(-6, 6)
        L.bake(m, lambda t, x0=x0, i=i: {'loc': (x0 + 1.2 * math.sin(t * 0.6 + i), 6.5 + i * 0.6, 1.0 + 0.06 * abs(math.sin(t * 6 + i))),
                                         'rot': (0, 0, (1 if math.cos(t * 0.6 + i) > 0 else -1) * math.pi / 2)}, rot=True)
        L.pop(m, 6.8 + i * 0.15, 0.3)

    def cam(t):
        if t < 3.5:
            return ((-3 + t * 1.6, -10.5, 4.2), (-1 + t * 1.2, -3, 1.4))
        if t < 6.5:
            u = t - 3.5
            return ((-1 - u * 0.4, -9, 5.0), (-3, 2, 1.8))
        u = t - 6.5
        return ((14 - u * 1.2, -14 + u * 0.5, 11 - u * 0.3), (1, 6, 1.5))
    L.cam_follow(cam)
