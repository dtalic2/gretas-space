"""30-second story ads for Milbil Town 3D, Milbil Cafe, Milbil Cooking and
Lunchbox Simulator, built like the Milbil Clash hook ad (scenes_snakes.py):
a shock, a fail, a turn, how to play with a tapping hand, numbers that climb,
a payoff, a cliffhanger with the music stopped, and a challenge. Each one
replaces that game's 15 s ad in scenes_milbils.py (make_ad.py loads story
files after scene files).

Everything shown is in the game: see each game's README.
"""
import math
import random

import bpy
from mathutils import Vector

import adlib as L
import hooklib as H
import scenes_milbils as M
from adlib import ad

PI = math.pi
UP = (PI / 2, 0, 0)
V = Vector
END = 25.5      # the story runs to here, then the end card to 30 s
HIDE = (1e-4, 1e-4, 1e-4)


# ------------------------------------------------------------------ helpers

def proj(shot, t, p):
    """Where the world point p shows on the HUD (16 x 9 units, 0 in the
    middle) at time t, for a camera shot fn(t) -> (cam, look)."""
    cam, look = shot(t)
    cam, look, p = V(cam), V(look), V(p)
    q = (look - cam).to_track_quat('-Z', 'Y')
    v = q.inverted() @ (p - cam)
    k = L.LENS / 36.0 * 16.0
    return (v.x / -v.z * k, v.y / -v.z * k)


def new_hand(t_in, t_out, at, scale=0.8):
    """A tapping hand that pops in at t_in at HUD point at, and away at t_out."""
    h = H.hand(scale=scale)
    L.key(h, t_in, loc=(at[0], at[1], 1.2))
    L.pop(h, t_in, 0.25, scale, out=t_out, out_dur=0.15)
    return h


def move(h, t, xy):
    L.key(h, t, loc=(xy[0], xy[1], 1.2))


def press(h, t, xy, hold=0.0, to=None, sound=True, glide=0.18):
    """The hand glides to xy, taps it at t; with to, it drags there over hold."""
    move(h, t - glide, xy)
    move(h, t, xy)
    H.tap(h, t, xy[0], xy[1], hold=hold, sound=sound)
    if to is not None:
        move(h, t + hold, to)
        H.sfx(t + 0.02, 'swoosh')


def route(obj, keys, rot=None):
    """Bake a move through keys [(t, loc) or (t, loc, hop)]: eased between
    them, hopping hop high on the way to that key. rot(t) can add a rotation."""
    ks = [(k[0], tuple(k[1]), k[2] if len(k) > 2 else 0.0) for k in sorted(keys, key=lambda k: k[0])]

    def fn(t):
        if t <= ks[0][0]:
            p = ks[0][1]
        elif t >= ks[-1][0]:
            p = ks[-1][1]
        else:
            for (ta, pa, _), (tb, pb, hb) in zip(ks, ks[1:]):
                if t <= tb:
                    k = H.span(t, ta, tb)
                    q = H.lerp(pa, pb, k)
                    p = (q[0], q[1], q[2] + hb * 4 * k * (1 - k))
                    break
        out = {'loc': p}
        if rot:
            out['rot'] = rot(t)
        return out
    L.bake(obj, fn, ks[0][0], ks[-1][0], rot=bool(rot))


def drop(obj, t0, land, h=3.0, dur=0.4, size=1.0):
    """Fall from h above land at t0, with a little bounce (a story-length
    copy of scenes_milbils._drop)."""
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
    L.bake(obj, fn, max(0.0, t0 - 0.05), t0 + dur + 0.9)
    L.pop(obj, t0, 0.15, size)


def burst(center, t0, n=14, color='#ffd43b', r=1.6, size=0.12, rnd=None, glow_s=3.0, up=0.6):
    """Sparkles flying out from center at t0 (scenes_milbils._burst, any time)."""
    rnd = rnd or random.Random(1)
    m = L.glow(color, glow_s) if glow_s else L.mat(color, rough=0.4)
    for i in range(n):
        a = 2 * PI * i / n + rnd.uniform(-0.2, 0.2)
        el = rnd.uniform(-0.4, 1.0)
        d = (math.cos(a) * math.cos(el), math.sin(a) * math.cos(el) * 0.5, math.sin(el) + up)
        h = L.empty(center)
        L.sphere(size, (0, 0, 0), m, h, seg=10)
        L.bake(h, lambda t, d=d: {'loc': (center[0] + d[0] * r * H.ease((t - t0) / 0.5),
                                          center[1] + d[1] * r * H.ease((t - t0) / 0.5),
                                          center[2] + d[2] * r * H.ease((t - t0) / 0.5) - 0.6 * max(0, t - t0) ** 2)},
               t0, t0 + 0.9)
        L.pop(h, t0, 0.1, 1.0, out=t0 + 0.55, out_dur=0.25)


def sign(body, loc, t0=None, t1=None, size=0.3, plate='#ffffff', color=None, fnt='chewy', face=True, w=None):
    """A sign (scenes_milbils._label) that turns to the camera and pops in."""
    s = M._label(body, loc, color=color or (L.INK if plate in ('#ffffff', '#fff9db') else '#ffffff'),
                 size=size, plate=plate, fnt=fnt, w=w)
    if face:
        L.billboard(s)
    if t0 is not None:
        L.pop(s, t0, 0.3, 1.0, out=t1, out_dur=0.15)
    return s


def word(body, loc, t0, t1=None, size=0.5, color='#ffe066', fnt='chewy', face=True):
    """Words that pop up in the world (+3, Yum!, Thanks!)."""
    root = L.empty(loc, name='Word')
    L.text(body, size, (0, 0, 0), L.toon(color, 0.6), fnt, extrude=0.12, outline=L.INK, outline_w=0.08,
           rot=(0, 0, 0), parent=root)
    if face:
        L.billboard(root)
    L.pop(root, t0, 0.3, 1.0, out=t1, out_dur=0.15)
    if t1 is None:
        pass
    return root


def rise(obj, t0, dz=0.9, dur=0.7):
    """Float up by dz from where it is (for pop-up words and coins)."""
    p = tuple(obj.location)
    route(obj, [(t0, p), (t0 + dur, (p[0], p[1], p[2] + dz))])


def coin_up(loc, t0, r=0.25):
    c = L.coin(loc, r)
    route(c, [(t0, loc), (t0 + 0.6, (loc[0], loc[1], loc[2] + 1.1))],
          rot=lambda t: (PI / 2, 0, t * 9))
    L.pop(c, t0, 0.2, 1.0, out=t0 + 0.6, out_dur=0.15)
    return c


def tick_bubble(loc, t0, t1):
    """A white bubble with a green tick (a crop is ready)."""
    b = L.empty(loc, name='Tick')
    L.disc(0.34, (0, 0, 0), L.toon('#ffffff', 0.9), (0, 0, 0), b)
    L.disc(0.4, (0, 0, -0.03), L.toon(L.INK, 1.0), (0, 0, 0), b)
    L.tube([(-0.15, 0.0, 0.04), (-0.04, -0.12, 0.04), (0.16, 0.14, 0.04)], 0.05, L.toon('#2f9e44', 0.8), b)
    L.billboard(b)
    L.pop(b, t0, 0.3, 1.0, out=t1, out_dur=0.15)
    return b


def show(o, t0, t1=None, size=1.0):
    """Hard cut in at t0 (and out at t1)."""
    H._show(o, t0, t1, size)
    return o


def odd(n):
    return {1: '1st', 2: '2nd', 3: '3rd'}.get(n, '%dth' % n)


def commas(n):
    return '{:,}'.format(int(round(n)))


def sky_fade(sun, t0, t1, top, bottom, ambient, strength, energy, sun_color):
    """Fade the sky, its light and the sun to new colours between t0 and t1
    (day into dusk)."""
    nt = bpy.context.scene.world.node_tree
    ramp = next(n for n in nt.nodes if n.type == 'VALTORGB')
    amb = next(n for n in nt.nodes if n.type == 'BACKGROUND' and not n.inputs[0].is_linked)
    els = ramp.color_ramp.elements
    sd = sun.data

    def keyall(f):
        for el in els:
            el.keyframe_insert('color', frame=f)
        amb.inputs[0].keyframe_insert('default_value', frame=f)
        amb.inputs[1].keyframe_insert('default_value', frame=f)
        sd.keyframe_insert('energy', frame=f)
        sd.keyframe_insert('color', frame=f)
    keyall(L.F(t0))
    els[0].color = L.rgb(bottom)
    els[1].color = L.rgb(top)
    amb.inputs[0].default_value = L.rgb(ambient)
    amb.inputs[1].default_value = strength
    sd.energy = energy
    sd.color = L.rgb(sun_color)[:3]
    keyall(L.F(t1))


# ================================================================== Milbil Town 3D
# Story: a helicopter drops a visitor on your island, wanting bread - but the
# island is bare (NO BREAD?!) - NOT SO FAST! - tap a field to plant, tap to
# harvest, bake it, mail it, get paid - level up and the town grows round you
# (LEVEL 3, 6, 10, MEGA TOWN) - dusk falls, the music stops, the other islands
# glow in the sky and a rope bridge flies across - can you claim all four?

def _isle(c, r, grass='#69db7c', dirt='#a87444', cliff='#8d5b3a', rnd=None, rocks=5):
    root = L.empty(c, name='Isle')
    L.cyl(r, 0.5, (0, 0, 0.05), L.mat(grass, rough=0.9), parent=root, seg=64)
    L.cyl(r * 1.008, 0.5, (0, 0, -0.4), L.mat(dirt, rough=0.95), parent=root, seg=64)
    d = r * 0.89
    L.cone(r * 1.008, d, (0, 0, -0.65 - d / 2), L.mat(cliff, rough=0.95), (PI, 0, 0), root, seg=40)
    rnd = rnd or random.Random(int(r * 100))
    for i in range(rocks):
        a = rnd.uniform(0, 2 * PI)
        s = rnd.uniform(0.13, 0.24) * r
        L.sphere(1, (0.72 * r * math.cos(a), 0.72 * r * math.sin(a), -0.2 * r - rnd.uniform(0, 0.25 * r)),
                 L.mat(cliff, rough=1), root, seg=12, scale=(s, s, s))
    return root


def _fountain(loc):
    r = L.empty(loc, name='Fountain')
    stone = L.mat('#dee2e6', rough=0.6)
    L.cyl(0.75, 0.3, (0, 0, 0.15), stone, parent=r)
    L.cyl(0.64, 0.05, (0, 0, 0.29), L.mat('#74c0fc', rough=0.1, emit=0.4), parent=r)
    L.cyl(0.12, 0.7, (0, 0, 0.55), stone, parent=r)
    L.cyl(0.35, 0.1, (0, 0, 0.9), stone, parent=r)
    L.sphere(0.2, (0, 0, 1.05), L.mat('#a5d8ff', rough=0.1, emit=0.8), r, seg=16)
    return r


def _balloon(loc):
    r = L.empty(loc, name='PostBalloon')
    L.box((0.6, 0.6, 0.45), (0, 0, 0.22), '#c98034', bevel=0.05, parent=r)
    L.box((0.4, 0.04, 0.25), (0, -0.31, 0.25), '#ffffff', bevel=0.01, parent=r)
    L.tube([(0, 0, 0.45), (0.05, 0, 1.2), (0, 0, 1.6)], 0.015, '#495057', r)
    L.sphere(1, (0, 0, 2.1), L.mat('#ff6b6b', rough=0.35), r, seg=24, scale=(0.55, 0.55, 0.65))
    L.sphere(1, (0, 0, 2.1), L.mat('#ffffff', rough=0.35), r, seg=24, scale=(0.57, 0.12, 0.6))
    return r


def _manor(loc):
    r = L.empty(loc, name='CloudManor')
    L.box((2.0, 1.4, 1.4), (0, 0, 0.7), '#f8f9fa', bevel=0.08, parent=r)
    L.cone(1.5, 0.8, (0, 0, 1.8), L.mat('#4dabf7', rough=0.5), (0, 0, PI / 4), r, seg=4)
    for sx in (-1, 1):
        L.cyl(0.35, 2.1, (sx * 1.1, 0, 1.05), '#e7f5ff', parent=r)
        L.cone(0.45, 0.8, (sx * 1.1, 0, 2.5), L.mat('#4dabf7', rough=0.5), parent=r)
        L.box((0.3, 0.05, 0.35), (sx * 0.55, -0.71, 0.95), L.mat('#ffe066', emit=1.0), bevel=0.02, parent=r)
    L.box((0.45, 0.06, 0.75), (0, -0.72, 0.38), '#5c3d2e', bevel=0.05, parent=r)
    return r


def _sheaf(parent):
    for k in range(3):
        L.cone(0.09, 0.6, ((k - 1) * 0.1, 0, 0), L.mat('#fcc419', rough=0.6), (0, (k - 1) * 0.25, 0), parent, seg=6)


@ad('milbil-town-3d', title='Milbil Town 3D', url='milbil-town-3d/', icon='milbil-town-3d', tint='#1c7ed6', tint2='#74c0fc',
    seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook='Four islands are waiting!',
    end_voice="Play Milbil Town 3D now. It's free!",
    music=dict(bpm=122, root=64, seed=7, lead='tri'),
    poster=16.1)
def town_story():
    L.sky('#4dabf7', '#d0ebff', ambient='#cfe8ff')
    sun = L.sun((0.75, 0.2, 0.8), energy=3.4)
    rnd = random.Random(21)
    Z = 0.3                                  # the island's top

    _isle((0, 0, 0), 6.2, rnd=rnd, rocks=7)
    for (x, y, z, s) in [(-14, 6, -3, 2.2), (12, 10, -2, 1.8), (-10, -8, -5, 1.6), (15, -4, 1.5, 1.4),
                         (-6, 14, 2, 2.0), (6, -12, -6, 2.4), (-18, -2, 2, 1.5), (-24, 24, 0, 2.4)]:
        c = L.cloud((x, y, z), s)
        L.drive(c, 'location', 0, '%f+0.01*frame' % x)
    path = L.mat('#f1e3c6', rough=0.9)
    L.box((0.8, 9, 0.04), (0.6, 0, 0.31), path, bevel=0.02)
    L.box((9, 0.8, 0.04), (0, 1.4, 0.31), path, bevel=0.02)
    L.house((-3.2, 3.2, Z), 2.0, wall='#e03131', roof='#f1f3f5')
    L.box((0.55, 0.05, 0.75), (-3.2, 2.27, 0.68), '#ffffff', bevel=0.02)
    for a in (0.15, 1.2, 2.75, 3.2, 4.4, 5.9):
        L.tree((5.3 * math.cos(a), 5.3 * math.sin(a), Z), rnd.uniform(1.0, 1.5))

    # ---- fields
    plots = [(-3.6, -2.0), (-2.0, -2.0), (-3.6, -3.6), (-2.0, -3.6)]
    soil = L.mat('#7a4f2e', rough=1)
    for cx, cy in plots:
        L.box((1.4, 1.4, 0.16), (cx, cy, 0.36), soil, bevel=0.04)

    def crop(cx, cy, kind):
        c = L.empty((cx, cy, 0.44), name='Crop')
        for gx in range(3):
            for gy in range(3):
                p = (-0.45 + gx * 0.45, -0.45 + gy * 0.45)
                if kind == 'wheat':
                    L.cone(0.08, 0.6, (p[0], p[1], 0.3), L.mat('#fcc419', rough=0.6), parent=c, seg=6)
                elif kind == 'berry':
                    L.cyl(0.03, 0.3, (p[0], p[1], 0.15), '#2f9e44', parent=c, seg=6)
                    L.sphere(0.12, (p[0], p[1], 0.34), L.mat('#9b6ede', rough=0.3), c, seg=12)
                else:
                    L.cyl(0.03, 0.4, (p[0], p[1], 0.2), '#2f9e44', parent=c, seg=6)
                    L.star_mesh(r1=0.17, r2=0.08, depth=0.08, loc=(p[0], p[1], 0.5), m=L.glow('#ffe066', 2.5), parent=c)
        return c

    def grow(c, spans):
        L.key(c, 0.0, scale=HIDE)
        for tp, tr, th in spans:
            L.key(c, tp - 1 / L.FPS, scale=HIDE)
            L.key(c, tp, scale=(1, 1, 0.08))
            L.key(c, tp + 0.2, scale=(1.1, 1.1, 0.25))
            L.key(c, tr, scale=(1, 1, 1))
            L.key(c, tr + 0.12, scale=(1.08, 1.08, 1.15))
            L.key(c, tr + 0.25, scale=(1, 1, 1))
            if th:
                L.key(c, th, scale=(1, 1, 1))
                L.key(c, th + 0.12, scale=HIDE)

    T_PLANT, T_RIPE, T_CUT = (5.3, 5.75), (6.45, 6.85), (7.35, 7.8)
    grow(crop(*plots[0], 'wheat'), [(T_PLANT[0], T_RIPE[0], T_CUT[0]), (13.3, 14.3, None)])
    grow(crop(*plots[1], 'wheat'), [(T_PLANT[1], T_RIPE[1], T_CUT[1]), (13.5, 14.5, None)])
    grow(crop(*plots[2], 'berry'), [(13.15, 14.0, None)])
    grow(crop(*plots[3], 'berry'), [(13.35, 14.2, None)])
    for i in range(2):
        cx, cy = plots[i]
        tick_bubble((cx, cy, 1.55), T_RIPE[i], T_CUT[i])
        H.sfx(T_RIPE[i], 'ding')
        w = word('+3 wheat', (cx, cy - 0.4, 1.3), T_CUT[i], T_CUT[i] + 0.8, size=0.36)
        rise(w, T_CUT[i], 0.7, 0.8)
    # the starfruit field comes at level 10
    sf = L.empty((1.6, -4.4, 0))
    L.box((1.4, 1.4, 0.16), (0, 0, 0.36), soil, bevel=0.04, parent=sf)
    L.pop(sf, 15.8, 0.3)
    grow(crop(1.6, -4.4, 'star'), [(15.85, 16.5, None)])
    burst((1.6, -4.4, 1.0), 16.5, 14, '#ffe066', 1.5, 0.1, rnd)

    # ---- the bakery, the wheat that goes in and the bread that comes out
    bakery = L.empty((-0.5, -0.9, Z), name='Bakery')
    L.box((1.3, 1.1, 1.0), (0, 0, 0.5), '#ffe8cc', bevel=0.08, parent=bakery)
    L.cone(0.95, 0.6, (0, 0, 1.3), L.mat('#f08c00', rough=0.6), (0, 0, PI / 4), bakery, seg=4)
    L.box((0.2, 0.2, 0.5), (0.35, 0.2, 1.5), '#adb5bd', bevel=0.03, parent=bakery)
    L.box((0.5, 0.05, 0.4), (0, -0.56, 0.6), L.mat('#ffd43b', emit=0.8), bevel=0.04, parent=bakery)
    L.pop(bakery, 9.2, 0.4)
    burst((-0.5, -0.9, 1.4), 9.25, 12, '#ffe066', 1.4, 0.08, rnd)
    for i in range(2):
        sh = L.empty(name='Sheaf')
        _sheaf(sh)
        a = (plots[i][0], plots[i][1], 0.9)
        route(sh, [(9.4 + i * 0.15, a), (9.85 + i * 0.15, (-0.5, -0.9, 1.5), 1.2)])
        L.pop(sh, 9.4 + i * 0.15, 0.15, 1.0, out=9.82 + i * 0.15, out_dur=0.1)
        H.sfx(9.4 + i * 0.15, 'swoosh')
    P = (2.9, -2.4, 0.32)                     # the helipad
    VP = (P[0] - 1.65, P[1] - 0.45, P[2])     # where visitors wait
    breads = []
    for i in range(2):
        b = L.empty(name='Bread')
        M._bread((0, 0, 0), 0.85, b)
        above = (-0.85 + i * 0.7, -1.0, 2.55)
        route(b, [(9.9, above), (10.75 + i * 0.1, above), (11.15 + i * 0.1, (VP[0], VP[1], VP[2] + 0.8), 1.2)])
        L.pop(b, 10.0 + i * 0.3, 0.3, 1.0, out=11.15 + i * 0.1, out_dur=0.1)
        H.sfx(10.0 + i * 0.3, 'pop')
        breads.append(above)

    # ---- helipad, helicopter, visitors
    L.cyl(1.1, 0.06, P, L.mat('#868e96', rough=0.6))
    L.torus(0.95, 0.05, (P[0], P[1], P[2] + 0.04), L.mat('#ffd43b', rough=0.4, emit=0.5))
    L.text('H', 0.9, (P[0], P[1], P[2] + 0.04), L.mat('#ffffff', rough=0.5), rot=(0, 0, 0), extrude=0.02)
    heli = M._helicopter((P[0], P[1], 8))
    land = (P[0], P[1], P[2] + 0.02)

    def descend(t, t0, t1, frm):
        u = 1 - H.span(t, t0, t1)
        return {'loc': (land[0] + (frm[0] - land[0]) * u, land[1] + (frm[1] - land[1]) * u,
                        land[2] + (frm[2] - land[2]) * u ** 1.3),
                'rot': (0, -0.25 * u, 0.6 * u)}

    def heli_fn(t):
        if t < 0.95:
            return descend(t, -0.2, 0.95, (P[0] + 5, P[1] + 5, 10.0))
        if t < 11.7:
            return {'loc': land, 'rot': (0, 0, 0)}
        if t < 15.0:
            k = H.clamp01((t - 11.7) / 1.5)
            return {'loc': (land[0] + 3.0 * k * k, land[1] + 4.0 * k * k, land[2] + 4.0 * k ** 1.4),
                    'rot': (0.25 * min(1.0, k * 3), 0, -0.3 * k)}
        return descend(t, 15.0, 16.0, (P[0] + 7, P[1] - 2, 10.0))
    L.bake(heli, heli_fn, 0.0, END, rot=True)
    H.sfx(0.05, 'whoosh', dur=0.9)
    H.sfx(0.95, 'thud')
    H.shake(0.95, 0.3, 0.012)
    H.sfx(11.7, 'whoosh', dur=1.0)

    sunny = L.empty(VP, name='Sunny')
    L.billboard(L.drawing('sunny', 1.3, (0, 0, 0), parent=sunny, strength=0.95))
    L.pop(sunny, 1.0, 0.35, 1.0, out=11.5, out_dur=0.15)
    burst((VP[0], VP[1], VP[2] + 0.7), 1.0, 12, '#ffe066', 1.2, 0.07, rnd)
    H.sfx(1.0, 'sparkle')
    sign('Bread x2', (VP[0], VP[1] - 0.05, VP[2] + 1.85), 1.15, 11.2, size=0.26)
    sign('Thanks!', (VP[0], VP[1] - 0.05, VP[2] + 1.85), 11.22, 11.6, size=0.28, plate='#2f9e44')
    burst((VP[0], VP[1], VP[2] + 1.0), 11.25, 14, '#ffd43b', 1.6, 0.1, rnd)
    for k in range(3):
        coin_up((VP[0] + 0.5 * (k - 1), VP[1] - 0.4, VP[2] + 1.0), 11.25 + k * 0.08)
        H.sfx(11.25 + k * 0.1, 'coin')
    hattie = L.empty(VP, name='Hattie')
    L.billboard(L.drawing('hattie', 1.3, (0, 0, 0), parent=hattie, strength=0.95))
    L.pop(hattie, 16.1, 0.35)
    sign('Cake x1', (VP[0], VP[1] - 0.05, VP[2] + 1.85), 16.3, None, size=0.26)

    # ---- the town grows: homes, workshops and pretty things, level by level
    LV = [(8.95, 2), (13.15, 3), (13.5, 4), (13.85, 5), (14.5, 6), (14.85, 7), (15.15, 8), (15.5, 9), (15.8, 10)]
    pops = [(13.15, M._mushroom_home((-0.6, 4.3, Z))),
            (13.5, L.house((2.0, 3.9, Z), 1.3, wall='#fff3bf', roof='#5c7cfa')),
            (13.85, _fountain((0.6, 1.4, Z + 0.03))),
            (14.0, _balloon((4.0, -0.6, Z))),
            (14.5, M._sky_tower((4.3, 2.0, Z))),
            (15.15, L.house((-4.7, 0.4, Z), 1.2, wall='#fff0f6', roof='#d6336c')),
            (15.5, _manor((-2.3, 0.9, Z)))]
    for t, o in pops:
        L.pop(o, t, 0.4)
        H.sfx(t, 'pop')
    for t, x, y, h in [(13.15, -0.6, 4.3, 1.6), (14.5, 4.3, 2.0, 3.0), (15.5, -2.3, 0.9, 2.6)]:
        burst((x, y, h), t + 0.15, 12, '#ffffff', 1.6, 0.09, rnd)
    for i, (x, y) in enumerate([(1.25, -1.0), (1.25, 2.4), (-0.05, 2.4), (-0.05, -2.9), (1.25, -3.0), (3.0, 0.9),
                                (-1.6, 1.95)]):
        L.pop(M._lantern((x, y, Z)), 14.85 + i * 0.06, 0.3)
    walkers = [((-1.5, 2.6), '#ffffff', '#7048e8', 0.0)]
    walkers += [((2.4, 1.1), '#fff3bf', '#f08c00', 15.15), ((-1.0, -2.7), '#e3fafc', '#1098ad', 15.2),
                ((3.2, -0.6), '#fff0f6', '#d6336c', 15.25)]
    for i, ((x, y), col, line, t0) in enumerate(walkers):
        m = L.milbil(col, line, 0.7, arms='down')
        M._walk(m, lambda t, x=x, y=y, i=i: (x + 0.5 * math.sin(t * 0.6 + i), y + 0.35 * math.sin(t * 0.9 + i * 2), Z),
                0.0, END, hop=0.05)
        if t0:
            L.pop(m, t0, 0.3)

    # ---- the other islands, out in the sky (grey until they are claimed)
    MR = V((-13.0, 14.0, 4.0))
    grey = dict(grass='#adb5bd', dirt='#868e96', cliff='#6c757d')
    mr_grey = _isle(MR, 3.8, rocks=4, **grey)
    show(mr_grey, 18.3, 20.65)
    mr = _isle(MR, 3.8, rocks=4)
    for a, s in ((0.5, 1.1), (2.2, 1.3), (3.9, 1.0), (5.2, 1.2)):
        L.tree((2.6 * math.cos(a), 2.6 * math.sin(a), 0.3), s, parent=mr)
    for a in (1.3, 3.0, 4.6):
        L.sphere(0.35, (3.0 * math.cos(a), 3.0 * math.sin(a), 0.4), L.mat('#2f9e44', rough=0.8), mr, seg=12)
    show(mr, 20.65)
    burst((MR.x, MR.y, MR.z + 1.2), 20.65, 18, '#69db7c', 3.0, 0.16, rnd)
    others = [(V((11.0, 24.0, 5.0)), 3.4), (V((-1.0, 34.0, 6.5)), 4.4)]
    isles = [mr_grey]
    for c, r in others:
        o = _isle(c, r, rocks=3, **grey)
        show(o, 18.3)
        isles.append(o)
    # they rise up out of the clouds while the music is stopped
    for i, o in enumerate(isles):
        c = o.location.copy()
        route(o, [(18.4 + i * 0.25, (c.x, c.y, c.z - 11.0)), (19.4 + i * 0.25, tuple(c))])
    H.sfx(18.45, 'whoosh', dur=1.4)
    for i, (c, r) in enumerate([(MR, 3.8)] + others):
        ring = L.torus(r + 0.45, 0.09, (c.x, c.y, c.z + 0.35), L.glow('#ffe066', 3.0))
        L.pop(ring, 19.6 + i * 0.2, 0.35, 1.0)
        H.sfx(19.6 + i * 0.2, 'sparkle')
    # a rope bridge flies across to Mossy Rock
    d = V((MR.x, MR.y, 0)).normalized()
    s0 = d * 5.9
    s0.z = Z - 0.02
    e0 = V((MR.x, MR.y, 0)) - d * 3.6
    e0.z = MR.z + 0.28
    ln = (e0 - s0).length
    br = L.empty(s0, rot=(0, math.atan2(-(e0.z - s0.z), (e0 - s0).xy.length), math.atan2(d.y, d.x)), name='Bridge')
    n = int(ln / 0.42)
    wood = L.mat('#b07a43', rough=0.8)
    for i in range(n):
        x = (i + 0.5) * ln / n
        L.box((0.3, 1.1, 0.07), (x, 0, -0.35 * math.sin(PI * x / ln)), wood, bevel=0.02, parent=br)
    for sy in (-0.55, 0.55):
        L.tube([(ln * k / 12, sy, 0.55 - 0.35 * math.sin(PI * k / 12)) for k in range(13)], 0.035, '#d9c08c', br)
    L.key(br, 0.0, scale=HIDE)
    L.key(br, 20.15, scale=HIDE)
    L.key(br, 20.2, scale=(0.02, 1, 1))
    L.key(br, 20.6, scale=(1, 1, 1))
    H.sfx(20.2, 'whoosh', dur=0.5)

    # ---- dusk, and fireflies
    sky_fade(sun, 17.9, 19.4, '#232a66', '#ff9f68', '#7c6fb0', 0.55, 1.0, '#ffb37a')
    ff = L.glow('#e9fc8a', 6.0)
    for i in range(16):
        a, r = rnd.uniform(0, 2 * PI), rnd.uniform(1.0, 5.5)
        f = L.sphere(0.05, (r * math.cos(a), r * math.sin(a), rnd.uniform(0.8, 2.2)), ff, seg=8)
        L.bob(f, 0.25, rnd.uniform(0.05, 0.1), phase=rnd.uniform(0, 6))
        L.pop(f, 18.4 + rnd.uniform(0, 1.2), 0.3, 0.05)

    # ---- counters
    def level(t):
        v = 1
        for tt, lv in LV:
            if t >= tt:
                v = lv
        return v

    def coins(t):
        if t < 11.3:
            return '0'
        if t < 13.0:
            return '64'
        return commas(64 * (30000 / 64) ** H.span(t, 13.0, 17.6, smooth=False))
    H.counter('LEVEL %d', level, 8.95, 17.9, x=-5.3, y=3.5, width=4.0)
    H.counter('COINS %s', coins, 11.25, 17.9, x=5.1, y=3.5, width=5.0)

    # ---- camera
    def shot_a(t):
        return (H.lerp((P[0] - 3.2, P[1] - 6.6, 1.5), (P[0] - 2.7, P[1] - 5.7, 1.35), H.span(t, 0.0, 1.45)),
                H.lerp((P[0] + 0.6, P[1] + 1.2, 4.2), (P[0] - 0.8, P[1], 1.15), H.span(t, 0.0, 1.05)))

    def shot_b(t):
        return (H.lerp((4.0, -17.0, 8.5), (3.0, -14.5, 7.0), H.span(t, 1.45, 4.9)), (0.0, -0.5, 0.0))

    def shot_c(t):
        return (H.lerp((-1.6, -9.6, 4.8), (-1.9, -8.9, 4.6), H.span(t, 4.9, 9.0, smooth=False)), (-2.8, -2.6, 0.5))

    def shot_d(t):
        look = H.lerp((1.0, -1.6, 1.2), (1.8, -1.2, 2.4), H.span(t, 11.8, 13.0))
        return (H.lerp((0.4, -11.2, 3.8), (0.8, -10.3, 3.6), H.span(t, 9.0, 13.0)), look)

    shot_e = H.orbit((0, 0, 0), 15.5, 7.8, -2.4, -1.05, 13.0, 17.9, look_z=0.2)

    def shot_f(t):
        k = H.span(t, 17.9, 22.0)
        return (H.lerp((2.0, -13.0, 6.0), (1.6, -11.8, 5.8), k), H.lerp((-2.5, 12.0, 2.0), (-3.0, 12.0, 2.2), k))

    def shot_g(t):
        k = H.span(t, 22.0, END)
        return (H.lerp((1.6, -11.8, 5.8), (-1.0, -7.0, 5.2), k), H.lerp((-6.0, 12.0, 2.4), (-9.0, 12.0, 2.6), k))

    H.shots((0.0, shot_a), (1.45, shot_b), (4.9, shot_c), (9.0, shot_d), (13.0, shot_e), (17.9, shot_f), (22.0, shot_g))

    # ---- the hook: a visitor drops in, and there's nothing to give them
    H.slam('INCOMING!', 0.3, 1.35, y=2.5, size=2.1, sound='hit', spoken='Incoming!')
    H.slam('UH OH...', 1.5, 2.55, y=2.7, size=2.0, sound='scratch', hit=False, spoken='Uh oh.')
    H.hush(2.6, 3.8, drop=False)
    H.overlay(2.64, 3.8)
    H.sfx(2.7, 'sad')
    H.slam('NO BREAD?!', 2.8, 3.78, y=-2.3, size=2.3, sound='hit', spoken='No bread?')
    H.card('NOT SO FAST!', 3.8, 4.9, sound='drop', spoken='Not so fast!')

    # ---- tap to plant, tap to harvest
    def at(t, p):
        return proj(shot_c, t, p)
    h = new_hand(4.95, 8.6, (6.0, -3.0))
    for i in range(2):
        cx, cy = plots[i]
        press(h, T_PLANT[i], at(T_PLANT[i], (cx, cy, 0.5)))
        H.sfx(T_PLANT[i] + 0.02, 'pop')
        press(h, T_CUT[i], at(T_CUT[i], (cx, cy, 0.7)))
        H.sfx(T_CUT[i] + 0.02, 'coin')
    move(h, 8.6, (4.5, -3.0))
    L.caption('Tap to plant!', 4.95, 6.95, spoken='Tap a field to plant!')
    L.caption('Tap to harvest!', 7.05, 8.95, spoken='Then tap to harvest!')

    # ---- bake it, mail it, get paid
    H.slam('LEVEL 2!', 8.95, 9.95, y=2.0, size=2.1, sound='hit', spoken='Level two!')
    H.sfx(9.0, 'levelup')
    H.slam('BAKE IT!', 10.0, 10.95, x=-4.4, y=-2.6, size=1.8, sound='hit', hit=False, spoken='Bake it!')
    h2 = new_hand(10.3, 11.3, (6.0, -2.0))
    press(h2, 10.75, proj(shot_d, 10.75, breads[1]))
    H.slam('MAIL IT!', 11.2, 12.6, x=-3.4, y=1.9, size=1.8, sound='hit', hit=False, spoken='Mail it, and get paid!')

    # ---- level up, the town grows
    # 'LEVEL UP!', not a number: the counter keeps climbing while these are up
    for t, txt, x, s in ((13.15, 'LEVEL UP!', -3.8, 1.8), (14.5, 'LEVEL UP!', 3.8, 2.0)):
        H.slam(txt, t, t + 0.85, x=x, y=2.0, size=s, sound='hit', hit=False)
        H.sfx(t, 'levelup')
    L.caption('Grow your town!', 13.2, 15.7, spoken='Grow your town, level by level!')
    H.slam('LEVEL 10!', 15.8, 16.8, y=2.0, size=2.4, sound='boom', spoken='Level ten!')
    H.sfx(15.8, 'levelup')
    H.flash(15.8)
    H.slam('MEGA TOWN!', 16.95, 17.85, y=-0.4, size=2.4, sound='hit', spoken='Mega town!')

    # ---- the cliffhanger: dusk, silence, islands in the sky
    H.hush(17.9, 22.0, drop=True)
    L.caption("Wait... what's that?", 18.2, 19.9, spoken="Wait. What's that?")
    H.sfx(20.6, 'riser', dur=1.4)
    H.slam('MORE ISLANDS?!', 20.45, 21.95, y=-0.9, size=1.8, sound='scratch', hit=False, spoken='More islands?!')

    # ---- the challenge
    H.slam('CAN YOU CLAIM\nALL FOUR?', 22.05, END - 0.15, y=-2.2, size=1.75, sound=None,
           spoken='Can you claim all four?')
    h3 = new_hand(22.9, END - 0.2, (5.5, 3.0), scale=0.75)
    for tt in (23.55, 24.35):
        xy = proj(shot_g, tt, (MR.x, MR.y, MR.z + 1.0))
        press(h3, tt, (xy[0], max(1.8, xy[1])), glide=0.3)


# ================================================================== Milbil Cafe
# Story: three hungry milbils and the toast runs out (OUT OF TOAST!), and you
# are last of the eleven cafes in the race (LAST PLACE?!) - BUT THEN... answer
# a question to restock, tap milbils to serve; every milbil pays 10% more than
# the last (x2, x10, x100, MEGA BOOST) and you climb the leaderboard - ten
# seconds left and Chomp's Cafe is still ahead: ditch a food and get back all
# you paid for it - 1ST PLACE! - the music stops and the cafe turns to gold -
# can you go Solid Gold?

def _cereal(loc=(0, 0, 0), s=1.0, parent=None):
    r = L.empty(loc, parent, name='Cereal')
    L.cone(0.34 * s, 0.34 * s, (0, 0, 0.17 * s), L.mat('#4dabf7', rough=0.3), parent=r, r2=1.45)
    L.cyl(0.46 * s, 0.03 * s, (0, 0, 0.33 * s), L.mat('#fffaf0', rough=0.4), parent=r)
    rnd = random.Random(4)
    for i in range(14):
        a, d = rnd.uniform(0, 2 * PI), rnd.uniform(0, 0.36 * s)
        L.box((0.1 * s, 0.1 * s, 0.03 * s), (d * math.cos(a), d * math.sin(a), 0.36 * s), L.mat('#f2b134', rough=0.6),
              bevel=0.01, rot=(rnd.uniform(-0.4, 0.4), rnd.uniform(-0.4, 0.4), a), parent=r)
    return r


def _board(c, rows, t0, title='LEADERBOARD'):
    """A race leaderboard standing at c: rows [(rank, name, cash, art, plate)]."""
    root = L.empty(c, name='Board')
    panel = L.empty((0, 0, 3.6), root, UP)
    L.pill(6.6, 6.9, (0, 0, 0), L.toon('#4c2a9e', 0.85), panel, 0.15, r=0.45)
    L.pill(6.8, 7.1, (0.06, -0.09, -0.08), L.toon(L.INK, 1.0), panel, 0.1, r=0.5)
    L.text(title, 0.52, (0, 2.85, 0.12), L.toon('#ffe066', 0.6), 'bungee', extrude=0.05, rot=(0, 0, 0), parent=panel,
           outline=L.INK, outline_w=0.06)
    for i, (rank, name, cash, art, plate) in enumerate(rows):
        row = L.empty((0, 1.95 - i * 0.9, 0.12), panel, name='Row')
        if name:
            L.pill(6.0, 0.74, (0, 0, 0), L.toon(plate, 0.9), row, 0.08)
            L.text(rank, 0.46, (-2.75, -0.04, 0.06), L.toon(L.INK, 1.0), 'chewy', extrude=0.03, rot=(0, 0, 0),
                   parent=row, align='LEFT')
            if art:
                L.drawing(art, 0.66, (-1.6, -0.33, 0.06), rot=(0, 0, 0), parent=row, strength=1.0)
            L.text(name, 0.42, (-1.1, -0.02, 0.06), L.toon(L.INK, 1.0), 'chewy', extrude=0.03, rot=(0, 0, 0),
                   parent=row, align='LEFT')
            L.text(cash, 0.42, (2.75, -0.02, 0.06), L.toon('#2f9e44', 1.0), 'chewy', extrude=0.03, rot=(0, 0, 0),
                   parent=row, align='RIGHT')
        else:
            L.text('. . .', 0.5, (0, 0.05, 0.06), L.toon('#ffffff', 0.8), 'bungee', extrude=0.03, rot=(0, 0, 0), parent=row)
        L.pop(row, t0 + i * 0.07, 0.25)
        H.sfx(t0 + i * 0.07, 'tick')
    return root


@ad('milbil-cafe', title='Milbil Café', url='milbil-cafe/', icon='milbil-cafe', tint='#6f3fd8', tint2='#9b6cf0',
    seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook='Beat ten other cafés!',
    end_voice="Play Milbil Café now. It's free!",
    music=dict(bpm=128, root=62, seed=11, lead='square'),
    poster=17.4)
def cafe_story():
    L.sky('#3b1a85', '#8a47e6', ambient='#d8c8ff', strength=1.1)
    L.sun((0.6, -0.3, 0.3), energy=3.0)
    rnd = random.Random(8)
    WHITE = '#ffffff'

    # ---- the cafe
    L.plane((60, 40), (0, 0, 0), L.mat('#5f2eb8', rough=0.8))
    L.plane((30, 8), (0, 4.5, 4), L.mat('#7c4ddb', rough=0.9), rot=UP)
    for i in range(14):
        L.disc(0.35, (-12 + i * 1.9, 4.45, 1.2 + (i % 3) * 1.6), L.mat('#8f63e6', rough=0.9), rot=UP)
    L.text('MILBIL CAFÉ', 0.75, (0, 4.3, 4.95), L.toon('#ffe066', 0.6), 'bungee', extrude=0.12, outline=L.INK, outline_w=0.07)
    L.box((12, 1.3, 0.8), (0, 0, 0.4), L.mat('#c98034', rough=0.6), bevel=0.06)
    L.box((12.2, 1.5, 0.14), (0, 0, 0.85), L.mat('#ffe8cc', rough=0.4), bevel=0.05)
    SPOTS = (-3.2, 0.0, 3.2)
    first = [('#ffffff', '#8b7bff', None), ('#ffffff', '#ff6fae', None), ('#ffffff', '#e0a02c', 'straw')]
    for i, (col, line, hat) in enumerate(first):
        x = SPOTS[i]
        m = L.milbil(col, line, 2.1, (x, 1.8, 0), arms='up' if i != 1 else 'down', hat=hat)
        L.bob(m, 0.1, 0.25 + i * 0.05, phase=i, base=0.0)
        L.pop(m, 0.0, 0.01, 1.0, out=8.85, out_dur=0.2)
        bub = L.empty((x + 1.1, 1.4, 3.5))
        L.disc(0.55, (0, 0, 0), L.mat('#ffffff', rough=0.6, emit=0.4), UP, bub)
        L.sphere(0.12, (-0.45, 0.05, -0.55), L.mat('#ffffff', rough=0.6, emit=0.4), bub, seg=10)
        M._toast((0, -0.25, -0.33), 0.6, bub)
        L.pop(bub, 0.0, 0.01, 1.0, out=8.4)
        word('Yum!', (x, 1.2, 2.6), 8.45 + i * 0.08, 8.85, size=0.45, color='#ffffff')
    # the toast plate and how many servings are left
    plate = L.empty((0, -0.3, 0.93), name='Plate')
    L.cyl(0.6, 0.05, (0, 0, 0.02), L.mat('#ffffff', rough=0.3), parent=plate)
    L.torus(0.58, 0.04, (0, 0, 0.05), L.mat('#c9cbd6', rough=0.3), parent=plate)
    for k in range(3):
        tst = L.empty((0, 0, 0.07 + k * 0.06), plate, rot=(0, 0, k * 0.4))
        M._toast((0, 0.18, 0), 0.45, tst, face=False, rot=(PI / 2, 0, 0))
        tt = 0.12 + (2 - k) * 0.22
        L.pop(tst, 0.0, 0.01, 1.0, out=tt, out_dur=0.06)
        fly = L.empty(name='Toast')
        M._toast((0, 0, 0), 0.5, fly)
        target = SPOTS[2 - k]
        route(fly, [(tt, (0, -0.3, 1.1)), (tt + 0.3, (target, 1.4, 1.6), 0.8)], rot=lambda t: (0, 0, t * 12))
        L.pop(fly, tt, 0.05, 1.0, out=tt + 0.3, out_dur=0.06)
        H.sfx(tt, 'swoosh')
    def badge(txt, t0, t1, plate='#ffffff', ink=L.INK):
        b = L.empty((0.78, -0.78, 1.12), rot=UP, name='Badge')
        L.pill(0.46, 0.46, (0, 0, 0), L.toon(plate, 0.9), b, 0.06)
        L.pill(0.54, 0.54, (0, 0, -0.04), L.toon(L.INK, 1.0), b, 0.04)
        L.text(txt, 0.38, (0, -0.02, 0.05), L.toon(ink, 1.0), 'chewy', extrude=0.03, rot=(0, 0, 0), parent=b)
        show(b, t0, t1)
    swaps = [0.0, 0.12, 0.34, 0.56]
    for k, txt in enumerate(['3', '2', '1']):
        badge(txt, swaps[k], swaps[k + 1])
    badge('0', 0.56, 6.2, '#e03131', '#ffffff')
    # restocked: five more toasts, served one at a time
    SERVES = [7.45, 7.9, 8.35]
    gone = [13.5, 13.5, SERVES[2], SERVES[1], SERVES[0]]
    for k in range(5):
        tst = L.empty((0, 0, 0.07 + k * 0.06), plate, rot=(0, 0, k * 0.4 + 0.2))
        M._toast((0, 0.18, 0), 0.45, tst, face=False, rot=(PI / 2, 0, 0))
        L.pop(tst, 6.2 + k * 0.06, 0.15, 1.0)
        show(tst, 6.2, gone[k])
    for i, txt in enumerate(['5', '4', '3', '2']):
        badge(txt, 6.2 if i == 0 else SERVES[i - 1], SERVES[i] if i < 3 else 9.0)
    for i, x in enumerate((3.2, 0.0, -3.2)):
        fly = L.empty(name='Toast')
        M._toast((0, 0, 0), 0.5, fly)
        tt = SERVES[i]
        route(fly, [(tt, (0, -0.3, 1.2)), (tt + 0.3, (x, 1.4, 1.6), 0.8)], rot=lambda t: (0, 0, t * 12))
        L.pop(fly, tt, 0.05, 1.0, out=tt + 0.3, out_dur=0.06)
    H.sfx(0.6, 'alarm')

    # ---- the customers who stream in, each paying more than the last
    lines = ['#4cbb4a', '#ff8a5b', '#7aa7ff', '#ff6fae', '#e05252', '#3f7fe0', '#ff5fa2', '#2bb5a0', '#7d8cff',
             '#ff9f1c', '#ff7eb6', '#ffc93c']
    pays = ['+$2', '+$4', '+$9', '+$20', '+$42', '+$90', '+$193', '+$413', '+$884', '+$1,891', '+$4,047', '+$8,660']
    for i, line in enumerate(lines):
        t_in = 9.0 + i * 0.34
        xs = (3.2, 0.0, -3.2)[i % 3]
        m = L.milbil('#ffffff', line, 2.1, arms='up' if i % 2 else 'down', hat='straw' if i == 4 else None)

        def walk(t, t_in=t_in, xs=xs):
            u = (t - t_in) / 0.45
            if u < 0.6:
                return (8.5 + (xs - 8.5) * max(0.0, u) / 0.6, 3.0, 0)
            if u < 1.0:
                return (xs, 3.0 - 1.2 * (u - 0.6) / 0.4, 0)
            return (xs, 1.8, 0)
        M._walk(m, walk, t_in, t_in + 0.9, hop=0.08, speed=16)
        L.pop(m, t_in, 0.15, 1.0, out=t_in + 0.8, out_dur=0.15)
        coin_up((xs - 0.7, 1.0, 2.2), t_in + 0.5, 0.32)
        w = word(pays[i], (xs + 0.5, 0.9, 2.5), t_in + 0.5, t_in + 1.05, size=0.62)
        rise(w, t_in + 0.5, 0.6, 0.55)
        H.sfx(t_in + 0.5, 'coin')

    # ---- the restock question, on a stage of its own
    Q = (100, 0, 0)
    L.plane((40, 30), (Q[0], 2, 0), L.mat('#5f2eb8', rough=0.8))
    qb = L.empty((Q[0], 0, 5.1), rot=UP)
    L.pill(7.0, 1.3, (0, 0, 0), L.toon('#ffffff', 0.85), qb, 0.15)
    L.text('3 x 4 = ?', 0.95, (0, 0, 0.12), L.toon(L.INK, 1.0), 'bungee', extrude=0.05, rot=(0, 0, 0), parent=qb)
    L.pop(qb, 4.9, 0.3)
    T_ANS = 5.75
    answers = [('12', '#ffb703', -1.75, 3.75, True), ('7', '#219ebc', 1.75, 3.75, False),
               ('15', '#ef476f', -1.75, 2.55, False), ('9', '#06d6a0', 1.75, 2.55, False)]
    for i, (lab, col, x, z, right) in enumerate(answers):
        a = L.empty((Q[0] + x, 0, z), rot=UP)
        L.pill(3.2, 1.0, (0, 0, 0), L.toon(col, 0.8), a, 0.2)
        L.text(lab, 0.85, (0, 0, 0.14), L.toon('#ffffff', 0.7), 'bungee', extrude=0.05, rot=(0, 0, 0), parent=a,
               outline=L.INK, outline_w=0.05)
        L.pop(a, 5.0 + i * 0.08, 0.25)
        L.key(a, T_ANS + 0.05, scale=1.0)
        L.key(a, T_ANS + 0.3, scale=1.25 if right else 0.0001)
        if right:
            L.key(a, T_ANS + 0.5, scale=1.08)
    ck = L.empty((Q[0] - 0.55, -0.3, 3.75), rot=UP)
    L.disc(0.45, (0, 0, 0), L.toon('#2f9e44', 0.8), (0, 0, 0), ck)
    L.tube([(-0.2, 0.0, 0.06), (-0.05, -0.17, 0.06), (0.22, 0.18, 0.06)], 0.06, L.toon('#ffffff'), ck)
    L.pop(ck, T_ANS + 0.1, 0.3)
    burst((Q[0] - 1.75, -0.4, 3.75), T_ANS + 0.1, 14, '#ffe066', 1.8, 0.09, rnd)
    H.sfx(T_ANS + 0.05, 'ding')
    for side in (-1, 1):
        for k in range(5):
            h_ = L.empty((Q[0] + side * 4.3, -0.3, 0.9 + k * 0.78))
            M._toast((0, 0, 0), 0.85, h_, face=(k == 4))
            L.pop(h_, 6.1 + k * 0.1, 0.25)
    for k in range(5):
        H.sfx(6.1 + k * 0.1, 'pop')

    # ---- the leaderboards
    LB, LB2 = (150, 0, 0), (175, 0, 0)
    for c in (LB, LB2):
        L.plane((40, 30), (c[0], 2, 0), L.mat('#5f2eb8', rough=0.8))
        L.plane((30, 10), (c[0], 3.0, 4), L.mat('#7c4ddb', rough=0.9), rot=UP)
    W, YOU = '#f3edff', '#ffe066'
    _board(LB, [('1', 'Chomp', '$3,120', 'chomp', W), ('2', 'Hattie', '$2,480', 'hattie', W),
                ('3', 'Scoop', '$1,950', 'scoop', W), ('4', 'Petal', '$1,510', 'petal', W),
                ('', '', '', None, W), ('11', 'YOU', '$12', None, '#ff8787')], 1.6)
    _board(LB2, [('1', 'Chomp', '$31,200', 'chomp', W), ('2', 'YOU', '$28,400', None, YOU),
                 ('3', 'Hattie', '$24,800', 'hattie', W), ('4', 'Scoop', '$19,500', 'scoop', W),
                 ('5', 'Petal', '$15,100', 'petal', W)], 13.5)

    # ---- the shop: ditch a food, get back everything you paid for it
    SH = (220, 0, 0)
    L.plane((40, 30), (SH[0], 2, 0), L.mat('#5f2eb8', rough=0.8))
    sp = L.empty((SH[0], 0, 3.0), rot=UP, name='Shop')
    L.pill(7.6, 4.9, (0, 0, 0), L.toon('#fff4e6', 0.9), sp, 0.15, r=0.45)
    L.pill(7.8, 5.1, (0.06, -0.09, -0.08), L.toon(L.INK, 1.0), sp, 0.1, r=0.5)
    L.text('SHOP', 0.5, (0, 1.95, 0.12), L.toon('#6f3fd8', 0.9), 'chewy', extrude=0.05, rot=(0, 0, 0), parent=sp)
    card = L.empty((0, 0, 0), sp, name='FoodCard')
    L.disc(1.05, (-1.95, -0.25, 0.09), L.toon('#9ff0c5', 0.9), (0, 0, 0), card)
    L.disc(1.18, (-1.95, -0.25, 0.08), L.toon('#22b573', 0.9), (0, 0, 0), card)
    _cereal((-1.95, -0.45, 0.25), 1.6, card).rotation_euler = (-PI / 2 + 0.5, 0, 0)
    L.text('Cereal', 0.62, (1.25, 1.2, 0.12), L.toon(L.INK, 1.0), 'chewy', extrude=0.04, rot=(0, 0, 0), parent=card)
    L.text('Level 3 . Emerald plate', 0.3, (1.25, 0.68, 0.12), L.toon('#22b573', 1.0), 'chewy', extrude=0.03,
           rot=(0, 0, 0), parent=card)
    btn = L.empty((1.25, 0.0, 0.12), card, name='Ditch')
    L.pill(3.3, 0.95, (0, 0, 0), L.toon('#e03131', 0.85), btn, 0.12)
    L.text('Ditch', 0.55, (0.3, -0.03, 0.08), L.toon('#ffffff', 0.7), 'chewy', extrude=0.04, rot=(0, 0, 0), parent=btn)
    L.box((0.34, 0.36, 0.04), (-0.95, -0.06, 0.08), L.toon('#ffffff', 0.9), bevel=0.02, parent=btn)
    L.box((0.44, 0.08, 0.04), (-0.95, 0.17, 0.08), L.toon('#ffffff', 0.9), bevel=0.01, parent=btn)
    btn2 = L.empty((1.25, 0.0, 0.12), card, name='Ditch2')
    L.pill(3.3, 0.95, (0, 0, 0), L.toon('#f76707', 0.85), btn2, 0.12)
    L.text('Tap again: get\n$27,755 back', 0.3, (0, 0, 0.08), L.toon('#ffffff', 0.7), 'chewy', extrude=0.03, rot=(0, 0, 0),
           parent=btn2)
    T_D1, T_D2 = 15.35, 15.95
    show(btn, 0.0, T_D1 + 0.04)
    show(btn2, T_D1 + 0.04, T_D2 + 0.04)
    L.key(card, T_D2 + 0.04, scale=1.0)
    L.key(card, T_D2 + 0.2, scale=0.0001)
    bp = (SH[0] + 1.25, -0.4, 3.05)
    for i in range(16):
        c = L.coin(bp, 0.26)
        if i % 3:
            dst = (SH[0] + rnd.uniform(0.8, 3.8), rnd.uniform(-4.0, -2.0), rnd.uniform(0.8, 4.6))
        else:
            dst = (SH[0] - rnd.uniform(3.2, 3.9), rnd.uniform(-4.0, -2.0), rnd.uniform(2.8, 4.6))
        route(c, [(T_D2 + 0.05, bp), (T_D2 + 0.6, dst, 0.6)], rot=lambda t, ph=i: (PI / 2 + t * 3, 0, t * 9 + ph))
        L.pop(c, T_D2 + 0.05, 0.1, 1.0, out=16.75, out_dur=0.1)
    for k in range(5):
        H.sfx(T_D2 + 0.05 + k * 0.09, 'coin')
    word('+$27,755', (SH[0] - 1.7, -0.6, 2.55), T_D2 + 0.15, None, size=0.95)

    # ---- the podium
    R = (250, 0, 0)
    L.plane((60, 40), (R[0], 2, 0), L.mat('#5f2eb8', rough=0.8))
    L.plane((30, 10), (R[0], 3.0, 4), L.mat('#7c4ddb', rough=0.9), rot=UP)
    for x, hgt, col, place in [(-2.4, 1.2, '#ced4da', '2'), (0, 1.9, '#ffd43b', '1'), (2.4, 0.8, '#e8a46c', '3')]:
        blk = L.empty((R[0] + x, 0, 0))
        L.box((2.1, 1.8, hgt), (0, 0, hgt / 2), L.mat(col, rough=0.35, metal=0.3), bevel=0.08, parent=blk)
        L.text(place, 0.8, (0, -0.95, hgt * 0.5), L.toon(L.INK, 1.0), 'bungee', extrude=0.04, parent=blk)
        if place == '1':
            m = L.milbil('#ffffff', '#8b7bff', 1.4, (0, 0, hgt), arms='up', hat='chef', parent=blk)
            L.bob(m, 0.18, 0.35, base=hgt)
            cup = L.empty((0.0, -0.1, hgt + 1.95), blk)
            gold = L.mat('#ffd43b', rough=0.2, metal=0.8)
            L.cyl(0.25, 0.4, (0, 0, 0.2), gold, parent=cup)
            L.torus(0.16, 0.04, (0.3, 0, 0.25), gold, (PI / 2, 0, 0), cup)
            L.torus(0.16, 0.04, (-0.3, 0, 0.25), gold, (PI / 2, 0, 0), cup)
            L.cyl(0.08, 0.2, (0, 0, -0.08), gold, parent=cup)
            L.pop(cup, 17.0, 0.3)
        else:
            dr = L.empty((R[0] + x, 0, hgt))
            L.billboard(L.drawing('chomp' if place == '2' else 'hattie', 1.5, (0, 0, 0), parent=dr, strength=0.9))
    for i in range(20):
        c = L.coin((0, 0, 0), 0.22)
        x0, y0 = R[0] + rnd.uniform(-4.5, 4.5), rnd.uniform(-1.5, 1.0)
        st = 16.85 + rnd.uniform(0, 1.2)
        L.bake(c, lambda t, x0=x0, y0=y0, st=st: {'loc': (x0, y0, max(0.2, 7.5 - 7.0 * max(0, t - st))),
                                                     'rot': (PI / 2, 0, t * 6 + x0)}, 16.8, 18.4, rot=True)
        L.pop(c, st, 0.1)
    M._confetti((R[0], -1.0, 0.0), 16.85, 18.4, n=50, spread=5.0, h=6.0, rnd=rnd)
    word('$56,155', (R[0] + 2.7, -1.0, 3.5), 17.1, None, size=0.7, fnt='bungee')

    # ---- Solid Gold: the cafe turns to gold
    gmat = L.mat('#ffd43b', rough=0.22, metal=0.85, emit=0.15)
    gw = L.empty((0, 4.38, 0), name='GoldWall')
    L.plane((30, 8), (0, 0, 4), gmat, rot=UP, parent=gw)
    L.key(gw, 0.0, scale=(1, 1, 1e-4))
    L.key(gw, 18.45, scale=(1, 1, 1e-4))
    L.key(gw, 20.25, scale=(1, 1, 1))
    gold_bits = [L.box((12.1, 1.4, 0.82), (0, 0, 0.41), gmat, bevel=0.06),
                 L.box((12.3, 1.6, 0.15), (0, 0, 0.855), L.mat('#fff3bf', rough=0.2, metal=0.6, emit=0.2), bevel=0.05),
                 L.plane((60, 40), (0, 0, 0.004), L.mat('#e9b949', rough=0.3, metal=0.6))]
    for g in gold_bits:
        show(g, 20.3)
    chef = L.milbil('#ffffff', '#8b7bff', 2.1, (0, 1.7, 0), arms='up', hat='chef', mood='o')
    show(chef, 18.3)
    for i in range(14):
        st = L.star_mesh(loc=(rnd.uniform(-6.5, 6.5), rnd.uniform(-1.5, 3.5), rnd.uniform(1.2, 5.5)),
                         m=L.glow('#fff3bf', 3.0), scale=rnd.uniform(0.15, 0.3))
        L.pop(st, 20.3 + rnd.uniform(0, 0.8), 0.3, st.scale.x)
        L.spin(st, rnd.uniform(-0.08, 0.08), axis=1)
    H.flash(20.3, '#fff3bf')
    for t in (19.0, 19.6, 20.3):
        H.sfx(t, 'sparkle')

    # ---- counters
    def served(t):
        return 100 * H.clamp01((t - 9.0) / 4.4) ** 2

    def pay(t):
        b = 1.1 ** served(t)
        return '%.1f' % b if b < 10 else commas(b)

    def place(t):
        v = 11
        for tt, p in ((10.2, 9), (11.0, 7), (11.8, 5), (12.6, 3), (13.3, 2), (16.85, 1)):
            if t >= tt:
                v = p
        return odd(v)
    H.counter('PLACE %s', place, 9.05, 18.25, x=-5.3, y=3.5, width=4.4)
    H.counter('PAY x%s', pay, 9.05, 18.25, x=5.2, y=3.5, width=4.6)
    H.counter('TIME 0:%02d', lambda t: max(0, 10 - int((t - 13.55) / 0.33)), 13.5, 18.25, x=0.0, y=3.5, width=3.6,
              plate='#e03131', sound='tick')

    # ---- camera
    def shot_a(t):
        k = H.span(t, 0.0, 1.55)
        return (H.lerp((0.5, -7.8, 2.9), (0.3, -7.1, 2.8), k), (0.0, 0.8, 2.15))

    def shot_b(t):
        return (H.lerp((LB[0], -15.5, 4.2), (LB[0], -14.5, 4.2), H.span(t, 1.55, 4.9)), (LB[0], 0, 4.2))

    def shot_c(t):
        return (H.lerp((Q[0] + 0.3, -11.2, 3.6), (Q[0] + 0.1, -10.6, 3.6), H.span(t, 4.9, 7.0)), (Q[0], 0, 3.1))

    def shot_d1(t):
        return (H.lerp((0.0, -9.6, 3.1), (0.2, -9.2, 3.0), H.span(t, 7.0, 9.0)), (0.0, 1.2, 1.7))

    def shot_d2(t):
        return (H.lerp((-1.0, -12.0, 3.6), (1.0, -11.0, 3.4), H.span(t, 9.0, 13.5)), (0.0, 1.2, 1.9))

    def shot_e(t):
        return (H.lerp((LB2[0] + 0.5, -15.5, 4.2), (LB2[0], -14.5, 4.2), H.span(t, 13.5, 14.9)), (LB2[0], 0, 4.2))

    def shot_f(t):
        return (H.lerp((SH[0], -12.5, 3.3), (SH[0], -11.5, 3.25), H.span(t, 14.9, 16.8)), (SH[0], 0, 3.2))

    def shot_g(t):
        return (H.lerp((R[0] + 1.6, -12.0, 3.4), (R[0] + 1.0, -11.0, 3.6), H.span(t, 16.8, 18.3)), (R[0], 0, 2.75))

    def shot_h(t):
        return (H.lerp((0.0, -11.5, 2.8), (0.0, -9.6, 2.8), H.span(t, 18.3, 22.0)), (0.0, 2.0, 2.6))

    def shot_i(t):
        return (H.lerp((0.0, -9.6, 2.9), (0.6, -8.3, 3.0), H.span(t, 22.0, END)), (0.0, 2.0, 1.6))

    H.shots((0.0, shot_a), (1.55, shot_b), (4.9, shot_c), (7.0, shot_d1), (9.0, shot_d2), (13.5, shot_e),
            (14.9, shot_f), (16.8, shot_g), (18.3, shot_h), (22.0, shot_i))

    # ---- the hook: no toast, and last place
    H.slam('OUT OF TOAST!', 0.72, 1.55, y=2.5, size=2.0, sound='hit', spoken='Out of toast!')
    H.punch(0.78, 1.12, 0.3)
    H.hush(1.95, 3.8, drop=False)
    H.overlay(1.98, 3.8)
    H.sfx(2.05, 'sad')
    H.slam('LAST PLACE?!', 2.1, 3.78, y=0.2, size=2.3, sound='hit', spoken='Last place?!')
    H.card('BUT THEN...', 3.8, 4.9, sound='drop', spoken='But then...')

    # ---- answer to restock, tap to serve
    h = new_hand(5.0, 6.9, (6.0, -2.5))
    press(h, T_ANS, proj(shot_c, T_ANS, (Q[0] - 1.75, 0, 3.6)), glide=0.35)
    L.caption('Answer to restock!', 4.95, 6.15, spoken='Answer questions to restock!')
    H.slam('+5 OF EVERYTHING!', 6.2, 6.97, y=-2.6, size=1.7, sound='levelup', hit=False)
    h2 = new_hand(7.05, 8.75, (6.0, -2.5))
    for i, x in enumerate((3.2, 0.0, -3.2)):
        tt = 7.45 + i * 0.45
        press(h2, tt, proj(shot_d1, tt, (x, 1.45, 2.1)))
        coin_up((x - 0.6, 1.0, 2.3), tt + 0.03, 0.26)
        w = word('+$2', (x + 0.5, 0.9, 2.5), tt + 0.03, tt + 0.6, size=0.42)
        rise(w, tt + 0.03, 0.5, 0.5)
        H.sfx(tt + 0.03, 'coin')
    L.caption('Tap to serve!', 7.05, 8.95, spoken='Tap a milbil to serve!')

    # ---- the pay boost climbs
    L.caption('Every milbil pays MORE!', 9.1, 11.0, spoken='Every milbil pays more, and more!')
    for t, txt, x, s in ((10.24, 'x2!', -4.6, 1.8), (11.2, 'x10!', 4.6, 2.0), (12.08, 'x100!', -4.4, 2.2)):
        H.slam(txt, t, t + 0.7, x=x, y=1.9, size=s, sound='hit', hit=False, tilt=0.1 if x > 0 else -0.1)
    H.slam('MEGA BOOST!', 12.85, 13.5, y=1.9, size=2.4, sound='boom')

    # ---- ten seconds left: ditch it for cash back
    H.slam('10 SECONDS LEFT!', 13.55, 14.9, y=-2.7, size=1.9, sound='hit', spoken='Ten seconds left!')
    H.sfx(13.6, 'alarm')
    h3 = new_hand(14.95, 16.6, (6.0, -3.0))
    bxy = proj(shot_f, T_D1, (SH[0] + 0.35, -0.3, 3.05))
    press(h3, T_D1, bxy, glide=0.3)
    press(h3, T_D2, bxy)
    L.caption('Ditch it: cash back!', 14.95, 16.75, y=-3.25, spoken='Ditch it! Cash back!')
    H.slam('CASH BACK!', 16.0, 16.78, y=1.5, size=2.2, sound='boom', hit=True)

    # ---- the payoff
    H.slam('1ST PLACE!', 16.85, 18.25, y=-2.5, size=2.4, sound='boom', spoken='First place!')
    H.flash(16.85)
    H.sfx(16.9, 'levelup')

    # ---- the cliffhanger: the music stops, the cafe turns to gold
    H.hush(18.3, 22.0, drop=True)
    L.caption("Wait... what's that?", 18.45, 19.95, spoken="Wait. What's that?")
    H.sfx(20.6, 'riser', dur=1.4)
    H.slam('SOLID GOLD?!', 20.45, 21.95, y=2.9, size=2.0, sound='scratch', hit=False, spoken='Solid gold?!')

    # ---- the challenge
    H.slam('CAN YOU GO\nSOLID GOLD?', 22.05, END - 0.15, y=-2.2, size=1.75, sound=None, spoken='Can you go solid gold?')
    h4 = new_hand(22.9, END - 0.2, (5.5, 3.0), scale=0.75)
    for tt in (23.55, 24.35):
        xy = proj(shot_i, tt, (2.3, 4.3, 3.9))
        press(h4, tt, (xy[0], max(1.8, xy[1])), glide=0.3)


# ================================================================== Milbil Cooking
# Story: a VIP sweeps in and orders pancakes - in the rush, ketchup goes on
# them (KETCHUP?!) and the dish goes INTO THE BIN - TRY AGAIN! - swipe the
# pancake mix down, swipe up to FLIP, swipe down to CHOP CHOP the
# strawberries, pour the syrup, serve: PERFECT! - the VIP pays double - chop,
# mash, stir, and buy bigger restaurants as the coins climb - the music
# stops at 999,990 coins... one more coin, and the Milbil Palace rises - can
# you build the palace?

def _ingredient(kind, parent):
    """A little 3D ingredient standing on its parent's origin."""
    if kind == 'batter':
        L.box((0.36, 0.16, 0.46), (0, 0, 0.23), L.mat('#eab468', rough=0.6), bevel=0.03, parent=parent)
        L.box((0.3, 0.02, 0.14), (0, -0.085, 0.26), L.mat('#ffffff', rough=0.6), bevel=0.0, parent=parent)
    elif kind == 'ketchup':
        L.cyl(0.11, 0.38, (0, 0, 0.19), L.mat('#d7312e', rough=0.3), parent=parent)
        L.cone(0.11, 0.14, (0, 0, 0.45), L.mat('#ffffff', rough=0.4), parent=parent)
    elif kind == 'strawberry':
        L.sphere(1, (0, 0, 0.2), L.mat('#ef4b5f', rough=0.3), parent, seg=16, scale=(0.17, 0.17, 0.2))
        L.cone(0.12, 0.06, (0, 0, 0.4), L.mat('#2f9e44', rough=0.5), parent=parent, seg=6)
    elif kind == 'syrup':
        L.cyl(0.12, 0.36, (0, 0, 0.18), L.mat('#b5651d', rough=0.2, emit=0.1), parent=parent)
        L.cyl(0.05, 0.12, (0, 0, 0.42), L.mat('#ffffff', rough=0.4), parent=parent)
    elif kind == 'banana':
        L.tube([(-0.2, 0, 0.3), (-0.08, 0, 0.12), (0.1, 0, 0.1), (0.22, 0, 0.26)], 0.07, L.mat('#fbe596', rough=0.5), parent)
    elif kind == 'cheese':
        L.mesh_from([(-0.2, -0.1, 0), (0.22, -0.1, 0), (-0.2, -0.1, 0.3), (-0.2, 0.1, 0), (0.22, 0.1, 0), (-0.2, 0.1, 0.3)],
                    [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], m=L.mat('#f7cf3c', rough=0.5),
                    parent=parent)
    elif kind == 'onion':
        L.sphere(0.18, (0, 0, 0.2), L.mat('#d39ad0', rough=0.4), parent, seg=16)
        L.cone(0.05, 0.12, (0, 0, 0.42), L.mat('#8f5a8c', rough=0.5), parent=parent, seg=6)


def _stack(parent, n=3, z=0.0):
    for k in range(n):
        L.cyl(0.4, 0.08, (0, 0, z + 0.05 + k * 0.085), L.mat('#d9a14a', rough=0.6), parent=parent)


@ad('milbil-cooking', title='Milbil Cooking', url='milbil-cooking/', icon='milbil-cooking', tint='#f76707', tint2='#ffa94d',
    font='pacifico', seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook='From toast... to a palace!',
    end_voice="Play Milbil Cooking now. It's free!",
    music=dict(bpm=132, root=65, seed=4, lead='square', swing=0.15),
    poster=10.8)
def cooking_story():
    L.sky('#ffa94d', '#ffe8cc', ambient='#ffe3c4')
    L.sun((0.7, -0.2, 0.5), energy=3.2, color='#fff1e0')
    rnd = random.Random(12)

    # ---- the kitchen
    L.plane((60, 40), (0, 0, 0), L.mat('#e8b98a', rough=0.8))
    L.plane((24, 8), (0, 3.0, 4), L.mat('#ffd8a8', rough=0.9), rot=UP)
    for i in range(12):
        for j in range(3):
            L.box((0.95, 0.04, 0.95), (-5.5 + i * 1.0, 2.96, 2.0 + j * 1.0),
                  L.mat('#fff4e6' if (i + j) % 2 else '#ffe8cc', rough=0.5), bevel=0.04)
    L.box((10, 2.0, 1.0), (0, 0, 0.5), L.mat('#c08457', rough=0.6), bevel=0.05)
    L.box((10.2, 2.2, 0.12), (0, 0, 1.06), L.mat('#f8f9fa', rough=0.3), bevel=0.04)
    chef = L.milbil('#ffdeeb', '#e64980', 2.3, (-3.7, 1.6, 0), hat='chef', arms='up')
    L.wobble(chef, 0.08, 0.2, axis=1)
    # the recipe card, top right while she cooks; each step turns green when done
    def recipe_card():
        rc = L.empty((5.75, 3.05, 0.2), L.Ctx.hud, name='Recipe')
        L.pill(3.1, 2.3, (0, 0, 0), L.toon('#ffffff', 0.9), rc, 0.08, r=0.25)
        L.pill(3.3, 2.5, (0.06, -0.08, -0.08), L.toon(L.INK, 1.0), rc, 0.06, r=0.3)
        L.text('Pancakes', 0.46, (0, 0.62, 0.08), L.toon('#e64980', 1.0), 'chewy', extrude=0.03, rot=(0, 0, 0), parent=rc)
        L.pop(L.hud_obj(rc), 4.95, 0.3, 1.0, out=10.98, out_dur=0.05)
    recipe_card()
    for i, (step, done) in enumerate((('1. Cook the pancakes', 6.75), ('2. Chop the strawberries', 8.55),
                                      ('3. Pour on the syrup', 9.4))):
        for col, t0, t1 in ((L.INK, 4.95, done), ('#2f9e44', done, 10.98)):
            ln = L.empty((4.45, 3.07 - i * 0.46, 0.32), L.Ctx.hud, name='Step')
            L.text(step, 0.28, (0, 0, 0), L.toon(col, 1.0), 'chewy', extrude=0.03, rot=(0, 0, 0), parent=ln,
                   align='LEFT')
            L.pop(L.hud_obj(ln), t0 + (0.05 * i if col == L.INK else 0), 0.25 if col == L.INK else 0.15, 1.0,
                  out=t1, out_dur=0.05)
    # the shelf of ingredient cards
    L.box((6.4, 0.5, 0.1), (0, 2.72, 2.3), L.mat('#a0663a', rough=0.7), bevel=0.02)
    kinds = [('batter', '#fbe6c8'), ('ketchup', '#fff0bf'), ('strawberry', '#ffe0e6'), ('cheese', '#dceaff'),
             ('syrup', '#fff0bf'), ('banana', '#ffe0e6'), ('onion', '#dcf2cf')]
    CARD = {}
    for i, (kind, col) in enumerate(kinds):
        x = -2.4 + i * 0.8
        cd = L.empty((x, 2.62, 2.82), rot=UP)
        L.pill(0.7, 0.9, (0, 0, 0), L.toon(col, 0.9), cd, 0.05, r=0.12)
        L.pill(0.78, 0.98, (0, 0, -0.03), L.toon('#d9c7b0', 1.0), cd, 0.03, r=0.14)
        ing = L.empty((x, 2.45, 2.47))
        _ingredient(kind, ing)
        CARD[kind] = (x, 2.45, 2.7)
    # stations: pan, chopping board, plate, the serve button and the bin
    PAN, BOARD, PLATE = (-1.6, -0.25, 1.12), (0.1, -0.3, 1.12), (1.75, -0.3, 1.12)
    L.cyl(0.58, 0.08, (PAN[0], PAN[1], 1.16), L.mat('#343a40', rough=0.35, metal=0.6))
    L.torus(0.58, 0.04, (PAN[0], PAN[1], 1.2), L.mat('#495057', rough=0.35, metal=0.6))
    L.box((0.9, 0.12, 0.06), (PAN[0] - 0.95, PAN[1], 1.18), '#5c3d2e', bevel=0.03)
    L.box((1.5, 1.0, 0.08), (BOARD[0], BOARD[1], 1.16), L.mat('#e9c46a', rough=0.7), bevel=0.03)
    L.cyl(0.62, 0.05, (PLATE[0], PLATE[1], 1.145), L.mat('#ffffff', rough=0.3))
    sv = L.empty((2.75, -1.12, 1.42), rot=(PI / 2 - 0.35, 0, 0), name='Serve')
    L.pill(1.5, 0.62, (0, 0, 0), L.toon('#2f9e44', 0.85), sv, 0.1)
    L.pill(1.62, 0.74, (0, 0, -0.04), L.toon(L.INK, 1.0), sv, 0.06)
    L.text('SERVE', 0.34, (0, 0, 0.07), L.toon('#ffffff', 0.7), 'bungee', extrude=0.03, rot=(0, 0, 0), parent=sv)
    BIN = (3.45, -1.85, 0)
    L.cyl(0.45, 1.0, (BIN[0], BIN[1], 0.5), L.mat('#adb5bd', rough=0.4, metal=0.4))
    L.torus(0.45, 0.04, (BIN[0], BIN[1], 1.0), L.mat('#868e96', rough=0.4, metal=0.4))
    hinge = L.empty((BIN[0], BIN[1] + 0.47, 1.02))
    L.cyl(0.48, 0.05, (0, -0.47, 0), L.mat('#868e96', rough=0.4, metal=0.4), parent=hinge)
    for t, r in ((0.0, 0.0), (2.45, 0.0), (2.6, -1.3), (3.05, -1.3), (3.2, 0.0)):
        L.key(hinge, t, rot=(r, 0, 0))
    # the mash bowl and the pot, at the ends of the counter
    MASH, POT = (-4.0, -0.4, 1.12), (4.1, -0.2, 1.12)
    L.sphere(1, (MASH[0], MASH[1], MASH[2] + 0.25), L.mat('#74c0fc', rough=0.3), seg=28, scale=(0.6, 0.6, 0.35))
    avo = L.empty((MASH[0], MASH[1], MASH[2] + 0.48))
    L.sphere(1, (0, 0, 0), L.mat('#9ccc5a', rough=0.6), avo, seg=20, scale=(0.4, 0.4, 0.2))
    L.key(avo, 12.6, scale=(1, 1, 1.4))
    L.key(avo, 13.3, scale=(1.2, 1.2, 0.5))
    masher = L.empty((MASH[0], MASH[1], 1.9))
    L.cyl(0.05, 0.9, (0, 0, 0.3), '#adb5bd', parent=masher)
    L.box((0.5, 0.5, 0.05), (0, 0, -0.15), L.mat('#adb5bd', metal=0.8, rough=0.2), bevel=0.02, parent=masher)
    L.bake(masher, lambda t: {'loc': (MASH[0], MASH[1], 1.75 + 0.3 * abs(math.sin((t - 12.6) * 14)))}, 12.6, 13.3)
    L.cyl(0.6, 0.75, (POT[0], POT[1], POT[2] + 0.37), L.mat('#495057', rough=0.3, metal=0.7))
    L.cyl(0.55, 0.02, (POT[0], POT[1], POT[2] + 0.72), L.mat('#ff922b', rough=0.3, emit=0.3))
    stir = L.empty((POT[0], POT[1], POT[2] + 0.7))
    L.cyl(0.05, 1.1, (0.3, 0, 0.45), L.mat('#c98034', rough=0.6), (0, -0.35, 0), stir)
    L.spin(stir, 0.45, axis=2)
    steam = L.mat('#ffffff', rough=1, emit=0.6, alpha=0.6)
    for i in range(5):
        s = L.sphere(0.2, (0, 0, 0), steam, seg=12)
        ph = i * 0.6
        L.bake(s, lambda t, ph=ph, i=i: {'loc': (POT[0] + 0.2 * math.sin(t * 2 + i), POT[1], POT[2] + 0.8 + math.fmod(t + ph, 3.0) * 0.7),
                                         'scale': 0.1 + 0.07 * math.fmod(t + ph, 3.0)}, 12.5, 14.1, scale=True)

    # ---- the first dish: ketchup on pancakes, into the bin
    dish1 = L.empty(PLATE)
    L.cyl(0.62, 0.05, (0, 0, 0.025), L.mat('#ffffff', rough=0.3), parent=dish1)
    _stack(dish1, 3, 0.03)
    splat = L.empty((0, 0, 0.33), dish1)
    for k in range(3):
        L.torus(0.12 + k * 0.1, 0.035, (0, 0, k * 0.005), L.mat('#d7312e', rough=0.2), parent=splat)
    L.key(splat, 0.0, scale=HIDE)
    L.key(splat, 1.95, scale=HIDE)
    L.key(splat, 2.25, scale=(1, 1, 1))
    route(dish1, [(2.45, PLATE), (2.8, (BIN[0], BIN[1], 1.6), 1.0), (2.95, (BIN[0], BIN[1], 0.7))],
          rot=lambda t: (0, -2.5 * H.span(t, 2.45, 2.8), 0))
    L.key(dish1, 2.9, scale=1.0)
    L.key(dish1, 2.96, scale=0.0001)
    show(dish1, 0.0, 2.96)
    ket = L.empty(name='Ketchup')
    _ingredient('ketchup', ket)
    route(ket, [(1.55, CARD['ketchup']), (1.9, (PLATE[0] - 0.1, PLATE[1], 1.95), 0.6)],
          rot=lambda t: (0, 2.4 * H.span(t, 1.9, 2.05), 0))
    L.pop(ket, 1.55, 0.1, 1.0, out=2.35, out_dur=0.1)
    H.sfx(1.55, 'swoosh')
    H.sfx(2.0, 'splash', vol=0.2)
    H.sfx(2.92, 'thud')

    # ---- the real dish: pancakes, strawberries, syrup
    plate2 = L.empty(PLATE)
    L.cyl(0.62, 0.05, (0, 0, 0.025), L.mat('#ffffff', rough=0.3), parent=plate2)
    show(plate2, 4.9)
    T_B, T_FLIP, T_S, CHOPS, T_SY, T_SERVE = 5.15, 6.25, 7.2, (7.75, 8.0, 8.25, 8.5), 9.05, 10.25
    bag = L.empty(name='Batter')
    _ingredient('batter', bag)
    route(bag, [(T_B, CARD['batter']), (T_B + 0.4, (PAN[0], PAN[1], 1.5), 0.3)])
    L.pop(bag, T_B, 0.1, 1.0, out=T_B + 0.4, out_dur=0.08)
    pan_z = 1.24
    pk = L.empty(name='Pancake')
    raw = L.empty((0, 0, 0), pk)
    L.cyl(0.42, 0.07, (0, 0, 0), L.mat('#f3d9a4', rough=0.7), parent=raw)
    gold = L.empty((0, 0, 0), pk)
    L.cyl(0.42, 0.08, (0, 0, 0), L.mat('#d9a14a', rough=0.6), parent=gold)
    show(raw, T_B + 0.42, 6.15)
    show(gold, 6.15)
    route(pk, [(T_B + 0.4, (PAN[0], PAN[1], pan_z)), (T_FLIP, (PAN[0], PAN[1], pan_z)),
               (T_FLIP + 0.25, (PAN[0], PAN[1], pan_z + 1.4)), (T_FLIP + 0.5, (PAN[0], PAN[1], pan_z)),
               (6.9, (PAN[0], PAN[1], pan_z)), (7.15, (PLATE[0], PLATE[1], 1.21), 0.6)],
          rot=lambda t: (2 * PI * H.span(t, T_FLIP, T_FLIP + 0.5), 0, 0))
    show(pk, T_B + 0.42)
    more = L.empty((PLATE[0], PLATE[1], 1.21))
    _stack(more, 2, 0.03)
    show(more, 7.15)
    for k in range(3):
        p = L.sphere(0.08, (PAN[0] + 0.25 * (k - 1), PAN[1], 1.35), L.mat('#ffffff', rough=1, emit=0.6, alpha=0.6), seg=10)
        L.pop(p, 5.65 + k * 0.15, 0.2, 0.08, out=6.1 + k * 0.05)
        rise(p, 5.65 + k * 0.15, 0.6, 0.5)
    H.sfx(5.6, 'splash', vol=0.12)
    H.sfx(5.95, 'splash', vol=0.12)
    H.sfx(T_FLIP + 0.5, 'thud', vol=0.4)
    berry = L.empty(name='Strawberry')
    _ingredient('strawberry', berry)
    route(berry, [(T_S, CARD['strawberry']), (T_S + 0.35, (BOARD[0], BOARD[1], 1.2), 0.4)])
    L.pop(berry, T_S, 0.1, 1.3, out=CHOPS[0], out_dur=0.06)
    knife = L.empty((BOARD[0] + 0.3, BOARD[1] - 0.1, 1.9))
    L.box((0.08, 1.0, 0.32), (0, 0.15, 0), L.mat('#dee2e6', rough=0.15, metal=0.9), bevel=0.02, parent=knife)
    L.box((0.14, 0.6, 0.18), (0, -0.6, 0.05), '#5c3d2e', bevel=0.05, parent=knife)
    knife.rotation_euler = (0, 0, -0.5)

    def knife_z(t):
        z = 1.9
        for i, c in enumerate(CHOPS):
            if c - 0.08 <= t < c + 0.14:
                z = 1.9 - 0.55 * (1 - abs(t - c) / 0.14)
        return {'loc': (BOARD[0] + 0.45 - 0.2 * H.span(t, CHOPS[0], CHOPS[-1]), BOARD[1] - 0.1, z)}
    L.bake(knife, knife_z, 7.5, 8.75)
    L.pop(knife, 7.5, 0.15, 1.0, out=8.7, out_dur=0.1)
    for i, c in enumerate(CHOPS):
        sl = L.empty(name='Slice')
        L.cyl(0.13, 0.06, (0, 0, 0), L.mat('#ef4b5f', rough=0.3), (0, PI / 2, 0), sl)
        L.cyl(0.1, 0.065, (0, 0, 0), L.mat('#ffd2d8', rough=0.5), (0, PI / 2, 0), sl)
        a = (BOARD[0] - 0.35 + i * 0.22, BOARD[1], 1.32)
        b = (PLATE[0] - 0.22 + (i % 2) * 0.44, PLATE[1] - 0.15 + (i // 2) * 0.3, 1.52)
        route(sl, [(c, a), (8.75 + i * 0.05, a), (9.0 + i * 0.05, b, 0.5)])
        L.pop(sl, c, 0.12)
        H.sfx(c + 0.03, 'hit', vol=0.25)
    bottle = L.empty(name='Syrup')
    _ingredient('syrup', bottle)
    route(bottle, [(T_SY, CARD['syrup']), (T_SY + 0.35, (PLATE[0] - 0.35, PLATE[1], 1.95), 0.4)],
          rot=lambda t: (0, 2.2 * H.span(t, T_SY + 0.38, T_SY + 0.55), 0))
    L.pop(bottle, T_SY, 0.1, 1.2, out=9.95, out_dur=0.1)
    drz = L.empty((PLATE[0], PLATE[1], 1.5))
    for k in range(3):
        L.torus(0.1 + k * 0.1, 0.03, (0, 0, -k * 0.01), L.mat('#b5651d', rough=0.15, emit=0.1), parent=drz)
    L.key(drz, 0.0, scale=HIDE)
    L.key(drz, T_SY + 0.45, scale=HIDE)
    L.key(drz, T_SY + 0.85, scale=(1, 1, 1))
    L.key(sv, T_SERVE - 0.04, scale=1.0)
    L.key(sv, T_SERVE + 0.04, scale=0.85)
    L.key(sv, T_SERVE + 0.2, scale=1.0)
    burst((PLATE[0], PLATE[1], 1.8), T_SERVE + 0.05, 16, '#ffe066', 1.6, 0.09, rnd)

    # ---- the dining room and the VIP
    D = (60, 0, 0)
    L.plane((40, 30), (D[0], 0, 0), L.mat('#e8b98a', rough=0.8))
    L.plane((24, 8), (D[0], 3.0, 4), L.mat('#ffc9c9', rough=0.9), rot=UP)
    M._label('The Hungry Milbil', (D[0], 2.9, 3.55), size=0.5, plate='#e64980', fnt='pacifico')
    L.cyl(1.4, 0.12, (D[0], 0, 0.75), L.mat('#ffffff', rough=0.5))
    L.cyl(0.15, 0.75, (D[0], 0, 0.37), '#868e96')
    vip = L.empty(name='VIP')
    route(vip, [(0.0, (D[0] + 6.5, 0.6, 0)), (0.45, (D[0] + 1.9, 0.6, 0))])
    L.billboard(L.drawing('sunny', 2.1, (0, 0, 0), parent=vip, strength=0.95))
    H.sfx(0.0, 'whoosh', dur=0.5)
    burst((D[0] + 1.9, 0.4, 1.2), 0.45, 16, '#ffe066', 1.8, 0.1, rnd)
    H.sfx(0.45, 'sparkle')
    sign('VIP', (D[0] + 1.9, 0.5, 2.55), 0.5, None, size=0.36, plate='#ffd43b', fnt='bungee')
    bub = L.empty((D[0] + 0.3, 0.4, 2.55))
    L.disc(0.55, (0, 0, 0), L.mat('#ffffff', rough=0.6, emit=0.4), UP, bub)
    L.sphere(0.12, (0.45, 0.05, -0.55), L.mat('#ffffff', rough=0.6, emit=0.4), bub, seg=10)
    M._pancakes((0, -0.25, -0.3), 0.6, bub)
    L.pop(bub, 0.75, 0.3)
    dish = L.empty(name='Dish')
    L.cyl(0.62, 0.05, (0, 0, 0.025), L.mat('#ffffff', rough=0.3), parent=dish)
    _stack(dish, 3, 0.03)
    for i in range(4):
        L.cyl(0.13, 0.06, (-0.22 + (i % 2) * 0.44, -0.15 + (i // 2) * 0.3, 0.36), L.mat('#ef4b5f', rough=0.3), (0, PI / 2, 0), dish)
    for k in range(3):
        L.torus(0.1 + k * 0.1, 0.03, (0, 0, 0.32 - k * 0.01), L.mat('#b5651d', rough=0.15, emit=0.1), parent=dish)
    drop(dish, 11.05, (D[0] + 0.3, -0.3, 0.81), h=2.2)
    H.sfx(11.45, 'thud', vol=0.5)
    burst((D[0] + 1.9, 0.4, 1.4), 11.3, 16, '#ff6b9d', 1.8, 0.1, rnd)
    for k in range(3):
        coin_up((D[0] - 0.5 + 0.5 * k, -0.6, 1.2), 11.3 + k * 0.08)
        H.sfx(11.3 + k * 0.1, 'coin')
    w = word('+1,000', (D[0] - 0.9, -0.8, 2.1), 11.3, 12.6, size=0.5)
    rise(w, 11.3, 0.4, 0.6)
    w = word('TIP +100', (D[0] - 0.9, -0.8, 1.5), 11.75, 12.6, size=0.4, color='#ffffff')
    rise(w, 11.75, 0.3, 0.6)
    H.sfx(11.75, 'coin')

    # ---- bigger and bigger restaurants
    R = (120, 0, 0)
    L.disc(40, (R[0], 0, 0), L.mat('#8ce99a', rough=0.9))
    L.box((40, 2.0, 0.03), (R[0], -2.6, 0.015), L.mat('#868e96', rough=0.8), bevel=0)
    for i in range(8):
        L.box((0.9, 0.15, 0.02), (R[0] - 14 + i * 4, -2.6, 0.04), '#ffffff', bevel=0)
    for x in (-8.0, -6.5, 6.5, 8.2):
        L.tree((R[0] + x, 2.5, 0), 2.2)
    little = L.house((R[0], 0.5, 0), 1.8, wall='#fff3bf', roof='#f76707')
    show(little, 0.0, 14.35)
    dt = L.empty((R[0], 0.6, 0), name='DriveThrough')
    L.box((3.6, 2.4, 2.0), (0, 0, 1.0), '#ffffff', bevel=0.08, parent=dt)
    L.box((3.65, 2.45, 0.35), (0, 0, 1.55), L.mat('#e03131', rough=0.4), bevel=0.04, parent=dt)
    L.box((3.8, 2.6, 0.15), (0, 0, 2.08), L.mat('#ffd43b', rough=0.4), bevel=0.04, parent=dt)
    L.box((1.0, 0.06, 0.7), (1.0, -1.22, 0.85), L.mat('#a5d8ff', emit=0.6), bevel=0.03, parent=dt)
    M._label('DRIVE-THROUGH', (0, -0.2, 2.6), size=0.32, plate='#e03131', fnt='bungee', parent=dt)
    L.pop(dt, 14.4, 0.35, 1.0, out=15.5, out_dur=0.1)
    for k, col in enumerate(('#4dabf7', '#f783ac')):
        car = L.empty(name='Car')
        L.box((1.3, 0.7, 0.45), (0, 0, 0.42), L.mat(col, rough=0.3, metal=0.2), bevel=0.12, parent=car)
        L.box((0.7, 0.62, 0.35), (-0.1, 0, 0.8), L.mat('#d0ebff', rough=0.1, emit=0.2), bevel=0.1, parent=car)
        for wx in (-0.4, 0.4):
            for wy in (-0.36, 0.36):
                L.cyl(0.17, 0.12, (wx, wy, 0.17), '#343a40', (PI / 2, 0, 0), car)
        route(car, [(14.4, (R[0] + 7.0 + k * 2.2, -2.4, 0)), (15.5, (R[0] + 1.2 + k * 2.2, -2.4, 0))])
        L.pop(car, 14.4, 0.2, 1.0, out=15.5, out_dur=0.1)
    gd = L.empty((R[0], 1.0, 0), name='GrandDiner')
    chrome = L.mat('#e9ecef', rough=0.2, metal=0.6)
    L.box((6.4, 2.8, 2.4), (0, 0, 1.2), chrome, bevel=0.2, parent=gd)
    L.box((6.45, 2.85, 0.3), (0, 0, 0.9), L.mat('#15aabf', rough=0.3), bevel=0.05, parent=gd)
    for i in range(6):
        L.box((0.7, 0.06, 0.6), (-2.6 + i * 1.04, -1.42, 1.55), L.mat('#ffe066', emit=0.9), bevel=0.05, parent=gd)
    L.box((0.8, 0.06, 1.2), (0, -1.43, 0.6), '#5c3d2e', bevel=0.05, parent=gd)
    L.text('GRAND DINER', 0.75, (0, -0.4, 3.05), L.glow('#ff6b9d', 3.0), 'bungee', extrude=0.08, parent=gd,
           outline=L.INK, outline_w=0.05)
    L.pop(gd, 15.6, 0.4)
    for i in range(3):
        m = L.milbil('#ffffff', ('#7048e8', '#1098ad', '#f08c00')[i], 1.1, arms='down')
        M._walk(m, lambda t, i=i: (R[0] - 5.0 + i * 0.9 + 1.2 * H.span(t, 15.8, 17.6), -1.2 - 0.3 * i, 0), 15.6, 17.7, hop=0.06)
        L.pop(m, 15.8 + i * 0.1, 0.25)
    for t, h_ in ((14.4, 2.2), (15.6, 2.8)):
        burst((R[0], -0.5, h_), t + 0.1, 18, '#ffe066', 2.4, 0.12, rnd)
        H.sfx(t, 'pop')

    # ---- the palace
    PP = (180, 0, 0)
    L.disc(40, (PP[0], 0, 0), L.mat('#8ce99a', rough=0.9))
    L.box((1.6, 12, 0.03), (PP[0], -7, 0.02), L.mat('#f1e3c6', rough=0.9), bevel=0)
    for i in range(4):
        L.tree((PP[0] + (-6.5 if i < 2 else 6.5), -2 + (i % 2) * 3, 0), 2.2)
    pal, parts = M._palace((PP[0], 0.5, 0))
    for i, p in enumerate(parts):
        L.pop(p, 19.75 + i * 0.2, 0.35)
        H.sfx(19.75 + i * 0.2, 'pop')
    glints = L.glow('#fff3bf', 3.0)
    for i in range(10):
        st = L.star_mesh(loc=(PP[0] + rnd.uniform(-3, 3), rnd.uniform(-1, 1), rnd.uniform(0.3, 2.5)), m=glints,
                         scale=rnd.uniform(0.12, 0.22))
        L.pop(st, 18.2 + i * 0.12, 0.3, st.scale.x, out=19.7, out_dur=0.15)
        L.spin(st, 0.08, axis=1)
    for k, (x, z, col) in enumerate([(-5.0, 6.4, '#ff6b6b'), (5.0, 6.8, '#4dabf7'), (-2.0, 8.0, '#ffd43b'),
                                     (2.2, 7.6, '#da77f2'), (-4.4, 7.8, '#69db7c'), (4.4, 6.2, '#ffd43b')]):
        tt = 20.6 + k * 0.22
        burst((PP[0] + x, -0.5, z), tt, 18, col, 1.8, 0.15, rnd, up=0.15)
        H.sfx(tt, 'pop', vol=0.25)

    # ---- the coins
    def coins(t):
        if t < 11.3:
            return '0'
        if t < 11.75:
            return '1,000'
        if t < 12.6:
            return '1,100'
        if t < 17.6:
            return commas(1100 * (999990 / 1100) ** H.span(t, 12.6, 17.6, smooth=False))
        if t < 19.5:
            return '999,990'
        return '1,000,000'
    H.counter('COINS %s', coins, 11.2, 21.95, x=5.0, y=3.5, width=5.8)
    H.sfx(19.5, 'coin')
    H.sfx(19.55, 'levelup')

    # ---- camera
    def shot_a(t):
        return (H.lerp((D[0] - 0.2, -7.4, 2.2), (D[0] + 0.3, -6.5, 2.0), H.span(t, 0.0, 1.45)), (D[0] + 1.0, 0.4, 1.5))

    def shot_b(t):
        return (H.lerp((1.2, -8.4, 3.2), (1.4, -7.8, 3.05), H.span(t, 1.45, 4.9)), (1.4, 0.2, 1.4))

    def shot_c(t):
        return (H.lerp((0.35, -7.6, 3.5), (0.45, -7.2, 3.4), H.span(t, 4.9, 11.0, smooth=False)), (0.45, 0.5, 1.7))

    def shot_d(t):
        return (H.lerp((D[0] + 0.4, -7.0, 2.4), (D[0] + 0.5, -6.4, 2.3), H.span(t, 11.0, 12.6)), (D[0] + 0.7, 0.3, 1.4))

    def shot_e1(t):
        return (H.lerp((-3.7, -3.6, 2.5), (-3.8, -3.2, 2.4), H.span(t, 12.6, 13.3)), (-4.0, -0.3, 1.35))

    def shot_e2(t):
        return (H.lerp((4.6, -3.4, 3.6), (4.6, -3.0, 3.5), H.span(t, 13.3, 14.0)), (4.1, -0.2, 1.6))

    def shot_f(t):
        return (H.lerp((R[0] + 0.8, -12.5, 3.8), (R[0] + 0.3, -10.8, 3.4), H.span(t, 14.0, 17.6)), (R[0], 0, 1.6))

    def shot_g(t):
        return (H.lerp((PP[0] + 2.5, -15.5, 2.2), (PP[0] + 2.0, -14.0, 2.4), H.span(t, 17.6, 22.0)), (PP[0], 0, 3.2))

    def shot_h(t):
        k = H.span(t, 22.0, END)
        return (H.lerp((PP[0] + 2.0, -14.0, 2.4), (PP[0] + 1.0, -12.0, 2.6), k), H.lerp((PP[0], 0, 3.2), (PP[0], 0, 3.6), k))

    H.shots((0.0, shot_a), (1.45, shot_b), (4.9, shot_c), (11.0, shot_d), (12.6, shot_e1), (13.3, shot_e2),
            (14.0, shot_f), (17.6, shot_g), (22.0, shot_h))

    # ---- the hook: a VIP, and the dish goes in the bin
    H.slam('A VIP!', 0.3, 1.4, y=2.4, size=2.4, sound='hit', spoken='A V I P!')
    H.punch(0.45, 1.12, 0.3)
    H.slam('KETCHUP?!', 1.75, 2.5, x=-2.6, y=2.5, size=2.0, sound='scratch', hit=False, spoken='Ketchup?!')
    H.hush(2.5, 3.8, drop=False)
    H.overlay(2.55, 3.8)
    H.sfx(2.65, 'sad')
    H.slam('INTO THE BIN!', 2.85, 3.78, y=0.3, size=2.2, sound='hit', spoken='Into the bin!')
    H.card('TRY AGAIN!', 3.8, 4.9, sound='drop', spoken='Try again!', sub='Follow the recipe!')

    # ---- swipe, flip, chop, pour, serve
    def at(t, p):
        return proj(shot_c, t, p)
    h = new_hand(4.95, 10.6, at(4.95, CARD['batter']))
    press(h, T_B, at(T_B, CARD['batter']), hold=0.4, to=at(T_B + 0.4, (PAN[0], PAN[1], 1.3)))
    pan_xy = at(T_FLIP, (PAN[0], PAN[1], 1.25))
    press(h, T_FLIP, (pan_xy[0], pan_xy[1] - 0.6), hold=0.25, to=(pan_xy[0], pan_xy[1] + 1.4))
    press(h, T_S, at(T_S, CARD['strawberry']), hold=0.35, to=at(T_S + 0.35, (BOARD[0], BOARD[1], 1.3)))
    bxy = at(CHOPS[0], (BOARD[0], BOARD[1], 1.3))
    for c in CHOPS:
        press(h, c, (bxy[0], bxy[1] + 0.7), hold=0.1, to=(bxy[0], bxy[1] - 0.3), glide=0.08)
    press(h, T_SY, at(T_SY, CARD['syrup']), hold=0.35, to=at(T_SY + 0.35, (PLATE[0], PLATE[1], 1.6)))
    press(h, T_SERVE, at(T_SERVE, (2.75, -1.12, 1.42)), glide=0.3)
    L.caption('Swipe it down!', 4.95, 6.15, spoken='Swipe it down!')
    H.slam('FLIP!', 6.3, 7.05, x=-4.4, y=2.0, size=2.2, sound='hit', hit=False, spoken='Flip!')
    H.slam('CHOP CHOP!', 7.75, 8.75, x=3.6, y=2.0, size=2.0, sound=None, hit=False, spoken='Chop chop!')
    H.slam('SYRUP!', 9.45, 10.15, x=-3.4, y=2.1, size=1.8, sound='hit', hit=False)
    H.slam('PERFECT!', 10.3, 10.97, y=0.6, size=2.4, sound='boom', spoken='Perfect!')
    H.sfx(10.35, 'levelup')

    # ---- the VIP pays double; chop, mash, stir; bigger restaurants
    H.slam('VIP PAYS x2!', 11.15, 12.5, y=-2.4, size=2.0, sound='hit', spoken='V I P pays double!')
    h2 = new_hand(12.6, 13.95, (5.5, -2.5))
    mxy = proj(shot_e1, 12.75, (MASH[0], MASH[1], 1.5))
    move(h2, 12.6, (mxy[0] + 1.0, mxy[1]))
    H.tap(h2, 12.7, mxy[0], mxy[1], hold=0.55)
    for k in range(6):
        move(h2, 12.7 + k * 0.1, (mxy[0], mxy[1] + (0.9 if k % 2 else -0.6)))
    pxy = proj(shot_e2, 13.4, (POT[0], POT[1], 1.8))
    H.tap(h2, 13.4, pxy[0] + 1.2, pxy[1], hold=0.5)
    for k in range(9):
        a = k * PI / 3
        move(h2, 13.35 + k * 0.07, (pxy[0] + 1.2 * math.cos(a), pxy[1] + 0.7 * math.sin(a)))
    H.slam('MASH!', 12.65, 13.27, x=-4.2, y=2.0, size=2.2, sound='hit', hit=False)
    H.slam('STIR!', 13.35, 13.97, x=-4.2, y=2.0, size=2.2, sound='hit', hit=False)
    L.caption('Chop! Mash! Stir!', 12.65, 13.95, spoken='Chop! Mash! Stir!')
    L.caption('Buy bigger restaurants!', 14.05, 15.6, spoken='Buy bigger, and bigger restaurants!')
    H.slam('DRIVE-THROUGH!', 14.4, 15.5, y=2.2, size=1.9, sound='boom')
    H.slam('GRAND DINER!', 15.65, 16.75, y=-2.4, size=2.0, sound='boom')
    H.slam('KA-CHING!', 16.9, 17.55, y=2.2, size=2.3, sound='coin', spoken='Ka-ching!')

    # ---- the cliffhanger: one coin short, then the palace
    H.hush(17.6, 22.0, drop=True)
    L.caption("Wait... what's that?", 17.8, 19.4, spoken="Wait. What's that?")
    H.sfx(20.6, 'riser', dur=1.4)
    H.flash(19.75, '#fff3bf')
    H.slam('THE MILBIL PALACE?!', 20.45, 21.95, y=-2.5, size=1.7, sound='scratch', hit=False, spoken='The Milbil Palace?!')

    # ---- the challenge
    H.slam('CAN YOU BUILD\nTHE PALACE?', 22.05, END - 0.15, y=-2.2, size=1.75, sound=None,
           spoken='Can you build the palace?')
    h3 = new_hand(22.9, END - 0.2, (5.5, 3.0), scale=0.75)
    for tt in (23.55, 24.35):
        xy = proj(shot_h, tt, (PP[0] + 3.2, 0.5, 5.6))
        press(h3, tt, (xy[0], max(1.8, xy[1])), glide=0.3)


# ================================================================== Lunchbox Simulator
# Story: the judges' cards flip... 0, 0, 0: ZERO?! - there was Trail Mix in
# Freckles' box, and Freckles is allergic to nuts (NUTS?!) - NEXT MORNING...
# read the note (strawberries!), shop around for the best price, then get the
# mix right: a drink, a main, a fruit and a sweet - BOX FULL! - the judges
# hold up 10, 10, 10: 30 OUT OF 30! - keep the change, and a super healthy
# tip - the music stops, the curtains open: the Royal Milbil - can you pack
# for royalty?
#
# The numbers are the game's own (README / js/data.js): Freckles brings 215
# lunch money; strawberries are 16 at Bill's, 26 at Billy's, 44 at Lebelibs; a
# water (14), a chicken wrap (51) and a yogurt pot (34) from Lebelibs leave
# 100 change. Bill's knocks a heart off the strawberries, Lebelibs adds one to
# the rest: health 95 -> Nurse Pip 10; all loves and the ask met -> Munch 10;
# the right mix, full, nothing twice -> Tidy 10. Tip: 110 x (1 + super healthy
# .35 + healthiest yet .25 + right mix .20 + full .10 + ice pack .08 + fresh
# food .0325) = 218; coins 100 + 218 = 318.

def _water(parent, loc=(0, 0, 0)):
    r = L.empty(loc, parent, name='Water')
    L.cyl(0.17, 0.62, (0, 0, 0.31), L.mat('#a5d8ff', rough=0.15, emit=0.15), parent=r)
    L.cyl(0.175, 0.2, (0, 0, 0.3), L.mat('#1c7ed6', rough=0.4), parent=r)
    L.cyl(0.09, 0.12, (0, 0, 0.68), L.mat('#ffffff', rough=0.4), parent=r)
    return r


def _wrap(parent, loc=(0, 0, 0)):
    r = L.empty(loc, parent, name='Wrap')
    for x in (-0.22, 0.22):
        L.cyl(0.2, 0.42, (x, 0, 0.2), L.mat('#f3d9a4', rough=0.7), (PI / 2, 0, 0.25), r)
        L.disc(0.16, (x - 0.05, -0.22, 0.2), L.mat('#ffc9c9', rough=0.6), (PI / 2, 0, 0.25), r)
        L.sphere(0.08, (x - 0.1, -0.2, 0.3), L.mat('#69db7c', rough=0.6), r, seg=10)
    return r


def _berries(parent, loc=(0, 0, 0), n=5):
    r = L.empty(loc, parent, name='Berries')
    red, leaf = L.mat('#ef4b5f', rough=0.3), L.mat('#2f9e44', rough=0.5)
    for i in range(n):
        a = 2 * PI * i / n
        p = (0.22 * math.cos(a), 0.18 * math.sin(a), 0.16 + 0.05 * (i % 2))
        L.sphere(1, p, red, r, seg=14, scale=(0.14, 0.14, 0.17))
        L.cone(0.1, 0.05, (p[0], p[1], p[2] + 0.17), leaf, parent=r, seg=6)
    return r


def _yogurt(parent, loc=(0, 0, 0)):
    r = L.empty(loc, parent, name='Yogurt')
    L.cone(0.26, 0.42, (0, 0, 0.21), L.mat('#ffffff', rough=0.4), parent=r, r2=1.2)
    L.cyl(0.32, 0.03, (0, 0, 0.43), L.mat('#f783ac', rough=0.25, metal=0.3), parent=r)
    L.cyl(0.33, 0.1, (0, 0, 0.27), L.mat('#ffdeeb', rough=0.4), parent=r)
    return r


def _lunchbox(loc, s=1.0, lid_open=True, food=False, body='#ffa877', lid_col='#e07f49', inner='#fff0e5', spaces=4,
              parent=None, note=None):
    """Freckles' 4-space lunchbox (or any colours). Returns (root, lid, centres)."""
    root = L.empty(loc, parent, scale=s, name='Lunchbox')
    W, D, Hh = 3.6, 2.4, 0.6
    bm, im = L.mat(body, rough=0.35), L.mat(inner, rough=0.6)
    L.box((W, D, 0.12), (0, 0, 0.06), bm, bevel=0.05, parent=root)
    for sy in (-1, 1):
        L.box((W, 0.12, Hh), (0, sy * (D / 2 - 0.06), Hh / 2), bm, bevel=0.04, parent=root)
    for sx in (-1, 1):
        L.box((0.12, D, Hh), (sx * (W / 2 - 0.06), 0, Hh / 2), bm, bevel=0.04, parent=root)
    L.box((W - 0.2, D - 0.2, 0.04), (0, 0, 0.13), im, bevel=0.0, parent=root)
    cols = 2 if spaces == 4 else 3
    for i in range(1, cols):
        L.box((0.07, D - 0.2, Hh * 0.8), (-W / 2 + i * W / cols, 0, Hh * 0.4), im, bevel=0.02, parent=root)
    L.box((W - 0.2, 0.07, Hh * 0.8), (0, 0, Hh * 0.4), im, bevel=0.02, parent=root)
    centres = [(-W / 2 + (i + 0.5) * W / cols, D / 4 * (1 if j == 0 else -1), 0.15) for j in range(2) for i in range(cols)]
    lid = L.empty((0, D / 2, Hh), root, rot=(-1.95 if lid_open else 0.0, 0, 0), name='Lid')
    L.box((W, D, 0.16), (0, -D / 2, 0.08), L.mat(lid_col, rough=0.35), bevel=0.06, parent=lid)
    L.box((1.1, 0.28, 0.18), (0, -D / 2, 0.24), L.mat('#ffd43b', rough=0.3), bevel=0.07, parent=lid)
    if note:
        n = L.empty((0.0, -1.2, -0.02), rot=(PI, 0, 0.06), parent=lid)
        L.box((2.1, 1.45, 0.03), (0, 0, 0.0), L.mat('#fff9db', rough=0.8), bevel=0.01, parent=n)
        L.text(note, 0.26, (0, 0.02, 0.03), L.toon('#1c7ed6', 1.0), rot=(0, 0, 0), extrude=0.0, parent=n)
    if food:
        _water(root, (centres[0][0], centres[0][1], 0.15))
        _wrap(root, (centres[1][0], centres[1][1], 0.15))
        _berries(root, (centres[2][0], centres[2][1], 0.15))
        _yogurt(root, (centres[3][0], centres[3][1], 0.15))
    return root, lid, centres


def _crown(parent, z, s=1.0):
    gold = L.mat('#ffd43b', rough=0.2, metal=0.8, emit=0.1)
    c = L.empty((0, 0, z), parent, name='Crown')
    L.cyl(0.3 * s, 0.14 * s, (0, 0, 0.07 * s), gold, parent=c)
    for k in range(5):
        a = 2 * PI * k / 5 + PI / 2
        L.cone(0.07 * s, 0.22 * s, (0.27 * s * math.cos(a), 0.27 * s * math.sin(a), 0.25 * s), gold, parent=c, seg=8)
        L.sphere(0.035 * s, (0.27 * s * math.cos(a), 0.27 * s * math.sin(a), 0.37 * s), L.glow('#ff6b9d', 2.0), c, seg=8)
    return c


def _judges(c, mood, scores, t_flip, rnd):
    """Munch, Nurse Pip and Tidy at their table, each with a card that flips
    over at t_flip[i] to show scores[i]."""
    L.plane((60, 40), (c[0], 4, 0), L.mat('#ffc9c9', rough=0.9))
    L.plane((30, 10), (c[0], 4.0, 4), L.mat('#f783ac', rough=0.9), rot=UP)
    for k in range(7):
        L.disc(0.5, (c[0] - 6 + k * 2, 3.95, 3.4 + (k % 2) * 1.1), L.mat('#faa2c1', rough=0.9), rot=UP)
    L.box((9, 1.2, 1.1), (c[0], 0, 0.55), L.mat('#ffffff', rough=0.5), bevel=0.06)
    L.box((9.1, 1.25, 0.1), (c[0], 0, 1.08), L.mat('#e03131', rough=0.4), bevel=0.02)
    judges = [(-3.0, 'Munch', '#ff9a3c'), (0.0, 'Nurse Pip', '#2bb5a0'), (3.0, 'Tidy', '#ff6fae')]
    cards = []
    for i, (x, name, line) in enumerate(judges):
        m = L.milbil('#ffffff', line, 2.2, (c[0] + x, 0.85, 0.0), arms='up', mood=mood)
        L.bob(m, 0.05, 0.3, phase=i, base=0.0)
        if name == 'Nurse Pip':
            L.box((0.5, 0.36, 0.24), (0, 0, 2.32), '#ffffff', bevel=0.05, parent=m)
            L.box((0.22, 0.05, 0.07), (0, -0.19, 2.33), '#e03131', bevel=0, parent=m)
            L.box((0.07, 0.05, 0.2), (0, -0.19, 2.33), '#e03131', bevel=0, parent=m)
        if name == 'Tidy':
            for sx in (-1, 1):
                L.cone(0.16, 0.3, (sx * 0.17, 0, 2.3), L.mat('#ff6fae', rough=0.4), (0, sx * PI / 2, 0), m, seg=12)
            L.sphere(0.08, (0, 0, 2.3), L.mat('#ff6fae', rough=0.4), m, seg=10)
        M._label(name, (c[0] + x, -0.68, 0.72), size=0.28, plate='#fff9db', color=L.INK)
        card = L.empty((c[0] + x + 0.8, 0.2, 2.85), name='Card')
        front = L.empty((0, 0, 0), card, UP)
        L.pill(1.15, 1.15, (0, 0, 0), L.toon('#ffffff', 0.9), front, 0.06, r=0.15)
        L.pill(1.25, 1.25, (0, 0, -0.02), L.toon(L.INK, 1.0), front, 0.04, r=0.18)
        L.text('?', 0.9, (0, -0.03, 0.05), L.toon('#adb5bd', 1.0), 'chewy', extrude=0.04, rot=(0, 0, 0), parent=front)
        back = L.empty((0, 0, 0), card, (PI / 2, 0, PI))
        L.pill(1.15, 1.15, (0, 0, 0.07), L.toon('#ffffff', 0.9), back, 0.03, r=0.15)
        L.text(scores[i], 0.95, (0, -0.04, 0.1), L.toon('#e03131' if scores[i] == '0' else '#2f9e44', 1.0), 'chewy',
               extrude=0.05, rot=(0, 0, 0), parent=back)
        L.key(card, t_flip[i] - 0.01, rot=(0, 0, 0))
        L.key(card, t_flip[i] + 0.22, rot=(0, 0, PI))
        H.sfx(t_flip[i], 'hit')
        cards.append(card)
    return cards


@ad('milbil-lunchbox', title='Lunchbox Simulator', url='milbil-lunchbox/', icon='milbil-lunchbox', tint='#e03131',
    tint2='#ff8787', seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook='Three judges. Thirty points.',
    end_voice="Play Lunchbox Simulator now. It's free!",
    music=dict(bpm=118, root=63, seed=15, lead='square', swing=0.1),
    poster=15.8)
def lunchbox_story():
    L.sky('#ff8787', '#ffe3e3', ambient='#d9b3a6')
    L.sun((0.8, -0.2, 0.6), energy=2.8)
    rnd = random.Random(61)

    # ---- the hook: the judges flip their cards... 0, 0, 0
    J = (120, 0, 0)
    _judges(J, 'o', ['0', '0', '0'], (0.5, 0.65, 0.8), rnd)
    shut, _, _ = _lunchbox((J[0], -0.15, 1.13), 0.38, lid_open=False)
    H.sfx(0.0, 'drumroll', dur=0.5)

    # ---- Freckles, the Trail Mix and the nut allergy
    FR = (180, 0, 0)
    L.plane((60, 40), (FR[0], 4, 0), L.mat('#ffe8d6', rough=0.9))
    L.plane((30, 10), (FR[0], 3.0, 4), L.mat('#ffc9c9', rough=0.9), rot=UP)
    L.box((6, 1.6, 1.0), (FR[0], 0, 0.5), L.mat('#e9c46a', rough=0.6), bevel=0.06)

    def freckles(loc, mood, arms):
        m = L.milbil('#ffffff', '#ff8a5b', 2.4, loc, arms=arms, mood=mood)
        s = 2.4
        fy, ez = -0.34 * s / 2 - 0.012 * s, 0.22 * s + 0.78 * s * 0.72
        dot = L.mat('#c0623a', rough=0.6)
        for sx in (-1, 1):
            for dx, dz in ((0.17, -0.05), (0.21, -0.09), (0.25, -0.05), (0.19, -0.13)):
                L.sphere(0.018 * s, (sx * dx * s, fy, ez + dz * s), dot, m, seg=8)
        return m
    fr1 = freckles((FR[0] - 0.4, 1.3, 0), 'o', 'down')
    L.wobble(fr1, 0.06, 0.3, axis=1)
    _lunchbox((FR[0] - 1.9, -0.1, 1.0), 0.42, lid_open=False)
    bag = L.empty((FR[0] + 1.6, -0.2, 1.0), name='TrailMix')
    L.box((0.95, 0.4, 1.2), (0, 0, 0.6), L.mat('#c98a4b', rough=0.7), bevel=0.06, parent=bag)
    L.box((0.97, 0.05, 0.45), (0, -0.2, 0.62), L.mat('#fff4e6', rough=0.7), bevel=0.02, parent=bag)
    L.text('Trail\nMix', 0.17, (0, -0.24, 0.62), L.toon(L.INK, 1.0), 'chewy', extrude=0.01, parent=bag)
    for k in range(6):
        L.sphere(1, (-0.35 + k * 0.14, -0.45, 0.07), L.mat('#a0663a', rough=0.6), bag, seg=10, scale=(0.08, 0.06, 0.06))
    sign('NUTS!', (FR[0] + 1.6, -0.5, 2.7), 2.2, None, size=0.4, plate='#e03131', fnt='bungee')
    sign('Allergic to nuts!', (FR[0] - 0.4, 0.8, 2.95), 2.45, None, size=0.3, plate='#ffffff')

    # ---- the lunchbox at home, with the note
    L.plane((80, 60), (0, 0, -1.0), L.mat('#ffe8d6', rough=0.9))
    L.box((12, 7, 0.4), (0, 1.0, -0.2), L.mat('#e9c46a', rough=0.6), bevel=0.08)
    box, lid, cen = _lunchbox((0, 0.6, 0), 1.0, note='Please pack:\nstrawberries!\nLove, Freckles')
    L.key(lid, 12.85, rot=(-1.95, 0, 0))
    L.key(lid, 13.25, rot=(0, 0, 0))
    H.sfx(13.25, 'thud')
    world = [(c[0], c[1] + 0.6, c[2]) for c in cen]
    # the mix: a drink, a main, a fruit, a sweet - each turns green when packed
    MIX = [('DRINK', 9.65), ('MAIN', 10.45), ('FRUIT', 11.2), ('SWEET', 12.05)]

    def mix_pill(body, y, plate):
        root = L.empty((-6.25, y, 0.2), L.Ctx.hud, name='Mix')
        L.text(body, 0.5, (0, -0.04, 0.3), L.toon('#ffffff', 0.6), 'chewy', extrude=0.08, rot=(0, 0, 0), parent=root,
               outline=L.INK, outline_w=0.06)
        L.pill(2.5, 0.66, (0, 0.02, 0), L.toon(plate, 0.75), root, 0.1)
        L.pill(2.7, 0.86, (0.08, -0.1, -0.08), L.toon(L.INK, 1.0), root, 0.08)
        return L.hud_obj(root)
    for i, (name, t) in enumerate(MIX):
        y = 1.5 - i * 1.0
        g = mix_pill(name, y, '#868e96')
        L.pop(g, 9.0 + i * 0.06, 0.25, 1.0, out=t, out_dur=0.05)
        ok = mix_pill(name, y, '#2f9e44')
        L.pop(ok, t, 0.3, 1.0, out=13.2, out_dur=0.2)
    # each one: a price pops up over its space, a tap buys it, it drops in
    buys = [(_water, 0, 'Lebelibs 14', '#9775fa', 9.25), (_wrap, 1, 'Lebelibs 51', '#9775fa', 10.05),
            (_berries, 2, None, None, 10.8), (_yogurt, 3, 'Lebelibs 34', '#9775fa', 11.65)]
    for mk, k, tag, col, t in buys:
        p = world[k]
        if tag:
            s = sign(tag, (p[0], p[1] - 0.6, 1.75), t - 0.35, t + 0.03, size=0.3, plate=col)
        it = L.empty(name='Food')
        mk(it)
        drop(it, t + 0.05, p, h=3.2, dur=0.38)
        H.sfx(t + 0.43, 'drop' if k == 0 else 'thud', vol=0.5)
        burst((p[0], p[1], p[2] + 0.5), t + 0.43, 10, '#ffe066', 1.0, 0.07, rnd)

    # ---- three shops, three prices for strawberries
    S = (60, 0, 0)
    L.plane((60, 40), (S[0], 4, 0), L.mat('#d3f9d8', rough=0.9))
    L.box((14, 2.4, 0.05), (S[0], -1.6, 0.03), L.mat('#dee2e6', rough=0.8), bevel=0)
    shops = [(-3.5, "Bill's", '#f2a33c', '16', True), (0.0, "Billy's", '#4aa3e8', '26', False),
             (3.5, 'Lebelibs', '#9775fa', '44', False)]
    walls = {"Bill's": '#ffe8cc', "Billy's": '#d0ebff', 'Lebelibs': '#e5dbff'}
    T_BUY = 7.45
    for x, name, col, price, best in shops:
        L.house((S[0] + x, 1.8, 0), 2.5, wall=walls[name], roof=col)
        M._label(name, (S[0] + x, 0.3, 3.55), size=0.4, plate=col, fnt='chewy')
        stand = L.empty((S[0] + x, -0.9, 0))
        L.box((1.4, 0.8, 0.75), (0, 0, 0.375), L.mat('#c98034', rough=0.6), bevel=0.04, parent=stand)
        _berries(stand, (0, 0, 0.75))
        tag = M._label(price, (S[0] + x + 0.15, -1.4, 2.25), size=0.6, plate='#ffffff', color=L.INK, fnt='chewy', w=1.5)
        L.coin((-0.45, 0.0, 0.1), 0.2, tag, rot=(0, 0, 0))
        L.pop(tag, 6.6 + (x + 3.5) * 0.06, 0.3)
        L.wobble(tag, 0.08, 0.2, axis=1, phase=x)
        if best:
            b = M._label('BEST', (S[0] + x - 0.85, -1.6, 2.95), size=0.34, plate='#2f9e44', fnt='chewy')
            L.pop(b, 7.0, 0.3)
            L.wobble(b, 0.15, 0.25, axis=1)
            L.key(tag, T_BUY - 0.02, scale=1.0)
            L.key(tag, T_BUY + 0.08, scale=0.85)
            L.key(tag, T_BUY + 0.25, scale=1.0)
            fly = L.empty(name='Bought')
            _berries(fly)
            route(fly, [(T_BUY, (S[0] + x, -0.9, 0.8)), (T_BUY + 0.6, (S[0] + x + 1.5, -2.5, 4.5), 0.8)])
            L.pop(fly, T_BUY, 0.1, 1.0, out=T_BUY + 0.55, out_dur=0.1)
    H.sfx(T_BUY + 0.03, 'coin')

    # ---- the judges again: 10, 10, 10
    J2 = (150, 0, 0)
    _judges(J2, 'happy', ['10', '10', '10'], (14.35, 14.7, 15.05), rnd)
    _lunchbox((J2[0] - 1.55, -0.25, 1.13), 0.38, lid_open=True, food=True)
    H.sfx(13.45, 'drumroll', dur=0.85)
    M._confetti((J2[0], -1.0, 0.0), 15.35, 16.4, n=60, spread=5.0, h=6.0, rnd=rnd)

    # ---- Freckles is happy; coins
    FR2 = (210, 0, 0)
    L.plane((60, 40), (FR2[0], 4, 0), L.mat('#ffe8d6', rough=0.9))
    L.plane((30, 10), (FR2[0], 3.0, 4), L.mat('#ffc9c9', rough=0.9), rot=UP)
    L.box((6, 1.6, 1.0), (FR2[0], 0, 0.5), L.mat('#e9c46a', rough=0.6), bevel=0.06)
    fr2 = freckles((FR2[0] + 0.6, 1.3, 0), 'happy', 'up')
    L.bob(fr2, 0.15, 0.4, base=0.0)
    _lunchbox((FR2[0] - 1.75, -0.2, 1.0), 0.45, lid_open=True, food=True)
    word('Yum!', (FR2[0] + 1.5, 0.8, 3.0), 16.45, None, size=0.55, color='#ffffff')
    for i in range(18):
        c = L.coin((0, 0, 0), 0.22)
        x0, y0 = FR2[0] + rnd.uniform(-3.8, 3.8), rnd.uniform(-1.6, 0.6)
        st = 16.4 + rnd.uniform(0, 1.1)
        L.bake(c, lambda t, x0=x0, y0=y0, st=st: {'loc': (x0, y0, max(1.1, 6.5 - 6.5 * max(0, t - st))),
                                                     'rot': (PI / 2, 0, t * 6 + x0)}, 16.3, 17.8, rot=True)
        L.pop(c, st, 0.1)
    for k in range(6):
        H.sfx(16.5 + k * 0.18, 'coin')

    # ---- the Royal Milbil, behind the curtains
    RY = (240, 0, 0)
    L.plane((60, 40), (RY[0], 4, 0), L.mat('#f3d9fa', rough=0.9))
    L.plane((30, 10), (RY[0], 3.0, 4), L.mat('#7048e8', rough=0.9), rot=UP)
    for k in range(9):
        L.star_mesh(loc=(RY[0] - 6 + k * 1.5, 2.95, 2.8 + (k % 3) * 0.9), m=L.glow('#ffe066', 1.5), scale=0.18)
    L.box((1.8, 6, 0.04), (RY[0], -1.0, 0.02), L.mat('#c92a2a', rough=0.8), bevel=0)
    royal = L.milbil('#fff9db', '#e0b000', 2.4, (RY[0], 1.0, 0), arms='out')
    _crown(royal, 2.4, 2.4 * 0.5)
    L.box((1.7, 0.1, 1.9), (0, 0.45, 1.3), L.mat('#c92a2a', rough=0.6), bevel=0.06, parent=royal)
    L.box((1.75, 0.12, 0.18), (0, 0.4, 2.2), L.mat('#ffffff', rough=0.7), bevel=0.06, parent=royal)
    L.bob(royal, 0.06, 0.25, base=0.0)
    L.box((2.6, 1.2, 0.8), (RY[0], -0.4, 0.4), L.mat('#ffffff', rough=0.5), bevel=0.06)
    gold_box, _, _ = _lunchbox((RY[0], -0.4, 0.8), 0.42, lid_open=False, body='#f5c542', lid_col='#c9961a',
                               inner='#fff6d9', spaces=6)
    velvet = L.mat('#a61e4d', rough=0.7)
    for sx in (-1, 1):
        cur = L.empty((RY[0] + sx * 0.42, -1.6, 0), name='Curtain')
        for k in range(5):
            L.cyl(0.4, 5.2, (sx * (k * 0.7), 0, 2.6), velvet, parent=cur, seg=16)
        L.key(cur, 0.0, loc=(RY[0] + sx * 0.42, -1.6, 0))
        L.key(cur, 19.1, loc=(RY[0] + sx * 0.42, -1.6, 0))
        L.key(cur, 19.9, loc=(RY[0] + sx * 4.6, -1.6, 0))
    L.box((9, 0.6, 0.7), (RY[0], -1.7, 5.0), L.mat('#ffd43b', rough=0.3, metal=0.6), bevel=0.1)
    H.sfx(19.1, 'whoosh', dur=0.8)
    burst((RY[0], 0.2, 2.8), 19.9, 20, '#ffe066', 2.4, 0.12, rnd)
    H.sfx(19.9, 'sparkle')
    sign("Nothing from Bill's!", (RY[0], 0.4, 3.75), 20.3, None, size=0.3, plate='#ffffff')

    # ---- counters
    def money(t):
        v = 215
        for tt, d in ((T_BUY + 0.03, 16), (9.25, 14), (10.05, 51), (11.65, 34)):
            if t >= tt:
                v -= d
        return v
    H.counter('LUNCH MONEY %d', money, 6.55, 13.4, x=-4.7, y=3.5, width=5.6)

    def coins(t):
        if t < 16.5:
            return 0
        if t < 16.95:
            return 100
        return int(round(100 + 218 * H.span(t, 16.95, 17.5)))
    H.counter('COINS %d', coins, 16.35, 17.8, x=5.0, y=3.5, width=4.4)

    # ---- camera
    def shot_a(t):
        return (H.lerp((J[0] + 0.4, -9.8, 2.7), (J[0] + 0.3, -8.9, 2.6), H.span(t, 0.0, 1.95)), (J[0] + 0.3, 0, 1.9))

    def shot_b(t):
        return (H.lerp((FR[0] + 0.6, -7.0, 2.3), (FR[0] + 0.3, -6.3, 2.2), H.span(t, 1.95, 3.8)), (FR[0], 0, 1.55))

    def shot_c(t):
        return (H.lerp((0.3, -3.0, 3.3), (0.1, -2.2, 3.0), H.span(t, 3.8, 6.5)), (0.0, 2.34, 1.65))

    def shot_d(t):
        return (H.lerp((S[0] + 0.7, -12.3, 2.8), (S[0] + 0.35, -11.3, 2.8), H.span(t, 6.5, 8.95)), (S[0] + 0.2, 0, 2.15))

    def shot_e(t):
        return (H.lerp((0.25, -6.2, 5.0), (0.1, -5.5, 4.6), H.span(t, 8.95, 13.4)), (0.0, 0.55, 0.45))

    def shot_f(t):
        return (H.lerp((J2[0] + 0.6, -9.9, 2.75), (J2[0] + 0.4, -8.9, 2.6), H.span(t, 13.4, 16.3)), (J2[0] + 0.4, 0, 1.95))

    def shot_g(t):
        return (H.lerp((FR2[0] + 0.5, -7.4, 2.4), (FR2[0] + 0.2, -6.6, 2.3), H.span(t, 16.3, 17.8)), (FR2[0], 0, 1.6))

    def shot_h(t):
        return (H.lerp((RY[0], -10.5, 2.5), (RY[0], -8.6, 2.5), H.span(t, 17.8, 22.0)), (RY[0], 0, 2.0))

    def shot_i(t):
        return (H.lerp((RY[0], -8.6, 2.5), (RY[0] + 0.5, -7.6, 2.6), H.span(t, 22.0, END)), (RY[0], 0, 2.1))

    H.shots((0.0, shot_a), (1.95, shot_b), (3.8, shot_c), (6.5, shot_d), (8.95, shot_e), (13.4, shot_f),
            (16.3, shot_g), (17.8, shot_h), (22.0, shot_i))

    # ---- the hook
    H.slam('ZERO?!', 0.9, 1.92, y=-2.2, size=2.6, sound='boom', spoken='Zero?!')
    H.shake(0.9, 0.35, 0.015)
    H.hush(1.95, 3.8, drop=False)
    H.overlay(1.98, 3.8)
    H.sfx(2.05, 'sad')
    H.slam('NUTS?!', 2.1, 3.78, y=-2.3, size=2.4, sound='hit', spoken='Nuts?!')
    H.card('NEXT MORNING...', 3.8, 4.9, sound='drop', spoken='Next morning...')

    # ---- read the note, shop around
    h = new_hand(5.0, 6.4, (5.5, -2.5))
    press(h, 5.6, proj(shot_c, 5.6, (0.95, 2.2, 1.45)), glide=0.3)
    L.caption('Read the note!', 4.95, 6.45, spoken='Read the note!')
    h2 = new_hand(6.75, 8.8, (5.5, -2.5))
    press(h2, T_BUY, proj(shot_d, T_BUY, (S[0] - 2.75, -1.4, 2.25)), glide=0.35)
    L.caption('Shop around!', 6.55, 8.9, spoken='Shop around, for the best price!')

    # ---- get the mix right
    h3 = new_hand(8.95, 12.2, (5.5, -2.5))
    for mk, k, tag, col, t in buys:
        if tag:
            press(h3, t, proj(shot_e, t, (world[k][0], world[k][1] - 0.6, 1.75)), glide=0.25)
    L.caption('Get the mix right!', 9.0, 11.0, spoken='Get the mix just right!')
    for i, (name, t) in enumerate(MIX):
        H.slam(name + '!', t - 0.15, t + 0.55, x=4.6, y=1.9, size=1.6, sound='pop', hit=False,
               tilt=(-0.08 if i % 2 == 0 else 0.08))
    H.slam('BOX FULL!', 12.45, 13.35, y=2.2, size=2.2, sound='boom', spoken='Box full!')

    # ---- the payoff
    H.slam('30 OUT OF 30!', 15.3, 16.28, y=-2.1, size=2.1, sound='boom', spoken='Thirty out of thirty!')
    H.flash(15.3)
    H.sfx(15.35, 'levelup')
    H.slam('KEEP THE CHANGE!', 16.4, 17.1, y=2.2, size=1.7, sound='hit', hit=False)
    H.slam('SUPER HEALTHY!', 17.12, 17.75, y=2.2, size=1.7, sound='hit', hit=False, spoken='Super healthy!')

    # ---- the cliffhanger
    H.hush(17.8, 22.0, drop=True)
    L.caption("Wait... what's that?", 18.25, 19.75, spoken="Wait. What's that?")
    H.sfx(20.6, 'riser', dur=1.4)
    H.slam('THE ROYAL MILBIL?!', 20.45, 21.95, y=-2.3, size=1.8, sound='scratch', hit=False, spoken='The Royal Milbil?!')

    # ---- the challenge
    H.slam('CAN YOU PACK\nFOR ROYALTY?', 22.05, END - 0.15, y=-2.2, size=1.75, sound=None,
           spoken='Can you pack for royalty?')
    h4 = new_hand(22.9, END - 0.2, (5.5, 3.0), scale=0.75)
    for tt in (23.55, 24.35):
        xy = proj(shot_i, tt, (RY[0] + 0.95, 0.4, 3.75))
        press(h4, tt, (xy[0], max(1.8, xy[1])), glide=0.3)
