"""Hook tools for the 30-second ads: words that crash onto the screen, shakes,
flashes, zoom punches, cut-away cards, a tapping finger, numbers that climb,
hard camera cuts, held breaths in the music, sound effects, and an end card
with a PLAY NOW button a finger taps.

They first made the 30 s Milbil Clash ad on 2026-12-13. That ad and these
tools only ever lived in a scratch folder and were lost, so they were put back
here on 2026-12-20, unchanged, as their own file: nothing else in adlib.py
changes for the 15 s ads. adlib.py only mixes in the sounds (Ctx.sfx), the
music breaks (Ctx.breaks) and, when an ad asks with end_card=..., uses that
end card.

Screen (HUD) units: 16 wide, 9 tall, (0, 0) in the middle.
"""
import math
import os
import random

import bpy
import numpy as np
from mathutils import Vector

import adlib as L


def veil(color, alpha=0.4):
    """Unlit see-through colour, for a full-screen tint."""
    k = ('veil', color, alpha)
    if k in L._MATS:
        return L._MATS[k]
    m, nt, out = L._new_mat('V')
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = L.rgb(color)
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    mx = nt.nodes.new('ShaderNodeMixShader')
    mx.inputs[0].default_value = alpha
    nt.links.new(tr.outputs[0], mx.inputs[1])
    nt.links.new(e.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs[0])
    m.surface_render_method = 'BLENDED'
    L._MATS[k] = m
    return m


# ---------------------------------------------------------------- hook tools
# What makes an ad grab you: words that crash onto the screen, a shake and a
# flash on every hit, cut-away title cards, a finger that taps, numbers that
# climb, hard cuts, freeze-frames and slow motion, and a sound for each.
# Screen (HUD) units: 16 wide, 9 tall, (0, 0) in the middle.

def clamp01(x):
    return 0.0 if x < 0 else 1.0 if x > 1 else x


def ease(x):
    """0..1 -> 0..1, smooth at both ends."""
    x = clamp01(x)
    return x * x * (3 - 2 * x)


def lerp(a, b, k):
    if isinstance(a, Vector):
        return a + (Vector(b) - a) * k
    if isinstance(a, (tuple, list)):
        return tuple(a[i] + (b[i] - a[i]) * k for i in range(len(a)))
    return a + (b - a) * k


def span(t, t0, t1, smooth=True):
    """Where t is between t0 and t1, as 0..1 (eased if smooth)."""
    k = clamp01((t - t0) / max(1e-6, t1 - t0))
    return ease(k) if smooth else k


def sfx(t, kind, **kw):
    """A sound effect at t. kinds: boom, hit, thud, drop, scratch, riser (dur),
    drumroll (dur), whoosh, swoosh, pop, tap, gulp, ding, coin, levelup,
    sparkle, zap, sad (a sad trombone), alarm, tick, splash."""
    if kind not in SFX:
        raise ValueError('no sound called %r' % kind)
    L.Ctx.sfx.append((t, SFX[kind], kw))


def hush(t0, t1, drop=True):
    """The music stops from t0 to t1 (a held breath), then crashes back in at
    t1 if drop."""
    L.Ctx.breaks.append((t0, t1))
    if drop:
        sfx(t1, 'drop')


def say(t, line):
    """The narrator says line at t (without a caption)."""
    L.Ctx.voice.append((t, line))


def _cam_key(cd, path, f, v):
    setattr(cd, path, v)
    cd.keyframe_insert(path, frame=f)


def shake(t, dur=0.4, amp=0.02, cam=None):
    """Shake the whole picture, hardest at t, dying away over dur."""
    cd = (cam or L.Ctx.cam).data
    rnd = random.Random(int(t * 997) + 1)
    f0, f1 = L.F(t), L.F(t + dur)
    _cam_key(cd, 'shift_x', f0 - 1, 0.0)
    _cam_key(cd, 'shift_y', f0 - 1, 0.0)
    for f in range(f0, f1):
        k = (1 - (f - f0) / max(1, f1 - f0)) ** 1.5
        _cam_key(cd, 'shift_x', f, rnd.uniform(-1, 1) * amp * k)
        _cam_key(cd, 'shift_y', f, rnd.uniform(-1, 1) * amp * k * 0.8)
    _cam_key(cd, 'shift_x', f1, 0.0)
    _cam_key(cd, 'shift_y', f1, 0.0)


def punch(t, k=1.14, dur=0.3, cam=None):
    """A quick zoom-in on a hit, then back out. (Don't change the lens any
    other way: the on-screen words are sized for it.)"""
    cd = (cam or L.Ctx.cam).data
    _cam_key(cd, 'lens', L.F(t) - 1, L.LENS)
    _cam_key(cd, 'lens', L.F(t + 0.06), L.LENS * k)
    _cam_key(cd, 'lens', L.F(t + dur), L.LENS)


def _show(o, t0, t1, size=1.0):
    """Hard cut in at t0 and out at t1."""
    L.key(o, max(0, t0 - 1 / L.FPS), scale=0.0001)
    L.key(o, t0, scale=size)
    if t1 is not None:
        L.key(o, t1, scale=0.0001)
    L.set_interp(o, 'CONSTANT', 'scale')


def flash(t, color='#ffffff', frames=2, strength=1.4):
    """The whole screen flashes for a couple of frames (on a big hit)."""
    e = L.empty((0, 0, 3.0), L.Ctx.hud, name='Flash')
    L.hud_obj(L.plane((22, 13), (0, 0, 0), L.glow(color, strength), parent=e))
    _show(e, t, t + frames / L.FPS)
    return e


def overlay(t0, t1, color='#ff1f3d', alpha=0.38):
    """A see-through colour over the whole screen (red for danger, a fail)."""
    e = L.empty((0, 0, 2.8), L.Ctx.hud, name='Overlay')
    L.hud_obj(L.plane((22, 13), (0, 0, 0), veil(color, alpha), parent=e))
    _show(e, t0, t1)
    return e


def burst(parent, c1, c2, R=25.0, rays=18, loc=(0, 6, 0), hud=False, speed=0.006):
    """A spinning sunburst. Stands in the XZ plane facing -Y (or lies in XY
    facing +Z with hud=True)."""
    verts = [(0, 0, 0)]
    faces_a, faces_b = [], []
    for i in range(rays * 2):
        a0 = 2 * math.pi * i / (rays * 2)
        a1 = 2 * math.pi * (i + 1) / (rays * 2)
        for a in (a0, a1):
            verts.append((R * math.cos(a), R * math.sin(a), 0) if hud else (R * math.cos(a), 0, R * math.sin(a)))
        (faces_a if i % 2 == 0 else faces_b).append((0, len(verts) - 2, len(verts) - 1))
    me = bpy.data.meshes.new('burst')
    me.from_pydata(verts, [], faces_a + faces_b)
    me.materials.append(L.toon(c1, 1.0) if hud else L.glow(c1, 1.0))
    me.materials.append(L.toon(c2, 1.0) if hud else L.glow(c2, 1.0))
    for i, p in enumerate(me.polygons):
        p.material_index = 0 if i < len(faces_a) else 1
    b = bpy.data.objects.new('Burst', me)
    b.location = loc
    L.link(b, parent)
    b.visible_shadow = False
    L.drive(b, 'rotation_euler', 2 if hud else 1, 'frame*%f' % speed)
    return b


def slam(body, t0, t1, x=0.0, y=0.5, size=2.3, color='#ffffff', spoken=None, sound='boom', hit=True,
         tilt=None, max_w=13.0, fnt=None):
    """Huge words that crash onto the screen with a sound and a shake. Use
    \\n for two lines. spoken: the narrator says it too."""
    root = L.empty((x, y, 0.6), L.Ctx.hud, name='Slam')
    L.text(body, size, (0, 0, 0), L.toon(color, 0.6), fnt or L.Ctx.spec.get('caption_font', 'chewy'), extrude=0.14,
         rot=(0, 0, 0), parent=root, outline=L.INK, outline_w=0.085, max_w=max_w)
    L.hud_obj(root)
    tilt = random.uniform(-0.1, 0.1) if tilt is None else tilt
    L.key(root, max(0, t0 - 1 / L.FPS), scale=0.0001, rot=(0, 0, tilt * 3))
    L.key(root, t0, scale=2.3, rot=(0, 0, tilt * 3))
    L.key(root, t0 + 0.09, scale=0.9, rot=(0, 0, tilt))
    L.key(root, t0 + 0.17, scale=1.05)
    L.key(root, t0 + 0.25, scale=1.0)
    L.key(root, max(t0 + 0.3, t1 - 0.12), scale=1.07)
    L.key(root, t1, scale=0.0001)
    if sound:
        sfx(t0, sound)
    if hit:
        shake(t0 + 0.06, 0.35, 0.016)
    if spoken:
        L.Ctx.voice.append((t0 + 0.06, spoken))
    return root


def card(body, t0, t1, color=None, color2=None, text_color='#ffffff', size=2.2, spoken=None, sound='hit', sub=None):
    """A full-screen cut-away title card with a spinning sunburst: BUT THEN...,
    LEVEL 99, NOT SO FAST! Hard cut in at t0 and out at t1."""
    color = color or L.Ctx.spec.get('tint', '#7b5cff')
    color2 = color2 or L.mix_hex(color, '#000000', 0.25)
    e = L.empty((0, 0, 1.6), L.Ctx.hud, name='Card')
    L.plane((22, 13), (0, 0, -0.05), L.toon(color2, 1.0), parent=e)
    burst(e, color, color2, R=14, loc=(0, 0, 0), hud=True, speed=0.02)
    tx = L.text(body, size, (0, 0.4 if sub else 0, 0.4), L.toon(text_color, 0.6), L.Ctx.spec.get('caption_font', 'chewy'),
              extrude=0.14, rot=(0, 0, 0), parent=e, outline=L.INK, outline_w=0.085, max_w=14.0)
    if sub:
        st = L.text(sub, size * 0.42, (0, -1.9, 0.4), L.toon('#fff6a8', 0.6), 'chewy', extrude=0.1, rot=(0, 0, 0),
                  parent=e, outline=L.INK, outline_w=0.09, max_w=13.0)
        k2 = st.scale.x
        L.key(st, t0, scale=0.0001)
        L.key(st, t0 + 0.25, scale=0.0001)
        L.key(st, t0 + 0.4, scale=k2 * 1.1)
        L.key(st, t0 + 0.5, scale=k2)
    L.hud_obj(e)
    _show(e, t0, t1)
    k = tx.scale.x
    L.key(tx, t0, scale=k * 1.5)
    L.key(tx, t0 + 0.1, scale=k * 0.94)
    L.key(tx, t0 + 0.2, scale=k)
    L.key(tx, t1, scale=k * 1.1)
    if sound:
        sfx(t0, sound)
    if spoken:
        L.Ctx.voice.append((t0 + 0.08, spoken))
    return e


def hand(parent=None, scale=0.8, z=1.2, cuff=None):
    """A cartoon pointing hand, its fingertip at its origin. It lies flat in
    its parent's XY plane facing +Z (the HUD's plane). Move it with
    key(h, t, loc=(x, y, z)); make it press with tap()."""
    root = L.empty((0, 0, z), parent if parent is not None else L.Ctx.hud, scale=scale, name='Hand')
    press = L.empty((0, 0, 0), root, name='HandPress')
    body = L.empty((0, 0, 0), press, rot=(0, 0, 0.3), name='HandBody')
    W_ = L.toon('#ffffff', 0.85)
    O_ = L.toon(L.INK, 1.0)
    C_ = L.toon(cuff or L.Ctx.spec.get('tint', '#7b5cff'), 0.85)
    parts = [  # w, h, x, y, rot, material
        (1.45, 1.3, 0.42, -2.0, 0.0, W_),      # palm
        (0.42, 0.62, 0.34, -1.4, 0.0, W_),     # curled fingers
        (0.42, 0.62, 0.72, -1.44, 0.0, W_),
        (0.42, 0.62, 1.06, -1.5, 0.0, W_),
        (0.5, 1.6, 0.0, -0.8, 0.0, W_),        # the pointing finger
        (0.46, 1.05, -0.42, -2.05, 0.55, W_),  # thumb
        (1.5, 0.5, 0.42, -2.85, 0.0, C_),      # sleeve cuff
    ]
    for i, (w, h, x, y, r, m) in enumerate(parts):
        a = L.pill(w, h, (x, y, 0.1 + i * 0.012), m, body, 0.04)
        a.rotation_euler = (0, 0, r)
        b = L.pill(w + 0.18, h + 0.18, (x, y, 0.0), O_, body, 0.04)
        b.rotation_euler = (0, 0, r)
        c = L.pill(w + 0.18, h + 0.18, (x + 0.12, y - 0.16, -0.05), O_, body, 0.03)
        c.rotation_euler = (0, 0, r)
    L.hud_obj(root)
    return root


def tap(h, t, x, y, hold=0.0, ring=True, sound=True):
    """The hand presses at (x, y) at time t (move it there first). hold keeps
    it pressed (a drag)."""
    press = [c for c in h.children if c.name.startswith('HandPress')][0]
    L.key(press, t - 0.1, scale=1.0, loc=(0, 0, 0))
    L.key(press, t, scale=0.84, loc=(0.06, -0.06, 0))
    if hold:
        L.key(press, t + hold, scale=0.84, loc=(0.06, -0.06, 0))
    L.key(press, t + hold + 0.12, scale=1.0, loc=(0, 0, 0))
    if ring:
        r = L.empty((x, y, h.location.z - 0.2), h.parent, name='TapRing')
        L.torus(0.5, 0.08, (0, 0, 0), L.toon('#ffffff', 0.9), parent=r)
        L.hud_obj(r)
        L.key(r, max(0, t - 1 / L.FPS), scale=0.0001)
        L.key(r, t, scale=0.3)
        L.key(r, t + 0.3, scale=1.7)
        L.key(r, t + 0.32, scale=0.0001)
    if sound:
        sfx(t, 'tap')


_HANDLERS = []


def counter(fmt, fn, t0, t1, x=-5.2, y=3.5, size=0.85, color='#ffffff', plate=None, width=None, sound=None):
    """A number that climbs: shows fmt % fn(t) from t0 to t1, e.g.
    counter('SIZE %d', lambda t: ...). sound (e.g. 'tick') plays when it changes."""
    plate = plate or L.Ctx.spec.get('tint', '#7b5cff')
    root = L.empty((x, y, 0.2), L.Ctx.hud, name='Counter')
    tx = L.text(fmt % fn(t0), size, (0, 0, 0.3), L.toon(color, 0.6), 'chewy', extrude=0.12, rot=(0, 0, 0), parent=root,
              outline=L.INK, outline_w=0.07)
    w = width or (L.local_width(tx) + size * 3.2)
    L.pill(w, size * 1.4, (0, 0.02, 0), L.toon(plate, 0.75), root, 0.1)
    L.pill(w + 0.2, size * 1.4 + 0.2, (0.08, -0.12, -0.08), L.toon(L.INK, 1.0), root, 0.08)
    L.hud_obj(root)
    L.pop(root, t0, 0.3, 1.0, out=t1 - 0.2, out_dur=0.2)
    outline = tx.children[0].data if tx.children else None
    last = [None]
    if sound:
        prev = None
        for f in range(L.F(t0), L.F(t1)):
            v = fmt % fn((f - 1) / L.FPS)
            if prev is not None and v != prev:
                sfx((f - 1) / L.FPS, sound)
            prev = v

    def update(scene, *args):
        tt = (scene.frame_current - 1) / L.FPS
        v = fmt % fn(min(max(tt, t0), t1))
        if v != last[0]:
            last[0] = v
            tx.data.body = v
            if outline is not None:
                outline.body = v
    update.ad_counter = True
    bpy.app.handlers.frame_change_pre.append(update)
    _HANDLERS.append(update)
    return root


def warp(*knots):
    """Real time -> story time, for freeze-frames (flat), slow motion (shallow)
    and rewinds (downhill). knots: (real_t, story_t) pairs joined by straight
    lines; it runs at normal speed before the first and after the last.
    Example: w = warp((16.0, 16.0), (17.5, 16.4), (18.0, 18.0)) slows 16-17.5."""
    ks = sorted(knots)

    def w(t):
        if t <= ks[0][0]:
            return ks[0][1] + (t - ks[0][0])
        for (a, sa), (b, sb) in zip(ks, ks[1:]):
            if t <= b:
                return sa + (sb - sa) * (t - a) / max(1e-9, b - a)
        return ks[-1][1] + (t - ks[-1][0])
    return w


def shots(*plan):
    """Hard cuts between camera moves. plan: (start_time, fn) pairs, where
    fn(t) -> (cam_loc, look_at). Each shot runs until the next one starts."""
    plan = sorted(plan, key=lambda p: p[0])

    def fn(t):
        cur = plan[0][1]
        for s_, f_ in plan:
            if t >= s_ - 1e-6:
                cur = f_
        return cur(t)
    L.cam_follow(fn, 0.0, L.SCENE_END)


def dolly(c0, c1, g0, g1, t0, t1):
    """A smooth straight move: camera c0 -> c1 while looking from g0 to g1."""
    def fn(t):
        k = span(t, t0, t1)
        return lerp(c0, c1, k), lerp(g0, g1, k)
    return fn


def orbit(center, radius, height, a0, a1, t0, t1, look_z=0.0):
    """Circle round center from angle a0 to a1 (radians) over t0..t1."""
    def fn(t):
        a = a0 + (a1 - a0) * span(t, t0, t1, smooth=False)
        return ((center[0] + radius * math.cos(a), center[1] + radius * math.sin(a), center[2] + height),
                (center[0], center[1], center[2] + look_z))
    return fn




# -------- sound effects for the hook tools

def _sweep(f0, f1, dur, exp=True):
    n = int(dur * L.SR)
    tt = np.arange(n) / L.SR
    f = f0 * (f1 / f0) ** (tt / dur) if exp else f0 + (f1 - f0) * tt / dur
    return np.sin(2 * np.pi * np.cumsum(f) / L.SR), tt


def _noise(n, rng=None):
    return (rng or np.random).uniform(-1, 1, n)


def boom(buf, t, vol=0.85, rng=None):
    """A deep cinematic hit."""
    s, tt = _sweep(150, 30, 1.1)
    nz = np.convolve(_noise(len(tt), rng), np.ones(30) / 30, mode='same') * 2.2
    L._add(buf, t, (s * np.exp(-tt * 3.2) + nz * np.exp(-tt * 14)) * vol)
    L.crash(buf, t, 0.12 * vol, rng)


def hit(buf, t, vol=0.7, rng=None):
    """A sharp smack."""
    L.kick(buf, t, vol)
    L.snare(buf, t, vol * 0.7, rng)
    L.crash(buf, t, vol * 0.22, rng)


def thud(buf, t, vol=0.9, rng=None):
    """A giant footstep."""
    s, tt = _sweep(70, 28, 0.6)
    L._add(buf, t, s * np.exp(-tt * 6) * vol)


def drop(buf, t, vol=0.9, rng=None):
    """The beat comes back in."""
    L.kick(buf, t, vol)
    L.crash(buf, t, 0.3, rng)
    s, tt = _sweep(58, 40, 0.9)
    L._add(buf, t, s * np.exp(-tt * 3) * 0.5 * vol)


def scratch(buf, t, vol=0.5, rng=None):
    """A record scratch: wait, what?"""
    for t_, (f0, f1, d) in ((0.0, (250, 1500, 0.08)), (0.09, (1600, 200, 0.16))):
        s, tt = _sweep(f0, f1, d, exp=False)
        nz = np.convolve(_noise(len(tt), rng), np.ones(3) / 3, mode='same')
        L._add(buf, t + t_, (0.55 * s + 0.6 * nz * np.abs(s)) * np.hanning(len(tt)) * vol)


def riser(buf, t, dur=1.5, vol=0.3, rng=None):
    """Tension that builds for dur seconds."""
    s, tt = _sweep(160, 1500, dur)
    nz = np.diff(_noise(len(tt), rng), prepend=0)
    k = tt / dur
    L._add(buf, t, (0.4 * s + 0.45 * nz * k) * k ** 2 * vol)


def drumroll(buf, t, dur=1.5, vol=0.4, rng=None):
    n = int(dur * 18)
    for i in range(n):
        L.snare(buf, t + i / 18.0, vol * (0.25 + 0.75 * i / n), rng)


def swoosh(buf, t, vol=0.3, rng=None):
    L.whoosh(buf, t, 0.32, vol, rng)


def tap_sfx(buf, t, vol=0.4, rng=None):
    n = int(0.05 * L.SR)
    tt = np.arange(n) / L.SR
    L._add(buf, t, (np.sin(2 * np.pi * 1700 * tt) * np.exp(-tt * 90) + _noise(n, rng) * np.exp(-tt * 300) * 0.5) * vol)


def gulp(buf, t, vol=0.55, rng=None):
    """Chomp!"""
    s, tt = _sweep(560, 130, 0.16)
    L._add(buf, t, s * np.exp(-tt * 14) * vol)
    s2, tt2 = _sweep(300, 90, 0.12)
    L._add(buf, t + 0.07, s2 * np.exp(-tt2 * 18) * vol * 0.7)


def ding(buf, t, vol=0.2, rng=None):
    L.note(buf, t, 88, 0.7, 'bell', vol, decay=0.35)
    L.note(buf, t + 0.08, 95, 0.9, 'bell', vol * 0.8, decay=0.45)


def coin(buf, t, vol=0.14, rng=None):
    L.note(buf, t, 83, 0.07, 'square', vol, decay=0.2)
    L.note(buf, t + 0.07, 88, 0.32, 'square', vol, decay=0.18)


def levelup(buf, t, vol=0.13, rng=None):
    for i, m in enumerate((72, 76, 79, 84, 88)):
        L.note(buf, t + i * 0.065, m, 0.18, 'square', vol, decay=0.12)
    L.note(buf, t + 0.33, 96, 0.8, 'bell', vol * 1.2, decay=0.4)


def sparkle(buf, t, vol=0.12, rng=None):
    r = rng or np.random.default_rng(3)
    for i in range(7):
        L.note(buf, t + i * 0.055, int(r.integers(84, 100)), 0.35, 'bell', vol, decay=0.2, pan=float(r.uniform(-0.5, 0.5)))


def zap(buf, t, vol=0.25, rng=None):
    s, tt = _sweep(1900, 180, 0.22)
    L._add(buf, t, np.sign(s) * np.exp(-tt * 9) * vol * 0.5)


def sad(buf, t, vol=0.2, rng=None):
    """Wah, wah, wah, waaah."""
    for i, (m, d) in enumerate(((67, 0.36), (66, 0.36), (65, 0.36), (64, 1.2))):
        n = int(d * L.SR)
        tt = np.arange(n) / L.SR
        f = L.hz(m - 12) * (1 + (0.018 * np.sin(2 * np.pi * 6 * tt) if i == 3 else 0))
        ph = 2 * np.pi * np.cumsum(f) / L.SR
        w = sum(np.sin(ph * k) / k for k in range(1, 7)) * 0.6
        env = np.minimum(1, tt / 0.04) * np.minimum(1, (d - tt) / 0.08)
        L._add(buf, t + 0.38 * i, w * env * vol)


def alarm(buf, t, vol=0.12, rng=None):
    for i in range(6):
        L.note(buf, t + i * 0.16, 81 if i % 2 == 0 else 76, 0.14, 'square', vol, decay=0.5)


def tick(buf, t, vol=0.18, rng=None):
    n = int(0.03 * L.SR)
    tt = np.arange(n) / L.SR
    L._add(buf, t, np.sin(2 * np.pi * 2600 * tt) * np.exp(-tt * 160) * vol)


def splash(buf, t, vol=0.35, rng=None):
    n = int(0.7 * L.SR)
    tt = np.arange(n) / L.SR
    nz = np.convolve(_noise(n, rng), np.ones(5) / 5, mode='same')
    L._add(buf, t, nz * np.exp(-tt * 5) * np.minimum(1, tt / 0.01) * vol)


SFX = {
    'boom': boom, 'hit': hit, 'thud': thud, 'drop': drop, 'scratch': scratch, 'riser': riser,
    'drumroll': drumroll, 'whoosh': lambda b, t, vol=0.25, rng=None, dur=0.6: L.whoosh(b, t, dur, vol, rng),
    'swoosh': swoosh, 'pop': lambda b, t, vol=0.35, rng=None: L.pop_sfx(b, t, vol), 'tap': tap_sfx,
    'gulp': gulp, 'ding': ding, 'coin': coin, 'levelup': levelup, 'sparkle': sparkle, 'zap': zap,
    'sad': sad, 'alarm': alarm, 'tick': tick, 'splash': splash,
}



# ---------------------------------------------------------------- the 30 s end card

def end_card(spec, t0):
    """Sunburst, a challenge line, icon, title, a PLAY NOW button that pulses
    and a finger that taps it. Its own camera, far away."""
    root = L.empty(L.END_AT, name='EndCard')
    cam = bpy.data.objects.new('EndCam', bpy.data.cameras.new('EndCam'))
    cam.data.lens = L.LENS
    cam.data.clip_start = 0.05
    L.link(cam)
    d = 16 * L.LENS / 36.0
    # Flat (orthographic), sized so the words are as big as through the lens.
    # Through a lens, a long title's far end sits well off to one side, and
    # its dark outline (just behind the letters) slid out from under them.
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 36.0 / L.LENS * (d - 0.4)
    cam.location = L.END_AT + Vector((0, -d, 0))
    cam.rotation_euler = (math.pi / 2, 0, 0)
    mk = bpy.context.scene.timeline_markers.new('end', frame=L.F(t0))
    mk.camera = cam
    mk0 = bpy.context.scene.timeline_markers.new('start', frame=1)
    mk0.camera = L.Ctx.cam

    tint = spec.get('tint', '#7b5cff')
    tint2 = spec.get('tint2', L.mix_hex(tint, '#ffffff', 0.35))
    burst(root, tint, tint2)

    has_icon = os.path.exists(os.path.join(L.ICONS, spec.get('icon', '') + '.png')) if spec.get('icon') else False
    has_prop = has_icon or bool(spec.get('end_prop'))
    cx = 2.5 if has_prop else 0.0          # the middle of the words
    hook = spec.get('end_hook')
    if hook:
        hk = L.text(hook, 0.8, (0, -0.4, 3.3), L.toon('#fff6a8', 0.6), 'chewy', extrude=0.12, parent=root,
                  outline=L.INK, outline_w=0.085, max_w=15.0)
        L.pop(hk, t0 + 0.05, 0.3, hk.scale.x)
    if has_icon:
        holder = L.empty((-4.4, 0, -0.15), root, name='IconHolder')
        ic = L.icon(spec['icon'], 4.1, (0, 0, 0), parent=holder)
        L.pop(holder, t0 + 0.12, 0.4, 1.0, spin=0.6)
        L.wobble(ic, 0.06, 0.12, axis=1)
    elif has_prop:
        # end_prop(parent) builds a ~3 unit tall model centred on (0, 0, 1.75)
        # of its parent (facing -Y) and returns its root empty
        holder = L.empty((-4.4, 0, -0.15 - 1.75 * 1.25), root, scale=1.25, name='PropHolder')
        p = spec['end_prop'](holder)
        L.pop(p, t0 + 0.12, 0.4, 1.0)
        L.spin(p, 0.02, axis=2)
    tt = L.text(spec['title'], 1.5, (cx, -0.4, 1.8), L.toon('#ffffff', 0.62), spec.get('font', 'chewy'),
              extrude=0.16, parent=root, outline=L.INK, outline_w=0.075, max_w=8.4 if has_prop else 14.5)
    # (8.4: a long title like Ningy-Ningy Canteen ran off the right edge at 9.4)
    L.pop(tt, t0 + 0.3, 0.4, tt.scale.x)

    # PLAY NOW: a big green button that breathes
    bz = -1.0
    bpos = L.empty((cx, -0.7, bz), root, name='PlayButton')
    pulse = L.empty((0, 0, 0), bpos, name='Pulse')
    for i in range(3):
        L.drive(pulse, 'scale', i, '1+0.045*sin(frame*0.45)')
    face = L.empty((0, 0, 0), pulse, rot=(math.pi / 2, 0, 0), name='ButtonFace')
    green = spec.get('cta_color', '#22c55e')
    bw, bh = 5.4, 1.6
    L.pill(bw, bh, (0, 0, 0.12), L.toon(green, 0.8), face, 0.16)
    L.pill(bw, bh, (0, -0.17, 0.02), L.toon(L.mix_hex(green, '#000000', 0.38), 1.0), face, 0.16)
    L.pill(bw + 0.24, bh + 0.4, (0, -0.09, -0.1), L.toon(L.INK, 1.0), face, 0.1)
    L.text(spec.get('cta', 'PLAY NOW'), 0.98, (0, 0.03, 0.32), L.toon('#ffffff', 0.6), 'chewy', extrude=0.1,
         rot=(0, 0, 0), parent=face, outline=L.INK, outline_w=0.075, max_w=bw - 0.6)
    L.pop(bpos, t0 + 0.75, 0.35, 1.0)
    L.Ctx.pops.append(t0 + 0.75)

    sub = L.text("It's free in Greta's Space!", 0.56, (cx, -0.4, 0.55), L.toon('#fff6a8', 0.6), 'chewy', extrude=0.1,
               parent=root, outline=L.INK, outline_w=0.08, max_w=9.4 if has_prop else 14.0)
    L.pop(sub, t0 + 1.1, 0.35, sub.scale.x)
    url = L.text('dtalic2.github.io/gretas-space', 0.34, (-4.4, -0.4, -2.95) if has_prop else (0, -0.4, -3.9),
               L.toon('#ffffff', 0.7), 'chewy',
               extrude=0.06, parent=root, outline=L.INK, outline_w=0.09)
    L.pop(url, t0 + 1.4, 0.3)

    # a finger glides in and taps PLAY, twice
    space = L.empty((0, 0, 0), root, rot=(math.pi / 2, 0, 0), name='HandSpace')
    h = hand(space, 0.72, z=1.4, cuff=tint)
    tx_, ty_ = cx + 1.1, bz - 0.2
    L.key(h, t0, loc=(9.5, -7.0, 1.4))
    L.key(h, t0 + 1.2, loc=(9.5, -7.0, 1.4))
    L.key(h, t0 + 1.75, loc=(tx_, ty_, 1.4))
    for tp in (t0 + 1.9, t0 + 3.0):
        tap(h, tp, tx_, ty_)
        L.key(bpos, tp - 0.04, scale=1.0)
        L.key(bpos, tp + 0.04, scale=0.9)
        L.key(bpos, tp + 0.2, scale=1.0)
    L.key(h, t0 + 2.45, loc=(tx_ + 0.5, ty_ - 0.45, 1.4))
    L.key(h, t0 + 2.9, loc=(tx_, ty_, 1.4))

    # sparkles round the edge
    rnd = random.Random(7)
    for i in range(10):
        a = rnd.uniform(0, 2 * math.pi)
        r = rnd.uniform(6.4, 7.6)
        st = L.star_mesh(loc=(r * math.cos(a), -0.2, r * math.sin(a) * 0.6), m=L.toon('#fff1a8', 0.7), parent=root,
                       scale=rnd.uniform(0.2, 0.38))
        L.pop(st, t0 + 0.3 + i * 0.1, 0.3, st.scale.x)
        L.spin(st, rnd.uniform(-0.06, 0.06), axis=1)
    for o in root.children_recursive:
        o.visible_shadow = False
    L.Ctx.pops += [t0 + 0.3, t0 + 1.1]
    L.Ctx.voice.append((t0 + 0.35, spec.get('end_voice', 'Play %s now. It\'s free!' % spec['title'])))
    return root
