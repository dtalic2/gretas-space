"""30-second story ads for Milbil.io, Milbil GO, M-I-L-B-I-L Garden and
Milbil Books (they replace those games' 15 s ads in scenes_milbils.py and
scenes_more.py). Built like the Milbil Clash ad in scenes_snakes.py, with the
hook tools in hooklib.py, each with its own story from its own game:

- Milbil.io: Petal cuts your trail - play again - loop, fill, catch Petal -
  first place - Sneaky mode, they're ALL coming - can you take the island?
- Milbil GO: a legendary! - it breaks free and runs away - keep walking,
  swipe bubbles, fill the Milbil Book - Sunny again: Excellent! Gotcha! -
  night falls: Boo! - can you find them all?
- M-I-L-B-I-L Garden: Bramble undercuts you, nobody buys - grow what he
  doesn't, Ka-ching, sold out, a greenhouse - the Tropical Dome - can you
  grow a Golden Melon?
- Milbil Books: "TOO SMALL!" Chomp is squashed in a tiny panel and Sunny
  bonks off it - add a milbil and the panel grows - drag the dots, bubbles,
  think, shout, glow pen, sounds - Done, onto the shelf, Read Aloud - a new
  comic every day? - can you make your own comic?
"""
import math
import random

import bpy

import adlib as L
import hooklib as H
from adlib import ad
from mathutils import Vector

import scenes_milbils as SM     # _poly_land, _label, _carrot, _map_pin, _stall
import scenes_more as SMO       # _bubble, _cover

PI = math.pi
V = Vector
END = 25.5      # each story runs to here, then the end card to 30 s
UP = (PI / 2, 0, 0)


# ------------------------------------------------------------------ helpers

def keys_walk(keys, pts, speed):
    """Walk on from the last (t, x, y) in keys through pts at speed; returns
    the time it gets to the last point."""
    t, x, y = keys[-1]
    for bx, by in pts:
        t += math.hypot(bx - x, by - y) / speed
        keys.append((t, bx, by))
        x, y = bx, by
    return t


def keys_wait(keys, until):
    t, x, y = keys[-1]
    keys.append((max(t, until), x, y))
    return keys[-1][0]


def track(keys):
    """(t, x, y) keys joined by straight lines -> fn(t) -> Vector."""
    ks = sorted(keys, key=lambda k: k[0])

    def fn(t):
        if t <= ks[0][0]:
            return V((ks[0][1], ks[0][2], 0))
        for (ta, xa, ya), (tb, xb, yb) in zip(ks, ks[1:]):
            if t <= tb:
                k = (t - ta) / max(1e-6, tb - ta)
                return V((xa + (xb - xa) * k, ya + (yb - ya) * k, 0))
        return V((ks[-1][1], ks[-1][2], 0))
    return fn


def smooth(fn, w=0.5, n=9):
    """fn averaged over a window w wide (takes the corners off a camera)."""
    def g(t):
        acc = V((0, 0, 0))
        for i in range(n):
            acc += V(fn(t - w / 2 + w * i / (n - 1)))
        return acc / n
    return g


def hard(obj, t_in=None, t_out=None, size=1.0):
    """Hard cuts: hidden before t_in and from t_out (scale keys)."""
    if t_in is not None and t_in > 0:
        L.key(obj, 0.0, scale=0.0001)
        L.key(obj, t_in - 1 / L.FPS, scale=0.0001)
        L.key(obj, t_in, scale=size)
    else:
        L.key(obj, 0.0, scale=size)
    if t_out is not None:
        L.key(obj, t_out - 1 / L.FPS, scale=size)
        L.key(obj, t_out, scale=0.0001)
    L.set_interp(obj, 'CONSTANT', 'scale')


def trail(fn, ta, tb, color, gone=None, r=0.085, z=0.07, strength=3.5):
    """A glowing line that grows behind fn(t) from ta to tb (and is gone at
    gone). Before t = 0 it is already part-drawn."""
    n = max(2, int((tb - ta) / 0.04))
    pts = []
    for i in range(n + 1):
        p = fn(ta + (tb - ta) * i / n)
        pts.append((p[0], p[1], z))
    tb_ = L.tube(pts, r, L.glow(color, strength))
    cu = tb_.data
    cu.bevel_factor_mapping_end = 'RESOLUTION'
    t0 = max(0.0, ta)
    cu.bevel_factor_end = H.clamp01((t0 - ta) / max(1e-6, tb - ta))
    cu.keyframe_insert('bevel_factor_end', frame=L.F(t0))
    cu.bevel_factor_end = 1.0
    cu.keyframe_insert('bevel_factor_end', frame=L.F(tb))
    L.set_interp(cu, 'LINEAR')
    hard(tb_, ta if ta > 0 else None, gone)
    return tb_


def figure(art, h=1.4, strength=1.15, name='Fig'):
    """One of Greta's drawings, turned to the camera: (root to move, body to
    scale)."""
    root = L.empty(name=name)
    body = L.empty((0, 0, 0), root, name=name + 'Body')
    L.billboard(L.drawing(art, h, (0, 0, 0), parent=body, strength=strength))
    return root, body


def sparks(center, t0, n=14, color='#ffd43b', r=1.6, size=0.12, seed=1, glow_s=3.0, up=0.6):
    """Little glowing balls flying out from center at t0."""
    rnd = random.Random(seed)
    m = L.glow(color, glow_s)
    for i in range(n):
        a = 2 * PI * i / n + rnd.uniform(-0.2, 0.2)
        el = rnd.uniform(-0.4, 1.0)
        d = (math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el) + up)
        h = L.empty(center, name='Spark')
        L.sphere(size, (0, 0, 0), m, h, seg=10)

        def fly(t, d=d):
            k = H.ease((t - t0) / 0.5)
            return {'loc': (center[0] + d[0] * r * k, center[1] + d[1] * r * k,
                            center[2] + d[2] * r * k - 0.6 * max(0.0, t - t0) ** 2)}
        L.bake(h, fly, t0, min(END, t0 + 0.9))
        L.pop(h, t0, 0.1, 1.0, out=t0 + 0.55, out_dur=0.25)


def float_text(body, loc, t, dur=1.1, size=0.55, color='#ffffff', rise=0.8):
    """Words that pop up at loc, float up a little and go (turned to the camera)."""
    h = L.empty(loc, name='Float')
    o = L.text(body, size, (0, 0, 0), L.toon(color, 0.6), 'chewy', extrude=0.12, parent=h, outline=L.INK,
               outline_w=0.08)
    L.billboard(o)
    L.pop(h, t, 0.25, 1.0, out=t + dur, out_dur=0.2)
    L.key(h, t, loc=loc)
    L.key(h, t + dur + 0.2, loc=(loc[0], loc[1], loc[2] + rise))
    return h


def crown(parent, loc, s=1.0):
    """A little glowing gold crown, like the one the leader wears."""
    c = L.empty(loc, parent, name='Crown')
    gold = L.glow('#ffd43b', 2.2)
    L.cyl(0.3 * s, 0.18 * s, (0, 0, 0.09 * s), gold, parent=c)
    for j in range(5):
        a = j * 2 * PI / 5
        L.cone(0.09 * s, 0.3 * s, (0.25 * s * math.cos(a), 0.25 * s * math.sin(a), 0.32 * s), gold, parent=c)
        L.sphere(0.05 * s, (0.25 * s * math.cos(a), 0.25 * s * math.sin(a), 0.5 * s), L.glow('#ff4d6d', 2.5), parent=c)
    return c


# ================================================================== Milbil.io
# Story: almost home... SNIP! Petal cuts your trail - play again - drag to walk
# out and loop back home (5%) - cut Petal's trail, gotcha - bigger loops, 10%,
# 25%, first place and the crown - the music stops: they're ALL coming, Sneaky
# mode - can you take the whole island?

IO_COL = {'sunny': ('#f4b400', '#ffe066'), 'petal': ('#ff6f61', '#ffb3ab'), 'chomp': ('#4f5bd5', '#9aa5ff'),
          'hattie': ('#d65cd6', '#f3a6f3'), 'scoop': ('#37b24d', '#8ce99a')}


def _rect(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def _land(pts, who, z, strength=0.42):
    c, e = IO_COL[who]
    return SM._poly_land(pts, c, z=z, edge=e, strength=strength)


def _io_fmt(v):
    return ('%.2f%%' % v) if v < 10 else ('%.1f%%' % v)


@ad('milbil-io', title='Milbil.io', url='milbil-io/', icon='milbil-io', tint='#5f3dc4', tint2='#845ef7',
    seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook='Make the WHOLE island yours!',
    end_voice="Play Milbil dot I O now. It's free!",
    music=dict(bpm=128, root=60, minor=True, seed=5, lead='square'),
    bloom=dict(threshold=0.7, strength=0.85, size=0.75), poster=17.9)
def milbil_io():
    L.sky('#2b1466', '#120826', ambient='#2a2050', strength=0.5)
    L.sun(energy=0.8)
    rnd = random.Random(31)
    # the round black island floating in purple, with a glowing edge
    L.cyl(9.0, 0.6, (0, 0, -0.3), L.mat('#08080e', rough=0.7), seg=96)
    L.torus(9.0, 0.08, (0, 0, 0.0), L.glow('#9775fa', 3))
    for i in range(60):
        a = rnd.uniform(0, 2 * PI)
        r = rnd.uniform(10.5, 32)
        L.sphere(rnd.uniform(0.04, 0.1), (r * math.cos(a), r * math.sin(a), rnd.uniform(-7, -1)), L.glow('#d0bfff', 3), seg=6)

    T_CUT = 2.0                 # Petal crosses your trail
    T_POP = 2.12                # ... and you're caught
    T_R2 = 4.9                  # play again

    # ---- round 1: Sunny is out on a big loop, nearly home
    HOME = _rect(-5, -4, -3, -2)
    home1 = _land(HOME, 'sunny', 0.02)
    hard(home1, None, 3.8)
    r1 = [(-3, -3), (2.5, -3), (2.5, 2.0), (-4, 2.0), (-4, -2.0), (-4, -2.6)]
    k1 = [(T_CUT - 18.0 / 2.6, -3.0, -3.0)]
    keys_walk(k1, r1[1:], 2.6)
    p_r1 = track(k1)
    trail(p_r1, k1[0][0], T_POP, IO_COL['sunny'][1], gone=T_POP + 0.06)

    # ---- round 2: walk out, loop back, again and again
    k2 = [(3.8, -4.0, -3.0)]
    keys_wait(k2, 5.2)
    TA_X = keys_walk(k2, [(-3, -3)], 3.6)
    TA = keys_walk(k2, [(0, -3), (0, -0.5), (-4.5, -0.5), (-4.5, -2.0)], 3.6)
    TB_X = keys_walk(k2, [(-1.2, -1.1), (-1.2, -0.5)], 5.0)
    T_CATCH = keys_walk(k2, [(-1.2, 3.0), (1.0, 3.0)], 4.2)
    TB = keys_walk(k2, [(3.0, 3.0), (3.0, -2.0), (0.0, -2.0)], 4.2)
    TC_X = keys_walk(k2, [(-2.0, -2.0), (-2.0, -3.0)], 5.0)
    TC = keys_walk(k2, [(-2.0, -4.8), (6.5, -4.8), (6.5, 1.5), (3.0, 1.5)], 6.0)
    keys_walk(k2, [(0.5, 1.5)], 2.0)
    TD_X = keys_walk(k2, [(0.5, 3.0)], 3.0)
    keys_walk(k2, [(0.5, 4.6), (-3.0, 4.6), (-3.0, 2.1)], 3.0)
    keys_walk(k2, [(-3.0, 1.3)], 0.8 / max(0.5, END - k2[-1][0]))
    p_r2 = track(k2)
    T_CROWN = TC + 0.58

    def hero_p(t):
        return p_r1(t) if t < 3.8 else p_r2(t)

    hero, hbody = figure('sunny', 1.5, 1.2, 'Sunny')
    L.bake(hero, lambda t: {'loc': hero_p(t)}, 0.0, END)
    L.key(hbody, T_POP - 0.02, scale=1.0)
    L.key(hbody, T_POP + 0.06, scale=1.35)
    L.key(hbody, T_POP + 0.14, scale=0.0001)
    L.pop(hbody, T_R2, 0.3, 1.0)
    pc = p_r1(T_POP)
    sparks((pc.x, pc.y, 0.8), T_POP + 0.05, 18, IO_COL['sunny'][1], 2.2, 0.08, seed=2, glow_s=2.5)
    cr = crown(hbody, (0, 0, 1.45), 0.75)
    L.pop(cr, T_CROWN, 0.35, 1.0, spin=1.2)

    # my land, growing: home, then A, B and C
    home2 = _land(HOME, 'sunny', 0.02)
    L.pop(home2, T_R2, 0.3)
    land_a = _land([(-5, -4), (-3, -4), (-3, -3), (0, -3), (0, -0.5), (-5, -0.5)], 'sunny', 0.03)
    L.pop(land_a, TA, 0.3)
    land_b = _land([(-5, -4), (-3, -4), (-3, -3), (0, -3), (0, -2), (3, -2), (3, 3), (-1.2, 3), (-1.2, -0.5),
                    (-5, -0.5)], 'sunny', 0.04)
    L.pop(land_b, TB, 0.3)
    land_c = _land([(-5, -4), (-3, -4), (-3, -3), (-2, -3), (-2, -4.8), (6.5, -4.8), (6.5, 1.5), (3, 1.5), (3, 3),
                    (-1.2, 3), (-1.2, -0.5), (-5, -0.5)], 'sunny', 0.05)
    L.pop(land_c, TC, 0.35)
    tc = IO_COL['sunny'][1]
    trail(p_r2, TA_X, TA, tc, gone=TA + 0.05)
    trail(p_r2, TB_X, TB, tc, gone=TB + 0.05)
    trail(p_r2, TC_X, TC, tc, gone=TC + 0.05)
    trail(p_r2, TD_X, END, tc)
    float_text('+6.79%', tuple(p_r2(TA) + V((0, 0, 2.0))), TA + 0.05, color='#ffe066')
    float_text('+15.6%', tuple(p_r2(TB) + V((0, 0, 2.0))), TB + 0.05, color='#ffe066')

    # ---- Petal
    PETAL_LAND = _rect(3.5, 0, 7, 3.5)
    pl = _land(PETAL_LAND, 'petal', 0.025)
    L.key(pl, T_CATCH, scale=1.0)
    L.key(pl, T_CATCH + 0.25, scale=0.0001)
    kp1 = [(0.0, 6.2, 3.0)]
    keys_wait(kp1, T_CUT - 4.61 / 2.6)
    tp1x = keys_walk(kp1, [(3.5, 0.6)], 2.6)
    keys_walk(kp1, [(2.5, 0.6), (1.4, 0.6)], 2.6)
    pp1 = track(kp1)
    trail(pp1, tp1x, kp1[-1][0], IO_COL['petal'][1], gone=3.8)
    kp2 = [(3.8, 5.6, 2.0)]
    keys_wait(kp2, 8.6)
    tp2x = keys_walk(kp2, [(3.5, 2.0)], 3.0)
    keys_walk(kp2, [(1.0, 2.0), (1.0, 4.4)], 3.0)
    pp2 = track(kp2)
    trail(pp2, tp2x, kp2[-1][0], IO_COL['petal'][1], gone=T_CATCH + 0.05)
    # caught Petal comes back with a fresh patch, top right
    PETAL_NEW = _rect(3.4, 3.6, 5.8, 6.0)
    pl2 = _land(PETAL_NEW, 'petal', 0.025)
    L.pop(pl2, 14.8, 0.3)

    # the others, in their own lands, and at 19.6 they ALL come for your trail
    T_GO, T_NEAR = 19.6, 21.6
    others = [('scoop', _rect(-7.4, 1.6, -5.0, 4.2), (-6.2, 2.9), (-4.15, 3.5), (-4.0, 3.45), 0.0),
              ('chomp', _rect(-2.8, 5.6, 0.0, 8.0), (-1.4, 6.8), (-1.45, 5.2), (-1.45, 5.02), 1.3),
              ('hattie', _rect(-8.0, -3.0, -5.6, -0.8), (-6.8, -1.9), (-4.75, 1.9), (-4.5, 2.0), 2.6),
              ('petal', PETAL_NEW, (4.6, 4.8), (1.15, 4.0), (0.95, 3.95), 3.9)]
    for who, rect, c, near, last, ph in others:
        if who != 'petal':
            _land(rect, who, 0.025)

        def wander(t, c=c, ph=ph):
            return V((c[0] + 0.45 * math.sin(t * 0.9 + ph), c[1] + 0.35 * math.cos(t * 1.1 + ph), 0))
        w0 = wander(T_GO)
        kk = [(T_GO, w0.x, w0.y), (T_NEAR, near[0], near[1]), (END, last[0], last[1])]
        go = track(kk)

        def pos(t, wander=wander, go=go):
            return wander(t) if t < T_GO else go(t)
        if who == 'petal':
            root, body = figure('petal', 1.3, 1.15, 'PetalNew')
            L.pop(body, 14.8, 0.3)
        else:
            root, body = figure(who, 1.35, 1.15, who.title())
        L.bake(root, lambda t, pos=pos: {'loc': pos(t)}, 0.0, END)
        # where it steps out of its land, its trail starts
        x0, y0 = rect[0]
        x1, y1 = rect[2]
        t_out = T_GO
        for i in range(200):
            tt = T_GO + (END - T_GO) * i / 200
            p = pos(tt)
            if not (x0 <= p.x <= x1 and y0 <= p.y <= y1):
                t_out = tt
                break
        trail(pos, t_out, END, IO_COL[who][1])

    # Petal herself: round 1, round 2, caught
    pet, pbody = figure('petal', 1.3, 1.15, 'Petal')

    def petal_p(t):
        if t < 3.8:
            return pp1(t)
        if t < 8.6:
            return V((5.6 + 0.3 * math.sin(t * 1.2), 2.0 + 0.3 * math.cos(t), 0))
        return pp2(t)
    L.bake(pet, lambda t: {'loc': petal_p(t)}, 0.0, END)
    L.key(pbody, T_CATCH, scale=1.0)
    L.key(pbody, T_CATCH + 0.08, scale=1.35)
    L.key(pbody, T_CATCH + 0.16, scale=0.0001)
    q = pp2(T_CATCH)
    sparks((q.x, q.y, 0.8), T_CATCH + 0.05, 18, IO_COL['petal'][1], 2.2, 0.08, seed=5, glow_s=2.5)

    # ---- the camera
    hs = smooth(hero_p, 0.6)

    def shot_a(t):
        p = hs(t)
        return (p + V((2.1, 2.7, 2.5)), p + V((-1.6, -1.4, 0.55)))

    def shot_snip(t):
        k = H.span(t, 1.35, 2.12)
        return (H.lerp(V((0.6, -2.9, 1.2)), V((0.8, -2.6, 1.15)), k), V((3.1, 0.9, 0.75)))

    def shot_pop(t):
        return (V((-3.0, -2.9, 2.3)), V((-4.0, 0.8, 0.75)))

    def shot_b(t):
        k = H.span(t, 2.55, 3.8)
        p = pp1(t)
        return (H.lerp(V((2.2, -2.9, 1.5)), V((2.0, -2.5, 1.4)), k) + V((p.x - 1.4, 0, 0)), V((p.x + 0.1, 0.6, 0.85)))

    def follow(off, look):
        def f(t):
            p = hs(t)
            return (p + V(off), p + V(look))
        return f

    def shot_catch(t):
        k = H.span(t, 10.25, 12.2)
        return (H.lerp(V((6.6, -0.9, 4.0)), V((6.2, -0.6, 3.8)), k), V((0.6, 3.4, 0.6)))

    def shot_wide(t):
        k = H.span(t, 11.3, 13.25)
        return (H.lerp(V((0.5, -10.8, 11.8)), V((0.5, -10.0, 11.0)), k), V((0.2, 0.0, 0.0)))

    def shot_crown(t):
        p = hs(t)
        return (V((p.x + 0.4, p.y - 3.9, 1.75)), V((p.x, p.y, 1.15)))

    def shot_wait(t):
        k = H.span(t, 18.5, 20.45)
        return (H.lerp(V((-1.0, -4.6, 12.5)), V((-1.0, -3.9, 11.4)), k), V((-1.3, 3.0, 0.0)))

    def shot_sneaky(t):
        p = hs(t)
        return (p + V((0.4, -3.6, 6.8)), p + V((0.1, 0.6, 0.0)))

    def shot_close(t):
        k = H.span(t, 22.0, END)
        return (H.lerp(V((-2.0, -2.9, 2.5)), V((-2.1, -2.4, 2.35)), k), V((-2.7, 2.0, 0.6)))

    H.shots((0.0, shot_a), (1.35, shot_snip), (T_POP, shot_pop), (2.55, shot_b), (T_R2, follow((0.8, -7.0, 6.4), (0.3, 1.2, 0.0))),
            (9.0, follow((-2.6, -5.6, 4.6), (0.5, 2.2, 0.3))), (10.25, shot_catch), (11.3, shot_wide),
            (13.25, H.orbit((0.5, -0.8, 0.0), 11.5, 12.5, -1.95, -1.45, 13.25, TC)),
            (TC, shot_crown), (18.5, shot_wait), (20.45, shot_sneaky), (22.0, shot_close))

    # ---- the hook: almost home... snip!
    H.sfx(0.2, 'tick')
    for tt in (0.55, 0.9, 1.25, 1.6):
        H.sfx(tt, 'tick')
    H.slam('ALMOST HOME...', 0.45, 1.33, y=2.7, size=1.8, sound='riser', hit=False, spoken='Almost home...')
    H.sfx(T_CUT, 'zap')
    H.slam('SNIP!', T_CUT, T_CUT + 0.55, x=3.6, y=1.0, size=1.7, sound='hit', tilt=0.15)
    H.sfx(T_POP, 'pop', vol=0.6)
    H.punch(T_POP, 1.16, 0.35)
    H.shake(T_POP, 0.5, 0.026)
    H.hush(T_POP, 3.8, drop=False)
    H.overlay(T_POP + 0.04, 3.8)
    H.sfx(2.75, 'sad')
    H.slam('PETAL CUT\nYOUR TRAIL!', 2.58, 3.78, y=-2.0, size=1.55, sound='hit', spoken='Petal cut your trail!')
    H.card('PLAY AGAIN!', 3.8, T_R2, sound='drop', spoken='Play again!')

    # ---- drag to walk out, and loop back home
    hand = H.hand(scale=0.8)
    L.pop(hand, 4.95, 0.25, 0.8, out=8.75, out_dur=0.2)
    for tt, x, y in ((4.95, 4.6, -1.4), (5.3, 4.6, -1.4), (6.0, 5.9, -1.4), (6.8, 5.9, -0.2), (8.0, 4.5, -0.2),
                     (8.6, 4.5, -1.2)):
        L.key(hand, tt, loc=(x, y, 1.2))
    H.tap(hand, 5.3, 4.6, -1.4, hold=3.3)
    L.caption('Drag to walk!', 5.1, 7.15, spoken='Drag to walk out of your land,')
    L.caption('Loop back home!', 7.2, 8.65, spoken='then loop back home!')

    def land_pct(t):
        v = 0.11 + 6.79 * H.ease((t - TA) / 0.4) + 15.6 * H.ease((t - TB) / 0.4) + 16.2 * H.ease((t - TC) / 0.45)
        return _io_fmt(v)
    H.counter('LAND %s', land_pct, 5.0, 18.45)
    H.sfx(TA, 'levelup')
    H.slam('5%!', TA + 0.03, TA + 0.8, x=4.6, y=2.4, size=1.9, sound=None, hit=False, tilt=0.12)

    # ---- cut Petal's trail
    L.caption('Cut their trail!', 9.1, 10.75, spoken="Cut through Petal's trail!")
    H.sfx(T_CATCH, 'zap')
    H.sfx(T_CATCH + 0.05, 'pop', vol=0.6)
    H.punch(T_CATCH, 1.12, 0.3)
    H.flash(T_CATCH + 0.05)
    H.slam('GOTCHA,\nPETAL!', T_CATCH + 0.05, 12.15, x=-3.4, y=1.7, size=1.7, sound='boom', spoken='Gotcha, Petal!')

    # ---- bigger loops, more land
    H.sfx(TB, 'levelup')
    H.slam('10%!', TB + 0.03, TB + 0.8, x=-4.0, y=1.0, size=2.0, sound=None, hit=False, tilt=-0.12)
    L.caption('Bigger loops! More land!', 13.35, 16.6, spoken='Bigger loops. More land!')
    H.sfx(TC_X + 0.1, 'whoosh')
    H.sfx(TC, 'boom')
    H.sfx(TC + 0.05, 'levelup')
    H.flash(TC)
    H.shake(TC, 0.5, 0.03)
    H.slam('25%!', TC + 0.03, T_CROWN - 0.02, x=4.3, y=2.4, size=2.2, sound=None, hit=False, tilt=0.1)
    H.sfx(T_CROWN, 'sparkle')
    H.slam('FIRST PLACE!', T_CROWN, 18.45, y=-2.3, size=1.9, sound='hit', spoken='First place!')

    # ---- the cliffhanger: they're ALL coming
    H.hush(18.5, 22.0, drop=True)
    tt = 19.6
    while tt < 21.95:
        H.sfx(tt, 'tick', vol=0.25)
        tt += 0.3
    L.caption("Wait... they're ALL coming!", 18.6, 20.35, spoken="Wait. They're all coming!")
    H.sfx(20.5, 'riser', dur=1.4)
    H.slam('SNEAKY MODE?!', 20.45, 21.95, y=2.9, size=1.9, sound='scratch', hit=False, spoken='Sneaky mode?!')

    # ---- the challenge
    H.slam('CAN YOU TAKE THE\nWHOLE ISLAND?', 22.05, END - 0.15, y=-2.2, size=1.6, sound=None,
           spoken='Can YOU take the whole island?')
    h2 = H.hand(scale=0.75)
    L.pop(h2, 22.9, 0.25, 0.75, out=END - 0.2, out_dur=0.15)
    for tt, x, y in ((22.9, 3.8, 2.6), (23.4, 1.6, 2.2), (24.0, 2.9, 2.6), (24.4, 2.9, 2.6), (24.7, 1.6, 2.2)):
        L.key(h2, tt, loc=(x, y, 1.2))
    H.tap(h2, 23.5, 1.6, 2.2, hold=0.5)
    H.tap(h2, 24.85, 1.6, 2.2)


# ================================================================== Milbil GO
# Story: a legendary, right there! - throw - it broke free (and runs away) -
# keep walking: walk for real, swipe the bubble up, Excellent! Gotcha! - fill
# your Milbil Book: uncommon, rare, epic - Sunny's back: Excellent, Legendary!
# - night falls, the music stops: who comes out at night? Boo! - can you find
# all 26?

GO_RING = {'common': '#4cd964', 'uncommon': '#c7e43a', 'rare': '#ffcc00', 'epic': '#ff9500', 'legendary': '#ff3b30'}
GO_LOOK = {'common': ('#ffffff', '#8b7bff'), 'sprouty': ('#ffffff', '#4cbb4a'), 'party': ('#ffffff', '#ff9f1c'),
           'floaty': ('#ffffff', '#ff4d6d'), 'golden': ('#ffe27a', '#d99a00'), 'sunny': ('#ffffff', '#f4b400')}
GC = V((80.0, 0.0, 0.0))        # the catch screen
GSPOT = GC + V((0.0, 2.2, 0.0))  # where the wild milbil stands on it


def _go_milbil(kind, parent, h=1.6):
    """A Milbil GO kind standing at parent's origin, facing -Y."""
    if kind == 'sunny':
        L.billboard(L.drawing('sunny', h * 1.3, (0, 0, 0), parent=parent, strength=1.25))
        return
    body, line = GO_LOOK[kind]
    m = L.milbil(body, line, h, (0, 0, 0), parent=parent, arms='out' if kind == 'floaty' else 'up',
                 mood='o' if kind == 'party' else 'happy')
    top = 1.0 * h
    if kind == 'sprouty':
        L.cyl(0.02 * h, 0.16 * h, (0, 0, top + 0.08 * h), L.mat('#2f9e44'), parent=m, seg=8)
        for sx in (-1, 1):
            L.sphere(1, (sx * 0.08 * h, 0, top + 0.17 * h), L.mat('#4cbb4a', rough=0.5), m, seg=12,
                     scale=(0.09 * h, 0.03 * h, 0.05 * h), rot=(0, sx * 0.5, 0))
    elif kind == 'party':
        L.cone(0.14 * h, 0.32 * h, (0.03 * h, 0, top + 0.16 * h), L.mat('#ff9f1c', rough=0.5), (0, 0.15, 0), m, seg=16)
        L.sphere(0.045 * h, (0.08 * h, 0, top + 0.33 * h), L.mat('#ffd43b', emit=0.6), m, seg=10)
    elif kind == 'floaty':
        L.tube([(0.61 * h, 0, 0.6 * h), (0.66 * h, 0, 1.0 * h), (0.72 * h, 0, 1.42 * h)], 0.008 * h, '#495057', m)
        L.sphere(1, (0.72 * h, 0, 1.62 * h), L.mat('#ff4d6d', rough=0.25, emit=0.3), m, seg=24,
                 scale=(0.2 * h, 0.2 * h, 0.24 * h))
    elif kind == 'golden':
        for i in range(5):
            a = i * 2 * PI / 5 + 0.3
            st = L.star_mesh(loc=(0.6 * h * math.cos(a), -0.1, 0.55 * h + 0.45 * h * math.sin(a)),
                             m=L.glow('#ffe066', 2.0), parent=m, scale=0.07 * h)
            L.spin(st, 0.05, axis=1)


def _boo(parent, h=1.4):
    """Boo: a pale, glowing ghost of a milbil with big eyes and a wavy hem."""
    b = L.empty((0, 0, 0), parent, name='Boo')
    body = L.mat('#eef2ff', rough=0.5, emit=0.9)
    line = L.glow('#9fb4ff', 2.2)
    bw, bd, bh, z0 = 0.62 * h, 0.34 * h, 0.8 * h, 0.16 * h
    L.box((bw, bd, bh), (0, 0, z0 + bh / 2), body, bevel=0.07 * h, parent=b)
    for i in range(4):
        L.sphere(1, (-bw / 2 + bw * (i + 0.5) / 4, 0, z0), body, b, seg=16, scale=(bw / 8, bd / 2, 0.09 * h))
    L.box((bw * 1.01, bd * 1.02, 0.03 * h), (0, 0, z0 + bh * 0.46), line, bevel=0.01 * h, parent=b)
    fy = -bd / 2 - 0.01 * h
    ez = z0 + bh * 0.72
    ink = L.mat(L.INK, rough=0.3)
    for sx in (-1, 1):
        L.sphere(1, (sx * 0.14 * h, fy, ez), L.mat('#ffffff', rough=0.2), b, seg=16, scale=(0.1 * h, 0.03 * h, 0.12 * h))
        L.sphere(1, (sx * 0.14 * h, fy - 0.02 * h, ez - 0.02 * h), ink, b, seg=12, scale=(0.06 * h, 0.02 * h, 0.075 * h))
        L.sphere(0.022 * h, (sx * 0.14 * h + 0.025 * h, fy - 0.045 * h, ez + 0.02 * h), L.glow('#ffffff', 2), b, seg=8)
        L.sphere(1, (sx * 0.23 * h, fy, ez - 0.14 * h), L.mat('#ff8fb1', rough=0.6), b, seg=12,
                 scale=(0.05 * h, 0.015 * h, 0.03 * h))
        L.tube([(sx * bw / 2, 0, z0 + bh * 0.45), (sx * (bw / 2 + 0.14 * h), 0, z0 + bh * 0.62),
                (sx * (bw / 2 + 0.18 * h), 0, z0 + bh * 0.76)], 0.022 * h, line, b)
    L.torus(0.03 * h, 0.01 * h, (0, fy, ez - 0.15 * h), ink, (PI / 2, 0, 0), b)
    return b


GO_REST = (0.72, -1.8, 0.72)   # where the bubble waits at the bottom of the catch screen


def _go_encounter(kind, rarity, t_in, t_out, t_hit, result='caught', t_res=None, wobbles=(), flee=None,
                  start=(1.0, -2.3, 0.25), rest_t=None):
    """A wild milbil on the catch screen from t_in to t_out. Its ring is
    smallest at t_hit, when the bubble lands; the bubble wobbles, then it's
    sealed ('caught' at t_res) or pops ('free' at t_res; runs away at flee)."""
    vis = L.empty(tuple(GSPOT), name='Wild')
    hard(vis, t_in, t_out)
    anim = L.empty((0, 0, 0), vis, name='WildAnim')
    _go_milbil(kind, anim, 1.6)
    hit_local = V((0, -0.4, 0.95))
    L.key(anim, t_hit, scale=1.0, loc=(0, 0, 0))
    L.key(anim, t_hit + 0.3, scale=0.06, loc=tuple(hit_local))
    if result == 'free':
        L.key(anim, t_res, scale=0.06, loc=tuple(hit_local))
        L.key(anim, t_res + 0.15, scale=1.1, loc=(0, 0, 0))
        L.key(anim, t_res + 0.25, scale=1.0)
        if flee:
            L.key(anim, flee, scale=1.0, loc=(0, 0, 0))
            L.key(anim, flee + 0.2, scale=0.9, loc=(0.4, 0.5, 0.8))
            L.key(anim, flee + 0.5, scale=0.0001, loc=(1.6, 3.5, 1.8))
            H.sfx(flee, 'whoosh')
    # the ring that shrinks and grows, and the frame round it
    ring = L.empty(tuple(GSPOT + V((0, 0, 0.04))), name='Ring')
    L.torus(1.0, 0.06, (0, 0, 0), L.glow(GO_RING[rarity], 2.6), parent=ring)

    def rs(t):
        if not (t_in <= t < t_hit + 0.06):
            return 0.0001
        return 1.25 * (0.3 + 0.7 * (0.5 - 0.5 * math.cos(2 * PI * (t - t_hit) / 1.5)))
    L.bake(ring, lambda t: {'scale': rs(t)}, max(0.0, t_in - 0.1), min(END, t_out), scale=True)
    frame = L.torus(1.3, 0.025, tuple(GSPOT + V((0, 0, 0.03))), L.glow('#ffffff', 1.2))
    hard(frame, t_in, t_hit + 0.06)
    # the bubble
    bub = L.empty(name='Bubble')
    wob = L.empty((0, 0, 0), bub, name='Wobble')
    L.sphere(0.32, (0, 0, 0), L.mat('#a5d8ff', rough=0.03, alpha=0.4, spec=0.9), wob, seg=32)
    L.sphere(0.06, (-0.13, -0.25, 0.13), L.glow('#ffffff', 2.0), wob, seg=10)
    inner = L.sphere(0.22, (0, 0, 0), L.glow(GO_LOOK.get(kind, ('', '#ffd43b'))[1], 1.4), wob, seg=20)
    p0 = GC + V(GO_REST if rest_t is not None else start)
    ph = GSPOT + hit_local
    rest = GSPOT + V((0, -0.45, 0.33))

    def bp(t):
        if t < t_hit - 0.4:
            return {'loc': p0 + V((0, 0, 0.03 * math.sin(t * 5)))}
        if t < t_hit:
            k = H.span(t, t_hit - 0.4, t_hit, smooth=False)
            return {'loc': H.lerp(p0, ph, 0.5 * k + 0.5 * H.ease(k)) + V((0, 0, 1.2 * math.sin(PI * k)))}
        if t < t_hit + 0.35:
            return {'loc': ph}
        k = H.span(t, t_hit + 0.35, t_hit + 0.55, smooth=False)
        u = max(0.0, t - t_hit - 0.55)
        return {'loc': H.lerp(ph, rest, k * k) + V((0, 0, 0.18 * abs(math.sin(u * 11)) * math.exp(-u * 6)))}
    t_show = rest_t if rest_t is not None else max(t_in, t_hit - 0.4)
    L.bake(bub, bp, max(0.0, t_show - 0.05), min(END, t_out))
    bs = 0.8
    L.pop(bub, t_show, 0.12, bs)
    if result == 'free':
        L.key(bub, t_res, scale=bs)
        L.key(bub, t_res + 0.06, scale=1.6 * bs)
        L.key(bub, t_res + 0.12, scale=0.0001)
        sparks(tuple(rest + V((0, 0, 0.2))), t_res, 12, '#a5d8ff', 1.2, 0.06, seed=7, glow_s=2.0)
        H.sfx(t_res, 'pop', vol=0.6)
    else:
        L.key(bub, t_out - 1 / L.FPS, scale=bs)
        L.key(bub, t_out, scale=0.0001)
        sparks(tuple(rest + V((0, 0, 0.4))), t_res, 12, '#ffe066', 1.3, 0.06, seed=8, glow_s=2.5)
        H.sfx(t_res, 'sparkle')
    L.pop(inner, t_hit + 0.26, 0.1, 0.22, out=(t_res if result == 'free' else None), out_dur=0.05)
    for w in wobbles:
        L.key(wob, w - 0.02, rot=(0, 0, 0))
        L.key(wob, w + 0.08, rot=(0, 0.4, 0))
        L.key(wob, w + 0.2, rot=(0, -0.4, 0))
        L.key(wob, w + 0.3, rot=(0, 0, 0))
        H.sfx(w, 'tap')
    H.sfx(t_show, 'swoosh')
    H.sfx(t_hit, 'pop', vol=0.4)
    return vis


@ad('milbil-go', title='Milbil GO', url='milbil-go/', icon='milbil-go', tint='#0c8599', tint2='#3bc9db',
    seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook='Walk with a grown-up. Find all 26!',
    end_voice="Play Milbil GO now. It's free!",
    music=dict(bpm=120, root=67, seed=9, lead='square'), poster=0.6)
def milbil_go():
    L.sky('#4dabf7', '#c5f6fa', ambient='#a9c7dc')
    sun = L.sun((0.7, 0.2, 0.4), energy=2.6)
    rnd = random.Random(41)
    NIGHT = 18.5

    # ---- the map of the streets
    L.plane((140, 140), (0, 0, 0), L.mat('#69db7c', rough=0.95))
    road = L.mat('#dee2e6', rough=0.8)
    for x in (-8, 0, 8, 16):
        L.box((1.6, 80, 0.04), (x, 10, 0.02), road, bevel=0)
    for y in (-6, 2, 10, 18, 26):
        L.box((80, 1.6, 0.04), (4, y, 0.02), road, bevel=0)
    cols = ['#ffc078', '#b197fc', '#74c0fc', '#f783ac', '#ffe066', '#63e6be']
    for bx in (-12, -4, 4, 12, 20):
        for by in (-2, 6, 14, 22):
            if (bx, by) in ((4, 6), (12, 6), (12, 14)):
                continue
            for k in range(rnd.randint(1, 3)):
                h = rnd.uniform(0.4, 1.6)
                L.box((rnd.uniform(1.6, 2.8), rnd.uniform(1.6, 2.8), h),
                      (bx + rnd.uniform(-1.2, 1.2), by + rnd.uniform(-1.2, 1.2), h / 2), rnd.choice(cols), bevel=0.15)
    L.disc(2.4, (4, 6, 0.03), L.mat('#40c057', rough=0.9))
    L.disc(1.3, (4.4, 6.4, 0.05), L.mat('#4dabf7', rough=0.1, spec=0.7))
    for i in range(5):
        L.tree((2.5 + i * 0.7, 4.3 + (i % 2) * 2.8, 0.0), 1.1)
    for x, y in ((11.0, 4.6), (13.4, 5.2), (12.2, 7.4), (14.0, 15.6), (13.6, 12.4)):
        L.tree((x, y, 0), rnd.uniform(1.4, 1.9))
    for i, (x, y, c) in enumerate([(-8.0, 10.0, '#4dabf7'), (16.0, 2.0, '#cc5de8'), (-8.0, 26.0, '#cc5de8'),
                                   (0.0, 10.0, '#4dabf7')]):
        p = SM._map_pin((x + 1.1, y + 1.1, 0), c)
        L.bob(p, 0.25, 0.12, phase=i)
    # the corner Boo hides behind, its windows lit, and the street lamps
    bld = L.box((2.6, 2.6, 2.4), (11.6, 13.8, 1.2), '#b197fc', bevel=0.15)
    for x in (10.95, 11.6, 12.25):
        for z in (0.9, 1.75):
            L.box((0.4, 0.06, 0.45), (x, 12.48, z), L.glow('#ffd8a8', 1.6), bevel=0.02)
    lamps = []
    for y in (9.2, 12.4, 15.6):
        L.cyl(0.06, 2.3, (6.85, y, 1.15), L.mat('#495057', rough=0.5))
        L.sphere(0.16, (6.85, y, 2.35), L.glow('#fff3bf', 2.5), seg=16)
        lamps.append(L.lamp((6.85, y - 0.3, 2.1), 0, '#ffd8a8', 0.3))
    boo_lamp = L.lamp((9.5, 12.0, 1.6), 0, '#a5b4ff', 0.5)

    # ---- you, walking (a Common Milbil, and after the catch, Sunny)
    w1 = track([(0.0, 0.0, -4.2), (1.6, 0.0, -0.6)])
    w2 = track([(5.2, 0.3, 2.0), (6.3, 2.9, 2.0)])
    w3 = track([(14.3, 8.0, 3.6), (15.4, 8.0, 6.0)])
    wn = track([(NIGHT, 8.0, 7.6), (22.0, 8.0, 10.0), (END, 8.0, 10.8)])

    def me(t):
        if t < 4.5:
            return w1(t)
        if t < 14.0:
            return w2(t)
        if t < NIGHT:
            return w3(t)
        return wn(t)
    av = L.empty(name='Me')
    SM._walk(av, me, 0.0, END, hop=0.08, speed=11)
    day_me = L.empty((0, 0, 0), av)
    L.milbil('#ffffff', '#8b7bff', 1.1, (0, 0, 0), parent=day_me, arms='down')
    hard(day_me, None, NIGHT)
    night_me = L.empty((0, 0, 0), av)
    L.billboard(L.drawing('sunny', 1.4, (0, 0, 0), parent=night_me, strength=1.2))
    hard(night_me, NIGHT)
    L.torus(1.1, 0.05, (0, 0, 0.06), L.glow('#3bc9db', 3), parent=av)

    # wild ones on the map
    def map_wild(kind, loc, t_in, t_out, color, seed):
        r = L.empty(loc, name='MapWild')
        _go_milbil(kind, r, 1.4 if kind == 'sunny' else 1.0)
        L.pop(r, t_in, 0.35, 1.0, out=t_out - 0.1, out_dur=0.08)
        sparks((loc[0], loc[1], 1.0), t_in, 12, color, 1.1, 0.06, seed=seed)
    map_wild('sunny', (0.9, 1.4, 0.0), 0.4, 1.6, '#fcc419', 11)
    map_wild('sprouty', (3.7, 3.1, 0.0), 5.45, 6.4, '#8ce99a', 12)
    map_wild('sunny', (9.2, 6.8, 0.0), 14.4, 15.4, '#fcc419', 13)

    # ---- the catch screen
    L.disc(30, (GC.x, 0, 0), L.mat('#69db7c', rough=0.95))
    L.box((2.0, 40, 0.04), (GC.x - 3.8, 0, 0.02), road, bevel=0)
    for i in range(4):
        L.tree((GC.x + 3.6 + i * 1.6, 6.0 + (i % 2) * 1.5, 0), 1.8)
    L.house((GC.x - 6.5, 8, 0), 2.5, wall='#e5dbff', roof='#7950f2')
    for i in range(7):
        L.sphere(1, (GC.x - 4.5 + i * 1.5, 7.0, 0.6), L.mat('#2b8a3e', rough=0.9), seg=16, scale=(1.0, 0.8, 1.1))
    for x, z in ((-9, 7), (7, 8.5), (16, 6.5)):
        L.cloud((GC.x + x, 30, z), 2.0)

    T1_HIT, T1_FREE, T1_FLEE = 2.15, 3.2, 3.6
    _go_encounter('sunny', 'legendary', 1.6, 4.15, T1_HIT, 'free', T1_FREE, wobbles=(2.7, 3.0), flee=T1_FLEE,
                  rest_t=1.65)
    float_text('Great!', tuple(GSPOT + V((0.0, -0.3, 2.35))), T1_HIT + 0.02, 0.8, 0.5, '#c7e43a', 0.4)
    _go_encounter('sprouty', 'common', 6.4, 9.9, 7.5, 'caught', 8.95, wobbles=(7.95, 8.3, 8.65), rest_t=6.45)
    MONT = [('party', 'uncommon', 9.9, 'UNCOMMON!', None, 15), ('floaty', 'rare', 11.35, 'RARE!', 'Rare!', 40),
            ('golden', 'epic', 12.8, 'EPIC!', 'Epic!', 120)]
    for kind, rar, t0, word, spoken, coins in MONT:
        _go_encounter(kind, rar, t0, t0 + 1.45, t0 + 0.25, 'caught', t0 + 0.8, start=(0.3, -2.3, 0.25))
    T6_HIT, T6_RES = 16.2, 17.8
    _go_encounter('sunny', 'legendary', 15.4, NIGHT, T6_HIT, 'caught', T6_RES, wobbles=(16.75, 17.1, 17.45),
                  rest_t=15.45)

    # ---- night: a dark sky, the moon, stars, lamps on
    dome = L.empty((0, 0, 0), name='Night')
    L.sphere(70, (0, 0, 0), L.glow('#0d1238', 1.0), dome, seg=48)
    L.sphere(3.0, (22, 48, 22), L.glow('#fff9db', 2.2), dome, seg=32)
    srnd = random.Random(9)
    for i in range(70):
        a = srnd.uniform(-1.2, 1.2) + PI / 2
        el = srnd.uniform(0.08, 0.9)
        r = 62
        L.sphere(srnd.uniform(0.12, 0.3), (r * math.cos(a) * math.cos(el), r * math.sin(a) * math.cos(el),
                                           r * math.sin(el)), L.glow('#ffffff', 3), dome, seg=6)
    hard(dome, NIGHT)
    sun.data.energy = 2.6
    sun.data.keyframe_insert('energy', frame=L.F(NIGHT - 0.05))
    sun.data.energy = 0.18
    sun.data.keyframe_insert('energy', frame=L.F(NIGHT))
    wnodes = [n for n in bpy.context.scene.world.node_tree.nodes if n.type == 'BACKGROUND' and not n.inputs[0].is_linked]
    for n in wnodes:
        n.inputs[1].default_value = 1.0
        n.inputs[1].keyframe_insert('default_value', frame=L.F(NIGHT - 0.05))
        n.inputs[1].default_value = 0.1
        n.inputs[1].keyframe_insert('default_value', frame=L.F(NIGHT))
    for lp, e in [(l_, 160) for l_ in lamps] + [(boo_lamp, 90)]:
        lp.data.energy = 0
        lp.data.keyframe_insert('energy', frame=L.F(NIGHT - 0.05))
        lp.data.energy = e
        lp.data.keyframe_insert('energy', frame=L.F(NIGHT))
    # Boo peeks round the corner, then floats out
    T_BOO = 20.45
    boo = L.empty((10.42, 12.95, 0.0), name='BooRoot')
    bobber = L.empty((0, 0, 0), boo)
    L.drive(bobber, 'location', 2, '0.3+0.12*sin(frame*0.16)')
    _boo(bobber, 1.4)
    hard(boo, 19.3)
    L.key(boo, T_BOO, loc=(10.42, 12.95, 0.0))
    L.key(boo, T_BOO + 0.35, loc=(9.75, 12.75, 0.0))
    L.key(boo, END, loc=(9.6, 12.55, 0.0))
    sparks((9.75, 12.75, 1.2), T_BOO + 0.1, 16, '#bac8ff', 1.6, 0.07, seed=21, glow_s=2.5)

    # ---- the camera
    ms = smooth(me, 0.4)

    def behind(off, look):
        def f(t):
            p = ms(t)
            return (p + V(off), p + V(look))
        return f

    def catch_cam(dx=0.0, push=0.3, t0=0.0, t1=1.0):
        def f(t):
            k = H.span(t, t0, t1)
            return (GC + V((dx * (1 - k), -4.6 + push * k, 1.35)), GSPOT + V((dx * 0.15, 0, 0.95)))
        return f

    def shot_boo(t):
        k = H.span(t, 22.0, END)
        return (H.lerp(V((8.3, 8.7, 1.8)), V((8.5, 9.3, 1.7)), k), V((9.55, 12.75, 0.95)))

    shot_walk2 = behind((-4.6, -2.8, 3.0), (2.4, 0.9, 0.5))
    shot_c2 = catch_cam(0.0, 0.4, 6.4, 9.9)
    shot_c6 = catch_cam(0.0, 0.8, 15.4, NIGHT)
    H.shots((0.0, behind((1.3, -5.2, 3.4), (0.5, 2.6, 0.9))), (1.6, catch_cam(0.0, 0.5, 1.6, 4.15)),
            (5.2, shot_walk2), (6.4, shot_c2),
            (9.9, catch_cam(1.2, 0.3, 9.9, 11.35)), (11.35, catch_cam(-1.2, 0.3, 11.35, 12.8)),
            (12.8, catch_cam(0.8, 0.5, 12.8, 14.3)), (14.3, behind((1.4, -5.0, 3.3), (0.6, 2.6, 1.0))),
            (15.4, shot_c6), (NIGHT, behind((1.0, -4.6, 2.7), (0.8, 2.8, 1.1))),
            (22.0, shot_boo))

    # ---- the hook: a legendary! ... it broke free
    H.sfx(0.4, 'sparkle')
    H.flash(0.42)
    H.slam('A LEGENDARY?!', 0.45, 1.58, y=2.8, size=1.8, sound='boom', spoken='A legendary?!')
    H.hush(T1_FREE, 4.15, drop=False)
    H.overlay(T1_FREE + 0.03, 4.15)
    H.sfx(3.4, 'sad')
    H.slam('IT BROKE FREE!', T1_FREE + 0.02, 4.12, y=2.7, size=1.7, sound='hit', spoken='It broke free!')
    H.card('KEEP WALKING!', 4.15, 5.2, sound='drop', spoken='Keep walking!')

    # ---- walk for real, swipe the bubble
    L.caption('Walk for real!', 5.3, 6.4, spoken='Walk around, for real!')
    hm = H.hand(scale=0.75)
    L.pop(hm, 5.6, 0.2, 0.75, out=6.35, out_dur=0.1)
    mx, my = hud_xy(shot_walk2, 6.12, (3.7, 3.1, 0.6))
    L.key(hm, 5.6, loc=(mx + 2.0, my + 0.6, 1.2))
    L.key(hm, 6.0, loc=(mx, my, 1.2))
    H.tap(hm, 6.12, mx, my)
    hs_ = H.hand(scale=0.8)
    bx, by = hud_xy(shot_c2, 7.0, GC + V(GO_REST))
    L.pop(hs_, 6.55, 0.25, 0.8, out=7.6, out_dur=0.15)
    L.key(hs_, 6.55, loc=(bx + 0.5, by - 0.5, 1.2))
    L.key(hs_, 6.95, loc=(bx, by, 1.2))
    L.key(hs_, 7.2, loc=(bx - 0.5, by + 2.6, 1.2))
    H.tap(hs_, 7.0, bx, by, hold=0.15)
    L.caption('Swipe the bubble up!', 6.5, 8.45, x=-1.6, spoken='Swipe the bubble up!')
    H.slam('EXCELLENT!', 7.52, 8.35, y=2.0, size=1.8, sound='hit', hit=False, tilt=0.08)
    H.slam('GOTCHA!', 8.97, 9.85, y=2.0, size=2.0, sound='hit', spoken='Gotcha!')
    float_text('+5', tuple(GSPOT + V((0.9, -0.6, 1.2))), 9.0, 0.8, 0.6, '#ffe066', 0.5)

    def steps(t, times, vals, dur=0.4):
        return sum(v * H.ease((t - te) / dur) for te, v in zip(times, vals))
    T_COIN = [8.97, 10.7, 12.15, 13.6, T6_RES + 0.05]
    H.counter('COINS %d', lambda t: int(round(10 + steps(t, T_COIN, [5, 15, 40, 120, 500]))), 6.4, NIGHT - 0.05,
              x=-5.0, width=4.8)
    H.counter('BOOK %d/26', lambda t: int(round(1 + steps(t, T_COIN, [1, 1, 1, 1, 1], 0.05))), 6.4, NIGHT - 0.05,
              x=5.0, width=4.8)
    for tc_ in T_COIN:
        H.sfx(tc_, 'coin')

    # ---- fill your Milbil Book
    L.caption('Fill your Milbil Book!', 9.95, 11.3, spoken='Fill your Milbil Book!')
    for (kind, rar, t0, word, spoken, coins), x in zip(MONT, (3.2, -3.4, 0.0)):
        H.slam(word, t0 + 0.27, t0 + 1.4, x=x, y=2.0, size=1.8 if len(word) < 7 else 1.6,
               sound='boom' if rar == 'epic' else 'hit', spoken=spoken, tilt=0.1 if x > 0 else -0.1)
        float_text('+%d' % coins, tuple(GSPOT + V((0.9, -0.6, 1.2))), t0 + 0.82, 0.55, 0.6, '#ffe066', 0.5)

    # ---- Sunny's back
    H.sfx(14.4, 'sparkle')
    H.slam("SUNNY'S BACK!", 14.4, 15.38, y=2.0, size=1.8, sound='boom', spoken="Sunny's back!")
    hs2 = H.hand(scale=0.8)
    L.pop(hs2, 15.45, 0.2, 0.8, out=16.3, out_dur=0.12)
    bx, by = hud_xy(shot_c6, 15.8, GC + V(GO_REST))
    L.key(hs2, 15.45, loc=(bx + 0.5, by - 0.5, 1.2))
    L.key(hs2, 15.75, loc=(bx, by, 1.2))
    L.key(hs2, 16.0, loc=(bx - 0.5, by + 2.6, 1.2))
    H.tap(hs2, 15.8, bx, by, hold=0.15)
    H.slam('EXCELLENT!', T6_HIT + 0.02, 16.95, y=2.0, size=1.8, sound='hit', spoken='Excellent!')
    H.sfx(16.7, 'drumroll', dur=1.05)
    H.sfx(T6_RES, 'boom')
    H.sfx(T6_RES + 0.05, 'levelup')
    H.flash(T6_RES)
    H.shake(T6_RES, 0.5, 0.03)
    H.punch(T6_RES, 1.15, 0.4)
    sparks(tuple(GSPOT + V((0, -0.4, 0.8))), T6_RES, 18, '#fcc419', 2.2, 0.055, seed=31)
    H.slam('LEGENDARY!', T6_RES + 0.02, 18.45, y=1.9, size=2.0, sound=None, spoken='Legendary!')
    float_text('+500', tuple(GSPOT + V((1.0, -0.6, 1.3))), T6_RES + 0.1, 0.55, 0.7, '#ffe066', 0.5)

    # ---- the cliffhanger: night falls
    H.hush(NIGHT, 22.0, drop=True)
    H.sfx(NIGHT, 'scratch')
    L.caption('Wait... who comes out at NIGHT?', 18.6, 20.35, spoken='Wait. Who comes out at night?')
    H.sfx(19.3, 'sparkle', vol=0.06)
    H.sfx(T_BOO, 'sparkle')
    H.slam('BOO!', T_BOO, 21.95, y=2.6, size=2.6, sound='scratch', hit=False, spoken='Boo!')

    # ---- the challenge
    H.slam('CAN YOU FIND\nALL 26?', 22.05, END - 0.15, y=-2.2, size=1.75, sound=None,
           spoken='Can YOU find all twenty six?')
    h2 = H.hand(scale=0.75)
    L.pop(h2, 22.9, 0.25, 0.75, out=END - 0.2, out_dur=0.15)
    ox, oy = hud_xy(shot_boo, 23.45, (9.68, 12.65, 1.9))
    for tt, x, y in ((22.9, ox + 1.6, oy - 0.4), (23.35, ox, oy), (24.35, ox, oy)):
        L.key(h2, tt, loc=(x, y, 1.2))
    H.tap(h2, 23.45, ox, oy)
    H.tap(h2, 24.45, ox, oy)


# ================================================================== M-I-L-B-I-L Garden
# Story: Bramble undercuts you (7 coins to your 8) and the shoppers walk off -
# nobody's buying - not so fast, Bramble! - tap to plant, grow what Bramble
# doesn't sell - Ka-ching x5, sold out - build a greenhouse, exotic fruit,
# Bramble can't grow these - the ground shakes: the Tropical Dome - can you
# grow a Golden Melon?

def _fox(parent, s=1.0):
    """Bramble the fox, the farmer who always undercuts you. Faces -Y."""
    f = L.empty((0, 0, 0), parent, name='Bramble')
    orange = L.mat('#f76707', rough=0.55)
    white = L.mat('#fff4e6', rough=0.6)
    dark = L.mat('#3b2a20', rough=0.5)
    ink = L.mat(L.INK, rough=0.3)
    L.sphere(1, (0, 0, 0.55 * s), orange, f, seg=24, scale=(0.36 * s, 0.3 * s, 0.45 * s))
    L.sphere(1, (0, -0.17 * s, 0.52 * s), white, f, seg=20, scale=(0.21 * s, 0.15 * s, 0.3 * s))
    L.sphere(1, (0.42 * s, 0.2 * s, 0.45 * s), orange, f, seg=20, scale=(0.15 * s, 0.15 * s, 0.42 * s), rot=(0, 0.8, 0))
    L.sphere(1, (0.66 * s, 0.24 * s, 0.68 * s), white, f, seg=16, scale=(0.1 * s, 0.1 * s, 0.15 * s), rot=(0, 0.8, 0))
    hd = L.empty((0, 0, 1.18 * s), f, name='FoxHead')
    L.sphere(1, (0, 0, 0), orange, hd, seg=28, scale=(0.36 * s, 0.32 * s, 0.3 * s))
    L.sphere(1, (0, -0.26 * s, -0.08 * s), white, hd, seg=20, scale=(0.17 * s, 0.16 * s, 0.12 * s))
    L.sphere(0.055 * s, (0, -0.42 * s, -0.04 * s), dark, hd, seg=12)
    for sx in (-1, 1):
        L.cone(0.14 * s, 0.34 * s, (sx * 0.2 * s, 0, 0.32 * s), orange, (0, sx * 0.3, 0), hd, seg=16)
        L.cone(0.06 * s, 0.13 * s, (sx * 0.25 * s, -0.01 * s, 0.45 * s), dark, (0, sx * 0.3, 0), hd, seg=12)
        L.sphere(1, (sx * 0.13 * s, -0.27 * s, 0.08 * s), ink, hd, seg=12, scale=(0.045 * s, 0.02 * s, 0.06 * s))
        L.sphere(0.012 * s, (sx * 0.13 * s + 0.015 * s, -0.29 * s, 0.1 * s), L.glow('#ffffff', 2), hd, seg=8)
        L.sphere(1, (sx * 0.25 * s, -0.19 * s, -0.09 * s), white, hd, seg=12, scale=(0.12 * s, 0.1 * s, 0.09 * s))
    L.tube([(-0.1 * s, -0.37 * s, -0.13 * s), (0, -0.39 * s, -0.17 * s), (0.1 * s, -0.37 * s, -0.13 * s)], 0.012 * s, ink, hd)
    return f, hd


def _strawb(loc, parent=None, s=1.0):
    r = L.empty(loc, parent, name='Strawb')
    for x, y, z in ((0, 0, 0.1), (0.15, 0.05, 0.08), (-0.14, 0.04, 0.08), (0.05, -0.12, 0.08), (-0.05, 0.1, 0.2)):
        L.sphere(1, (x * s, y * s, z * s), L.mat('#e03131', rough=0.3), r, seg=14, scale=(0.09 * s, 0.09 * s, 0.11 * s))
        L.cone(0.05 * s, 0.05 * s, (x * s, y * s, z * s + 0.1 * s), L.mat('#2f9e44', rough=0.6), parent=r, seg=8)
    return r


def _melon(loc, parent=None, s=1.0, gold=False):
    r = L.empty(loc, parent, name='Melon')
    base = L.glow('#ffd43b', 1.6) if gold else L.mat('#2b8a3e', rough=0.4)
    stripe = L.glow('#f59f00', 2.0) if gold else L.mat('#8ce99a', rough=0.5)
    L.sphere(1, (0, 0, 0.25 * s), base, r, seg=28, scale=(0.32 * s, 0.27 * s, 0.25 * s))
    for k in range(4):
        L.sphere(1, (0, 0, 0.25 * s), stripe, r, seg=24, scale=(0.325 * s, 0.035 * s, 0.255 * s), rot=(0, 0, k * PI / 4))
    return r


def _mango(loc, parent=None, s=1.0):
    r = L.empty(loc, parent, name='Mango')
    L.sphere(1, (0, 0, 0.2 * s), L.mat('#ff922b', rough=0.4), r, seg=18, scale=(0.22 * s, 0.17 * s, 0.2 * s))
    L.sphere(1, (0.08 * s, -0.03 * s, 0.17 * s), L.mat('#e03131', rough=0.4), r, seg=14, scale=(0.14 * s, 0.15 * s, 0.14 * s))
    L.sphere(1, (0.0, 0.0, 0.42 * s), L.mat('#40c057', rough=0.5), r, seg=10, scale=(0.1 * s, 0.04 * s, 0.04 * s),
             rot=(0, 0.4, 0))
    return r


def _pineapple(loc, parent=None, s=1.0):
    r = L.empty(loc, parent, name='Pineapple')
    L.sphere(1, (0, 0, 0.3 * s), L.mat('#fab005', rough=0.6), r, seg=16, scale=(0.22 * s, 0.22 * s, 0.3 * s))
    for a in (-0.45, 0, 0.45):
        L.cone(0.06 * s, 0.34 * s, (0.1 * s * math.sin(a), 0, 0.7 * s), L.mat('#2f9e44', rough=0.6), (0, a, 0), r, seg=6)
    return r




def hud_xy(shot, t, p):
    """Where world point p shows on the HUD (16 x 9 units) at time t of shot."""
    cam, look = shot(t)
    cam, look, p = V(cam), V(look), V(p)
    f = (look - cam).normalized()
    r = f.cross(V((0, 0, 1))).normalized()
    u = r.cross(f)
    d = p - cam
    zc = d.dot(f)
    k = 16 * L.LENS / 36.0
    return (k * d.dot(r) / zc, k * d.dot(u) / zc)


def tag(body, loc, plate, size=0.62):
    """A price tag (a coin and a number) standing up, facing -Y."""
    root = L.empty(loc, None, UP, name='Tag')
    t = L.text(body, size, (0.25, 0, 0.06), L.toon('#ffffff', 0.7), 'chewy', extrude=0.08, rot=(0, 0, 0),
               parent=root, outline=L.INK, outline_w=0.06)
    tw = L.local_width(t)
    L.pill(tw + 1.05, 0.95, (0, 0, 0), L.toon(plate, 0.8), root, 0.08)
    L.pill(tw + 1.17, 1.07, (0.03, -0.05, -0.05), L.toon(L.INK, 1.0), root, 0.06)
    L.coin((0.25 - tw / 2 - 0.32, 0, 0.1), 0.2, root, rot=(0, 0, 0))
    return root


@ad('milbil-garden', title='M-I-L-B-I-L Garden', url='milbil-garden/', icon='milbil-garden', tint='#c2255c',
    tint2='#f06595', seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook='Outsmart Bramble at the market!',
    end_voice="Play M. I. L. B. I. L. Garden now. It's free!",
    music=dict(bpm=108, root=60, seed=13, lead='tri', swing=0.2), poster=10.0)
def milbil_garden():
    L.sky('#74c0fc', '#e7f5ff', ambient='#d6cfb8')
    L.sun((0.85, 0.1, 1.0), energy=3.2, color='#fff3d6')
    rnd = random.Random(51)
    L.plane((200, 200), (0, 0, 0), L.mat('#94d82d', rough=0.95))

    # ================= the market
    M = V((60.0, 0.0, 0.0))
    Mx = M.x
    L.box((18, 5.5, 0.06), (Mx + 1.0, 0.2, 0.03), L.mat('#e9ecef', rough=0.8), bevel=0)
    for x in (-8, -6, 8, 10):
        L.tree((Mx + x, 6 + rnd.uniform(-1, 1), 0), rnd.uniform(2.2, 3.0))
    for x in (-12, 0, 12):
        L.cloud((Mx + x, 34, 12 + rnd.uniform(-1, 2)), 2.2)
    MINE, HIS, MO = M + V((-1.8, 1.0, 0)), M + V((1.8, 1.0, 0)), M + V((5.4, 1.0, 0))
    SM._stall(tuple(MINE), '#e64980', 'Your stall')
    SM._stall(tuple(HIS), '#f76707', 'Bramble')
    SM._stall(tuple(MO), '#4dabf7', 'Old Mo')
    # the stall keeper: shocked, then happy
    keeper = L.empty(tuple(MINE + V((0, 1.0, 0.25))), name='Keeper')
    k_sad = L.milbil('#ffc9de', '#d6336c', 1.5, (0, 0, 0), parent=keeper, mood='o', arms='down')
    k_joy = L.milbil('#ffc9de', '#d6336c', 1.5, (0, 0, 0), parent=keeper, arms='up')
    hard(k_sad, None, 4.9)
    hard(k_joy, 4.9)
    # Bramble the fox, the undercutter
    fox_root = L.empty(tuple(HIS + V((0, 1.0, 0))), name='FoxRoot')
    fox, fox_head = _fox(fox_root, 1.2)
    L.wobble(fox_head, 0.14, 0.22, axis=1)
    # Old Mo the bear, steady at the guide price
    bear = L.empty(tuple(MO + V((0, 1.0, 0))), name='Mo')
    brown = L.mat('#8d5a3b', rough=0.6)
    L.sphere(1, (0, 0, 0.55), brown, bear, seg=20, scale=(0.4, 0.32, 0.45))
    L.sphere(1, (0, 0, 1.3), brown, bear, seg=24, scale=(0.36, 0.32, 0.32))
    L.sphere(1, (0, -0.27, 1.22), L.mat('#e6c8a8', rough=0.6), bear, seg=16, scale=(0.15, 0.12, 0.11))
    L.sphere(0.05, (0, -0.38, 1.26), L.mat(L.INK), bear, seg=10)
    for sx in (-1, 1):
        L.sphere(0.11, (sx * 0.25, 0, 1.56), brown, bear, seg=14)
        L.sphere(1, (sx * 0.12, -0.28, 1.37), L.mat(L.INK), bear, seg=10, scale=(0.04, 0.02, 0.05))
    lett = L.empty(tuple(MO), name='Lettuce')
    for k in range(4):
        L.sphere(1, (-0.75 + k * 0.5, 0.1, 1.12), L.mat('#8ce99a', rough=0.7), lett, seg=14, scale=(0.2, 0.2, 0.15))

    # carrots: yours at 8, then Bramble's at 7
    my_carrots = L.empty(tuple(MINE), name='MyCarrots')
    his_carrots = L.empty(tuple(HIS), name='HisCarrots')
    for k in range(4):
        SM._carrot((-0.75 + k * 0.5, 0.1, 1.08), 0.8, my_carrots, rot=(0, 1.35, 0.2 * k))
        SM._carrot((-0.75 + k * 0.5, 0.1, 1.08), 0.8, his_carrots, rot=(0, 1.35, -0.2 * k))
    hard(my_carrots, None, 4.9)
    TAG_Z = 2.95
    t8 = tag('8', tuple(MINE + V((0, -0.75, TAG_Z))), '#2f9e44')
    hard(t8, None, 4.9)
    T_DROP = 0.62
    t7 = tag('7', tuple(HIS + V((0, -0.75, TAG_Z))), '#e03131')
    hard(t7, T_DROP)
    L.key(t7, T_DROP, loc=tuple(HIS + V((0, -0.75, 6.5))))
    L.key(t7, T_DROP + 0.1, loc=tuple(HIS + V((0, -0.75, TAG_Z))))
    L.key(t7, T_DROP + 0.2, loc=tuple(HIS + V((0, -0.75, TAG_Z + 0.3))))
    L.key(t7, T_DROP + 0.3, loc=tuple(HIS + V((0, -0.75, TAG_Z))))
    tag('5', tuple(MO + V((0, -0.75, TAG_Z))), '#1c7ed6')
    t360 = tag('360', tuple(MINE + V((0, -0.75, TAG_Z))), '#2f9e44')
    hard(t360, 16.3)

    # what you grew, then what the shoppers buy
    SALES = [9.6, 10.25, 10.9, 11.55]
    for k, (ts, make) in enumerate(zip(SALES, (_strawb, _melon, _strawb, _melon))):
        g = make((-0.85 + k * 0.56, 0.1, 1.0), L.empty(tuple(MINE), name='Good'), 0.95)
        L.key(g, 0.0, scale=0.0001)
        L.key(g, 8.95, scale=0.0001)
        L.key(g, 9.0, scale=1.0)
        L.key(g, ts, scale=1.0)
        L.key(g, ts + 0.08, scale=1.3)
        L.key(g, ts + 0.18, scale=0.0001)
    T_MANGO = [16.6, 17.0]
    for k in range(3):
        g = _mango((-0.7 + k * 0.7, 0.1, 1.0), L.empty(tuple(MINE), name='Exotic'), 1.25)
        hard(g, 16.3, T_MANGO[k] + 0.12 if k < 2 else None)
    # every sale: the keeper hops and a coin flies up
    base = MINE + V((0, 1.0, 0.25))
    for ts in SALES + T_MANGO:
        L.key(keeper, ts, loc=tuple(base))
        L.key(keeper, ts + 0.12, loc=tuple(base + V((0, 0, 0.35))))
        L.key(keeper, ts + 0.26, loc=tuple(base))
        c = L.coin((0, 0, 0), 0.25)
        L.bake(c, lambda t, ts=ts: {'loc': tuple(MINE + V((0.4, -0.6, 1.5 + 2.0 * H.ease((t - ts) / 0.6))))},
               ts, ts + 0.7)
        L.spin(c, 0.3, axis=2)
        L.pop(c, ts, 0.12, 1.0, out=ts + 0.55, out_dur=0.12)
        H.sfx(ts, 'coin')
    # Bramble jumps when he sees the mangoes
    fb = HIS + V((0, 1.0, 0))
    for tj in (17.0, 17.6):
        L.key(fox_root, tj, loc=tuple(fb))
        L.key(fox_root, tj + 0.15, loc=tuple(fb + V((0, 0, 0.45))))
        L.key(fox_root, tj + 0.32, loc=tuple(fb))

    # shoppers: off to Bramble, then back to you
    looks = [('#e6fcf5', '#0ca678'), ('#fff3bf', '#f08c00'), ('#e5dbff', '#7048e8')]
    for i, (bc, lc) in enumerate(looks):
        sh = L.empty(name='Shopper')
        L.milbil(bc, lc, 1.15, (0, 0, 0), parent=sh, arms='down')
        y = -0.75 - 0.35 * i
        kk = [(0.0, Mx - 4.6 - 1.0 * i, y)]
        keys_walk(kk, [(Mx - 2.6 + 0.7 * i, y)], 3.0)
        keys_wait(kk, 0.95 + 0.12 * i)
        keys_walk(kk, [(Mx + 1.0 + 0.7 * i, y)], 3.4)
        keys_wait(kk, 8.9)
        kk.append((8.95, Mx - 2.7 + 0.8 * i, y))
        keys_wait(kk, 12.4 + 0.15 * i)
        keys_walk(kk, [(Mx - 9.0, y - 0.3)], 3.0)
        keys_wait(kk, 16.2)
        kk.append((16.25, Mx - 2.6 + 0.85 * i, y))
        keys_wait(kk, END)
        SM._walk(sh, track(kk), 0.0, END, hop=0.06, speed=10)

    # ================= the farm: four plots to start with
    for x, y in ((-8, 5), (11.5, 6), (13, 3)):
        L.tree((x, y, 0), rnd.uniform(2.2, 3))
    L.house((-5.5, 6.0, 0), 2.4, wall='#fff3bf', roof='#e8590c')
    for i in range(18):
        a = 2 * PI * i / 18
        fx, fy = 1.6 + 7.4 * math.cos(a), 1.6 + 4.6 * math.sin(a)
        if 5.2 < fx < 10.0 and -0.3 < fy < 4.7:
            continue        # room for the greenhouse
        L.box((0.12, 0.12, 0.8), (fx, fy, 0.4), '#c08457', bevel=0.03)
    farmer = L.empty((3.3, -0.9, 0), name='Farmer')
    L.key(farmer, 18.45, rot=(0, 0, 0))
    L.key(farmer, 18.5, rot=(0, 0, PI))
    L.milbil('#ffc9de', '#d6336c', 1.4, (0, 0, 0), parent=farmer, hat='straw', arms='up')
    L.bob(farmer, 0.15, 0.3, base=0.0)
    PLOTS = [(-1.2, 0.0), (1.2, 0.0), (-1.2, 2.5), (1.2, 2.5)]
    T_PLANT = [5.35, 5.8, 6.25, 6.7]
    T_GROW, T_RIPE = 7.05, 7.75
    T_HARV = [8.15, 8.37, 8.59, 8.81]
    leaf = L.mat('#40c057', rough=0.6)
    for i, (x, y) in enumerate(PLOTS):
        L.box((2.0, 2.0, 0.3), (x, y, 0.15), L.mat('#7a4f2e', rough=1), bevel=0.08)
        sp = L.empty((x, y, 0.3), name='Sprout')
        for sx in (-1, 1):
            L.sphere(1, (sx * 0.12, 0, 0.18), leaf, sp, seg=12, scale=(0.16, 0.06, 0.09), rot=(0, sx * 0.5, 0))
        L.cyl(0.03, 0.2, (0, 0, 0.1), leaf, parent=sp)
        L.pop(sp, T_PLANT[i] + 0.03, 0.25, 1.0, out=T_GROW + 0.1 * i, out_dur=0.1)
        gr = L.empty((x, y, 0.3), name='Crop')
        for k in range(5):
            a = 2 * PI * k / 5
            L.sphere(1, (0.35 * math.cos(a), 0.35 * math.sin(a), 0.12), leaf, gr, seg=12, scale=(0.4, 0.22, 0.1),
                     rot=(0, 0, a))
        if i < 2:
            for k, (px, py) in enumerate(((-0.25, -0.2), (0.25, -0.25), (0.0, 0.15))):
                _strawb((px, py, 0.12), gr, 1.4)
        else:
            _melon((0, -0.05, 0.05), gr, 1.9)
        L.pop(gr, T_GROW + 0.1 * i, 0.35, 1.0, out=T_HARV[i], out_dur=0.15)
        st = L.star_mesh(loc=(x + 0.5, y - 0.5, 1.15), m=L.glow('#fff3bf', 2.5), scale=0.22)
        L.spin(st, 0.08, axis=1)
        L.pop(st, T_RIPE + 0.06 * i, 0.25, 0.22, out=T_HARV[i], out_dur=0.1)
        sparks((x, y, 0.8), T_HARV[i] + 0.02, 8, '#fff3bf', 1.2, 0.07, seed=60 + i)
    H.sfx(T_RIPE, 'sparkle')

    # ================= the greenhouse
    GH = V((7.6, 2.2, 0.0))
    gh = L.empty(tuple(GH), name='Greenhouse')
    glass = L.mat('#a5d8ff', rough=0.05, alpha=0.18, spec=0.5)
    frame = L.mat('#ffffff', rough=0.4)
    L.box((4.0, 3.0, 2.0), (0, 0, 1.0), glass, bevel=0.0, parent=gh)
    for x in (-2.0, -1.0, 0, 1.0, 2.0):
        L.box((0.08, 3.1, 0.08), (x, 0, 2.0), frame, bevel=0, parent=gh)
        L.box((0.08, 0.08, 2.0), (x, -1.5, 1.0), frame, bevel=0, parent=gh)
    L.box((4.1, 0.08, 0.08), (0, -1.5, 2.0), frame, bevel=0, parent=gh)
    for sy in (-1, 1):
        L.box((4.1, 1.75, 0.05), (0, sy * 0.75, 2.42), glass, bevel=0, rot=(-sy * 0.52, 0, 0), parent=gh)
    L.box((4.1, 0.1, 0.1), (0, 0, 2.85), frame, bevel=0, parent=gh)
    L.box((3.6, 1.0, 0.4), (0, -0.6, 0.2), L.mat('#7a4f2e', rough=1), bevel=0.05, parent=gh)
    T_GH = 14.35
    L.pop(gh, T_GH, 0.45, 1.0)
    for i in range(4):
        f = (_pineapple if i % 2 else _mango)((GH.x - 1.2 + i * 0.8, GH.y - 0.6, 0.4), None, 1.15)
        L.pop(f, 15.0 + i * 0.13, 0.3, 1.0)
    sparks((GH.x, GH.y - 1.2, 1.4), T_GH + 0.05, 20, '#ffe066', 2.4, 0.08, seed=41)

    # ================= the Tropical Dome, rising out of the ground
    D = V((3.0, 11.8, 0.0))
    T_RISE0, T_RISE1 = 18.55, 20.4
    dome = L.empty((D.x, D.y, -6.5), name='Dome')
    L.bake(dome, lambda t: {'loc': (D.x, D.y, -6.5 + (2.2 if t >= T_RISE0 else 0.0)
                                    + 4.3 * H.ease((t - T_RISE0) / (T_RISE1 - T_RISE0))
                                    + (0.05 * math.sin(t * 40) if T_RISE0 < t < T_RISE1 else 0.0))}, 0.0, END)
    L.sphere(5.0, (0, 0, 0), L.mat('#c5f6fa', rough=0.05, alpha=0.2, spec=0.6), dome, seg=48)
    fr = L.mat('#ffffff', rough=0.4, emit=0.2)
    L.torus(5.02, 0.12, (0, 0, 0.05), fr, parent=dome)
    for zz in (1.8, 3.3, 4.3):
        L.torus(math.sqrt(25 - zz * zz), 0.06, (0, 0, zz), fr, parent=dome)
    for k in range(8):
        a = k * PI / 4
        pts = [(5.01 * math.cos(a) * math.cos(e), 5.01 * math.sin(a) * math.cos(e), 5.01 * math.sin(e))
               for e in [i * PI / 2 / 12 for i in range(13)]]
        L.tube(pts, 0.06, fr, dome)
    L.disc(4.9, (0, 0, 0.02), L.mat('#8ce99a', rough=0.9), parent=dome)
    for px, py, ph in ((1.8, 1.4, 3.4), (-2.0, 1.0, 2.8)):
        L.tube([(px, py, 0), (px + 0.1, py, ph * 0.4), (px - 0.1, py, ph * 0.75), (px - 0.3, py, ph)], 0.17,
               L.mat('#a9714b', rough=0.8), dome)
        for k in range(6):
            a = k * PI / 3
            L.sphere(1, (px - 0.3 + 0.9 * math.cos(a), py + 0.9 * math.sin(a), ph - 0.1), L.mat('#2f9e44', rough=0.6),
                     dome, seg=12, scale=(1.0, 0.28, 0.09), rot=(0, 0.35, a))
        for k in range(3):
            L.sphere(0.17, (px - 0.3 + 0.25 * math.cos(k * 2.1), py + 0.25 * math.sin(k * 2.1), ph - 0.3),
                     L.mat('#6b3e26'), dome, seg=12)
    for k in range(4):
        st = L.star_mesh(loc=(-1.2 + k * 0.7, 0.6, 0.6 + 0.25 * (k % 2)), m=L.mat('#ffe066', rough=0.4, emit=0.5),
                         parent=dome, scale=0.22)
        L.spin(st, 0.03, axis=2)
    MEL = V((0, -1.2, 0.12))
    L.sphere(1, tuple(MEL), L.mat('#2f9e44', rough=0.7), dome, seg=16, scale=(0.75, 0.6, 0.16))
    gm = _melon(tuple(MEL), dome, 1.35, gold=True)
    L.wobble(gm, 0.08, 0.15, axis=0)
    for k in range(6):
        a = k * PI / 3
        st = L.star_mesh(loc=(0.75 * math.cos(a), MEL.y - 0.3, 0.5 + 0.55 * math.sin(a)), m=L.glow('#fff3bf', 3),
                         parent=dome, scale=0.09)
        L.spin(st, 0.1, axis=1)
    L.lamp((D.x, D.y - 3.6, 1.6), 120, '#ffe066', 0.4)
    sparks((D.x, D.y + MEL.y, 0.9), T_RISE1 + 0.05, 18, '#ffe066', 1.8, 0.07, seed=77)

    # ---- the camera
    def dolly(c0, c1, g0, g1, t0, t1):
        return H.dolly(V(c0), V(c1), V(g0), V(g1), t0, t1)
    shot_mkt = dolly((Mx + 0.7, -9.6, 2.75), (Mx + 0.7, -8.9, 2.7), (Mx + 0.7, 1.0, 2.0), (Mx + 0.7, 1.0, 2.0), 0.0, 2.4)
    shot_sad = dolly((MINE.x + 0.2, -3.2, 2.0), (MINE.x + 0.2, -2.7, 1.95), (MINE.x, 1.5, 1.55), (MINE.x, 1.5, 1.55),
                     2.4, 3.8)
    shot_farm = dolly((0.5, -6.9, 5.6), (0.5, -6.3, 5.2), (0.1, 1.0, 0.4), (0.1, 1.0, 0.4), 4.9, 9.0)
    shot_sell = dolly((Mx - 0.5, -6.8, 2.6), (Mx - 0.9, -5.9, 2.45), (Mx - 0.5, 1.0, 1.7), (Mx - 0.9, 1.0, 1.65),
                      9.0, 14.1)
    shot_gh = dolly((GH.x + 0.2, -5.6, 3.3), (GH.x + 0.1, -4.8, 3.0), (GH.x, GH.y, 1.0), (GH.x, GH.y, 1.0), 14.1, 16.3)
    shot_exo = dolly((Mx - 0.9, -6.9, 2.35), (Mx - 0.9, -6.3, 2.3), (Mx - 0.9, 1.0, 1.85), (Mx - 0.9, 1.0, 1.85),
                     16.3, 18.5)
    shot_rise = dolly((2.2, -7.4, 2.5), (2.4, -5.4, 2.7), (2.6, 4.0, 2.4), (3.0, D.y, 3.1), 18.5, 21.0)
    shot_melon = dolly(D + V((0.15, -4.5, 1.5)), D + V((0.1, -4.2, 1.45)), D + V((0, -1.2, 0.2)), D + V((0, -1.2, 0.2)),
                       21.95, END)
    H.shots((0.0, shot_mkt), (2.4, shot_sad), (4.9, shot_farm), (9.0, shot_sell), (14.1, shot_gh), (16.3, shot_exo),
            (18.5, shot_rise), (21.95, shot_melon))

    # ---- the hook: undercut!
    H.sfx(T_DROP, 'whoosh')
    H.sfx(T_DROP + 0.1, 'thud')
    H.shake(T_DROP + 0.1, 0.3, 0.025)
    H.slam('UNDERCUT!', T_DROP + 0.14, 2.35, y=3.0, size=2.0, sound='scratch', hit=False, spoken='Undercut!')
    H.hush(2.4, 3.8, drop=False)
    H.overlay(2.42, 3.8)
    H.sfx(2.55, 'sad')
    H.slam("NOBODY'S\nBUYING!", 2.42, 3.78, y=-1.9, size=1.6, sound='hit', spoken="Nobody's buying!")
    H.card('NOT SO FAST,\nBRAMBLE!', 3.8, 4.9, size=1.9, sound='drop', spoken='Not so fast, Bramble!')

    # ---- tap to plant, grow what Bramble doesn't sell
    hand = H.hand(scale=0.8)
    L.pop(hand, 5.0, 0.25, 0.8, out=8.95, out_dur=0.15)
    L.key(hand, 5.0, loc=(4.5, -0.5, 1.2))
    for (x, y), tp in zip(PLOTS, T_PLANT):
        hx, hy = hud_xy(shot_farm, tp, (x, y, 0.3))
        L.key(hand, tp - 0.18, loc=(hx, hy, 1.2))
        H.tap(hand, tp, hx, hy)
    for (x, y), tp in zip(PLOTS, T_HARV):
        hx, hy = hud_xy(shot_farm, tp, (x, y, 0.6))
        L.key(hand, tp - 0.12, loc=(hx, hy, 1.2))
        H.tap(hand, tp, hx, hy, ring=False)
        H.sfx(tp + 0.02, 'pop')
    L.caption('Tap to plant!', 5.0, 6.85, y=3.0, spoken='Tap the soil to plant!')
    L.caption("Grow what Bramble doesn't!", 6.95, 8.9, y=3.0, spoken="Grow what Bramble doesn't sell!")

    # ---- Ka-ching!
    def steps(t, times, vals, dur=0.35):
        return sum(v * H.ease((t - te) / dur) for te, v in zip(times, vals))
    H.counter('COINS %d', lambda t: int(round(10 + steps(t, SALES + [T_GH] + T_MANGO,
                                                         [42, 135, 42, 135, -260, 360, 360]))), 9.0, 18.45, width=4.6)
    H.slam('KA-CHING!', SALES[0] + 0.02, SALES[1] - 0.05, x=2.0, y=2.5, size=1.9, sound='hit', spoken='Ka-ching!')
    for ts, word, x in zip(SALES[1:], ('x2!', 'x3!', 'x4!'), (3.4, 1.4, 4.0)):
        H.slam(word, ts + 0.02, ts + 0.6, x=x, y=2.5, size=1.9, sound='hit', hit=False, tilt=0.12 if x > 3 else -0.1)
    H.sfx(12.2, 'levelup')
    H.flash(12.2)
    H.slam('SOLD OUT!', 12.2, 14.0, y=2.4, size=2.1, sound='boom', spoken='Sold out!')

    # ---- a greenhouse, exotic fruit
    h3 = H.hand(scale=0.8)
    gx, gy = hud_xy(shot_gh, T_GH - 0.1, (GH.x, GH.y - 1.0, 0.3))
    L.pop(h3, 14.1, 0.12, 0.8, out=14.75, out_dur=0.12)
    L.key(h3, 14.1, loc=(gx + 1.2, gy + 0.4, 1.2))
    L.key(h3, T_GH - 0.15, loc=(gx, gy, 1.2))
    H.tap(h3, T_GH - 0.05, gx, gy)
    H.sfx(T_GH, 'boom')
    H.shake(T_GH + 0.05, 0.3, 0.02)
    H.slam('GREENHOUSE!', T_GH + 0.02, 15.45, y=2.6, size=1.9, sound=None, spoken='Build a greenhouse!')
    H.sfx(15.0, 'sparkle')
    H.slam('EXOTIC FRUIT!', 15.5, 16.28, y=2.6, size=1.8, sound='hit', spoken='Exotic fruit!')
    H.flash(T_MANGO[0])
    H.slam('KA-CHING!', T_MANGO[0] + 0.02, T_MANGO[1] - 0.03, x=-2.4, y=-2.3, size=1.9, sound='boom', tilt=-0.1)
    H.slam('x2!', T_MANGO[1] + 0.02, 17.42, x=2.4, y=-2.3, size=2.1, sound='hit', hit=False, tilt=0.12)
    H.slam("BRAMBLE CAN'T\nGROW THESE!", 17.45, 18.45, y=-2.0, size=1.55, sound='hit', hit=False,
           spoken="Bramble can't grow these!")

    # ---- the cliffhanger: the ground shakes, the Tropical Dome
    H.hush(18.5, 22.0, drop=True)
    for tt in (18.6, 19.05, 19.5, 19.95):
        H.sfx(tt, 'thud', vol=1.0)
        H.shake(tt, 0.3, 0.015)
    L.caption("Wait... what's that?", 18.6, 20.35, spoken="Wait. What's that?")
    H.sfx(19.0, 'riser', dur=1.4)
    H.sfx(T_RISE1, 'sparkle')
    H.slam('THE TROPICAL\nDOME?!', 20.45, 21.95, y=2.5, size=1.7, sound='scratch', hit=False,
           spoken='The Tropical Dome?!')

    # ---- the challenge
    H.slam('CAN YOU GROW A\nGOLDEN MELON?', 22.05, END - 0.15, y=-2.2, size=1.6, sound=None,
           spoken='Can YOU grow a golden melon?')
    H.sfx(22.1, 'sparkle')
    h2 = H.hand(scale=0.75)
    L.pop(h2, 22.9, 0.25, 0.75, out=END - 0.2, out_dur=0.15)
    L.key(h2, 22.9, loc=(3.8, 2.6, 1.2))
    L.key(h2, 23.4, loc=(1.6, 2.2, 1.2))
    H.tap(h2, 23.55, 1.6, 2.2)
    H.tap(h2, 24.35, 1.6, 2.2)


# ================================================================== Milbil Books
# Story: "TOO SMALL!" Chomp is squashed in a tiny panel and Sunny bonks off
# it - no room for Sunny - not so fast! - add a milbil and the panel grows to
# fit - drag the dots, add bubbles - page after page: think, shout, glow pen,
# sounds - Done: onto the Library shelf - Read Aloud - wait... a new comic
# every day? - can you make your own comic?

def _shout(body, loc, parent=None, s=1.0, size=0.42):
    """A Shout bubble: a spiky yellow burst."""
    r = L.empty(loc, parent, name='Shout')
    L.star_mesh(12, 1.0, 0.74, 0.1, (0, 0, 0), L.toon('#ffd43b', 0.75), parent=r, scale=s)
    L.star_mesh(12, 1.0, 0.74, 0.08, (0, 0.05, 0), L.toon('#f03e3e', 0.8), parent=r, scale=s * 1.09)
    L.text(body, size, (0, -0.1, 0.0), L.toon('#c92a2a', 0.7), 'bungee', extrude=0.04, parent=r, max_w=1.62 * s)
    return r


def _think(body, loc, parent=None, w=1.5, h=0.9, size=0.32, tail=(-0.5, -0.75)):
    """A Think bubble: a cloud with little puffs trailing back to the thinker."""
    r = L.empty(loc, parent, name='Think')
    white = L.mat('#ffffff', rough=0.6, emit=0.35)
    ink = L.mat(L.INK, rough=0.6)
    for k in range(7):
        a = 2 * PI * k / 7
        px, pz = 0.38 * w * math.cos(a), 0.3 * h * math.sin(a)
        L.sphere(1, (px, 0, pz), white, r, seg=20, scale=(0.3 * w, 0.05, 0.33 * h))
        L.sphere(1, (px, 0.03, pz), ink, r, seg=20, scale=(0.3 * w + 0.05, 0.04, 0.33 * h + 0.05))
    L.sphere(1, (0, -0.01, 0), white, r, seg=20, scale=(0.45 * w, 0.055, 0.4 * h))
    for k, rr in enumerate((0.12, 0.08)):
        px, pz = tail[0] * (0.7 + 0.35 * k), tail[1] * (0.7 + 0.35 * k)
        L.sphere(1, (px, 0, pz), white, r, seg=14, scale=(rr, 0.04, rr))
        L.sphere(1, (px, 0.03, pz), ink, r, seg=14, scale=(rr + 0.04, 0.03, rr + 0.04))
    L.text(body, size, (0, -0.08, 0.0), L.toon(L.INK, 1.0), 'chewy', extrude=0.04, parent=r, max_w=w * 0.85)
    return r


@ad('milbil-books', title='Milbil Books', url='milbil-books/', icon='milbil-books', tint='#6741d9', tint2='#9775fa',
    seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook='What will YOUR comic be?',
    end_voice="Play Milbil Books now. It's free!",
    music=dict(bpm=108, root=67, seed=8, lead='tri', swing=0.15), poster=10.6)
def milbil_books():
    L.sky('#5f3dc4', '#d0bfff', ambient='#e5dbff')
    L.sun((0.7, 0.1, 0.4), energy=3.0)
    L.lamp((-3, -7, 7), 900, '#fff4e6', 1.5)
    L.plane((300, 300), (0, 0, 0), L.mat('#c08552', rough=0.7))
    YP = -0.08       # panels' front
    YD = -0.13       # milbils in panels
    YB = -0.3        # bubbles

    # ---- the open book: the left page is where we work, the right page turns
    B = L.empty((0, 0, 0), name='Book')
    L.box((9.5, 0.3, 6.6), (0, 0.24, 3.15), L.mat('#7b5cff', rough=0.5), bevel=0.12, parent=B)
    page = L.mat('#fffdf8', rough=0.85, emit=0.08)
    L.box((4.55, 0.12, 6.2), (-2.3, 0, 3.15), page, bevel=0.04, parent=B)
    L.box((4.55, 0.12, 6.2), (2.3, 0, 3.15), page, bevel=0.04, parent=B)
    L.box((0.06, 0.14, 6.2), (0, -0.01, 3.15), '#d0bfff', bevel=0.0, parent=B)

    def live_panel(color, fn, t0, t1, dots=None):
        """A panel whose box follows fn(t) -> (left, top, w, h); blue corner dots
        show during dots=(t_in, t_out)."""
        inner = L.box((1, 0.04, 1), (0, 0, 0), L.mat(color, rough=0.8), bevel=0.0)
        frame = L.box((1, 0.03, 1), (0, 0, 0), L.mat(L.INK, rough=0.8), bevel=0.0)

        def bake(o, pad, y):
            def g(t):
                x0, z0, w, h = fn(t)
                return {'loc': (x0 + w / 2, y, z0 - h / 2), 'scale': (w + pad, 1, h + pad)}
            L.bake(o, g, t0, t1, scale=True)
        bake(inner, 0.0, YP)
        bake(frame, 0.12, YP + 0.02)
        if dots:
            for cx, cz in ((0, 0), (1, 0), (0, 1), (1, 1)):
                d = L.empty(name='Dot')
                L.sphere(1, (0, -0.03, 0), L.toon('#339af0', 0.8), d, seg=16, scale=(0.12, 0.05, 0.12))
                L.sphere(1, (0, 0.03, 0), L.toon('#ffffff', 0.9), d, seg=16, scale=(0.17, 0.02, 0.17))
                L.bake(d, lambda t, cx=cx, cz=cz: {'loc': (fn(t)[0] + cx * fn(t)[2], YP - 0.06,
                                                            fn(t)[1] - cz * fn(t)[3])}, t0, t1)
                hard(d, dots[0], dots[1])
        return inner, frame

    # panel 1: tiny, until a second milbil goes in and it grows
    T_G0, T_G1 = 5.2, 5.8

    def p1(t):
        k = H.ease((t - T_G0) / (T_G1 - T_G0))
        return (-4.25, 5.0, 1.3 + 2.6 * k, 1.5 + 0.8 * k)
    live_panel('#241a4a', p1, 0.0, END, dots=(5.05, 6.2))
    # panel 2: you drag its top-right dot to make it wider
    T_D0, T_D1 = 6.6, 7.55

    def p2(t):
        k = H.ease((t - T_D0) / (T_D1 - T_D0))
        return (-4.25, 2.45, 1.4 + 2.5 * k, 1.75)
    live_panel('#13331f', p2, 0.0, END, dots=(6.25, 7.9))

    # Chomp, squashed, and Sunny who can't get in
    chomp = L.empty(name='Chomp')
    L.drawing('chomp', 1.3, (0, 0, 0), parent=chomp)

    def chomp_at(t):
        k = H.ease((t - T_G0) / (T_G1 - T_G0))
        x0, z0, w, h = p1(t)
        sq = 0.04 * math.sin(t * 9) * (1 - k)
        return {'loc': (H.lerp(-3.6, -3.15, k), YD, z0 - h + 0.06),
                'scale': (H.lerp(0.62, 1.0, k) + sq, 1, H.lerp(0.8, 1.0, k) - sq)}
    L.bake(chomp, chomp_at, 0.0, END, scale=True)
    sunny = L.empty(name='Sunny')
    L.drawing('sunny', 1.3, (0, 0, 0), parent=sunny)
    card = L.empty((0, 0, 0), sunny, name='SunnyCard')     # a dark sticker card, so she glows on the white page
    L.box((1.25, 0.02, 1.55), (0, 0.05, 0.7), L.mat('#241a4a', rough=0.8), bevel=0.12, parent=card)
    L.box((1.37, 0.02, 1.67), (0, 0.08, 0.7), L.mat(L.INK, rough=0.8), bevel=0.14, parent=card)
    L.key(card, 5.45, scale=1.0)
    L.key(card, 5.6, scale=0.0001)
    T_BONK = 2.12

    def sunny_at(t):
        if t < 1.55:
            return {'loc': (-1.4, YD, 3.56), 'rot': (0, 0, 0)}
        if t < T_BONK:
            k = (t - 1.55) / (T_BONK - 1.55)
            return {'loc': (H.lerp(-1.4, -2.5, k), YD, 3.56 + 0.3 * abs(math.sin(k * PI * 2))), 'rot': (0, 0, 0)}
        if t < 2.5:
            k = (t - T_BONK) / 0.38
            return {'loc': (H.lerp(-2.5, -1.35, H.ease(k)), YD, 3.56 + 0.45 * math.sin(k * PI)),
                    'rot': (0, 0.5 * math.sin(k * PI), 0)}
        if t < 5.35:
            return {'loc': (-1.35, YD, 3.56), 'rot': (0, 0.08 * math.sin(t * 6), 0)}
        k = H.clamp01((t - 5.35) / 0.55)
        return {'loc': (H.lerp(-1.35, -1.6, k), YD, H.lerp(3.56, 2.76, k) + 0.5 * math.sin(k * PI)), 'rot': (0, 0, 0)}
    L.bake(sunny, sunny_at, 0.0, END, rot=True)
    L.pop(sunny, 1.35, 0.25, 1.0)

    boom = _shout('TOO\nSMALL!', (-3.3, YB, 5.5), None, 1.0, 0.5)
    L.pop(boom, 0.12, 0.3, 1.0, out=2.4, out_dur=0.12, spin=0.6)
    b_hi = SMO._bubble('Hi, Sunny!', (-3.1, YB, 4.45), None, 1.7, 0.68, 0.3, -0.2)
    L.pop(b_hi, 8.2, 0.3, 1.0)
    b_room = SMO._bubble('Room for two!', (-1.3, YB, 4.45), None, 1.9, 0.68, 0.28, 0.2)
    hard(b_room, 15.4)
    # panel 2's milbils, there when the book is finished
    p2_cast = L.empty((0, 0, 0), name='P2')
    L.drawing('petal', 1.1, (-3.35, YD, 0.76), parent=p2_cast)
    L.drawing('scoop', 1.1, (-1.55, YD, 0.76), parent=p2_cast)
    hard(p2_cast, 15.4)
    b_yay = SMO._bubble('Yay!', (-2.45, YB, 2.12), None, 1.1, 0.55, 0.3, -0.3)
    hard(b_yay, 15.4)

    # ---- the right page: a new page every flip
    FLIPS = [9.1, 10.3, 11.5, 12.7]
    PAGE_BG = ['#0f2a44', '#241a4a', '#15132b', '#3a1530']
    pages = []
    for k, t_on in enumerate(FLIPS):
        pg = L.empty((0, 0, 0), name='Page%d' % (k + 2))
        L.box((3.8, 0.04, 4.3), (2.3, YP, 3.3), L.mat(PAGE_BG[k], rough=0.8), bevel=0.0, parent=pg)
        L.box((3.92, 0.03, 4.42), (2.3, YP + 0.02, 3.3), L.mat(L.INK, rough=0.8), bevel=0.0, parent=pg)
        hard(pg, t_on, FLIPS[k + 1] if k + 1 < len(FLIPS) else None)
        pages.append(pg)
    # page 2: Hattie thinks
    L.drawing('hattie', 1.9, (1.6, YD, 1.25), parent=pages[0])
    th = _think('Cake?', (3.05, YB, 4.25), pages[0], 1.6, 1.0, 0.42, (-0.55, -0.75))
    L.pop(th, FLIPS[0] + 0.3, 0.3, 1.0)
    # page 3: Scoop SHOUTS
    L.drawing('scoop', 1.9, (1.6, YD, 1.25), parent=pages[1])
    sh = _shout('WOW!', (3.0, YB, 4.0), pages[1], 1.25, 0.95)
    L.pop(sh, FLIPS[1] + 0.12, 0.3, 1.0, spin=0.7)
    # page 4: Petal and the glow pen
    L.drawing('petal', 1.9, (1.6, YD, 1.25), parent=pages[2])
    for i in range(14):
        a = random.Random(i).uniform(0, 1)
        L.sphere(0.03, (0.6 + 3.4 * random.Random(i + 50).uniform(0, 1), YP - 0.03,
                        1.4 + 3.9 * random.Random(i + 90).uniform(0, 1)), L.glow('#fff3bf', 2.0 + a), pages[2], seg=8)
    HC = V((3.15, YB + 0.1, 4.1))

    def heart(u):
        x = 16 * math.sin(u) ** 3
        z = 13 * math.cos(u) - 5 * math.cos(2 * u) - 2 * math.cos(3 * u) - math.cos(4 * u)
        return V((HC.x + 0.045 * x, HC.y, HC.z + 0.045 * z))
    hpts = [tuple(heart(2 * PI * i / 60)) for i in range(61)]
    hl = L.tube(hpts, 0.055, L.glow('#ff8cc6', 3.2), pages[2])
    cu = hl.data
    cu.bevel_factor_mapping_end = 'SPLINE'
    T_PEN0, T_PEN1 = 11.65, 12.4
    cu.bevel_factor_end = 0.0
    cu.keyframe_insert('bevel_factor_end', frame=L.F(T_PEN0))
    cu.bevel_factor_end = 1.0
    cu.keyframe_insert('bevel_factor_end', frame=L.F(T_PEN1))
    L.set_interp(cu, 'LINEAR')
    # page 5: Sunny and a sound button
    L.drawing('sunny', 1.9, (1.6, YD, 1.25), parent=pages[3])
    sb = L.empty((3.25, YB, 4.2), pages[3], name='SoundButton')
    pl = L.pill(0.95, 0.95, (0, 0, 0), L.toon('#ffd43b', 0.75), sb, 0.1, 0.25)
    pl.rotation_euler = (PI / 2, 0, 0)
    L.box((0.2, 0.1, 0.24), (-0.12, -0.08, 0), L.toon(L.INK, 1.0), bevel=0.02, parent=sb)
    L.cone(0.25, 0.2, (0.05, -0.08, 0), L.toon(L.INK, 1.0), (0, -PI / 2, 0), sb, seg=16)
    L.pop(sb, FLIPS[3] + 0.15, 0.3, 1.0)
    for k, rr in enumerate((0.45, 0.65)):
        arc = L.empty((3.35, YB, 4.2), pages[3], name='Wave')
        pts = [(rr * math.cos(a), 0, rr * math.sin(a)) for a in [math.radians(d) for d in range(-45, 50, 10)]]
        L.tube(pts, 0.035, L.glow('#ffd43b', 2.5), arc)
        for j in range(2):
            t_w = FLIPS[3] + 0.4 + k * 0.12 + j * 0.45
            L.pop(arc, t_w, 0.12, 1.0, out=t_w + 0.25, out_dur=0.1)

    # the turning page
    hinge = L.empty((0, -0.42, 3.15), B, name='Hinge')
    L.box((4.5, 0.03, 6.15), (2.27, 0, 0), page, bevel=0.0, parent=hinge)
    L.key(hinge, 0.0, scale=0.0001)
    for tf in FLIPS:
        L.key(hinge, tf - 1 / L.FPS, scale=0.0001, rot=(0, 0, 0))
        L.key(hinge, tf, scale=1.0, rot=(0, 0, 0))
        L.key(hinge, tf + 0.38, scale=1.0, rot=(0, 0, -PI))
        L.key(hinge, tf + 0.38 + 1 / L.FPS, scale=0.0001, rot=(0, 0, -PI))
        H.sfx(tf, 'swoosh')
    L.set_interp(hinge, 'CONSTANT', 'scale')

    # ---- the Library
    S = V((100.0, 0.0, 0.0))
    L.box((9.5, 0.4, 5.6), (S.x, 0.6, 2.8), L.mat('#8d5a3b', rough=0.7), bevel=0.08)
    for z in (0.15, 2.75, 5.45):
        L.box((9.7, 1.4, 0.22), (S.x, 0.0, z), L.mat('#a9714b', rough=0.7), bevel=0.05)
    for x, col, art, title in ((-3.4, '#e64980', 'chomp', 'Chomp at Sea'), (-1.4, '#1c7ed6', 'sunny', 'Sunny Day'),
                               (2.6, '#2f9e44', 'hattie', "Hattie's Hat")):
        SMO._cover((S.x + x, -0.1, 2.86), col, art, title)
    rnd = random.Random(4)
    x = S.x - 4.5
    while x < S.x + 4.3:
        w = rnd.uniform(0.25, 0.45)
        h = rnd.uniform(1.6, 2.3)
        L.box((w, 1.0, h), (x + w / 2, 0.1, 0.26 + h / 2),
              L.mat(rnd.choice(['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa', '#f783ac', '#ffa94d']),
                    rough=0.6), bevel=0.03)
        x += w + 0.04
    # your book spins onto the shelf
    mine = SMO._cover((0, 0, 0), '#7b5cff', 'chomp', 'Too Small!')
    T_SHELF0, T_SHELF1 = 14.2, 14.85
    L.bake(mine, lambda t: {'loc': tuple(H.lerp(V((S.x + 6.5, -3.0, 4.6)), V((S.x + 0.6, -0.1, 2.86)),
                                                 H.ease((t - T_SHELF0) / (T_SHELF1 - T_SHELF0)))),
                            'rot': (0, 0, -2 * PI * (1 - H.ease((t - T_SHELF0) / (T_SHELF1 - T_SHELF0))))},
           T_SHELF0 - 0.05, END, rot=True)
    sparks((S.x + 0.6, -0.6, 3.6), T_SHELF1, 14, '#ffd43b', 1.6, 0.08, seed=23)
    # and today's comic arrives, made by the milbils
    today = L.empty(name='Today')
    SMO._cover((0, 0, 0), '#f59f00', 'scoop', "Today's Comic", parent=today)
    T_NEW0, T_NEW1 = 19.3, 20.25
    NEW_AT = V((S.x + 0.3, -2.2, 0.35))

    def today_at(t):
        k = H.ease((t - T_NEW0) / (T_NEW1 - T_NEW0))
        p = H.lerp(V((S.x + 8.0, -2.2, 3.5)), NEW_AT, k)
        bob = 0.08 * math.sin(t * 3.0) if t > T_NEW1 else 0.0
        return {'loc': (p.x, p.y, p.z + bob), 'rot': (0, 0, -1.4 * (1 - k) + 0.1 * math.sin(t * 1.7) * k),
                'scale': 1.3}
    L.bake(today, today_at, 0.0, END, rot=True, scale=True)
    badge = L.empty((1.05, -0.3, 1.8), today, name='Badge')
    L.star_mesh(10, 0.6, 0.45, 0.1, (0, 0, 0), L.toon('#ff6b6b', 0.75), parent=badge)
    L.text('NEW!', 0.36, (0, -0.08, -0.02), L.toon('#ffffff', 0.8), 'bungee', extrude=0.04, parent=badge,
           outline=L.INK, outline_w=0.05)
    L.pop(badge, 20.4, 0.35, 1.0, spin=0.7)
    L.wobble(badge, 0.12, 0.2, axis=1)
    L.lamp((S.x + 0.3, -4.0, 2.5), 160, '#fff3bf', 0.5)
    sparks((NEW_AT.x, NEW_AT.y - 0.3, 1.6), T_NEW1, 18, '#ffd43b', 2.0, 0.08, seed=31)

    # ---- the camera
    def dolly(c0, c1, g0, g1, t0, t1):
        return H.dolly(V(c0), V(c1), V(g0), V(g1), t0, t1)
    shot_boom = dolly((-3.0, -3.9, 5.3), (-3.0, -3.5, 5.3), (-3.0, 0, 5.2), (-3.0, 0, 5.2), 0.0, 1.0)
    shot_wide = dolly((-2.75, -5.2, 4.75), (-2.75, -4.7, 4.7), (-2.75, 0, 4.6), (-2.75, 0, 4.6), 1.0, 3.8)
    shot_edit = dolly((-2.2, -9.4, 3.55), (-2.2, -8.8, 3.55), (-2.2, 0, 3.5), (-2.2, 0, 3.5), 3.8, 9.0)
    shot_mont = dolly((1.9, -7.8, 3.35), (2.0, -7.1, 3.35), (2.2, 0, 3.3), (2.2, 0, 3.3), 9.0, 14.15)
    shot_lib = dolly((S.x + 0.7, -8.6, 3.6), (S.x + 0.7, -7.8, 3.5), (S.x + 0.5, 0, 3.0), (S.x + 0.5, 0, 3.0),
                     14.15, 15.4)
    shot_read = dolly((-2.1, -9.6, 3.1), (-2.1, -8.9, 3.1), (-2.1, 0, 3.0), (-2.1, 0, 3.0), 15.4, 18.5)
    shot_new = dolly((S.x + 0.3, -11.6, 2.9), (S.x + 0.3, -10.7, 2.8), (S.x + 0.3, 0, 1.95), (S.x + 0.3, 0, 1.9),
                     18.5, 21.95)
    shot_close = dolly((S.x + 1.0, -10.6, 1.9), (S.x + 0.9, -10.0, 1.85), (S.x + 0.4, -2.2, 1.0), (S.x + 0.4, -2.2, 1.0),
                       21.95, END)
    H.shots((0.0, shot_boom), (1.0, shot_wide), (3.8, shot_edit), (9.0, shot_mont), (14.15, shot_lib),
            (15.4, shot_read), (18.5, shot_new), (21.95, shot_close))

    # ---- the hook: TOO SMALL! - no room for Sunny
    H.sfx(0.12, 'boom')
    H.flash(0.12)
    H.shake(0.14, 0.4, 0.025)
    H.say(0.25, 'Too small!')
    H.sfx(1.35, 'pop')
    H.sfx(T_BONK, 'thud')
    H.shake(T_BONK, 0.3, 0.02)
    float_text('BONK!', (-2.0, YB - 0.4, 5.1), T_BONK, 0.55, 0.42, '#ffe066', 0.3)
    H.hush(2.45, 3.8, drop=False)
    H.overlay(2.47, 3.8)
    H.sfx(2.6, 'sad')
    H.slam('NO ROOM!', 2.47, 3.78, y=2.7, size=2.1, sound='hit', spoken='No room for Sunny!')
    H.card('NOT SO FAST!', 3.8, 4.9, size=2.2, sound='drop', spoken='Not so fast!')

    # ---- how to play: add a milbil (the panel grows), drag the dots, add bubbles
    hand = H.hand(scale=0.8)
    P_ADD = V((-3.6, YP, 4.25))

    def dot2(t):
        x0, z0, w, h = p2(t)
        return V((x0 + w, YP - 0.06, z0))
    P_CHOMP = V((-3.15, YD, 3.5))

    def hand_at(t):
        def at(p, tt=None):
            x, y = hud_xy(shot_edit, t if tt is None else tt, p)
            return V((x, y, 1.2))
        if t < 5.0:
            return at(P_ADD + V((1.2, 0, -1.0)))
        if t < 5.12:
            return H.lerp(at(P_ADD + V((1.2, 0, -1.0))), at(P_ADD), H.ease((t - 5.0) / 0.12))
        if t < 6.3:
            return at(P_ADD)
        if t < 6.5:
            return H.lerp(at(P_ADD), at(dot2(6.5)), H.ease((t - 6.3) / 0.2))
        if t < 7.6:
            return at(dot2(t))
        if t < 7.95:
            return H.lerp(at(dot2(7.6)), at(P_CHOMP), H.ease((t - 7.6) / 0.35))
        return at(P_CHOMP)
    L.bake(hand, lambda t: {'loc': tuple(hand_at(t))}, 4.9, 9.0)
    L.pop(hand, 4.95, 0.2, 0.8, out=8.85, out_dur=0.15)
    ax, ay = hud_xy(shot_edit, 5.15, P_ADD)
    H.tap(hand, 5.15, ax, ay)
    dx, dy = hud_xy(shot_edit, 6.55, dot2(6.55))
    H.tap(hand, 6.55, dx, dy, hold=1.0)
    cx_, cy_ = hud_xy(shot_edit, 8.1, P_CHOMP)
    H.tap(hand, 8.1, cx_, cy_)
    H.sfx(T_G0, 'whoosh')
    H.sfx(T_G1, 'sparkle')
    H.slam('IT GROWS!', T_G0 + 0.05, 6.25, x=2.4, y=-2.1, size=1.9, sound='hit', hit=False, tilt=0.1)
    L.caption('Add a Milbil!', 4.95, 6.3, y=3.0, spoken='Add a Milbil!')
    L.caption('Drag the dots!', 6.4, 7.8, y=3.0, spoken='Drag the corner dots!')
    L.caption('Add bubbles!', 7.9, 8.95, y=3.0, spoken='Add speech bubbles!')
    H.sfx(8.2, 'pop')

    # ---- page after page
    H.counter('PAGE %d', lambda t: 1 + sum(1 for tf in FLIPS if t >= tf + 0.2), 4.9, 18.45, x=5.0, width=3.6,
              sound='tick')
    H.slam('THINK!', FLIPS[0] + 0.3, FLIPS[1] - 0.05, x=-4.5, y=2.4, size=1.8, sound='hit', spoken='Think!',
           tilt=-0.08)
    H.flash(FLIPS[1] + 0.12)
    H.slam('SHOUT!', FLIPS[1] + 0.12, FLIPS[2] - 0.05, x=-4.5, y=2.4, size=2.1, sound='boom', spoken='Shout!',
           tilt=0.08)
    H.slam('GLOW PEN!', FLIPS[2] + 0.12, FLIPS[3] - 0.05, x=-4.4, y=2.4, size=1.7, sound='hit',
           spoken='Glow pen!', tilt=-0.08)
    H.sfx(T_PEN0, 'sparkle')
    H.slam('SOUNDS!', FLIPS[3] + 0.15, 13.6, x=-4.5, y=2.4, size=1.8, sound='hit', spoken='Sounds!', tilt=0.08)
    pen = H.hand(scale=0.75)

    def pen_at(t):
        u = H.clamp01((t - T_PEN0) / (T_PEN1 - T_PEN0))
        x, y = hud_xy(shot_mont, t, heart(2 * PI * u))
        return {'loc': (x, y, 1.2)}
    L.bake(pen, pen_at, FLIPS[2] + 0.1, FLIPS[3])
    L.pop(pen, FLIPS[2] + 0.15, 0.15, 0.75, out=T_PEN1 + 0.12, out_dur=0.12)
    px_, py_ = hud_xy(shot_mont, T_PEN0, heart(0))
    H.tap(pen, T_PEN0, px_, py_, hold=T_PEN1 - T_PEN0, ring=False)

    # ---- Done: onto the shelf
    done = L.empty((5.3, -3.25, 0.5), L.Ctx.hud, name='DoneButton')
    L.pill(2.7, 1.0, (0, 0, 0.0), L.toon('#2f9e44', 0.85), done, 0.08)
    L.pill(2.86, 1.16, (0.05, -0.08, -0.06), L.toon(L.INK, 1.0), done, 0.06)
    L.tube([(-0.95, 0.0, 0.12), (-0.72, -0.24, 0.12), (-0.3, 0.26, 0.12)], 0.08, L.toon('#ffffff', 0.9), done)
    L.text('Done', 0.55, (0.35, 0, 0.1), L.toon('#ffffff', 0.85), 'chewy', extrude=0.05, rot=(0, 0, 0), parent=done)
    L.hud_obj(done)
    L.pop(done, 13.35, 0.25, 1.0, out=14.1, out_dur=0.08)
    h3 = H.hand(scale=0.75)
    L.pop(h3, 13.4, 0.15, 0.75, out=14.1, out_dur=0.08)
    L.key(h3, 13.4, loc=(6.4, -1.8, 1.2))
    L.key(h3, 13.56, loc=(5.0, -3.2, 1.2))
    H.tap(h3, 13.64, 5.0, -3.2)
    H.slam('DONE!', 13.68, 14.15, x=-1.0, y=1.0, size=2.3, sound='hit', spoken='Done!')
    H.sfx(T_SHELF0, 'whoosh')
    H.sfx(T_SHELF1, 'thud')
    H.sfx(T_SHELF1 + 0.02, 'sparkle')
    H.slam('ON THE SHELF!', T_SHELF1 + 0.02, 15.38, y=-2.3, size=1.7, sound=None, spoken='Onto the shelf!')

    # ---- Read Aloud: the bubbles light up as they're read
    H.slam('READ\nALOUD!', 15.95, 17.2, x=4.9, y=-0.6, size=1.6, sound='hit', spoken='Read Aloud reads it to you!')
    for b, tb in ((b_hi, 16.4), (b_room, 17.1), (b_yay, 17.8)):
        ring = L.empty(tuple(V(b.location) + V((0, 0.06, 0))), name='ReadGlow')
        L.sphere(1, (0, 0, 0), L.glow('#ffe066', 2.5), ring, seg=24, scale=(1.15, 0.02, 0.55))
        L.pop(ring, tb, 0.15, 1.0, out=tb + 0.65, out_dur=0.15)
        L.key(b, tb, scale=1.0)
        L.key(b, tb + 0.12, scale=1.22)
        L.key(b, tb + 0.6, scale=1.0)
        H.sfx(tb, 'ding')

    # ---- the cliffhanger: a comic you didn't make
    H.hush(18.5, 22.0, drop=True)
    L.caption("Wait... what's that?", 18.6, 20.35, spoken="Wait. What's that?")
    H.sfx(T_NEW0, 'riser', dur=1.0)
    H.sfx(T_NEW1, 'pop')
    H.slam('A NEW COMIC\nEVERY DAY?!', 20.45, 21.95, y=2.5, size=1.6, sound='scratch', hit=False,
           spoken='A new comic, every day?!')

    # ---- the challenge
    H.slam('CAN YOU MAKE\nYOUR OWN COMIC?', 22.05, END - 0.15, y=-2.2, size=1.6, sound=None,
           spoken='Can YOU make your own comic?')
    h2 = H.hand(scale=0.75)
    tx, ty = hud_xy(shot_close, 23.5, NEW_AT + V((0.0, -0.3, 1.6)))
    L.pop(h2, 22.9, 0.25, 0.75, out=END - 0.2, out_dur=0.15)
    L.key(h2, 22.9, loc=(tx + 2.0, ty + 0.4, 1.2))
    L.key(h2, 23.4, loc=(tx, ty, 1.2))
    H.tap(h2, 23.55, tx, ty)
    H.tap(h2, 24.35, tx, ty)
