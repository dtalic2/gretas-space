"""30-second story ads for Ningy-Ningy Canteen, MilMATHS, Mom Soundscape, the
Roulette Wheel and Point Keeper. Each replaces that game's 15 s ad in
scenes_more.py (make_ad.py loads story_*.py after scenes_*.py, and a later
@ad with the same id wins). Built like the Milbil Clash ad in scenes_snakes.py:
a shock, a problem, a turn, how to play (a hand doing the real control), things
that climb, a payoff, a held-breath cliffhanger, a challenge and the end card.
"""
import math
import os
import random

import bpy
import numpy as np
from mathutils import Vector

import adlib as L
import hooklib as H
import scenes_more as M
from adlib import ad

PI = math.pi
V = Vector
END = 25.5      # every story runs to here, then the end card to 30 s


# ================================================================== shared helpers

def hud_xy(P, cam, tgt, z=1.2):
    """Where the 3D point P shows on the HUD (16 x 9 units) for a camera at cam
    looking at tgt, for a HUD object at depth z (the hand sits at 1.2)."""
    cam, tgt, P = V(cam), V(tgt), V(P)
    f = (tgt - cam).normalized()
    r = f.cross(V((0, 0, 1))).normalized()
    u = r.cross(f)
    d = P - cam
    depth = d.dot(f)
    k = 16 * L.LENS / 36.0
    s = (L.HUD_DIST * 36.0 / L.LENS) / 16.0
    shrink = (L.HUD_DIST - z * s) / L.HUD_DIST
    return (d.dot(r) / depth * k * shrink, d.dot(u) / depth * k * shrink)


def world(o):
    """An object's world position right now (before it is animated)."""
    bpy.context.view_layer.update()
    return o.matrix_world.translation.copy()


def show(o, t0, t1=None, size=1.0):
    """Hard cut in at t0 (and out at t1)."""
    H._show(o, t0, t1, size)


def ring_pulse(o, t0, dur=0.6, grow=1.2, base=1.0):
    """A ring that appears at t0, grows and vanishes (call again for more)."""
    L.key(o, max(0.0, t0 - 1 / L.FPS), scale=0.0001)
    L.key(o, t0, scale=base)
    L.key(o, t0 + dur, scale=base * (1 + grow))
    L.key(o, t0 + dur + 1 / L.FPS, scale=0.0001)


def bounce(o, t, size=1.0, k=0.82):
    L.key(o, t - 0.02, scale=size)
    L.key(o, t + 0.07, scale=size * k)
    L.key(o, t + 0.2, scale=size * 1.12)
    L.key(o, t + 0.34, scale=size)


def htext(body, x, y, size, color='#ffffff', parent=None, z=0.3, fnt='chewy', outline=True, align='CENTER', max_w=None):
    """Flat text on the HUD (or on a HUD parent)."""
    return L.text(body, size, (x, y, z), L.toon(color, 0.6), fnt, extrude=0.1, rot=(0, 0, 0),
                  parent=parent if parent is not None else L.Ctx.hud,
                  outline=L.INK if outline else None, outline_w=0.08, align=align, max_w=max_w)


def hpanel(w, h, x, y, color, parent=None, z=0.0, r=None):
    """A rounded HUD panel with an ink edge, in its own empty (pop that)."""
    e = L.empty((x, y, z), parent if parent is not None else L.Ctx.hud, name='Panel')
    L.pill(w, h, (0, 0, 0), L.toon(color, 0.8), e, 0.1, r)
    L.pill(w + 0.2, h + 0.2, (0.07, -0.1, -0.08), L.toon(L.INK, 1.0), e, 0.08, None if r is None else r + 0.1)
    return e


def live_text(tx, fn, t0=0.0, t1=END):
    """Rewrite a text object's words every frame: fn(t) -> str."""
    outline = tx.children[0].data if tx.children else None
    last = [None]

    def update(scene, *args):
        tt = (scene.frame_current - 1) / L.FPS
        v = fn(min(max(tt, t0), t1))
        if v != last[0]:
            last[0] = v
            tx.data.body = v
            if outline is not None:
                outline.body = v
    update.ad_counter = True      # adlib's setup_scene clears these between builds
    bpy.app.handlers.frame_change_pre.append(update)
    H._HANDLERS.append(update)


def stars_burst(center, t0, n=10, colors=('#ffd43b', '#ff8787', '#74c0fc', '#8ce99a'), spread=2.0, size=0.2,
                seed=1, up=1.0, life=1.1):
    """Little stars that fly out from center at t0 and fall away."""
    rnd = random.Random(seed)
    c = V(center)
    for k in range(n):
        st = L.star_mesh(m=L.toon(rnd.choice(colors), 0.7), scale=size)
        a = rnd.uniform(0, 2 * PI)
        sp = rnd.uniform(0.6, 1.0) * spread

        def fly(t, a=a, sp=sp):
            u = max(0.0, t - t0)
            return {'loc': (c.x + math.cos(a) * u * sp, c.y - 0.3, c.z + math.sin(a) * u * sp * 0.8 + u * up - u * u * 1.2)}
        L.bake(st, fly, max(0.0, t0 - 0.05), t0 + life + 0.1)
        L.pop(st, t0, 0.15, size, out=t0 + life - 0.2, out_dur=0.2)
        L.spin(st, rnd.uniform(-0.15, 0.15), axis=1)


# -------- voices, played the way Mom Soundscape plays them

def _tts_clip(line):
    vdir = os.path.join(L.BUILD, 'voice')
    os.makedirs(vdir, exist_ok=True)
    safe = ''.join(c if c.isalnum() else '_' for c in line)[:60]
    v = L.tts(line, os.path.join(vdir, 'fx_%s.wav' % safe))
    # trim the silence either side, as the game does
    loud = np.where(np.abs(v) > 0.02)[0]
    if len(loud):
        v = v[max(0, loud[0] - int(0.02 * L.SR)):loud[-1] + int(0.08 * L.SR)]
    return v.astype(np.float64)


def _speed(v, rate):
    n = int(len(v) / rate)
    return np.interp(np.arange(n) * rate, np.arange(len(v)), v)


def voice_fx(buf, t, line='Hello!', voice='normal', vol=1.15, pan=0.0, rng=None):
    """A spoken line through one of Mom Soundscape's voices: normal, squeaky
    (1.6 x as fast), deep (0.62 x), robot (times a 50 Hz wave, with a very
    short ringing echo), echo (back every 0.3 s, quieter each time) or
    backwards."""
    v = _tts_clip(line)
    if voice == 'squeaky':
        v = _speed(v, 1.6)
    elif voice == 'deep':
        v = _speed(v, 0.62)
    elif voice == 'backwards':
        v = v[::-1].copy()
    elif voice == 'robot':
        tt = np.arange(len(v)) / L.SR
        ring = v * np.sin(2 * np.pi * 50 * tt) * 1.6
        d = int(0.009 * L.SR)
        comb = np.zeros(len(ring) + int(0.2 * L.SR))
        comb[:len(ring)] = ring
        for i in range(d, len(comb)):
            comb[i] += 0.5 * comb[i - d]
        out = comb * 0.5
        out[:len(ring)] += ring
        v = out * 1.0
    elif voice == 'echo':
        d = int(0.3 * L.SR)
        out = np.zeros(len(v) + d * 6)
        out[:len(v)] += v
        g = 0.7
        for k in range(1, 7):
            out[k * d:k * d + len(v)] += v * g
            g *= 0.45
        v = out
    L._add(buf, t, v * vol, pan)


def vsay(t, line, voice='normal', vol=1.15, pan=0.0):
    """Play line in a Mom Soundscape voice at t (a sound effect, so no
    caption)."""
    L.Ctx.sfx.append((t, voice_fx, dict(line=line, voice=voice, vol=vol, pan=pan)))


def gasp_fx(buf, t, vol=0.5, rng=None):
    """A sharp breath in: a quick rising hiss."""
    n = int(0.28 * L.SR)
    tt = np.arange(n) / L.SR
    nz = (rng or np.random).uniform(-1, 1, n)
    nz = np.convolve(nz, np.ones(4) / 4, mode='same')
    s, _ = H._sweep(500, 1400, 0.28)
    env = np.minimum(1, tt / 0.05) * np.exp(-np.maximum(0, tt - 0.12) * 18)
    L._add(buf, t, (nz * 0.8 + s * 0.12) * env * vol)


def engine_fx(buf, t, dur=1.6, vol=0.35, rng=None):
    """A little truck engine, brrrm, slowing down."""
    n = int(dur * L.SR)
    tt = np.arange(n) / L.SR
    f = 95 - 40 * tt / dur
    ph = 2 * np.pi * np.cumsum(f) / L.SR
    w = np.sign(np.sin(ph)) * 0.4 + np.sin(ph * 2) * 0.3
    env = np.minimum(1, tt / 0.15) * np.minimum(1, (dur - tt) / 0.3)
    L._add(buf, t, w * env * vol * 0.5)


def honk_fx(buf, t, vol=0.25, rng=None):
    """Beep beep!"""
    for k in range(2):
        L.note(buf, t + k * 0.22, 69, 0.16, 'square', vol, decay=0.6)
        L.note(buf, t + k * 0.22, 73, 0.16, 'square', vol * 0.7, decay=0.6)


def buzz_fx(buf, t, vol=0.3, rng=None):
    """A wrong-answer buzz."""
    n = int(0.4 * L.SR)
    tt = np.arange(n) / L.SR
    w = np.sign(np.sin(2 * np.pi * 110 * tt)) * 0.5 + np.sign(np.sin(2 * np.pi * 116 * tt)) * 0.5
    L._add(buf, t, w * np.minimum(1, (0.4 - tt) / 0.05) * vol * 0.6)


def sfx(t, fn, **kw):
    """A sound effect from this file (hooklib's own are H.sfx)."""
    L.Ctx.sfx.append((t, fn, kw))


# ================================================================== Ningy-Ningy Canteen
# Story: a milbil reads the menu board - $5.00 for a Beef Bowl?! - and the
# whole queue walks off. NOT SO FAST! Tap the price down 50c at a time, tap
# the food to serve, the lunch rush pays, Pop Cakes unlock, buy upgrades...
# then the music stops and the Super Cool Truck rolls in, half a watermelon
# on the roof. Can you save up for it?

def _nn_truck(body='#fff4e6', trim='#e03131', loc=(0, 0, 0), parent=None):
    """The Ningy-Ningy truck (as in scenes_more.py, with no food on the
    counter): cab at +x, the serving hatch facing -y."""
    r = L.empty(loc, parent, name='Truck')
    cream = L.mat(body, rough=0.45)
    red = L.mat(trim, rough=0.4)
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
    L.box((2.3, 0.08, 1.05), (-0.5, -1.0, 1.85), L.mat('#4a2f22', rough=0.9), bevel=0.05, parent=r)
    L.box((2.5, 0.45, 0.1), (-0.5, -1.2, 1.3), L.mat('#fab005', rough=0.5), bevel=0.03, parent=r)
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
    sg = L.empty((-0.5, 0, 2.66), r)
    for x in (-1.2, 1.2):
        L.cyl(0.05, 0.4, (x, 0, 0.2), '#868e96', parent=sg)
    L.box((3.7, 0.16, 0.8), (0, 0, 0.78), L.mat('#ffffff', rough=0.5, emit=0.2), bevel=0.12, parent=sg)
    L.box((3.88, 0.12, 0.96), (0, 0.04, 0.78), red, bevel=0.14, parent=sg)
    L.text('NINGY-NINGY', 0.5, (0, -0.1, 0.78), L.toon('#e03131', 0.6), extrude=0.06, parent=sg, max_w=3.3)
    L.text('NINGY-NINGY', 0.5, (0, 0.1, 0.78), L.toon('#e03131', 0.6), extrude=0.06, parent=sg,
           rot=(PI / 2, 0, PI), max_w=3.3)
    return r, wheels


def _half_prism(r, depth, loc, m, parent, seg=24):
    """Half a disc (dome up), depth thick along y: a watermelon slice."""
    verts = []
    for y in (-depth / 2, depth / 2):
        verts.append((0, y, 0))
        for i in range(seg + 1):
            a = PI * i / seg
            verts.append((r * math.cos(a), y, r * math.sin(a)))
    n = seg + 2
    faces = [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    for i in range(1, seg + 1):
        faces.append((i, i + 1, n + i + 1, n + i))
    faces.append((0, 1, n + 1, n))
    faces.append((seg + 1, 0, n, n + seg + 1))
    return L.mesh_from(verts, faces, loc, m, parent=parent, name='Half')


def _melon(loc, parent, r=0.55):
    """Half a watermelon, cut side towards you, sitting on its flat edge."""
    e = L.empty(loc, parent, rot=(0, -0.28, 0), name='Melon')
    _half_prism(r, 0.5, (0, 0, 0), L.mat('#3fae4a', rough=0.5), e)
    _half_prism(r * 0.9, 0.5, (0, -0.012, 0), L.mat('#f4fff0', rough=0.5), e)
    _half_prism(r * 0.8, 0.5, (0, -0.024, 0), L.mat('#ff5d6c', rough=0.45, emit=0.15), e)
    for sx, sz in ((-0.4, 0.2), (-0.07, 0.43), (0.3, 0.27), (-0.2, 0.6), (0.47, 0.1)):
        L.sphere(1, (sx * r, -0.28, sz * r), L.mat('#2f2640', rough=0.4), e, seg=10,
                 scale=(0.03, 0.015, 0.05))
    return e


def _super_cool(truck):
    """The Super Cool Truck's extras: a lightning dash down the side with SUPER
    COOL in fizzy writing, and half a watermelon on the roof of the cab."""
    pink = L.mat('#ff5d8f', rough=0.4, emit=0.15)
    gold = L.mat('#ffd23f', rough=0.4, emit=0.2)
    L.box((4.3, 0.06, 0.42), (-0.55, -1.03, 1.0), pink, bevel=0.02, parent=truck)
    L.box((4.3, 0.065, 0.06), (-0.55, -1.04, 1.21), gold, bevel=0.0, parent=truck)
    for x, z, a in ((1.75, 1.08, 0.9), (2.05, 1.08, -0.9)):
        L.box((0.55, 0.06, 0.16), (x, -1.0, z), pink, bevel=0.02, rot=(0, a, 0), parent=truck)
    L.text('SUPER COOL', 0.36, (-0.55, -1.1, 1.0), L.toon('#ffffff', 0.6), 'chewy', extrude=0.05,
           parent=truck, outline='#7a2350', outline_w=0.1, max_w=3.4)
    for x, z, rr in ((-2.4, 1.13, 0.06), (-2.15, 0.9, 0.045), (1.25, 1.12, 0.07), (1.5, 0.88, 0.05)):
        L.torus(rr, rr * 0.3, (x, -1.1, z), L.mat('#ffffff', emit=0.5), (PI / 2, 0, 0), truck, seg=16)
    _melon((2.35, -0.05, 2.02), truck)


def _food(kind, loc=(0, 0, 0), parent=None, s=1.0):
    e = L.empty(loc, parent, scale=s, name='Food')
    if kind == 'bowl':
        L.cone(0.21, 0.16, (0, 0, 0.08), L.mat('#f8f9fa', rough=0.3), rot=(PI, 0, 0), parent=e, r2=0.6)
        L.sphere(1, (0, 0, 0.16), L.mat('#8a4b2a', rough=0.6), e, seg=16, scale=(0.18, 0.18, 0.06))
        L.sphere(1, (0.07, -0.05, 0.2), L.mat('#69db7c', rough=0.6), e, seg=12, scale=(0.05, 0.05, 0.03))
    elif kind == 'pizza':
        L.cyl(0.25, 0.045, (0, 0, 0.025), L.mat('#e8a64a', rough=0.6), parent=e)
        L.cyl(0.21, 0.05, (0, 0, 0.03), L.mat('#e03131', rough=0.5), parent=e)
        for a in range(5):
            L.sphere(0.04, (0.12 * math.cos(a * 1.3), 0.12 * math.sin(a * 1.3), 0.06), L.mat('#fff3bf'), e, seg=10)
    elif kind == 'ice':
        L.box((0.14, 0.07, 0.28), (0, 0, 0.24), L.mat('#f783ac', rough=0.3, emit=0.1), bevel=0.05, parent=e)
        L.box((0.045, 0.025, 0.16), (0, 0, 0.06), '#e9c46a', bevel=0.01, parent=e)
    elif kind == 'juice':
        L.box((0.17, 0.13, 0.26), (0, 0, 0.13), L.mat('#ff922b', rough=0.5), bevel=0.02, parent=e)
        L.box((0.175, 0.135, 0.09), (0, 0, 0.14), '#40c057', bevel=0.01, parent=e)
        L.cyl(0.012, 0.16, (0.04, 0, 0.32), '#ffffff', parent=e)
    elif kind == 'cake':
        L.cyl(0.13, 0.12, (0, 0, 0.06), L.mat('#f783ac', rough=0.5), parent=e)
        L.cyl(0.1, 0.06, (0, 0, 0.15), L.mat('#fff0f6', rough=0.4), parent=e)
        L.sphere(0.04, (0, 0, 0.2), L.mat('#e03131'), e, seg=10)
    return e


def _face(loc, parent, happy=True, color='#ffd43b'):
    """The little face beside a price: how the average milbil feels about it."""
    e = L.empty(loc, parent, name='Face')
    L.cyl(0.16, 0.04, (0, 0, 0), L.toon(color, 0.8), rot=(PI / 2, 0, 0), parent=e)
    ink = L.toon(L.INK, 1.0)
    for sx in (-1, 1):
        L.sphere(0.022, (sx * 0.055, -0.03, 0.04), ink, e, seg=8)
    pts = []
    for i in range(7):
        a = PI * (0.2 + 0.6 * i / 6)
        dz = -math.sin(a) * 0.05 if happy else math.sin(a) * 0.04 - 0.08
        pts.append((-math.cos(a) * 0.07, -0.03, -0.03 + dz))
    L.tube(pts, 0.014, ink, e)
    if not happy:
        for sx in (-1, 1):
            L.box((0.06, 0.01, 0.014), (sx * 0.055, -0.03, 0.085), ink, bevel=0, rot=(0, sx * 0.5, 0), parent=e)
    return e


def _nn_board(loc, rz):
    """The menu board on a stand. Returns its root, the world position of the
    Beef Bowl's minus button, and the board's root for the prices."""
    mb = L.empty(loc, rot=(0, 0, rz), name='MenuBoard')
    bd = L.empty((0, 0, 1.55), mb, rot=(-0.06, 0, 0))
    wood = L.mat('#a0522d', rough=0.7)
    for x in (-1.3, 1.3):
        L.box((0.12, 0.12, 2.9), (x, 0.12, -0.3), wood, bevel=0.03, parent=bd)
    L.box((3.35, 0.1, 2.45), (0, 0.04, 0), wood, bevel=0.08, parent=bd)
    L.box((3.15, 0.1, 2.25), (0, -0.02, 0), L.mat('#2b3a2f', rough=0.95), bevel=0.04, parent=bd)
    L.text('MENU', 0.42, (0, -0.1, 0.82), L.toon('#ffd43b', 0.6), 'permanentmarker', extrude=0.04, parent=bd)
    chalk = L.toon('#ffffff', 0.7)
    rows = [('Beef Bowl', 0.25), ('Pizza', -0.27), ('Juice', -0.79)]
    minus = None
    for name, z in rows:
        L.text(name, 0.27, (-1.42, -0.1, z), chalk, 'permanentmarker', extrude=0.03, parent=bd, align='LEFT')
        for x, sign in ((-0.02, '-'), (1.02, '+')):
            b = L.empty((x, -0.08, z), bd)
            L.cyl(0.13, 0.04, (0, 0, 0), L.toon('#fff3bf', 0.8), rot=(PI / 2, 0, 0), parent=b)
            L.text(sign, 0.3, (0, -0.03, 0.02), L.toon(L.INK, 1.0), 'chewy', extrude=0.02, parent=b)
            if name == 'Beef Bowl' and sign == '-':
                minus = b
    for body, z in (('$5.00', -0.27), ('$1.00', -0.79)):
        L.text(body, 0.28, (0.5, -0.1, z), chalk, 'permanentmarker', extrude=0.03, parent=bd)
    for z in (-0.27, -0.79):
        _face((1.37, -0.1, z), bd, True)
    return mb, bd, minus


NN_HX = -0.1            # where the milbil at the hatch stands
NN_QY = -2.55           # the queue's line on the pavement
NN_SLOT = 1.1


@ad('ningy-ningy-canteen', title='Ningy-Ningy Canteen', url='ningy-ningy-canteen/', icon='ningy-ningy-canteen',
    tint='#e8590c', tint2='#ffa94d', seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook='Half a watermelon. On the ROOF.',
    end_voice="Play Ningy Ningy Canteen now. It's free!",
    music=dict(bpm=118, root=64, seed=7, lead='square', swing=0.12),
    poster=20.9)
def ningy_story():
    L.sky('#74c0fc', '#fff4e6')
    L.sun((0.85, 0.2, 0.5), energy=3.4)
    rnd = random.Random(21)
    L.plane((300, 300), (0, 0, 0), L.mat('#8fd17a', rough=0.95))
    L.box((120, 4.4, 0.04), (0, 0, 0.02), L.mat('#6c757d', rough=0.9), bevel=0)
    for i in range(40):
        L.box((1.2, 0.14, 0.02), (-60 + i * 3, 0, 0.045), '#fff3bf', bevel=0)
    L.box((120, 2.6, 0.12), (0, -3.5, 0.06), L.mat('#dee2e6', rough=0.9), bevel=0.02)
    cols = [('#fff3e0', '#e5533d'), ('#e7f5ff', '#1971c2'), ('#fff9db', '#2f9e44'), ('#f3f0ff', '#7048e8'),
            ('#fff0f6', '#d6336c'), ('#e6fcf5', '#0c8599')]
    for i, x in enumerate(range(-30, 32, 5)):
        if -9 < x < -2:
            continue
        w, rf = cols[i % len(cols)]
        L.house((x + rnd.uniform(-0.5, 0.5), 7.5 + rnd.uniform(-0.5, 1.5), 0), rnd.uniform(2.2, 3.0), wall=w, roof=rf)
        L.tree((x + 2.5, 5.0 + rnd.uniform(0, 1.0), 0), rnd.uniform(1.6, 2.4))
    bl = L.empty((-5.5, 7.2, 0))
    L.box((6.5, 4, 3.2), (0, 0, 1.6), L.mat('#e7f5ff', rough=0.6), bevel=0.1, parent=bl)
    L.box((6.7, 4.2, 0.3), (0, 0, 3.25), '#1c7ed6', bevel=0.05, parent=bl)
    L.box((4.2, 0.1, 1.6), (0, -2.0, 1.0), L.mat('#a5d8ff', rough=0.1, emit=0.25), bevel=0.05, parent=bl)
    sign = L.empty((0, -2.15, 2.55), bl)
    L.box((4.6, 0.12, 0.8), (0, 0.05, 0), L.mat('#ffffff', emit=0.2), bevel=0.15, parent=sign)
    L.text("Billy's Supermarket", 0.42, (0, -0.06, 0), L.toon('#c92a2a', 0.6), parent=sign, extrude=0.05, max_w=4.3)
    for x in (-20, -12, 12, 22):
        L.cloud((x, 30, 12 + rnd.uniform(-1, 2)), rnd.uniform(1.4, 2.2))

    truck, _ = _nn_truck()

    # the food on the counter: tap it to hand it over
    SHELF_Z = 1.35
    foods = [('bowl', -1.4), ('pizza', -0.85), ('ice', -0.3), ('juice', 0.2)]
    shelf = {}
    for kind, x in foods:
        _food(kind, (x, -1.2, SHELF_Z), truck)
        shelf[kind] = V((x, -1.2, SHELF_Z))
    cake = _food('cake', (0.55, -1.2, SHELF_Z), truck)
    L.pop(cake, 13.3, 0.35)

    # the menu board, and the Beef Bowl's price going down 50c a tap
    BRZ = 0.32
    mb, bd, minus = _nn_board((-3.5, -2.45, 0.12), BRZ)
    MINUS = world(minus)
    price_taps = [5.45, 5.85, 6.25, 6.65]
    prices = ['$5.00', '$4.50', '$4.00', '$3.50', '$3.00']
    edges = [0.0] + price_taps + [None]
    for k, body in enumerate(prices):
        col = '#ff8787' if k < 2 else ('#ffd43b' if k < 4 else '#8ce99a')
        p = L.text(body, 0.28, (0.5, -0.1, 0.25), L.toon(col, 0.7), 'permanentmarker', extrude=0.03, parent=bd)
        show(p, max(0.0, edges[k]), edges[k + 1])
    sad = _face((1.37, -0.1, 0.25), bd, False, '#ff8787')
    show(sad, 0.0, price_taps[-1] + 0.02)
    happy = _face((1.37, -0.1, 0.25), bd, True)
    show(happy, price_taps[-1] + 0.02)
    L.key(minus, 0.0, scale=1.0)
    for tp in price_taps:
        bounce(minus, tp, 1.0, 0.75)

    # ---- the opening queue: one gasps at the board, and they all walk off
    looks = [('#fff3bf', '#e8590c'), ('#ffffff', '#7048e8'), ('#e7f5ff', '#1c7ed6'), ('#fff0f6', '#d6336c'),
             ('#ebfbee', '#2f9e44')]
    T_GASP, T_LEAVE = 0.95, 2.3
    for i, (bc, lc) in enumerate(looks):
        home = NN_HX + (i + 0.2) * NN_SLOT
        m = L.milbil(body=bc, line=lc, height=1.25, arms='up' if i == 0 else 'down', mood='o' if i == 0 else 'happy')

        def first(t, i=i, home=home):
            x, z, rz = home, 0.12, -0.35 if i == 0 else -0.15
            if i == 0 and t < 0.65:
                x = home + (0.65 - t) * 3.0
                z += 0.08 * abs(math.sin(t * 11))
                rz = -1.2
            if i == 0 and T_GASP <= t < T_GASP + 0.45:
                z += 0.55 * math.sin(PI * (t - T_GASP) / 0.45)
            if t >= T_LEAVE + i * 0.06:
                u = t - T_LEAVE - i * 0.06
                x = home + u * u * 1.6 + u * 2.2
                z += 0.08 * abs(math.sin(t * 12))
                rz = PI / 2
            return {'loc': (x, NN_QY - 0.1 * (i % 2), z), 'rot': (0, 0, rz)}
        L.bake(m, first, 0.0, 4.2, rot=True)
        show(m, 0.0, 4.2)

    # ---- the lunch queue: they come back, get served, pay, and go
    serve = [8.15, 9.5, 10.1, 10.65, 11.15, 11.6, 12.0, 12.4, 12.8, 13.2, 13.6, 14.0]
    pays = [3.00, 3.50, 2.00, 4.50, 3.00, 5.00, 2.50, 3.00, 4.00, 1.50, 3.50, 4.00]
    N = 16
    arrive = [6.85 + 0.15 * k for k in range(6)] + [9.2 + 0.42 * k for k in range(N - 6)]
    serve_k = serve + [99.0] * (N - len(serve))
    palette = [('#fff3bf', '#e8590c'), ('#ffffff', '#7048e8'), ('#e7f5ff', '#1c7ed6'), ('#fff0f6', '#d6336c'),
               ('#ebfbee', '#2f9e44'), ('#fff4e6', '#f08c00'), ('#f3f0ff', '#5f3dc4'), ('#e3fafc', '#0c8599')]

    def slot_of(k, t):
        done = sum(H.ease((t - serve_k[j] - 0.3) / 0.45) for j in range(k))
        return k - done

    T_LOOK = 19.7

    def place(k, t):
        s_ = serve_k[k]
        moving = False
        if t < s_ + 0.3:
            x = NN_HX + NN_SLOT * slot_of(k, t)
            walk_in = max(0.0, arrive[k] + 0.9 - t) * 7.0
            x += walk_in
            y = NN_QY - 0.12 * (k % 2)
            moving = walk_in > 0.01 or any(0 < t - serve_k[j] - 0.3 < 0.45 for j in range(k))
            rz = -PI / 2 if walk_in > 0.01 else 0.0
            if t > T_LOOK:
                rz = -1.1 * H.span(t, T_LOOK, T_LOOK + 0.4)
        else:
            u = t - s_ - 0.3
            x = NN_HX - u * 3.2
            y = NN_QY - 0.9 * H.span(u, 0.0, 0.4)
            moving = True
            rz = -PI / 2
        z = 0.12 + (0.08 * abs(math.sin(t * 11)) if moving else 0.0)
        if abs(t - s_ - 0.2) < 0.2:
            z += 0.3 * math.sin(PI * (t - s_) / 0.4) if 0 <= t - s_ <= 0.4 else 0.0
        return {'loc': (x, y, z), 'rot': (0, 0, rz)}

    for k in range(N):
        bc, lc = palette[k % len(palette)]
        m = L.milbil(body=bc, line=lc, height=1.2 + 0.08 * ((k * 7) % 3), arms='up' if k % 3 == 0 else 'down')
        t_out = min(END, serve_k[k] + 2.6)
        L.bake(m, lambda t, k=k: place(k, t), arrive[k] - 0.05, t_out, rot=True)
        show(m, arrive[k], t_out if t_out < END else None)

    # each serve: the food goes over, the coins come back, +$
    kinds = ['bowl', 'pizza', 'juice', 'ice']
    for i, s_ in enumerate(serve):
        kind = 'bowl' if i == 0 else kinds[i % 4]
        a = shelf[kind] + V((0, 0, 0.05))
        b = V((NN_HX + 0.25, NN_QY + 0.25, 1.05))
        f = _food(kind)
        L.bake(f, lambda t, a=a, b=b, s_=s_: {'loc': H.lerp(a, b, H.span(t, s_, s_ + 0.25)) + V((0, 0, 0.5 * math.sin(PI * H.span(t, s_, s_ + 0.25, False))))},
               s_ - 0.05, s_ + 0.6)
        show(f, s_, s_ + 0.55)
        c = L.coin((0, 0, 0), 0.16)
        L.bake(c, lambda t, s_=s_: {'loc': H.lerp(V((NN_HX + 0.2, NN_QY + 0.2, 1.0)), V((NN_HX - 0.3, -1.2, 1.55)),
                                                     H.span(t, s_ + 0.3, s_ + 0.55))}, s_ + 0.25, s_ + 0.65)
        show(c, s_ + 0.3, s_ + 0.58)
        L.spin(c, 0.3, axis=2, base=i)
        H.sfx(s_ + 0.3, 'coin')
        H.sfx(s_, 'pop', vol=0.25)
        plus = L.text('+$%.2f' % pays[i], 0.42, (0, 0, 0), L.toon('#ffd43b', 0.6), outline=L.INK, outline_w=0.08)
        L.bake(plus, lambda t, s_=s_: {'loc': (NN_HX + 0.3, NN_QY - 0.3, 1.95 + max(0.0, t - s_ - 0.4) * 0.6)},
               s_ + 0.35, s_ + 1.3)
        L.pop(plus, s_ + 0.4, 0.25, out=s_ + 1.0, out_dur=0.2)

    def money(t):
        m_ = 20.0 + sum(p for s_, p in zip(serve, pays) if t >= s_ + 0.55)
        if t >= 15.4:
            m_ -= 10
        if t >= 16.85:
            m_ -= 40
        return m_

    # ---- upgrades: a shady umbrella and fairy lights
    um = L.empty((2.3, -1.7, 0.12), name='Umbrella')
    L.cyl(0.05, 2.9, (0, 0, 1.45), '#8a6a4a', parent=um)
    L.sphere(1, (0, 0, 2.85), L.mat('#ffd23f', rough=0.5), um, seg=24, scale=(1.05, 1.05, 0.45))
    for j in range(8):
        a = j * PI / 4
        L.sphere(0.2, (0.95 * math.cos(a), 0.95 * math.sin(a), 2.72), L.mat('#ff9f1c', rough=0.5), um, seg=12)
    L.pop(um, 15.4, 0.4)
    stars_burst((2.3, -2.0, 2.6), 15.45, n=8, seed=3, spread=1.6)
    bulbs = ['#ffd23f', '#ff6fa5', '#7ad37a', '#38b6ff']
    L.tube([(-1.65 + 0.33 * i, -1.88, 2.22 - 0.05 * math.sin(PI * i / 10)) for i in range(11)], 0.012, '#3a3044',
           truck)
    for i in range(11):
        b = L.sphere(0.075, (-1.65 + 0.33 * i, -1.9, 2.14 - 0.05 * math.sin(PI * i / 10)),
                     L.glow(bulbs[i % 4], 4.0), truck, seg=12)
        L.pop(b, 16.85 + i * 0.05, 0.2, 0.075)
    H.sfx(16.85, 'sparkle')

    # ---- the Super Cool Truck rolls in
    sc, sc_wheels = _nn_truck(body='#3bc9db', trim='#1864ab')
    _super_cool(sc)
    SCX = -8.2

    def sc_x(t):
        return -26.0 + (SCX + 26.0) * (1 - (1 - H.span(t, 18.6, 20.3, False)) ** 2.4)
    L.bake(sc, lambda t: {'loc': (sc_x(t), 0.15, 0.02 * math.sin(t * 25) * (1 - H.span(t, 20.0, 20.4)))}, 18.0, END)
    for w in sc_wheels:
        L.bake(w, lambda t: {'rot': (0, sc_x(t) / 0.48, 0)}, 18.0, END, loc=False, rot=True)
    tag = L.empty((SCX + 0.2, -1.2, 4.0), name='PriceTag')
    pl = L.pill(1.7, 0.85, (0, 0, 0), L.toon('#ffd43b', 0.8), tag, 0.12)
    pl.rotation_euler = (PI / 2, 0, 0)
    pl2 = L.pill(1.9, 1.05, (0, 0.06, -0.04), L.toon(L.INK, 1.0), tag, 0.1)
    pl2.rotation_euler = (PI / 2, 0, 0)
    L.text('$50', 0.62, (0, -0.12, 0.0), L.toon('#ffffff', 0.6), 'chewy', extrude=0.08, parent=tag,
           outline=L.INK, outline_w=0.08)
    L.pop(tag, 22.15, 0.35, spin=0.5)
    L.wobble(tag, 0.08, 0.15, axis=1)
    TAG = V((SCX + 0.2, -1.2, 4.0))

    # ---- camera
    bc_ = world(bd)
    nrm = V((math.sin(BRZ), -math.cos(BRZ), 0))
    CAM_C = bc_ + nrm * 3.5 + V((0, 0, 0.15))
    TGT_C = bc_ + V((0.1, 0, -0.05))
    CAM_D = V((-3.0, -4.7, 2.35))
    TGT_D = V((-0.75, -1.3, 1.35))
    CAM_H0, CAM_H1 = V((SCX - 2.1, -10.9, 1.9)), V((SCX - 2.0, -10.1, 1.9))
    TGT_H = V((SCX - 2.05, 0.15, 1.9))

    def shot_a(t):
        k = H.span(t, 0.0, 2.3)
        return (H.lerp(V((-1.5, -6.9, 1.55)), V((-1.3, -6.4, 1.5)), k), V((-1.35, -2.3, 1.25)))

    def shot_b(t):
        return (V((1.8, -12.0, 3.0)) + V((0.3 * (t - 2.3), 0, 0)), V((1.6, -1.0, 1.2)))

    def shot_c(t):
        return (CAM_C, TGT_C)

    def shot_d0(t):
        k = H.span(t, 6.85, 7.7)
        return (V((2.5, -10.5, 2.6)), H.lerp(V((3.0, -2.0, 1.1)), V((1.5, -2.0, 1.1)), k))

    def shot_d(t):
        return (CAM_D, TGT_D)

    def shot_e1(t):
        k = H.span(t, 9.0, 11.0)
        return (H.lerp(V((5.5, -8.8, 2.4)), V((4.6, -8.0, 2.3)), k), V((2.0, -2.2, 1.0)))

    def shot_e2(t):
        k = H.span(t, 11.0, 12.8)
        return (H.lerp(V((1.9, -6.6, 0.75)), V((1.5, -5.9, 0.8)), k), V((-0.2, -1.6, 1.4)))

    def shot_e3(t):
        k = H.span(t, 12.8, 14.5)
        return (H.lerp(V((0.8, -10.5, 5.8)), V((0.4, -9.6, 5.2)), k), V((0.8, -1.6, 0.9)))

    def shot_f(t):
        k = H.span(t, 14.5, 18.5)
        return (H.lerp(V((0.2, -9.2, 2.9)), V((0.3, -8.2, 2.8)), k), V((0.4, -1.2, 2.0)))

    def shot_g(t):
        k = H.span(t, 18.5, 22.0)
        return (H.lerp(V((4.2, -11.6, 2.4)), V((3.8, -11.0, 2.4)), k), V((-3.6, -0.5, 1.4)))

    def shot_i(t):
        k = H.span(t, 20.45, 22.0)
        return (H.lerp(V((SCX + 1.0, -8.0, 2.2)), V((SCX + 0.8, -7.4, 2.2)), k), V((SCX + 0.3, 0.15, 2.3)))

    def shot_h(t):
        k = H.span(t, 22.0, END)
        return (H.lerp(CAM_H0, CAM_H1, k), TGT_H)

    H.shots((0.0, shot_a), (2.3, shot_b), (4.9, shot_c), (6.85, shot_d0), (7.7, shot_d), (9.0, shot_e1),
            (11.0, shot_e2), (12.8, shot_e3), (14.5, shot_f), (18.5, shot_g), (20.45, shot_i),
            (22.0, shot_h))

    # ---- the hook: $5.00 for a Beef Bowl?!
    sfx(T_GASP, gasp_fx)
    H.punch(T_GASP, 1.12, 0.35)
    H.slam('$5.00 FOR A\nBEEF BOWL?!', 1.0, 2.25, y=2.5, size=1.9, sound='scratch', spoken='Five dollars?!')
    for k in range(5):
        H.sfx(T_LEAVE + 0.1 + k * 0.12, 'whoosh', vol=0.12, dur=0.3)
    H.overlay(2.55, 3.8)
    H.sfx(2.6, 'sad')
    H.slam('EVERYONE\nLEFT?!', 2.7, 3.78, y=0.6, size=2.2, sound='hit', spoken='Everyone left?!')
    H.card('NOT SO FAST!', 3.8, 4.9, sound='drop', spoken='Not so fast!')

    # ---- how to play: tap the price down, tap the food to serve
    L.caption('Pick your own prices!', 4.95, 6.85, spoken='Pick your own prices!')
    hand = H.hand(scale=0.8)
    mx, my = hud_xy(MINUS, CAM_C, TGT_C)
    L.pop(hand, 5.0, 0.25, 0.8, out=6.8, out_dur=0.15)
    L.key(hand, 5.0, loc=(mx + 2.4, my - 1.6, 1.2))
    L.key(hand, 5.35, loc=(mx, my, 1.2))
    L.key(hand, 6.75, loc=(mx, my, 1.2))
    for tp in price_taps:
        H.tap(hand, tp, mx, my)
    H.sfx(price_taps[-1] + 0.05, 'ding')
    L.caption('Tap the food to serve!', 7.0, 8.95, spoken='Tap the food, to serve!')
    h2 = H.hand(scale=0.8)
    fx_, fy_ = hud_xy(shelf['bowl'] + V((0, 0, 0.12)), CAM_D, TGT_D)
    L.pop(h2, 7.7, 0.2, 0.8, out=8.85, out_dur=0.15)
    L.key(h2, 7.7, loc=(fx_ + 2.0, fy_ - 2.0, 1.2))
    L.key(h2, 8.0, loc=(fx_, fy_, 1.2))
    L.key(h2, 8.3, loc=(fx_, fy_, 1.2))
    L.key(h2, 8.8, loc=(fx_ + 0.8, fy_ - 0.6, 1.2))
    H.tap(h2, 8.1, fx_, fy_)

    # ---- the lunch rush: money climbs, Pop Cakes unlock
    H.counter('$%.2f', money, 7.6, 18.45, width=4.6)
    H.counter('SERVED %d', lambda t: sum(1 for s_ in serve if t >= s_ + 0.3), 8.0, 14.55, x=4.9, width=4.4,
              plate='#2f9e44')
    L.caption('Serve the lunch queue!', 9.1, 10.95, spoken='Serve the lunch queue!')
    H.slam('CHA-CHING!', 10.7, 11.5, x=4.0, y=2.2, size=1.7, sound='coin', hit=False, tilt=0.12)
    H.slam('LUNCH RUSH!', 11.6, 12.85, x=-3.2, y=2.1, size=2.0, sound='hit', tilt=-0.1, spoken='Lunch rush!')
    H.slam('POP CAKES\nUNLOCKED!', 13.25, 14.45, y=2.1, size=1.9, sound='boom', spoken='Pop cakes!')
    H.sfx(13.3, 'levelup')
    for tt in (11.6, 12.4, 13.2):
        H.punch(tt, 1.05, 0.2)

    # ---- the payoff: spend it on the truck
    H.slam('UPGRADES!', 14.6, 15.3, y=2.4, size=2.1, sound='boom', spoken='Upgrades!')
    H.slam('SHADY\nUMBRELLA!', 15.45, 16.75, x=-2.8, y=1.5, size=1.7, sound='hit', tilt=-0.08,
           spoken='A shady umbrella!')
    H.slam('FAIRY LIGHTS!', 16.9, 18.4, x=1.5, y=2.5, size=1.8, sound='hit', tilt=0.08, spoken='Fairy lights!')

    # ---- the cliffhanger: the music stops, and something drives in
    H.hush(18.5, 22.0, drop=True)
    L.caption("Wait... what's that?", 18.6, 20.3, spoken="Wait. What's that?")
    sfx(18.7, engine_fx, dur=1.7, vol=0.45)
    sfx(20.35, honk_fx)
    H.sfx(19.6, 'riser', dur=0.85)
    H.slam('THE SUPER\nCOOL TRUCK?!', 20.45, 21.95, y=2.6, size=1.8, sound='scratch', hit=False,
           spoken='The Super Cool Truck?!')

    # ---- the challenge
    H.slam('CAN YOU\nSAVE UP?', 22.05, END - 0.15, x=-4.1, y=-0.6, size=1.6, sound=None, spoken='Can you save up for it?')
    h3 = H.hand(scale=0.75)
    L.pop(h3, 22.9, 0.25, 0.75, out=END - 0.2, out_dur=0.15)
    for tt in (22.9, 23.45, 24.0, 24.6, END - 0.2):
        cam = H.lerp(CAM_H0, CAM_H1, H.span(tt, 22.0, END))
        tx, ty = hud_xy(TAG, cam, TGT_H, 1.2)
        if tt == 22.9:
            tx, ty = tx + 2.5, ty - 0.5
        L.key(h3, tt, loc=(tx, ty, 1.2))
    for tt in (23.55, 24.35):
        cam = H.lerp(CAM_H0, CAM_H1, H.span(tt, 22.0, END))
        H.tap(h3, tt, *hud_xy(TAG, cam, TGT_H, 1.2))


# ================================================================== MilMATHS
# Story: a stone crashes down - 7 x 8 = ? - and the answer is 54. OOPS! But
# every question gets a SECOND GO: tap 5, 6, Check - spot on. Then the four
# walks, the park, the beach, the swamp and the mountain, XP climbing with
# every sum, PERFECT, the stage test passed, a new Milbil from the shop...
# then the music stops on the mountain path: the Ningy-Ningy canteen, parked
# up a mountain. Can you reach the summit?

def _mm_stone(loc, w=2.8, h=1.3, gold=False):
    s = L.empty(loc, name='SumStone')
    L.box((w + 0.35, 0.6, 0.3), (0, 0, 0.15), L.mat('#868e96', rough=0.9), bevel=0.05, parent=s)
    face = L.mat('#ffe066', rough=0.35, metal=0.3, emit=0.2) if gold else L.mat('#ced4da', rough=0.85)
    L.box((w, 0.45, h), (0, 0, 0.3 + h / 2), face, bevel=0.15, parent=s)
    return s


def _mm_carve(body, stone, x=0.0, z=0.95, size=0.5, color='#1c3d6e'):
    return L.text(body, size, (x, -0.25, z), L.toon(color, 0.8), extrude=0.05, parent=stone)


def _mm_tick(stone, x, z, t):
    tick = L.empty((x, -0.3, z), stone)
    g = L.glow('#40c057', 2.4)
    L.box((0.2, 0.12, 0.5), (-0.28, 0, -0.03), g, bevel=0.05, rot=(0, -0.67, 0), parent=tick)
    L.box((0.2, 0.12, 1.05), (0.17, 0, 0.21), g, bevel=0.05, rot=(0, 0.64, 0), parent=tick)
    L.pop(tick, t, 0.3)
    H.sfx(t, 'ding')
    return tick


def _mm_cross(stone, x, z, t0, t1):
    c = L.empty((x, -0.32, z), stone)
    r = L.glow('#ff3b3b', 2.6)
    for a in (0.785, -0.785):
        L.box((0.14, 0.1, 0.8), (0, 0, 0), r, bevel=0.03, rot=(0, a, 0), parent=c)
    L.pop(c, t0, 0.2, out=t1 - 0.1, out_dur=0.1)
    return c


def _mm_xp(loc, t0, amount=10):
    lbl = L.empty(loc)
    L.text('+%d XP' % amount, 0.45, (0, 0, 0), L.toon('#ffd43b', 0.6), outline=L.INK, outline_w=0.08, parent=lbl)
    L.bake(lbl, lambda t: {'loc': (loc[0], loc[1], loc[2] + max(0, t - t0) * 0.5)}, t0 - 0.05, t0 + 1.2)
    L.pop(lbl, t0, 0.3, out=t0 + 0.95)
    stars_burst(loc, t0, n=6, colors=('#ffd43b', '#fff3bf'), spread=1.4, size=0.16, seed=int(t0 * 10))


def _mm_keypad():
    """MilMATHS's keypad, on the HUD at the right: 1-9, ., 0, del and Check."""
    pad = L.empty((4.75, -0.2, 0.25), L.Ctx.hud, name='Pad')
    hpanel(3.75, 5.9, 0, -0.3, '#e7f5ff', parent=pad, z=-0.1, r=0.35)
    keys = {}
    labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '<']
    for i, k in enumerate(labels):
        x = -1.1 + (i % 3) * 1.1
        y = 1.95 - (i // 3) * 0.98
        e = L.empty((x, y, 0.1), pad, name='Key')
        L.pill(0.95, 0.82, (0, 0, 0), L.toon('#ffffff', 0.85), e, 0.1, 0.18)
        L.pill(1.03, 0.9, (0.03, -0.06, -0.06), L.toon('#a5d8ff', 1.0), e, 0.08, 0.2)
        L.text(k, 0.5, (0, 0, 0.1), L.toon('#1c3d6e', 0.8), 'chewy', extrude=0.06, rot=(0, 0, 0), parent=e)
        keys[k] = e
    e = L.empty((0, -2.35, 0.1), pad, name='Check')
    L.pill(3.15, 0.85, (0, 0, 0), L.toon('#40c057', 0.85), e, 0.1, 0.3)
    L.pill(3.23, 0.93, (0.03, -0.06, -0.06), L.toon('#2b8a3e', 1.0), e, 0.08, 0.33)
    L.text('Check', 0.5, (0, 0, 0.1), L.toon('#ffffff', 0.7), 'chewy', extrude=0.06, rot=(0, 0, 0), parent=e,
           outline=L.INK, outline_w=0.06)
    keys['check'] = e
    L.hud_obj(pad)
    return pad, keys


@ad('milmaths', title='MilMATHS', url='milmaths/', icon='milmaths', tint='#1c7ed6', tint2='#4dabf7',
    seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook='Four walks. Four tests. ONE summit.',
    end_voice="Play Mil Maths now. It's free!",
    music=dict(bpm=116, root=62, seed=9, lead='tri'),
    poster=20.9)
def milmaths_story():
    L.sky('#4dabf7', '#e7f5ff')
    L.sun((0.85, 0.15, 0.55), energy=3.4)
    rnd = random.Random(13)
    L.plane((400, 400), (0, 0, -0.6), L.mat('#74c0fc', rough=0.2, spec=0.6))
    zones = [(-18, '#8ce99a'), (-6, '#ffe8a3'), (6, '#7c9a4e'), (18, '#dee2e6')]
    for x, c in zones:
        L.box((12, 16, 0.8), (x, 2, -0.4), L.mat(c, rough=0.95), bevel=0.05)
    for i in range(54):
        L.box((0.5, 0.28, 0.03), (-23.8 + i * 0.9, -0.15, 0.015), '#fff9db', bevel=0)
    # the park: trees, the duck pond, a bench
    for i in range(7):
        L.tree((-23.5 + i * 1.9, rnd.uniform(4.5, 8.5), 0), rnd.uniform(1.8, 2.8))
    L.disc(2.0, (-14.5, 4.2, 0.02), L.mat('#4dabf7', rough=0.15, spec=0.6))
    duck = L.empty((-14.2, 4.0, 0.1))
    L.sphere(0.3, (0, 0, 0.2), L.mat('#ffd43b', rough=0.5), duck, seg=16, scale=(0.36, 0.26, 0.24))
    L.sphere(0.18, (-0.25, 0, 0.45), L.mat('#ffd43b', rough=0.5), duck, seg=16)
    L.cone(0.07, 0.18, (-0.45, 0, 0.42), L.mat('#ff922b', rough=0.5), (0, -PI / 2, 0), duck, seg=8)
    L.bob(duck, 0.05, 0.2)
    L.box((1.6, 0.5, 0.12), (-17.6, 3.2, 0.5), '#a0522d', bevel=0.03)
    for dx in (-0.6, 0.6):
        L.box((0.1, 0.4, 0.5), (-17.6 + dx, 3.2, 0.25), '#495057', bevel=0.02)
    # the beach: sea, umbrella, beach ball
    L.box((12, 6, 0.1), (-6, 7.5, 0.02), L.mat('#339af0', rough=0.1, spec=0.7), bevel=0)
    um = L.empty((-8.8, 3.0, 0))
    L.cyl(0.05, 2.2, (0, 0, 1.1), '#f8f9fa', parent=um)
    L.cone(1.2, 0.6, (0, 0, 2.2), L.mat('#f03e3e', rough=0.5), parent=um, seg=16)
    ball = L.sphere(0.35, (-3.4, 2.4, 0.35), L.mat('#fa5252', rough=0.4), seg=24)
    L.bob(ball, 0.6, 0.22, base=0.35)
    # the swamp: murky pools, lily pads, reeds, a log
    for x, y, r in [(2.6, 3.8, 1.6), (8.5, 5.5, 2.2), (4.0, 7.2, 1.4)]:
        L.disc(r, (x, y, 0.02), L.mat('#2f4f3a', rough=0.15, spec=0.6))
        for k in range(3):
            a = rnd.uniform(0, 2 * PI)
            L.disc(0.35, (x + r * 0.6 * math.cos(a), y + r * 0.6 * math.sin(a), 0.04), L.mat('#69db7c', rough=0.6), seg=16)
    for i in range(14):
        L.cyl(0.04, rnd.uniform(0.8, 1.6), (rnd.uniform(1, 11), rnd.uniform(2.6, 8), 0.5), L.mat('#5c7c3a', rough=0.8), seg=6)
    L.cyl(0.3, 2.6, (9.5, 2.6, 0.3), L.mat('#6f4e37', rough=0.9), (0, PI / 2, 0.3), seg=12)
    # the mountain, a shoulder with the canteen on it, and the summit flag
    rock = L.mat('#adb5bd', rough=0.9)
    for x, y, r, h in [(16, 11, 4.5, 7), (22.5, 12, 5.5, 11), (12.5, 10, 3, 5)]:
        L.cone(r, h, (x, y, h / 2), rock, seg=24)
        L.cone(r * 0.32, h * 0.32, (x, y, h * 0.84), L.mat('#ffffff', rough=0.7), seg=24)
    SHOULDER = V((21.6, 6.2, 0))
    L.cone(3.6, 5.0, (SHOULDER.x, SHOULDER.y, 2.5), L.mat('#9aa3ad', rough=0.9), seg=24, r2=0.62)
    for i, (dx, dy, rr) in enumerate([(-2.9, -2.2, 0.8), (2.6, -2.8, 0.7), (-1.0, -3.6, 0.6), (3.4, -1.0, 0.9)]):
        L.sphere(rr, (SHOULDER.x + dx, SHOULDER.y + dy, rr * 0.5), L.mat('#868e96', rough=0.9), seg=12)
    canteen, _ = _nn_truck(loc=(SHOULDER.x, SHOULDER.y + 0.2, 5.0))
    canteen.scale = (0.62, 0.62, 0.62)
    canteen.rotation_euler = (0, 0, -0.25)
    FLAG = V((22.5, 12.0, 11.0))
    L.cyl(0.06, 2.2, (FLAG.x, FLAG.y, FLAG.z + 1.0), '#f8f9fa', seg=8)
    flag = L.empty((FLAG.x, FLAG.y, FLAG.z + 1.75))
    L.box((1.3, 0.04, 0.75), (0.68, 0, 0), L.mat('#f03e3e', rough=0.5, emit=0.3), bevel=0.02, parent=flag)
    L.wobble(flag, 0.25, 0.2, axis=2)
    for i in range(6):
        L.tree((12.5 + i * 2.2, rnd.uniform(7.5, 9.5), 0), rnd.uniform(1.6, 2.4), leaf='#2b8a3e', kind='pine')
    for x, y in ((14.2, 3.0), (24.8, 2.2), (25.6, 5.8)):
        L.tree((x, y, 0), 2.6, leaf='#2b8a3e', kind='pine')

    # ---- sums carved in stone (the real ones from the walks)
    S0 = V((-20.0, 1.4, 0))
    st0 = _mm_stone((0, 0, 0))

    def drop(t):
        if t < 0.32:
            z = 7.0 * (1 - (t / 0.32) ** 2)
        elif t < 0.5:
            z = 0.25 * math.sin(PI * (t - 0.32) / 0.18)
        else:
            z = 0.0
        return {'loc': (S0.x, S0.y, z)}
    L.bake(st0, drop, 0.0, 0.6)
    _mm_carve('7 × 8 =', st0, x=-0.45, size=0.52)
    ans = [('?', 0.0, 1.5), ('54', 1.5, 4.9), ('?', 4.9, 5.7), ('5', 5.7, 6.2), ('56', 6.2, None)]
    for body, a, b in ans:
        tx_ = _mm_carve(body, st0, x=0.95, size=0.52, color='#c92a2a' if body == '54' else (
            '#2b8a3e' if body == '56' else '#1c3d6e'))
        show(tx_, a, b)
    _mm_cross(st0, 0.95, 0.95, 1.95, 4.9)
    _mm_tick(st0, 1.75, 1.75, 6.75)
    _mm_xp((S0.x + 0.95, S0.y - 0.6, 1.3), 6.85, 4)
    for k in range(7):
        a = k * 2 * PI / 7
        puff = L.sphere(0.35, (S0.x + 1.7 * math.cos(a), S0.y + 0.6 * math.sin(a), 0.25), L.mat('#e9ecef', rough=1), seg=12)
        L.pop(puff, 0.32, 0.12, 0.35, out=0.55, out_dur=0.25)

    walks = [(-15.0, '-4 + 9 = 5', 9.6, 9.0, 10.4, -18.0, -13.8),
             (-5.5, '3/4 = 75%', 10.95, 10.4, 11.8, -8.6, -4.4),
             (5.4, '360° in a turn', 12.4, 11.8, 13.2, 3.2, 7.4),
             (15.0, 'x + 7 = 12', 13.75, 13.2, 14.5, 12.8, 17.0)]
    for x, body, t_tick, *_ in walks:
        st = _mm_stone((x, 1.4, 0))
        if x > 10:
            show(st, 0.0, 18.5)
        _mm_carve(body, st, size=0.46)
        _mm_tick(st, 1.55, 1.75, t_tick)
        _mm_xp((x + 1.0, 0.6, 1.95), t_tick + 0.05)
    # the stage test, in gold
    TP = V((19.6, 1.8, 0))
    tst = _mm_stone(TP, w=3.0, h=1.5, gold=True)
    _mm_carve('STAGE TEST', tst, z=1.25, size=0.42, color='#7a4a00')
    _mm_carve('12 / 12', tst, z=0.72, size=0.4, color='#7a4a00')
    _mm_tick(tst, 1.75, 1.9, 14.8)
    _mm_xp((TP.x + 0.9, 0.8, 2.3), 14.85, 150)
    show(tst, 0.0, 18.5)

    # ---- your milbil, who walks beside you
    def bx(t):
        if t < 9.0:
            return V((-21.75, 0.25, 0)), 0.45, False
        for _, _, _, a, b, x0, x1 in walks:
            if a <= t < b:
                return V((x0 + (x1 - x0) * H.span(t, a, b, False), -0.15, 0)), PI / 2 - 0.25, True
        if t < 15.9:
            return V((18.0, -0.15, 0)), 0.45, False
        if t < 18.5:
            return V((SH.x - 2.9, -0.4, 0)), 0.5, False
        k = H.span(t, 18.5, 20.0, False)
        return V((14.9 + 2.0 * k, -0.15, 0)), (PI / 2 - 0.25) if k < 1 else 0.55, k < 1

    SH = V((100.0, 0, 0))

    def buddy_at(t):
        p, rz, moving = bx(t)
        z = 0.07 * abs(math.sin(t * 10)) if moving else 0.0
        if 6.8 <= t < 7.3:
            z += 0.45 * math.sin(PI * (t - 6.8) / 0.5)
        if 14.85 <= t < 15.35:
            z += 0.45 * math.sin(PI * (t - 14.85) / 0.5)
        return {'loc': (p.x, p.y, p.z + z), 'rot': (0, 0, rz)}
    buddy = L.empty(name='Buddy')
    L.bake(buddy, buddy_at, 0.0, END, rot=True)
    for mood, a, b in (('happy', 0.0, 1.95), ('o', 1.95, 4.9), ('happy', 4.9, None)):
        m = L.milbil(body='#ffffff', line='#2f80ed', height=1.3, arms='up' if mood == 'o' else 'down', mood=mood,
                     parent=buddy)
        show(m, a, b)

    # ---- the shop: spend XP on new milbils (real names and prices)
    L.disc(40, (SH.x, 0, 0), L.mat('#d0ebff', rough=0.8))
    L.plane((60, 1), (SH.x, 12, 6), L.mat('#a5d8ff', rough=0.9), rot=(PI / 2, 0, 0))
    shop = [('Sprouty', 120, '#ebfbee', '#4cbb4a', None), ('Giggle', 200, '#fff0f6', '#ff6fae', None),
            ('Toothy', 320, '#edf2ff', '#7d8cff', 'chef')]
    for i, (name, cost, bc, lc, hat) in enumerate(shop):
        x = SH.x - 0.9 + i * 1.9
        L.cyl(0.66, 0.55, (x, 0.8, 0.27), L.mat('#ffd43b', rough=0.35, metal=0.3), seg=32)
        m = L.milbil(body=bc, line=lc, height=1.25, loc=(x, 0.8, 0.55), arms='up', hat=hat)
        L.pop(m, 16.1 + i * 0.2, 0.3)
        tag = L.empty((x, 0.1, 0.3))
        pl = L.pill(1.4, 0.42, (0, 0, 0), L.toon('#1c7ed6', 0.8), tag, 0.06)
        pl.rotation_euler = (PI / 2, 0, 0)
        L.text('%d XP' % cost, 0.26, (0, -0.06, 0), L.toon('#ffffff', 0.8), extrude=0.03, parent=tag)
        L.pop(tag, 16.2 + i * 0.2, 0.25)
        if i == 0:
            bought = L.text('YOURS!', 0.36, (x, 0.0, 2.55), L.toon('#ffd43b', 0.6), 'chewy', outline=L.INK,
                            outline_w=0.08)
            L.pop(bought, 17.45, 0.3, spin=0.4)
            stars_burst((x, 0.6, 1.4), 17.45, n=10, seed=7)
    H.sfx(17.45, 'levelup')
    for k in range(8):
        st = L.star_mesh(loc=(SH.x - 3.0 + k * 0.85, -0.2, 3.3 + 0.4 * math.sin(k)), m=L.toon('#ffd43b', 0.7), scale=0.2)
        L.pop(st, 16.4 + k * 0.08, 0.3, 0.2)
        L.spin(st, 0.08, axis=1)

    xp_ev = [(6.85, 4)] + [(w[2] + 0.05, 10) for w in walks] + [(12.75, 30), (14.85, 150), (17.45, -120)]

    def xp(t):
        return sum(a for te, a in xp_ev if t >= te)

    # ---- camera
    CAM_C, TGT_C = V((-18.4, -4.6, 1.6)), V((-19.05, 1.0, 1.15))

    def shot_a(t):
        k = H.span(t, 0.0, 1.9)
        return (H.lerp(V((-21.9, -4.6, 0.9)), V((-21.6, -4.0, 1.0)), k), V((-20.3, 1.2, 1.15)))

    def shot_b(t):
        k = H.span(t, 1.9, 3.8)
        return (H.lerp(V((-18.6, -3.7, 1.7)), V((-18.9, -3.4, 1.6)), k), V((-20.6, 1.0, 1.2)))

    def shot_c(t):
        return (CAM_C, TGT_C)

    def walker(off, look, i):
        def fn(t):
            p = bx(t)[0]
            return (p + V(off), p + V(look))
        return fn

    def shot_test(t):
        k = H.span(t, 14.5, 15.9)
        return (H.lerp(V((16.9, -4.6, 1.6)), V((17.2, -4.2, 1.7)), k), V((19.0, 1.0, 1.4)))

    def shot_shop(t):
        k = H.span(t, 15.9, 18.5)
        return (H.lerp(V((SH.x, -8.6, 2.6)), V((SH.x + 0.1, -7.8, 2.5)), k), V((SH.x + 0.1, 0, 1.4)))

    T_UP0, T_UP1 = 19.5, 20.4
    TRUCK_AT = V((SHOULDER.x, SHOULDER.y, 6.0))

    def shot_climb(t):
        k = H.span(t, T_UP0, T_UP1)
        cam = H.lerp(V((13.6, -4.6, 0.8)), V((13.4, -4.9, 0.7)), H.span(t, 18.5, 22.0))
        p = bx(t)[0]
        return (cam, H.lerp(p + V((0.6, 1.0, 1.0)), TRUCK_AT + V((-0.6, 0, 0.2)), k))

    CAM_E0, CAM_E1 = V((15.6, -6.6, 1.5)), V((16.2, -5.9, 1.7))
    TGT_E = V((20.2, 6.5, 6.6))

    def shot_e(t):
        return (H.lerp(CAM_E0, CAM_E1, H.span(t, 22.0, END)), TGT_E)

    H.shots((0.0, shot_a), (1.9, shot_b), (4.9, shot_c),
            (9.0, walker((1.8, -6.6, 2.0), (2.4, 1.0, 1.0), 0)),
            (10.4, walker((2.6, -5.2, 1.3), (-1.0, 1.6, 1.1), 1)),
            (11.8, walker((0.8, -7.8, 4.6), (1.8, 1.6, 0.5), 2)),
            (13.2, walker((3.6, -4.2, 0.7), (-0.2, 1.2, 1.4), 3)),
            (14.5, shot_test), (15.9, shot_shop), (18.5, shot_climb), (22.0, shot_e))

    # ---- the hook: 7 x 8 = ? ... 54. Oops!
    H.sfx(0.32, 'boom')
    H.shake(0.33, 0.5, 0.03)
    H.punch(0.33, 1.12, 0.3)
    H.slam('7 × 8 = ?', 0.35, 1.45, y=2.6, size=2.2, sound='hit', hit=False, spoken='Seven times eight?')
    H.sfx(1.5, 'tick')
    H.sfx(1.62, 'tick')
    sfx(1.95, buzz_fx)
    H.overlay(1.98, 3.8)
    H.sfx(2.2, 'sad')
    H.slam('OOPS!', 2.1, 3.78, y=2.3, size=2.6, sound='hit', spoken='Oops!')
    H.card('SECOND GO!', 3.8, 4.9, sound='drop', spoken='Second go!', sub='Every question gets two goes')

    # ---- how to play: tap in the answer, then Check
    pad, keys = _mm_keypad()
    L.pop(pad, 4.95, 0.3, 1.0, out=8.7, out_dur=0.2)
    L.caption('Tap in your answer!', 5.0, 6.8, x=-2.7, size=1.0, spoken='Tap in your answer!')
    hand = H.hand(scale=0.8)
    L.pop(hand, 5.1, 0.25, 0.8, out=7.6, out_dur=0.15)
    px, py = pad.location.x, pad.location.y

    def kxy(k):
        e = keys[k]
        return (px + e.location.x, py + e.location.y)
    taps = [(5.65, '5'), (6.15, '6'), (6.7, 'check')]
    L.key(hand, 5.1, loc=(7.6, -3.6, 1.2))
    for t_, k in taps:
        x_, y_ = kxy(k)
        L.key(hand, t_ - 0.25, loc=(x_, y_, 1.2))
        L.key(hand, t_ + 0.15, loc=(x_, y_, 1.2))
        H.tap(hand, t_, x_, y_)
        bounce(keys[k], t_, 1.0, 0.85)
    L.key(hand, 7.6, loc=(7.6, -3.6, 1.2))
    H.sfx(6.75, 'levelup')
    H.slam('SPOT ON!', 6.85, 8.0, x=-2.4, y=2.4, size=2.2, sound='boom', spoken='Spot on!')

    # ---- the four walks: XP climbs with every sum
    H.counter('XP %d', xp, 6.9, 18.45, width=3.8)
    L.caption('Park! Beach! Swamp! Mountain!', 9.1, 11.7, spoken='The park, the beach, the swamp, the mountain!')
    H.slam('+10 XP!', 9.7, 10.35, x=2.4, y=2.4, size=1.5, sound='hit', hit=False, tilt=0.12)
    H.slam('+10 XP!', 11.0, 11.75, x=2.4, y=2.7, size=1.4, sound='hit', hit=False, tilt=-0.12)
    H.slam('PERFECT!\n+30 XP', 12.5, 13.6, x=3.0, y=1.9, size=1.9, sound='boom', spoken='Perfect!')
    H.slam('+10 XP!', 13.8, 14.45, x=2.4, y=2.4, size=1.5, sound='hit', hit=False, tilt=0.1)

    # ---- the payoff: the test, and a new milbil
    H.slam('TEST PASSED!', 14.8, 15.85, y=2.5, size=2.2, sound='boom', spoken='Test passed!')
    H.flash(14.8)
    L.caption('Spend XP on new Milbils!', 15.95, 18.3, spoken='Spend X P on new Milbils!')
    H.slam('NEW FRIEND!', 17.5, 18.4, x=3.6, y=2.4, size=1.8, sound='hit', hit=False, tilt=0.1)

    # ---- the cliffhanger: up the mountain path... a canteen?
    H.hush(18.5, 22.0, drop=True)
    L.caption("Wait... what's that?", 18.6, 20.25, spoken="Wait. What's that?")
    H.sfx(19.5, 'riser', dur=0.9)
    H.slam('THE CANTEEN?!\nUP HERE?!', 20.4, 21.95, y=2.5, size=1.8, sound='scratch', hit=False,
           spoken='The canteen? Up here?')

    # ---- the challenge: the summit
    H.slam('CAN YOU REACH\nTHE SUMMIT?', 22.1, END - 0.15, y=-2.2, size=1.75, sound=None,
           spoken='Can you reach the summit?')
    h2 = H.hand(scale=0.75)
    L.pop(h2, 22.9, 0.25, 0.75, out=END - 0.2, out_dur=0.15)
    FL = FLAG + V((0.6, 0, 1.6))
    for tt in (22.9, 23.4, 24.0, 24.6, END - 0.2):
        cam = H.lerp(CAM_E0, CAM_E1, H.span(tt, 22.0, END))
        x_, y_ = hud_xy(FL, cam, TGT_E)
        if tt == 22.9:
            x_, y_ = x_ + 2.4, y_ - 0.6
        L.key(h2, tt, loc=(x_, y_, 1.2))
    for tt in (23.55, 24.35):
        cam = H.lerp(CAM_E0, CAM_E1, H.span(tt, 22.0, END))
        H.tap(h2, tt, *hud_xy(FL, cam, TGT_E))


# ================================================================== Mom Soundscape
# Story: tap Record, say "Hello!", tap the new button... and it plays
# BACKWARDS. PICK A VOICE! Tap Record, make any sound (Moo!), it's a button
# now. Squeaky! Deep! Echo! Loop it! Tap them all at once: a SOUNDSCAPE. Then
# the music stops, a new button rises - Mom - and it says "I love you" as a
# robot. What will YOU record?

def _ms_icon(kind, parent):
    wm = L.mat('#ffffff', rough=0.4, emit=0.35)
    if kind == 'heart':
        M._heart((0, -0.25, 0.25), parent, wm, 0.75)
    elif kind == 'note':
        M._note((-0.1, -0.25, 0.05), parent, wm, 0.8)
    elif kind == 'star':
        L.star_mesh(5, 0.38, 0.17, 0.15, (0, -0.25, 0.25), wm, parent=parent)
    elif kind == 'ball':
        L.sphere(0.28, (0, -0.3, 0.25), wm, parent, seg=20)
    elif kind == 'smile':
        L.cyl(0.32, 0.08, (0, -0.25, 0.25), wm, rot=(PI / 2, 0, 0), parent=parent)
        ink = L.mat(L.INK, rough=0.4)
        for sx in (-1, 1):
            L.sphere(0.045, (sx * 0.11, -0.3, 0.33), ink, parent, seg=10)
        L.tube([(-math.cos(a) * 0.15, -0.3, 0.2 - math.sin(a) * 0.08) for a in
                [PI * (0.15 + 0.7 * i / 6) for i in range(7)]], 0.025, ink, parent)
    elif kind == 'robot':
        L.box((0.62, 0.12, 0.5), (0, -0.25, 0.22), wm, bevel=0.08, parent=parent)
        for sx in (-1, 1):
            L.sphere(0.07, (sx * 0.14, -0.33, 0.27), L.glow('#74c0fc', 3), parent, seg=10)
        L.box((0.3, 0.05, 0.05), (0, -0.33, 0.08), L.mat(L.INK), bevel=0.01, parent=parent)
        L.cyl(0.025, 0.18, (0, -0.25, 0.56), wm, parent=parent, seg=8)
        L.sphere(0.06, (0, -0.25, 0.66), L.glow('#ff6b6b', 3), parent, seg=10)
    elif kind == 'cow':
        ink = L.mat(L.INK, rough=0.4)
        L.sphere(1, (0, -0.25, 0.25), wm, parent, seg=20, scale=(0.27, 0.1, 0.3))
        L.sphere(1, (-0.12, -0.33, 0.38), ink, parent, seg=12, scale=(0.1, 0.03, 0.08))
        L.sphere(1, (0, -0.34, 0.06), L.mat('#ffa8c5', rough=0.4), parent, seg=16, scale=(0.24, 0.07, 0.13))
        for sx in (-1, 1):
            L.sphere(0.035, (sx * 0.08, -0.41, 0.07), ink, parent, seg=8)
            L.sphere(0.04, (sx * 0.11, -0.35, 0.28), ink, parent, seg=8)
            L.sphere(1, (sx * 0.36, -0.25, 0.4), wm, parent, seg=12, scale=(0.14, 0.05, 0.07))
            L.cone(0.05, 0.14, (sx * 0.17, -0.25, 0.6), L.mat('#ffe8a3', rough=0.4), rot=(0, sx * 0.35, 0),
                   parent=parent, seg=8)


def _ms_button(loc, label, color, icon):
    """One of your sound buttons: colour, picture, name, and the fill that
    sweeps left to right while it plays. Returns (root, fill)."""
    b = L.empty(loc, name='SoundButton')
    p = L.pill(2.3, 1.55, (0, 0, 0), L.mat(color, rough=0.35, emit=0.2), b, 0.4, 0.42)
    p.rotation_euler = (PI / 2, 0, 0)
    p2 = L.pill(2.46, 1.71, (0, 0.14, -0.06), L.mat(L.mix_hex(color, '#000000', 0.35), rough=0.5), b, 0.35, 0.48)
    p2.rotation_euler = (PI / 2, 0, 0)
    anchor = L.empty((-1.08, -0.215, 0), b, name='FillAnchor')
    fp = L.pill(2.16, 1.42, (1.08, 0, 0), L.mat(L.mix_hex(color, '#ffffff', 0.38), rough=0.4, emit=0.25), anchor,
                0.01, 0.36)
    fp.rotation_euler = (PI / 2, 0, 0)
    anchor.scale = (0.0001, 1, 1)
    L.key(anchor, 0.0, scale=(0.0001, 1, 1))
    _ms_icon(icon, b)
    L.text(label, 0.36, (0, -0.25, -0.48), L.toon('#ffffff', 0.75), extrude=0.04, parent=b, max_w=1.9,
           outline=L.INK, outline_w=0.05)
    return b, anchor


def _ms_play(btn, fill, t, dur, loop=0):
    """Tap: the button bounces and fills up from left to right while it plays."""
    bounce(btn, t, 1.0)
    for k in range(loop + 1):
        a = t + k * dur
        L.key(fill, a, scale=(0.0001, 1, 1))
        L.key(fill, a + dur - 1 / L.FPS, scale=(1.0, 1, 1))
        L.key(fill, a + dur, scale=(0.0001, 1, 1))
    L.set_interp(fill, 'LINEAR', 'scale')


@ad('mom-soundscape', title='Mom Soundscape', url='mom-soundscape/', icon='mom-soundscape', tint='#e64980',
    tint2='#f783ac', seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook='Squeaky? Deep? Robot? BACKWARDS?',
    end_voice="Play Mom Soundscape now. It's free!",
    music=dict(bpm=100, root=60, seed=11, lead='sine', swing=0.1),
    bloom=dict(threshold=0.9, strength=0.6, size=0.65), poster=17.4)
def mom_story():
    L.sky('#f783ac', '#fff0f6', ambient='#ffe3ec')
    L.sun((0.75, 0.2, 0.4), energy=3.0)
    L.plane((300, 300), (0, 0, 0), L.mat('#fcc2d7', rough=0.6))

    # ---- the big red Record button, with a microphone on it
    rb = L.empty((0, 0, 2.35), name='Record')
    L.cyl(1.75, 0.4, (0, 0.15, 0), L.mat('#a61e4d', rough=0.4), (PI / 2, 0, 0), rb, seg=48)
    L.torus(1.75, 0.1, (0, -0.05, 0), L.mat('#ffffff', rough=0.3, emit=0.2), (PI / 2, 0, 0), rb)
    cap = L.empty((0, 0, 0), rb)
    L.sphere(1, (0, 0, 0), L.mat('#f03e3e', rough=0.25, emit=0.25), cap, seg=48, scale=(1.5, 0.4, 1.5))
    wm = L.mat('#ffffff', rough=0.4, emit=0.3)
    L.box((0.5, 0.2, 0.95), (0, -0.42, 0.25), wm, bevel=0.24, parent=cap)
    L.tube([(0.42 * math.cos(a), -0.42, 0.05 + 0.42 * math.sin(a)) for a in
            [PI * (1.0 + i / 12) for i in range(13)]], 0.06, wm, cap)
    L.box((0.1, 0.1, 0.32), (0, -0.42, -0.5), wm, bevel=0.03, parent=cap)
    L.box((0.5, 0.1, 0.1), (0, -0.42, -0.68), wm, bevel=0.04, parent=cap)
    L.text('Record', 0.5, (0, -0.2, -2.35), L.toon('#a61e4d', 0.7), extrude=0.06, parent=rb)
    REC = V((0, -0.5, 2.35))
    rec_windows = [(0.4, 1.25), (5.4, 7.05), (23.6, END)]
    rec_taps = [0.35, 5.35, 23.55, 24.35]
    for t_ in rec_taps:
        L.key(cap, t_ - 0.05, loc=(0, 0, 0))
        L.key(cap, t_ + 0.08, loc=(0, 0.25, 0))
        L.key(cap, t_ + 0.28, loc=(0, 0, 0))
    rings = [L.torus(1.9, 0.07, (0, -0.1, 2.35), L.glow('#f06595', 2.5), (PI / 2, 0, 0)) for _ in range(3)]
    for a, b in rec_windows:
        tt, k = a, 0
        while tt < b - 0.2:
            ring_pulse(rings[k % 3], tt, 0.8, 0.6, base=1.9)
            tt += 0.3
            k += 1

    def recording(t):
        return any(a <= t < b for a, b in rec_windows)
    for side in (-1, 1):
        for j in range(4):
            bar = L.empty((side * (2.5 + j * 0.55), 0, 1.2))
            L.box((0.34, 0.34, 1.0), (0, 0, 0.5), L.mat(['#ff8787', '#ffa94d', '#ffd43b', '#69db7c'][j], rough=0.4,
                                                          emit=0.3), bevel=0.08, parent=bar)
            L.bake(bar, lambda t, j=j, side=side: {'scale': (1, 1, 0.25 + (abs(math.sin(t * (7 + 1.7 * j) + j * 1.7 + side)) * (2.4 - j * 0.45) if recording(t) else 0.0))},
                   0.0, END, scale=True)
    for a, b in rec_windows[:2]:  # the challenge shot is too low to fit the label
        lbl = L.text('Recording...', 0.5, (0, -0.5, 4.3), L.toon('#ffffff', 0.6), outline='#a61e4d', outline_w=0.08)
        show(lbl, a, b)

    # ---- the board of sound buttons
    G = V((14.0, 0, 0))
    L.plane((60, 1), (G.x, 1.6, 4), L.mat('#ffdeeb', rough=0.8), rot=(PI / 2, 0, 0))
    back = L.pill(9.0, 6.2, (G.x, 0.55, 2.85), L.mat('#fff0f6', rough=0.6, emit=0.15), None, 0.3, 0.6)
    back.rotation_euler = (PI / 2, 0, 0)
    COLS = (-2.7, 0.0, 2.7)
    ROWS = (4.7, 2.85, 1.0)
    pads = [('Hello!', '#ff4f8b', 'heart', 1.3), ('Moo', '#ff9f1c', 'cow', 7.2), ('Squeaky', '#ffd23f', 'star', 9.05),
            ('Deep', '#3a86ff', 'ball', 10.45), ('Echo', '#17b8a6', 'note', 11.85), ('Giggle', '#2fbf71', 'smile', 13.15),
            ('Woof', '#8a47e6', 'heart', 13.3), ('La la', '#ff5a4e', 'note', 13.45), ('Mom', '#3d3a4b', 'robot', 19.3)]
    btn, fill, CTR = [], [], []
    for i, (label, col, icon, tp) in enumerate(pads):
        c = V((G.x + COLS[i % 3], 0, ROWS[i // 3]))
        b, f = _ms_button(c, label, col, icon)
        L.pop(b, tp, 0.35, spin=0.5 if i == 8 else 0.0)
        H.sfx(tp, 'pop', vol=0.3)
        L.wobble(b, 0.04, 0.15, axis=1, phase=i)
        btn.append(b)
        fill.append(f)
        CTR.append(c + V((0, -0.3, 0.3)))
    for i in range(7):
        ring = L.torus(1.25, 0.04, (0, 0, 0), L.glow('#ffffff', 2.0), (PI / 2, 0, 0))
        ring.location = CTR[i] + V((0, -0.1, -0.2))
        ring_pulse(ring, 15.57 + i * 0.18, 0.5, 0.5, base=1.25)

    # ---- camera
    def rec_cam(t0, t1, near=False):
        def fn(t):
            k = H.span(t, t0, t1)
            a = V((0.9, -9.2, 2.7)) if not near else V((0.6, -8.6, 2.6))
            return (H.lerp(a, a + V((-0.3, 0.6, -0.1)), k), V((0, 0, 2.3)))
        return fn

    def close(i, t0, t1):
        def fn(t):
            k = H.span(t, t0, t1)
            c = CTR[i]
            return (c + V((0.9 - 0.2 * k, -5.4 + 0.3 * k, 0.6)), c + V((0.25, 0, 0)))
        return fn

    CAM_W, TGT_W = V((G.x, -11.8, 3.0)), V((G.x, 0, 2.8))

    def wide(t0, t1):
        def fn(t):
            k = H.span(t, t0, t1)
            return (H.lerp(CAM_W, CAM_W + V((0.3, 0.6, 0.0)), k), TGT_W)
        return fn

    H.shots((0.0, rec_cam(0.0, 1.25, True)), (1.25, close(0, 1.25, 3.8)), (4.9, rec_cam(4.9, 7.1)),
            (7.1, close(1, 7.1, 9.0)), (9.0, close(2, 9.0, 10.4)), (10.4, close(3, 10.4, 11.8)),
            (11.8, close(4, 11.8, 13.1)), (13.1, wide(13.1, 18.5)), (18.5, wide(18.5, 19.25)),
            (19.25, close(8, 19.25, 22.0)),
            (22.0, lambda t: (H.lerp(V((0.9, -10.8, 1.7)), V((0.6, -9.8, 1.7)), H.span(t, 22.0, END)), V((0, 0, 1.3)))))

    def tap_on(h, t, i, cam_fn):
        cam, tgt = cam_fn(t)
        x_, y_ = hud_xy(CTR[i], cam, tgt)
        H.tap(h, t, x_, y_)
        return x_, y_

    def hand_path(h, pts, cam_fns):
        """pts: [(t, button index or 'rec', dx, dy)]"""
        for (t, i, dx, dy), cf in zip(pts, cam_fns):
            cam, tgt = cf(t)
            P = REC if i == 'rec' else CTR[i]
            x_, y_ = hud_xy(P, cam, tgt)
            L.key(h, t, loc=(x_ + dx, y_ + dy, 1.2))

    # ---- the hook: record "Hello!"... and it comes out backwards
    r1 = rec_cam(0.0, 1.25, True)
    c0 = close(0, 1.25, 3.8)
    h1 = H.hand(scale=0.8)
    L.pop(h1, 0.0, 0.2, 0.8, out=2.3, out_dur=0.15)
    hand_path(h1, [(0.0, 'rec', 2.0, -1.2), (0.25, 'rec', 0, 0), (0.6, 'rec', 0.5, -0.5), (1.24, 'rec', 0.5, -0.5),
                   (1.25, 0, 1.5, -1.0), (1.55, 0, 0, 0), (1.9, 0, 0, 0), (2.3, 0, 1.0, -0.8)],
              [r1, r1, r1, r1, c0, c0, c0, c0])
    cam, tgt = r1(0.35)
    H.tap(h1, 0.35, *hud_xy(REC, cam, tgt))
    tap_on(h1, 1.7, 0, c0)
    H.say(0.55, 'Hello!')
    vsay(1.72, 'Hello!', 'backwards', vol=1.3)
    _ms_play(btn[0], fill[0], 1.72, 0.7)
    H.slam('OLLEH?!', 1.95, 2.75, y=2.6, size=2.4, sound=None, tilt=0.08)
    H.overlay(2.78, 3.8, color='#7048e8', alpha=0.35)
    H.sfx(2.8, 'scratch')
    H.sfx(2.95, 'sad')
    H.slam("IT'S\nBACKWARDS!", 2.82, 3.78, y=0.5, size=2.0, sound='hit', spoken='Backwards!')
    H.card('PICK A VOICE!', 3.8, 4.9, sound='drop', spoken='Pick a voice!',
           sub='Squeaky, Deep, Robot, Echo, Backwards')

    # ---- how to play: tap Record, make a sound, it's a button
    r2 = rec_cam(4.9, 7.1)
    c1 = close(1, 7.1, 9.0)
    L.caption('Tap Record. Make any sound!', 4.95, 7.0, spoken='Tap record. Make a sound!')
    h2 = H.hand(scale=0.8)
    L.pop(h2, 4.95, 0.2, 0.8, out=5.85, out_dur=0.15)
    hand_path(h2, [(4.95, 'rec', 2.4, -1.4), (5.2, 'rec', 0, 0), (5.5, 'rec', 0, 0), (5.95, 'rec', 1.2, 0.6)], [r2] * 4)
    cam, tgt = r2(5.35)
    H.tap(h2, 5.35, *hud_xy(REC, cam, tgt))
    vsay(6.6, 'Moooo!', 'normal', vol=1.2)
    L.caption("It's a button now!", 7.25, 8.95, y=3.3, spoken="It's a button now!")
    h2b = H.hand(scale=0.8)
    L.pop(h2b, 8.0, 0.15, 0.8, out=8.9, out_dur=0.15)
    hand_path(h2b, [(8.0, 1, 1.6, -1.0), (8.3, 1, 0, 0), (8.6, 1, 0, 0), (8.9, 1, 0.6, -0.5)], [c1] * 4)
    tap_on(h2b, 8.45, 1, c1)
    vsay(8.47, 'Moooo!', 'normal', vol=1.2)
    _ms_play(btn[1], fill[1], 8.47, 0.8)

    # ---- the voices
    H.counter('SOUNDS %d', lambda t: sum(1 for p in pads if t >= p[3]), 9.0, 18.45, width=4.6)
    demos = [(2, 9.3, 'squeaky', 'SQUEAKY!', 0.55, (-3.4, 2.5)), (3, 10.7, 'deep', 'DEEP!', 1.2, (3.6, 2.4)),
             (4, 12.1, 'echo', 'ECHO!', 1.6, (-3.6, 2.4))]
    for i, t_, voice, word, dur, (sx, sy) in demos:
        cf = close(i, t_ - 0.3, t_ + 1.1)
        h = H.hand(scale=0.8)
        L.pop(h, t_ - 0.25, 0.15, 0.8, out=t_ + 0.85, out_dur=0.12)
        hand_path(h, [(t_ - 0.25, i, 1.6, -1.0), (t_ - 0.06, i, 0, 0), (t_ + 0.2, i, 0, 0), (t_ + 0.85, i, 0.8, -0.6)],
                  [cf] * 4)
        tap_on(h, t_, i, cf)
        vsay(t_ + 0.02, 'Hello!', voice, vol=1.3)
        _ms_play(btn[i], fill[i], t_ + 0.02, dur)
        H.slam(word, t_ + 0.05, t_ + 0.95, x=sx, y=sy, size=2.1, sound=None, tilt=0.1 if sx < 0 else -0.1)
    # La la la, round and round
    wd = wide(13.1, 18.5)
    h3 = H.hand(scale=0.8)
    L.pop(h3, 13.5, 0.15, 0.8, out=16.95, out_dur=0.15)
    hand_path(h3, [(13.5, 7, 1.4, -1.0), (13.68, 7, 0, 0), (14.3, 7, 0.4, -0.4), (14.85, 0, 0, 0)], [wd] * 4)
    tap_on(h3, 13.75, 7, wd)
    for k in range(4):
        vsay(13.77 + k * 1.05, 'La la la!', 'normal', vol=0.9 if k == 0 else 0.5)
    _ms_play(btn[7], fill[7], 13.77, 1.05, loop=3)
    H.slam('LOOP IT!', 13.85, 14.5, x=-3.8, y=2.5, size=1.9, sound='hit', hit=False, tilt=0.1)

    # ---- the payoff: tap them all at once
    L.caption('Tap them all at once!', 14.55, 16.3, spoken='Tap them all, at once!')
    order = [0, 1, 2, 3, 4, 5, 6]
    lines = [('Hello!', 'backwards'), ('Moooo!', 'normal'), ('Hello!', 'squeaky'), ('Hello!', 'deep'),
             ('Hello!', 'echo'), ('Hee hee hee!', 'squeaky'), ('Woof woof!', 'normal')]
    t_ = 15.55
    for i, (line, voice) in zip(order, lines):
        cam, tgt = wd(t_)
        x_, y_ = hud_xy(CTR[i], cam, tgt)
        L.key(h3, t_ - 0.08, loc=(x_, y_, 1.2))
        L.key(h3, t_ + 0.06, loc=(x_, y_, 1.2))
        H.tap(h3, t_, x_, y_)
        vsay(t_ + 0.02, line, voice, vol=0.6, pan=(i % 3 - 1) * 0.4)
        _ms_play(btn[i], fill[i], t_ + 0.02, 0.9)
        t_ += 0.18
    L.key(h3, 16.9, loc=(7.0, -3.5, 1.2))
    H.slam('SOUNDSCAPE!', 16.95, 18.4, y=-2.6, size=2.4, sound='boom', spoken='Soundscape!')
    H.flash(16.95, '#ffdeeb')
    H.punch(16.95, 1.1, 0.4)
    for i in range(8):
        n = M._note((0, 0, 0), None, L.glow(['#ffd43b', '#ffffff', '#ff8787'][i % 3], 2.0), 0.7)
        c = CTR[i]
        L.bake(n, lambda t, c=c, i=i: {'loc': (c.x + 0.9 + 0.3 * math.sin((t - 15) * 3 + i), -0.8,
                                                 c.z + 0.6 + max(0, t - 15.55 - i * 0.18) * 1.0)}, 15.4, 18.5)
        L.pop(n, 15.6 + i * 0.18, 0.25, 0.7, out=18.2, out_dur=0.2)

    # ---- the cliffhanger: the music stops, and a new button rises
    H.hush(18.5, 22.0, drop=True)
    L.caption("Wait... what's that?", 18.6, 19.95, spoken="Wait. What's that?")
    H.sfx(19.3, 'sparkle')
    c8 = close(8, 19.25, 22.0)
    h4 = H.hand(scale=0.8)
    L.pop(h4, 19.6, 0.2, 0.8, out=21.0, out_dur=0.15)
    hand_path(h4, [(19.6, 8, 1.6, -1.2), (19.9, 8, 0, 0), (20.3, 8, 0, 0), (20.95, 8, 0.9, -0.7)], [c8] * 4)
    tap_on(h4, 20.0, 8, c8)
    vsay(20.02, 'I love you!', 'robot', vol=1.3)
    _ms_play(btn[8], fill[8], 20.02, 1.2)
    H.slam('ROBOT MOM?!', 20.45, 21.95, y=2.6, size=2.2, sound='scratch', hit=False)
    H.say(21.3, 'Robot Mom?!')

    # ---- the challenge
    def r3(t):
        return (H.lerp(V((0.9, -10.8, 1.7)), V((0.6, -9.8, 1.7)), H.span(t, 22.0, END)), V((0, 0, 1.3)))
    H.slam('WHAT WILL YOU\nRECORD?', 22.14, END - 0.15, y=-2.6, size=1.7, sound=None, spoken='What will you record?')
    h5 = H.hand(scale=0.75)
    L.pop(h5, 22.9, 0.25, 0.75, out=END - 0.2, out_dur=0.15)
    hand_path(h5, [(22.9, 'rec', 2.4, 0.3), (23.4, 'rec', 0, 0), (24.0, 'rec', 0.5, -0.3), (24.25, 'rec', 0, 0),
                   (END - 0.2, 'rec', 0.3, -0.2)], [r3] * 5)
    for tt in (23.55, 24.35):
        cam, tgt = r3(tt)
        H.tap(h5, tt, *hud_xy(REC, cam, tgt))


# ================================================================== Roulette Wheel
# The game is a European wheel to spin and watch: tap SPIN, the ball races,
# drops, bounces from pocket to pocket and lands; it tells you the number and
# colour and keeps your last spins (no bets, no chips, no money). Story: the
# ball drops into the one green pocket... and hops out. SO CLOSE! SPIN AGAIN:
# tap SPIN, red 7, red 19, black 24... one more spin, only one pocket is
# green... the music stops, the ball hops, pocket by pocket... THE GREEN ZERO!
# Can you spin a zero?

RO = M.ORDER
RO_N = len(RO)


def _phi(i):
    """A pocket's angle on the spinner (in its own frame)."""
    return 2 * PI * (i + 0.5) / RO_N


def _ro_chip(n, parent, x, y, r=0.36):
    e = L.empty((x, y, 0.2), parent, name='Chip')
    L.cyl(r, 0.1, (0, 0, 0), L.toon(M._num_col(n), 0.8), parent=e, seg=32)
    L.torus(r * 0.82, 0.025, (0, 0, 0.06), L.toon('#ffffff', 0.8), parent=e, seg=32)
    L.cyl(r + 0.07, 0.08, (0.03, -0.05, -0.05), L.toon(L.INK, 1.0), parent=e, seg=32)
    L.text(str(n), r * 0.95, (0, 0, 0.1), L.toon('#ffffff', 0.7), 'chewy', extrude=0.06, rot=(0, 0, 0), parent=e)
    return e


def _ro_spin_button(t0, t1):
    """The game's gold SPIN button, on the HUD at the bottom right."""
    e = hpanel(4.2, 1.35, 4.7, -3.0, '#e8b84a', r=0.67)
    L.pill(3.9, 0.5, (0, 0.28, 0.06), L.toon('#ffe08a', 1.0), e, 0.05, 0.25)
    L.text('SPIN', 0.85, (0, -0.02, 0.15), L.toon('#2a1d05', 0.8), 'chewy', extrude=0.06, rot=(0, 0, 0), parent=e)
    L.hud_obj(e)
    L.pop(e, t0, 0.3, 1.0, out=t1 - 0.2, out_dur=0.2)
    return e, V((4.7, -3.0))


@ad('roulette', title='Roulette Wheel', url='roulette/', tint='#087f5b', tint2='#20c997',
    seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook='37 pockets. Only ONE is green.',
    end_voice="Play Roulette Wheel now. It's free!",
    end_prop=M._roulette_prop,
    music=dict(bpm=132, root=58, seed=12, lead='saw'),
    bloom=dict(threshold=0.9, strength=0.6, size=0.65), poster=20.9)
def roulette_story():
    L.sky('#2b1b4f', '#5f3dc4', ambient='#b197fc', strength=0.9)
    L.sun((0.7, 0.2, 0.5), energy=3.0, color='#fff4e0')
    L.lamp((0, -3, 7), 900, '#fff3bf', 2.5)
    W = V((0, 0, 0))
    L.box((12, 12, 0.5), (0, 0, -0.25), L.mat('#0b7a4b', rough=0.85), bevel=0.15)
    L.box((12.7, 12.7, 0.4), (0, 0, -0.35), L.mat('#6b3a1e', rough=0.5), bevel=0.2)
    L.disc(80, (0, 0, -0.6), L.mat('#2b1b4f', rough=0.8))
    wroot, sp = M._wheel(W)

    # ---- the spins: (launch, drop, land, [(time, pocket as a float)])
    def idx(n):
        return RO.index(n)
    spins = [(-2.0, 0.95, [(0.95, 5.0), (1.2, 3.0), (1.45, 2.0), (1.72, 0.0), (2.02, 0.0), (2.25, 1.0)]),
             (5.35, 7.3, [(7.3, 35.0), (7.6, 33.0), (7.88, 32.0), (8.15, 31.0)])]
    for n, l_ in ((19, 9.6), (24, 10.7), (3, 11.8), (26, 12.9)):
        p = idx(n)
        spins.append((l_ - 0.85, l_ - 0.6, [(l_ - 0.6, p + 3.0), (l_ - 0.35, p + 1.4), (l_ - 0.15, p + 0.6), (l_, p)]))
    spins.append((15.05, 17.4, [(17.4, 8.0), (17.85, 6.0), (18.3, 5.0), (18.78, 4.0), (19.22, 3.0), (19.62, 2.0),
                                (19.98, 1.0), (20.4, 0.0)]))
    LANDS = [(sp_[2][-1][0], RO[int(round(sp_[2][-1][1])) % RO_N]) for sp_ in spins]

    # the wheel's angle: it idles, and each spin gives it a push
    dt = 1.0 / 240
    grid = np.arange(-3.0, 27.0, dt)
    w = np.full_like(grid, 0.2)
    for k, (s_, _, _) in enumerate(spins):
        amp, tau = (0.35, 1.5) if 2 <= k <= 5 else (1.2, 2.0)
        w += np.where(grid >= s_, amp * np.exp(-(grid - s_) / tau), 0.0)
    A_arr = np.cumsum(w) * dt

    def A(t):
        return float(np.interp(t, grid, A_arr))
    L.bake(sp, lambda t: {'rot': (0, 0, A(t))}, 0.0, END, rot=True)

    def ball(t):
        """(position, angle) of the ball."""
        cur = None
        for k, (s_, d_, hops) in enumerate(spins):
            if t >= s_:
                cur = k
        s_, d_, hops = spins[cur]
        land = hops[-1][0]
        if t < d_:
            # racing round the track the other way, slowing down
            u = d_ - t
            th = A(d_) + _phi(hops[0][1]) + 6.0 * u + 1.6 * u * u
            r, z = 3.12, 0.69
        elif t >= land:
            th = A(t) + _phi(hops[-1][1])
            r, z = 2.05, 0.75
        else:
            for (ta, pa), (tb, pb) in zip(hops, hops[1:]):
                if ta <= t < tb:
                    break
            u = (t - ta) / (tb - ta)
            pf = pa + (pb - pa) * H.ease(u)
            th = A(t) + _phi(pf)
            first = ta == hops[0][0]
            r = 3.12 + (2.05 - 3.12) * H.ease(u) if first else 2.05
            hop = (0.35 if first else 0.22 * min(1.0, abs(pb - pa))) * math.sin(PI * u)
            z = (0.69 + 0.06 * u if first else 0.75) + hop
        pos = V((W.x + r * math.cos(th), W.y + r * math.sin(th), z))
        if cur > 0 and t < s_ + 0.3:
            # the launch: out of the last pocket and up onto the track
            q = H.ease((t - s_) / min(0.3, d_ - s_)) if t < d_ else 1.0
            thr = A(t) + _phi(spins[cur - 1][2][-1][1])
            rest = V((W.x + 2.05 * math.cos(thr), W.y + 2.05 * math.sin(thr), 0.75))
            pos = H.lerp(rest, pos, q) + V((0, 0, 0.45 * math.sin(PI * q)))
        return pos, th
    b = L.sphere(0.13, (0, 0, 0), L.mat('#f8f9fa', rough=0.15, emit=0.15), seg=20)
    L.bake(b, lambda t: {'loc': ball(t)[0]}, 0.0, END)
    for s_, d_, hops in spins:
        for (ta, _), (tb, _) in zip(hops, hops[1:]):
            H.sfx(tb, 'tick', vol=0.3)
        if s_ > 0:
            H.sfx(s_, 'whoosh', vol=0.2, dur=0.5)

    # the green pocket glows when the ball sits in it
    def pocket_glow(i, t0, t1, color='#51cf66'):
        g = L.empty((0, 0, 0.12), sp)
        a = _phi(i)
        L.box((0.8, 0.3, 0.03), (2.03 * math.cos(a), 2.03 * math.sin(a), -0.02), L.glow(color, 3.5), bevel=0.0,
              rot=(0, 0, a), parent=g)
        L.box((0.42, 0.42, 0.02), (2.73 * math.cos(a), 2.73 * math.sin(a), -0.065), L.glow(color, 2.2), bevel=0.0,
              rot=(0, 0, a), parent=g)
        show(g, t0, t1)
    pocket_glow(0, 1.74, 2.12)
    pocket_glow(0, 20.4, None)
    halo = L.torus(3.75, 0.08, (0, 0, 0.6), L.glow('#51cf66', 4.0))
    L.pop(halo, 20.4, 0.4, 3.75)
    a0 = A(20.45) + _phi(0)
    Z0 = V((W.x + 2.3 * math.cos(a0), W.y + 2.3 * math.sin(a0), 1.0))
    stars_burst(Z0, 20.45, n=16, colors=('#51cf66', '#ffd43b', '#ffffff', '#8ce99a'), spread=2.2,
                size=0.18, seed=5, life=1.5)
    stars_burst(Z0, 21.0, n=10, colors=('#51cf66', '#ffd43b'), spread=1.8, size=0.15, seed=6, life=1.2)

    # ---- the last spins, newest first, along the top (as in the game)
    rail = L.empty((0, 0, 0.1), L.Ctx.hud, name='Rail')
    shown = [(t_, n) for t_, n in LANDS if t_ < 14.0]
    for j, (tj, n) in enumerate(shown):
        later = [t_ for t_, _ in shown if t_ > tj]
        c = _ro_chip(n, rail, 0.9, 3.55)
        L.key(c, 0.0, loc=(0.9, 3.55, 0.2))
        for s, tm in enumerate(later):
            L.key(c, tm, loc=(0.9 + s * 0.82, 3.55, 0.2))
            L.key(c, tm + 0.2, loc=(0.9 + (s + 1) * 0.82, 3.55, 0.2))
        if tj > 8.3:
            L.pop(c, tj, 0.25, 1.0)
    L.text('LAST SPINS', 0.36, (0.3, 3.55, 0.3), L.toon('#ffd43b', 0.6), 'chewy', extrude=0.08, rot=(0, 0, 0),
           parent=rail, outline=L.INK, outline_w=0.08, align='RIGHT')
    L.hud_obj(rail)
    show(rail, 8.25, 14.45)

    def stats(t):
        got = [n for t_, n in LANDS if t >= t_]
        red = sum(1 for n in got if n in M.REDS)
        zero = sum(1 for n in got if n == 0)
        return (red, len(got) - red - zero, zero)
    H.counter('RED %d  BLACK %d  ZERO %d', stats, 8.25, 14.45, x=-4.2, y=-3.65, width=7.0, plate='#087f5b', size=0.7)

    # ---- camera
    def over(cam, tgt):
        return lambda t: (V(cam), V(tgt))

    def corot(i, t0, t1, rad=(5.4, 4.8), h=(3.3, 3.0), off=0.0, look=2.2):
        """Ride round with the wheel, so pocket i stays still on screen."""
        def fn(t):
            k = H.span(t, t0, t1)
            a = A(t) + _phi(i) + off
            d = V((math.cos(a), math.sin(a), 0))
            rr, hh = H.lerp(rad[0], rad[1], k), H.lerp(h[0], h[1], k)
            return (W + d * rr + V((0, 0, hh)), W + d * look + V((0, 0, 0.55)))
        return fn
    CAM_O, TGT_O = V((0.0, -7.0, 9.0)), V((0.0, 0.3, 0.0))
    shot_list = [(0.0, lambda t: (H.lerp(V((0.0, -6.6, 5.6)), V((0.0, -6.0, 5.2)), H.span(t, 0, 1.0)), V((0, 0.2, 0.4)))),
                 (1.0, corot(0.5, 1.0, 3.8, off=0.0)),
                 (4.9, over(CAM_O, TGT_O)),
                 (7.55, corot(31, 7.55, 9.0, off=0.1))]
    for (s_, d_, hops), (rad, h, off) in zip(spins[2:6], [((5.0, 4.6), (3.0, 2.8), 0.25),
                                                           ((4.6, 4.3), (2.2, 2.1), -0.3),
                                                           ((5.8, 5.4), (4.4, 4.0), 0.35),
                                                           ((4.4, 4.2), (2.0, 1.9), -0.2)]):
        p = hops[-1][1]
        shot_list.append((d_ - 0.25, corot(p, d_ - 0.25, hops[-1][0] + 0.5, rad, h, off)))
    shot_list += [(13.45, lambda t: (V((0.0, -6.8, 8.6)) + V((0.6 * (t - 13.45), 0, 0)), V((0, 0.4, 0)))),
                  (14.5, H.orbit((0, 0, 0), 7.8, 5.2, -PI / 2 - 0.55, -PI / 2 + 0.4, 14.5, 16.6, look_z=0.3)),
                  (16.6, H.dolly((-5.6, -3.9, 2.3), (-5.0, -4.3, 2.1), (0, 0, 0.4), (0, 0, 0.4), 16.6, 18.5)),
                  (18.5, corot(0.0, 18.5, 20.45, rad=(5.2, 4.3), h=(3.2, 2.7), off=0.12)),
                  (20.45, corot(0.0, 20.45, 22.0, rad=(4.9, 4.7), h=(4.4, 4.2), off=0.0, look=1.5)),
                  (22.0, lambda t: (H.lerp(CAM_O, CAM_O + V((0, 0.5, -0.4)), H.span(t, 22.0, END)), TGT_O))]
    H.shots(*shot_list)

    # ---- the hook: into the green pocket... and out again
    H.sfx(0.0, 'riser', dur=0.95)
    H.slam('WHERE WILL\nIT LAND?', 0.4, 1.6, y=2.4, size=2.0, sound='hit', hit=False, spoken='Where will it land?')
    H.sfx(1.74, 'ding')
    H.sfx(2.25, 'scratch')
    H.overlay(2.3, 3.8)
    H.sfx(2.45, 'sad')
    H.slam('SO CLOSE!', 2.35, 3.78, y=2.2, size=2.4, sound='hit', spoken='So close!')
    H.card('SPIN AGAIN!', 3.8, 4.9, sound='drop', spoken='Spin again!')

    # ---- how to play: tap SPIN, watch it bounce
    _, SB = _ro_spin_button(4.95, 8.0)
    L.caption('Tap SPIN!', 4.95, 6.45, x=-3.4, spoken='Tap spin!')
    L.caption('Watch the ball bounce!', 6.6, 8.1, x=-2.8, size=1.0, spoken='Watch the ball bounce!')
    hand = H.hand(scale=0.8)
    L.pop(hand, 5.0, 0.2, 0.8, out=6.4, out_dur=0.15)
    L.key(hand, 5.0, loc=(SB.x + 2.0, SB.y + 1.4, 1.2))
    L.key(hand, 5.2, loc=(SB.x + 0.2, SB.y + 0.1, 1.2))
    L.key(hand, 6.3, loc=(SB.x + 0.8, SB.y - 0.5, 1.2))
    H.tap(hand, 5.3, SB.x + 0.2, SB.y + 0.1)

    # ---- the spins climb: every result named, the last spins along the top
    words = {7: 'RED 7!', 19: 'RED 19!', 24: 'BLACK 24!', 3: 'RED 3!', 26: 'BLACK 26!'}
    said = {7: 'Red seven!', 19: 'Red nineteen!', 24: 'Black twenty four!', 3: 'Red three!', 26: 'Black twenty six!'}
    for j, (t_, n) in enumerate(LANDS[1:6]):
        x = (-2.6, 2.6)[j % 2]
        H.slam(words[n], t_ + 0.05, t_ + 0.85, x=x, y=1.9, size=1.8, sound='hit', hit=j == 0,
               color='#ffffff' if n not in M.REDS else '#ffc9c9', tilt=0.1 if x < 0 else -0.1, spoken=said[n])
    H.slam('AGAIN!\nAGAIN!', 13.85, 14.45, y=1.2, size=2.1, sound='boom')

    # ---- one more spin: only one pocket is green
    _ro_spin_button(14.5, 15.6)
    h2 = H.hand(scale=0.8)
    L.pop(h2, 14.55, 0.15, 0.8, out=15.5, out_dur=0.15)
    L.key(h2, 14.55, loc=(SB.x + 1.8, SB.y + 1.0, 1.2))
    L.key(h2, 14.85, loc=(SB.x + 0.2, SB.y + 0.1, 1.2))
    L.key(h2, 15.45, loc=(SB.x + 0.7, SB.y - 0.4, 1.2))
    H.tap(h2, 15.0, SB.x + 0.2, SB.y + 0.1)
    H.slam('ONE MORE\nSPIN!', 14.55, 15.6, x=-1.5, y=1.6, size=2.0, sound='boom', spoken='One more spin!')
    H.sfx(15.6, 'riser', dur=1.0)
    L.caption('Only ONE pocket is green...', 16.25, 18.4, spoken='Only one pocket is green.')

    # ---- the cliffhanger: the music stops, the ball hops... pocket... by pocket
    H.hush(18.5, 22.0, drop=True)
    L.caption('Wait... is it...?', 18.6, 20.3, spoken='Wait. Is it?')
    H.sfx(20.4, 'levelup')
    H.sfx(20.45, 'sparkle')
    H.flash(20.42, '#b2f2bb')
    H.shake(20.42, 0.5, 0.025)
    H.slam('THE GREEN\nZERO!!', 20.45, 21.95, y=2.85, size=1.9, sound='hit', hit=False, color='#b2f2bb',
           spoken='The green zero!')

    # ---- the challenge
    _ro_spin_button(22.0, END)
    H.slam('CAN YOU SPIN\nA ZERO?', 22.1, END - 0.15, x=-1.0, y=2.6, size=1.7, sound=None,
           spoken='Can you spin a zero?')
    h3 = H.hand(scale=0.75)
    L.pop(h3, 22.9, 0.25, 0.75, out=END - 0.2, out_dur=0.15)
    for tt, (x, y) in ((22.9, (SB.x + 2.0, SB.y + 1.6)), (23.4, (SB.x + 0.2, SB.y + 0.1)),
                       (24.0, (SB.x + 0.7, SB.y - 0.3)), (24.25, (SB.x + 0.2, SB.y + 0.1)),
                       (END - 0.2, (SB.x + 0.5, SB.y - 0.2))):
        L.key(h3, tt, loc=(x, y, 1.2))
    for tt in (23.55, 24.35):
        H.tap(h3, tt, SB.x + 0.2, SB.y + 0.1)


# ================================================================== Point Keeper
# A classroom tool, not a game: pitched to teachers ("try it"). Story: the bell
# goes and the class is bouncing off the desks - UH OH, CLASS CHAOS! TIME FOR
# POINTS: tap a team, Add, 10, Enter. The class settles as the points climb
# and Milbils unlock: Common! Uncommon! Rare! Epic! A calm class, and Milbils
# stay unlocked even when points come off. Then the music stops: shimmering
# shadows at 1,000 points - LEGENDARY MILBILS?! Can your class reach 1,000?

def _silhouette_mat(path, color='#2b2140', strength=1.0):
    k = ('sil', path, color)
    if k in L._MATS:
        return L._MATS[k]
    img = bpy.data.images.load(path, check_existing=True)
    m, nt, out = L._new_mat('Sil')
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = img
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = L.rgb(color)
    e.inputs['Strength'].default_value = strength
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(tex.outputs['Alpha'], mx.inputs[0])
    nt.links.new(tr.outputs[0], mx.inputs[1])
    nt.links.new(e.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs[0])
    m.surface_render_method = 'BLENDED'
    L._MATS[k] = m
    return m


def _pk_avatar(parent, color, letter, loc, r=0.62):
    """The round profile picture: a coloured circle with a white letter."""
    e = L.empty(loc, parent, name='Avatar')
    L.cyl(r, 0.06, (0, 0, 0), L.mat(color, rough=0.5, emit=0.25), rot=(PI / 2, 0, 0), parent=e, seg=48)
    L.text(letter, r * 1.05, (0, -0.06, -0.02), L.toon('#ffffff', 0.8), extrude=0.05, parent=e)
    return e


def _pk_milbil_pic(parent, color, letter, loc, mil, ring, r=0.62):
    """A milbil in the circle on a night sky tinted with the account's colour,
    inside a ring for its tier, with the letter as a little tag."""
    e = L.empty(loc, parent, name='MilbilPic')
    L.cyl(r, 0.06, (0, 0, 0), L.mat(L.mix_hex(color, '#14122b', 0.7), rough=0.5, emit=0.3), rot=(PI / 2, 0, 0),
          parent=e, seg=48)
    L.torus(r, 0.06, (0, -0.04, 0), L.glow(ring, 2.2), (PI / 2, 0, 0), e)
    body, line, hat = mil
    L.milbil(body=body, line=line, height=0.95, loc=(0, -0.08, -0.5), parent=e, arms='up', hat=hat)
    tag = L.empty((r * 0.72, -0.1, -r * 0.72), e)
    L.cyl(0.2, 0.05, (0, 0, 0), L.mat(color, rough=0.5, emit=0.3), rot=(PI / 2, 0, 0), parent=tag, seg=24)
    L.text(letter, 0.22, (0, -0.04, -0.01), L.toon('#ffffff', 0.8), extrude=0.04, parent=tag)
    return e


def _paper_plane(parent=None):
    verts = [(0.38, 0, 0), (-0.26, 0.24, 0.02), (-0.26, 0, -0.07), (-0.26, -0.24, 0.02)]
    return L.mesh_from(verts, [(0, 1, 2), (0, 2, 3)], m=L.mat('#ffffff', rough=0.6, emit=0.1), parent=parent,
                       name='Plane')


@ad('point-keeper', title='Point Keeper', url='point-keeper/', icon='point-keeper', tint='#5f3dc4', tint2='#845ef7',
    seconds=30, scene_end=END, end_card=H.end_card, captions=[], cta='TRY IT FREE',
    end_hook='Points for the class. Milbils to unlock.',
    end_voice="Try Point Keeper. It's free!",
    music=dict(bpm=126, root=65, seed=10, lead='square'),
    bloom=dict(threshold=0.9, strength=0.6, size=0.65), poster=20.9)
def point_keeper_story():
    L.sky('#d0bfff', '#f3f0ff', ambient='#e5dbff', strength=0.6)
    L.sun((0.55, 0.1, 0.5), energy=2.0)
    L.lamp((0, -1.5, 7.5), 450, '#fff4e6', 3.0)
    L.lamp((0, 5.5, 6.0), 150, '#ffffff', 2.0)
    rnd = random.Random(31)
    L.plane((40, 40), (0, 0, 0), L.mat('#d9b38c', rough=0.7))
    wall = L.mat('#d0bfff', rough=0.8)
    walls = [L.box((20, 0.3, 9), (0, 7.75, 4.5), wall, bevel=0), L.box((20, 0.3, 9), (0, -9.15, 4.5), wall, bevel=0),
             L.box((0.3, 17.2, 9), (-9.15, -0.7, 4.5), wall, bevel=0), L.box((0.3, 17.2, 9), (9.15, -0.7, 4.5), wall, bevel=0)]
    for wo in walls:
        wo.visible_shadow = False
    for x in (-5.5, 0.0, 5.5):
        L.box((3.0, 0.1, 2.4), (x, -8.95, 4.4), L.mat('#a5d8ff', rough=0.1, emit=0.6), bevel=0.05)
    for y in (-5.5, -1.0, 3.5):
        L.box((0.1, 2.6, 2.4), (-8.95, y, 4.4), L.mat('#a5d8ff', rough=0.1, emit=0.6), bevel=0.05)
    for i, (x, c) in enumerate([(-7.3, '#ff8787'), (7.3, '#74c0fc')]):
        L.box((1.6, 0.06, 2.0), (x, 7.55, 4.0), L.mat(c, rough=0.6), bevel=0.02)
        L.star_mesh(5, 0.4, 0.18, 0.06, (x, 7.48, 4.2), L.toon('#ffffff', 0.8))
    clock = L.empty((7.3, 7.55, 6.6))
    L.cyl(0.55, 0.08, (0, 0, 0), L.mat('#ffffff', rough=0.4), rot=(PI / 2, 0, 0), parent=clock)
    L.torus(0.55, 0.06, (0, 0, 0), L.mat(L.INK), (PI / 2, 0, 0), clock)
    L.box((0.05, 0.05, 0.38), (0, -0.06, 0.15), L.mat(L.INK), bevel=0, parent=clock)
    L.box((0.3, 0.05, 0.05), (0.13, -0.06, 0), L.mat(L.INK), bevel=0, parent=clock)

    # ---- the Point Keeper screen on the front wall
    SC = V((0, 7.45, 3.95))
    scr = L.empty(SC, name='Screen')
    L.box((8.9, 0.14, 4.75), (0, 0.06, 0), L.mat('#2b2140', rough=0.4), bevel=0.15, parent=scr)
    L.box((8.6, 0.1, 4.45), (0, -0.02, 0), L.mat('#fbf5ea', rough=0.6, emit=0.12), bevel=0.08, parent=scr)
    L.star_mesh(5, 0.22, 0.1, 0.05, (-3.85, -0.1, 1.75), L.toon('#7048e8', 0.8), parent=scr)
    L.text('Point Keeper', 0.42, (-3.5, -0.1, 1.73), L.toon('#2b2140', 0.8), extrude=0.03, parent=scr, align='LEFT')
    addb = L.empty((2.95, -0.1, 1.75), scr)
    pl = L.pill(2.1, 0.5, (0, 0, 0), L.toon('#7048e8', 0.85), addb, 0.04, 0.25)
    pl.rotation_euler = (PI / 2, 0, 0)
    L.text('+ Add account', 0.26, (0, -0.04, -0.01), L.toon('#ffffff', 0.8), extrude=0.02, parent=addb)
    teams = [('Koalas', 'K', '#e64980', -2.8), ('Wombats', 'W', '#1c7ed6', 0.0), ('Emus', 'E', '#2f9e44', 2.8)]
    pts = {'K': [(7.0, 10), (9.5, 20), (10.2, 20), (11.0, 25), (11.6, 25), (12.3, 60), (12.9, 90), (13.5, 130),
                 (14.1, 120), (16.55, -20)],
           'W': [(9.8, 10), (11.3, 25), (12.6, 25), (13.8, 30), (14.9, 20)],
           'E': [(10.5, 15), (12.0, 25), (13.2, 15), (14.4, 25)]}

    def points(letter, t):
        return sum(a for te, a in pts[letter] if t >= te)
    CARD = {}
    tiers = {'K': [(10.2, ('#ffffff', '#8b7bff', None), '#adb5bd'), (11.6, ('#fff4e6', '#e0a02c', 'straw'), '#51cf66'),
                   (12.9, ('#fff9db', '#ffc93c', None), '#339af0'), (14.1, ('#ffffff', '#ff9f1c', 'chef'), '#9775fa')],
             'W': [(12.6, ('#ffffff', '#4cbb4a', None), '#adb5bd'), (14.9, ('#e7f5ff', '#3f7fe0', 'straw'), '#51cf66')],
             'E': [(13.2, ('#fff0f6', '#ff6fae', None), '#adb5bd')]}
    for name, letter, col, x in teams:
        card = L.empty((x, -0.12, -0.35), scr, name='Account')
        L.box((2.55, 0.06, 2.95), (0, 0, 0), L.mat('#ffffff', rough=0.5, emit=0.1), bevel=0.12, parent=card)
        L.box((2.65, 0.05, 3.05), (0, 0.03, 0), L.mat('#e5dbff', rough=0.5), bevel=0.14, parent=card)
        av = _pk_avatar(card, col, letter, (0, -0.06, 0.6))
        ts = tiers[letter]
        show(av, 0.0, ts[0][0])
        for k, (t0, mil, ring) in enumerate(ts):
            pic = _pk_milbil_pic(card, col, letter, (0, -0.06, 0.6), mil, ring)
            t1 = ts[k + 1][0] if k + 1 < len(ts) else None
            show(pic, t0, t1)
            bounce(card, t0 + 0.03, 1.0, 0.9)
            stars_burst(SC + V((x, -0.6, 0.3)), t0, n=8, seed=int(t0 * 7), spread=1.4, size=0.16)
        L.text(name, 0.34, (0, -0.06, -0.3), L.toon('#2b2140', 0.8), extrude=0.03, parent=card)
        pt = L.text('0', 0.5, (0, -0.06, -0.95), L.toon('#7048e8', 0.8), extrude=0.04, parent=card)
        live_text(pt, lambda t, letter=letter: '{:,}'.format(points(letter, t)))
        CARD[letter] = SC + V((x, -0.2, -0.35))
        for te, a in pts[letter]:
            plus = L.text(('+%d' % a) if a > 0 else ('-%d' % -a), 0.5, (0, 0, 0),
                          L.toon('#8ce99a' if a > 0 else '#ff8787', 0.6), outline=L.INK, outline_w=0.08)
            base = SC + V((x + 0.9, -0.5, 0.1))
            L.bake(plus, lambda t, te=te, base=base: {'loc': base + V((0, 0, max(0.0, t - te) * 0.7))}, te - 0.05, te + 1.0)
            L.pop(plus, te, 0.2, out=te + 0.7, out_dur=0.15)
            H.sfx(te, 'coin' if a > 0 else 'pop', vol=0.1 if a > 0 else 0.3)
    for t0 in (10.2, 11.6, 12.9, 14.1, 12.6, 13.2, 14.9):
        H.sfx(t0, 'sparkle')

    # the Legendary five: Greta's own drawings, as shadows, at 1,000 points
    leg = L.empty(SC + V((0, -0.35, 0)), name='Legendary')
    L.box((8.9, 0.1, 4.6), (0, 0, 0), L.mat('#ffd43b', rough=0.3, metal=0.4, emit=0.6), bevel=0.15, parent=leg)
    L.box((8.55, 0.1, 4.25), (0, -0.04, 0), L.mat('#2b1a66', rough=0.5, emit=0.3), bevel=0.1, parent=leg)
    L.text('LEGENDARY', 0.55, (0, -0.12, 1.65), L.toon('#ffd43b', 0.6), 'chewy', extrude=0.04, parent=leg,
           outline=L.INK, outline_w=0.06)
    for i, art in enumerate(['petal', 'chomp', 'hattie', 'sunny', 'scoop']):
        x = -3.3 + i * 1.65
        L.box((1.4, 0.06, 2.4), (x, -0.08, -0.25), L.mat('#9775fa', rough=0.5, emit=0.6), bevel=0.1, parent=leg)
        path = os.path.join(L.ART_DIR, art + '.png')
        pic = L.picture(path, 1.45, (x, -0.13, -0.75), parent=leg)
        pic.data.materials.clear()
        pic.data.materials.append(_silhouette_mat(path, '#1a1033'))
        L.text('1,000', 0.28, (x, -0.13, -1.12), L.toon('#ffd43b', 0.7), extrude=0.03, parent=leg,
               outline=L.INK, outline_w=0.06)
    L.pop(leg, 19.3, 0.45)
    LEG_CARD = SC + V((-3.3 + 1.65 * 2, -0.5, -0.25))
    for k in range(12):
        st = L.star_mesh(loc=SC + V((rnd.uniform(-4.4, 4.4), -0.6, rnd.uniform(-2.2, 2.4))), m=L.toon('#fff3bf', 0.7),
                         scale=0.16)
        L.pop(st, 19.5 + k * 0.08, 0.3, rnd.uniform(0.12, 0.2))
        L.spin(st, 0.1, axis=1)

    # ---- the class: three teams of three, bouncing off the desks... then not
    DX, DY = (-3.4, 0.0, 3.4), (-3.2, -0.4, 2.4)
    calm_at = {'K': (7.05, 7.25, 7.45), 'W': (9.85, 10.2, 10.55), 'E': (10.6, 11.0, 11.4)}
    student_cols = {'K': '#e64980', 'W': '#1c7ed6', 'E': '#2f9e44'}
    bodies = ['#ffffff', '#fff9db', '#e7f5ff', '#fff0f6', '#ebfbee', '#f3f0ff']
    j = 0
    for ci, (name, letter, col, _) in enumerate(teams):
        for ri, yy in enumerate(DY):
            x0 = DX[ci]
            desk = L.empty((x0, yy, 0))
            L.box((1.7, 0.95, 0.09), (0, 0, 0.75), L.mat('#f1c27d', rough=0.6), bevel=0.03, parent=desk)
            for sx in (-0.75, 0.75):
                for sy in (-0.38, 0.38):
                    L.box((0.07, 0.07, 0.72), (sx, sy, 0.36), '#868e96', bevel=0.01, parent=desk)
            L.box((0.5, 0.35, 0.04), (0.3, 0.05, 0.81), L.mat('#ffffff', rough=0.7), bevel=0.01, parent=desk)
            ca = calm_at[letter][ri]
            ph = rnd.uniform(0, 6)
            sp_ = rnd.uniform(8, 11)

            def at(t, x0=x0, yy=yy, ca=ca, ph=ph, sp_=sp_, letter=letter):
                wild = (x0 + 0.35 * math.sin(t * 2.3 + ph), yy, 0.8 + 0.55 * abs(math.sin(t * sp_ / 2 + ph)))
                rz_w = PI + 1.4 * math.sin(t * 3.1 + ph)
                calm = (x0, yy - 0.75, 0.0)
                k = H.span(t, ca, ca + 0.5)
                p = H.lerp(wild, calm, k)
                z = p[2] + (0.5 * math.sin(PI * k) if 0 < k < 1 else 0.0)
                for te, a in pts[letter]:
                    if a > 0 and te <= t < te + 0.4 and t > ca + 0.5:
                        z += 0.25 * math.sin(PI * (t - te) / 0.4)
                return {'loc': (p[0], p[1], z), 'rot': (0, 0, rz_w + (PI - rz_w) * k)}
            body = bodies[j % len(bodies)]
            for arms, a, b in (('up', 0.0, ca + 0.3), ('down', ca + 0.3, None)):
                m = L.milbil(body=body, line=col, height=1.2, arms=arms)
                L.bake(m, at, 0.0, END, rot=True)
                show(m, a, b)
            j += 1
            if ri == 0:
                flag = L.empty((x0 - 0.65, yy + 0.3, 0.79))
                L.cyl(0.02, 0.6, (0, 0, 0.3), '#868e96', parent=flag, seg=6)
                L.box((0.42, 0.02, 0.28), (0.21, 0, 0.5), L.mat(col, rough=0.5, emit=0.2), bevel=0.0, parent=flag)
    # paper planes and a ball, while it's chaos
    for k in range(3):
        pln = _paper_plane()
        cx, cy, R_, w_, z0 = (-2.0 + 2.5 * k, 0.5 - 1.0 * k, 2.4 + 0.5 * k, 2.2 + 0.6 * k, 2.6 + 0.4 * k)

        def fly(t, cx=cx, cy=cy, R_=R_, w_=w_, z0=z0, k=k):
            a = w_ * t + k * 2.0
            return {'loc': (cx + R_ * math.cos(a), cy + R_ * 0.6 * math.sin(a), z0 + 0.4 * math.sin(2 * a)),
                    'rot': (0.25 * math.sin(a), 0, a + PI / 2)}
        L.bake(pln, fly, 0.0, 4.9, rot=True)
        show(pln, 0.0, 4.9)
    bl = L.sphere(0.28, (0, 0, 0), L.mat('#fa5252', rough=0.4), seg=20)
    L.bake(bl, lambda t: {'loc': (1.7 + 1.2 * math.sin(t * 1.3), -1.6, 0.28 + 1.8 * abs(math.sin(t * 3.2)))}, 0.0, 4.9)
    show(bl, 0.0, 4.9, size=0.28)

    # ---- camera
    CAM_S, TGT_S = V((0, -2.0, 3.95)), V((0, 7.4, 3.95))

    def front(t0, t1, a, b, look):
        return lambda t: (H.lerp(V(a), V(b), H.span(t, t0, t1)), V(look))
    CAM_L0, CAM_L1 = V((0.0, -6.4, 3.3)), V((0.0, -3.4, 3.7))

    def shot_leg(t):
        return (H.lerp(CAM_L0, CAM_L1, H.span(t, 18.5, END)), V((0, 7.4, 3.85)))
    H.shots((0.0, front(0.0, 2.3, (0.6, 6.6, 3.4), (0.2, 6.0, 3.1), (0, -0.6, 1.1))),
            (2.3, front(2.3, 3.8, (-7.6, -4.8, 1.5), (-7.2, -4.2, 1.6), (0, 0.6, 1.2))),
            (4.9, lambda t: (CAM_S, TGT_S)),
            (7.3, front(7.3, 9.0, (-6.4, 6.2, 2.6), (-6.0, 5.8, 2.5), (-1.6, -1.2, 1.0))),
            (9.0, front(9.0, 10.8, (0.6, -8.4, 3.8), (0.3, -7.6, 3.8), (0, 7.4, 3.0))),
            (10.8, front(10.8, 12.6, (4.6, 6.0, 1.5), (4.0, 6.0, 1.6), (-0.8, -1.0, 1.15))),
            (12.6, lambda t: (CAM_S, TGT_S)),
            (14.5, front(14.5, 16.1, (6.2, -8.3, 4.3), (5.6, -8.0, 4.1), (-0.6, 3.0, 1.5))),
            (16.1, lambda t: (CAM_S + V((0, 0.3, 0)), TGT_S)),
            (18.5, shot_leg))

    # ---- the hook: the bell goes, and it's chaos
    H.sfx(0.0, 'alarm')
    for tt in (0.3, 0.75, 1.2, 1.65, 2.1, 2.55, 3.0):
        H.sfx(tt, 'thud', vol=0.5)
    H.shake(0.3, 2.0, 0.008)
    H.slam('UH OH...', 0.5, 2.2, y=2.6, size=2.0, sound='scratch', hit=False, spoken='Uh oh.')
    H.overlay(2.3, 3.8)
    H.sfx(2.45, 'sad')
    H.slam('CLASS\nCHAOS!', 2.35, 3.78, y=0.6, size=2.4, sound='hit', spoken='Class chaos!')
    H.card('TIME FOR POINTS!', 3.8, 4.9, sound='drop', spoken='Time for points!')

    # ---- how to use it: tap a team, Add, how many, Enter
    L.caption('Tap a name. Add points!', 4.95, 7.15, y=3.3, x=-2.6, spoken='Tap a name. Add points!')
    sheet = L.empty((3.1, -0.65, 0.4), L.Ctx.hud, name='Sheet')
    hpanel(6.3, 5.5, 0, 0, '#ffffff', parent=sheet, r=0.4)
    L.cyl(0.42, 0.1, (-2.35, 2.0, 0.1), L.toon('#e64980', 0.9), parent=sheet, seg=32)
    htext('K', -2.35, 2.0, 0.5, parent=sheet, z=0.2, outline=False)
    htext('Koalas', -1.7, 2.0, 0.6, '#2b2140', parent=sheet, z=0.15, outline=False, align='LEFT')
    for lbl, x, c, tc in (('+ Add', -1.5, '#40c057', '#ffffff'), ('- Subtract', 1.5, '#f1f3f5', '#495057')):
        e = L.empty((x, 0.85, 0.12), sheet)
        L.pill(2.7, 0.9, (0, 0, 0), L.toon(c, 0.85), e, 0.1, 0.3)
        htext(lbl, 0, 0, 0.44, tc, parent=e, z=0.1, outline=False)
    L.pill(5.4, 1.0, (0, -0.4, 0.1), L.toon('#f8f9fa', 0.9), sheet, 0.08, 0.25)
    L.pill(5.55, 1.15, (0, -0.4, 0.05), L.toon('#7048e8', 1.0), sheet, 0.06, 0.3)
    amt = htext('10', 0, -0.4, 0.6, '#2b2140', parent=sheet, z=0.25, outline=False)
    show(amt, 6.25)
    line = htext('0 + 10 = 10', 0, -1.3, 0.4, '#868e96', parent=sheet, z=0.2, outline=False)
    show(line, 6.3)
    ent = L.empty((0, -2.25, 0.12), sheet)
    L.pill(3.4, 0.85, (0, 0, 0), L.toon('#7048e8', 0.85), ent, 0.1, 0.3)
    htext('Enter', 0, 0, 0.46, '#ffffff', parent=ent, z=0.1, outline=False)
    L.hud_obj(sheet)
    L.pop(sheet, 5.45, 0.25, 1.0, out=6.95, out_dur=0.15)
    hand = H.hand(scale=0.8)
    kx, ky = hud_xy(CARD['K'], CAM_S, TGT_S)
    ax, ay = sheet.location.x - 1.5, sheet.location.y + 0.85
    ex, ey = sheet.location.x, sheet.location.y - 2.25
    L.pop(hand, 4.95, 0.2, 0.8, out=7.15, out_dur=0.15)
    for tt, (x, y) in ((4.95, (kx + 2.0, ky - 1.4)), (5.2, (kx, ky)), (5.5, (kx, ky)), (5.8, (ax, ay)), (6.0, (ax, ay)),
                       (6.65, (ex, ey)), (6.85, (ex, ey)), (7.1, (ex + 0.8, ey - 0.6))):
        L.key(hand, tt, loc=(x, y, 1.2))
    H.tap(hand, 5.3, kx, ky)
    H.tap(hand, 5.9, ax, ay)
    H.tap(hand, 6.75, ex, ey)

    # ---- the points climb, and Milbils unlock
    L.caption('Milbils unlock as points climb!', 7.35, 9.3, spoken='Milbils unlock, as the points climb!')
    H.counter('KOALAS %d', lambda t: points('K', t), 7.0, 18.45, width=4.8, plate='#e64980')
    for word, t0, x, y, tilt, sz in (('COMMON!', 10.25, 2.6, 2.2, -0.1, 1.7), ('UNCOMMON!', 11.65, -1.8, 2.1, 0.1, 1.5),
                                     ('RARE!', 12.95, 3.2, 2.3, -0.12, 1.8)):
        H.slam(word, t0, t0 + 0.85, x=x, y=y, size=sz, sound='hit', hit=False, tilt=tilt,
               spoken=word.capitalize().replace('!', '!'))
    H.slam('EPIC!', 14.15, 14.5, y=2.3, size=2.6, sound='boom', spoken='Epic!')

    # ---- the payoff: a calm class, and Milbils stay unlocked
    H.slam('CALM CLASS!', 14.75, 16.0, y=2.5, size=2.2, sound='boom', spoken='A calm class!')
    L.caption('Milbils stay unlocked!', 16.25, 18.35, spoken='Milbils stay unlocked!')

    # ---- the cliffhanger: the music stops... shadows at 1,000
    H.hush(18.5, 22.0, drop=True)
    L.caption("Wait... what's that?", 18.6, 20.25, spoken="Wait. What's that?")
    H.sfx(19.3, 'riser', dur=1.1)
    H.slam('LEGENDARY\nMILBILS?!', 20.45, 21.95, y=2.6, size=2.0, sound='scratch', hit=False,
           spoken='Legendary Milbils?!')

    # ---- the challenge
    H.slam('CAN YOUR CLASS\nREACH 1,000?', 22.1, END - 0.15, y=2.7, size=1.6, sound=None,
           spoken='Can your class reach a thousand?')
    h2 = H.hand(scale=0.75)
    L.pop(h2, 22.9, 0.25, 0.75, out=END - 0.2, out_dur=0.15)
    for tt in (22.9, 23.4, 24.0, 24.25, END - 0.2):
        cam, tgt = shot_leg(tt)
        x, y = hud_xy(LEG_CARD, cam, tgt)
        if tt == 22.9:
            x, y = x + 2.4, y - 0.6
        elif tt in (24.0, END - 0.2):
            x, y = x + 0.5, y - 0.4
        L.key(h2, tt, loc=(x, y, 1.2))
    for tt in (23.55, 24.35):
        cam, tgt = shot_leg(tt)
        H.tap(h2, tt, *hud_xy(LEG_CARD, cam, tgt))
