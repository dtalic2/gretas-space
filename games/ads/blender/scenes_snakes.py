"""Ads for the snake games: Snake Clash, Milbil Clash and Snake."""
import math
import random

import adlib as L
from adlib import ad, F, SCENE_END


def lift(p, h):
    return (p[0], p[1], p[2] + h)


def bead_snake(path, n=14, r=0.35, taper=0.45, lag=0.07, colors=('#6fe08f', '#23964a'), glow_s=0.0,
               t0=0.0, t1=SCENE_END, eye_scale=1.0, hide_from=None):
    """A snake made of beads. path(t) is where the head is at time t; every bead
    follows the same path a little later. hide_from: {bead_index: time} pops
    beads away (bitten off)."""
    beads = []
    for i in range(1, n):
        k = 1 - taper * i / (n - 1)
        c = colors[i % len(colors)]
        m = L.glow(c, glow_s) if glow_s else L.mat(c, rough=0.35)
        holder = L.empty(name='Bead')
        L.bake(holder, lambda t, i=i, k=k: {'loc': lift(path(t - i * lag), r * k)}, t0, t1)
        b = L.sphere(r * k, (0, 0, 0), m, holder, seg=20)
        if hide_from and i in hide_from:
            L.pop(b, 0.0, 0.01, r * k, out=hide_from[i], out_dur=0.2)
        beads.append(b)
    head = L.empty(name='Head')
    L.bake(head, lambda t: {'loc': lift(path(t), r * 1.1), 'rot': (0, 0, L.path_dir(path, t) - math.pi / 2)},
           t0, t1, rot=True)
    hm = L.glow(colors[0], glow_s) if glow_s else L.mat(colors[0], rough=0.3)
    L.sphere(r * 1.2, (0, 0, 0), hm, head, seg=28, scale=(r * 1.2, r * 1.3, r * 1.05))
    e = r * eye_scale
    for sx in (-1, 1):
        L.sphere(0.3 * e, (sx * 0.5 * r, 0.75 * r, 0.45 * r), L.mat('#ffffff', rough=0.2), head, seg=16)
        L.sphere(0.16 * e, (sx * 0.52 * r, 0.98 * r, 0.5 * r), L.mat('#14161c', rough=0.2), head, seg=12)
    return head, beads


def grid_floor(size=40, step=1.0, color='#1f2a44', strength=1.2, base='#06060c'):
    L.plane((size * 2, size * 2), (0, 0, 0), L.mat(base, rough=0.6))
    m = L.glow(color, strength)
    n = int(size / step)
    for i in range(-n, n + 1):
        L.box((size * 2, 0.03, 0.01), (0, i * step, 0.005), m, bevel=0)
        L.box((0.03, size * 2, 0.01), (i * step, 0, 0.005), m, bevel=0)


# ------------------------------------------------------------------ Snake Clash

@ad('snake-clash', title='Snake Clash', url='', icon=None, tint='#16a34a', tint2='#4ade80',
    captions=[('Slither and grow!', 'Slither, snack, and grow!'),
              ('Walls and portals!', 'Dodge the walls. Zip through portals!'),
              ('Battle royale!', 'Then take on everyone, in battle royale!')],
    end_voice="Play Snake Clash, free, in Greta's Space!",
    music=dict(bpm=136, root=57, minor=True, seed=1, lead='square'),
    bloom=dict(threshold=0.8, strength=0.8, size=0.7), poster=2.0)
def snake_clash():
    L.sky('#050508', '#0a0a18', ambient='#202040', strength=0.6)
    L.sun(energy=1.0)
    grid_floor(30, 1.0, '#14532d', 1.0)
    rnd = random.Random(3)

    def p1(t):
        return (5.5 * math.sin(0.45 * t + 0.3), 4.0 * math.sin(0.9 * t), 0)

    head, _ = bead_snake(p1, n=22, r=0.32, lag=0.055, colors=('#4ade80', '#22c55e'), glow_s=2.2)
    # food orbs along the path that vanish as the head passes
    for i in range(14):
        tt = 0.4 + i * 0.6
        p = p1(tt)
        orb = L.sphere(0.18, (p[0] + rnd.uniform(-0.2, 0.2), p[1] + rnd.uniform(-0.2, 0.2), 0.25),
                       L.glow(rnd.choice(['#f472b6', '#facc15', '#38bdf8']), 4))
        L.pop(orb, 0.0, 0.01, 0.18, out=tt, out_dur=0.15)
    # walls and portals from 3.5 s
    for x, y, w, d in [(-7, 3, 0.5, 5), (7, -3, 0.5, 5), (0, 6.5, 8, 0.5), (0, -6.5, 8, 0.5)]:
        wall = L.box((w, d, 0.9), (x, y, 0.45), L.glow('#f97316', 1.6), bevel=0.08)
        L.pop(wall, 3.5 + rnd.uniform(0, 0.4), 0.35, 1.0)
    for (x, y), c in [((-4, -4), '#a855f7'), ((4, 4.5), '#22d3ee')]:
        ring = L.torus(0.9, 0.16, (x, y, 1.0), L.glow(c, 3), (math.pi / 2, 0, 0))
        L.pop(ring, 3.7, 0.4, 1.0)
        L.spin(ring, 0.08, axis=2)
    # rivals for battle royale
    rivals = [('#f472b6', '#ec4899', 0.0), ('#38bdf8', '#0ea5e9', 2.1), ('#facc15', '#eab308', 4.2)]
    for c1, c2, ph in rivals:
        def pr(t, ph=ph):
            return (6.5 * math.cos(0.6 * t + ph), 5.0 * math.sin(0.75 * t + ph), 0)
        h, beads = bead_snake(pr, n=16, r=0.28, lag=0.06, colors=(c1, c2), glow_s=2.2, t0=6.0)
        for o in [h] + [b.parent for b in beads]:
            L.pop(o, 6.4 + ph * 0.05, 0.3, 1.0)

    def cam(t):
        h = p1(t)
        z = 9 + t * 0.9
        return ((h[0] * 0.5, h[1] * 0.5 - 7 - t * 0.6, z), (h[0] * 0.6, h[1] * 0.6, 0))
    L.cam_follow(cam)


# ------------------------------------------------------------------ Milbil Clash

@ad('millbill', title='Milbil Clash', url='millbill/', icon='millbill', tint='#15803d', tint2='#22c55e',
    captions=[('Eat berries!', 'Eat the berries!'),
              ('Grow BIG!', 'Grow bigger, and bigger!'),
              ('Gobble little Milbils!', 'Then gobble up the smaller Milbils!')],
    end_voice="Play Milbil Clash, free, in Greta's Space!",
    music=dict(bpm=124, root=62, seed=3, lead='square'),
    bloom=dict(threshold=0.7, strength=0.9, size=0.75), poster=5.0)
def milbil_clash():
    L.sky('#050508', '#0b0b16', ambient='#1a1a30', strength=0.5)
    L.sun(energy=1.2)
    grid_floor(30, 1.5, '#1e1b4b', 1.5)
    L.torus(12, 0.12, (0, 0, 0.1), L.glow('#4ade80', 3))
    rnd = random.Random(5)

    def path(t):
        return (4.0 * math.sin(0.42 * t), 3.0 * math.sin(0.7 * t + 0.4), 0)

    eat_times = [0.6 + i * 0.55 for i in range(15)]
    # Chomp grows a little with every berry
    def size_at(t):
        return 1.6 + 0.12 * sum(1 for e in eat_times if e <= t) + (1.0 if t > 7.4 else 0) * min(1, (t - 7.4) * 3)

    chomp_holder = L.empty(name='ChompHolder')
    L.bake(chomp_holder, lambda t: {'loc': path(t), 'scale': size_at(t)}, scale=True)
    chomp = L.drawing('chomp', 1.0, (0, 0, 0), parent=chomp_holder, strength=1.2)
    L.billboard(chomp)
    for tt in eat_times:
        p = path(tt + 0.08)
        b = L.sphere(0.22, (p[0] + rnd.uniform(-0.15, 0.15), p[1] - 0.3, 0.22), L.mat('#dc2626', rough=0.25, emit=1.2))
        L.sphere(0.05, (0, 0, 1.05), L.mat('#22c55e', emit=1), b, scale=(0.5, 0.2, 0.3))
        L.pop(b, 0.0, 0.01, 0.22, out=tt, out_dur=0.12)
    # little Milbils wandering, one gets gobbled at 7.4 s
    for i, name in enumerate(['petal', 'scoop', 'sunny', 'hattie']):
        ph = i * 1.6

        def wander(t, ph=ph, i=i):
            if i == 0 and t > 6.6:
                # caught: slides into Chomp
                k = min(1, (t - 6.6) / 0.8)
                a = (6.0 * math.cos(0.3 * 6.6 + ph), 4.5 * math.sin(0.5 * 6.6 + ph), 0)
                b = path(t)
                return (a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, 0)
            return (6.0 * math.cos(0.3 * t + ph), 4.5 * math.sin(0.5 * t + ph), 0)
        h = L.empty(name='Little')
        L.bake(h, lambda t, w=wander: {'loc': w(t)})
        d = L.drawing(name, 0.9, (0, 0, 0), parent=h, strength=1.1)
        L.billboard(d)
        if i == 0:
            L.key(h, 7.2, scale=1.0)
            L.key(h, 7.45, scale=0.0001)

    def cam(t):
        p = path(t)
        s = size_at(t)
        return ((p[0] * 0.7, p[1] * 0.7 - 6.5 - s * 1.6, 4.0 + s * 1.5), (p[0] * 0.8, p[1] * 0.8, s * 0.45))
    L.cam_follow(cam)


# ------------------------------------------------------------------ Snake (3D)

@ad('snake-3d', title='Snake', url='snake-3d/', icon='snake-3d', tint='#2f9e44', tint2='#69db7c',
    captions=[('Bite their tails!', "Bite other snakes' tails, and take their levels!"),
              ('Level up!', 'Level up, and grab the coins!'),
              ('Buy cool skins!', 'Then buy the coolest skins!')],
    end_voice="Play Snake, free, in Greta's Space!",
    music=dict(bpm=132, root=60, seed=2, lead='square'),
    poster=2.4)
def snake_3d():
    L.sky('#74c0fc', '#d0ebff')
    L.sun((0.8, 0.2, 0.9), energy=3.2)
    L.disc(40, (0, 0, -0.02), L.mat('#5fae4a', rough=0.9))
    L.disc(13, (0, 0, 0), L.mat('#8ce99a', rough=0.85))
    # dashed red ring
    for i in range(40):
        a = 2 * math.pi * i / 40
        L.box((0.7, 0.3, 0.25), (13.2 * math.cos(a), 13.2 * math.sin(a), 0.12), '#ff6b5e', bevel=0.08,
              rot=(0, 0, a + math.pi / 2))
    rnd = random.Random(11)
    for i in range(14):
        a = rnd.uniform(0, 2 * math.pi)
        r = rnd.uniform(14.5, 22)
        L.tree((r * math.cos(a), r * math.sin(a), 0), rnd.uniform(2, 3.2))

    def me(t):
        return (-6 + 2.2 * t, 2.2 * math.sin(0.8 * t), 0)

    def prey(t):
        return (-1.8 + 1.4 * t, 2.0 * math.sin(0.8 * t + 0.6) + 0.6, 0)
    head, _ = bead_snake(me, n=16, r=0.42, lag=0.08, colors=('#6fe08f', '#23964a'))
    # the yellow snake loses its tail at 2.4 s
    bead_snake(prey, n=10, r=0.3, lag=0.1, colors=('#ffd43b', '#fab005'),
               hide_from={9: 2.3, 8: 2.4, 7: 2.5, 6: 2.6})
    # level tags above my head
    for txt, a, b in [('Lv 5', 0.0, 2.5), ('Lv 9', 2.6, 5.6), ('Lv 14', 5.7, None)]:
        tag_root = L.empty((0, 0, 1.4), head)
        pill = L.box((1.25 if len(txt) < 5 else 1.5, 0.08, 0.5), (0, 0, 0), L.toon('#2b8a3e', 0.8), bevel=0.2,
                     parent=tag_root, rot=(0, 0, 0))
        L.text(txt, 0.36, (0, -0.08, 0), L.toon('#ffffff'), parent=tag_root, extrude=0.05)
        L.billboard(tag_root)
        tag_root.constraints[-1].track_axis = 'TRACK_NEGATIVE_Y'
        tag_root.constraints[-1].up_axis = 'UP_Z'
        L.pop(tag_root, max(a, 0.01), 0.25, 1.0, out=b)
    # coins in a line ahead
    for i in range(8):
        t = 3.2 + i * 0.3
        p = me(t)
        c = L.coin((p[0], p[1], 0.55), 0.32)
        L.spin(c, 0.12, axis=2, base=i)
        L.pop(c, 0.0, 0.01, 1.0, out=t, out_dur=0.12)
    # skin show: three snakes on a podium, far from the arena
    S = (200, 0, 0)
    L.cyl(4.5, 0.4, (S[0], 0, 0.2), L.mat('#ffd43b', rough=0.4))
    L.disc(40, (S[0], 0, 0), L.mat('#a5d8ff', rough=0.9))
    for k, (cols, x) in enumerate([(('#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa'), -2.6),
                                   (('#ffffff', '#212529'), 0.0), (('#f783ac', '#ffdeeb'), 2.6)]):
        def coil(t, x=x, k=k):
            a = 1.4 * t + k
            return (S[0] + x + 0.7 * math.cos(a), 0.7 * math.sin(a), 0.4)
        bead_snake(coil, n=10, r=0.3, lag=0.12, colors=cols, taper=0.4, t0=6.0)
    L.text('NEW SKINS', 0.8, (S[0], 1.5, 2.75), L.toon('#ffffff'), outline=L.INK)

    def cam(t):
        if t < 6.45:
            p = me(t)
            return ((p[0] - 1.5, p[1] - 7.5, 5.5), (p[0] + 1.5, p[1], 0.6))
        u = t - 6.45
        return ((S[0] + 0.8 - u * 0.4, -7.2 + u * 0.4, 3.6), (S[0], 0, 1.45))
    L.cam_follow(cam)
