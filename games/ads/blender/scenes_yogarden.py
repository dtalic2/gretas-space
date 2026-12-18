"""The ad for Yo Garden: a 30 second hook-style ad.

  0.0  a sunflower shoots up from seed to flower: 77 days in two seconds
  2.8  make your gardener: hair, hats and tops swap while a hand taps them
  5.9  Yo Market: push the trolley down the aisle, a hand taps a seed packet
       and it flies in, the bill climbs
 10.0  the problem: four sunflowers squashed in one pot, stars falling
 12.7  the comeback: Digby digs the garden bigger, the pots spread out
 15.6  pick, bake and sell: strawberries, jam toast, coins, money climbing
 19.6  three lavenders go in the still and out comes a glowing perfume
 22.4  night, the music stops: a glowing sprout... what grows tomorrow?
 24.4  can you grow a five-star garden?
 26.0  end card with a PLAY NOW button
"""
import math
import random

import adlib as L
from adlib import ad

PI = math.pi
END = 26.0

# where each little set is built, far apart so the camera can cut between them
HOOK = (0, 0)
STUDIO = (100, 0)
SHOP = (200, 0)
GARDEN = (300, 0)
STILL = (400, 0)
NIGHT = (500, 0)


def _smooth(a, b, t0, t1, t):
    if t <= t0:
        return a
    if t >= t1:
        return b
    u = (t - t0) / (t1 - t0)
    u = u * u * (3 - 2 * u)
    return a + (b - a) * u


def _lerp3(a, b, u):
    return tuple(a[i] + (b[i] - a[i]) * u for i in range(3))


def _show(obj, t0, t1=None, size=1.0):
    """Just there from t0 until t1 (no growing): for swaps and counters."""
    L.key(obj, 0, scale=0.0001)
    if t0 > 0:
        L.key(obj, max(0.0, t0 - 1 / L.FPS), scale=0.0001)
    L.key(obj, t0, scale=size)
    if t1 is not None:
        L.key(obj, t1 - 1 / L.FPS, scale=size)
        L.key(obj, t1, scale=0.0001)
    L.set_interp(obj, 'CONSTANT', 'scale')


def _kf(obj, pts):
    """Scale keys [(t, scale), ...]. If they all come before the ad starts,
    the object just starts at the last one."""
    if pts[-1][0] <= 0:
        v = pts[-1][1]
        obj.scale = v if isinstance(v, (tuple, list)) else (v, v, v)
        return
    L.key(obj, 0, scale=pts[0][1])
    for t, v in pts:
        if t > 0:
            L.key(obj, t, scale=v)


def _grow(obj, t0, t1, size=1.0, from_=0.0001):
    _kf(obj, [(t0, from_), (t1, size)])


def _steps(t, points, dur=0.35):
    """points [(time, value), ...]: hold each value, easing to the next one."""
    v = points[0][1]
    for tt, val in points[1:]:
        v = _smooth(v, val, tt, tt + dur, t)
    return v


# ------------------------------------------------------------------ the camera

def _picker_x(t):
    """The gardener walking along the back of the bed, stopping at each pot."""
    gx = GARDEN[0]
    return _steps(t, [(15.6, gx - 2.6), (15.6, gx - 1.5), (16.75, gx), (17.95, gx + 1.5), (19.0, gx + 3.2)], 0.4)


def _cam(t):
    """(camera, target) for every moment: one shot per beat, cut between them."""
    if t < 2.8:          # the hook: low on the pot, tilting up with the sunflower
        hx, hy = HOOK
        u = _smooth(0, 1, 0.2, 2.4, t)
        return ((hx + 0.6, hy - 3.6 + u * 0.4, 0.9 + u * 1.6), (hx, hy, 0.5 + u * 1.6))
    if t < 5.9:          # the studio: round the gardener
        sx, sy = STUDIO
        a = -PI / 2 + 0.35 - (t - 2.8) * 0.12
        return ((sx - 0.9 + 3.6 * math.cos(a), sy + 3.6 * math.sin(a), 1.45), (sx - 0.9, sy, 1.0))
    if t < 10.0:         # down the market aisle behind the trolley
        u = t - 5.9
        px = SHOP[0] - 4.0 + u * 1.25
        return ((px - 5.5, SHOP[1] - 0.7, 2.8), (px + 2.5, SHOP[1] + 0.3, 0.7))
    if t < 15.6:         # the garden from the front, closer for the squash
        gx, gy = GARDEN
        if t < 12.7:
            u = _smooth(0, 1, 10.0, 12.6, t)
            return ((gx + 0.5 - u * 0.2, gy - 5.0 + u * 0.6, 2.5 - u * 0.2), (gx, gy - 1.2, 1.0))
        u = _smooth(0, 1, 12.7, 15.5, t)
        return ((gx + 3.5 - u * 1.0, gy - 7.0 + u * 0.5, 5.4 + u * 0.3), (gx + 1.2, gy + 1.0, 0.3))
    if t < 19.6:         # the full garden, picking
        gx, gy = GARDEN
        x = _picker_x(t)
        return ((x + 1.0, gy - 4.6, 3.0), (x + 0.3, gy + 1.8, 0.9))
    if t < 22.4:         # the perfume still
        sx, sy = STILL
        u = _smooth(0, 1, 19.6, 22.3, t)
        return ((sx + 1.6 - u * 0.6, sy - 5.6 + u * 0.8, 2.7 - u * 0.2), (sx, sy, 1.3))
    if t < 24.4:         # night
        nx, ny = NIGHT
        u = _smooth(0, 1, 22.4, 24.3, t)
        return ((nx, ny - 3.2 + u * 1.2, 1.0 + u * 0.2), (nx, ny, 0.65))
    gx, gy = GARDEN      # the challenge: up and over the whole garden
    u = _smooth(0, 1, 24.4, 26.0, t)
    return ((gx + 1.4, gy - 8.0 - u * 1.5, 6.5 + u * 1.5), (gx + 1.4, gy + 1.0, 0.0))


def _proj(t, p):
    """Where a world point shows on the HUD sheet (16 x 9) at time t."""
    from mathutils import Vector
    cam, tgt = _cam(t)
    cam, tgt, p = Vector(cam), Vector(tgt), Vector(p)
    f = (tgt - cam).normalized()
    r = f.cross(Vector((0, 0, 1))).normalized()
    u = r.cross(f)
    d = p - cam
    z = d.dot(f)
    k = 16 * L.LENS / 36.0
    return (d.dot(r) / z * k, d.dot(u) / z * k)


# ------------------------------------------------------------------ props

def _pot(loc, r=0.3, h=0.42, color='#e07a4a', parent=None, soil='#5a3a22'):
    """A flower pot standing on loc; returns (root, soil height)."""
    root = L.empty(loc, parent, name='Pot')
    pm = L.mat(color, rough=0.75)
    L.cone(r * 0.78, h * 0.84, (0, 0, h * 0.42), pm, parent=root, seg=28, r2=1.0 / 0.78)
    L.cyl(r * 1.08, h * 0.18, (0, 0, h * 0.91), pm, parent=root, seg=28)
    L.cyl(r * 0.95, 0.03, (0, 0, h * 0.97), L.mat(soil, rough=1), parent=root, seg=24)
    return root, h * 0.99


def _leaf(parent, loc, yaw, pitch, length, width, color):
    """A flat oval leaf pointing out at yaw, tipped up by pitch."""
    piv = L.empty(loc, parent, rot=(0, -pitch, yaw), name='Leaf')
    L.sphere(1, (length / 2, 0, 0), L.mat(color, rough=0.6), piv, seg=16, scale=(length / 2, width / 2, 0.012))
    return piv


def _sunflower(parent, t0, t1, height=1.9, seed=1):
    """A sunflower that grows from nothing between t0 and t1: the stalk
    rises, leaves unfold up it, a bud swells and the petals open last."""
    rnd = random.Random(seed)
    root = L.empty((0, 0, 0), parent, name='Sunflower')
    span = t1 - t0
    stalk = L.empty((0, 0, 0), root, name='Stalk')
    L.cone(0.035, height, (0, 0, height / 2), L.mat('#4c9a2a', rough=0.6), parent=stalk, seg=10, r2=0.55)
    _kf(stalk, [(t0, (0.4, 0.4, 0.0001)), (t0 + span * 0.75, (1, 1, 1))])
    # seed leaves first, then pairs up the stalk
    for k, z in enumerate([0.05] + [height * f for f in (0.16, 0.3, 0.44, 0.58, 0.7)]):
        for side in (0, PI):
            lf = _leaf(root, (0, 0, z), side + k * 1.3 + rnd.uniform(-0.2, 0.2), 0.35, 0.34 - 0.03 * k if k else 0.14,
                       0.22 - 0.015 * k if k else 0.07, '#5cb83a' if k else '#8ad05a')
            ta = t0 + span * (0.04 + 0.11 * k)
            _grow(lf, ta, ta + span * 0.2)
    head = L.empty((0, -0.04, height), root, rot=(-0.35, 0, 0), name='Head')
    L.cyl(0.21, 0.06, (0, 0, 0), L.mat('#6b3d1e', rough=0.9), parent=head, seg=28)
    L.sphere(1, (0, 0, 0.03), L.mat('#4a2810', rough=0.9), head, seg=20, scale=(0.17, 0.17, 0.04))
    petals = L.empty((0, 0, 0), head, name='Petals')
    for i in range(16):
        a = i / 16 * 2 * PI
        p = L.empty((0, 0, 0), petals, rot=(0, 0, a))
        L.sphere(1, (0.3, 0, 0), L.mat('#ffd02a', rough=0.5), p, seg=12, scale=(0.15, 0.06, 0.015)).rotation_euler = (0, 0.15, 0)
    _grow(head, t0 + span * 0.62, t0 + span * 0.8, 1.0)
    _kf(petals, [(t0 + span * 0.8, 0.0001), (t1, 1.0)])
    return root


def _lavender(parent, t0, t1, n=9, seed=3, h=0.75):
    rnd = random.Random(seed)
    root = L.empty((0, 0, 0), parent, name='Lavender')
    sm = L.mat('#7a9a5a', rough=0.7)
    pm = L.mat('#9a6ae0', rough=0.5, emit=0.05)
    for i in range(n):
        a = i / n * 2 * PI + rnd.uniform(-0.2, 0.2)
        tilt = rnd.uniform(0.08, 0.3)
        s = L.empty((0, 0, 0), root, rot=(math.sin(a) * tilt, -math.cos(a) * tilt, 0))
        hh = h * rnd.uniform(0.8, 1.1)
        L.cyl(0.008, hh, (0, 0, hh / 2), sm, parent=s, seg=6)
        for j in range(6):
            L.sphere(0.03, (0, 0, hh - 0.04 - j * 0.035), pm, s, seg=8, scale=(0.028, 0.028, 0.03))
        ta = t0 + (t1 - t0) * rnd.uniform(0, 0.35)
        _grow(s, ta, t1)
    return root


def _strawberry(parent, t0, t1, seed=5, berries=4, ripe_at=None):
    rnd = random.Random(seed)
    root = L.empty((0, 0, 0), parent, name='Strawberry')
    for i in range(6):
        _grow(_leaf(root, (0, 0, 0.02), i * 1.05, 0.55, 0.22, 0.17, '#3f9a3a'), t0 + i * 0.05, t1)
    out = []
    for i in range(berries):
        a = i / berries * 2 * PI + 0.4
        b = L.empty((math.cos(a) * 0.2, math.sin(a) * 0.2, 0.06), root, name='Berry')
        L.sphere(1, (0, 0, 0), L.mat('#e8283c', rough=0.35), b, seg=14, scale=(0.055, 0.055, 0.07))
        L.cone(0.04, 0.02, (0, 0, 0.065), L.mat('#2f8a2a'), parent=b, seg=8)
        _grow(b, t0 + (t1 - t0) * 0.5 + i * 0.08, t1)
        out.append(b)
    return root, out


def _gardener(loc, parent=None, skin='#f2c79b', top='#ff6f91', legs='#4aa8ff', hair='#6b3a1e', style='pony', hat=None,
              face_rot=0.0, name='Gardener'):
    """A smooth, round-limbed person (not blocky) facing -Y, feet at loc.
    Returns a dict of the parts that get swapped or moved."""
    root = L.empty(loc, parent, rot=(0, 0, face_rot), name=name)
    body = L.empty((0, 0, 0), root, name='Body')
    sk = L.mat(skin, rough=0.55)
    lm = L.mat(legs, rough=0.6)
    parts = {'root': root, 'body': body, 'legs': [], 'arms': []}
    for sx in (-1, 1):
        hip = L.empty((sx * 0.11, 0, 0.62), body, name='Hip')
        L.cyl(0.075, 0.52, (0, 0, -0.26), lm, parent=hip, seg=12)
        L.sphere(1, (0, -0.05, -0.56), L.mat('#ffffff', rough=0.5), hip, seg=12, scale=(0.09, 0.14, 0.06))
        parts['legs'].append(hip)
        sh = L.empty((sx * 0.25, 0, 1.08), body, rot=(0, sx * 0.12, 0), name='Arm')
        L.cyl(0.058, 0.42, (0, 0, -0.21), sk, parent=sh, seg=10)
        L.sphere(0.07, (0, 0, -0.44), sk, sh, seg=10)
        parts['arms'].append(sh)
    L.sphere(1, (0, 0, 0.66), lm, body, seg=20, scale=(0.21, 0.16, 0.12))
    tops = L.empty((0, 0, 0), body, name='Tops')
    parts['top'] = _top(tops, top)
    parts['tops'] = tops
    head = L.empty((0, 0, 1.42), body, name='Head')
    parts['head'] = head
    L.cyl(0.05, 0.12, (0, 0, -0.17), sk, parent=head, seg=10)
    L.sphere(1, (0, 0, 0), sk, head, seg=28, scale=(0.27, 0.25, 0.26))
    ink = L.mat(L.INK, rough=0.3)
    for sx in (-1, 1):
        L.sphere(1, (sx * 0.095, -0.225, 0.03), ink, head, seg=12, scale=(0.035, 0.02, 0.048))
        L.sphere(0.014, (sx * 0.095 + 0.012, -0.243, 0.055), L.glow('#ffffff', 2.0), head, seg=8)
        L.sphere(1, (sx * 0.16, -0.2, -0.06), L.mat('#ff8fa3', rough=0.6), head, seg=10, scale=(0.045, 0.02, 0.028))
        L.sphere(1, (sx * 0.27, -0.01, 0), sk, head, seg=10, scale=(0.04, 0.03, 0.055))
    L.sphere(1, (0, -0.25, -0.03), L.mat(skin, rough=0.5), head, seg=10, scale=(0.03, 0.025, 0.025))
    pts = [(-math.cos(a) * 0.07, -0.243, -0.085 - math.sin(a) * 0.035) for a in [PI * (0.15 + 0.7 * i / 8) for i in range(9)]]
    L.tube(pts, 0.011, ink, head)
    hairs = L.empty((0, 0, 0), head, name='Hairs')
    parts['hairs'] = hairs
    parts['hair'] = _hair(hairs, style, hair)
    hats = L.empty((0, 0, 0), head, name='Hats')
    parts['hats'] = hats
    parts['hat'] = _hat(hats, hat) if hat else None
    return parts


def _top(parent, color):
    g = L.empty((0, 0, 0), parent, name='Top')
    tm = L.mat(color, rough=0.6)
    L.sphere(1, (0, 0, 0.92), tm, g, seg=24, scale=(0.24, 0.17, 0.3))
    for sx in (-1, 1):
        L.sphere(1, (sx * 0.25, 0, 1.06), tm, g, seg=12, scale=(0.085, 0.085, 0.08))
    return g


def _hair(parent, style, color):
    g = L.empty((0, 0, 0), parent, name='Hair')
    hm = L.mat(color, rough=0.55)
    L.sphere(1, (0, 0.03, 0.06), hm, g, seg=24, scale=(0.29, 0.27, 0.25))
    L.sphere(1, (0, -0.12, 0.16), hm, g, seg=16, scale=(0.24, 0.13, 0.1))   # fringe
    if style == 'pony':
        for i in range(4):
            L.sphere(0.09 - i * 0.012, (0, 0.27 + i * 0.03, 0.08 - i * 0.1), hm, g, seg=12)
    elif style == 'puffs':
        for sx in (-1, 1):
            L.sphere(0.14, (sx * 0.24, 0.05, 0.22), hm, g, seg=16)
    elif style == 'long':
        L.sphere(1, (0, 0.1, -0.2), hm, g, seg=20, scale=(0.3, 0.2, 0.38))
    elif style == 'spiky':
        for i in range(7):
            a = i / 7 * 2 * PI
            L.cone(0.07, 0.2, (math.cos(a) * 0.14, math.sin(a) * 0.14 + 0.03, 0.25), hm,
                   (math.sin(a) * 0.5, -math.cos(a) * 0.5, 0), g, seg=8)
    return g


def _hat(parent, kind):
    g = L.empty((0, 0, 0), parent, name='Hat')
    if kind == 'straw':
        sm = L.mat('#f2d27a', rough=0.8)
        L.cyl(0.46, 0.025, (0, 0.02, 0.2), sm, parent=g, seg=32)
        L.cyl(0.22, 0.16, (0, 0.02, 0.29), sm, parent=g, seg=24)
        L.cyl(0.225, 0.04, (0, 0.02, 0.24), L.mat('#ff6f91', rough=0.5), parent=g, seg=24)
    elif kind == 'cap':
        cm = L.mat('#ffd23a', rough=0.5)
        L.sphere(1, (0, 0.03, 0.17), cm, g, seg=20, scale=(0.27, 0.27, 0.15))
        L.box((0.26, 0.22, 0.03), (0, -0.25, 0.14), cm, bevel=0.01, parent=g)
    elif kind == 'flowers':
        for i in range(7):
            a = PI * (0.05 + 0.9 * i / 6)
            p = (math.cos(a) * 0.27, -math.sin(a) * 0.05 + 0.02, 0.16 + math.sin(a) * 0.08)
            L.sphere(0.05, p, L.mat(['#ff6f91', '#ffd23a', '#ffffff', '#9a6ae0'][i % 4], rough=0.5), g, seg=10)
    for o in g.children_recursive:
        o.visible_shadow = False
    return g


def _walk(parts, speed=0.55, amp=0.5, t0=None, t1=None):
    """Swing legs and arms (for the whole ad: these are drivers)."""
    for i, leg in enumerate(parts['legs']):
        L.drive(leg, 'rotation_euler', 0, '%f*sin(frame*%f+%f)' % (amp, speed, i * PI))
    for i, arm in enumerate(parts['arms']):
        L.drive(arm, 'rotation_euler', 0, '%f*sin(frame*%f+%f)' % (amp * 0.7, speed, (1 - i) * PI))
    L.drive(parts['body'], 'location', 2, '0.03*abs(sin(frame*%f))' % speed)


def _trolley(loc, parent=None, rot=(0, 0, 0)):
    """A wire shopping trolley; its front is +X, handle at -X. Returns (root, basket)."""
    root = L.empty(loc, parent, rot, name='Trolley')
    wm = L.mat('#c8ccd6', rough=0.3, metal=0.6)
    W, D, H, z0 = 0.62, 0.9, 0.5, 0.5
    for x in [-D / 2 + D * i / 6 for i in range(7)]:
        L.tube([(x, -W / 2, z0), (x, -W / 2, z0 + H)], 0.008, wm, root)
        L.tube([(x, W / 2, z0), (x, W / 2, z0 + H)], 0.008, wm, root)
    for y in [-W / 2 + W * i / 5 for i in range(6)]:
        L.tube([(D / 2, y, z0), (D / 2, y, z0 + H)], 0.008, wm, root)
        L.tube([(-D / 2, y, z0), (-D / 2, y, z0 + H)], 0.008, wm, root)
    for z in (z0, z0 + H * 0.5, z0 + H):
        L.tube([(-D / 2, -W / 2, z), (D / 2, -W / 2, z), (D / 2, W / 2, z), (-D / 2, W / 2, z), (-D / 2, -W / 2, z)], 0.012, wm, root)
    L.box((D, W, 0.02), (0, 0, z0), wm, bevel=0.005, parent=root)
    for x, y in [(D / 2 - 0.05, W / 2 - 0.05), (D / 2 - 0.05, -W / 2 + 0.05), (-D / 2 + 0.05, W / 2 - 0.05), (-D / 2 + 0.05, -W / 2 + 0.05)]:
        L.tube([(x, y, z0), (x * 0.95, y * 0.95, 0.08)], 0.015, wm, root)
        L.cyl(0.06, 0.04, (x * 0.95, y * 0.95, 0.06), L.mat('#2a2a35'), (PI / 2, 0, 0), root, seg=12)
    L.tube([(-D / 2, -W / 2, z0 + H), (-D / 2 - 0.22, -W / 2, z0 + H + 0.12)], 0.014, wm, root)
    L.tube([(-D / 2, W / 2, z0 + H), (-D / 2 - 0.22, W / 2, z0 + H + 0.12)], 0.014, wm, root)
    L.cyl(0.03, W + 0.08, (-D / 2 - 0.22, 0, z0 + H + 0.12), L.mat('#ff6f91', rough=0.4), (PI / 2, 0, 0), root, seg=12)
    basket = L.empty((0, 0, z0 + 0.02), root, name='Basket')
    return root, basket


def _packet(color, flower, loc=(0, 0, 0), parent=None, rot=(0, 0, 0)):
    """A seed packet standing up facing -Y, with a flower on the front."""
    root = L.empty(loc, parent, rot, name='Packet')
    L.box((0.2, 0.03, 0.28), (0, 0, 0.14), L.mat('#fff6e6', rough=0.6), bevel=0.01, parent=root)
    L.box((0.18, 0.005, 0.06), (0, -0.017, 0.245), L.mat(color, rough=0.5), bevel=0.002, parent=root)
    for i in range(6):
        a = i / 6 * 2 * PI
        L.sphere(1, (math.cos(a) * 0.035, -0.02, 0.12 + math.sin(a) * 0.035), L.mat(flower, rough=0.5), root, seg=8,
                 scale=(0.026, 0.006, 0.026))
    L.sphere(1, (0, -0.024, 0.12), L.mat('#6b3d1e', rough=0.8), root, seg=8, scale=(0.022, 0.006, 0.022))
    return root


def _price(body, loc, parent=None, plate='#fff3a8', size=0.18):
    root = L.empty(loc, parent, name='Price')
    t = L.text(body, size, (0, -0.02, 0), L.mat(L.INK, rough=0.5), extrude=0.04, parent=root)
    w = L.local_width(t) + size * 0.8
    L.box((w, 0.02, size * 1.5), (0, 0.005, 0), L.mat(plate, rough=0.6), bevel=0.01, parent=root)
    return root


def _hud_pill(body, x, y, plate, color='#ffffff', size=0.6, name='HudPill'):
    """A sticker on the HUD (not a caption: no pop sound, no voice)."""
    root = L.empty((x, y, 0), L.Ctx.hud, name=name)
    t = L.text(body, size, (0, 0, 0.3), L.toon(color, 0.6), rot=(0, 0, 0), parent=root, outline=L.INK, outline_w=0.07,
               extrude=0.12)
    w = L.local_width(t) + size * 1.0
    L.pill(w, size * 1.4, (0, 0.02, 0), L.toon(plate, 0.75), root, 0.1)
    L.pill(w + 0.16, size * 1.4 + 0.16, (0.06, -0.1, -0.08), L.toon(L.INK, 1.0), root, 0.08)
    L.hud_obj(root)
    return root


def _stars(n, x, y, size=0.5, name='Stars'):
    root = L.empty((x, y, 0), L.Ctx.hud, name=name)
    for i in range(5):
        on = i < n
        st = L.star_mesh(5, size, size * 0.45, 0.12, ((i - 2) * size * 2.1, 0, 0.2),
                         L.toon('#ffd23a' if on else '#c9c2d6', 0.7), (0, 0, 0), root)
        L.star_mesh(5, size * 1.18, size * 0.56, 0.08, ((i - 2) * size * 2.1 + 0.04, -0.06, 0.05), L.toon(L.INK, 1.0), (0, 0, 0), root)
        del st
    L.hud_obj(root)
    return root


# ------------------------------------------------------------------ the sets

def _ground(cx, cy, r=14, color='#7cc85a'):
    L.disc(r, (cx, cy, 0), L.mat(color, rough=0.95))


def _hook():
    hx, hy = HOOK
    _ground(hx, hy, 18)
    L.disc(2.4, (hx, hy, 0.005), L.mat('#d9b98a', rough=0.95))
    pot, top = _pot((hx, hy, 0), 0.34, 0.5)
    _sunflower(L.empty((0, 0, top), pot), 0.25, 2.45, 2.0, seed=2)
    for x, y, h in [(-5, 7, 3.2), (4.5, 8, 3.6), (-9, 3, 2.8), (8, 2, 3.0), (0, 11, 3.4)]:
        L.tree((hx + x, hy + y, 0), h)
    for i in range(3):
        L.cloud((hx - 8 + i * 8, hy + 30, 9 + i * 1.5), 1.8)
    # the day counter climbs while it grows
    days = [(0.25, 'DAY 1'), (0.6, 'DAY 9'), (0.9, 'DAY 21'), (1.2, 'DAY 34'), (1.5, 'DAY 47'), (1.8, 'DAY 60'),
            (2.1, 'DAY 70'), (2.4, 'DAY 77!')]
    for i, (t, body) in enumerate(days):
        t1 = days[i + 1][0] if i + 1 < len(days) else 2.8
        p = _hud_pill(body, 5.4, 3.3, '#2f9e44' if i == len(days) - 1 else '#3a4a6a', size=0.7, name='Day')
        _show(p, t, t1)
        L.sound(t, 'tap' if i < len(days) - 1 else 'boom')


def _studio():
    sx, sy = STUDIO
    _ground(sx, sy, 16, '#8ad06a')
    L.disc(1.4, (sx - 0.9, sy, 0.02), L.mat('#ffe8a8', rough=0.6))
    L.cyl(1.4, 0.08, (sx - 0.9, sy, 0.0), L.mat('#f2c84a', rough=0.6), seg=40)
    L.house((sx - 1, sy + 7, 0), 4.0)
    for x, y, h in [(-7, 6, 3.2), (5, 8, 3.6), (-4, 10, 3.0)]:
        L.tree((sx + x, sy + y, 0), h)
    g = _gardener((sx - 0.9, sy, 0.06), top='#ff6f91', hair='#6b3a1e', style='pony', hat=None, face_rot=0.25)
    L.drive(g['root'], 'rotation_euler', 2, '0.25+0.35*sin(frame*0.09)')
    # swaps: hair, hats, tops, each on a hand tap
    swaps = [
        (3.45, 'hair', ('puffs', '#2b2222')), (3.95, 'hat', 'straw'), (4.45, 'top', '#3ec7b6'),
        (4.95, 'hair', ('spiky', '#ff8fc4')), (5.25, 'hat', 'flowers'), (5.55, 'top', '#ffd93b'),
    ]
    _show(g['hair'], 0.0, 3.45)
    _show(g['top'], 0.0, 4.45)
    for t, what, val in swaps:
        if what == 'hair':
            o = _hair(g['hairs'], val[0], val[1])
        elif what == 'hat':
            o = _hat(g['hats'], val)
        else:
            o = _top(g['tops'], val)
        nxt = [s[0] for s in swaps if s[1] == what and s[0] > t]
        _show(o, t, nxt[0] if nxt else None)
        L.sound(t, 'sparkle')
    # the option chips on the right, and a hand tapping them
    chips = [('#2b2222', 3.45), ('#f2d27a', 3.95), ('#3ec7b6', 4.45), ('#ff8fc4', 4.95), ('#ff6f91', 5.25), ('#ffd93b', 5.55)]
    panel = L.empty((5.2, 0.6, 0), L.Ctx.hud, name='Chips')
    L.pill(4.6, 4.0, (0, 0, -0.1), L.toon('#fff8ec', 0.9), panel, 0.1, r=0.5)
    L.pill(4.76, 4.16, (0.07, -0.1, -0.2), L.toon(L.INK, 1.0), panel, 0.08, r=0.55)
    lab = L.text('Make YOU', 0.42, (0, 1.45, 0.05), L.toon(L.INK, 0.8), rot=(0, 0, 0), parent=panel, extrude=0.05)
    del lab
    spots = []
    for i, (c, t) in enumerate(chips):
        x = -1.25 + (i % 3) * 1.25
        y = 0.35 - (i // 3) * 1.3
        L.cyl(0.46, 0.08, (x, y, 0.05), L.toon(L.INK, 1.0), (PI / 2, 0, 0), panel, seg=24).rotation_euler = (0, 0, 0)
        L.cyl(0.4, 0.1, (x, y, 0.1), L.toon(c, 0.85), (0, 0, 0), panel, seg=24)
        spots.append((5.2 + x, 0.6 + y))
    L.hud_obj(panel)
    L.pop(panel, 2.95, 0.3, 1.0, out=5.75, out_dur=0.15)
    hand = L.tap_hand(L.Ctx.hud)
    pts = [(3.05, (8.6, -4.6, 0.5))]
    taps = []
    for (c, t), (x, y) in zip(chips, spots):
        pts.append((t - 0.18, (x, y, 0.5)))
        pts.append((t, (x, y, 0.5)))
        taps.append(t)
    pts.append((5.85, (8.6, -4.6, 0.5)))
    L.tap_path(hand, pts, taps)
    L.key(hand, 5.86, scale=1.0)
    L.key(hand, 5.9, scale=0.0001)
    for t in taps:
        L.sound(t, 'tap')


def _shop():
    sx, sy = SHOP
    L.box((40, 14, 0.1), (sx + 4, sy, -0.05), L.mat('#f2ece0', rough=0.6), bevel=0)
    for i in range(20):
        L.box((1.0, 14, 0.012), (sx - 14 + i * 2, sy, 0.006), L.mat('#e2d8c6', rough=0.6), bevel=0)
    wall = L.mat('#fff4dc', rough=0.8)
    L.box((40, 0.3, 4.5), (sx + 4, sy + 3.4, 2.25), wall, bevel=0)
    L.box((40, 0.3, 4.5), (sx + 4, sy - 3.4, 2.25), wall, bevel=0)
    L.box((0.3, 7.1, 4.5), (sx + 16, sy, 2.25), wall, bevel=0)
    L.box((0.32, 7.12, 0.5), (sx + 15.98, sy, 4.3), L.mat('#3ab88a', rough=0.5), bevel=0)
    L.text('YO MARKET', 0.9, (sx + 15.8, sy, 3.3), L.mat('#3ab88a', rough=0.5), extrude=0.06, rot=(PI / 2, 0, -PI / 2))
    rnd = random.Random(9)
    flowers = [('#ff6f91', '#ff6f91'), ('#ffd23a', '#ffd23a'), ('#9a6ae0', '#9a6ae0'), ('#e8283c', '#e8283c'), ('#ff9f43', '#ff9f43'), ('#ffffff', '#ffd23a')]
    # shelves on both sides of the aisle
    for side, y0 in ((1, 1.25), (-1, -1.95)):
        for seg_ in range(5):
            bx = sx - 4 + seg_ * 3.2
            L.box((3.1, 0.6, 0.05), (bx, sy + y0, 2.15), L.mat('#3ab88a', rough=0.5), bevel=0.01)
            L.box((3.1, 0.05, 2.15), (bx, sy + y0 + side * 0.3, 1.08), L.mat('#f4f0e8', rough=0.7), bevel=0)
            for lv, z in enumerate((0.15, 0.68, 1.21, 1.74)):
                L.box((3.1, 0.6, 0.04), (bx, sy + y0, z - 0.02), L.mat('#ffffff', rough=0.5), bevel=0.005)
                L.box((3.1, 0.03, 0.08), (bx, sy + y0 - side * 0.3, z - 0.04), L.mat('#3ab88a', rough=0.5), bevel=0.005)
                if side == 1:
                    for k in range(9):
                        c = flowers[(seg_ * 4 + lv + k // 3) % len(flowers)]
                        _packet(c[0], c[1], (bx - 1.35 + k * 0.34, sy + y0 - 0.12, z), rot=(0, 0, rnd.uniform(-0.06, 0.06)))
                else:
                    for k in range(5):
                        if lv == 0:
                            _pot((bx - 1.2 + k * 0.6, sy + y0, z), 0.16, 0.24, ['#e07a4a', '#4aa8ff', '#ff6f91'][k % 3])
                        else:
                            L.box((0.36, 0.2, 0.42), (bx - 1.2 + k * 0.6, sy + y0, z + 0.21), L.mat(['#8a5a3a', '#c8a060', '#6aa0d8'][(k + lv) % 3], rough=0.7), bevel=0.04)
    # price tags
    for k in range(5):
        _price('$%d' % (3 + k % 4), (sx - 4 + k * 3.2, sy + 1.25 - 0.33, 0.62))
    # the gardener pushing the trolley down the aisle
    g = _gardener((0, 0, 0), top='#3ec7b6', hair='#2b2222', style='puffs', hat='straw', face_rot=PI / 2)
    _walk(g, 0.5, 0.45)
    for arm in g['arms']:
        for fc_path in list(arm.animation_data.drivers):
            arm.driver_remove(fc_path.data_path, fc_path.array_index)
        arm.rotation_euler = (-1.25, 0, 0)
    tr, basket = _trolley((0, 0, 0), rot=(0, 0, 0))

    def gx(t):
        return sx - 4.0 + max(0.0, min(t, 10.0) - 5.9) * 1.25 + 0.0
    L.bake(g['root'], lambda t: {'loc': (gx(t), sy - 0.35, 0)}, 5.8, 10.05)
    L.bake(tr, lambda t: {'loc': (gx(t) + 1.05, sy - 0.35, 0)}, 5.8, 10.05)
    # three packets get tapped and fly into the trolley; the bill climbs
    picks = [(6.7, '#ff6f91'), (7.7, '#ffd23a'), (8.7, '#9a6ae0')]
    bill = [(5.95, '$0'), (7.25, '$4'), (8.25, '$7'), (9.25, '$12')]
    for i, (t, body) in enumerate(bill):
        t1 = bill[i + 1][0] if i + 1 < len(bill) else 10.0
        p = _hud_pill('TROLLEY ' + body, 4.9, 3.3, '#ff6f91' if i else '#3a4a6a', size=0.6, name='Bill')
        _show(p, t, t1)
    hand = L.tap_hand(L.Ctx.hud)
    pts = [(6.0, (8.6, -4.6, 0.5))]
    taps = []
    for i, (t, col) in enumerate(picks):
        # the packet on the top-right shelf, just ahead of the trolley
        wp = (gx(t) + 2.3, sy + 1.25 - 0.12, 1.21 + 0.14)
        hx, hy = _proj(t, wp)
        pts += [(t - 0.3, (hx + 0.1, hy - 0.1, 0.5)), (t, (hx, hy, 0.5)), (t + 0.25, (hx + 0.4, hy - 0.5, 0.5))]
        taps.append(t)
        L.sound(t, 'tap')
        pk = _packet(col, col, wp)
        L.key(pk, 0, scale=0.0001)
        L.key(pk, t - 0.01, scale=0.0001)
        L.key(pk, t, scale=1.3)
        L.set_interp(pk, 'CONSTANT', 'scale')

        def fly(tt, t=t, wp=wp, i=i):
            u = _smooth(0, 1, t, t + 0.5, tt)
            dest = (gx(tt) + 1.05 + (i - 1) * 0.2, sy - 0.35 + (i % 2) * 0.12, 0.6 + i * 0.03)
            p = _lerp3(wp, dest, u)
            return {'loc': (p[0], p[1], p[2] + math.sin(u * PI) * 0.6), 'rot': (0, 0, u * 4)}
        L.bake(pk, fly, t, 10.05, rot=True)
        L.key(pk, t + 0.5, scale=1.3)
        L.key(pk, t + 0.55, scale=0.8)
        L.sound(t + 0.5, 'coin')
    pts.append((9.95, (8.6, -4.6, 0.5)))
    L.tap_path(hand, pts, taps)
    L.key(hand, 9.96, scale=1.0)
    L.key(hand, 10.0, scale=0.0001)
    # a sign over the aisle
    sign = L.empty((sx + 9.0, sy - 0.35, 3.0), rot=(0, 0, -PI / 2), name='AisleSign')
    for y in (-1.3, 1.3):
        L.cyl(0.02, 1.6, (sx + 9.0, sy - 0.35 + y, 4.1), L.mat('#9aa4b0', metal=0.6), seg=6)
    L.box((4.2, 0.1, 0.75), (0, 0, 0), L.mat('#ff6f91', rough=0.5), bevel=0.05, parent=sign)
    L.text('Flowers & Fruits', 0.4, (0, -0.07, 0), L.mat('#ffffff', emit=0.4), extrude=0.04, parent=sign)


def _garden():
    """The garden: soil squares with stone edging, pots, Digby and the gardener.
    Used for the squash, the dig, the picking and the closing challenge."""
    gx, gy = GARDEN
    _ground(gx, gy, 22)
    L.house((gx - 1, gy + 9, 0), 5.0)
    for x, y, h in [(-8, 6, 3.4), (8, 7, 3.8), (-10, -1, 3.0), (10, 0, 3.2), (3, 12, 3.6)]:
        L.tree((gx + x, gy + y, 0), h)
    for i in range(3):
        L.cloud((gx - 10 + i * 10, gy + 34, 10 + i), 2.0)
    C = 1.5
    soil = L.mat('#6b4426', rough=1)
    stone = L.mat('#c8c0b0', rough=0.9)

    def cc(c, r):
        return (gx + (c - 1) * C, gy + (r - 1) * C, 0.08)

    for c in range(3):
        for r in range(3):
            L.box((C - 0.06, C - 0.06, 0.08), (cc(c, r)[0], cc(c, r)[1], 0.04), soil, bevel=0.02)
    # the new strip Digby digs on the right, one square at a time
    dug = [13.3, 13.9, 14.5]
    for r, tt in enumerate(dug):
        b = L.box((C - 0.06, C - 0.06, 0.08), (cc(3, r)[0], cc(3, r)[1], 0.04), soil, bevel=0.02)
        _grow(b, tt, tt + 0.4)
        for k in range(3):
            L.sound(tt - 0.4 + k * 0.2, 'dig')
    # edging stones: round the old bed, then the new strip's far side once dug
    S = (0.19, 0.15, 0.09)
    for i in range(12):
        for y in (gy - 1.5 * C - 0.15, gy + 1.5 * C + 0.15):
            L.sphere(1, (gx - 1.5 * C + i * 0.38, y, 0.06), stone, None, seg=10, scale=S)
    for i in range(12):
        L.sphere(1, (gx - 1.5 * C - 0.15, gy - 1.5 * C + i * 0.38, 0.06), stone, None, seg=10, scale=(S[1], S[0], S[2]))
        st = L.sphere(1, (gx + 2.5 * C + 0.15, gy - 1.5 * C + i * 0.38, 0.06), stone, None, seg=10, scale=(S[1], S[0], S[2]))
        _grow(st, 15.0 + i * 0.02, 15.25 + i * 0.02, (S[1], S[0], S[2]))
    for i in range(4):
        for y in (gy - 1.5 * C - 0.15, gy + 1.5 * C + 0.15):
            st = L.sphere(1, (gx + 1.5 * C + 0.1 + i * 0.38, y, 0.06), stone, None, seg=10, scale=S)
            _grow(st, 15.0 + i * 0.03, 15.25 + i * 0.03, S)

    # the bed: strawberries (picked later), lavender, and one crowded pot
    plan = {(0, 0): 'straw', (2, 0): 'lav', (0, 1): 'lav', (1, 1): 'straw', (2, 1): 'lav',
            (0, 2): 'straw', (1, 2): 'straw', (2, 2): 'straw'}
    colors = ['#ff6f91', '#4aa8ff', '#ffd23a', '#e07a4a', '#3ec7b6']
    berries = {}
    for i, ((c, r), kind) in enumerate(sorted(plan.items())):
        p, top = _pot(cc(c, r), 0.3, 0.4, colors[i % len(colors)])
        holder = L.empty((0, 0, top), p)
        if kind == 'lav':
            _lavender(holder, -2, -0.5, seed=30 + i)
        else:
            _, bs = _strawberry(holder, -2, -0.5, seed=40 + i)
            berries[(c, r)] = (p, bs)

    # 1) the squash: three sunflowers crammed in one pot, drooping, stars falling
    sq, top = _pot(cc(1, 0), 0.4, 0.5, '#9a6ae0')
    for i, (ox, oy) in enumerate([(-0.14, -0.08), (0.14, -0.08), (0.0, 0.14)]):
        base = L.empty((ox, oy, top), sq)
        _sunflower(base, -2.0, -0.1, 1.35 - i * 0.1, seed=10 + i)
        r0 = (oy * 1.0, -ox * 1.4, 0)
        L.key(base, 0, rot=r0)
        L.key(base, 10.4, rot=r0)
        L.key(base, 11.6, rot=(oy * 2.8, -ox * 4.0, 0))
    L.sound(10.5, 'uhoh')
    s5 = _stars(5, 0, 1.0, 0.42, name='Stars5')
    _show(s5, 10.0, 11.0)
    s2 = _stars(2, 0, 1.0, 0.42, name='Stars2')
    _show(s2, 11.0, 12.7)
    L.sound(11.0, 'whoosh')
    warn = _hud_pill('TOO CLOSE!', 0, 2.6, '#e03131', size=0.75, name='Warn')
    L.pop(warn, 10.25, 0.3, 1.0, out=12.5, out_dur=0.2)
    L.drive(warn, 'rotation_euler', 2, '0.05*sin(frame*0.9)')
    # after the cut the crowded pot keeps one happy sunflower ...
    _show(sq, 0.0, 12.7)
    one, top = _pot(cc(1, 0), 0.4, 0.5, '#9a6ae0')
    _sunflower(L.empty((0, 0, top), one), -2.0, -0.1, 1.5, seed=10)
    _show(one, 12.7)
    # ... and the other two get pots of their own in the new strip as it's dug
    for r, (tt, col) in enumerate(zip(dug, ['#ffd23a', '#4aa8ff', '#ff6f91'])):
        p, top = _pot(cc(3, r), 0.32, 0.44, col)
        _sunflower(L.empty((0, 0, top), p), -2.0, -0.1, 1.3 + 0.15 * (r % 2), seed=20 + r)
        L.pop(p, tt + 0.45, 0.35, 1.0)
        L.sound(tt + 0.45, 'sparkle')
    # Digby digging the new strip
    dg = _gardener((0, 0, 0), skin='#c98b5f', top='#ffffff', legs='#4a7ad8', hair='#4b2f20', style='spiky', hat='cap',
                   face_rot=PI / 2 + 0.5, name='Digby')
    shovel = L.empty((0.0, -0.25, 0.85), dg['body'], name='Shovel')
    L.cyl(0.025, 1.2, (0, 0, -0.1), L.mat('#a0703c', rough=0.7), parent=shovel, seg=8)
    L.box((0.22, 0.04, 0.28), (0, 0, -0.75), L.mat('#9aa4b0', rough=0.3, metal=0.7), bevel=0.02, parent=shovel)
    L.drive(shovel, 'rotation_euler', 0, '0.5+0.45*sin(frame*0.5)')
    L.drive(dg['body'], 'rotation_euler', 0, '0.15+0.12*sin(frame*0.5)')

    def dpos(t):
        r = _steps(t, [(12.6, 0.0), (13.6, 1.0), (14.2, 2.0)], 0.35)
        return (gx + 2 * C + 1.15, gy + (r - 1) * C, 0)
    L.bake(dg['root'], lambda t: {'loc': dpos(t)}, 12.6, 15.7)
    _show(dg['root'], 12.7, 15.6)
    dirt = L.mat('#7a4f2e', rough=1)
    rnd = random.Random(4)
    for i in range(16):
        t0 = 12.95 + i * 0.12
        d = L.sphere(1, (0, 0, 0), dirt, None, seg=8, scale=(0.07, 0.07, 0.06))
        base = dpos(t0)
        vx, vy = rnd.uniform(-0.8, -0.2), rnd.uniform(-0.6, 0.6)

        def arc(t, base=base, t0=t0, vx=vx, vy=vy):
            s_ = t - t0
            return {'loc': (base[0] - 0.9 + vx * s_, base[1] + vy * s_, 0.3 + 3.0 * s_ - 6.0 * s_ * s_)}
        L.bake(d, arc, t0, t0 + 0.55, step=1)
        _show(d, t0, t0 + 0.55, (0.07, 0.07, 0.06))
    dig_sign = _hud_pill('BIGGER GARDEN!', 0, 2.6, '#a8743a', size=0.6, name='DigSize')
    L.pop(dig_sign, 15.0, 0.3, 1.0, out=15.5, out_dur=0.08)
    L.sound(15.0, 'ding')

    # 2) picking: the gardener walks along the back, facing us, picking berries
    gd = _gardener((0, 0, 0), top='#ff6f91', hair='#6b3a1e', style='pony', hat='flowers', face_rot=0.45)
    _walk(gd, 0.55, 0.4)
    picks = [(16.15, (0, 2)), (17.35, (1, 2)), (18.55, (2, 2))]

    def gpos(t):
        return (_picker_x(t), gy + 1.5 * C + 0.55, 0)
    L.bake(gd['root'], lambda t: {'loc': gpos(t)}, 15.5, 19.7)
    _show(gd['root'], 15.6, 19.6)
    money = [(15.6, '$12'), (16.45, '$22'), (17.65, '$36'), (18.85, '$50')]
    for i, (t, body) in enumerate(money):
        t1 = money[i + 1][0] if i + 1 < len(money) else 19.6
        p = _hud_pill(body, -6.3, 3.4, '#2f9e44', size=0.75, name='Money')
        _show(p, t, t1)
        if i:
            L.sound(t, 'coin')
    for (t, cr), gain in zip(picks, ['+$10', '+$14', '+$14']):
        p, bs = berries[cr]
        for j, b in enumerate(bs):
            L.key(b, 0, scale=1.0)
            L.key(b, t - 0.01 + j * 0.05, scale=1.0)
            L.key(b, t + 0.2 + j * 0.05, scale=1.4)
            L.key(b, t + 0.35 + j * 0.05, scale=0.0001)
        pp = p.location
        for j in range(3):
            cn = L.coin((0, 0, 0), 0.16)
            L.bake(cn, lambda tt, pp=pp, t=t, j=j: {'loc': (pp[0] + (j - 1) * 0.25, pp[1] - 0.1,
                                                         0.7 + 1.6 * _smooth(0, 1, t + 0.15, t + 0.9, tt))}, t + 0.1, t + 1.0, step=2)
            L.pop(cn, t + 0.15 + j * 0.06, 0.2, 1.0, out=t + 0.8, out_dur=0.15)
            L.spin(cn, 0.3, axis=2, base=j)
        hx, hy = _proj(t + 0.3, (pp[0], pp[1], 1.4))
        hx, hy = hx + 1.6, hy + 0.2
        g = _hud_pill(gain, hx, hy, '#ffd23a', L.INK, size=0.6, name='Gain')
        L.pop(g, t + 0.3, 0.25, 1.0, out=t + 1.1, out_dur=0.2)
        L.bake(g, lambda tt, t=t, hx=hx, hy=hy: {'loc': (hx, hy + 0.9 * _smooth(0, 1, t + 0.3, t + 1.3, tt), 0)},
               t + 0.3, t + 1.35, step=2)
    # baking: a tray of jam toast on a little table at the front
    tb = L.empty((gx + 4.5, gy + 1.2, 0), rot=(0, 0, 0.35), name='Table')
    wood = L.mat('#c8905a', rough=0.7)
    L.box((1.0, 0.6, 0.06), (0, 0, 0.62), wood, bevel=0.02, parent=tb)
    for x in (-0.42, 0.42):
        for y in (-0.22, 0.22):
            L.cyl(0.03, 0.6, (x, y, 0.3), wood, parent=tb, seg=8)
    tray = L.empty((0, 0, 0.66), tb, name='Tray')
    L.cyl(0.36, 0.03, (0, 0, 0), L.mat('#ffffff', rough=0.3), parent=tray, seg=32)
    for k in range(3):
        a = k * 2.1
        L.box((0.2, 0.2, 0.05), (math.cos(a) * 0.17, math.sin(a) * 0.17, 0.04), L.mat('#e0a45a', rough=0.8), bevel=0.03, parent=tray)
        L.box((0.16, 0.16, 0.02), (math.cos(a) * 0.17, math.sin(a) * 0.17, 0.075), L.mat('#d8283c', rough=0.3), bevel=0.01, parent=tray)
    L.pop(tray, 17.9, 0.35, 1.4)
    L.sound(17.9, 'ding')
    L.key(tb, 0, scale=0.0001)
    L.key(tb, 15.55, scale=0.0001)
    L.key(tb, 15.6, scale=1.0)
    L.set_interp(tb, 'CONSTANT', 'scale')
    return C


def _still():
    sx, sy = STILL
    _ground(sx, sy, 16, '#8ad06a')
    L.house((sx - 3, sy + 6, 0), 4.0)
    for x, y, h in [(-6, 5, 3.2), (5, 6, 3.4)]:
        L.tree((sx + x, sy + y, 0), h)
    L.box((3.2, 1.2, 0.1), (sx, sy, 0.92), L.mat('#a0703c', rough=0.7), bevel=0.03)
    for x in (-1.45, 1.45):
        for y in (-0.5, 0.5):
            L.cyl(0.05, 0.9, (sx + x, sy + y, 0.45), L.mat('#8a5a2e', rough=0.7), seg=10)
    copper = L.mat('#d8844a', rough=0.25, metal=0.8)
    L.sphere(1, (sx - 0.5, sy + 0.1, 1.3), copper, None, seg=28, scale=(0.34, 0.34, 0.36))
    L.cone(0.16, 0.35, (sx - 0.5, sy + 0.1, 1.75), copper, seg=20, r2=0.4)
    L.tube([(sx - 0.5, sy + 0.1, 1.92), (sx - 0.2, sy + 0.1, 2.0), (sx + 0.3, sy + 0.1, 1.6), (sx + 0.45, sy + 0.1, 1.3)], 0.03, copper)
    L.cyl(0.16, 0.08, (sx - 0.5, sy + 0.1, 0.99), L.glow('#ff7a2a', 2.5), seg=20)
    # three lavender bunches fly into the still
    for i, t in enumerate((19.9, 20.3, 20.7)):
        bunch = L.empty((0, 0, 0), name='Bunch')
        _lavender(bunch, -2, -1, n=5, seed=50 + i, h=0.45)
        start = (sx - 2.4 + i * 0.2, sy - 0.8, 1.0)

        def toss(tt, t=t, start=start):
            u = _smooth(0, 1, t, t + 0.45, tt)
            p = _lerp3(start, (sx - 0.5, sy + 0.1, 1.65), u)
            return {'loc': (p[0], p[1], p[2] + math.sin(u * PI) * 0.7), 'rot': (0, 0, tt * 3)}
        L.bake(bunch, toss, 19.5, 21.4, rot=True)
        L.key(bunch, 0, scale=0.0001)
        L.key(bunch, 19.55, scale=0.0001)
        L.key(bunch, 19.6, scale=1.0)
        L.key(bunch, t + 0.42, scale=1.0)
        L.key(bunch, t + 0.47, scale=0.0001)
        L.set_interp(bunch, 'CONSTANT', 'scale')
        L.sound(t + 0.45, 'tap')
    # the bottle: glass with glowing purple perfume, popping up with sparkles
    bottle = L.empty((sx + 0.55, sy - 0.1, 0.97), name='Bottle')
    L.sphere(1, (0, 0, 0.22), L.mat('#e8f4ff', rough=0.05, alpha=0.35, spec=0.8), bottle, seg=24, scale=(0.2, 0.2, 0.22))
    L.sphere(1, (0, 0, 0.19), L.glow('#b07aff', 1.1), bottle, seg=20, scale=(0.16, 0.16, 0.15))
    L.cyl(0.06, 0.12, (0, 0, 0.46), L.mat('#e8f4ff', rough=0.05, alpha=0.4), parent=bottle, seg=16)
    L.sphere(0.09, (0, 0, 0.57), L.mat('#ffd23a', rough=0.3, metal=0.6), bottle, seg=14)
    L.pop(bottle, 21.3, 0.45, 1.7, spin=1.2)
    L.spin(bottle, 0.03, axis=2)
    L.sound(21.3, 'sparkle')
    L.lamp((sx + 0.55, sy - 0.5, 1.5), 25, '#c09aff', 0.2)
    for i in range(8):
        a = i / 8 * 2 * PI
        st = L.star_mesh(5, 0.07, 0.03, 0.02, (sx + 0.55 + math.cos(a) * 0.55, sy - 0.3, 1.5 + math.sin(a) * 0.45), L.glow('#fff1a8', 3), (PI / 2, 0, 0))
        L.pop(st, 21.4 + i * 0.05, 0.25, 1.0, out=22.2, out_dur=0.15)
    val = _hud_pill('PERFUME  $37!', 0, 3.2, '#9a6ae0', size=0.7, name='PerfumeValue')
    L.pop(val, 21.55, 0.3, 1.0, out=22.3, out_dur=0.1)
    L.sound(21.55, 'coin')
    st5 = _stars(5, 0, 1.9, 0.36, name='PerfumeStars')
    L.pop(st5, 21.75, 0.25, 1.0, out=22.3, out_dur=0.1)


def _night():
    nx, ny = NIGHT
    dome = L.sphere(1, (nx, ny, 0), L.glow('#0e1440', 1.0), None, seg=32, scale=(12, 12, 12))
    dome.visible_shadow = False
    rnd = random.Random(8)
    for i in range(70):
        a = rnd.uniform(0.2, PI - 0.2)
        h = rnd.uniform(0.15, 1.0)
        p = (nx + math.cos(a) * 11 * math.cos(h * 1.2), ny + math.sin(a) * 11 * math.cos(h * 1.2), 11 * math.sin(h * 1.2))
        L.sphere(0.04 + rnd.random() * 0.05, p, L.glow('#ffffff', 3.0), None, seg=6)
    L.sphere(0.9, (nx + 4.5, ny + 9.5, 5.5), L.glow('#fff6d0', 2.0), None, seg=24)
    L.disc(12, (nx, ny, 0.01), L.mat('#1e3a22', rough=1))
    pot, top = _pot((nx, ny, 0.01), 0.3, 0.42, '#6a4a8a')
    sprout = L.empty((0, 0, top), pot, name='Mystery')
    L.cyl(0.015, 0.25, (0, 0, 0.12), L.mat('#6ad06a', emit=0.5), parent=sprout, seg=8)
    bud = L.sphere(1, (0, 0, 0.28), L.glow('#ffe066', 3.0), sprout, seg=18, scale=(0.06, 0.06, 0.08))
    L.drive(bud, 'scale', 0, '0.06+0.012*sin(frame*0.4)')
    L.drive(bud, 'scale', 1, '0.06+0.012*sin(frame*0.4)')
    for side in (0, PI):
        _leaf(sprout, (0, 0, 0.1), side, 0.5, 0.12, 0.07, '#7ad65a')
    L.lamp((nx, ny - 0.3, top + 0.4), 25, '#ffe066', 0.1)
    L.lamp((nx - 2, ny - 3, 3), 80, '#8aa0ff', 0.6)
    q = _hud_pill('?', 3.6, 1.6, '#3a4a6a', size=0.9, name='Q')
    L.pop(q, 23.0, 0.3, 1.0, out=24.3, out_dur=0.1)
    L.drive(q, 'location', 1, '1.6+0.12*sin(frame*0.3)')


@ad('yo-garden', title='Yo Garden', url='yo-garden/', icon='yo-garden', tint='#2f9e44', tint2='#8ce99a',
    seconds=30, scene_end=END, captions=[],
    end_voice="Play Yo Garden, free, in Greta's Space!",
    music=dict(bpm=112, root=65, seed=3, lead='bell'),
    music_cut=(22.45, 24.35), play_now=True, poster=21.9)
def yo_garden():
    L.sky('#5ab8ff', '#e8f8ff')
    L.sun((0.75, 0.15, 0.6), energy=3.6)
    _hook()
    _studio()
    _shop()
    _garden()
    _still()
    _night()
    L.cam_follow(_cam, 0.0, END)
    # the story, said out loud
    L.caption('77 days!', 0.35, 2.75, spoken='Seventy-seven days of growing!')
    L.caption('Make YOU!', 2.95, 5.85, spoken='Make your own gardener!', plate='#ff6f91')
    L.caption('Shop at Yo Market!', 6.05, 9.95, spoken='Push your trolley round Yo Market!', plate='#3a4a6a')
    L.caption('Uh oh...', 10.1, 12.65, spoken='Uh oh! Too close together!', plate='#e03131')
    L.caption('Dig it bigger!', 12.8, 15.55, spoken='Pay Digby to dig it bigger!', plate='#a8743a')
    L.caption('Pick! Bake! Sell!', 15.7, 19.55, spoken='Pick, bake, and sell!', plate='#2f9e44')
    L.caption('Only the best make perfume', 19.7, 22.35, spoken='The best flowers make perfume!', plate='#9a6ae0', size=1.0)
    L.caption('What grows tomorrow...?', 22.5, 24.35, spoken='But what will grow by tomorrow?', plate='#3a4a6a')
    L.caption('Can YOU grow 5 stars?', 24.45, END - 0.05, spoken='Can you grow a five-star garden?', plate='#ff9f43')
