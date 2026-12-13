"""Ads for the maths games: Times Table Farm, 3x3 Runner 3D, 3x3 Garden 3D,
Egg Heist 3D, Nest Raiders 3D and Snake Runner 3D."""
import math
import random

import adlib as L
from adlib import ad, SCENE_END

PI = math.pi


# ------------------------------------------------------------------ shared helpers

def _smooth(a, b, t0, t1, t):
    """Ease from a to b between times t0 and t1."""
    if t <= t0:
        return a
    if t >= t1:
        return b
    u = (t - t0) / (t1 - t0)
    u = u * u * (3 - 2 * u)
    return a + (b - a) * u


def _steps(t, points, dur=0.35):
    """points [(time, value), ...]: hold each value, easing to the next one."""
    v = points[0][1]
    for tt, val in points[1:]:
        v = _smooth(v, val, tt, tt + dur, t)
    return v


def _hud_question(body, t0, t1=None, color='#ffffff', plate='#2b2140', y=3.05, size=1.05):
    """A big times-tables question at the top of the screen."""
    root = L.empty((0, y, 0), L.Ctx.hud, name='Question')
    t = L.text(body, size, (0, 0, 0.3), L.toon(color, 0.6), rot=(0, 0, 0), parent=root, outline=L.INK,
               outline_w=0.07, extrude=0.12, max_w=12.0)
    w = L.local_width(t) + size * 1.3
    h = size * 1.45
    L.pill(w, h, (0, 0.02, 0), L.toon(plate, 0.8), root, 0.1)
    L.pill(w + 0.2, h + 0.2, (0.08, -0.12, -0.08), L.toon(L.INK, 1.0), root, 0.08)
    L.hud_obj(root)
    L.pop(root, t0, 0.3, 1.0, out=(t1 - 0.2) if t1 else None, out_dur=0.2)
    L.Ctx.pops.append(t0)
    return root


def _ask(q, a, t0, t_ans, t1=None, plate='#2b2140'):
    """'6 × 7 = ?' that turns into '6 × 7 = 42' in green."""
    _hud_question('%s = ?' % q, t0, t_ans, plate=plate)
    _hud_question('%s = %s' % (q, a), t_ans, t1, color='#b2f2bb', plate='#2b8a3e')


def _burst(t, center, n=8, r=1.8, colors=('#ffd43b', '#ff8787', '#74c0fc', '#b2f2bb'), size=0.32, dur=0.75):
    """Stars flying out from a point (in the XZ plane, facing -Y)."""
    cx, cy, cz = center
    for i in range(n):
        a = 2 * PI * i / n + 0.3
        h = L.empty(center, name='BurstStar')
        st = L.star_mesh(loc=(0, 0, 0), m=L.toon(colors[i % len(colors)], 0.7), parent=h, scale=size)
        st.visible_shadow = False
        L.bake(h, lambda tt, a=a: {'loc': (cx + r * _smooth(0, 1, t, t + dur, tt) * math.cos(a), cy,
                                           cz + r * _smooth(0, 1, t, t + dur, tt) * math.sin(a))}, t, t + dur, step=2)
        L.pop(h, t, 0.15, 1.0, out=t + dur - 0.2, out_dur=0.2)
        L.spin(st, 0.2, axis=1, base=a)


def _egg(loc, color='#fff4e0', spots='#c9a27a', s=1.0, parent=None):
    """An egg (holder empty, egg-shaped inside) with a few speckles."""
    h = L.empty(loc, parent, name='Egg')
    L.sphere(1, (0, 0, 0.42 * s), L.mat(color, rough=0.45), h, seg=28, scale=(0.32 * s, 0.32 * s, 0.42 * s))
    rnd = random.Random(int(loc[0] * 7 + loc[1] * 13))
    for i in range(5):
        a = rnd.uniform(0, 2 * PI)
        z = rnd.uniform(0.25, 0.65)
        rr = 0.32 * math.sqrt(max(0.0, 1 - ((z - 0.42) / 0.42) ** 2))
        L.sphere(0.05 * s, (rr * s * math.cos(a), rr * s * math.sin(a), z * s), L.mat(spots, rough=0.6), h, seg=8)
    return h


def _nest(loc, r=1.0, color='#8d5a2b', parent=None):
    h = L.empty(loc, parent, name='Nest')
    L.torus(r, 0.32 * r, (0, 0, 0.25 * r), L.mat(color, rough=0.95), parent=h, seg=32)
    L.cyl(r * 0.95, 0.12 * r, (0, 0, 0.1 * r), L.mat('#6b4423', rough=0.95), parent=h)
    rnd = random.Random(int(loc[0] * 3 + loc[1] * 5))
    for i in range(10):
        a = 2 * PI * i / 10
        L.box((0.6 * r, 0.06 * r, 0.06 * r), (r * math.cos(a), r * math.sin(a), 0.4 * r),
              L.mat('#a0703c', rough=0.9), bevel=0.0, rot=(0, rnd.uniform(-0.3, 0.3), a + PI / 2), parent=h)
    return h


def _zzz(loc, t0=0.0, t1=SCENE_END, every=0.9, parent=None):
    """Snoring Z's floating up from a sleeper."""
    t = t0
    k = 0
    while t < t1 - 0.3:
        h = L.empty(loc, parent, name='Z')
        L.text('Z', 0.55 + 0.15 * (k % 3), (0, 0, 0), L.toon('#e7f5ff', 0.7), outline=L.INK, outline_w=0.08,
               parent=h, extrude=0.08)
        x0, y0, z0 = loc
        L.bake(h, lambda tt, t=t, k=k: {'loc': (x0 + 0.5 * math.sin((tt - t) * 3) + 0.4 * k % 2, y0,
                                                z0 + max(0, tt - t) * 1.1)}, t, min(t + 1.6, SCENE_END), step=2)
        L.pop(h, t, 0.25, 1.0, out=t + 1.3, out_dur=0.3)
        for c in h.children_recursive:
            c.visible_shadow = False
        t += every
        k += 1


def _fence(p0, p1, posts=8, color='#c08a52', h=0.9, parent=None):
    x0, y0 = p0
    x1, y1 = p1
    m = L.mat(color, rough=0.8)
    for i in range(posts + 1):
        u = i / posts
        L.box((0.16, 0.16, h), (x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, h / 2), m, bevel=0.03, parent=parent)
    ln = math.hypot(x1 - x0, y1 - y0)
    ang = math.atan2(y1 - y0, x1 - x0)
    for z in (h * 0.4, h * 0.8):
        L.box((ln, 0.08, 0.12), ((x0 + x1) / 2, (y0 + y1) / 2, z), m, bevel=0.02, rot=(0, 0, ang), parent=parent)


def _flowers(n, xr, yr, seed=1, colors=('#ff8fab', '#ffd43b', '#ffffff', '#b197fc')):
    rnd = random.Random(seed)
    for i in range(n):
        x, y = rnd.uniform(*xr), rnd.uniform(*yr)
        c = rnd.choice(colors)
        L.cyl(0.03, 0.3, (x, y, 0.15), L.mat('#2f9e44', rough=0.8), seg=6)
        L.sphere(0.11, (x, y, 0.32), L.mat(c, rough=0.6), seg=10)


def _label(txt, loc, t0, t1=None, plate='#ffffff', ink='#2b2140', size=0.45):
    """A little sign that always turns to face the camera."""
    root = L.empty(loc, name='Label')
    w = 0.45 * size * len(txt) + 0.5
    L.box((w, 0.08, size * 1.4), (0, 0.04, 0), L.toon(plate, 0.85), bevel=size * 0.5, parent=root)
    L.text(txt, size, (0, -0.06, 0), L.toon(ink, 1.0), parent=root, extrude=0.05)
    c = L.billboard(root)
    c.track_axis = 'TRACK_NEGATIVE_Y'
    c.up_axis = 'UP_Z'
    for o in root.children_recursive:
        o.visible_shadow = False
    L.pop(root, t0, 0.25, 1.0, out=t1)
    return root


def _legs_drive(obj, speed=0.9, amount=0.6, phase=0.0):
    L.drive(obj, 'rotation_euler', 0, '%f*sin(frame*%f+%f)' % (amount, speed, phase))


# ------------------------------------------------------------------ Times Table Farm

def _bush(loc, fruit='#e03131', leaf='#2f9e44', parent=None, kind='apple'):
    """A fruit bush grown from a seed: returns (root, list of fruit holders)."""
    root = L.empty(loc, parent, name='Bush')
    L.cyl(0.07, 0.5, (0, 0, 0.25), L.mat('#8a5a3b', rough=0.8), parent=root)
    lm = L.mat(leaf, rough=0.7)
    for x, y, z, r in [(0, 0, 0.75, 0.45), (0.28, 0.05, 0.62, 0.3), (-0.28, -0.05, 0.62, 0.3), (0, 0, 1.05, 0.28)]:
        L.sphere(r, (x, y, z), lm, root, seg=16)
    fruits = []
    for x, z in [(-0.25, 0.8), (0.3, 0.75), (0.05, 1.12), (-0.1, 0.55), (0.2, 1.0)]:
        f = L.empty((x, -0.38, z), root, name='Fruit')
        if kind == 'strawberry':
            L.cone(0.12, 0.22, (0, 0, -0.05), L.mat(fruit, rough=0.35), (PI, 0, 0), f, seg=12)
            L.cone(0.1, 0.05, (0, 0, 0.07), L.mat('#2f9e44'), parent=f, seg=8)
        else:
            L.sphere(0.14, (0, 0, 0), L.mat(fruit, rough=0.3, emit=0.05), f, seg=14)
            L.sphere(0.04, (0.04, 0, 0.14), L.mat('#2f9e44'), f, seg=8)
        fruits.append(f)
    return root, fruits


def _sprout_pot(parent):
    """End card model: a pot with a sprout and an apple."""
    root = L.empty((0, 0, 0.45), parent, name='Sprout')
    L.cone(0.95, 1.1, (0, 0, 0.55), L.toon('#e8590c', 0.6), parent=root, r2=1.35, seg=32)
    L.cyl(1.25, 0.14, (0, 0, 1.1), L.toon('#6b4423', 0.7), parent=root)
    L.cyl(1.38, 0.22, (0, 0, 1.15), L.toon('#f08c00', 0.6), parent=root)
    L.tube([(0, 0, 1.1), (0.05, 0, 1.7), (-0.05, 0, 2.3)], 0.07, L.toon('#37b24d', 0.6), root)
    for sx in (-1, 1):
        lf = L.empty((sx * 0.45, 0, 2.15), root)
        L.sphere(1, (0, 0, 0), L.toon('#51cf66', 0.6), lf, seg=16, scale=(0.5, 0.12, 0.22)).rotation_euler = (0, sx * 0.4, 0)
    ap = L.empty((0.15, -0.1, 2.75), root)
    L.sphere(0.42, (0, 0, 0), L.toon('#e03131', 0.6), ap, seg=24)
    L.sphere(1, (0.18, -0.05, 0.42), L.toon('#51cf66', 0.6), ap, seg=10, scale=(0.18, 0.05, 0.09))
    L.cyl(0.04, 0.2, (0, 0, 0.45), L.toon('#6b4423', 0.7), parent=ap)
    return root


@ad('times-table-farm', title='Times Table Farm', url='Multiplication%20Game/', icon=None,
    tint='#2b8a3e', tint2='#8ce99a',
    captions=[('Answer times tables!', 'Answer the times tables!'),
              ('Plant your seeds!', 'Every right answer plants a seed!'),
              ('Harvest the fruit!', 'Then harvest all the fruit!')],
    end_voice="Play Times Table Farm, free, in Greta's Space!",
    end_prop=_sprout_pot,
    music=dict(bpm=116, root=64, seed=6, lead='tri'),
    poster=2.6)
def times_table_farm():
    L.sky('#5aa9e6', '#ffe8c2', ambient='#cfe3d4')
    L.sun((0.95, 0.1, 2.3), energy=3.6, color='#ffe2b8')
    rnd = random.Random(21)
    L.disc(90, (0, 0, 0), L.mat('#7cb342', rough=0.95))
    # ploughed field: three rows of five mounds
    rows = [-1.0, 1.6, 4.2]
    cols = [-5.2, -2.6, 0.0, 2.6, 5.2]
    soil = L.mat('#7a4f2e', rough=1)
    for y in rows:
        L.box((14.0, 1.6, 0.25), (0, y, 0.1), L.mat('#6b4423', rough=1), bevel=0.08)
        for x in cols:
            L.sphere(1, (x, y, 0.22), soil, seg=16, scale=(0.75, 0.6, 0.18))
    # barn, fence, trees
    barn = L.house((-9, 13, 0), 5.0, wall='#c92a2a', roof='#f1f3f5')
    L.box((1.6, 0.1, 1.6), (-9, 10.7, 1.6), '#ffffff', bevel=0.05)
    _fence((-12, -4), (12, -4), 16)
    _fence((-12, -4), (-12, 9), 9)
    _fence((12, -4), (12, 9), 9)
    for x, y in [(9, 13), (13, 11), (5, 16), (-15, 6), (16, 4)]:
        L.tree((x, y, 0), rnd.uniform(2.6, 3.6))
    for i in range(5):
        L.cloud((rnd.uniform(-25, 25), 45, rnd.uniform(10, 16)), rnd.uniform(1.6, 2.6))
    # beat 1: question, seed drops into the first mound, a sprout pops up
    _ask('6 × 7', '42', 0.55, 1.5, 2.0)
    seed = L.empty((0, rows[0], 3.0), name='Seed')
    L.sphere(1, (0, 0, 0), L.toon('#f2c46d', 0.5), seed, seg=12, scale=(0.2, 0.2, 0.27))
    L.bake(seed, lambda t: {'loc': (0, rows[0], max(0.3, 3.0 - 9 * max(0, t - 1.9) ** 2))}, 1.8, 2.5)
    L.pop(seed, 1.8, 0.2, 1.0, out=2.45, out_dur=0.1)
    _burst(2.45, (0, rows[0] - 0.6, 0.5), n=6, r=1.0, size=0.18, colors=('#b2f2bb', '#ffd43b'))
    kinds = [('#e03131', 'apple'), ('#fd7e14', 'apple'), ('#e64980', 'apple'), ('#ae3ec9', 'apple'), ('#fab005', 'apple')]
    bushes = []
    order = [(2, 0)] + [(c, r) for r in range(3) for c in range(5) if (c, r) != (2, 0)]
    for k, (c, r) in enumerate(order):
        col, kind = kinds[(c + r) % 5]
        b, fruits = _bush((cols[c], rows[r], 0.2), col, kind=kind)
        tp = 2.5 if k == 0 else 3.6 + 0.17 * (k - 1)
        # sprout, then a full bush
        L.key(b, tp - 0.05, scale=0.0001)
        L.key(b, tp + 0.2, scale=0.45)
        L.key(b, tp + 1.2, scale=1.05)
        L.key(b, tp + 1.4, scale=1.0)
        for j, f in enumerate(fruits):
            L.pop(f, tp + 1.1 + 0.08 * j, 0.25, 1.0)
        bushes.append((b, fruits, cols[c], rows[r]))
    # a little equation floats over each new plant
    for k, (q, a) in enumerate([('3 × 4', 12), ('5 × 5', 25), ('8 × 3', 24), ('9 × 2', 18), ('7 × 7', 49)]):
        idx = 5 + k * 2
        c, r = order[idx]
        tl = 3.6 + 0.17 * (idx - 1)
        _label('%s = %d' % (q, a), (cols[c], rows[r], 2.5), tl, tl + 1.5, plate='#fff3bf', size=0.34)
    # beat 3: fruit flies into a big basket
    B = (8.6, -0.6, 0.0)
    bk = L.empty(B, name='Basket')
    L.cone(1.3, 1.1, (0, 0, 0.55), L.mat('#c08a52', rough=0.85), parent=bk, r2=1.7, seg=24)
    L.torus(1.7, 0.12, (0, 0, 1.1), L.mat('#a0703c', rough=0.8), parent=bk)
    L.pop(bk, 6.5, 0.35)
    pile = L.empty((B[0], B[1], 0.9), name='Pile')
    for i in range(14):
        a = i * 2.4
        L.sphere(0.3, (0.9 * math.cos(a) * (i % 3) / 2, 0.9 * math.sin(a) * (i % 3) / 2, 0.15 + 0.12 * (i // 5)),
                 L.mat(kinds[i % 5][0], rough=0.3), pile, seg=12)
    L.key(pile, 6.5, scale=(1, 1, 0.0001))
    L.key(pile, 9.3, scale=(1, 1, 1.0))
    for k, (b, fruits, x, y) in enumerate(bushes):
        for j, f in enumerate(fruits[:2]):
            t0 = 6.7 + 0.12 * k + 0.05 * j
            if t0 > 9.2:
                continue
            fly = L.empty((x, y - 0.4, 1.0), name='Fly')
            L.sphere(0.16, (0, 0, 0), L.mat(kinds[k % 5][0], rough=0.3), fly, seg=12)
            sx, sy = x + f.location.x, y - 0.4
            L.bake(fly, lambda t, t0=t0, sx=sx, sy=sy: {'loc': (
                sx + (B[0] - sx) * _smooth(0, 1, t0, t0 + 0.6, t),
                sy + (B[1] - sy) * _smooth(0, 1, t0, t0 + 0.6, t),
                1.0 + 3.0 * math.sin(PI * _smooth(0, 1, t0, t0 + 0.6, t)))}, t0, t0 + 0.6, step=2)
            L.pop(fly, t0, 0.1, 1.0, out=t0 + 0.55, out_dur=0.08)
            L.key(f, t0 - 0.05, scale=1.0)
            L.key(f, t0, scale=0.0001)

    def cam(t):
        if t < 3.45:
            u = _smooth(0, 1, 0.0, 2.3, t)
            return ((2.6 - 1.8 * u, -10.0 + 4.5 * u + 0.1 * t, 4.8 - 1.2 * u),
                    (0, 2.0 - 3.0 * u, 1.0 - 0.1 * u))
        if t < 6.5:
            u = t - 3.45
            return ((-8.5 + u * 1.6, -7.5, 4.2 + u * 0.3), (-2 + u * 1.3, 2.0, 0.4))
        u = t - 6.5
        return ((3.5 - u * 0.4, -12.5 + u * 0.4, 8.0 + u * 0.4), (2.8, 0.2, -0.6))
    L.cam_follow(cam)


# ------------------------------------------------------------------ 3x3 Runner 3D

def _dog(parent=None):
    """Milo the dog, facing +Y. Returns (root, body group)."""
    root = L.empty((0, 0, 0), parent, name='Milo')
    body = L.empty((0, 0, 0), root, name='MiloBody')
    fur = L.mat('#c47a3a', rough=0.7)
    dark = L.mat('#7a4a22', rough=0.7)
    tan = L.mat('#f1c48b', rough=0.7)
    L.box((0.7, 1.3, 0.6), (0, 0, 0.85), fur, bevel=0.2, parent=body)
    L.box((0.5, 0.9, 0.2), (0, -0.05, 0.6), tan, bevel=0.08, parent=body)
    L.box((0.72, 0.66, 0.62), (0, 0.82, 1.38), fur, bevel=0.22, parent=body)
    L.box((0.4, 0.36, 0.3), (0, 1.22, 1.24), tan, bevel=0.12, parent=body)
    L.sphere(0.09, (0, 1.42, 1.33), L.mat('#14161c', rough=0.2), body, seg=12)
    for sx in (-1, 1):
        L.sphere(0.1, (sx * 0.17, 1.15, 1.52), L.mat('#ffffff', rough=0.2), body, seg=12)
        L.sphere(0.06, (sx * 0.17, 1.23, 1.53), L.mat('#14161c', rough=0.2), body, seg=10)
        ear = L.box((0.14, 0.26, 0.42), (sx * 0.4, 0.8, 1.42), dark, bevel=0.06, parent=body)
        ear.rotation_euler = (0.1, sx * 0.35, 0)
    L.torus(0.33, 0.06, (0, 0.55, 1.12), L.mat('#e03131', rough=0.4), (1.2, 0, 0), body)
    tail = L.tube([(0, -0.62, 1.0), (0, -0.85, 1.25), (0, -0.9, 1.5)], 0.07, fur, body)
    L.drive(tail, 'rotation_euler', 1, '0.5*sin(frame*0.9)')
    for i, (sx, sy) in enumerate([(-0.22, 0.42), (0.22, 0.42), (-0.22, -0.42), (0.22, -0.42)]):
        hip = L.empty((sx, sy, 0.62), body, name='Hip')
        L.cyl(0.11, 0.55, (0, 0, -0.27), fur, parent=hip, seg=12)
        L.sphere(0.13, (0, 0.04, -0.55), tan, hip, seg=10)
        _legs_drive(hip, 0.9, 0.75, 0 if i in (0, 3) else PI)
    L.drive(body, 'location', 2, '0.12*abs(sin(frame*0.9))')
    return root


def _car(loc, color, parent=None):
    root = L.empty(loc, parent, name='Car')
    L.box((1.8, 3.2, 0.9), (0, 0, 0.75), L.mat(color, rough=0.3, spec=0.6), bevel=0.25, parent=root)
    L.box((1.5, 1.7, 0.7), (0, -0.2, 1.45), L.mat('#d0ebff', rough=0.1, emit=0.15), bevel=0.2, parent=root)
    for sx in (-0.85, 0.85):
        for sy in (-1.05, 1.05):
            L.cyl(0.38, 0.3, (sx, sy, 0.38), L.mat('#212529', rough=0.6), (0, PI / 2, 0), root, seg=16)
    for sx in (-0.55, 0.55):
        L.sphere(0.13, (sx, -1.6, 0.85), L.glow('#ffe066', 2), root, seg=8)
    return root


def _gate(loc, number, color, parent=None):
    root = L.empty(loc, parent, name='Gate')
    m = L.mat(color, rough=0.35, emit=0.25)
    for sx in (-1.25, 1.25):
        L.box((0.3, 0.3, 3.0), (sx, 0, 1.5), m, bevel=0.08, parent=root)
    L.torus(1.25, 0.16, (0, 0, 3.0), m, (PI / 2, 0, 0), root)
    sign = L.empty((0, -0.25, 1.9), root)
    L.box((1.9, 0.12, 1.2), (0, 0, 0), L.toon('#ffffff', 0.85), bevel=0.4, parent=sign)
    L.text(str(number), 0.9, (0, -0.1, 0), L.toon(L.INK, 1.0), parent=sign, extrude=0.06)
    return root


@ad('3x3-runner-3d', title='3x3 Runner 3D', url='3x3-runner-3d/', icon='3x3-runner-3d', tint='#1c7ed6', tint2='#74c0fc',
    captions=[('Run with Milo!', 'Race Milo the dog, down three busy lanes!'),
              ('Pick the right gate!', 'Run through the gate, with the right answer!'),
              ('Dodge the traffic!', 'Jump, slide, and dodge the traffic!')],
    end_voice="Play Three by three Runner, free, in Greta's Space!",
    music=dict(bpm=144, root=62, seed=7, lead='square'),
    poster=5.0)
def runner_3x3():
    L.sky('#3d8bfd', '#cfe8ff')
    L.sun((0.85, 0.25, 0.4), energy=3.4)
    rnd = random.Random(33)
    LANE = 3.2
    V = 10.0
    L.plane((200, 260), (0, 100, -0.02), L.mat('#69b34c', rough=0.95))
    L.plane((LANE * 3 + 0.4, 230), (0, 100, 0.0), L.mat('#4a4e57', rough=0.85))
    for sx in (-1, 1):
        L.box((1.6, 230, 0.25), (sx * (LANE * 1.5 + 1.0), 100, 0.12), '#ced4da', bevel=0.05)
        L.box((0.25, 230, 0.05), (sx * LANE * 1.5, 100, 0.02), L.mat('#ffffff', rough=0.5), bevel=0)
        for i in range(30):
            y = i * 7.5 + rnd.uniform(-1, 1)
            if rnd.random() < 0.6:
                w = rnd.uniform(3, 5)
                hgt = rnd.uniform(3, 9)
                b = L.box((w, w, hgt), (sx * (LANE * 1.5 + 4.5 + w / 2), y, hgt / 2),
                          rnd.choice(['#ffd8a8', '#ffc9c9', '#d0bfff', '#a5d8ff', '#c3fae8', '#fff3bf']), bevel=0.1)
                for wz in range(int(hgt // 1.6)):
                    L.box((0.08, w * 0.7, 0.5), (sx * (LANE * 1.5 + 4.45), y, 1.2 + wz * 1.6), L.mat('#74c0fc', emit=0.2), bevel=0)
            else:
                L.tree((sx * (LANE * 1.5 + 3.2), y, 0), rnd.uniform(2.2, 3.2))
    for lx in (-LANE / 2, LANE / 2):
        for i in range(60):
            L.box((0.14, 1.6, 0.02), (lx, i * 4.0, 0.015), L.mat('#ffffff', rough=0.5), bevel=0)

    def lane_x(t):
        return LANE * _steps(t, [(0, 0), (1.15, -1), (2.6, 0), (4.3, 1)], 0.3)

    def jump(t):
        if 7.25 < t < 7.95:
            return 1.7 * math.sin(PI * (t - 7.25) / 0.7)
        return 0.0
    dog = _dog()
    L.bake(dog, lambda t: {'loc': (lane_x(t), V * t, jump(t)),
                           'rot': (-0.25 * (jump(t) > 0) * math.cos(PI * (t - 7.25) / 0.7), 0,
                                   -0.25 * (lane_x(t + 0.05) - lane_x(t - 0.05)) / LANE * 5)}, rot=True)
    # cones and cars to dodge in beat 1
    for y in (20, 22):
        L.cone(0.35, 0.8, (0, y, 0.4), L.mat('#ff922b', rough=0.5), seg=12)
    cars = [(LANE, 15, '#fa5252', 3.0), (-LANE, 50, '#4c6ef5', 4.0), (0, 26, '#fab005', 3.0),
            (-LANE, 30, '#12b886', 6.0), (0, 40, '#e64980', 5.0), (-LANE, 96, '#7950f2', 3.0)]
    for x, y0, c, v in cars:
        car = _car((x, y0, 0), c)
        L.bake(car, lambda t, x=x, y0=y0, v=v: {'loc': (x, y0 + v * t, 0)}, step=2)
    # beat 2: question and three gates
    GY = 61.0
    _ask('7 × 8', '56', 3.55, 6.05, 6.45, plate='#1864ab')
    gates = []
    for gx, n, c in [(-LANE, 54, '#fa5252'), (0, 63, '#4c6ef5'), (LANE, 56, '#40c057')]:
        g = _gate((gx, GY, 0), n, c)
        gates.append(g)
    _burst(6.1, (LANE, GY - 0.3, 2.0), n=10, r=2.6, size=0.4)
    for g in gates[:2]:
        L.key(g, 6.15, scale=1.0)
        L.key(g, 6.4, scale=0.0001)
    # beat 3: a barrier to jump and a line of coins
    L.box((2.8, 0.4, 0.8), (LANE, 76.0, 0.6), L.mat('#ff6b6b', rough=0.4), bevel=0.08)
    for sx in (-1.2, 1.2):
        L.box((0.25, 0.25, 1.0), (LANE + sx, 76.0, 0.5), '#f8f9fa', bevel=0.05)
    for i in range(9):
        y = 66 + i * 2.2
        c = L.coin((LANE, y, 0.9 + (1.4 if 73.5 < y < 79.5 else 0)), 0.32)
        L.spin(c, 0.15, axis=2, base=i)
        L.pop(c, 0.0, 0.01, 1.0, out=y / V - 0.02, out_dur=0.1)

    def cam(t):
        x = lane_x(t)
        y = V * t
        if t < 3.45:
            return ((x * 0.5, y - 8.0, 2.3), (x * 0.7, y + 6, 0.25))
        if t < 6.5:
            return ((x * 0.35, y - 9.0, 3.0), (x * 0.3, y + 8, 0.2))
        return ((x + 2.6, y + 6.5, 2.2), (x - 0.2, y - 1.0, 0.7))
    L.cam_follow(cam)


# ------------------------------------------------------------------ 3x3 Garden 3D

def _farmer(parent=None):
    """A low-poly farmer in overalls and a straw hat, facing -Y."""
    root = L.empty((0, 0, 0), parent, name='Farmer')
    body = L.empty((0, 0, 0), root, name='FarmerBody')
    skin = L.mat('#e0a070', rough=0.6)
    L.box((0.62, 0.42, 0.7), (0, 0, 1.15), L.mat('#1c7ed6', rough=0.6), bevel=0.12, parent=body)
    L.box((0.64, 0.44, 0.28), (0, 0, 1.42), L.mat('#ff8787', rough=0.6), bevel=0.1, parent=body)
    L.sphere(0.32, (0, 0, 1.85), skin, body, seg=20)
    for sx in (-1, 1):
        L.sphere(0.05, (sx * 0.12, -0.29, 1.9), L.mat('#14161c', rough=0.2), body, seg=8)
        L.sphere(0.06, (sx * 0.2, -0.25, 1.8), L.mat('#ffa8a8', rough=0.6), body, seg=8)
    L.tube([(-0.12, -0.3, 1.76), (0, -0.33, 1.72), (0.12, -0.3, 1.76)], 0.02, L.mat('#14161c'), body)
    L.cyl(0.62, 0.05, (0, 0, 2.08), L.mat('#f2c94c', rough=0.8), parent=body)
    L.sphere(1, (0, 0, 2.1), L.mat('#f2c94c', rough=0.8), body, seg=16, scale=(0.32, 0.32, 0.22))
    L.cyl(0.33, 0.07, (0, 0, 2.15), L.mat('#e03131', rough=0.6), parent=body)
    for i, sx in enumerate((-0.16, 0.16)):
        hip = L.empty((sx, 0, 0.8), body, name='Hip')
        L.cyl(0.11, 0.6, (0, 0, -0.3), L.mat('#1864ab', rough=0.6), parent=hip, seg=10)
        L.box((0.2, 0.32, 0.14), (0, -0.06, -0.62), L.mat('#5c3a20', rough=0.6), bevel=0.05, parent=hip)
        _legs_drive(hip, 0.8, 0.45, i * PI)
        sh = L.empty((sx * 2.3, 0, 1.4), body, name='Shoulder')
        L.cyl(0.09, 0.55, (0, 0, -0.27), L.mat('#ff8787', rough=0.6), parent=sh, seg=10)
        L.sphere(0.1, (0, 0, -0.56), skin, sh, seg=10)
        _legs_drive(sh, 0.8, 0.35, (1 - i) * PI)
    L.drive(body, 'location', 2, '0.06*abs(sin(frame*0.8))')
    return root


def _crop(kind, loc, parent=None):
    root = L.empty(loc, parent, name='Crop')
    green = L.mat('#40c057', rough=0.7)
    if kind == 'carrot':
        L.cone(0.2, 0.55, (0, 0, -0.05), L.mat('#fd7e14', rough=0.5), (PI, 0, 0), root, seg=12)
        for a in (-0.4, 0, 0.4):
            L.cone(0.07, 0.6, (0.15 * a, 0, 0.45), green, (0, a, 0), root, seg=6)
    elif kind == 'pumpkin':
        for a in range(6):
            ang = a * PI / 3
            L.sphere(0.3, (0.14 * math.cos(ang), 0.14 * math.sin(ang), 0.3), L.mat('#f76707', rough=0.5), root, seg=14)
        L.cyl(0.05, 0.25, (0, 0, 0.65), L.mat('#5c940d'), parent=root, seg=8)
    elif kind == 'sunflower':
        L.cyl(0.05, 1.4, (0, 0, 0.7), green, parent=root, seg=8)
        head = L.empty((0, 0, 1.45), root, rot=(PI / 2 - 0.2, 0, 0))
        L.cyl(0.22, 0.1, (0, 0, 0), L.mat('#6b4423', rough=0.8), parent=head)
        for a in range(12):
            ang = a * PI / 6
            L.sphere(1, (0.33 * math.cos(ang), 0.33 * math.sin(ang), 0), L.mat('#fcc419', rough=0.5), head, seg=8,
                     scale=(0.14, 0.14, 0.04)).rotation_euler = (0, 0, ang)
    else:  # cabbage
        L.sphere(0.32, (0, 0, 0.3), L.mat('#8ce99a', rough=0.6), root, seg=16)
        for a in range(5):
            ang = a * 2 * PI / 5
            L.sphere(1, (0.25 * math.cos(ang), 0.25 * math.sin(ang), 0.25), L.mat('#69db7c', rough=0.6), root, seg=10,
                     scale=(0.25, 0.25, 0.12))
    return root


@ad('3x3-garden-3d', title='3x3 Garden 3D', url='3x3-garden-3d/', icon='3x3-garden-3d', tint='#e67700', tint2='#ffd43b',
    captions=[('Plant seeds!', 'Plant your seeds.'),
              ('Water and grow!', 'Water them, and watch them grow!'),
              ('Harvest and sell!', 'Then harvest, and grow your farm!')],
    end_voice="Play Three by three Garden, free, in Greta's Space!",
    music=dict(bpm=108, root=67, seed=8, lead='bell'),
    poster=4.6)
def garden_3x3():
    L.sky('#4dabf7', '#e7f5ff')
    L.sun((0.7, 0.2, 0.5), energy=3.8)
    rnd = random.Random(44)
    L.disc(70, (0, 0, 0), L.mat('#74b816', rough=0.95))
    L.disc(9, (0, 0, 0.01), L.mat('#94d82d', rough=0.95))
    # the raised 3x3 bed
    wood = L.mat('#a0703c', rough=0.8)
    for sx, sy, w, d in [(0, 2.65, 5.6, 0.3), (0, -2.65, 5.6, 0.3), (2.65, 0, 0.3, 5.6), (-2.65, 0, 0.3, 5.6)]:
        L.box((w, d, 0.55), (sx, sy, 0.27), wood, bevel=0.05)
    L.box((5.1, 5.1, 0.4), (0, 0, 0.2), L.mat('#5c3a20', rough=1), bevel=0.02)
    plots = [(x, y) for y in (1.65, 0.0, -1.65) for x in (-1.65, 0.0, 1.65)]
    for x, y in plots:
        L.box((1.45, 1.45, 0.1), (x, y, 0.42), L.mat('#7a4f2e', rough=1), bevel=0.04)
    # a wooden sign with the sum on it
    sign = L.empty((-4.2, 3.8, 0))
    L.box((0.2, 0.2, 2.2), (0, 0, 1.1), wood, bevel=0.04, parent=sign)
    board = L.empty((0, -0.15, 2.4), sign)
    L.box((2.8, 0.18, 1.3), (0, 0, 0), L.mat('#e9c46a', rough=0.7), bevel=0.1, parent=board)
    for k, (txt, t0, t1) in enumerate([('3 × 3 = 9', 0.0, 3.4), ('4 × 6 = 24', 3.4, 6.5), ('9 × 9 = 81', 6.5, None)]):
        tx = L.empty((0, -0.12, 0), board)
        L.text(txt, 0.48, (0, 0, 0), L.mat('#2b2140', rough=0.6), parent=tx, extrude=0.05)
        L.pop(tx, max(0.01, t0), 0.3, 1.0, out=(t1 - 0.2) if t1 else None, out_dur=0.2)
    sign.rotation_euler = (0, 0, 0.35)
    # seed shop stall
    st = L.empty((5.8, 4.5, 0), rot=(0, 0, -0.5))
    L.box((2.6, 1.4, 1.1), (0, 0, 0.55), L.mat('#ffe8cc', rough=0.7), bevel=0.06, parent=st)
    for i in range(6):
        L.box((0.44, 1.6, 0.12), (-1.1 + i * 0.44, 0, 2.2), '#e03131' if i % 2 == 0 else '#ffffff', bevel=0.02,
              rot=(0.25, 0, 0), parent=st)
    for sx in (-1.2, 1.2):
        L.cyl(0.06, 2.1, (sx, -0.6, 1.05), wood, parent=st)
    for i in range(4):
        L.box((0.4, 0.3, 0.5), (-0.9 + i * 0.6, -0.3, 1.35), rnd.choice(['#ffd43b', '#74c0fc', '#ff8787', '#b2f2bb']), bevel=0.05, parent=st)
    for x, y in [(-9, 8), (8, 10), (-12, -3), (12, 2), (0, 14), (-6, 13)]:
        L.tree((x, y, 0), rnd.uniform(2.6, 3.8))
    _flowers(40, (-10, 10), (-8, 12), seed=4)
    for i in range(4):
        L.cloud((rnd.uniform(-20, 20), 35, rnd.uniform(9, 13)), rnd.uniform(1.5, 2.4))
    # the farmer walks along the front, planting
    pts = [(0.0, (-3.6, 3.5)), (0.4, (-1.65, 3.5)), (1.3, (0.0, 3.5)), (2.2, (1.65, 3.5)), (3.3, (3.7, 1.2)),
           (6.0, (3.7, 1.2)), (6.8, (0.9, 3.5))]

    def far(t):
        x = _steps(t, [(p[0], p[1][0]) for p in pts], 0.7)
        y = _steps(t, [(p[0], p[1][1]) for p in pts], 0.7)
        return (x, y, 0.0)

    def far_rot(t):
        a = far(t - 0.05)
        b = far(t + 0.05)
        if math.hypot(b[0] - a[0], b[1] - a[1]) < 0.002:
            return 0.0 if (t < 3.3 or t > 6.9) else -PI / 2
        return math.atan2(b[1] - a[1], b[0] - a[0]) + PI / 2
    fm = _farmer()
    L.bake(fm, lambda t: {'loc': far(t), 'rot': (0, 0, far_rot(t))}, rot=True, step=1)
    # crops: seeds drop, sprouts pop (beat 1), grow while watered (beat 2), jump out (beat 3)
    kinds = ['sunflower', 'pumpkin', 'sunflower', 'carrot', 'cabbage', 'carrot', 'pumpkin', 'carrot', 'cabbage']
    crops = []
    for i, (x, y) in enumerate(plots):
        c = _crop(kinds[i], (x, y, 0.47))
        tp = 0.6 + 0.28 * i
        L.key(c, tp - 0.05, scale=0.0001)
        L.key(c, tp + 0.2, scale=0.35)
        tg = 3.9 + 0.25 * i
        L.key(c, tg, scale=0.35)
        L.key(c, tg + 0.8, scale=1.05)
        L.key(c, tg + 1.0, scale=1.0)
        th = 6.7 + 0.25 * i
        if th < 9.4:
            L.key(c, th, loc=(x, y, 0.47))
            L.key(c, th + 0.3, loc=(x, y, 1.9))
            L.key(c, th + 0.45, loc=(x, y, 2.0), scale=1.0)
            L.key(c, th + 0.7, scale=0.0001)
            coin = L.coin((x, y, 2.4), 0.3)
            L.bake(coin, lambda t, x=x, y=y, th=th: {'loc': (x, y, 2.2 + 1.2 * _smooth(0, 1, th + 0.5, th + 1.2, t))}, th + 0.4, th + 1.3, step=2)
            L.pop(coin, th + 0.45, 0.2, 1.0, out=th + 1.1, out_dur=0.2)
            L.spin(coin, 0.25, axis=2, base=i)
        crops.append(c)
    # watering can sweeps over the rows in beat 2, raining drops
    can = L.empty((0, 0, 0), name='Can')
    canm = L.mat('#4dabf7', rough=0.3, metal=0.3)
    L.cyl(0.38, 0.6, (0, 0, 0), canm, parent=can)
    L.tube([(0.3, 0, 0.0), (0.85, 0, 0.35)], 0.07, canm, can)
    L.torus(0.28, 0.05, (-0.2, 0, 0.32), canm, (PI / 2, 0, 0), can)

    def can_pos(t):
        u = _smooth(0, 1, 3.6, 6.3, t)
        row = min(2, int(u * 3))
        v = u * 3 - row
        x = -2.2 + 4.4 * (v if row % 2 == 0 else 1 - v)
        return (x - 0.5, (1.65, 0.0, -1.65)[row] - 0.1, 2.5)
    L.bake(can, lambda t: {'loc': can_pos(t), 'rot': (0, 0.55, 0)}, 3.5, 6.4, rot=True, step=1)
    L.pop(can, 3.55, 0.3, 1.0, out=6.3, out_dur=0.2)
    drop = L.mat('#a5d8ff', rough=0.1, emit=0.4)
    for i in range(36):
        t0 = 3.7 + i * 0.07
        hd = L.empty((0, 0, 0), name='Drop')
        L.sphere(1, (0, 0, 0), drop, hd, seg=8, scale=(0.06, 0.06, 0.1))
        p = can_pos(t0)
        ox = (i % 3 - 1) * 0.12
        L.bake(hd, lambda t, p=p, t0=t0, ox=ox: {'loc': (p[0] + 0.75 + ox, p[1] + ox, p[2] + 0.1 - 6 * (t - t0) ** 2 - 1.5 * (t - t0))},
               t0, t0 + 0.55, step=1)
        L.pop(hd, t0, 0.05, 1.0, out=t0 + 0.45, out_dur=0.05)
    # growth labels on two plots
    _label('35%', (0.0, -1.65, 1.5), 3.9, 5.0, plate='#fff3bf')
    _label('100%', (0.0, -1.65, 1.6), 5.05, 6.4, plate='#b2f2bb')

    def cam(t):
        if t < 3.45:
            a = -1.95 + t * 0.12
            return ((10.0 * math.cos(a), 10.0 * math.sin(a), 6.5), (0.2, 1.2, 0.2))
        if t < 6.5:
            u = t - 3.45
            return ((-4.5 + u * 0.4, -6.5 + u * 0.2, 4.6), (0, 0.3, 1.1))
        u = t - 6.5
        return ((6.5 - u * 1.2, -8.5 + u * 0.3, 6.0 + u * 0.4), (0, 0.8, 1.0))
    L.cam_follow(cam)


# ------------------------------------------------------------------ giants, raiders, animals

def _giant(body='#8c9eff', belly='#dbe4ff', s=1.0, hat=None, parent=None):
    """A big sleepy giant sitting down, facing -Y. Returns (root, closed eyes,
    open eyes, torso)."""
    root = L.empty((0, 0, 0), parent, name='Giant')
    torso = L.empty((0, 0, 0), root, name='Torso')
    bm = L.mat(body, rough=0.6)
    L.sphere(1, (0, 0, 1.6 * s), bm, torso, seg=32, scale=(1.9 * s, 1.6 * s, 1.7 * s))
    L.sphere(1, (0, -0.75 * s, 1.45 * s), L.mat(belly, rough=0.6), torso, seg=24, scale=(1.3 * s, 0.9 * s, 1.2 * s))
    head = L.empty((0, -0.2 * s, 3.55 * s), torso, rot=(0.15, 0.25, 0), name='GiantHead')
    L.sphere(1.25 * s, (0, 0, 0), bm, head, seg=28)
    L.sphere(1, (0, -1.15 * s, -0.15 * s), L.mat(belly, rough=0.5), head, seg=16, scale=(0.35 * s, 0.3 * s, 0.28 * s))
    for sx in (-1, 1):
        L.sphere(1, (sx * 1.15 * s, 0, 0.3 * s), bm, head, seg=14, scale=(0.25 * s, 0.15 * s, 0.4 * s))
    closed = L.empty((0, 0, 0), head, name='Closed')
    ink = L.mat('#1b1b2f', rough=0.4)
    for sx in (-1, 1):
        L.tube([(sx * 0.62 * s, -1.08 * s, 0.3 * s), (sx * 0.45 * s, -1.16 * s, 0.22 * s), (sx * 0.28 * s, -1.08 * s, 0.3 * s)],
               0.045 * s, ink, closed)
    opened = L.empty((0, 0, 0), head, name='Open')
    for sx in (-1, 1):
        L.sphere(0.22 * s, (sx * 0.45 * s, -1.0 * s, 0.32 * s), L.mat('#ffffff', rough=0.2), opened, seg=14)
        L.sphere(0.11 * s, (sx * 0.45 * s, -1.18 * s, 0.32 * s), ink, opened, seg=10)
    L.tube([(-0.35 * s, -1.12 * s, -0.5 * s), (0, -1.2 * s, -0.58 * s), (0.35 * s, -1.12 * s, -0.5 * s)], 0.05 * s, ink, head)
    if hat:
        L.cone(0.8 * s, 1.4 * s, (0, 0.1 * s, 1.5 * s), L.mat(hat, rough=0.6), (-0.2, 0, 0), head, seg=20)
        L.sphere(0.2 * s, (0, 0.35 * s, 2.25 * s), L.mat('#ffffff', rough=0.6), head, seg=10)
    for sx in (-1, 1):
        L.sphere(1, (sx * 1.6 * s, -0.5 * s, 1.5 * s), bm, torso, seg=16, scale=(0.5 * s, 0.5 * s, 1.0 * s)).rotation_euler = (0.5, -sx * 0.4, 0)
        L.sphere(1, (sx * 0.9 * s, -1.6 * s, 0.4 * s), bm, root, seg=16, scale=(0.55 * s, 0.9 * s, 0.4 * s))
    L.drive(torso, 'scale', 2, '1+0.03*sin(frame*0.18)')
    L.key(opened, 0.0, scale=0.0001)
    return root, closed, opened, torso


def _raccoon(parent=None):
    """A sneaky raccoon in a bandit mask, facing -Y."""
    root = L.empty((0, 0, 0), parent, name='Raccoon')
    body = L.empty((0, 0, 0), root, name='RBody')
    fur = L.mat('#9aa0ac', rough=0.7)
    L.sphere(1, (0, 0, 0.6), fur, body, seg=20, scale=(0.42, 0.38, 0.48))
    L.sphere(1, (0, -0.2, 0.55), L.mat('#e9ecef', rough=0.7), body, seg=16, scale=(0.28, 0.22, 0.32))
    L.sphere(0.36, (0, -0.05, 1.25), fur, body, seg=20)
    L.sphere(1, (0, -0.33, 1.2), L.mat('#f1f3f5', rough=0.6), body, seg=14, scale=(0.18, 0.12, 0.12))
    L.sphere(0.05, (0, -0.45, 1.24), L.mat('#14161c', rough=0.3), body, seg=8)
    L.sphere(1, (0, -0.2, 1.32), L.mat('#212529', rough=0.5), body, seg=16, scale=(0.36, 0.2, 0.1))
    for sx in (-1, 1):
        L.sphere(0.07, (sx * 0.13, -0.36, 1.34), L.mat('#ffffff', rough=0.2), body, seg=10)
        L.sphere(0.035, (sx * 0.13, -0.42, 1.35), L.mat('#14161c'), body, seg=8)
        L.cone(0.12, 0.2, (sx * 0.22, 0, 1.6), fur, (0, sx * 0.3, 0), body, seg=8)
        leg = L.empty((sx * 0.18, 0, 0.3), body, name='RLeg')
        L.cyl(0.08, 0.3, (0, 0, -0.15), L.mat('#495057', rough=0.7), parent=leg, seg=8)
        _legs_drive(leg, 0.7, 0.5, 0 if sx > 0 else PI)
    for i in range(5):
        L.sphere(0.13 - 0.01 * i, (0, 0.38 + 0.13 * i, 0.5 + 0.12 * i), L.mat('#495057' if i % 2 else '#ced4da', rough=0.7), body, seg=10)
    L.drive(body, 'location', 2, '0.08*abs(sin(frame*0.35))')
    return root


def _kid(cap='#e03131', shirt='#4dabf7', parent=None):
    """A little raider kid with a cap and a backpack, facing -Y."""
    root = L.empty((0, 0, 0), parent, name='Kid')
    body = L.empty((0, 0, 0), root, name='KBody')
    skin = L.mat('#f2c79b', rough=0.6)
    L.box((0.5, 0.34, 0.55), (0, 0, 0.85), L.mat(shirt, rough=0.6), bevel=0.12, parent=body)
    L.box((0.4, 0.22, 0.45), (0, 0.26, 0.9), L.mat('#2f9e44', rough=0.6), bevel=0.08, parent=body)
    L.sphere(0.3, (0, 0, 1.4), skin, body, seg=18)
    L.sphere(1, (0, 0.02, 1.52), L.mat(cap, rough=0.5), body, seg=16, scale=(0.32, 0.32, 0.2))
    L.box((0.34, 0.3, 0.05), (0, -0.3, 1.5), L.mat(cap, rough=0.5), bevel=0.02, parent=body)
    for sx in (-1, 1):
        L.sphere(0.045, (sx * 0.1, -0.27, 1.42), L.mat('#14161c'), body, seg=8)
        hip = L.empty((sx * 0.13, 0, 0.6), body, name='KHip')
        L.cyl(0.08, 0.5, (0, 0, -0.25), L.mat('#343a40', rough=0.6), parent=hip, seg=8)
        _legs_drive(hip, 1.0, 0.8, 0 if sx > 0 else PI)
        sh = L.empty((sx * 0.3, 0, 1.05), body, name='KArm')
        L.cyl(0.07, 0.42, (0, 0, -0.2), skin, parent=sh, seg=8)
        _legs_drive(sh, 1.0, 0.6, PI if sx > 0 else 0)
    L.drive(body, 'location', 2, '0.1*abs(sin(frame*1.0))')
    return root


def _animal(kind, loc, parent=None):
    """Small pen animals, facing -Y."""
    root = L.empty(loc, parent, name='Animal')
    cols = {'chick': ('#ffe066', '#ff922b'), 'bunny': ('#f8f9fa', '#ffa8a8'), 'pig': ('#ffc9c9', '#f783ac'),
            'frog': ('#69db7c', '#2b8a3e'), 'panda': ('#ffffff', '#212529'), 'dragon': ('#3bc9db', '#fcc419')}
    a, b = cols[kind]
    ma, mb = L.mat(a, rough=0.6), L.mat(b, rough=0.5)
    L.sphere(1, (0, 0, 0.42), ma, root, seg=18, scale=(0.42, 0.4, 0.4))
    L.sphere(0.32, (0, -0.15, 0.9), ma, root, seg=18)
    for sx in (-1, 1):
        L.sphere(0.06, (sx * 0.12, -0.42, 0.98), L.mat('#14161c', rough=0.2), root, seg=8)
    if kind == 'chick':
        L.cone(0.08, 0.18, (0, -0.5, 0.88), mb, (PI / 2, 0, 0), root, seg=8)
        for sx in (-1, 1):
            L.sphere(1, (sx * 0.4, 0, 0.45), ma, root, seg=10, scale=(0.08, 0.22, 0.16))
    elif kind == 'bunny':
        for sx in (-1, 1):
            L.sphere(1, (sx * 0.13, -0.1, 1.35), ma, root, seg=10, scale=(0.08, 0.05, 0.3))
            L.sphere(1, (sx * 0.13, -0.14, 1.35), mb, root, seg=10, scale=(0.04, 0.02, 0.22))
        L.sphere(0.05, (0, -0.47, 0.88), mb, root, seg=8)
    elif kind == 'pig':
        L.cyl(0.12, 0.1, (0, -0.47, 0.86), mb, (PI / 2, 0, 0), root, seg=12)
        for sx in (-1, 1):
            L.cone(0.1, 0.14, (sx * 0.18, -0.1, 1.2), mb, (0, sx * 0.4, 0), root, seg=6)
    elif kind == 'frog':
        for sx in (-1, 1):
            L.sphere(0.12, (sx * 0.15, -0.25, 1.18), ma, root, seg=10)
            L.sphere(0.06, (sx * 0.15, -0.35, 1.2), L.mat('#14161c'), root, seg=8)
    elif kind == 'panda':
        for sx in (-1, 1):
            L.sphere(0.1, (sx * 0.22, -0.05, 1.18), mb, root, seg=10)
            L.sphere(1, (sx * 0.12, -0.4, 0.98), mb, root, seg=10, scale=(0.09, 0.04, 0.11))
    elif kind == 'dragon':
        for sx in (-1, 1):
            L.cone(0.07, 0.3, (sx * 0.14, -0.05, 1.27), mb, (0, sx * 0.3, 0), root, seg=8)
            w = L.box((0.5, 0.05, 0.35), (sx * 0.5, 0.15, 0.7), L.mat('#fcc419', rough=0.4), bevel=0.05, parent=root)
            w.rotation_euler = (0, sx * 0.5, 0)
            L.drive(w, 'rotation_euler', 1, '%f+0.4*sin(frame*0.6)' % (sx * 0.5))
        L.sphere(1, (0, -0.42, 0.86), ma, root, seg=10, scale=(0.18, 0.12, 0.12))
    return root


# ------------------------------------------------------------------ Egg Heist 3D

@ad('3x3-eggs-3d', title='Egg Heist 3D', url='3x3-eggs-3d/', icon='3x3-eggs-3d', tint='#3b2a7a', tint2='#6f5bd3',
    captions=[('Shhh... sneak up!', 'Shh! The giant is fast asleep.'),
              ('Steal an egg!', 'Creep up, steal an egg, and run!'),
              ('Answer to hatch it!', 'Answer the question, and watch it hatch!')],
    end_voice="Play Egg Heist, free, in Greta's Space!",
    music=dict(bpm=96, root=57, minor=True, seed=3, lead='tri', swing=0.25),
    bloom=dict(threshold=0.9, strength=0.7, size=0.7), poster=2.2)
def egg_heist():
    L.sky('#0b1026', '#2b3270', ambient='#34407a', strength=1.25)
    L.sun((0.9, -0.3, 2.6), energy=2.1, color='#b4c6ff')
    rnd = random.Random(55)
    L.disc(80, (0, 0, 0), L.mat('#2b4a3b', rough=0.95))
    # moon and stars
    L.sphere(7, (-30, 90, 38), L.glow('#fff9db', 2.2), seg=32)
    sm = L.glow('#ffffff', 3)
    for i in range(120):
        a = rnd.uniform(0.3, PI - 0.3)
        e = rnd.uniform(0.15, 1.0)
        L.sphere(rnd.uniform(0.25, 0.6), (150 * math.cos(a), 150 * math.sin(a) * math.cos(e) + 10, 150 * math.sin(e)), sm, seg=6)
    for i in range(16):
        a = rnd.uniform(0, 2 * PI)
        d = rnd.uniform(11, 26)
        L.tree((d * math.cos(a), d * math.sin(a) + 4, 0), rnd.uniform(3, 5), leaf='#1f4d3a', kind='pine')
    for i in range(6):
        L.sphere(1, (rnd.uniform(-9, 9), rnd.uniform(-6, 10), 0.1), L.mat('#495057', rough=1), seg=12,
                 scale=(rnd.uniform(0.5, 1.1), rnd.uniform(0.5, 1.0), rnd.uniform(0.3, 0.6)))
    # fireflies
    for i in range(22):
        f = L.sphere(0.07, (rnd.uniform(-8, 8), rnd.uniform(-14, 8), rnd.uniform(0.6, 2.5)), L.glow('#d8f5a2', 6), seg=8)
        L.bob(f, 0.4, rnd.uniform(0.05, 0.12), phase=rnd.uniform(0, 6))
    # the giant asleep by its nest
    G = (0.0, 6.0, 0.0)
    giant, closed, opened, torso = _giant('#7c8fd6', '#d0d8ff', 1.0)
    giant.location = G
    _zzz((G[0] + 1.0, G[1] - 1.0, 4.9), 0.2, 4.6, 0.9)
    N = (2.8, 3.6, 0.0)
    _nest(N, 1.0)
    eggs = []
    for k, (ox, oy) in enumerate([(-0.35, 0.1), (0.35, 0.2), (0.0, -0.3)]):
        eggs.append(_egg((N[0] + ox, N[1] + oy, 0.25), ['#fff4e0', '#d3f9d8', '#ffe3e3'][k]))
    # waking up
    L.key(closed, 4.55, scale=1.0)
    L.key(closed, 4.6, scale=0.0001)
    L.key(opened, 4.55, scale=0.0001)
    L.key(opened, 4.6, scale=1.0)
    bang = L.empty((G[0] - 0.3, G[1] - 1.6, 5.3))
    L.text('!', 1.6, (0, 0, 0), L.toon('#ff6b6b', 0.6), parent=bang, outline=L.INK, outline_w=0.08)
    L.pop(bang, 4.6, 0.3, 1.0, out=6.3)
    L.bake(giant, lambda t: {'loc': (G[0] - 1.2 * _smooth(0, 1, 5.3, 6.4, t), G[1] - 1.8 * _smooth(0, 1, 5.3, 6.4, t),
                                     0.7 * _smooth(0, 1, 5.0, 5.4, t)),
                             'rot': (0.1 * _smooth(0, 1, 5.0, 5.4, t), 0, -0.3 * _smooth(0, 1, 5.3, 6.4, t))}, 4.9, 6.5, rot=True, step=1)
    # the raccoon creeps in, takes the middle egg, runs home
    path = [(0.0, (-1.6, -7.5)), (3.9, (1.9, 2.0)), (4.7, (1.9, 2.0)), (6.45, (-2.5, -9.5))]

    def rpos(t):
        for (ta, (xa, ya)), (tb, (xb, yb)) in zip(path, path[1:]):
            if ta <= t <= tb:
                u = (t - ta) / (tb - ta)
                return (xa + (xb - xa) * u, ya + (yb - ya) * u, 0.0)
        return (path[-1][1][0], path[-1][1][1], 0.0) if t > path[-1][0] else (path[0][1][0], path[0][1][1], 0.0)

    def rrot(t):
        if t < 4.7:
            return (0, 0, PI + 0.33)
        return (0, 0, 0.3)
    rc = _raccoon()
    L.bake(rc, lambda t: {'loc': rpos(t), 'rot': rrot(t)}, rot=True)
    stolen = eggs[2]
    L.bake(stolen, lambda t: {'loc': (N[0], N[1] - 0.3, 0.25 + 1.7 * _smooth(0, 1, 4.05, 4.3, t)) if t < 4.3 else
                              (rpos(t)[0], rpos(t)[1], 1.95 + 0.06 * math.sin(t * 14))}, 0, SCENE_END)
    # beat 3: hatching on the stump, in the pen
    S = (-30.0, -30.0, 0.0)
    L.disc(12, (S[0], S[1], 0.01), L.mat('#3b5e4a', rough=0.95))
    L.cyl(0.9, 0.9, (S[0], S[1], 0.45), L.mat('#8d5a2b', rough=0.9))
    L.cyl(0.85, 0.05, (S[0], S[1], 0.92), L.mat('#d9a066', rough=0.8))
    _fence((S[0] - 5, S[1] + 4), (S[0] + 5, S[1] + 4), 10, color='#8d6e63')
    L.lamp((S[0] - 1.5, S[1] - 2.0, 2.6), 180, '#ffd8a8', 0.5)
    lant = L.empty((S[0] + 2.2, S[1] + 1.0, 0))
    L.cyl(0.05, 1.8, (0, 0, 0.9), L.mat('#495057'), parent=lant)
    L.sphere(0.22, (0, 0, 1.9), L.glow('#ffd43b', 4), lant, seg=12)
    hatch = L.empty((S[0], S[1], 0.95))
    L.bake(hatch, lambda t: {'rot': (0, 0.25 * math.sin(t * 22) * _smooth(0, 1, 7.4, 7.7, t) * (t < 8.3), 0)}, 6.5, 8.4, rot=True, loc=False)
    bottom = L.empty((0, 0, 0), hatch)
    L.sphere(1, (0, 0, 0.42), L.mat('#ffe3e3', rough=0.45), bottom, seg=28, scale=(0.48, 0.48, 0.55))
    top = L.empty((0, 0, 0.75), hatch)
    L.sphere(1, (0, 0, 0.0), L.mat('#ffe3e3', rough=0.45), top, seg=28, scale=(0.48, 0.48, 0.38))
    crack = L.empty((0, 0, 0), top)
    zz = [(0.49 * math.cos(2 * PI * k / 24), 0.49 * math.sin(2 * PI * k / 24), -0.04 + (0.07 if k % 2 else -0.04))
          for k in range(25)]
    L.tube(zz, 0.025, L.mat('#5c3a20', rough=0.6), crack)
    L.pop(crack, 7.65, 0.2, 1.0)
    L.bake(top, lambda t: {'loc': (1.6 * _smooth(0, 1, 8.3, 8.9, t), 0, 0.75 + 2.0 * math.sin(PI * _smooth(0, 1, 8.3, 8.9, t))),
                           'rot': (0, 2.5 * _smooth(0, 1, 8.3, 8.9, t), 0)}, 8.2, 9.0, rot=True)
    L.key(top, 8.9, scale=1.0)
    L.key(top, 9.1, scale=0.0001)
    L.key(bottom, 8.3, scale=1.0)
    L.key(bottom, 8.5, scale=0.0001)
    chick = _animal('chick', (S[0], S[1], 0.95))
    L.pop(chick, 8.35, 0.35, 1.0)
    L.bob(chick, 0.15, 0.3, base=0.95)
    _burst(8.35, (S[0], S[1] - 0.9, 1.8), n=10, r=2.4, size=0.32)
    _ask('9 × 6', '54', 6.65, 7.6, 8.45, plate='#3b2a7a')

    def cam(t):
        if t < 3.45:
            p = rpos(t)
            return ((p[0] - 8.5, p[1] - 1.5, 1.7), (p[0] + 1.0, p[1] + 5.0, 1.3))
        if t < 6.5:
            p = rpos(t)
            m = (p[1] + 5.0) / 2
            return ((12.5, m - 1.5, 4.0), (0.0, m, 1.4))
        u = t - 6.5
        return ((S[0] + 0.8 - u * 0.15, S[1] - 6.5 + u * 0.3, 3.0), (S[0], S[1], 1.15))
    L.cam_follow(cam)


# ------------------------------------------------------------------ Nest Raiders 3D

@ad('nest-raiders-3d', title='Nest Raiders 3D', url='nest-raiders-3d/', icon='nest-raiders-3d', tint='#e8590c', tint2='#ffa94d',
    captions=[('Sneak past giants!', 'Sneak past the sleeping giants!'),
              ('Grab and run!', 'Grab the golden egg, and run for your pen!'),
              ('Hatch 108 animals!', 'Hatch over a hundred animals!')],
    end_voice="Play Nest Raiders, free, in Greta's Space!",
    music=dict(bpm=126, root=60, seed=9, lead='square', swing=0.1),
    bloom=dict(threshold=0.95, strength=0.6, size=0.7), poster=4.4)
def nest_raiders():
    L.sky('#ffb86b', '#fff1d6', ambient='#ffe8c7')
    L.sun((0.8, 0.2, 2.0), energy=3.6, color='#ffe3b3')
    rnd = random.Random(66)
    L.disc(90, (0, 0, 0), L.mat('#a9c94f', rough=0.95))
    for x, y, r, h in [(-20, 25, 10, 4), (14, 28, 12, 5), (30, 6, 8, 3), (-32, 4, 9, 3)]:
        L.sphere(1, (x, y, -1), L.mat('#8fb339', rough=0.95), seg=24, scale=(r, r * 0.8, h))
    _flowers(70, (-16, 16), (-12, 14), seed=8, colors=('#ffffff', '#ffd43b', '#ff8787', '#da77f2'))
    for i in range(10):
        a = rnd.uniform(0, 2 * PI)
        d = rnd.uniform(16, 26)
        L.tree((d * math.cos(a), d * math.sin(a), 0), rnd.uniform(2.6, 3.6), leaf=rnd.choice(['#f08c00', '#e8590c', '#fab005']))
    # the pen on the left
    P = (-9.0, 0.0)
    for a, b in [((-12, -3), (-6, -3)), ((-12, 3), (-6, 3)), ((-12, -3), (-12, 3)), ((-6, -3), (-6, -1.2)), ((-6, 1.2), (-6, 3))]:
        _fence(a, b, 5, color='#f1f3f5')
    _nest((P[0] - 1.2, P[1] + 1.4, 0), 0.9, color='#c08a52')
    pen_animals = []
    for k, (kind, x, y) in enumerate([('bunny', -10.8, -1.6), ('pig', -7.6, -1.8), ('frog', -10.6, 0.4), ('panda', -7.8, 1.8),
                                      ('chick', -9.2, -0.8)]):
        an = _animal(kind, (x, y, 0))
        L.bob(an, 0.25, 0.25 + 0.03 * k, phase=k, base=0.0)
        pen_animals.append(an)
    # two dozing giants with listening rings, and the golden egg beyond them
    giants = []
    for (gx, gy, col, belly, hat, rot) in [(3.0, 5.0, '#ff922b', '#ffe8cc', '#7048e8', -0.3), (3.5, -5.0, '#9775fa', '#e5dbff', '#2b8a3e', PI + 0.3)]:
        g, closed, opened, torso = _giant(col, belly, 0.75, hat=hat)
        g.location = (gx, gy, 0)
        g.rotation_euler = (0, 0, rot)
        giants.append((g, closed, opened))
        ring = L.empty((gx, gy, 5.2), name='Ring')
        L.torus(0.7, 0.07, (0, 0, 0), L.glow('#ffffff', 1.5), (PI / 2, 0, 0), ring)
        fill = L.torus(0.7, 0.14, (0, 0, 0), L.glow('#ff6b6b', 2.5), (PI / 2, 0, 0), ring)
        L.key(fill, 0.0, scale=0.14)
        L.key(fill, 3.4, scale=0.5)
        L.key(fill, 3.8, scale=0.74)
        c = L.billboard(ring)
        c.track_axis = 'TRACK_NEGATIVE_Y'
        c.up_axis = 'UP_Z'
        L.key(ring, 3.8, scale=1.0)
        L.key(ring, 4.0, scale=0.0001)
        _zzz((gx, gy - 1.0, 4.3), 0.3 + gy * 0.02 + 0.2, 3.5, 1.1)
    E = (10.0, 0.0)
    _nest((E[0], E[1], 0), 1.1)
    gold = _egg((E[0], E[1], 0.3), '#ffd43b', '#f59f00', 1.3)
    beam = L.cyl(0.9, 30, (E[0], E[1], 15), L.mat('#fff3bf', emit=2.5, alpha=0.35))
    L.key(beam, 3.7, scale=(0.9, 0.9, 30))
    L.key(beam, 3.9, scale=(0.0001, 0.0001, 30))
    L.key(beam, 3.92, scale=(0.0001, 0.0001, 0.0001))
    # the raider's run
    path = [(0.0, (-5.0, 0.0)), (1.6, (0.0, 0.0)), (3.4, (8.6, 0.2)), (3.9, (8.6, 0.2)), (6.0, (-8.6, 0.0))]

    def kpos(t):
        for (ta, (xa, ya)), (tb, (xb, yb)) in zip(path, path[1:]):
            if ta <= t <= tb:
                u = (t - ta) / (tb - ta)
                return (xa + (xb - xa) * u, ya + (yb - ya) * u + 0.5 * math.sin(u * PI) * (1 if ta < 1 else 0), 0.0)
        return (path[-1][1][0], path[-1][1][1], 0.0) if t > path[-1][0] else (path[0][1][0], path[0][1][1], 0.0)
    kid = _kid()
    L.bake(kid, lambda t: {'loc': kpos(t), 'rot': (0, 0, PI / 2 if t < 3.9 else -PI / 2)}, rot=True)
    L.bake(gold, lambda t: {'loc': (E[0], E[1], 0.3) if t < 3.75 else (kpos(t)[0], kpos(t)[1], 1.95)}, 0, 6.4)
    L.key(gold, 6.4, scale=1.0)
    L.key(gold, 6.45, scale=0.0001)
    # the orange giant wakes and chases, stopping at the fence
    g0, c0, o0 = giants[0]
    L.key(c0, 3.75, scale=1.0)
    L.key(c0, 3.8, scale=0.0001)
    L.key(o0, 3.75, scale=0.0001)
    L.key(o0, 3.8, scale=1.0)
    bang = L.empty((3.0, 5.0, 6.2))
    L.text('!', 1.4, (0, 0, 0), L.toon('#ff6b6b', 0.6), parent=bang, outline=L.INK, outline_w=0.08)
    c = L.billboard(bang)
    c.track_axis = 'TRACK_NEGATIVE_Y'
    c.up_axis = 'UP_Z'
    L.pop(bang, 3.8, 0.3, 1.0, out=5.6)
    L.bake(g0, lambda t: {'loc': (3.0 - 7.6 * _smooth(0, 1, 4.2, 6.2, t), 5.0 - 4.0 * _smooth(0, 1, 4.2, 6.2, t),
                                  0.4 * _smooth(0, 1, 3.9, 4.2, t) + 0.15 * abs(math.sin(t * 7)) * (4.2 < t < 6.2)),
                          'rot': (0, 0, -0.3 - 0.78 * _smooth(0, 1, 4.0, 4.4, t))}, 3.8, 6.5, rot=True)
    # beat 3: the golden egg hatches a baby dragon in the pen, coins pop
    _ask('8 × 7', '56', 6.6, 7.4, None, plate='#e8590c')
    pen_egg = _egg((P[0] - 1.2, P[1] + 1.4, 0.35), '#ffd43b', '#f59f00', 1.2)
    L.pop(pen_egg, 6.4, 0.2, 1.0, out=7.9, out_dur=0.15)
    L.wobble(pen_egg, 0.15, 1.2, axis=1)
    dragon = _animal('dragon', (P[0] - 1.2, P[1] + 1.4, 0.35))
    L.pop(dragon, 7.95, 0.4, 1.4)
    _burst(7.95, (P[0] - 1.2, P[1] + 0.6, 1.6), n=10, r=2.2, size=0.3)
    for k, an in enumerate(pen_animals + [dragon]):
        for j in range(2):
            t0 = 8.2 + 0.15 * k + 0.6 * j
            if t0 > 9.4:
                continue
            cn = L.coin((0, 0, 0), 0.22)
            base = an.location
            L.bake(cn, lambda t, b=base, t0=t0: {'loc': (b.x, b.y, 1.6 + 1.3 * _smooth(0, 1, t0, t0 + 0.6, t))}, t0, t0 + 0.6, step=2)
            L.pop(cn, t0, 0.15, 1.0, out=t0 + 0.45, out_dur=0.15)
            L.spin(cn, 0.3, axis=2, base=k)

    def cam(t):
        if t < 3.45:
            p = kpos(t)
            return ((p[0] - 10.0, -1.0, 7.5), (p[0] + 2.0, 0.0, 0.3))
        if t < 6.5:
            p = kpos(t)
            return ((p[0] + 9.0, -2.0, 8.5), (p[0] - 2.0, 2.5, 0.5))
        u = t - 6.5
        return ((P[0] + 1.5 - u * 0.2, P[1] - 7.5 + u * 0.3, 4.2), (P[0], P[1] + 0.6, 0.9))
    L.cam_follow(cam)


# ------------------------------------------------------------------ Snake Runner 3D

def _runner_snake(path, n=40, show=None, r=0.42, lag=0.075, colors=('#69db7c', '#2f9e44')):
    """Bead snake for a runner: path(t) is the head; bead i pops in at show[i]."""
    show = show or {}
    for i in range(1, n):
        k = 1 - 0.35 * i / n
        holder = L.empty(name='RBead')
        L.bake(holder, lambda t, i=i, k=k: {'loc': (path(t - i * lag)[0], path(t - i * lag)[1], r * k)}, step=1)
        L.sphere(r * k, (0, 0, 0), L.mat(colors[i % 2], rough=0.35), holder, seg=18)
        ts = show.get(i, 0.0)
        if ts > 0:
            L.pop(holder, ts, 0.2, 1.0)
    head = L.empty(name='RHead')
    L.bake(head, lambda t: {'loc': (path(t)[0], path(t)[1], r * 1.05),
                            'rot': (0, 0, L.path_dir(path, t) - PI / 2)}, rot=True)
    L.sphere(1, (0, 0, 0), L.mat(colors[0], rough=0.3), head, seg=28, scale=(r * 1.35, r * 1.45, r * 1.1))
    for sx in (-1, 1):
        L.sphere(0.2, (sx * 0.28, 0.32, 0.32), L.mat('#ffffff', rough=0.2), head, seg=14)
        L.sphere(0.1, (sx * 0.29, 0.46, 0.36), L.mat('#14161c', rough=0.2), head, seg=10)
    tongue = L.empty((0, 0.55, -0.05), head)
    L.tube([(0, 0, 0), (0, 0.3, 0), (-0.08, 0.42, 0)], 0.035, L.mat('#e03131'), tongue)
    L.tube([(0, 0.3, 0), (0.08, 0.42, 0)], 0.035, L.mat('#e03131'), tongue)
    L.drive(tongue, 'scale', 1, 'max(0.0001,sin(frame*0.5))')
    return head


@ad('snake-runner-3d', title='Snake Runner 3D', url='snake-runner-3d/', icon='snake-runner-3d', tint='#c2255c', tint2='#f783ac',
    captions=[('Eat the coins!', 'Slither down the track, and eat the coins!'),
              ('Take the right gate!', 'Take the gate, with the right answer!'),
              ('Grow super long!', 'Get it right, and grow super long!')],
    end_voice="Play Snake Runner, free, in Greta's Space!",
    music=dict(bpm=138, root=65, seed=10, lead='saw'),
    poster=5.2)
def snake_runner():
    L.sky('#4dabf7', '#e3fafc')
    L.sun((0.8, -0.2, 0.6), energy=3.5)
    rnd = random.Random(77)
    V = 8.0
    LANE = 2.4
    L.plane((240, 260), (0, 100, -0.02), L.mat('#8ce99a', rough=0.95))
    L.plane((LANE * 3 + 0.8, 240), (0, 100, 0.0), L.mat('#e9c46a', rough=0.95))
    for sx in (-1, 1):
        for i in range(60):
            y = i * 3.8
            L.box((0.18, 0.18, 0.8), (sx * (LANE * 1.5 + 0.8), y, 0.4), '#c08a52', bevel=0.03)
        L.box((0.1, 230, 0.12), (sx * (LANE * 1.5 + 0.8), 100, 0.65), '#c08a52', bevel=0.02)
        for i in range(18):
            y = i * 12 + rnd.uniform(-3, 3)
            L.tree((sx * rnd.uniform(7, 14), y, 0), rnd.uniform(2.4, 3.6))
    for i in range(8):
        L.sphere(1, (rnd.choice([-1, 1]) * rnd.uniform(25, 40), rnd.uniform(40, 160), -2), L.mat('#69db7c', rough=0.95), seg=24,
                 scale=(rnd.uniform(10, 16), rnd.uniform(8, 12), rnd.uniform(5, 9)))
    for i in range(6):
        L.cloud((rnd.uniform(-30, 30), rnd.uniform(60, 140), rnd.uniform(10, 16)), rnd.uniform(1.6, 2.8))

    def lane_x(t):
        return LANE * _steps(t, [(0, 0), (0.9, 1), (2.3, -1), (4.6, -1), (6.8, 0), (8.0, 1)], 0.45) + 0.25 * math.sin(t * 5)

    def path(t):
        return (lane_x(t), V * t, 0.0)
    # coins along the snake's path: each one eaten grows the snake
    show = {}
    coin_times = [0.5 + 0.22 * i for i in range(14)] + [6.9 + 0.2 * i for i in range(14)]
    for i, tc in enumerate(coin_times):
        p = path(tc)
        c = L.coin((p[0] - 0.25 * math.sin(tc * 5), p[1], 0.8), 0.34)
        L.spin(c, 0.15, axis=2, base=i)
        L.pop(c, 0.0, 0.01, 1.0, out=tc - 0.03, out_dur=0.1)
        show[(6 + i) if i < 14 else (28 + i - 14)] = tc
    # the right answer adds a big chunk (beads 20 to 27)
    GY = V * 6.0
    for j in range(8):
        show[20 + j] = 6.05 + 0.05 * j
    # beat 2: the question and three gates
    _ask('6 × 9', '54', 3.55, 6.0, 6.45, plate='#a61e4d')
    gates = []
    for gx, n, c in [(-LANE, 54, '#40c057'), (0, 45, '#f59f00'), (LANE, 63, '#7950f2')]:
        g = _gate((gx, GY, 0), n, c)
        g.scale = (0.8, 0.8, 0.8)
        gates.append(g)
    _burst(6.02, (-LANE, GY - 0.4, 2.0), n=10, r=2.4, size=0.36)
    for g in gates[1:]:
        L.key(g, 6.05, scale=0.8)
        L.key(g, 6.3, scale=0.0001)
    head = _runner_snake(path, n=42, show=show)
    # beat 3 rows of more coins are in coin_times already; plus a +8 sign
    plus = L.empty((-LANE, GY + 1.0, 3.8))
    L.text('+8', 1.0, (0, 0, 0), L.toon('#b2f2bb', 0.6), parent=plus, outline=L.INK, outline_w=0.08)
    L.pop(plus, 6.05, 0.3, 1.0, out=6.9)

    def cam(t):
        p = path(t)
        x = lane_x(t)
        if t < 3.45:
            return ((x * 0.5, p[1] - 7.5, 5.0), (x * 0.6, p[1] + 3.0, 0.0))
        if t < 5.3:
            return ((x * 0.4, p[1] - 7.5, 4.0), (x * 0.3, p[1] + 7, 1.8))
        if t < 6.5:
            u = t - 5.3
            return ((-LANE - 4.5 + u * 0.4, GY - 10.0 + u * 0.6, 2.3), (-LANE + 0.6, GY, 1.4))
        u = t - 6.5
        return ((7.0 + u * 0.5, p[1] - 7.0 - u * 0.6, 11.0 + u * 0.8), (x * 0.5, p[1] - 6.0, 0.0))
    L.cam_follow(cam)
