"""30-second story ads for the three egg games: Egg Heist 3D, Nest Raiders 3D
and Egg Deeps. make_ad.py imports the story_*.py files after the scenes_*.py
ones, so each @ad here replaces that game's 15-second ad.

All three games are about creeping up on sleeping giants, stealing an egg and
hatching it with a times-tables answer, so each ad tells a different story,
taken from what makes its game its own:

  Egg Heist      a caper. You grab an egg, the giant wakes and takes it back.
                 New plan: creep, grab, RUN to the pen, answer to hatch it,
                 raid the Sun Dunes and Frostpeak too, and then the giants of
                 Starfall Station, who never fully sleep.
  Nest Raiders   a giant tosses you home, so get faster: speed opens the
                 gates to new realms, a moon jump in low gravity, and a
                 Legendary beam.
  Egg Deeps      a Common hatch, so go deeper: every realm down the Hollow
                 hatches rarer creatures, down to the Secret egg at the
                 Starcore.

Built like the Milbil Clash ad in scenes_snakes.py, with hooklib's tools.
"""
import math
import random

import bmesh
import bpy
from mathutils import Vector

import adlib as L
import hooklib as H
from adlib import ad

PI = math.pi
END = 25.5          # each story runs to here, then the end card to 30 s
V = Vector


# ------------------------------------------------------------------ small helpers

def ease_keys(keys, smooth=True):
    """[(t, value), ...] -> fn(t): holds the first and last values and eases
    between the others. Values are numbers or tuples."""
    def fn(t):
        if t <= keys[0][0]:
            return keys[0][1]
        for (ta, va), (tb, vb) in zip(keys, keys[1:]):
            if t <= tb:
                return H.lerp(va, vb, H.span(t, ta, tb, smooth))
        return keys[-1][1]
    return fn


def pick(t, table, default=None):
    """table [(t_start, value), ...] sorted: the value of the last start <= t."""
    v = default
    for s, x in table:
        if t >= s - 1e-6:
            v = x
    return v


def add(a, b):
    return tuple(x + y for x, y in zip(a, b))


def bill(o):
    """Keep o (built facing -Y) turned towards the camera."""
    c = L.billboard(o)
    c.track_axis = 'TRACK_NEGATIVE_Y'
    c.up_axis = 'UP_Z'
    return c


def vis(o, on, flips, size=1.0):
    """Shown (on=True) or hidden from the start, swapping at each time in flips."""
    L.key(o, 0.0, scale=size if on else 0.0001)
    for t in flips:
        on = not on
        L.key(o, t, scale=size if on else 0.0001)
    L.set_interp(o, 'CONSTANT', 'scale')


def no_shadow(o):
    o.visible_shadow = False
    for c in o.children_recursive:
        c.visible_shadow = False
    return o


def heading(dx, dy):
    """The z rotation that turns a model facing -Y towards (dx, dy)."""
    return math.atan2(dx, -dy)


def egg(loc, color='#fff4e0', spots='#c9a27a', s=1.0, parent=None, emit=0.0, n_spots=5, seed=0):
    """An egg standing on loc (its holder's origin is the bottom of the egg)."""
    h = L.empty(loc, parent, name='Egg')
    L.sphere(1, (0, 0, 0.42 * s), L.mat(color, rough=0.4, emit=emit), h, seg=28, scale=(0.32 * s, 0.32 * s, 0.42 * s))
    rnd = random.Random(seed or int(abs(loc[0]) * 7 + abs(loc[1]) * 13 + 1))
    for i in range(n_spots):
        a = rnd.uniform(0, 2 * PI)
        z = rnd.uniform(0.22, 0.66)
        rr = 0.32 * math.sqrt(max(0.0, 1 - ((z - 0.42) / 0.42) ** 2))
        L.sphere(0.05 * s, (rr * s * math.cos(a), rr * s * math.sin(a), z * s), L.mat(spots, rough=0.6), h, seg=8)
    return h


def nest(loc, r=1.0, color='#8d5a2b', parent=None):
    h = L.empty(loc, parent, name='Nest')
    L.torus(r, 0.32 * r, (0, 0, 0.25 * r), L.mat(color, rough=0.95), parent=h, seg=32)
    L.cyl(r * 0.95, 0.12 * r, (0, 0, 0.1 * r), L.mat('#6b4423', rough=0.95), parent=h)
    rnd = random.Random(int(abs(loc[0]) * 3 + abs(loc[1]) * 5))
    for i in range(10):
        a = 2 * PI * i / 10
        L.box((0.6 * r, 0.06 * r, 0.06 * r), (r * math.cos(a), r * math.sin(a), 0.4 * r),
              L.mat('#a0703c', rough=0.9), bevel=0.0, rot=(0, rnd.uniform(-0.3, 0.3), a + PI / 2), parent=h)
    return h


def bang(pos_fn, t0, t1, size=1.5, color='#ff4d4d'):
    """A red ! over a giant's head that follows pos_fn(t)."""
    e = L.empty(pos_fn(t0), name='Bang')
    L.text('!', size, (0, 0, 0), L.toon(color, 0.6), parent=e, outline=L.INK, outline_w=0.09)
    bill(e)
    no_shadow(e)
    L.bake(e, lambda t: {'loc': pos_fn(t)}, max(0.0, t0 - 0.1), t1 + 0.3, step=2)
    L.pop(e, t0, 0.25, 1.0, out=t1, out_dur=0.15)
    return e


def snore(pos_fn, t0, t1, every=0.8, size=0.55):
    """Z's floating up from a sleeper's head, which is at pos_fn(t)."""
    t = t0
    k = 0
    while t < t1 - 0.5:
        h = L.empty(pos_fn(t), name='Z')
        L.text('Z' if k % 2 == 0 else 'z', size * (1 + 0.2 * (k % 3)), (0, 0, 0), L.toon('#e7f5ff', 0.7),
               outline=L.INK, outline_w=0.08, parent=h, extrude=0.08)
        bill(h)
        no_shadow(h)
        L.bake(h, lambda tt, t=t, k=k: {'loc': add(pos_fn(tt), (0.35 + 0.35 * math.sin((tt - t) * 3), 0,
                                                                 0.5 + max(0.0, tt - t) * 1.1))},
               t, min(t + 1.4, t1), step=2)
        L.pop(h, t, 0.25, 1.0, out=min(t + 1.0, t1 - 0.2), out_dur=0.2)
        t += every
        k += 1


def star_burst(t, center, n=8, r=1.8, colors=('#ffd43b', '#ff8787', '#74c0fc', '#b2f2bb'), size=0.3, dur=0.7):
    """Stars flying out from a point, always facing the camera."""
    root = L.empty(center, name='Burst')
    bill(root)
    for i in range(n):
        a = 2 * PI * i / n + 0.3
        h = L.empty((0, 0, 0), root, name='BurstStar')
        st = L.star_mesh(loc=(0, 0, 0), m=L.toon(colors[i % len(colors)], 0.7), parent=h, scale=size)
        L.key(h, t, loc=(0, 0, 0))
        L.key(h, t + dur, loc=(r * math.cos(a), 0, r * math.sin(a)))
        L.pop(h, t, 0.15, 1.0, out=t + dur - 0.2, out_dur=0.2)
        L.spin(st, 0.2, axis=1, base=a)
    no_shadow(root)
    return root


def coin_fountain(t0, t1, spots, every=0.18, rise=1.6, seed=1):
    """Coins popping up over spots [(x, y, z), ...] from t0 to t1."""
    rnd = random.Random(seed)
    t = t0
    k = 0
    while t < t1 - 0.3:
        b = spots[k % len(spots)]
        c = L.coin((0, 0, 0), 0.24)
        L.bake(c, lambda tt, b=b, t=t: {'loc': (b[0], b[1], b[2] + rise * H.span(tt, t, t + 0.55))}, t, t + 0.6, step=2)
        L.pop(c, t, 0.12, 1.0, out=t + 0.42, out_dur=0.15)
        L.spin(c, 0.3, axis=2, base=k)
        H.sfx(t, 'coin', vol=0.08)
        t += every * rnd.uniform(0.7, 1.3)
        k += 1


def sky_dome(center, r, top, bottom, mid=None):
    """A big inside-out sky around a far-away set, so each place has its own
    sky. Unlit, casts no shadow."""
    m, nt, out = L._new_mat('Dome')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.42
    ramp.color_ramp.elements[0].color = L.rgb(bottom)
    ramp.color_ramp.elements[1].position = 0.85
    ramp.color_ramp.elements[1].color = L.rgb(top)
    if mid:
        e = ramp.color_ramp.elements.new(0.6)
        e.color = L.rgb(mid)
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = -1
    mr.inputs['From Max'].default_value = 1
    em = nt.nodes.new('ShaderNodeEmission')
    nt.links.new(tc.outputs['Object'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
    nt.links.new(mr.outputs['Result'], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], em.inputs['Color'])
    nt.links.new(em.outputs[0], out.inputs[0])
    d = L.sphere(r, center, m, seg=48)
    d.visible_shadow = False
    try:
        d.visible_glossy = False
    except Exception:
        pass
    return d


def ground(center, r, color, patches=None, n=12, seed=1, unlit=False):
    """A round patch of ground (casts no shadow) with a few blotches."""
    c = center
    g = L.disc(r, (c[0], c[1], c[2]), L.toon(color, 1.0) if unlit else L.mat(color, rough=0.95))
    g.visible_shadow = False
    if patches:
        rnd = random.Random(seed)
        for i in range(n):
            a, d = rnd.uniform(0, 2 * PI), rnd.uniform(3, r * 0.8)
            p = L.disc(rnd.uniform(1.2, 3.5), (c[0] + d * math.cos(a), c[1] + d * math.sin(a), c[2] + 0.006),
                       L.toon(patches, 1.0) if unlit else L.mat(patches, rough=0.95), seg=24)
            p.scale.y *= rnd.uniform(0.5, 1.0)
            p.visible_shadow = False
    return g


# ------------------------------------------------------------------ on-screen controls

def hud_stick(x, y, t0, t1, r=1.0):
    """The touch joystick: a ring and a knob. Returns (root, knob)."""
    root = L.empty((x, y, 0.22), L.Ctx.hud, name='Stick')
    L.pill(2 * r, 2 * r, (0, 0, 0), L.toon('#e9e4f5', 0.85), root, 0.06)
    L.pill(2 * r + 0.2, 2 * r + 0.2, (0.06, -0.1, -0.06), L.toon(L.INK, 1.0), root, 0.06)
    L.torus(r * 0.62, 0.05, (0, 0, 0.06), L.toon('#b8afd0', 1.0), parent=root)
    knob = L.empty((0, 0, 0.12), root, name='Knob')
    L.pill(r, r, (0, 0, 0.05), L.toon('#ffffff', 0.85), knob, 0.08)
    L.pill(r + 0.16, r + 0.16, (0.04, -0.07, -0.02), L.toon(L.INK, 1.0), knob, 0.06)
    L.hud_obj(root)
    L.pop(root, t0, 0.25, 1.0, out=t1 - 0.2, out_dur=0.2)
    return root, knob


def hud_button(label, x, y, t0, t1, r=0.8, color='#ffffff', ink=None, size=None):
    """A round touch button with a word on it."""
    root = L.empty((x, y, 0.22), L.Ctx.hud, name='Btn')
    face = L.empty((0, 0, 0), root, name='BtnFace')
    L.pill(2 * r, 2 * r, (0, 0, 0.04), L.toon(color, 0.85), face, 0.08)
    L.pill(2 * r + 0.2, 2 * r + 0.2, (0.06, -0.1, -0.05), L.toon(L.INK, 1.0), face, 0.06)
    L.text(label, size or r * 1.1, (0, 0, 0.12), L.toon(ink or L.INK, 0.6), 'chewy', extrude=0.08,
           rot=(0, 0, 0), parent=face, max_w=1.6 * r)
    L.hud_obj(root)
    L.pop(root, t0, 0.25, 1.0, out=t1 - 0.2, out_dur=0.2)
    return root, face


def press(face, t, k=0.86):
    """A button pushed in at t."""
    L.key(face, t - 0.06, scale=1.0)
    L.key(face, t, scale=k)
    L.key(face, t + 0.14, scale=1.0)


def hud_pad(x, y, t0, t1, k=0.62, gap=0.1):
    """The number pad from the games' hatch screen. Returns {label: (x, y, key)}."""
    root = L.empty((x, y, 0.22), L.Ctx.hud, name='Pad')
    rows = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['<', '0', 'OK']]
    w = 3 * k + 2 * gap + 0.36
    h = 4 * k + 3 * gap + 0.36
    L.pill(w, h, (0, 0, -0.02), L.toon('#fffaf0', 0.85), root, 0.06, r=0.25)
    L.pill(w + 0.2, h + 0.2, (0.06, -0.1, -0.08), L.toon(L.INK, 1.0), root, 0.06, r=0.3)
    pos = {}
    for ri, row in enumerate(rows):
        for ci, lab in enumerate(row):
            px, py = (ci - 1) * (k + gap), (1.5 - ri) * (k + gap)
            ok = lab == 'OK'
            key_ = L.empty((px, py, 0.06), root, name='Key')
            L.pill(k, k, (0, 0, 0), L.toon('#3fbf6a' if ok else '#ece6f6', 0.8), key_, 0.06, r=0.14)
            L.text(lab, k * (0.42 if ok else 0.62), (0, -0.02, 0.06), L.toon('#ffffff' if ok else L.INK, 0.6), 'chewy',
                   extrude=0.05, rot=(0, 0, 0), parent=key_)
            pos[lab] = (x + px, y + py, key_)
    L.hud_obj(root)
    L.pop(root, t0, 0.25, 1.0, out=t1 - 0.2, out_dur=0.2)
    return pos


def hud_question(body, t0, t1=None, color='#ffffff', plate='#2b2140', y=3.05, size=1.05, x=0.0):
    """A big times-tables question on a plate at the top of the screen."""
    root = L.empty((x, y, 0.1), L.Ctx.hud, name='Question')
    t = L.text(body, size, (0, 0, 0.3), L.toon(color, 0.6), rot=(0, 0, 0), parent=root, outline=L.INK,
               outline_w=0.07, extrude=0.12, max_w=12.0)
    w = L.local_width(t) + size * 1.3
    h = size * 1.45
    L.pill(w, h, (0, 0.02, 0), L.toon(plate, 0.8), root, 0.1)
    L.pill(w + 0.2, h + 0.2, (0.08, -0.12, -0.08), L.toon(L.INK, 1.0), root, 0.08)
    L.hud_obj(root)
    L.pop(root, t0, 0.25, 1.0, out=(t1 - 0.2) if t1 else None, out_dur=0.2)
    return root


def ask(q, a, t0, t_ans, t1, plate='#2b2140', y=3.05, x=0.0, size=1.05):
    """'7 × 8 = ?' that turns into '7 × 8 = 56' in green, with a ding."""
    hud_question('%s = ?' % q, t0, t_ans, plate=plate, y=y, x=x, size=size)
    hud_question('%s = %s' % (q, a), t_ans, t1, color='#d3f9d8', plate='#2b8a3e', y=y, x=x, size=size)
    H.sfx(t_ans, 'ding')


def hud_tag(body, t0, t1, x, y, color='#ffffff', plate='#2b2140', size=0.7):
    """A small label on a plate (a place name, a level)."""
    root = L.empty((x, y, 0.15), L.Ctx.hud, name='Tag')
    t = L.text(body, size, (0, 0, 0.3), L.toon(color, 0.6), 'chewy', rot=(0, 0, 0), parent=root, outline=L.INK,
               outline_w=0.07, extrude=0.1, max_w=9.0)
    w = L.local_width(t) + size * 1.2
    L.pill(w, size * 1.45, (0, 0.02, 0), L.toon(plate, 0.8), root, 0.1)
    L.pill(w + 0.18, size * 1.45 + 0.18, (0.07, -0.1, -0.08), L.toon(L.INK, 1.0), root, 0.08)
    L.hud_obj(root)
    L.pop(root, t0, 0.22, 1.0, out=t1 - 0.18, out_dur=0.18)
    return root


# ------------------------------------------------------------------ kids

def blocky_kid(c, parent=None, s=1.0, pack=None, hat='cap'):
    """A raider built from boxes, like Egg Heist's and Nest Raiders' rigs.
    Faces -Y with its feet on the origin. c: skin, hair, shirt, pants, shoe,
    hat colours. Returns its parts for animate_kid()."""
    root = L.empty((0, 0, 0), parent, name='Kid')
    sc = L.empty((0, 0, 0), root, scale=s, name='KidScale')
    body = L.empty((0, 0, 0), sc, name='KidBody')
    skin = L.mat(c['skin'], rough=0.6)
    legs, arms = [], []
    for sx in (-1, 1):
        hip = L.empty((sx * 0.13, 0, 0.62), body, name='Hip')
        L.box((0.2, 0.22, 0.5), (0, 0, -0.27), L.mat(c['pants'], rough=0.7), bevel=0.05, parent=hip)
        L.box((0.22, 0.32, 0.12), (0, -0.05, -0.56), L.mat(c['shoe'], rough=0.5), bevel=0.04, parent=hip)
        legs.append(hip)
    L.box((0.5, 0.3, 0.56), (0, 0, 0.9), L.mat(c['shirt'], rough=0.6), bevel=0.08, parent=body)
    if pack:
        L.box((0.38, 0.18, 0.42), (0, 0.23, 0.95), L.mat(pack, rough=0.6), bevel=0.06, parent=body)
    for sx in (-1, 1):
        sh = L.empty((sx * 0.33, 0, 1.12), body, name='Shoulder')
        L.box((0.15, 0.16, 0.3), (0, 0, -0.12), L.mat(c['shirt'], rough=0.6), bevel=0.05, parent=sh)
        L.box((0.13, 0.14, 0.24), (0, 0, -0.36), skin, bevel=0.05, parent=sh)
        arms.append(sh)
    head = L.empty((0, 0, 1.2), body, name='KidHead')
    L.box((0.52, 0.46, 0.46), (0, 0, 0.25), skin, bevel=0.12, parent=head)
    L.box((0.56, 0.5, 0.14), (0, 0.03, 0.47), L.mat(c['hair'], rough=0.7), bevel=0.05, parent=head)
    L.box((0.56, 0.12, 0.34), (0, 0.22, 0.32), L.mat(c['hair'], rough=0.7), bevel=0.04, parent=head)
    ink = L.mat('#1a1210', rough=0.3)
    for sx in (-1, 1):
        L.sphere(1, (sx * 0.11, -0.232, 0.28), ink, head, seg=10, scale=(0.045, 0.03, 0.06))
        L.sphere(1, (sx * 0.17, -0.228, 0.17), L.mat('#ff9aa8', rough=0.6), head, seg=8, scale=(0.05, 0.015, 0.025))
    L.tube([(-0.07, -0.24, 0.15), (0, -0.245, 0.12), (0.07, -0.24, 0.15)], 0.014, ink, head)
    hm = L.mat(c['hat'], rough=0.5)
    if hat == 'cap':
        L.box((0.58, 0.52, 0.14), (0, 0.0, 0.53), hm, bevel=0.06, parent=head)
        L.box((0.44, 0.26, 0.05), (0, -0.33, 0.48), hm, bevel=0.02, parent=head)
    return {'root': root, 'body': body, 'legs': legs, 'arms': arms, 'head': head}


def animate_kid(rig, pos, face, gait, arms, t0, t1, flip=None, sit=None):
    """Bake a kid: pos(t) -> (x, y, z); face(t) -> heading or None (turn the
    way it walks); gait(t) -> (steps a second, swing, crouch 0..1); arms(t)
    -> 'swing', 'carry' (an egg over the head), 'reach', 'cheer' or 'down'.
    flip(t): a somersault angle, round the kid's middle; sit(t) 0..1: sat on
    the ground, legs out in front."""
    flip = flip or (lambda t: 0.0)
    sit = sit or (lambda t: 0.0)
    f0, f1 = L.F(t0), L.F(t1)
    n = f1 - f0 + 1
    ts = [(f0 - 1 + i) / L.FPS for i in range(n)]
    heads, phases = [], []
    h, p = 0.0, 0.0
    for t in ts:
        fc = face(t)
        if fc is None:
            a, b = pos(t - 0.04), pos(t + 0.04)
            dx, dy = b[0] - a[0], b[1] - a[1]
            if dx * dx + dy * dy > 0.0009:
                h = heading(dx, dy)
        else:
            h = fc
        heads.append(h)
        p += 2 * PI * gait(t)[0] / L.FPS
        phases.append(p)

    def at(t):
        return max(0, min(n - 1, int(round(t * L.FPS)) - (f0 - 1)))

    L.bake(rig['root'], lambda t: {'loc': pos(t), 'rot': (0, 0, heads[at(t)])}, t0, t1, rot=True)

    def body(t):
        fr, amp, cr = gait(t)
        ph = phases[at(t)]
        f = flip(t)
        return {'loc': (0, 0.9 * math.sin(f), -0.18 * cr + 0.08 * amp * abs(math.sin(ph)) - 0.55 * sit(t) + 0.9 * (1 - math.cos(f))),
                'rot': (0.38 * cr + (0.18 if fr > 2 else 0.0) + f, 0, 0)}
    L.bake(rig['body'], body, t0, t1, rot=True)
    for i, leg in enumerate(rig['legs']):
        sgn = 1 if i == 0 else -1
        L.bake(leg, lambda t, sgn=sgn: {'rot': (sgn * gait(t)[1] * math.sin(phases[at(t)]) - 0.25 * gait(t)[2] - 1.45 * sit(t),
                                                0, -0.15 * sgn * sit(t))},
               t0, t1, rot=True, loc=False)
    for i, arm in enumerate(rig['arms']):
        sgn = 1 if i == 0 else -1
        side = -1 if i == 0 else 1

        def arm_rot(t, sgn=sgn, side=side):
            mode = arms(t)
            fr, amp, cr = gait(t)
            ph = phases[at(t)]
            if mode == 'carry':
                return {'rot': (-2.95, 0, side * 0.12)}
            if mode == 'reach':
                return {'rot': (-1.25, 0, side * 0.1)}
            if mode == 'cheer':
                return {'rot': (-2.7 + 0.3 * math.sin(t * 12 + sgn), 0, side * 0.35)}
            if mode == 'down':
                return {'rot': (0.15, 0, side * 0.08)}
            return {'rot': (-sgn * amp * 0.9 * math.sin(ph) - 0.5 * cr, 0, side * 0.08)}
        L.bake(arm, arm_rot, t0, t1, rot=True, loc=False)


# ------------------------------------------------------------------ Egg Heist's giant

def heist_giant(skin, shirt, s=1.0, horns=False, matf=None, eye='#ffffff'):
    """Egg Heist's guardian, built from boxes like the game's: a shirt-coloured
    body and legs, skin arms and a big square head, with shut eyes for
    sleeping and wide ones (and cross brows) for chasing. Faces -Y; feet on
    the origin. matf(colour) makes its materials (lit by default)."""
    mf = matf or (lambda c: L.mat(c, rough=0.75))
    root = L.empty((0, 0, 0), name='Guardian')
    sc = L.empty((0, 0, 0), root, scale=s, name='GScale')
    legs, arms = [], []
    for sx in (-1, 1):
        hip = L.empty((sx * 0.45, 0, 1.2), sc, name='GHip')
        L.box((0.6, 0.6, 1.2), (0, 0, -0.6), mf(shirt), bevel=0.08, parent=hip)
        legs.append(hip)
    L.box((1.9, 1.2, 2.0), (0, 0, 2.1), mf(shirt), bevel=0.14, parent=sc)
    for sx in (-1, 1):
        sh = L.empty((sx * 1.2, 0, 3.0), sc, name='GArm')
        L.box((0.5, 0.5, 1.5), (0, 0, -0.7), mf(skin), bevel=0.1, parent=sh)
        arms.append(sh)
    head = L.empty((0, 0, 3.6), sc, name='GHead')
    L.box((1.4, 1.3, 1.25), (0, 0, 0), mf(skin), bevel=0.16, parent=head)
    dark = L.mat('#2b1d16', rough=0.5)
    shut = L.empty((0, 0, 0), head, name='Shut')
    opened = L.empty((0, 0, 0), head, name='Open')
    for sx in (-1, 1):
        L.box((0.38, 0.08, 0.09), (sx * 0.33, -0.66, 0.08), dark, bevel=0.02, parent=shut)
        L.sphere(0.21, (sx * 0.33, -0.6, 0.12), L.mat(eye, rough=0.2, emit=0.4 if eye != '#ffffff' else 0.0), opened, seg=16)
        L.sphere(0.1, (sx * 0.33, -0.78, 0.12), dark, opened, seg=10)
        L.box((0.44, 0.1, 0.11), (sx * 0.33, -0.68, 0.38), dark, bevel=0.02, rot=(0, sx * 0.28, 0), parent=opened)
    L.box((0.6, 0.1, 0.12), (0, -0.66, -0.34), L.mat('#3a241c', rough=0.5), bevel=0.02, parent=head)
    if horns:
        for sx in (-1, 1):
            L.cone(0.16, 0.6, (sx * 0.5, 0, 0.82), L.mat('#f0e6d8', rough=0.5), rot=(0, sx * 0.3, 0), parent=head, seg=10)
    return {'root': root, 'legs': legs, 'arms': arms, 'head': head, 'shut': shut, 'open': opened, 's': s}


def animate_heist_giant(g, pos, face, lie, run, arms_up, t0, t1, eyes_open=()):
    """pos(t) feet on the ground; face(t) heading; lie(t) 1 flat out asleep,
    0 on its feet; run(t) 0..1 how hard it runs; arms_up(t) 0..1 arms raised
    for a stomp. eyes_open: times the eyes swap (starting shut)."""
    s = g['s']

    def root(t):
        k = lie(t)
        p = pos(t)
        bob = 0.15 * s * run(t) * abs(math.sin(t * 11))
        return {'loc': (p[0], p[1], p[2] + 0.9 * s * k + bob), 'rot': (-1.35 * k, 0, face(t))}
    L.bake(g['root'], root, t0, t1, rot=True)
    for i, leg in enumerate(g['legs']):
        sgn = 1 if i == 0 else -1
        L.bake(leg, lambda t, sgn=sgn: {'rot': (sgn * 0.85 * run(t) * math.sin(t * 11), 0, 0)}, t0, t1, rot=True, loc=False)
    for i, arm in enumerate(g['arms']):
        sgn = 1 if i == 0 else -1
        side = -1 if i == 0 else 1
        L.bake(arm, lambda t, sgn=sgn, side=side: {
            'rot': (-sgn * 1.0 * run(t) * math.sin(t * 11) * (1 - arms_up(t)) - 2.7 * arms_up(t) + 0.1 * (1 - run(t)),
                    0, side * (0.1 + 0.25 * arms_up(t)))}, t0, t1, rot=True, loc=False)
    vis(g['shut'], True, list(eyes_open))
    vis(g['open'], False, list(eyes_open))


def heist_head(pos, face, lie, s):
    """Where a heist giant's head is (world), for z's, rings and !s."""
    def fn(t):
        k = lie(t)
        p = pos(t)
        a = 1.35 * k
        z0 = 3.6 * s
        ly, lz = z0 * math.sin(a), z0 * math.cos(a)
        th = face(t)
        return (p[0] - ly * math.sin(th), p[1] + ly * math.cos(th), p[2] + 0.9 * s * k + lz)
    return fn


def heist_above(pos, face, lie, s, d):
    """A point d past the top of a heist giant's head, whichever way it lies."""
    head = heist_head(pos, face, lie, s)

    def fn(t):
        a, th = 1.35 * lie(t), face(t)
        h = head(t)
        return (h[0] - d * math.sin(a) * math.sin(th), h[1] + d * math.sin(a) * math.cos(th), h[2] + d * math.cos(a))
    return fn


def alert_ring(pos_fn, alert, t0, t1, s=1.0):
    """The ring over a sleeping giant that fills, from yellow to red, as it
    hears you. alert(t) 0..1."""
    rings = []
    for col in ('#ffd23f', '#ff9a2e', '#ff4d4d'):
        r = L.empty(pos_fn(t0), name='AlertRing')
        L.torus(0.5, 0.1, (0, 0, 0), L.glow(col, 2.2), parent=r, seg=32)
        no_shadow(r)
        L.spin(r, 0.08, axis=2)
        rings.append(r)

    def band(a):
        return 0 if a < 0.4 else 1 if a < 0.75 else 2
    for i, r in enumerate(rings):
        L.bake(r, lambda t, i=i: {'loc': pos_fn(t),
                                  'scale': (s * (0.6 + 1.1 * alert(t)) if (t0 <= t <= t1 and band(alert(t)) == i) else 0.0001)},
               0.0, END, step=1, scale=True)
    return rings


def critter(kind, loc, parent=None, s=1.0):
    """Small pen animals, facing -Y."""
    root = L.empty(loc, parent, scale=s, name='Animal')
    cols = {'chick': ('#ffe066', '#ff922b'), 'bunny': ('#f8f9fa', '#ffa8a8'), 'pup': ('#e8b27a', '#8a5a3a'),
            'frog': ('#69db7c', '#2b8a3e'), 'turtle': ('#9be07a', '#3f8a5a'), 'dragon': ('#9775fa', '#fcc419'),
            'gold': ('#ffd43b', '#ff922b'), 'lamb': ('#fbf6ee', '#3b3030'), 'fox': ('#ff9a3c', '#fff1de')}
    a, b = cols[kind]
    ma, mb = L.mat(a, rough=0.6), L.mat(b, rough=0.5)
    if kind == 'gold':
        ma = L.mat(a, rough=0.3, emit=0.6)
    L.sphere(1, (0, 0, 0.42), ma, root, seg=18, scale=(0.42, 0.4, 0.4))
    L.sphere(0.32, (0, -0.15, 0.9), ma, root, seg=18)
    for sx in (-1, 1):
        L.sphere(0.06, (sx * 0.12, -0.42, 0.98), L.mat('#14161c', rough=0.2), root, seg=8)
    if kind in ('chick', 'gold'):
        L.cone(0.08, 0.18, (0, -0.5, 0.88), mb, (PI / 2, 0, 0), root, seg=8)
        for sx in (-1, 1):
            L.sphere(1, (sx * 0.4, 0, 0.45), ma, root, seg=10, scale=(0.08, 0.22, 0.16))
        if kind == 'gold':
            for j in range(3):
                L.cone(0.06, 0.2, ((j - 1) * 0.1, -0.1, 1.25), L.mat('#fff3bf', emit=1.5), (0, (j - 1) * 0.4, 0), root, seg=6)
    elif kind in ('bunny', 'lamb'):
        for sx in (-1, 1):
            if kind == 'bunny':
                L.sphere(1, (sx * 0.13, -0.1, 1.35), ma, root, seg=10, scale=(0.08, 0.05, 0.3))
                L.sphere(1, (sx * 0.13, -0.14, 1.35), mb, root, seg=10, scale=(0.04, 0.02, 0.22))
            else:
                L.sphere(1, (sx * 0.3, -0.12, 1.0), mb, root, seg=10, scale=(0.12, 0.05, 0.07))
        L.sphere(0.05, (0, -0.47, 0.88), mb, root, seg=8)
    elif kind in ('pup', 'fox'):
        L.sphere(1, (0, -0.42, 0.84), ma if kind == 'pup' else mb, root, seg=12, scale=(0.14, 0.12, 0.1))
        L.sphere(0.045, (0, -0.55, 0.86), L.mat('#14161c', rough=0.3), root, seg=8)
        for sx in (-1, 1):
            if kind == 'pup':
                L.sphere(1, (sx * 0.3, -0.08, 0.92), mb, root, seg=10, scale=(0.08, 0.1, 0.22))
            else:
                L.cone(0.11, 0.26, (sx * 0.17, -0.1, 1.24), ma, (0, sx * 0.3, 0), root, seg=6)
    elif kind == 'frog':
        for sx in (-1, 1):
            L.sphere(0.12, (sx * 0.15, -0.25, 1.18), ma, root, seg=10)
            L.sphere(0.06, (sx * 0.15, -0.35, 1.2), L.mat('#14161c'), root, seg=8)
    elif kind == 'turtle':
        L.sphere(1, (0, 0.05, 0.5), mb, root, seg=16, scale=(0.5, 0.5, 0.36))
    elif kind == 'dragon':
        for sx in (-1, 1):
            L.cone(0.07, 0.3, (sx * 0.14, -0.05, 1.27), mb, (0, sx * 0.3, 0), root, seg=8)
            w = L.box((0.5, 0.05, 0.35), (sx * 0.5, 0.15, 0.7), mb, bevel=0.05, parent=root)
            w.rotation_euler = (0, sx * 0.5, 0)
            L.drive(w, 'rotation_euler', 1, '%f+0.4*sin(frame*0.6)' % (sx * 0.5))
        L.sphere(1, (0, -0.42, 0.86), ma, root, seg=10, scale=(0.18, 0.12, 0.12))
    return root


def hatch_egg(loc, color, t_wobble, t_crack, t_pop, s=1.0, crack='#5c3a20', spots=None, spot_emit=0.0, emit=0.0,
              ink=None):
    """A big egg on a stump that wobbles, cracks round its middle and pops
    its top off. Returns the holder. ink: outline width (Egg Deeps' cel
    look), added before the pieces are keyed."""
    hatch = L.empty(loc, name='HatchEgg')
    L.bake(hatch, lambda t: {'rot': (0, 0.25 * math.sin(t * 22) * H.span(t, t_wobble, t_wobble + 0.25) * (t < t_pop), 0)},
           t_wobble - 0.1, t_pop + 0.1, rot=True, loc=False)
    bottom = L.empty((0, 0, 0), hatch)
    L.sphere(1, (0, 0, 0.42 * s), L.mat(color, rough=0.45, emit=emit), bottom, seg=28, scale=(0.48 * s, 0.48 * s, 0.55 * s))
    top = L.empty((0, 0, 0.75 * s), hatch)
    L.sphere(1, (0, 0, 0.0), L.mat(color, rough=0.45, emit=emit), top, seg=28, scale=(0.48 * s, 0.48 * s, 0.38 * s))
    if spots:
        sm = L.mat(spots, rough=0.5, emit=spot_emit)
        rnd = random.Random(int(t_pop * 100))
        for i in range(14):
            a = rnd.uniform(0, 2 * PI)
            z = rnd.uniform(0.12, 1.05)
            if z < 0.75:
                rr = 0.48 * math.sqrt(max(0.0, 1 - ((z - 0.42) / 0.55) ** 2))
                L.sphere(0.07 * s, (rr * s * math.cos(a), rr * s * math.sin(a), z * s), sm, bottom, seg=8)
            else:
                zz = z - 0.75
                rr = 0.48 * math.sqrt(max(0.0, 1 - (zz / 0.38) ** 2))
                L.sphere(0.07 * s, (rr * s * math.cos(a), rr * s * math.sin(a), zz * s), sm, top, seg=8)
    if ink:
        ink_outline(hatch, ink)
    cr = L.empty((0, 0, 0), top)
    zz = [(0.49 * s * math.cos(2 * PI * k / 24), 0.49 * s * math.sin(2 * PI * k / 24), (-0.04 + (0.07 if k % 2 else -0.04)) * s)
          for k in range(25)]
    L.tube(zz, 0.025 * s, L.mat(crack, rough=0.6), cr)
    L.pop(cr, t_crack, 0.2, 1.0)
    L.bake(top, lambda t: {'loc': (1.6 * s * H.span(t, t_pop, t_pop + 0.6), 0,
                                   0.75 * s + 2.0 * s * math.sin(PI * H.span(t, t_pop, t_pop + 0.6))),
                           'rot': (0, 2.5 * H.span(t, t_pop, t_pop + 0.6), 0)}, t_pop - 0.1, t_pop + 0.7, rot=True)
    L.key(top, t_pop + 0.6, scale=1.0)
    L.key(top, t_pop + 0.8, scale=0.0001)
    L.key(bottom, t_pop + 0.05, scale=1.0)
    L.key(bottom, t_pop + 0.25, scale=0.0001)
    return hatch


# ================================================================== Egg Heist 3D
# Story: you grab an egg and the giant wakes (UH OH) and takes it back
# (CAUGHT!) - NEW PLAN: creep with the stick, tap E to grab, RUN for the pen,
# where giants never go (SAFE!) - answer 7 x 8 to hatch it - more heists in the
# Sun Dunes and Frostpeak, two eggs at once - a pen full of animals - the music
# stops at Starfall Station, where the giants never fully sleep - can YOU
# sneak past them?

HEIST_PIP = dict(skin='#f6c49a', hair='#3b2a20', shirt='#ef5d5d', pants='#2f4a7a', shoe='#f2f2f2', hat='#ffc531')

# where the far-away sets are: under the meadow and well apart, each in its
# own sky
DUNES = (400.0, 0.0, -300.0)
FROST = (-400.0, 0.0, -300.0)
STAR = (0.0, 400.0, -300.0)


def heist_pen(R=4.5):
    """The pen in the middle of the meadow: posts with a gap for the gate
    (towards +Y), and the hatching stump with its ring of straw."""
    L.disc(R, (0, 0, 0.02), L.mat('#caa36a', rough=0.95)).visible_shadow = False
    wood = L.mat('#8a5f3a', rough=0.8)
    n = 26
    for i in range(n):
        a = 2 * PI * i / n
        if 1.2 < a < 1.95:
            continue
        L.cyl(0.12, 1.1, (R * math.cos(a), R * math.sin(a), 0.55), wood, seg=8)
        a2 = a + PI / n
        if 1.2 < a + 2 * PI / n < 1.95:
            continue
        for z in (0.48, 0.85):
            L.box((0.09, 2 * PI * R / n + 0.06, 0.1), (R * math.cos(a2), R * math.sin(a2), z), wood, bevel=0.02,
                  rot=(0, 0, a2))
    L.cyl(1.0, 0.26, (0, 0, 0.13), L.mat('#9a6b42', rough=0.85), seg=16)
    L.cyl(1.02, 0.08, (0, 0, 0.28), L.mat('#d8b07a', rough=0.8), seg=16)
    L.torus(1.25, 0.18, (0, 0, 0.12), L.mat('#e3c37a', rough=0.95), seg=32)


def biome_props(center, kind, n, r0, r1, seed, keep_out=()):
    """Scatter a biome's cover: trees, cacti, pines or crystals."""
    rnd = random.Random(seed)
    cx, cy, cz = center
    done = 0
    tries = 0
    while done < n and tries < n * 20:
        tries += 1
        a, d = rnd.uniform(0, 2 * PI), rnd.uniform(r0, r1)
        x, y = cx + d * math.cos(a), cy + d * math.sin(a)
        if any(math.hypot(x - kx, y - ky) < kr for kx, ky, kr in keep_out):
            continue
        done += 1
        h = rnd.uniform(2.4, 3.6)
        if kind == 'tree':
            L.tree((x, y, cz), h, leaf=rnd.choice(['#3f8f3a', '#4a9a40', '#378232']), trunk='#6b4a2f')
        elif kind == 'pine':
            L.tree((x, y, cz), h * 1.2, leaf=rnd.choice(['#2f6b55', '#3a7a62']), trunk='#5a4432', kind='pine')
            L.cone(0.33 * h * 1.2, 0.18 * h, (x, y, cz + 1.12 * h * 1.2), L.mat('#f4f8fc', rough=0.9), seg=12)
        elif kind == 'cactus':
            g = L.mat('#4f9a5a', rough=0.7)
            L.cyl(0.28, h * 0.6, (x, y, cz + h * 0.3), g, seg=12)
            L.sphere(0.28, (x, y, cz + h * 0.6), g, seg=12)
            for sx in (-1, 1):
                if rnd.random() < 0.7:
                    zz = cz + h * rnd.uniform(0.25, 0.4)
                    L.cyl(0.16, 0.5, (x + sx * 0.42, y, zz + 0.25), g, seg=10)
                    L.sphere(0.16, (x + sx * 0.42, y, zz + 0.5), g, seg=10)
                    L.box((0.3, 0.28, 0.26), (x + sx * 0.24, y, zz), g, bevel=0.1)
        elif kind == 'crystal':
            col = rnd.choice(['#8f6bff', '#b49aff', '#6af0ff'])
            for j in range(3):
                L.cone(0.35 * (1 - 0.25 * j), h * (0.9 - 0.25 * j),
                       (x + 0.35 * (j - 1), y + 0.2 * (j % 2), cz + h * (0.45 - 0.12 * j)),
                       L.glow(col, 1.6 - 0.4 * j), rot=(0.3 * (j - 1), 0.2 * (j - 1), 0), seg=6)


def rocks(center, n, r0, r1, color, seed):
    rnd = random.Random(seed)
    cx, cy, cz = center
    for i in range(n):
        a, d = rnd.uniform(0, 2 * PI), rnd.uniform(r0, r1)
        L.sphere(1, (cx + d * math.cos(a), cy + d * math.sin(a), cz + 0.1), L.mat(color, rough=1), seg=12,
                 scale=(rnd.uniform(0.5, 1.1), rnd.uniform(0.5, 1.0), rnd.uniform(0.3, 0.6)))


@ad('3x3-eggs-3d', title='Egg Heist 3D', url='3x3-eggs-3d/', icon='3x3-eggs-3d', tint='#3b2a7a', tint2='#6f5bd3',
    seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook="Shhh... don't wake the giant!",
    end_voice="Play Egg Heist now. It's free!",
    music=dict(bpm=104, root=57, minor=True, seed=3, lead='tri', swing=0.25),
    bloom=dict(threshold=0.9, strength=0.7, size=0.7), poster=10.3)
def egg_heist_story():
    L.sky('#7cc4f6', '#d6efff', ambient='#cfe6ff', strength=1.1)
    L.sun((0.85, 0.1, 0.5), energy=3.2, color='#fff3dc')

    # ---- Meadow Hollow: the pen in the middle, a nest out on the rim
    ground((0, 0, 0), 70, '#6cc059', '#58a647', n=26, seed=4)
    heist_pen(4.5)
    NEST = (0.4, 15.6, 0.0)
    nest(NEST, 1.0)
    for k, (ox, oy, col) in enumerate([(-0.4, 0.25, '#fff4e0'), (0.35, 0.3, '#d3f9d8')]):
        egg((NEST[0] + ox, NEST[1] + oy, 0.22), col, seed=k + 3)
    biome_props((0, 0, 0), 'tree', 26, 19, 34, 7, keep_out=[(0, -12, 9)])
    L.tree((-7.5, 4.5, 0), 3.4, leaf='#4a9a40', trunk='#6b4a2f')
    L.tree((-8.5, 15.0, 0), 3.2, leaf='#378232', trunk='#6b4a2f')
    rocks((0, 0, 0), 10, 7, 18, '#9aa3ab', 5)
    rnd = random.Random(9)
    for i in range(90):
        x, y = rnd.uniform(-14, 14), rnd.uniform(-8, 22)
        if math.hypot(x, y) < 5 or math.hypot(x - NEST[0], y - NEST[1]) < 1.6:
            continue
        L.cyl(0.03, 0.3, (x, y, 0.15), L.mat('#2f9e44', rough=0.8), seg=5)
        L.sphere(0.1, (x, y, 0.32), L.mat(rnd.choice(['#ff8fab', '#ffd43b', '#ffffff', '#b197fc']), rough=0.6), seg=8)

    # ---- the giant beside the nest, lying flat out, head away from the pen
    S = 1.25
    gm = heist_giant('#b06a4a', '#7d4a33', S)
    GF = (-3.4, 10.0, 0.0)

    def g_pos(t):
        if t < 1.3 or t >= 15.5:
            return GF
        if t < 3.9:   # gets up, lunges after you
            return H.lerp(GF, (-0.9, 9.9, 0.0), H.span(t, 1.9, 3.0))
        if t < 9.6:
            return GF
        if t < 11.3:  # the chase, to the pen's gate and no further
            return ease_keys([(9.6, GF), (10.5, (-1.4, 7.6, 0.0)), (11.3, (-0.2, 5.7, 0.0))], smooth=False)(t)
        if t < 12.9:
            return (-0.2, 5.7, 0.0)
        return H.lerp((-0.2, 5.7, 0.0), (-2.4, 9.6, 0.0), H.span(t, 12.9, 15.4))

    def g_face(t):
        if t < 1.25 or t >= 15.5:
            return 0.0
        if t < 3.9:      # turns round to the thief
            return (PI / 2) * H.span(t, 1.25, 1.85)
        if t < 9.6:
            return 0.0
        if t < 11.3:
            return 0.6
        if t < 12.9:
            return 0.15
        return H.lerp(0.15, heading(-2.2, 3.9), H.span(t, 12.9, 13.4))   # and stomps off home

    def g_lie(t):
        if t < 3.9:
            return 1.0 - H.span(t, 1.25, 1.85)
        if t < 9.2 or t >= 15.5:
            return 1.0
        return 1.0 - H.span(t, 9.2, 9.6)

    def g_run(t):
        if 1.9 <= t < 3.0 or 9.6 <= t < 11.3:
            return 1.0
        if 12.9 <= t < 15.5:
            return 0.45
        return 0.0

    def g_arms(t):
        if 2.75 <= t < 3.3:
            return math.sin(PI * H.span(t, 2.75, 3.3))
        if 11.3 <= t < 12.6:
            return 0.5 + 0.5 * math.sin((t - 11.3) * 8)
        return 0.0
    animate_heist_giant(gm, g_pos, g_face, g_lie, g_run, g_arms, 0.0, END, eyes_open=(0.95, 3.9, 9.15))
    g_head = heist_head(g_pos, g_face, g_lie, S)
    snore(g_head, 0.0, 0.95, every=0.6)
    snore(g_head, 5.0, 9.1, every=0.75)
    g_top = heist_above(g_pos, g_face, g_lie, S, 2.1)
    bang(g_top, 0.95, 3.8)
    bang(g_top, 9.15, 11.4)
    alert_ring(lambda t: add(g_head(t), (0, -0.3, 1.5)),
               lambda t: 0.15 + 0.2 * H.span(t, 5.4, 8.6) - 0.1 * H.span(t, 6.6, 7.4), 5.3, 9.1, 1.2)

    # ---- the kid: Pip, red shirt and a yellow cap
    kid = blocky_kid(HEIST_PIP)
    K0 = (1.35, 14.75, 0.0)
    creep = ease_keys([(5.0, (3.7, 6.2, 0.0)), (6.9, (2.9, 10.2, 0.0)), (8.75, (1.5, 14.45, 0.0))], smooth=False)
    run = ease_keys([(9.35, (1.5, 14.45, 0.0)), (10.35, (1.3, 8.6, 0.0)), (11.0, (0.15, 4.4, 0.0)),
                     (11.4, (0.5, 1.9, 0.0))], smooth=False)

    def dunes_path(t):
        return add(DUNES, H.lerp((4.2, -1.0, 0.0), (1.6, 6.0, 0.0), H.span(t, 15.5, 16.75, smooth=False)))

    def frost_path(t):
        return add(FROST, H.lerp((1.4, 9.0, 0.0), (1.0, 1.0, 0.0), H.span(t, 17.0, 18.6, smooth=False)))

    def k_pos(t):
        if t < 1.7:
            return K0
        if t < 3.0:
            return H.lerp(K0, (1.25, 9.4, 0.0), H.span(t, 1.7, 3.0, smooth=False))
        if t < 3.9:
            return (1.25, 9.4, 0.0)
        if t < 5.0:
            return (3.7, 6.2, 0.0)
        if t < 8.75:
            return creep(t)
        if t < 9.35:
            return (1.5, 14.45, 0.0)
        if t < 11.4:
            return run(t)
        if t < 12.4:
            return (0.5, 1.9, 0.0)
        if t < 15.5:
            return (0.75, 0.45, 0.32)
        if t < 17.0:
            return dunes_path(t)
        if t < 18.6:
            return frost_path(t)
        if t < 19.6:
            return (0.0, 0.3, 0.32)
        return add(STAR, (3.6, 5.2, 0.0))

    def k_face(t):
        if t < 1.7:
            return heading(NEST[0] - K0[0], NEST[1] - K0[1])
        if 3.0 <= t < 3.9:
            return heading(-1.0, 0.3)
        if 8.75 <= t < 9.35:
            return heading(NEST[0] - 1.5, NEST[1] - 14.45)
        if 11.4 <= t < 12.4:
            return PI
        if 12.4 <= t < 15.5 or 18.6 <= t < 19.6:
            return 0.0
        if t >= 19.6:
            return heading(-1.0, 1.0)
        return None

    def k_gait(t):
        if 1.7 <= t < 3.0 or 9.35 <= t < 11.4 or 17.0 <= t < 18.6:
            return (2.8, 0.95, 0.0)
        if 5.0 <= t < 8.75 or 15.5 <= t < 16.75:
            return (1.4, 0.35, 1.0)
        if t >= 19.6:
            return (0.0, 0.0, 1.0)
        return (0.0, 0.0, 0.0)

    def k_arms(t):
        if 0.35 <= t < 0.55 or 8.85 <= t < 9.15:
            return 'reach'
        if 0.55 <= t < 3.0 or 9.15 <= t < 12.4 or 17.0 <= t < 18.6:
            return 'carry'
        if 3.0 <= t < 3.9:
            return 'down'
        if 14.45 <= t < 15.5 or 18.6 <= t < 19.6:
            return 'cheer'
        return 'swing'
    animate_kid(kid, k_pos, k_face, k_gait, k_arms, 0.0, END)

    # the egg in your hands: grabbed, lost, grabbed again
    E_NEST = (NEST[0], NEST[1] - 0.3, 0.22)

    def over(t):
        return add(k_pos(t), (0.0, 0.0, 1.9 - 0.25 * k_gait(t)[2]))

    def e_pos(t):
        if t < 0.55:
            return E_NEST
        if t < 0.8:
            return H.lerp(E_NEST, over(0.8), H.span(t, 0.55, 0.8))
        if t < 3.0:
            return over(t)
        if t < 3.6:
            k = H.span(t, 3.0, 3.6, smooth=False)
            p = H.lerp(over(3.0), E_NEST, k)
            return (p[0], p[1], p[2] + 4.0 * math.sin(PI * k))
        if t < 9.15:
            return E_NEST
        if t < 9.35:
            return H.lerp(E_NEST, over(9.35), H.span(t, 9.15, 9.35))
        if t < 12.4:
            return over(t)
        return E_NEST
    e1 = egg(E_NEST, '#ffe3e3', '#e599a8', seed=11)
    L.bake(e1, lambda t: {'loc': e_pos(t)}, 0.0, END)
    vis(e1, True, [12.4])

    # ---- the hatch, on the stump
    he = hatch_egg((-0.2, -0.25, 0.32), '#ffe3e3', 13.95, 14.2, 14.42, s=0.85, crack='#8a3a4a')
    vis(he, False, [12.4], 1.0)
    chick = critter('chick', (-0.2, -0.25, 0.32), s=1.1)
    L.pop(chick, 14.44, 0.35, 1.1)
    L.bob(chick, 0.15, 0.3, base=0.32)
    star_burst(14.44, (-0.2, -0.6, 1.4), n=10, r=2.0, size=0.3)

    # ---- the pen party: everything you have hatched, earning coins
    party = [('bunny', -2.2, -1.2), ('frog', 2.3, -1.5), ('pup', -2.9, 1.1), ('turtle', 2.8, 0.9),
             ('dragon', -1.4, 2.4), ('lamb', 1.6, 2.6), ('fox', -3.2, -0.2), ('gold', 1.4, -2.6),
             ('chick', -0.9, -2.9), ('bunny', 3.3, -0.4)]
    spots = []
    for i, (kind, x, y) in enumerate(party):
        a = critter(kind, (x, y, 0.0), s=0.9)
        a.rotation_euler = (0, 0, heading(-x * 0.3, -1.0))
        L.pop(a, 18.62 + 0.05 * i, 0.3, 0.9)
        L.bob(a, 0.18, 0.28 + 0.03 * i, phase=i, base=0.0)
        spots.append((x, y, 1.3))
    coin_fountain(18.75, 19.6, spots, every=0.09)

    # ---- the Sun Dunes: sneaking right past a giant
    sky_dome(DUNES, 60, '#ffc27a', '#ffe6bd', mid='#ffd9a0')
    ground(DUNES, 40, '#e8c887', '#d6b170', n=18, seed=12)
    biome_props(DUNES, 'cactus', 18, 9, 26, 13, keep_out=[(DUNES[0], DUNES[1] - 12, 9)])
    rocks(DUNES, 8, 6, 20, '#c2a071', 14)
    dn = add(DUNES, (1.6, 8.8, 0.0))
    nest(dn, 1.0)
    for k, (ox, oy, col) in enumerate([(-0.3, 0.2, '#ffe8cc'), (0.35, 0.25, '#d0ebff'), (0.0, -0.3, '#fff3bf')]):
        egg((dn[0] + ox, dn[1] + oy, dn[2] + 0.22), col, seed=k + 21)
    gd = heist_giant('#d08a4a', '#9b5f2e', S)
    GD = add(DUNES, (-1.2, 2.6, 0.0))
    animate_heist_giant(gd, lambda t: GD, lambda t: 0.0, lambda t: 1.0, lambda t: 0.0, lambda t: 0.0, 0.0, END)
    dh = heist_head(lambda t: GD, lambda t: 0.0, lambda t: 1.0, S)
    snore(dh, 15.3, 17.0, every=0.55)
    alert_ring(lambda t: add(dh(t), (0, -0.3, 1.5)), lambda t: 0.12 + 0.1 * math.sin(t * 3), 15.5, 17.0, 1.2)

    # ---- Frostpeak: running home with two eggs (a bigger basket)
    sky_dome(FROST, 60, '#a9d3f5', '#eef6ff', mid='#d6ecff')
    ground(FROST, 40, '#eaf2f8', '#d2e2ef', n=18, seed=15)
    biome_props(FROST, 'pine', 20, 8, 26, 16, keep_out=[(FROST[0], FROST[1] - 10, 10)])
    rocks(FROST, 8, 6, 20, '#b9c6d2', 17)
    gf = heist_giant('#7fa6c8', '#4b6f91', S, horns=True)
    GFP = add(FROST, (-2.2, 14.0, 0.0))
    animate_heist_giant(gf, lambda t: H.lerp(GFP, add(FROST, (-0.6, 6.5, 0.0)), H.span(t, 17.0, 18.6, smooth=False)),
                        lambda t: heading(0.2, -1.0), lambda t: 0.0, lambda t: 1.0, lambda t: 0.0, 0.0, END,
                        eyes_open=(0.01,))
    for j, col in enumerate(('#d0ebff', '#e5dbff')):
        e2 = egg((0, 0, 0), col, '#748ffc', seed=31 + j)
        L.bake(e2, lambda t, j=j: {'loc': add(frost_path(t), (-0.22 + 0.44 * j, 0.0, 2.05 + 0.08 * j))}, 16.9, 18.7)
        vis(e2, False, [17.0, 18.6])

    # ---- Starfall Station: they never fully sleep
    sky_dome(STAR, 60, '#120a2e', '#2a1c52', mid='#1b1038')
    srnd = random.Random(41)
    for i in range(70):
        a, e = srnd.uniform(0, 2 * PI), srnd.uniform(0.08, 1.3)
        L.sphere(srnd.uniform(0.12, 0.3), (STAR[0] + 56 * math.cos(a) * math.cos(e), STAR[1] + 56 * math.sin(a) * math.cos(e),
                                           STAR[2] + 56 * math.sin(e)), L.glow('#ffffff', 3), seg=6)
    ground(STAR, 40, '#3b2a66', '#2f2154', n=18, seed=18, unlit=True)
    biome_props(STAR, 'crystal', 16, 7, 24, 19, keep_out=[(STAR[0] + 2, STAR[1] - 2, 7)])
    L.sphere(5, add(STAR, (-22, 40, 18)), L.glow('#ffd8f0', 1.5), seg=24)
    sn = add(STAR, (1.6, 9.6, 0.0))
    nest(sn, 1.0, color='#5b4a8a')
    egg((sn[0], sn[1] - 0.2, sn[2] + 0.22), '#e5dbff', '#b06bff', s=1.1, emit=0.6, seed=44)
    gs = heist_giant('#6f5fd0', '#3f3290', S, horns=True)
    GS = add(STAR, (-2.2, 3.6, 0.0))
    s_lie = lambda t: 1.0 - 0.55 * H.span(t, 21.15, 21.5)
    animate_heist_giant(gs, lambda t: GS, lambda t: -0.25, s_lie, lambda t: 0.0, lambda t: 0.0, 0.0, END,
                        eyes_open=(20.55,))
    sh = heist_head(lambda t: GS, lambda t: -0.25, s_lie, S)
    snore(sh, 19.4, 20.5, every=0.5)
    star_crystal = L.empty(add(STAR, (2.9, 6.4, 0.0)))
    for j, (dx, hh) in enumerate([(0.0, 2.6), (0.5, 1.8), (-0.45, 1.5)]):
        L.cone(0.45, hh, (dx, 0.1 * j, hh / 2), L.glow('#b49aff', 1.4), rot=(0, 0.25 * (j - 1), 0), parent=star_crystal, seg=6)
    bang(heist_above(lambda t: GS, lambda t: -0.25, s_lie, S, 2.1), 20.6, END)

    # ---- camera
    def kidcam(off, look):
        return lambda t: (add(k_pos(t), off), add(k_pos(t), look))

    def fixed(c, g):
        return lambda t: (c, g)

    H.shots(
        (0.0, H.dolly((4.7, 12.0, 2.7), (4.1, 12.6, 2.4), (0.3, 15.0, 1.0), (0.4, 15.0, 1.1), 0.0, 0.95)),
        (0.95, H.dolly((-3.4, 12.4, 6.3), (-3.4, 12.7, 5.9), (-3.4, 14.3, 2.6), (-3.4, 14.3, 2.6), 0.95, 1.45)),
        (1.45, fixed((3.6, 6.8, 0.8), (-1.6, 11.8, 3.6))),
        (2.3, kidcam((5.0, -7.4, 3.0), (-1.6, 2.0, 2.0))),
        (5.0, kidcam((2.4, -4.6, 2.8), (-1.3, 3.4, 0.7))),
        (8.75, fixed((3.6, 11.6, 2.1), (-0.9, 15.0, 1.7))),
        (9.75, lambda t: ((k_pos(t)[0] + 8.5, k_pos(t)[1] + 0.8, 2.6), (k_pos(t)[0] - 1.6, k_pos(t)[1] + 1.4, 2.4))),
        (11.45, fixed((1.9, -3.4, 1.4), (-0.2, 5.0, 2.9))),
        (12.4, H.dolly((0.45, -4.4, 1.6), (0.35, -3.9, 1.5), (0.15, 0.2, 0.95), (0.1, 0.2, 0.95), 12.4, 15.5)),
        (15.5, kidcam((3.6, -3.4, 2.6), (-2.2, 3.4, 0.9))),
        (17.0, kidcam((0.6, -6.0, 1.6), (1.8, 3.0, 2.0))),
        (18.6, H.dolly((0.0, -9.8, 5.6), (0.0, -8.6, 4.9), (0.0, 0.2, 0.7), (0.0, 0.2, 0.8), 18.6, 19.6)),
        (19.6, H.dolly(add(STAR, (1.2, -4.8, 6.4)), add(STAR, (0.4, -3.0, 5.6)), add(STAR, (-2.0, 7.4, 2.0)),
                       add(STAR, (-2.0, 7.4, 2.2)), 19.6, 21.1)),
        (21.1, H.dolly(add(STAR, (-0.6, -0.4, 4.4)), add(STAR, (-0.8, 0.4, 4.4)), add(STAR, (-1.3, 7.4, 2.6)),
                       add(STAR, (-1.5, 6.1, 3.7)), 21.1, 21.6)),
        (22.7, H.dolly(add(STAR, (7.2, -3.2, 2.6)), add(STAR, (6.0, -1.8, 2.4)), add(STAR, (-1.0, 6.0, 2.4)),
                       add(STAR, (-1.0, 6.0, 2.5)), 22.7, END)),
    )

    # ---- the hook: you grab it... and it wakes
    H.slam('SHHH...', 0.08, 0.9, y=2.6, size=2.0, sound='swoosh', hit=False, spoken='Shhh!')
    H.sfx(0.55, 'pop', vol=0.3)
    H.sfx(0.95, 'scratch')
    H.punch(0.95, 1.16, 0.3)
    H.slam('UH OH...', 1.0, 2.25, y=-2.4, size=2.1, sound=None, hit=False, spoken='Uh oh.')
    for tt in (1.6, 2.2, 2.6, 3.0):
        H.sfx(tt, 'thud')
        H.shake(tt, 0.25, 0.012)
    H.sfx(1.85, 'boom')
    H.sfx(3.0, 'hit')
    H.punch(3.0, 1.18, 0.35)
    H.shake(3.0, 0.5, 0.026)
    H.hush(3.0, 3.9, drop=False)
    H.overlay(3.04, 3.9)
    H.sfx(3.15, 'sad')
    H.slam('CAUGHT!', 3.08, 3.88, y=0.6, size=2.4, sound=None, spoken='Caught!')
    H.card('NEW PLAN!', 3.9, 5.0, sub='Creep. Grab. Run!', sound='drop', spoken='New plan!')

    # ---- creep with the stick, so quiet
    st, knob = hud_stick(-5.4, -2.3, 5.1, 8.75)
    for tt, y in ((5.1, 0.0), (5.5, 0.32), (8.5, 0.32), (8.7, 0.0)):
        L.key(knob, tt, loc=(0.0, y, 0.12))
    hand = H.hand(scale=0.75)
    L.pop(hand, 5.25, 0.25, 0.75, out=8.65, out_dur=0.2)
    for tt, x, y in ((5.25, -5.4, -2.3), (5.5, -5.4, -1.98), (8.5, -5.4, -1.98)):
        L.key(hand, tt, loc=(x, y, 1.2))
    H.tap(hand, 5.45, -5.4, -1.98, hold=3.0, ring=False)
    L.caption('Creep... so quiet!', 5.3, 8.7, x=1.3, size=1.1, spoken='Creep up, nice and quiet.')

    # ---- tap E to grab - it always wakes them - RUN
    btn, face = hud_button('E', 5.3, -2.2, 8.75, 9.8, r=0.85, color='#ffd23f')
    h2 = H.hand(scale=0.75)
    L.pop(h2, 8.8, 0.2, 0.75, out=9.6, out_dur=0.15)
    for tt, x, y in ((8.8, 6.3, -3.0), (9.0, 5.35, -2.15)):
        L.key(h2, tt, loc=(x, y, 1.2))
    H.tap(h2, 9.12, 5.35, -2.15)
    press(face, 9.12)
    H.slam('GRAB IT!', 9.12, 9.75, x=-0.8, y=2.4, size=2.1, sound='hit', spoken='Grab it!')
    H.sfx(9.18, 'alarm')
    H.slam('RUN!!!', 9.8, 11.2, x=2.9, y=0.4, size=2.6, sound='boom', spoken='Run!', tilt=-0.08)
    for tt in (9.8, 10.15, 10.5, 10.85, 11.2):
        H.sfx(tt, 'thud', vol=0.8)
        H.shake(tt, 0.2, 0.01)
    H.sfx(11.0, 'whoosh')
    H.sfx(11.45, 'thud', vol=1.0)
    H.sfx(11.95, 'thud', vol=1.0)
    H.shake(11.45, 0.35, 0.02)
    H.shake(11.95, 0.35, 0.02)
    H.slam('SAFE!', 11.5, 12.38, y=2.4, size=2.5, sound='hit', spoken='Safe!')
    H.sfx(11.55, 'levelup')

    # ---- answer to hatch it
    H.say(12.55, 'Answer to hatch it!')
    ask('7 × 8', '56', 12.55, 13.85, 14.5, plate='#3b2a7a')
    pad = hud_pad(5.0, -1.3, 12.6, 14.3)
    h3 = H.hand(scale=0.7)
    L.pop(h3, 12.85, 0.2, 0.7, out=14.1, out_dur=0.15)
    seq = [(12.85, (6.6, -3.6)), (13.05, pad['5'][:2]), (13.4, pad['6'][:2]), (13.7, pad['OK'][:2])]
    for tt, (x, y) in seq:
        L.key(h3, tt, loc=(x, y, 1.2))
    for tt, lab in ((13.2, '5'), (13.55, '6'), (13.85, 'OK')):
        x, y, kk = pad[lab]
        L.key(h3, tt - 0.1, loc=(x, y, 1.2))
        H.tap(h3, tt, x, y, ring=False)
        press(kk, tt)
    H.sfx(13.95, 'drumroll', dur=0.45)
    H.sfx(14.42, 'pop', vol=0.5)
    H.sfx(14.45, 'sparkle')
    H.flash(14.42, '#fff6d8', 2, 1.2)
    H.slam('HATCHED!', 14.45, 15.4, y=2.5, size=2.3, sound='hit', spoken='Hatched!')

    # ---- more heists: every biome, two eggs at once, a pen full of animals
    def animals(t):
        return int(round(1 + H.span(t, 16.4, 16.6) + 2 * H.span(t, 18.2, 18.4) + 8 * H.span(t, 18.6, 19.3, smooth=False)))
    H.counter('ANIMALS %d', animals, 15.45, 19.6, x=-4.9, y=3.45, size=0.8, width=5.6, sound='tick')
    hud_tag('SUN DUNES', 15.55, 16.95, 4.6, 3.45, plate='#d08a4a')
    H.sfx(15.5, 'whoosh')
    H.slam('SNEAKY!', 15.75, 16.85, x=0.4, y=1.3, size=2.2, sound='hit', spoken='Sneaky!', tilt=0.08)
    hud_tag('FROSTPEAK', 17.05, 18.55, 4.6, 3.45, plate='#4b6f91')
    H.sfx(17.0, 'whoosh')
    for tt in (17.3, 17.7, 18.1, 18.5):
        H.sfx(tt, 'thud', vol=0.7)
        H.shake(tt, 0.2, 0.008)
    H.slam('TWO EGGS!', 17.25, 18.5, x=2.9, y=-0.4, size=1.7, sound='hit', spoken='Two eggs!', tilt=-0.08)
    H.slam('PEN PARTY!', 18.7, 19.58, y=2.0, size=2.3, sound='boom', spoken='Pen party!')
    H.sfx(18.65, 'levelup')

    # ---- the cliffhanger: silence at Starfall Station
    H.hush(19.6, 22.7, drop=True)
    hud_tag('STARFALL STATION', 19.65, 21.1, 0.0, 3.45, plate='#3f3290')
    L.caption('Wait... is it awake?', 19.7, 21.1, spoken='Is it awake?')
    H.sfx(20.55, 'scratch')
    H.punch(20.6, 1.15, 0.3)
    H.sfx(20.7, 'riser', dur=1.2)
    H.slam('THEY NEVER\nFULLY SLEEP!', 21.15, 22.68, y=-1.7, size=1.9, sound='boom', spoken='They never fully sleep!')

    # ---- the challenge
    H.slam('CAN YOU SNEAK\nPAST THEM?', 22.75, END - 0.15, y=-2.0, size=1.75, sound=None,
           spoken='Can YOU sneak past them?')
    hb, hface = hud_button('E', 5.5, 1.3, 22.9, END - 0.1, r=0.85, color='#ffd23f')
    h4 = H.hand(scale=0.75)
    L.pop(h4, 23.0, 0.25, 0.75, out=END - 0.2, out_dur=0.15)
    for tt, x, y in ((23.0, 6.5, 0.5), (23.4, 5.55, 1.35), (24.6, 5.55, 1.35)):
        L.key(h4, tt, loc=(x, y, 1.2))
    H.tap(h4, 23.55, 5.55, 1.35)
    H.tap(h4, 24.35, 5.55, 1.35)
    press(hface, 23.55)
    press(hface, 24.35)


# ------------------------------------------------------------------ Nest Raiders 3D

RORY = {'skin': '#f2c49b', 'hair': '#6a3a1e', 'shirt': '#3a7ae0', 'pants': '#2a3a5a', 'shoe': '#f2f2f2',
        'hat': '#e2483d'}

# the realms' guardians, from nest-raiders-3d/js/data.js
LOOKS = {
    'meadow': {'skin': '#f0b98d', 'top': '#4f8d3b', 'bottom': '#7a5432', 'hair': '#8a5a2b', 'hat': 'straw'},
    'pinewood': {'skin': '#d9a27a', 'top': '#b0342f', 'bottom': '#2e4a6b', 'hair': '#5a3a22', 'hat': 'beanie',
                 'beard': True},
    'mushroom': {'skin': '#b9c98a', 'top': '#7d4b2a', 'bottom': '#4a3b2a', 'hair': '#4b5a2a', 'hat': 'mushroom'},
    'volcano': {'skin': '#7a4a3a', 'top': '#2d2a2a', 'bottom': '#1f1c1c', 'hair': '#ff6a2a', 'hat': 'horns',
                'glow': True},
    'clouds': {'skin': '#f5d6b8', 'top': '#ffffff', 'bottom': '#c9d6ff', 'hair': '#ffe28a', 'hat': 'halo'},
    'moon': {'skin': '#e8ecf2', 'top': '#e8ecf2', 'bottom': '#c8ced8', 'hair': '#ffffff', 'hat': 'helmet'},
}
RAR = {'common': '#c9d3d9', 'uncommon': '#5fd17e', 'rare': '#4fa8ff', 'epic': '#b77bff', 'legendary': '#ffbf2e'}


def hemi(r, loc, m, parent=None, scale=None, seg=24):
    """The top half of a ball, flat side down: caps and hats."""
    def make(bm):
        bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(8, seg // 2), radius=1.0)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1e-4], context='VERTS')
        bmesh.ops.holes_fill(bm, edges=bm.edges[:], sides=0)
    me = L._cached(('hemi', seg), make)
    for p in me.polygons:
        p.use_smooth = p.normal.z > -0.99
    return L._obj(me, loc, (0, 0, 0), scale if scale is not None else r, m, parent, 'Hemi')


def raider_giant(look, s=1.0):
    """Nest Raiders' guardian, built like the game's: boxy, a belly and a
    belt with a gold buckle, a nose and ears, and the realm's hat. Faces -Y,
    feet on the origin. Returns its parts for animate_raider_giant()."""
    mf = lambda c: L.mat(c, rough=0.75)
    skin, top, bottom = mf(look['skin']), mf(look['top']), mf(look['bottom'])
    dark = L.mat('#2a2420', rough=0.6)
    hair = mf(look.get('hair', '#3a2a1e'))
    root = L.empty((0, 0, 0), name='RaiderGiant')
    sc = L.empty((0, 0, 0), root, scale=s, name='RGScale')
    hips = L.empty((0, 0, 1.5), sc, name='RGHips')
    legs = []
    for sx in (-1, 1):
        lg = L.empty((sx * 0.4, 0, 0), hips, name='RGLeg')
        L.box((0.55, 0.6, 1.25), (0, 0, -0.62), bottom, bevel=0.08, parent=lg)
        L.box((0.6, 0.82, 0.3), (0, -0.1, -1.36), dark, bevel=0.08, parent=lg)
        legs.append(lg)
    torso = L.empty((0, 0, 0.05), hips, name='RGTorso')
    L.box((1.55, 1.0, 1.4), (0, 0, 0.72), top, bevel=0.14, parent=torso)
    L.sphere(1, (0, -0.32, 0.55), top, torso, seg=20, scale=(0.72, 0.55, 0.62))
    L.box((1.6, 1.05, 0.16), (0, 0, 0.08), dark, bevel=0.04, parent=torso)
    L.box((0.26, 0.06, 0.2), (0, -0.56, 0.08), L.mat('#ffcf3f', rough=0.3, metal=0.4), bevel=0.02, parent=torso)
    arms = []
    for sx in (-1, 1):
        a = L.empty((sx * 0.98, 0, 1.3), torso, name='RGArm')
        L.box((0.45, 0.45, 0.75), (0, 0, -0.35), top, bevel=0.08, parent=a)
        L.box((0.4, 0.4, 0.6), (0, 0, -0.95), skin, bevel=0.08, parent=a)
        L.sphere(0.27, (0, 0, -1.32), skin, a, seg=16)
        arms.append(a)
    head = L.empty((0, -0.05, 1.45), torso, name='RGHead')
    L.box((1.0, 0.9, 0.95), (0, 0, 0), skin, bevel=0.12, parent=head)
    L.sphere(1, (0, -0.5, -0.05), skin, head, seg=14, scale=(0.2, 0.18, 0.18))
    for sx in (-1, 1):
        L.sphere(1, (sx * 0.52, 0, 0), skin, head, seg=12, scale=(0.12, 0.14, 0.2))
    L.box((1.04, 0.84, 0.2), (0, 0.08, 0.42), hair, bevel=0.05, parent=head)
    L.box((1.04, 0.12, 0.7), (0, 0.45, 0.1), hair, bevel=0.04, parent=head)
    if look.get('beard'):
        L.box((0.9, 0.42, 0.42), (0, -0.3, -0.42), hair, bevel=0.1, parent=head)
    L.box((0.34, 0.04, 0.07), (0, -0.465, -0.27), dark, bevel=0.015, parent=head)
    for sx in (-1, 1):
        L.box((0.28, 0.04, 0.07), (sx * 0.25, -0.465, 0.36), dark, bevel=0.015, rot=(0, -sx * 0.15, 0), parent=head)
    shut = L.empty((0, 0, 0), head, name='Shut')
    opened = L.empty((0, 0, 0), head, name='Open')
    for sx in (-1, 1):
        L.box((0.24, 0.04, 0.06), (sx * 0.24, -0.47, 0.16), dark, bevel=0.015, parent=shut)
        if look.get('glow'):
            L.sphere(1, (sx * 0.24, -0.45, 0.16), L.mat('#ffb02e', emit=4.0), opened, seg=14, scale=(0.15, 0.07, 0.15))
        else:
            L.sphere(1, (sx * 0.24, -0.45, 0.16), L.mat('#ffffff', rough=0.3), opened, seg=14, scale=(0.15, 0.07, 0.15))
            L.sphere(1, (sx * 0.24, -0.51, 0.15), dark, opened, seg=10, scale=(0.075, 0.035, 0.075))
    T = 0.48
    hat = look.get('hat')
    if hat == 'straw':
        straw = L.mat('#e8c86a', rough=0.8)
        L.cyl(0.95, 0.06, (0, 0, T + 0.05), straw, parent=head, seg=28)
        L.cone(0.42, 0.32, (0, 0, T + 0.22), straw, parent=head, seg=18, r2=0.7)
        L.cyl(0.45, 0.08, (0, 0, T + 0.1), L.mat('#c0392b', rough=0.6), parent=head, seg=18)
    elif hat == 'beanie':
        hemi(1, (0, 0.02, T - 0.12), L.mat('#c0392b', rough=0.8), head, scale=(0.57, 0.52, 0.5))
        L.sphere(0.14, (0, 0.02, T + 0.4), L.mat('#ffffff', rough=0.9), head, seg=12)
    elif hat == 'mushroom':
        hemi(1, (0, 0, T), L.mat('#e2483d', rough=0.6), head, scale=(0.9, 0.9, 0.55))
        L.cyl(0.88, 0.05, (0, 0, T + 0.01), L.mat('#f6ecd6', rough=0.8), parent=head, seg=28)
        for i in range(6):
            a = i * 1.05
            L.sphere(1, (0.5 * math.cos(a), 0.5 * math.sin(a), T + 0.44), L.mat('#ffffff', rough=0.7), head, seg=10,
                     scale=(0.13, 0.13, 0.06))
        L.sphere(1, (0, 0, T + 0.55), L.mat('#ffffff', rough=0.7), head, seg=10, scale=(0.14, 0.14, 0.05))
    elif hat == 'horns':
        for sx in (-1, 1):
            L.cone(0.13, 0.6, (sx * 0.5, 0, T + 0.15), L.mat('#2a2220', rough=0.6), rot=(0, sx * 0.6, 0), parent=head, seg=10)
            L.cone(0.06, 0.18, (sx * 0.72, 0, T + 0.36), L.mat('#ff6a1f', emit=3.0), rot=(0, sx * 0.6, 0), parent=head, seg=8)
    elif hat == 'halo':
        L.torus(0.42, 0.07, (0, 0, T + 0.45), L.glow('#ffd24a', 3.0), parent=head, seg=32)
    elif hat == 'helmet':
        L.sphere(0.85, (0, -0.05, 0.02), L.mat('#c8ecff', rough=0.05, alpha=0.28), head, seg=28)
        L.torus(0.62, 0.14, (0, 0, -0.45), L.mat('#e8ecf2', rough=0.4), parent=head, seg=28)
    return {'root': root, 'hips': hips, 'legs': legs, 'torso': torso, 'arms': arms, 'head': head, 'shut': shut,
            'open': opened, 's': s}


def animate_raider_giant(g, pos, face, sit, run, reach, t0, t1, eyes_open=(), up=None, step=1):
    """pos(t) feet; face(t) heading; sit(t) 1 slumped asleep, 0 on its feet;
    run(t) 0..1; reach(t) 0..1 arms out in front (a chase or a grab); up(t)
    0..1 arms right up (a throw, a stomp). eyes_open: times the eyes swap."""
    up = up or (lambda t: 0.0)

    def ph(t):
        return t * 9.0
    L.bake(g['root'], lambda t: {'loc': pos(t), 'rot': (0, 0, face(t))}, t0, t1, step=step, rot=True)
    L.bake(g['hips'], lambda t: {'loc': (0, 0, 1.5 - 0.95 * sit(t) + 0.12 * run(t) * abs(math.sin(ph(t))))},
           t0, t1, step=step)
    for i, lg in enumerate(g['legs']):
        sg = 1 if i == 0 else -1
        L.bake(lg, lambda t, sg=sg: {'rot': (-1.45 * sit(t) + sg * math.sin(ph(t)) * 0.85 * run(t), 0, -sg * 0.18 * sit(t))},
               t0, t1, step=step, rot=True, loc=False)
    L.bake(g['torso'], lambda t: {'rot': (-0.28 * sit(t) + 0.22 * run(t) + 0.03 * sit(t) * math.sin(t * 1.4), 0, 0)},
           t0, t1, step=step, rot=True, loc=False)
    L.bake(g['head'], lambda t: {'rot': (0.45 * sit(t), -0.25 * sit(t), 0)}, t0, t1, step=step, rot=True, loc=False)
    for i, a in enumerate(g['arms']):
        side = -1 if i == 0 else 1

        def arm(t, i=i, side=side):
            sw = math.sin(ph(t) + (0 if i else PI)) * 0.85 * run(t) * (1 - 0.7 * reach(t))
            return {'rot': (-1.3 * reach(t) * (1 - sit(t)) + sw + 0.3 * sit(t) - 2.7 * up(t), -side * (0.12 + 0.35 * sit(t)), 0)}
        L.bake(a, arm, t0, t1, step=step, rot=True, loc=False)
    vis(g['shut'], True, list(eyes_open))
    vis(g['open'], False, list(eyes_open))


def raider_head(pos, face, sit, s, above=0.0):
    """Where a raider giant's head is (world), plus `above` straight up."""
    def fn(t):
        k = sit(t)
        p = pos(t)
        th = face(t)
        a = -0.28 * k
        ly = -0.05 * math.cos(a) - 1.45 * math.sin(a)
        lz = -0.05 * math.sin(a) + 1.45 * math.cos(a)
        return (p[0] - s * ly * math.sin(th), p[1] + s * ly * math.cos(th), p[2] + s * (1.55 - 0.95 * k + lz) + above)
    return fn


def sitting_giant(look, at, face, s, t0=0.0, t1=END, wake=()):
    """A guardian asleep where it sits (nothing else to bake)."""
    g = raider_giant(look, s)
    animate_raider_giant(g, lambda t: at, lambda t: face, lambda t: 1.0, lambda t: 0.0, lambda t: 0.0, t0, t1,
                         eyes_open=wake, step=6)
    return g


def bolt(loc, size, m, parent=None):
    """A lightning bolt, the Speed stall's sign, facing -Y."""
    pts = [(-0.12, 0.5), (0.3, 0.5), (0.06, 0.08), (0.3, 0.08), (-0.22, -0.55), (-0.04, -0.06), (-0.3, -0.06)]
    n = len(pts)
    d = 0.08
    verts = [(x * size, -d, z * size) for x, z in pts] + [(x * size, d, z * size) for x, z in pts]
    faces = [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return L.mesh_from(verts, faces, loc, m, parent=parent, name='Bolt')


def raider_pen():
    """The home pen of Clover Meadow: fence, gateway arch with its sign, the
    big hatching nest, and the three stalls. Opening towards +Y."""
    wood, dark = L.mat('#b07a4a', rough=0.8), L.mat('#8a5a32', rough=0.8)
    x0, x1, y0, y1, gap = -12.0, 12.0, -10.0, 10.0, 3.2

    def rail(ax, ay, bx, by):
        ln = math.hypot(bx - ax, by - ay)
        ang = math.atan2(by - ay, bx - ax)
        for z in (0.45, 0.95):
            L.box((ln, 0.12, 0.16), ((ax + bx) / 2, (ay + by) / 2, z), wood, bevel=0.03, rot=(0, 0, ang))
        n = max(1, round(ln / 2.4))
        for i in range(n + 1):
            L.box((0.26, 0.26, 1.3), (ax + (bx - ax) * i / n, ay + (by - ay) * i / n, 0.65), dark, bevel=0.04)
    rail(x0, y0, x1, y0)
    rail(x0, y0, x0, y1)
    rail(x1, y0, x1, y1)
    rail(x0, y1, -gap, y1)
    rail(gap, y1, x1, y1)
    for sx in (-1, 1):
        L.box((0.4, 0.4, 3.6), (sx * gap, y1, 1.8), dark, bevel=0.05)
    L.box((gap * 2 + 0.8, 0.5, 0.4), (0, y1, 3.7), dark, bevel=0.05)
    L.box((4.4, 0.5, 1.2), (0, y1, 3.05), L.mat('#f3e3c3', rough=0.8), bevel=0.06)
    for rz in (0.0, PI):
        L.text('HOME PEN', 0.62, (0, y1 + (-0.27 if rz == 0 else 0.27), 2.85), L.mat('#5a3a20', rough=0.7), 'chewy',
               extrude=0.03, rot=(PI / 2, 0, rz))
    # the hatching nest
    hx, hy = -3.6, -1.0
    t = L.torus(1.55, 0.34, (hx, hy, 0.35), L.mat('#c8a050', rough=0.9), seg=40)
    t.scale = (1.55, 1.55, 3.2)
    t2 = L.torus(1.35, 0.3, (hx, hy, 0.55), L.mat('#b08a3a', rough=0.9), seg=40)
    t2.scale = (1.35, 1.35, 2.2)
    L.disc(1.3, (hx, hy, 0.28), L.mat('#8a6a32', rough=0.95), seg=32)
    for i in range(14):
        a = 2 * PI * i / 14
        L.box((0.06, 0.9, 0.06), (hx + 1.6 * math.cos(a), hy + 1.6 * math.sin(a), 0.6), L.mat('#d8b060', rough=0.9),
              bevel=0.0, rot=(0.5, 0.3, a))
    # the stalls: Speed, Soft Steps, Lucky Clover
    for sy, col in ((5.0, '#ffd23f'), (0.0, '#4fa8ff'), (-5.0, '#5fd17e')):
        sx = -9.2
        L.box((1.3, 2.6, 1.1), (sx, sy, 0.55), L.mat('#a8754a', rough=0.8), bevel=0.05)
        L.box((0.04, 2.4, 0.5), (sx + 0.66, sy, 0.6), L.mat(col, rough=0.6), bevel=0.0)
        for yy in (-1.2, 1.2):
            L.box((0.14, 0.14, 3.2), (sx - 0.5, sy + yy, 1.6), dark, bevel=0.02)
        for i in range(6):
            L.box((1.9, 0.5, 0.12), (sx + 0.05, sy - 1.25 + i * 0.5 + 0.25, 3.15),
                  L.mat('#ffffff' if i % 2 else col, rough=0.7), bevel=0.02, rot=(0, 0.18, 0))
    sign = L.empty((-9.0, 5.0, 4.0), name='SpeedSign')
    bolt((0, 0, 0), 1.3, L.mat('#ffd23f', rough=0.4, emit=0.8), sign)
    bill(sign)
    L.bob(sign, 0.15, 0.3, base=4.0)
    return (hx, hy)


def raider_gate(c, open_at=None, closed=True, sign_closed=None, sign_open=None, portal='#8af0ff'):
    """A realm gate: two stone pillars, a lintel and a swirling portal, at c,
    facing -Y. If closed, a red barrier and a 'Needs Speed' sign until
    open_at."""
    stone = L.mat('#9a8a7a', rough=0.85)
    for sx in (-1, 1):
        L.box((1.1, 1.1, 5.0), (c[0] + sx * 3.2, c[1], c[2] + 2.5), stone, bevel=0.08)
        L.box((1.5, 1.5, 0.5), (c[0] + sx * 3.2, c[1], c[2] + 0.25), stone, bevel=0.06)
    L.box((8.0, 1.3, 0.8), (c[0], c[1], c[2] + 5.3), stone, bevel=0.08)
    pr = L.empty((c[0], c[1], c[2] + 2.6), name='Portal')
    L.disc(2.5, (0, 0, 0), L.glow(portal, 1.6), rot=(PI / 2, 0, 0), parent=pr, seg=40)
    sw = L.empty((0, -0.03, 0), pr, name='Swirl')
    for k in range(4):
        pts = [((a * 0.19) * math.cos(a + k * PI / 2), 0, (a * 0.19) * math.sin(a + k * PI / 2)) for a in [j * 0.4 for j in range(31)]]
        L.tube(pts, 0.07, L.glow('#ffffff', 2.5), sw)
    L.drive(sw, 'rotation_euler', 1, 'frame*0.07')
    no_shadow(pr)
    if closed:
        dim = L.disc(2.52, (0, -0.06, 0), L.glow("#b0a0c0", 0.8), rot=(PI / 2, 0, 0), parent=pr, seg=40)
        bar = L.box((5.3, 0.08, 4.9), (c[0], c[1] - 0.15, c[2] + 2.45), L.mat('#ff4a5a', rough=0.4, emit=0.6, alpha=0.4), bevel=0.0)
        bar.visible_shadow = False
        vis(bar, True, [open_at])
        vis(dim, True, [open_at])
    for body, plate, on in ((sign_closed, '#fff0f0', True), (sign_open, '#e8fff4', False)):
        if not body:
            continue
        sg = L.empty((c[0], c[1] - 0.7, c[2] + 6.6), name='GateSign')
        L.box((5.6, 0.12, 1.5), (0, 0, 0), L.mat(plate, rough=0.7), bevel=0.05, parent=sg)
        L.box((5.8, 0.1, 1.7), (0, 0.04, 0), L.mat('#b0404a' if on else '#2a9a6a', rough=0.7), bevel=0.05, parent=sg)
        L.text(body, 0.62, (0, -0.08, -0.22), L.mat('#2b2140', rough=0.6), 'chewy', extrude=0.03, parent=sg, max_w=5.2)
        if open_at is not None:
            vis(sg, on, [open_at])
    return pr


def realm_props(c, kind, n, r0, r1, seed, keep_out=()):
    """A realm's scenery, like the game's props.js."""
    rnd = random.Random(seed)
    cx, cy, cz = c
    done = tries = 0
    while done < n and tries < n * 30:
        tries += 1
        a, d = rnd.uniform(0, 2 * PI), rnd.uniform(r0, r1)
        x, y = cx + d * math.cos(a), cy + d * math.sin(a)
        if any(math.hypot(x - (cx + kx), y - (cy + ky)) < kr for kx, ky, kr in keep_out):
            continue
        done += 1
        if kind == 'pine':
            h = rnd.uniform(3.6, 6.0)
            L.tree((x, y, cz), h, leaf=rnd.choice(['#2f6b3a', '#3a7a45', '#2a5e34']), trunk='#5a4432', kind='pine')
        elif kind == 'round':
            L.tree((x, y, cz), rnd.uniform(3.0, 4.4), leaf=rnd.choice(['#4fa03f', '#5cb04a', '#3f8f3a']), trunk='#6b4a2f')
        elif kind == 'mushroom':
            h, cr = rnd.uniform(1.8, 4.0), rnd.uniform(1.3, 2.4)
            cap = rnd.choice(['#e2483d', '#4f8cff', '#ffb02e', '#b06ae0', '#ff6aa8'])
            L.cone(0.32 + cr * 0.1, h, (x, y, cz + h / 2), L.mat('#f3e6cc', rough=0.8), seg=12, r2=0.7)
            hemi(1, (x, y, cz + h - 0.1), L.mat(cap, rough=0.6), scale=(cr, cr, cr * 0.7))
            for j in range(5):
                aa, el = rnd.uniform(0, 2 * PI), rnd.uniform(0.35, 1.1)
                L.sphere(1, (x + math.cos(aa) * math.cos(el) * cr, y + math.sin(aa) * math.cos(el) * cr,
                             cz + h - 0.1 + math.sin(el) * cr * 0.7), L.mat('#ffffff', rough=0.7), seg=8,
                         scale=(0.2, 0.2, 0.08), rot=(0, PI / 2 - el, aa))
        elif kind == 'lava':
            if rnd.random() < 0.45:
                r = rnd.uniform(1.5, 3.2)
                L.disc(r + 0.4, (x, y, cz + 0.03), L.mat('#1f1a18', rough=0.9), seg=28)
                L.disc(r, (x, y, cz + 0.07), L.glow('#ff6a1f', 2.5), seg=28)
                L.disc(r * 0.45, (x, y, cz + 0.09), L.glow('#ffc23f', 3.0), seg=24)
            else:
                r = rnd.uniform(0.7, 1.6)
                L.sphere(1, (x, y, cz + r * 0.35), L.mat(rnd.choice(['#2a2422', '#3a302c', '#1f1a18']), rough=0.9), seg=7,
                         scale=(r, r * 0.9, r * 0.75))
                for j in range(3):
                    L.sphere(0.13, (x + rnd.uniform(-0.5, 0.5) * r, y + rnd.uniform(-0.5, 0.5) * r, cz + r * (0.6 + 0.3 * rnd.random())),
                             L.glow('#ff6a1f', 3.0), seg=6)
        elif kind == 'cloud':
            if rnd.random() < 0.35:
                h = rnd.uniform(3.5, 5.0)
                st = L.mat('#f4f0ea', rough=0.7)
                L.box((1.3, 1.3, 0.4), (x, y, cz + 0.2), st, bevel=0.05)
                L.cyl(0.45, h, (x, y, cz + 0.4 + h / 2), st, seg=16)
                L.box((1.2, 1.2, 0.3), (x, y, cz + 0.55 + h), st, bevel=0.05)
            else:
                m = L.mat('#ffffff', rough=0.9, emit=0.1)
                for j in range(rnd.randint(4, 7)):
                    r = rnd.uniform(0.7, 1.8)
                    L.sphere(r, (x + rnd.uniform(-1.2, 1.2), y + rnd.uniform(-1.2, 1.2), cz + r * 0.6 + rnd.uniform(0, 0.6)), m, seg=14)
        elif kind == 'moon':
            if rnd.random() < 0.5:
                r = rnd.uniform(1.5, 3.8)
                L.disc(r, (x, y, cz + 0.02), L.mat('#6f727a', rough=1.0), seg=28)
                tt = L.torus(r, 0.22 * r, (x, y, cz + 0.05), L.mat('#8f929a', rough=1.0), seg=32)
                tt.scale.z = r * 0.35
            else:
                r = rnd.uniform(0.5, 1.4)
                L.sphere(1, (x, y, cz + r * 0.3), L.mat(rnd.choice(['#9a9da5', '#7f828a', '#b0b3ba']), rough=1.0), seg=7,
                         scale=(r, r * 0.85, r * 0.7))


def realm_set(c, sky, ground_cols, kind, seed, n=24, night=False, keep_out=()):
    sky_dome(c, 70, sky[0], sky[1])
    ground(c, 50, ground_cols[0], ground_cols[1], n=16, seed=seed)
    realm_props(c, kind, n, 6, 34, seed + 1, keep_out=list(keep_out) + [(0, 0, 5.5), (0, -9, 8)])
    if night:
        srnd = random.Random(seed + 7)
        for i in range(60):
            a, e = srnd.uniform(0, 2 * PI), srnd.uniform(0.12, 1.3)
            L.sphere(srnd.uniform(0.15, 0.3), (c[0] + 66 * math.cos(a) * math.cos(e), c[1] + 66 * math.sin(a) * math.cos(e),
                                               c[2] + 66 * math.sin(e)), L.glow('#ffffff', 3), seg=6)


def legend_beam(loc, color, t0=0.0):
    """The beam of light the game puts over a nest with a Rare egg or better
    (wider for a Legendary)."""
    b = L.cone(0.6 * 1.4, 30.0, (loc[0], loc[1], loc[2] + 15.0), L.mat(color, rough=1.0, emit=1.1, alpha=0.2),
               seg=24, r2=0.58)
    b.visible_shadow = False
    return b


# the far-away realms (the meadow is at the origin)
PINE = (400.0, 400.0, -300.0)
MUSH = (-400.0, 400.0, -300.0)
VOLC = (400.0, -400.0, -300.0)
CLOUD = (-400.0, -400.0, -300.0)
MOON = (0.0, 560.0, -300.0)


@ad('nest-raiders-3d', title='Nest Raiders 3D', url='nest-raiders-3d/', icon='nest-raiders-3d', tint='#e8590c',
    tint2='#ffa94d', seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook='Get faster. Go further!',
    end_voice="Play Nest Raiders now. It's free!",
    music=dict(bpm=126, root=60, seed=9, lead='square', swing=0.1),
    bloom=dict(threshold=0.95, strength=0.6, size=0.7), poster=0.4)
def nest_raiders_story():
    L.sky('#62bdfc', '#e2f5ff', ambient='#d4efff', strength=1.1)
    L.sun((0.8, 0.15, 0.6), energy=3.2, color='#fff3dc')

    # ---- Clover Meadow: the pen, nests out in the grass, the gate far off
    ground((0, 0, 0), 90, '#86d26b', '#6dbf56', n=30, seed=3)
    HX, HY = raider_pen()
    realm_props((0, 0, 0), 'round', 34, 16, 60, 5, keep_out=[(0, 25, 10), (0, 44, 9), (0, 0, 17), (0, 14, 6)])
    rnd = random.Random(8)
    for i in range(120):
        x, y = rnd.uniform(-20, 20), rnd.uniform(-14, 40)
        if -13 < x < 13 and -11 < y < 11:
            continue
        L.cyl(0.03, 0.3, (x, y, 0.15), L.mat('#3f9a3a', rough=0.8), seg=5)
        L.sphere(0.1, (x, y, 0.32), L.mat(rnd.choice(['#ff7aa8', '#ffe066', '#ffffff', '#b98bff']), rough=0.6), seg=8)
    for k, (x, y, z, s) in enumerate([(-14, 18, 14, 2.4), (10, 8, 16, 2.0), (-4, 2, 17, 2.2), (16, 26, 15, 2.6), (-10, -6, 15, 1.8)]):
        L.cloud((x, y, z), s)
    GATE = (0.0, 44.0, 0.0)
    raider_gate(GATE, open_at=12.75, closed=True, sign_closed='Needs Speed 3', sign_open='Pinewood Forest')

    S = 1.35
    # the nest out by the far trees, where the hook happens
    N0 = (-2.6, 30.0, 0.0)
    nest(N0, 1.0)
    # the near nest, for the sneak
    N1 = (1.2, 17.0, 0.0)
    nest(N1, 1.0)
    e_n1 = egg((N1[0], N1[1], 0.22), RAR['uncommon'], '#2b8a3e', seed=61)

    # ---- the hook giant: chases you down, takes its egg back, throws you home
    g0 = raider_giant(LOOKS['meadow'], S)
    KG = (-0.6, 23.4, 0.0)
    KH = (-1.0, 3.0, 0.0)

    def k_hook(t):
        return H.lerp((-0.4, 27.4, 0.0), KG, H.span(t, 0.0, 0.8, smooth=False))

    def g0_pos(t):
        if t < 0.8:
            return add(k_hook(t), (0.35, 2.7, 0.0))
        if t < 4.0:
            return add(KG, (0.35, 2.4, 0.0))
        return add(N0, (2.0, 1.3, 0.0))

    def g0_face(t):
        return 0.0 if t < 4.0 else heading(-1.0, -1.0)

    animate_raider_giant(
        g0, g0_pos, g0_face,
        lambda t: 1.0 if t >= 4.0 else 0.0,
        lambda t: 1.0 if t < 0.8 else 0.0,
        lambda t: 1.0 if t < 1.0 else 0.0,
        0.0, 5.0, eyes_open=(0.001, 4.0),
        up=lambda t: math.sin(PI * H.span(t, 0.95, 1.35)) if t < 1.6 else 0.0)
    g0_hands = lambda t: add(g0_pos(t), (0.0, -1.55 * S, 2.25 * S))

    # ---- the near giant: asleep beside its nest, until you take the egg
    g1 = raider_giant(LOOKS['meadow'], S)
    G1 = (3.5, 18.6, 0.0)
    G1_STOP = (0.8, 11.4, 0.0)

    def g1_pos(t):
        if t < 7.6:
            return G1
        if t < 8.6:
            return H.lerp(G1, G1_STOP, H.span(t, 7.6, 8.6, smooth=False))
        if t < 9.4:
            return G1_STOP
        return G1

    def g1_face(t):
        if t < 7.25 or t >= 9.4:
            return heading(-1.0, -0.7)
        return heading(G1_STOP[0] - G1[0], G1_STOP[1] - G1[1])

    def g1_sit(t):
        if t < 7.25 or t >= 9.4:
            return 1.0
        return 1.0 - H.span(t, 7.25, 7.6)

    animate_raider_giant(
        g1, g1_pos, g1_face, g1_sit,
        lambda t: 1.0 if 7.6 <= t < 8.6 else 0.0,
        lambda t: 1.0 if 7.6 <= t < 8.6 else 0.0,
        4.5, 10.0, eyes_open=(7.2, 9.4),
        up=lambda t: (0.5 + 0.5 * math.sin((t - 8.6) * 9)) if 8.6 <= t < 9.3 else 0.0)
    g1_head = raider_head(g1_pos, g1_face, g1_sit, S)
    snore(g1_head, 4.9, 7.1, every=0.6)
    alert_ring(raider_head(g1_pos, g1_face, g1_sit, S, above=1.1),
               lambda t: 0.1 + 0.18 * H.span(t, 5.2, 6.9), 5.0, 7.15, 1.15)
    bang(raider_head(g1_pos, g1_face, g1_sit, S, above=1.6), 7.2, 9.3)

    # ---- Rory
    kid = blocky_kid(RORY, pack='#ffb02e')
    K_SNEAK0, K_SNEAK1 = (0.4, 12.8, 0.0), (1.05, 15.7, 0.0)
    K_IN = (-0.8, 5.6, 0.0)
    K_HATCH = (HX - 2.2, HY + 1.4, 0.0)
    K_STALL = (-7.6, 4.6, 0.0)

    def toss(t):
        return H.span(t, 1.0, 2.4, smooth=False)

    def realm_run(c, t0, t1, a=(0.3, 8.0), b=(0.1, 2.4)):
        return lambda t: add(c, H.lerp((a[0], a[1], 0.0), (b[0], b[1], 0.0), H.span(t, t0, t1, smooth=False)))

    r1 = realm_run(PINE, 13.45, 14.9)
    r2 = realm_run(MUSH, 14.9, 16.3)
    r3 = realm_run(VOLC, 16.3, 17.7, a=(2.2, 6.4), b=(0.8, 2.2))
    r4 = realm_run(CLOUD, 17.7, 18.8)

    def moon_pos(t):
        if t < 19.05:
            return add(MOON, H.lerp((0.2, 8.0, 0.0), (0.1, 4.6, 0.0), H.span(t, 18.8, 19.05, smooth=False)))
        k = H.span(t, 19.05, 19.95, smooth=False)
        p = H.lerp((0.1, 4.6, 0.0), (0.0, 1.0, 0.0), k)
        return add(MOON, (p[0], p[1], 4.6 * math.sin(PI * k)))

    def k_pos(t):
        if t < 0.8:
            return k_hook(t)
        if t < 1.0:
            return KG
        if t < 2.4:
            k = toss(t)
            p = H.lerp(KG, KH, k)
            return (p[0], p[1], 11.0 * math.sin(PI * k))
        if t < 4.9:
            return KH
        if t < 7.15:
            return H.lerp(K_SNEAK0, K_SNEAK1, H.span(t, 4.95, 7.05, smooth=False))
        if t < 7.35:
            return K_SNEAK1
        if t < 8.6:
            return ease_keys([(7.35, K_SNEAK1), (7.95, (0.15, 10.6, 0.0)), (8.6, K_IN)], smooth=False)(t)
        if t < 9.3:
            return K_IN
        if t < 11.1:
            return K_HATCH
        if t < 12.6:
            return K_STALL
        if t < 13.45:
            return H.lerp((1.6, 35.2, 0.0), (0.0, 44.4, 0.0), H.span(t, 12.85, 13.45, smooth=False))
        if t < 14.9:
            return r1(t)
        if t < 16.3:
            return r2(t)
        if t < 17.7:
            return r3(t)
        if t < 18.8:
            return r4(t)
        if t < 19.95:
            return moon_pos(t)
        return add(MOON, (0.0, 1.0, 0.0))

    def k_face(t):
        if 2.4 <= t < 4.9:
            return heading(2.6 - KH[0], -3.6 - KH[1])
        if 9.3 <= t < 11.1:
            return heading(HX - K_HATCH[0], HY - K_HATCH[1])
        if 11.1 <= t < 12.6:
            return heading(-1.0, 0.1)
        if 7.15 <= t < 7.35:
            return heading(N1[0] - K_SNEAK1[0], N1[1] - K_SNEAK1[1])
        if 12.6 <= t < 12.85:
            return heading(-0.15, 1.0)
        if t >= 19.95:
            return heading(1.0, 0.45)
        if 8.6 <= t < 9.3:
            return heading(1.0, 1.4)
        return None

    def k_gait(t):
        if t < 0.8 or 7.35 <= t < 8.6 or 12.85 <= t < 16.3 or 17.7 <= t < 19.05:
            return (3.0, 1.0, 0.0)
        if 4.95 <= t < 7.05 or 16.3 <= t < 17.7:
            return (1.3, 0.35, 1.0)
        return (0.0, 0.0, 0.0)

    def k_arms(t):
        if t < 0.8 or 7.35 <= t < 9.3 or 14.9 <= t < 16.3 or 17.7 <= t < 18.8:
            return 'carry'
        if 0.8 <= t < 1.0 or 7.15 <= t < 7.35:
            return 'reach'
        if 1.0 <= t < 2.4 or 19.05 <= t < 19.95 or 10.7 <= t < 11.1 or 12.0 <= t < 12.6:
            return 'cheer'
        if 2.4 <= t < 4.9:
            return 'down'
        return 'swing'

    animate_kid(kid, k_pos, k_face, k_gait, k_arms, 0.0, END,
                flip=lambda t: 4 * PI * toss(t) if 1.0 <= t < 2.4 else 0.0,
                sit=lambda t: 1.0 if 2.4 <= t < 4.9 else 0.0)

    def over(t):
        return add(k_pos(t), (0.0, 0.0, 1.9 - 0.25 * k_gait(t)[2]))

    # the golden egg: yours for a second, then the giant's again
    gold = egg((0, 0, 0), RAR['legendary'], '#fff3bf', s=1.15, emit=0.8, seed=71)
    L.bake(gold, lambda t: {'loc': over(t) if t < 0.8 else H.lerp(over(0.8), g0_hands(t), H.span(t, 0.8, 0.98))}, 0.0, 2.4)
    vis(gold, True, [2.4])
    star_burst(0.82, add(over(0.8), (0, 0, 0.4)), n=6, r=1.2, size=0.22)
    # the near nest's egg: grabbed, carried home, hatched
    L.bake(e_n1, lambda t: {'loc': (N1[0], N1[1], 0.22) if t < 7.2 else
                            H.lerp((N1[0], N1[1], 0.22), over(7.35), H.span(t, 7.2, 7.35)) if t < 7.35 else
                            over(t) if t < 9.3 else (HX, HY, 0.72)}, 4.5, 9.35)
    vis(e_n1, True, [9.3])
    he = hatch_egg((HX, HY, 0.72), RAR['uncommon'], 10.25, 10.45, 10.7, s=0.8, crack='#2b8a3e')
    vis(he, False, [9.3], 1.0)
    lamb = critter('lamb', (HX, HY, 0.72), s=1.15)
    lamb.rotation_euler = (0, 0, heading(0.6, -1.0))
    L.pop(lamb, 10.72, 0.35, 1.15)
    L.bob(lamb, 0.15, 0.3, base=0.72)
    star_burst(10.72, (HX, HY - 0.5, 1.6), n=10, r=2.0, size=0.3, colors=('#5fd17e', '#ffd43b', '#ffffff', '#b2f2bb'))
    # dizzy stars round your head after the bump
    dz = L.empty(add(KH, (0, 0, 1.42)), name='Dizzy')
    for j in range(3):
        a = 2 * PI * j / 3
        L.star_mesh(loc=(0.55 * math.cos(a), 0.55 * math.sin(a), 0), m=L.toon('#ffd43b', 0.7), parent=dz, scale=0.16)
    L.spin(dz, 0.25, axis=2)
    no_shadow(dz)
    L.pop(dz, 2.5, 0.2, 1.0, out=3.75, out_dur=0.1)

    # ---- the realms, one after another
    realm_set(PINE, ('#7dbde3', '#e3f3f7'), ('#5ca657', '#4a8f48'), 'pine', 21, keep_out=[(-4.5, 6.0, 3.2)])
    raider_gate(add(PINE, (0, 9.5, 0)), closed=False)
    nest(add(PINE, (-3.2, 4.8, 0)), 1.0)
    egg(add(PINE, (-3.2, 4.8, 0.22)), RAR['common'], seed=81)
    sitting_giant(LOOKS['pinewood'], add(PINE, (-5.4, 6.3, 0)), heading(1.0, -0.8), S, 13.0, 15.0)

    realm_set(MUSH, ('#ffb38a', '#ffeedd'), ('#8ec46d', '#76ad5a'), 'mushroom', 31, keep_out=[(4.5, 6.0, 3.2)])
    raider_gate(add(MUSH, (0, 9.5, 0)), closed=False)
    nest(add(MUSH, (3.4, 4.6, 0)), 1.0)
    sitting_giant(LOOKS['mushroom'], add(MUSH, (5.5, 6.2, 0)), heading(-1.0, -0.8), S, 14.5, 16.5)

    realm_set(VOLC, ('#4a1f22', '#d65f36'), ('#4d3f3b', '#3a302e'), 'lava', 41, night=True, keep_out=[(-2.6, 5.8, 3.4)])
    raider_gate(add(VOLC, (0, 9.5, 0)), closed=False)
    nest(add(VOLC, (-0.6, 4.4, 0)), 1.0, color='#5a3a2a')
    egg(add(VOLC, (-0.6, 4.4, 0.22)), RAR['rare'], '#1c5fa8', seed=91)
    sitting_giant(LOOKS['volcano'], add(VOLC, (-2.8, 6.0, 0)), heading(1.0, -1.0), S, 16.0, 18.0)
    snore(raider_head(lambda t: add(VOLC, (-2.8, 6.0, 0)), lambda t: heading(1.0, -1.0), lambda t: 1.0, S), 16.2, 17.2,
          every=0.5)

    realm_set(CLOUD, ('#86bcff', '#ffffff'), ('#f6f8ff', '#e2e8ff'), 'cloud', 51, keep_out=[(-4.5, 6.0, 3.2)])
    raider_gate(add(CLOUD, (0, 9.5, 0)), closed=False)
    nest(add(CLOUD, (-3.2, 4.8, 0)), 1.0, color='#e0c890')
    sitting_giant(LOOKS['clouds'], add(CLOUD, (-5.4, 6.3, 0)), heading(1.0, -0.8), S, 17.5, 19.0)

    # Moonrise Base: low gravity, and something golden
    realm_set(MOON, ('#04050d', '#161a3a'), ('#bcbfc7', '#a4a7af'), 'moon', 61, night=True,
              keep_out=[(10.5, 6.0, 4.0), (13.0, 5.0, 3.5)])
    raider_gate(add(MOON, (0, 9.5, 0)), closed=False)
    L.sphere(9, add(MOON, (-30, 60, 26)), L.glow('#7fb8ff', 1.3), seg=32)
    L.sphere(3, add(MOON, (34, 50, 30)), L.glow('#ffd8a8', 1.4), seg=24)
    NL = add(MOON, (10.0, 5.6, 0.0))
    nest(NL, 1.0, color='#8f929a')
    egg((NL[0], NL[1] - 0.15, 0.22 + NL[2]), RAR['legendary'], '#fff3bf', s=1.2, emit=1.2, seed=99)
    legend_beam(NL, RAR['legendary'])
    gm = sitting_giant(LOOKS['moon'], add(MOON, (13.0, 5.0, 0)), heading(-1.0, -0.8), S, 18.5, END)
    snore(raider_head(lambda t: add(MOON, (13.0, 5.0, 0)), lambda t: heading(-1.0, -0.8), lambda t: 1.0, S, above=0.5),
          20.0, END, every=0.7)
    for sd, c, at in ((52, MUSH, 14.9), (54, CLOUD, 17.7)):
        col = RAR['rare'] if c is MUSH else RAR['epic']
        e = egg((0, 0, 0), col, '#ffffff', seed=sd)
        fn = r2 if c is MUSH else r4
        L.bake(e, lambda t, fn=fn: {'loc': add(fn(t), (0, 0, 2.08))}, at - 0.05, at + 1.45)
        vis(e, False, [at, at + 1.4])

    # ---- camera
    def kidcam(off, look):
        return lambda t: (add(k_pos(t), off), add(k_pos(t), look))

    def fixed(c, g):
        return lambda t: (c, g)

    def sky_follow(t):
        p = k_pos(t)
        return (add(p, (4.6, 2.2, -1.2)), add(p, (0.0, -0.8, 0.5)))

    H.shots(
        (0.0, kidcam((2.2, -8.0, 1.8), (-0.4, 2.4, 2.5))),
        (0.95, fixed((-13.0, 19.0, 3.0), (0.0, 22.0, 5.0))),
        (1.55, sky_follow),
        (2.3, fixed((1.5, -2.0, 1.5), (-1.0, 3.0, 0.8))),
        (4.9, kidcam((-6.5, -1.8, 2.6), (3.0, 2.6, 1.0))),
        (7.15, fixed((-2.8, 11.0, 2.6), (2.0, 17.8, 2.2))),
        (7.5, kidcam((9.0, -1.5, 2.2), (-1.0, 0.8, 2.6))),
        (7.88, fixed((-3.2, 1.0, 1.7), (0.4, 10.4, 2.8))),
        (9.3, H.dolly((HX + 3.4, HY - 6.4, 2.9), (HX + 3.0, HY - 5.4, 2.6), (HX - 0.3, HY + 0.4, 1.3), (HX - 0.3, HY + 0.4, 1.3), 9.3, 11.1)),
        (11.1, H.dolly((-3.0, 1.2, 2.4), (-3.4, 1.8, 2.3), (-8.6, 5.0, 2.0), (-8.6, 5.0, 2.1), 11.1, 12.6)),
        (12.6, H.dolly((3.4, 28.0, 3.0), (2.8, 30.0, 3.0), (0.0, 44.0, 4.0), (0.0, 44.0, 3.8), 12.6, 13.45)),
        (13.45, fixed(add(PINE, (2.6, -4.6, 1.6)), add(PINE, (-0.8, 4.5, 2.2)))),
        (14.9, fixed(add(MUSH, (-2.6, -4.6, 1.6)), add(MUSH, (0.8, 4.5, 2.3)))),
        (16.3, fixed(add(VOLC, (3.2, -3.2, 1.5)), add(VOLC, (-1.2, 4.8, 1.6)))),
        (17.7, fixed(add(CLOUD, (2.6, -4.6, 1.6)), add(CLOUD, (-0.8, 4.5, 2.2)))),
        (18.8, fixed(add(MOON, (4.6, -7.2, 0.8)), add(MOON, (-0.2, 2.6, 3.6)))),
        (19.95, H.dolly(add(MOON, (-2.6, -3.2, 2.0)), add(MOON, (-1.4, -2.6, 2.2)), add(MOON, (4.0, 3.0, 2.0)),
                        add(MOON, (10.0, 5.6, 3.4)), 19.95, 21.0)),
        (21.0, fixed(add(MOON, (3.4, -2.6, 1.7)), add(MOON, (9.4, 6.0, 2.0)))),
        (22.4, H.dolly(add(MOON, (3.0, -3.2, 1.7)), add(MOON, (3.9, -1.8, 1.8)), add(MOON, (9.4, 6.0, 2.0)),
                       add(MOON, (9.8, 6.0, 2.1)), 22.4, END)),
    )

    # ---- the hook: so close... YOINK... thrown all the way home
    H.slam('GOT IT!', 0.05, 0.78, x=-2.6, y=2.6, size=2.0, sound='hit', spoken='Got it!', tilt=0.08)
    for tt in (0.15, 0.45, 0.75):
        H.sfx(tt, 'thud', vol=0.8)
        H.shake(tt, 0.2, 0.01)
    H.sfx(0.8, 'pop')
    H.sfx(0.82, 'scratch')
    H.punch(0.8, 1.15, 0.25)
    H.slam('YOINK!', 0.82, 1.5, y=2.5, size=2.4, sound=None, spoken='Yoink!')
    H.sfx(1.05, 'whoosh')
    H.sfx(1.6, 'swoosh')
    H.slam('WHEEE!', 1.6, 2.3, x=1.6, y=-2.3, size=2.2, sound=None, hit=False, spoken='Wheee!', tilt=-0.1)
    H.sfx(2.4, 'thud', vol=1.0)
    H.sfx(2.42, 'hit')
    H.shake(2.4, 0.45, 0.03)
    H.punch(2.4, 1.18, 0.3)
    H.slam('BONK!', 2.42, 3.0, y=2.6, size=2.6, sound=None, spoken='Bonk!')
    H.hush(2.45, 3.8, drop=False)
    H.overlay(3.0, 3.8)
    H.sfx(3.05, 'sad')
    H.slam('TOO SLOW!', 3.02, 3.78, y=2.4, size=2.3, sound=None, spoken='Too slow!')
    H.card('GET FASTER!', 3.8, 4.9, sub='Speed opens new realms!', sound='drop', spoken='Get faster!')

    # ---- sneak: just a gentle push on the stick
    st, knob = hud_stick(-5.4, -2.3, 4.95, 7.15)
    for tt, y in ((4.95, 0.0), (5.3, 0.15), (6.9, 0.15), (7.05, 0.0)):
        L.key(knob, tt, loc=(0.0, y, 0.12))
    hand = H.hand(scale=0.75)
    L.pop(hand, 5.1, 0.25, 0.75, out=7.0, out_dur=0.15)
    for tt, x, y in ((5.1, -5.4, -2.3), (5.3, -5.4, -2.15), (6.9, -5.4, -2.15)):
        L.key(hand, tt, loc=(x, y, 1.2))
    H.tap(hand, 5.25, -5.4, -2.15, hold=1.6, ring=False)
    L.caption('Push gently to sneak', 5.15, 7.1, x=3.5, y=3.3, size=0.95, spoken='Push gently to sneak.')

    # ---- E to steal it: that always wakes the giant
    btn, face = hud_button('E', 5.3, -2.2, 7.0, 7.7, r=0.85, color='#ffd23f')
    h2 = H.hand(scale=0.75)
    L.pop(h2, 7.0, 0.15, 0.75, out=7.55, out_dur=0.12)
    for tt, x, y in ((7.0, 6.3, -3.0), (7.1, 5.35, -2.15)):
        L.key(h2, tt, loc=(x, y, 1.2))
    H.tap(h2, 7.16, 5.35, -2.15)
    press(face, 7.16)
    H.slam('STEAL IT!', 7.16, 7.55, x=-3.4, y=2.5, size=2.0, sound='hit', spoken='Steal it!')
    H.sfx(7.22, 'alarm')
    for tt in (7.7, 8.0, 8.3, 8.6):
        H.sfx(tt, 'thud', vol=0.8)
        H.shake(tt, 0.2, 0.012)
    H.sfx(8.62, 'whoosh')
    for tt in (8.75, 9.05):
        H.sfx(tt, 'thud', vol=1.0)
        H.shake(tt, 0.3, 0.02)
    H.slam('HOME FREE!', 8.62, 9.28, x=-3.4, y=0.4, size=1.9, sound='hit', spoken='Home free!', tilt=-0.06)

    # ---- hatch it with a times-tables answer
    H.say(9.55, 'Six times seven?')
    ask('6 × 7', '42', 9.35, 10.25, 10.72, plate='#c2410c')
    pad = hud_pad(5.0, -1.3, 9.4, 10.6)
    h3 = H.hand(scale=0.7)
    L.pop(h3, 9.55, 0.2, 0.7, out=10.4, out_dur=0.15)
    L.key(h3, 9.55, loc=(6.6, -3.6, 1.2))
    for tt, lab in ((9.75, '4'), (10.0, '2'), (10.25, 'OK')):
        x, y, kk = pad[lab]
        L.key(h3, tt - 0.12, loc=(x, y, 1.2))
        H.tap(h3, tt, x, y, ring=False)
        press(kk, tt)
    H.sfx(10.3, 'drumroll', dur=0.4)
    H.sfx(10.7, 'pop', vol=0.5)
    H.sfx(10.72, 'sparkle')
    H.flash(10.7, '#e6ffe9', 2, 1.2)
    H.slam('DAISY LAMB!', 10.72, 11.08, y=2.4, size=2.0, color='#b2f2bb', sound='hit', spoken='Daisy Lamb!')

    # ---- buy Speed at the stall (that's another answer)
    hud_button('E', 5.3, -2.2, 11.15, 11.75, r=0.85, color='#ffd23f')
    h4 = H.hand(scale=0.75)
    L.pop(h4, 11.15, 0.15, 0.75, out=11.6, out_dur=0.12)
    for tt, x, y in ((11.15, 6.3, -3.0), (11.3, 5.35, -2.15)):
        L.key(h4, tt, loc=(x, y, 1.2))
    H.tap(h4, 11.4, 5.35, -2.15)
    ask('4 × 9', '36', 11.45, 11.95, 12.55, plate='#c2410c')
    H.slam('SPEED UP!', 12.0, 12.58, y=-1.6, size=2.3, color='#ffe066', sound='hit', spoken='Speed up!')
    H.sfx(12.02, 'levelup')

    def speed(t):
        v = 2 + H.span(t, 11.95, 12.1)
        v += 2 * H.span(t, 14.9, 15.2, smooth=False)
        v += 15 * H.span(t, 16.3, 16.65, smooth=False)
        v += 5 * H.span(t, 17.7, 17.95, smooth=False)
        v += 13 * H.span(t, 18.8, 19.15, smooth=False)
        return int(round(v))
    H.counter('SPEED %d', speed, 11.15, 19.95, x=-5.0, y=3.45, size=0.8, width=5.2, color='#ffe066', sound='tick')

    # ---- speed opens the gate... and every realm after it
    H.sfx(12.75, 'zap')
    H.sfx(12.78, 'sparkle')
    H.slam('GATE OPEN!', 12.75, 13.4, y=-2.2, size=2.1, sound='hit')
    H.sfx(13.3, 'whoosh')
    H.flash(13.42, '#e8fdff', 3, 1.4)
    for t0, t1, name, plate, word, spoken, col in (
            (13.45, 14.9, 'PINEWOOD FOREST', '#2f6b3a', 'NEW REALM!', 'New realm!', '#ffffff'),
            (14.9, 16.3, 'MUSHROOM HOLLOW', '#b0342f', 'KEEP GOING!', 'Keep going!', '#ffffff'),
            (16.3, 17.7, 'EMBER VOLCANO', '#4a1f22', 'TIPTOE!', 'Tiptoe!', '#ffd8a8'),
            (17.7, 18.8, 'CLOUDTOP KINGDOM', '#4f7fd0', 'SKY HIGH!', 'Sky high!', '#ffffff'),
            (18.8, 19.95, 'MOONRISE BASE', '#161a3a', 'MOON JUMP!', 'Moon jump!', '#ffffff')):
        hud_tag(name, t0 + 0.05, t1 - 0.05, 4.2, 3.45, plate=plate, size=0.62)
        H.sfx(t0, 'whoosh')
        tw = t0 + (0.35 if word != 'MOON JUMP!' else 0.3)
        H.slam(word, tw, t1 - 0.08, y=-2.1, size=2.2, color=col, sound='hit', spoken=spoken,
               tilt=0.07 if int(t0 * 10) % 2 else -0.07)
    H.sfx(19.05, 'swoosh')

    # ---- the cliffhanger: hush on the Moon, and a golden beam
    H.hush(19.95, 22.4, drop=True)
    L.caption("Wait... what's that?", 20.0, 21.0, spoken="What's that?")
    H.sfx(20.6, 'riser', dur=1.0)
    H.sfx(21.02, 'sparkle')
    H.flash(21.0, '#fff3bf', 2, 1.0)
    H.punch(21.0, 1.12, 0.3)
    H.slam('A LEGENDARY\nEGG?!', 21.02, 22.38, x=-2.9, y=0.6, size=1.8, color='#ffe066', sound='boom', spoken='A legendary egg?!')

    # ---- the challenge
    H.slam('CAN YOU\nSTEAL IT?', 22.45, END - 0.15, x=-2.9, y=0.2, size=1.9, sound=None, spoken='Can YOU steal it?')
    eb, eface = hud_button('E', 5.3, -2.2, 22.9, END - 0.1, r=0.85, color='#ffd23f')
    h5 = H.hand(scale=0.75)
    L.pop(h5, 23.0, 0.25, 0.75, out=END - 0.2, out_dur=0.15)
    for tt, x, y in ((23.0, 6.3, -3.0), (23.4, 5.35, -2.15), (24.6, 5.35, -2.15)):
        L.key(h5, tt, loc=(x, y, 1.2))
    H.tap(h5, 23.55, 5.35, -2.15)
    H.tap(h5, 24.35, 5.35, -2.15)
    press(eface, 23.55)
    press(eface, 24.35)


# ------------------------------------------------------------------ Egg Deeps

TEAL = {'shirt': '#2fbfae', 'pants': '#3a5a8a', 'hat': '#ecdcae', 'pack': '#c0703a'}
DR = {'common': '#c9d4de', 'uncommon': '#62d672', 'rare': '#43a8ff', 'epic': '#b06cff', 'legendary': '#ffbf2e',
      'mythic': '#ff4fae', 'secret': '#ffffff'}
# the giants of each realm, from egg-deeps-3d/js/data.js
DLOOK = {
    'sunny': {'skin': '#b5d68a', 'cloth': '#8a5a3a', 'hat': 'flowers', 'eye': '#3a2a1a'},
    'toadstool': {'skin': '#c9aad8', 'cloth': '#6a4a8a', 'hat': 'mushroom', 'eye': '#2a1a3a'},
    'grotto': {'skin': '#6cb8b2', 'cloth': '#2a5a6a', 'hat': 'shell', 'eye': '#0a2a2a'},
    'crystal': {'skin': '#9a8cc8', 'cloth': '#4a3a7a', 'hat': 'crystal', 'eye': '#ffffff'},
    'ember': {'skin': '#5c3232', 'cloth': '#2a1a1a', 'hat': 'lavahorns', 'eye': '#ffd04a', 'cracks': '#ff7a2a'},
    'core': {'skin': '#3c3c8e', 'cloth': '#1c1c4e', 'hat': 'starcrown', 'eye': '#ffffff', 'stars': True},
}


def shade(hexc, k):
    return L.mix_hex(hexc, '#ffffff', k) if k > 0 else L.mix_hex(hexc, '#000000', -k)


_INK = {}


def ink_outline(root, w=0.035):
    """The game's cel look: a dark outline round every part (an inside-out
    shell that only shows at the edges). Call it before anything animates
    the model's scale."""
    if 'm' not in _INK:
        m, nt, out = L._new_mat('Ink')
        e = nt.nodes.new('ShaderNodeEmission')
        e.inputs['Color'].default_value = L.rgb('#20162e')
        e.inputs['Strength'].default_value = 1.0
        nt.links.new(e.outputs[0], out.inputs[0])
        m.use_backface_culling = True
        try:
            m.use_backface_culling_shadow = True
        except Exception:
            pass
        _INK['m'] = m
    ink = _INK['m']
    for o in [root] + list(root.children_recursive):
        if o.type != 'MESH':
            continue
        k, p = 1.0, o
        while p is not None:
            k *= (abs(p.scale.x) + abs(p.scale.y) + abs(p.scale.z)) / 3.0
            p = p.parent
        me = o.data
        if len(me.materials) < 2:
            me.materials.append(None)
        o.material_slots[1].link = 'OBJECT'
        o.material_slots[1].material = ink
        mod = o.modifiers.new('Ink', 'SOLIDIFY')
        mod.thickness = w / max(k, 1e-3)
        mod.offset = 1.0
        mod.use_flip_normals = True
        mod.use_rim = False
        mod.material_offset = 1
    return root


def explorer(c, s=1.15):
    """The Egg Deeps explorer: a round little adventurer in a pith helmet with
    a headlamp, and a lantern on the backpack. Same rig as blocky_kid, so
    animate_kid() moves it. Returns the rig, plus the lantern's material."""
    root = L.empty((0, 0, 0), name='Explorer')
    sc = L.empty((0, 0, 0), root, scale=s, name='ExScale')
    body = L.empty((0, 0, 0), sc, name='ExBody')
    skin = L.mat('#ffd6b8', rough=0.6)
    shirt, pants = L.mat(c['shirt'], rough=0.6), L.mat(c['pants'], rough=0.7)
    boot = L.mat('#6a4a32', rough=0.7)
    legs, arms = [], []
    for sx in (-1, 1):
        hp = L.empty((sx * 0.14, 0, 0.42), body, name='ExHip')
        L.sphere(1, (0, 0, -0.17), pants, hp, seg=14, scale=(0.17, 0.17, 0.22))
        L.box((0.19, 0.28, 0.14), (0, -0.05, -0.36), boot, bevel=0.05, parent=hp)
        legs.append(hp)
    torso = L.empty((0, 0, 0.42), body, name='ExTorso')
    L.sphere(1, (0, 0, 0.2), shirt, torso, seg=22, scale=(0.3, 0.26, 0.3))
    L.cyl(1, 1, (0, 0, 0.03), L.mat('#6a4a32', rough=0.7), parent=torso, seg=18).scale = (0.29, 0.25, 0.07)
    L.box((0.07, 0.03, 0.06), (0, -0.25, 0.065), L.mat('#ffd23f', rough=0.4), bevel=0.01, parent=torso)
    L.box((0.36, 0.2, 0.38), (0, 0.27, 0.24), L.mat(c['pack'], rough=0.6), bevel=0.06, parent=torso)
    L.box((0.28, 0.06, 0.14), (0, 0.37, 0.12), L.mat(shade(c['pack'], -0.2), rough=0.6), bevel=0.03, parent=torso)
    lan = L.empty((0.2, 0.37, 0.08), torso, name='Lantern')
    for z in (0.1, -0.1):
        L.box((0.13, 0.13, 0.03), (0, 0, z), L.mat('#3a2a1a', rough=0.6), bevel=0.01, parent=lan)
    lm, lnt, lout = L._new_mat('LanternFlame')
    le = lnt.nodes.new('ShaderNodeEmission')
    le.inputs['Color'].default_value = L.rgb('#ffd27a')
    le.inputs['Strength'].default_value = 3.0
    lnt.links.new(le.outputs[0], lout.inputs[0])
    L.sphere(1, (0, 0, 0), lm, lan, seg=10, scale=(0.06, 0.06, 0.08))
    for sx in (-1, 1):
        sh = L.empty((sx * 0.3, 0, 0.32), torso, name='ExArm')
        L.sphere(1, (0, 0, -0.12), shirt, sh, seg=12, scale=(0.13, 0.13, 0.16))
        L.sphere(0.08, (0, 0, -0.27), skin, sh, seg=10)
        arms.append(sh)
    head = L.empty((0, 0, 0.55), torso, name='ExHead')
    L.sphere(1, (0, 0, 0.3), skin, head, seg=24, scale=(0.33, 0.31, 0.31))
    ink = L.mat('#1a1222', rough=0.3)
    for sx in (-1, 1):
        L.sphere(1, (sx * 0.11, -0.28, 0.31), ink, head, seg=10, scale=(0.045, 0.03, 0.06), rot=(0, 0, sx * 0.3))
        L.sphere(0.016, (sx * 0.11 + 0.012, -0.305, 0.33), L.glow('#ffffff', 2), head, seg=6)
        L.sphere(1, (sx * 0.19, -0.25, 0.22), L.mat('#ffa8a8', rough=0.6), head, seg=8, scale=(0.05, 0.02, 0.03))
    L.tube([(-0.05, -0.305, 0.21), (0, -0.312, 0.185), (0.05, -0.305, 0.21)], 0.012, L.mat('#7a2a2a', rough=0.5), head)
    L.sphere(1, (0, 0.12, 0.42), L.mat('#6a3a22', rough=0.7), head, seg=12, scale=(0.3, 0.26, 0.18))
    hat = L.mat(c['hat'], rough=0.6)
    hemi(1, (0, 0, 0.44), hat, head, scale=(0.36, 0.37, 0.3))
    L.cyl(1, 1, (0, 0, 0.42), hat, parent=head, seg=28).scale = (0.5, 0.52, 0.035)
    L.cyl(1, 1, (0, 0, 0.46), L.mat(shade(c['hat'], -0.25), rough=0.6), parent=head, seg=28).scale = (0.365, 0.375, 0.06)
    L.cyl(0.07, 0.1, (0, -0.32, 0.56), L.mat('#4a4a5a', rough=0.5), rot=(PI / 2, 0, 0), parent=head, seg=12)
    L.sphere(1, (0, -0.38, 0.56), L.glow('#fff6c0', 4.0), head, seg=10, scale=(0.055, 0.03, 0.055))
    ink_outline(root, 0.022)
    return {'root': root, 'body': body, 'legs': legs, 'arms': arms, 'head': head, 'lantern': le}


def deep_giant(look, s=1.0):
    """An Egg Deeps giant: a big pear of a body, round head with tusks and
    bushy brows, long arms with big hands, and the realm's hat. Faces -Y."""
    sk, skD, skL = look['skin'], shade(look['skin'], -0.15), shade(look['skin'], 0.25)
    mf = lambda c: L.mat(c, rough=0.75)
    root = L.empty((0, 0, 0), name='DeepGiant')
    sc = L.empty((0, 0, 0), root, scale=s, name='DGScale')
    hips = L.empty((0, 0, 1.35), sc, name='DGHips')
    L.sphere(1, (0, 0, 0.95), mf(sk), hips, seg=28, scale=(1.12, 0.95, 1.15))
    L.sphere(1, (0, -0.32, 0.78), mf(skL), hips, seg=22, scale=(0.86, 0.68, 0.8))
    L.cyl(1, 1, (0, 0, 0.0), mf(look['cloth']), parent=hips, seg=24).scale = (1.08, 0.92, 0.55)
    L.box((0.8, 0.14, 0.7), (0, -0.75, -0.2), mf(look['cloth']), bevel=0.05, parent=hips)
    L.torus(1.0, 0.22, (0, 0, 0.5), mf(shade(look['cloth'], -0.25)), parent=hips, seg=36).scale = (1.08, 0.92, 1.0)
    if look.get('stars'):
        for i in range(12):
            a, e = i * 2.39, (i / 12) * 1.6 - 0.6
            L.sphere(0.06, (math.cos(a) * math.cos(e) * 1.12, -math.sin(a) * math.cos(e) * 0.96, 0.95 + math.sin(e) * 1.15),
                     L.glow('#ffffff', 4.0), hips, seg=6)
    if look.get('cracks'):
        for i in range(9):
            a = (i / 9) * 2 * PI + 0.3
            L.box((0.05, 0.36, 0.5), (math.cos(a) * 1.0, -math.sin(a) * 0.86, 0.9 + math.sin(i * 2.1) * 0.4),
                  L.glow(look['cracks'], 3.0), bevel=0.0, rot=(0.3 * i, 0, a), parent=hips)
    neck = L.empty((0, -0.1, 1.95), hips, name='DGNeck')
    head = L.empty((0, 0, 0), neck, name='DGHead')
    L.sphere(1, (0, 0, 0.5), mf(sk), head, seg=26, scale=(0.68, 0.64, 0.64))
    L.sphere(1, (0, -0.62, 0.42), mf(skD), head, seg=14, scale=(0.22, 0.2, 0.2))
    for sx in (-1, 1):
        L.sphere(1, (sx * 0.68, 0.02, 0.5), mf(sk), head, seg=12, scale=(0.16, 0.12, 0.22))
    dark = L.mat('#2a1a22', rough=0.5)
    shut = L.empty((0, 0, 0), head, name='Shut')
    opened = L.empty((0, 0, 0), head, name='Open')
    for sx in (-1, 1):
        L.box((0.2, 0.04, 0.045), (sx * 0.24, -0.6, 0.66), dark, bevel=0.01, rot=(0, sx * 0.15, 0), parent=shut)
        L.sphere(1, (sx * 0.24, -0.56, 0.68), L.mat('#ffffff', rough=0.3), opened, seg=14, scale=(0.13, 0.08, 0.15))
        eye = look.get('eye', '#2a1a22')
        L.sphere(1, (sx * 0.24, -0.62, 0.67), L.glow(eye, 3.0) if eye in ('#ffffff', '#ffd04a') else L.mat(eye, rough=0.3),
                 opened, seg=10, scale=(0.065, 0.04, 0.075))
        L.box((0.3, 0.1, 0.09), (sx * 0.26, -0.56, 0.86), mf(skD), bevel=0.04, rot=(0, sx * 0.2, 0), parent=head)
    L.sphere(1, (0, -0.56, 0.22), L.mat('#4a1a2a', rough=0.5), head, seg=12, scale=(0.16, 0.06, 0.08))
    for sx in (-1, 1):
        L.cone(0.04, 0.12, (sx * 0.14, -0.58, 0.18), L.mat('#fff6e0', rough=0.5), parent=head, seg=6)
    hat = L.empty((0, 0, 1.02), head, name='DGHat')
    kind = look.get('hat')
    if kind == 'flowers':
        for i in range(9):
            a = 2 * PI * i / 9
            col = ['#ff8fb1', '#ffe066', '#ffffff', '#8fd0ff'][i % 4]
            L.sphere(1, (math.cos(a) * 0.5, math.sin(a) * 0.5, -0.1), L.mat(col, rough=0.6), hat, seg=10, scale=(0.12, 0.12, 0.09))
            L.sphere(0.05, (math.cos(a) * 0.5, math.sin(a) * 0.5, -0.04), L.mat('#ffd23f', rough=0.5), hat, seg=6)
        L.torus(0.5, 0.075, (0, 0, -0.12), L.mat('#5fa848', rough=0.7), parent=hat, seg=24)
    elif kind == 'mushroom':
        L.cyl(1, 1, (0, 0, -0.08), L.mat('#fff0dc', rough=0.7), parent=hat, seg=20).scale = (0.82, 0.82, 0.06)
        hemi(1, (0, 0, -0.04), L.mat('#a050e0', rough=0.6), hat, scale=(0.9, 0.9, 0.62))
        for i in range(7):
            a, e = 2 * PI * i / 7, 0.5 + (i % 2) * 0.35
            L.sphere(1, (math.cos(a) * math.cos(e) * 0.9, math.sin(a) * math.cos(e) * 0.9, -0.04 + math.sin(e) * 0.62),
                     L.glow('#ffe6ff', 2.5), hat, seg=8, scale=(0.09, 0.09, 0.05))
    elif kind == 'shell':
        for i in range(8):
            a = 2 * PI * i / 8
            L.cyl(0.06, 0.9, (math.cos(a) * 0.4, math.sin(a) * 0.4, -0.2), L.mat('#3fa88a', rough=0.6),
                  rot=(-math.sin(a) * 0.5, math.cos(a) * 0.5, 0), parent=hat, seg=6)
        L.sphere(1, (0, -0.2, 0), L.mat('#ffb0c8', rough=0.5), hat, seg=12, scale=(0.26, 0.2, 0.16))
        L.sphere(0.07, (0, -0.33, 0.06), L.glow('#5ff2e6', 3.0), hat, seg=8)
    elif kind == 'crystal':
        for x, z, r, h, ry in ((0, 0, 0.16, 0.8, 0), (0.3, -0.1, 0.12, 0.55, 0.4), (-0.3, -0.1, 0.12, 0.5, -0.4)):
            L.cone(r * 1.4, h, (x, 0, z + h * 0.4), L.glow('#c08aff', 2.0), rot=(0, ry, 0), parent=hat, seg=6)
        for sx in (-1, 1):
            for k in range(3):
                L.cone(0.16, 0.5 - k * 0.1, (sx * (0.85 + k * 0.12), 0.2 - k * 0.15, 1.75 - k * 0.1),
                       L.glow('#ff8ae0' if k == 1 else '#c08aff', 2.0), rot=(0, sx * (0.4 + k * 0.2), 0), parent=hips, seg=6)
    elif kind == 'lavahorns':
        for sx in (-1, 1):
            L.cone(0.15, 0.75, (sx * 0.5, 0, -0.25), L.mat('#2a1a1a', rough=0.6), rot=(0, sx * 0.7, 0), parent=hat, seg=8)
            L.cone(0.07, 0.22, (sx * 0.95, 0, 0.25), L.glow('#ff8a2a', 4.0), rot=(0, sx * 0.7, 0), parent=hat, seg=8)
    elif kind == 'starcrown':
        L.cyl(0.5, 0.22, (0, 0, -0.1), L.glow('#ffd23f', 2.2), parent=hat, seg=16)
        for i in range(5):
            a = 2 * PI * i / 5
            L.star_mesh(loc=(math.cos(a) * 0.5, math.sin(a) * 0.5, 0.25), m=L.glow('#fff4a0', 3.5), parent=hat,
                        scale=0.17, rot=(PI / 2, 0, a + PI / 2))
    arms = []
    for sx in (-1, 1):
        sh = L.empty((sx * 1.05, 0, 1.55), hips, name='DGArm')
        L.sphere(1, (0, 0, -0.45), mf(sk), sh, seg=16, scale=(0.62 * 0.5, 0.62 * 0.5, 0.7 * 0.62))
        el = L.empty((0, 0, -0.95), sh, name='DGElbow')
        L.sphere(1, (0, 0, -0.38), mf(sk), el, seg=16, scale=(0.66 * 0.5, 0.66 * 0.5, 0.55 * 0.7))
        L.sphere(1, (0, -0.05, -0.9), mf(skD), el, seg=14, scale=(0.4, 0.4, 0.36))
        for f in range(3):
            L.sphere(1, ((f - 1) * 0.18, -0.22, -1.15), mf(skD), el, seg=10, scale=(0.13, 0.13, 0.15))
        arms.append((sh, el))
    legs = []
    for sx in (-1, 1):
        hp = L.empty((sx * 0.52, 0, 0.05), hips, name='DGLeg')
        L.sphere(1, (0, 0, -0.5), mf(sk), hp, seg=16, scale=(0.75 * 0.55, 0.75 * 0.55, 0.6))
        L.box((0.62, 0.9, 0.34), (0, -0.18, -1.1), mf(skD), bevel=0.14, parent=hp)
        legs.append(hp)
    ink_outline(root, 0.05)
    return {'root': root, 'hips': hips, 'head': head, 'arms': arms, 'legs': legs, 'shut': shut, 'open': opened, 's': s}


def animate_deep_giant(g, pos, face, sit, run, reach, t0, t1, eyes_open=(), up=None, step=1):
    """sit 1 slumped asleep, 0 standing; run 0..1; reach 0..1 arms out in
    front; up 0..1 arms raised (a stomp)."""
    up = up or (lambda t: 0.0)

    def ph(t):
        return t * 8.0
    L.bake(g['root'], lambda t: {'loc': pos(t), 'rot': (0, 0, face(t))}, t0, t1, step=step, rot=True)
    L.bake(g['hips'], lambda t: {'loc': (0, 0, 0.62 + 0.73 * (1 - sit(t)) + 0.12 * run(t) * abs(math.sin(ph(t)))),
                                 'rot': (-0.28 * sit(t) + 0.15 * run(t), 0, 0)}, t0, t1, step=step, rot=True)
    for i, lg in enumerate(g['legs']):
        sx = -1 if i == 0 else 1
        L.bake(lg, lambda t, sx=sx: {'rot': (-1.45 * sit(t) + sx * 0.8 * run(t) * math.sin(ph(t)), 0, sx * 0.35 * sit(t))},
               t0, t1, step=step, rot=True, loc=False)
    for i, (sh, el) in enumerate(g['arms']):
        sx = -1 if i == 0 else 1
        L.bake(sh, lambda t, sx=sx: {'rot': (-0.35 * sit(t) - 1.3 * reach(t) * (1 - sit(t)) - 2.6 * up(t)
                                             - sx * 0.7 * run(t) * (1 - reach(t)) * math.sin(ph(t)), -sx * (0.12 + 0.43 * sit(t)), 0)},
               t0, t1, step=step, rot=True, loc=False)
        L.bake(el, lambda t: {'rot': (-0.15 - 0.75 * sit(t), 0, 0)}, t0, t1, step=step, rot=True, loc=False)
    L.bake(g['head'], lambda t: {'rot': (0.42 * sit(t), -0.18 * sit(t), 0)}, t0, t1, step=step, rot=True, loc=False)
    vis(g['shut'], True, list(eyes_open))
    vis(g['open'], False, list(eyes_open))


def deep_head(pos, face, sit, s, above=0.0):
    """Where an Egg Deeps giant's head is (world)."""
    def fn(t):
        k = sit(t)
        a = -0.28 * k
        hz = 0.62 + 0.73 * (1 - k)
        ly = -0.1 * math.cos(a) - 2.45 * math.sin(a)
        lz = -0.1 * math.sin(a) + 2.45 * math.cos(a)
        th = face(t)
        p = pos(t)
        return (p[0] - s * ly * math.sin(th), p[1] + s * ly * math.cos(th), p[2] + s * (hz + lz) + above)
    return fn


def still_giant(look, at, face, s, t0, t1, wake=()):
    g = deep_giant(look, s)
    animate_deep_giant(g, lambda t: at, lambda t: face, lambda t: 1.0, lambda t: 0.0, lambda t: 0.0, t0, t1,
                       eyes_open=wake, step=6)
    return g


def deep_creature(kind, loc, s=1.0):
    """The creatures you hatch, after creature.js: round little things with
    big eyes. Faces -Y, sits on loc."""
    root = L.empty(loc, name='Creature')
    sc = L.empty((0, 0, 0), root, scale=s)
    ink = L.mat('#1a1222', rough=0.3)

    def eyes(y, z, dx=0.15, r=0.07):
        for sx in (-1, 1):
            L.sphere(1, (sx * dx, y, z), ink, sc, seg=10, scale=(r * 0.8, r * 0.5, r))
            L.sphere(r * 0.3, (sx * dx + 0.02, y - r * 0.45, z + r * 0.35), L.glow('#ffffff', 2), sc, seg=6)

    if kind == 'bunbun':
        b = L.mat('#fff3e6', rough=0.6)
        L.sphere(1, (0, 0, 0.46), b, sc, seg=24, scale=(0.5, 0.46, 0.46))
        L.sphere(1, (0, -0.28, 0.38), L.mat('#ffffff', rough=0.6), sc, seg=16, scale=(0.32, 0.2, 0.26))
        for sx in (-1, 1):
            L.sphere(1, (sx * 0.17, 0.02, 1.0), b, sc, seg=12, scale=(0.1, 0.07, 0.3), rot=(0, sx * 0.15, 0))
            L.sphere(1, (sx * 0.17, -0.04, 1.0), L.mat('#ffb3c8', rough=0.6), sc, seg=10, scale=(0.05, 0.03, 0.2), rot=(0, sx * 0.15, 0))
            L.sphere(1, (sx * 0.27, -0.36, 0.44), L.mat('#ffb3c8', rough=0.6), sc, seg=8, scale=(0.07, 0.02, 0.04))
        L.sphere(0.05, (0, -0.46, 0.47), L.mat('#ff8fa8', rough=0.5), sc, seg=8)
        L.sphere(0.13, (0, 0.46, 0.3), L.mat('#ffffff', rough=0.7), sc, seg=10)
        eyes(-0.4, 0.58)
    elif kind == 'sporepup':
        b = L.mat('#d9a6ff', rough=0.6)
        L.sphere(1, (0, 0.08, 0.5), b, sc, seg=20, scale=(0.32, 0.48, 0.3))
        L.sphere(1, (0, 0.0, 0.4), L.mat('#f6e6ff', rough=0.6), sc, seg=14, scale=(0.25, 0.36, 0.2))
        L.sphere(0.32, (0, -0.48, 0.82), b, sc, seg=20)
        L.sphere(1, (0, -0.76, 0.74), L.mat('#f6e6ff', rough=0.6), sc, seg=12, scale=(0.13, 0.1, 0.1))
        L.sphere(0.04, (0, -0.86, 0.77), ink, sc, seg=6)
        for sx in (-1, 1):
            L.sphere(1, (sx * 0.3, -0.42, 0.75), b, sc, seg=10, scale=(0.08, 0.1, 0.22), rot=(0, sx * 0.4, 0))
            for sy in (-0.22, 0.3):
                L.cyl(0.08, 0.32, (sx * 0.17, sy, 0.17), b, parent=sc, seg=10)
        hemi(1, (0, -0.48, 1.06), L.mat('#7ef9ff', rough=0.4, emit=0.6), sc, scale=(0.3, 0.3, 0.2))
        for a in range(5):
            L.sphere(0.05, (0.2 * math.cos(a * 1.25), -0.48 + 0.2 * math.sin(a * 1.25), 1.17), L.mat('#ffffff', rough=0.6), sc, seg=6)
        for k in range(5):
            L.sphere(0.06, (0.18 * (k % 2 * 2 - 1) * 0.8, 0.0 + 0.12 * k, 0.78), L.glow('#7ef9ff', 3.0), sc, seg=6)
        L.sphere(0.12, (0, 0.58, 0.6), b, sc, seg=10)
        eyes(-0.74, 0.92, dx=0.13, r=0.065)
    elif kind == 'jellybell':
        L.sphere(1, (0, 0, 0.75), L.mat('#ff9fe0', rough=0.3, emit=0.9), sc, seg=24, scale=(0.55, 0.55, 0.5))
        L.cyl(1, 1, (0, 0, 0.5), L.mat('#ffe0f6', rough=0.4, emit=0.6), parent=sc, seg=24).scale = (0.52, 0.52, 0.08)
        for i in range(7):
            a = 2 * PI * i / 7
            x, y = 0.35 * math.cos(a), 0.35 * math.sin(a)
            L.tube([(x, y, 0.5), (x * 1.1 + 0.05, y * 1.1, 0.3), (x * 0.95 - 0.05, y, 0.12), (x * 1.05, y * 1.05, -0.05)], 0.04,
                   L.glow('#ffd6ff', 1.6), sc)
        eyes(-0.5, 0.8, dx=0.17, r=0.075)
        L.tube([(-0.08, -0.53, 0.66), (0, -0.55, 0.62), (0.08, -0.53, 0.66)], 0.015, ink, sc)
    elif kind == 'shardcorn':
        w = L.mat('#ffffff', rough=0.5)
        L.sphere(1, (0, 0.1, 0.85), w, sc, seg=20, scale=(0.32, 0.55, 0.32))
        for sx in (-1, 1):
            for sy in (-0.2, 0.4):
                L.cyl(0.075, 0.65, (sx * 0.16, sy, 0.33), w, parent=sc, seg=10)
                L.cyl(0.085, 0.1, (sx * 0.16, sy, 0.04), L.mat('#c08aff', rough=0.4), parent=sc, seg=10)
        L.sphere(1, (0, -0.42, 1.12), w, sc, seg=14, scale=(0.18, 0.2, 0.28), rot=(0.5, 0, 0))
        L.sphere(0.27, (0, -0.58, 1.42), w, sc, seg=20)
        L.sphere(1, (0, -0.82, 1.35), L.mat('#f4ecff', rough=0.5), sc, seg=12, scale=(0.14, 0.13, 0.11))
        L.cone(0.07, 0.48, (0, -0.68, 1.82), L.glow('#d0a0ff', 2.5), rot=(-0.45, 0, 0), parent=sc, seg=8)
        for sx in (-1, 1):
            L.cone(0.07, 0.16, (sx * 0.16, -0.5, 1.68), w, rot=(0, sx * 0.3, 0), parent=sc, seg=6)
        for k, col in enumerate(('#ff9ae0', '#c08aff', '#8ad8ff', '#ff9ae0', '#c08aff')):
            L.sphere(0.12, (0, -0.42 + 0.17 * k, 1.62 - 0.14 * k), L.mat(col, rough=0.5, emit=0.4), sc, seg=10)
        for k, col in enumerate(('#ff9ae0', '#c08aff', '#8ad8ff')):
            L.sphere(0.13 - 0.02 * k, (0, 0.66 + 0.12 * k, 0.85 - 0.16 * k), L.mat(col, rough=0.5, emit=0.4), sc, seg=10)
        eyes(-0.8, 1.48, dx=0.13, r=0.06)
    elif kind == 'phoenixling':
        o = L.mat('#ffb03d', rough=0.5, emit=0.3)
        L.sphere(1, (0, 0, 0.5), o, sc, seg=22, scale=(0.46, 0.43, 0.46))
        L.sphere(1, (0, -0.26, 0.42), L.mat('#ffe6a0', rough=0.5), sc, seg=16, scale=(0.3, 0.2, 0.28))
        L.cone(0.08, 0.16, (0, -0.48, 0.55), L.mat('#ffd23f', rough=0.4), rot=(PI / 2, 0, 0), parent=sc, seg=8)
        for k, (x, h, col) in enumerate(((0, 0.5, '#ff5a2a'), (-0.13, 0.36, '#ffd23f'), (0.13, 0.36, '#ffd23f'))):
            L.cone(0.1, h, (x, 0.02, 0.92 + h * 0.4), L.glow(col, 3.0), rot=(0, x * 2, 0), parent=sc, seg=8)
        for sx in (-1, 1):
            wg = L.empty((sx * 0.44, 0.05, 0.55), sc)
            L.sphere(1, (sx * 0.16, 0, 0.05), L.glow('#ff7a2a', 2.2), wg, seg=10, scale=(0.22, 0.06, 0.14), rot=(0, -sx * 0.5, 0))
            L.drive(wg, 'rotation_euler', 1, '%f*sin(frame*0.9)' % (sx * 0.4))
        for k in range(3):
            L.cone(0.08, 0.4, ((k - 1) * 0.12, 0.5, 0.5), L.glow('#ff7a2a' if k != 1 else '#ffd23f', 2.6),
                   rot=(-1.1, (k - 1) * 0.3, 0), parent=sc, seg=8)
        eyes(-0.4, 0.62)
    ink_outline(root, 0.03)
    return root


def lantern_ring(cp, r=6.5, gaps=(), glow='#ffe08a', gap_w=0.5):
    """The camp's ring of lanterns. Giants never cross it."""
    for i in range(12):
        a = 2 * PI * i / 12
        if any(abs(math.atan2(math.sin(a - g), math.cos(a - g))) < gap_w for g in gaps):
            continue
        x, y = cp[0] + r * math.cos(a), cp[1] + r * math.sin(a)
        L.cyl(0.08, 1.7, (x, y, cp[2] + 0.85), L.mat('#6a4a32', rough=0.7), seg=6)
        L.box((0.3, 0.3, 0.36), (x, y, cp[2] + 1.8), L.mat('#3a2a1a', rough=0.6), bevel=0.04)
        L.sphere(1, (x, y, cp[2] + 1.8), L.glow(glow, 5.0), seg=10, scale=(0.13, 0.13, 0.15))


def hatching_stone(c, cliff, glow):
    """The hatching stone in every camp, with its ring of glowing runes."""
    st = L.empty(c, name='HatchStone')
    L.cyl(1.35, 0.6, (0, 0, 0.2), L.mat(shade(cliff, 0.15), rough=0.9), parent=st, seg=10)
    L.cyl(1.1, 0.12, (0, 0, 0.51), L.mat(shade(cliff, 0.3), rough=0.9), parent=st, seg=20)
    t = L.torus(0.62, 0.62 * 0.22, (0, 0, 0.62), L.mat('#c9a46a', rough=0.9), parent=st, seg=32)
    t.scale = (0.62, 0.62, 1.4 * 0.62)
    ink_outline(st, 0.03)
    rr = L.torus(1.2, 0.05, (0, 0, 0.58), L.glow(glow, 3.5), parent=st, seg=48)
    no_shadow(rr)
    return st


def deep_gate(c, cliff, next_glow, sign1, sign2, t_open=None):
    """A Deep Gate at the far rim, facing -Y: two pillars, an arch, the sign,
    and the shimmering lock in the next realm's colour."""
    g = L.empty(c, name='DeepGate')
    stone = L.mat(shade(cliff, 0.25), rough=0.85)
    for sx in (-1, 1):
        L.box((0.9, 0.9, 4.4), (sx * 2.7, 0, 2.2), stone, bevel=0.08, parent=g)
        L.box((1.15, 1.15, 0.3), (sx * 2.7, 0, 4.5), L.mat(shade(cliff, 0.4), rough=0.85), bevel=0.05, parent=g)
    L.tube([(2.7 * math.cos(PI * k / 16), 0, 4.4 + 1.6 * math.sin(PI * k / 16)) for k in range(17)], 0.3, stone, g)
    sg = L.empty((0, 0, 6.25), g, name='DGSign')
    L.box((3.6, 0.25, 1.45), (0, 0, 0), L.mat('#2a2040', rough=0.7), bevel=0.06, parent=sg)
    L.box((3.8, 0.2, 1.62), (0, 0.04, 0), L.mat(next_glow, rough=0.6, emit=0.5), bevel=0.06, parent=sg)
    ink_outline(g, 0.04)
    L.text(sign1, 0.5, (0, -0.15, 0.02), L.glow('#ffffff', 1.2), 'chewy', extrude=0.02, parent=sg, max_w=3.3)
    L.text(sign2, 0.34, (0, -0.15, -0.5), L.glow(next_glow, 1.4), 'chewy', extrude=0.02, parent=sg, max_w=3.3)
    lock = L.empty((0, 0, 0), g, name='Lock')
    L.box((4.5, 0.04, 4.4), (0, 0, 2.2), L.mat(next_glow, rough=0.5, emit=0.6, alpha=0.5), bevel=0.0, parent=lock)
    for i in range(7):
        L.box((0.12, 0.05, 4.4), (-2.0 + i * 0.66, -0.04, 2.2), L.glow(next_glow, 0.9), bevel=0.0, parent=lock)
    L.torus(0.55, 0.08, (0, -0.07, 2.3), L.mat('#2a2040', rough=0.5), rot=(PI / 2, 0, 0), parent=lock, seg=32)
    L.sphere(0.13, (0, -0.07, 2.42), L.mat('#2a2040', rough=0.5), lock, seg=10)
    L.box((0.14, 0.04, 0.34), (0, -0.07, 2.22), L.mat('#2a2040', rough=0.5), bevel=0.0, parent=lock)
    no_shadow(lock)
    if t_open is not None:
        L.key(lock, t_open, loc=(0, 0, 0), scale=(1, 1, 1))
        L.key(lock, t_open + 0.6, loc=(0, 0, 0), scale=(1, 1, 0.1))
        L.key(lock, t_open + 0.62, scale=(1, 1, 0.0001))
    return g


def deep_realm(c, fog, top, gnd, gnd2, kind, seed, n=22, keep_out=()):
    """A realm shelf seen up close: its sky, its ground, its scenery."""
    sky_dome(c, 60, top, fog)
    ground(c, 34, gnd, gnd2, n=14, seed=seed)
    rnd = random.Random(seed)
    cx, cy, cz = c
    done = tries = 0
    while done < n and tries < n * 30:
        tries += 1
        a, d = rnd.uniform(0, 2 * PI), rnd.uniform(4.5, 30)
        x, y = cx + d * math.cos(a), cy + d * math.sin(a)
        if y < cy - 2.5 and abs(x - cx) < 9:
            continue
        if any(math.hypot(x - cx - kx, y - cy - ky) < kr for kx, ky, kr in keep_out):
            continue
        done += 1
        if kind == 'sunny':
            if rnd.random() < 0.5:
                L.tree((x, y, cz), rnd.uniform(3.2, 4.6), leaf=rnd.choice(['#5fae4a', '#6cc05a', '#4f9a40']), trunk='#7a5236')
            else:
                hh = rnd.uniform(1.6, 2.6)
                L.cyl(0.07, hh, (x, y, cz + hh / 2), L.mat('#4f9a40', rough=0.8), seg=6)
                L.cyl(0.42, 0.1, (x, y, cz + hh), L.mat('#ffd23f', rough=0.6), rot=(0.4, 0, 0), seg=16)
                L.cyl(0.2, 0.14, (x, y - 0.02, cz + hh), L.mat('#7a4a22', rough=0.8), rot=(0.4, 0, 0), seg=12)
        elif kind == 'toadstool':
            h, cr = rnd.uniform(2.5, 5.0), rnd.uniform(1.4, 2.8)
            L.cone(0.3 + cr * 0.12, h, (x, y, cz + h / 2), L.mat('#f3e6f6', rough=0.8), seg=12, r2=0.7)
            hemi(1, (x, y, cz + h - 0.1), L.mat(rnd.choice(['#b06ae0', '#ff6aa8', '#8a6ae0', '#ff8ad0']), rough=0.6),
                 scale=(cr, cr, cr * 0.65))
            for j in range(4):
                aa, el = rnd.uniform(0, 2 * PI), rnd.uniform(0.3, 1.0)
                L.sphere(1, (x + math.cos(aa) * math.cos(el) * cr, y + math.sin(aa) * math.cos(el) * cr,
                             cz + h - 0.1 + math.sin(el) * cr * 0.65), L.glow('#ffe6ff', 2.0), seg=8,
                         scale=(0.18, 0.18, 0.08), rot=(0, PI / 2 - el, aa))
        elif kind == 'grotto':
            r = rnd.random()
            if r < 0.3:
                pr = rnd.uniform(1.2, 2.6)
                L.disc(pr, (x, y, cz + 0.04), L.glow('#5ff2e6', 1.8), seg=28)
            elif r < 0.65:
                h = rnd.uniform(1.5, 4.5)
                L.cone(rnd.uniform(0.4, 0.8), h, (x, y, cz + h / 2), L.mat('#3a5c6c', rough=0.9), seg=8)
            else:
                for j in range(3):
                    hh = rnd.uniform(0.6, 1.4)
                    L.cyl(0.04, hh, (x + 0.3 * j - 0.3, y, cz + hh / 2), L.mat('#2a6a5a', rough=0.8), seg=5)
                    L.sphere(0.16, (x + 0.3 * j - 0.3, y, cz + hh), L.glow(rnd.choice(['#5ff2e6', '#7ab8ff', '#b4ff8a']), 3.0), seg=8)
        elif kind == 'crystal':
            col = rnd.choice(['#c08aff', '#ff8ae0', '#8ad8ff'])
            for j in range(rnd.randint(2, 4)):
                h = rnd.uniform(1.4, 4.2)
                L.cone(rnd.uniform(0.3, 0.6), h, (x + rnd.uniform(-0.6, 0.6), y + rnd.uniform(-0.6, 0.6), cz + h * 0.45),
                       L.glow(col, 1.6), rot=(rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), 0), seg=6)
        elif kind == 'ember':
            if rnd.random() < 0.4:
                pr = rnd.uniform(1.4, 3.0)
                L.disc(pr + 0.35, (x, y, cz + 0.03), L.mat('#1e1212', rough=0.9), seg=28)
                L.disc(pr, (x, y, cz + 0.06), L.glow('#ff6a1f', 2.6), seg=28)
                L.disc(pr * 0.45, (x, y, cz + 0.08), L.glow('#ffc23f', 3.0), seg=24)
            else:
                h = rnd.uniform(1.2, 3.6)
                L.cone(rnd.uniform(0.5, 1.0), h, (x, y, cz + h / 2), L.mat('#2a1c24', rough=0.4, metal=0.2), seg=5)
        elif kind == 'core':
            r = rnd.random()
            if r < 0.4:
                h = rnd.uniform(1.4, 3.6)
                L.cone(rnd.uniform(0.3, 0.55), h, (x, y, cz + h * 0.45), L.glow(rnd.choice(['#b49aff', '#ffd6ff', '#b4e6ff']), 1.8), seg=6)
            elif r < 0.75:
                rr = rnd.uniform(0.6, 1.6)
                fr = L.sphere(1, (x, y, cz + rnd.uniform(2.5, 6.0)), L.mat('#2c2050', rough=0.8), seg=7, scale=(rr, rr * 0.9, rr * 0.6))
                L.bob(fr, 0.25, 0.12, phase=rnd.uniform(0, 6))
            else:
                L.sphere(rnd.uniform(0.25, 0.5), (x, y, cz + rnd.uniform(1.0, 3.0)), L.glow(rnd.choice(['#fff0a0', '#ffd6ff', '#b4e6ff']), 3.0), seg=12)


def depth_gauge(t0, t1, depth):
    """The gauge down the right of the screen: nine depths, rarer colours
    lower down, and a marker for where you are."""
    root = L.empty((7.25, 0.0, 0.2), L.Ctx.hud, name='Gauge')
    stops = ['#a8b4c0', '#4fd17a', '#3fa0ff', '#b066ff', '#ffb52e', '#ff4fa0', '#ffffff']
    L.pill(0.72, 5.9, (0, 0, 0), L.toon('#2a2040', 0.8), root, 0.08)
    L.pill(0.88, 6.06, (0.05, -0.08, -0.06), L.toon(L.INK, 1.0), root, 0.06)
    for i in range(9):
        k = i / 8 * (len(stops) - 1)
        j = min(int(k), len(stops) - 2)
        col = L.mix_hex(stops[j], stops[j + 1], k - j)
        L.pill(0.46, 0.46, (0, 2.6 - i * 0.65, 0.06), L.toon(col, 0.8), root, 0.06)
    mk = L.empty((-0.62, 2.6, 0.12), root, name='GaugeMark')
    L.cone(0.24, 0.34, (0, 0, 0), L.toon('#ffffff', 0.8), rot=(0, PI / 2, 0), parent=mk, seg=3)
    L.cone(0.32, 0.44, (-0.04, -0.03, -0.04), L.toon(L.INK, 1.0), rot=(0, PI / 2, 0), parent=mk, seg=3)
    L.bake(mk, lambda t: {'loc': (-0.62, 2.6 - (depth(t) - 1) * 0.65, 0.12)}, t0, t1, step=1)
    L.hud_obj(root)
    L.pop(root, t0, 0.3, 1.0, out=t1 - 0.2, out_dur=0.2)
    return root


def hud_shh(x, y, t0, t1, r=0.85):
    """The 🤫 tiptoe button: a little face with a finger to its lips."""
    root = L.empty((x, y, 0.22), L.Ctx.hud, name='Shh')
    face = L.empty((0, 0, 0), root, name='ShhFace')
    L.pill(2 * r, 2 * r, (0, 0, 0.02), L.toon('#ffffff', 0.85), face, 0.08)
    L.pill(2 * r + 0.2, 2 * r + 0.2, (0.06, -0.1, -0.05), L.toon(L.INK, 1.0), face, 0.06)
    L.pill(1.5 * r, 1.5 * r, (0, 0, 0.08), L.toon('#ffd23f', 0.85), face, 0.06)
    for sx in (-1, 1):
        L.pill(0.16 * r, 0.26 * r, (sx * 0.24 * r, 0.18 * r, 0.13), L.toon(L.INK, 1.0), face, 0.04)
    L.pill(0.3 * r, 0.14 * r, (0, -0.3 * r, 0.13), L.toon('#c0392b', 1.0), face, 0.04)
    L.pill(0.17 * r, 0.6 * r, (0.02, -0.26 * r, 0.17), L.toon('#ffe0b0', 0.85), face, 0.05)
    L.hud_obj(root)
    L.pop(root, t0, 0.25, 1.0, out=t1 - 0.2, out_dur=0.2)
    return root, face


def pip_row(t0, t1, fills, y=2.0, x0=0.0):
    """Three little circles that fill in green, one per right answer."""
    root = L.empty((x0, y, 0.2), L.Ctx.hud, name='Pips')
    for i, tf in enumerate(fills):
        x = (i - 1) * 0.9
        L.pill(0.56, 0.56, (x, 0, 0), L.toon('#ffffff', 0.85), root, 0.06)
        L.pill(0.7, 0.7, (x + 0.04, -0.06, -0.05), L.toon(L.INK, 1.0), root, 0.05)
        g = L.empty((x, 0, 0.06), root)
        L.pill(0.44, 0.44, (0, 0, 0), L.toon('#40c057', 0.85), g, 0.05)
        L.pop(g, tf, 0.2, 1.0)
    L.hud_obj(root)
    L.pop(root, t0, 0.25, 1.0, out=t1 - 0.2, out_dur=0.2)
    return root


def hollow_model(c):
    """The whole Hollow in small, for the big reveal and the dive: shelves
    spiralling down the inside of a round pit, each a realm, stairways
    between them, and the Starcore glowing at the very bottom."""
    S, Hh, R = 34.0, 9.0, 9.5
    cx, cy, cz = c
    shelves = [('#7fcc5c', '#b98a68', '#ffe27a'), ('#4f9c4c', '#7c6a58', '#d9ff7a'), ('#5c9c88', '#6c5c7c', '#ff9ae6'),
               ('#d6a068', '#b4653a', '#ffae3a'), ('#2f6c64', '#3a4c5c', '#5ff2e6'), ('#5a4a8c', '#3c2c5c', '#c08aff'),
               ('#bcd4ee', '#7a9ac2', '#9ae6ff'), ('#3e2c2c', '#2c1c1c', '#ff7a2a')]
    A0 = PI * 0.62
    pts = []
    rnd = random.Random(5)
    for i, (gc, cliff, gl) in enumerate(shelves):
        a = -(A0 - i * PI / 4) - PI / 2
        p = (cx + S * math.cos(a), cy + S * math.sin(a), cz - i * Hh)
        pts.append(p)
        L.cyl(R, 0.8, (p[0], p[1], p[2] - 0.4), L.mat(gc, rough=0.9), seg=28)
        L.cone(R, 7.0, (p[0], p[1], p[2] - 4.3), L.mat(cliff, rough=0.95), rot=(PI, 0, 0), seg=14)
        L.lamp((p[0], p[1], p[2] + 4.0), energy=500 + 200 * i, color=gl, radius=2.0)
        for j in range(7):
            aa, d = rnd.uniform(0, 2 * PI), rnd.uniform(2, R - 1.5)
            q = (p[0] + d * math.cos(aa), p[1] + d * math.sin(aa), p[2])
            if i == 0 or i == 1:
                L.sphere(rnd.uniform(0.8, 1.3), (q[0], q[1], q[2] + 1.4), L.mat(shade(gc, -0.2), rough=0.8), seg=10)
            else:
                h = rnd.uniform(1.0, 2.6)
                L.cone(0.5, h, (q[0], q[1], q[2] + h / 2), L.glow(gl, 1.6) if i >= 2 else L.mat(gl), seg=6)
        for j in range(8):
            aa = 2 * PI * j / 8
            L.sphere(0.25, (p[0] + 3 * math.cos(aa), p[1] - 1.5 + 3 * math.sin(aa), p[2] + 1.0), L.glow('#ffd27a', 4.0), seg=6)
    core = (cx, cy, cz - 7 * Hh - 18)
    L.cyl(13, 1.0, (core[0], core[1], core[2] - 0.5), L.mat('#3a2c6c', rough=0.9), seg=36)
    L.cone(13, 10, (core[0], core[1], core[2] - 6.0), L.mat('#1c1234', rough=0.95), rot=(PI, 0, 0), seg=20)
    L.sphere(3.0, (core[0], core[1], core[2] + 3.0), L.glow('#d8c8ff', 5.0), seg=24)
    L.lamp((core[0], core[1], core[2] + 6.0), energy=9000, color='#b49aff', radius=3.0)
    for j in range(40):
        aa, d = rnd.uniform(0, 2 * PI), rnd.uniform(2, 12)
        L.sphere(rnd.uniform(0.1, 0.25), (core[0] + d * math.cos(aa), core[1] + d * math.sin(aa), core[2] + rnd.uniform(0.5, 9)),
                 L.glow(rnd.choice(['#ffffff', '#ffd6ff', '#b4e6ff', '#fff0a0']), 4.0), seg=6)
    pts.append((core[0], core[1], core[2]))
    step = L.mat('#9a8a7a', rough=0.9)
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]
        dx, dy = b[0] - a[0], b[1] - a[1]
        dist = math.hypot(dx, dy)
        ux, uy = dx / dist, dy / dist
        s0 = R - 1.0
        s1 = dist - (13 if i == len(pts) - 2 else R) + 1.0
        n = 14
        for k in range(n):
            f = (k + 0.5) / n
            d = s0 + (s1 - s0) * f
            z = a[2] + (b[2] - a[2]) * f
            L.box((1.8, (s1 - s0) / n + 0.05, 0.35), (a[0] + ux * d, a[1] + uy * d, z - 0.2), step, bevel=0.03,
                  rot=(0, 0, math.atan2(uy, ux) - PI / 2))
    # the pit's wall, open to the sky
    nseg, WR = 56, 62.0
    z0, z1 = cz + 14, core[2] - 14
    verts, faces = [], []
    for k in range(nseg):
        a = 2 * PI * k / nseg
        verts += [(cx + WR * math.cos(a), cy + WR * math.sin(a), z0), (cx + WR * math.cos(a), cy + WR * math.sin(a), z1)]
    for k in range(nseg):
        a0, b0, a1, b1 = 2 * k, 2 * k + 1, 2 * ((k + 1) % nseg), 2 * ((k + 1) % nseg) + 1
        faces.append((a0, a1, b1, b0))
    wall = L.mesh_from(verts, faces, (0, 0, 0), L.mat('#5a4a5e', rough=0.95), name='HollowWall')
    wall.visible_shadow = False
    L.disc(WR, (cx, cy, z1), L.mat('#120a24', rough=1.0), seg=56)
    for j in range(60):
        a, z = rnd.uniform(0, 2 * PI), rnd.uniform(z1 + 4, z0 - 4)
        L.sphere(rnd.uniform(2.0, 5.0), (cx + (WR - 1) * math.cos(a), cy + (WR - 1) * math.sin(a), z),
                 L.mat(rnd.choice(['#6a5a6e', '#4e4054', '#5a4a5e']), rough=0.95), seg=8)
    return pts, core


SUNNY_C = (0.0, 0.0, 0.0)
TOAD = (500.0, 0.0, -400.0)
GROT = (-500.0, 0.0, -400.0)
CRYS = (0.0, 500.0, -400.0)
EMB = (0.0, -500.0, -400.0)
CORE = (500.0, 500.0, -400.0)
HOL = (-500.0, 500.0, -300.0)


@ad('egg-deeps-3d', title='Egg Deeps', url='egg-deeps-3d/', icon='egg-deeps-3d', tint='#6a4ad8', tint2='#ffc23f',
    seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook='The deeper you go, the rarer they get!',
    end_voice="Play Egg Deeps now. It's free!",
    music=dict(bpm=112, root=55, minor=True, seed=6, lead='bell', swing=0.0),
    bloom=dict(threshold=0.85, strength=0.8, size=0.7), poster=9.2)
def egg_deeps_story():
    L.sky('#7cc4f6', '#a6d8ff', ambient='#e4f5ff', strength=1.0)
    L.sun((0.8, 0.2, 0.7), energy=3.0, color='#fff1d2')

    # ---- the Sunny Shelf: camp by the stairs in, a Golden Nest, the Deep Gate
    L.cone(36, 16, (0, 0, -8.05), L.mat('#b98a68', rough=0.95), rot=(PI, 0, 0), seg=40)
    CP = (0.0, -12.0, 0.0)
    HS = (0.0, -11.6, 0.0)
    GATE = (0.0, 20.0, 0.0)
    lantern_ring(CP, 6.5, gaps=(PI / 2, -PI / 2))
    hatching_stone(HS, '#b98a68', '#ffe27a')
    deep_realm(SUNNY_C, '#a6d8ff', '#7cc4f6', '#7fcc5c', '#a3dc68', 'sunny', 3, n=30,
               keep_out=[(0, -12, 8), (4.5, 2.0, 4.5), (0, 20, 6), (1.5, -5, 4), (6.5, 3.0, 3.5), (-8.0, -1.0, 2.5),
                         (0, 10, 6)])
    rnd = random.Random(12)
    for i in range(110):
        x, y = rnd.uniform(-22, 22), rnd.uniform(-22, 24)
        if math.hypot(x - CP[0], y - CP[1]) < 7.5 or math.hypot(x - 4.5, y - 2.0) < 3.5 or math.hypot(x, y - 20) < 4:
            continue
        L.sphere(0.12, (x, y, 0.12), L.mat(rnd.choice(['#ff8fb1', '#ffe066', '#ffffff', '#8fd0ff', '#c792ff']), rough=0.6), seg=8)
    deep_gate(GATE, '#b98a68', '#d9ff7a', 'Depth 2', 'Whispering Woods', t_open=11.5)
    GN = (4.2, 1.6, 0.0)
    nest(GN, 1.05, color='#d8a838')
    gold = egg((GN[0], GN[1] - 0.1, 0.22), '#ffd23f', '#fff3bf', s=1.1, emit=0.5, seed=7)
    ink_outline(gold, 0.03)
    nest((-8.0, -1.0, 0.0), 1.0, color='#6f8a3c')
    egg((-8.0, -1.0, 0.22), '#fff3dc', '#9fd36b', seed=8)

    # the Meadow Ogre asleep by the Golden Nest
    SG = 1.2
    og = deep_giant(DLOOK['sunny'], SG)
    OG0 = (6.5, 3.0, 0.0)
    OG_STOP = (2.6, -4.3, 0.0)

    def og_pos(t):
        if t < 8.8:
            return OG0
        if t < 9.6:
            return H.lerp(OG0, OG_STOP, H.span(t, 8.8, 9.6, smooth=False))
        if t < 10.2:
            return OG_STOP
        return OG0

    def og_face(t):
        if 8.45 <= t < 10.2:
            return heading(OG_STOP[0] - OG0[0], OG_STOP[1] - OG0[1])
        return heading(-1.0, -0.55)

    def og_sit(t):
        if 8.45 <= t < 10.2:
            return 1.0 - H.span(t, 8.45, 8.8)
        return 1.0

    animate_deep_giant(og, og_pos, og_face, og_sit,
                       lambda t: 1.0 if 8.8 <= t < 9.6 else 0.0,
                       lambda t: 1.0 if 8.8 <= t < 9.6 else 0.0,
                       0.0, 10.5, eyes_open=(8.4, 10.2),
                       up=lambda t: (0.5 + 0.5 * math.sin((t - 9.6) * 10)) if 9.6 <= t < 10.15 else 0.0)
    og_head = deep_head(og_pos, og_face, og_sit, SG)
    snore(og_head, 0.0, 8.35, every=0.7)
    alert_ring(deep_head(og_pos, og_face, og_sit, SG, above=1.3), lambda t: 0.12 + 0.2 * H.span(t, 7.2, 8.3), 7.0, 8.35, 1.2)
    bang(deep_head(og_pos, og_face, og_sit, SG, above=1.9), 8.4, 10.15)

    # ---- the explorer
    ex = explorer(TEAL)
    E_STONE = (HS[0] + 1.5, HS[1] + 1.0, 0.0)
    T0P, T1P = (2.0, -2.8, 0.0), (3.35, 0.55, 0.0)
    E_CAMP = (0.9, -8.6, 0.0)
    E_GATE = (GATE[0] - 3.6, GATE[1] - 2.5, 0.0)

    def ex_pos(t):
        if t < 7.0:
            return E_STONE
        if t < 8.35:
            return H.lerp(T0P, T1P, H.span(t, 7.0, 8.3, smooth=False))
        if t < 8.55:
            return T1P
        if t < 9.55:
            return ease_keys([(8.55, T1P), (9.0, (2.0, -3.6, 0.0)), (9.55, E_CAMP)], smooth=False)(t)
        if t < 10.05:
            return E_CAMP
        if t < 12.2:
            return E_GATE
        for c, t0, sx in ((TOAD, 12.2, -1), (GROT, 13.65, 1), (CRYS, 15.1, -1), (EMB, 16.55, 1)):
            if t < t0 + 1.45:
                return add(c, (1.6 * sx, 1.0, 0.0))
        if t < 19.8:
            return add(CORE, (-5.2, -5.8, 0.0))
        return add(CORE, H.lerp((-5.2, -5.8, 0.0), (-1.6, -0.4, 0.0), H.span(t, 19.8, 21.6)))

    def ex_face(t):
        if t < 7.0 or 12.2 <= t < 18.0:
            return 0.0
        if 8.35 <= t < 8.55:
            return heading(GN[0] - T1P[0], GN[1] - T1P[1])
        if 9.55 <= t < 10.05:
            return heading(OG_STOP[0] - E_CAMP[0], OG_STOP[1] - E_CAMP[1])
        if 10.05 <= t < 12.2:
            return PI
        if t >= 18.0:
            return heading(2.0, 3.0)
        return None

    def ex_gait(t):
        if 7.0 <= t < 8.3:
            return (1.3, 0.35, 1.0)
        if 8.55 <= t < 9.55:
            return (3.2, 1.0, 0.0)
        if 19.8 <= t < 21.6:
            return (1.3, 0.35, 1.0)
        return (0.0, 0.0, 0.0)

    def ex_arms(t):
        if 1.8 <= t < 2.55 or 9.55 <= t < 10.05 or 11.5 <= t < 12.2:
            return 'cheer'
        for t0 in (12.2, 13.65, 15.1, 16.55):
            if t0 + 0.6 <= t < t0 + 1.45:
                return 'cheer'
        if 8.35 <= t < 8.5:
            return 'reach'
        if 8.5 <= t < 9.55:
            return 'carry'
        if 2.55 <= t < 3.8:
            return 'down'
        return 'swing'

    animate_kid(ex, ex_pos, ex_face, ex_gait, ex_arms, 0.0, END)
    # the lantern glows brighter the deeper you go
    for tt, k in ((0.0, 2.5), (12.19, 2.5), (12.2, 3.5), (13.65, 5.0), (15.1, 6.5), (16.55, 8.0), (19.8, 10.0)):
        ex['lantern'].inputs['Strength'].default_value = k
        ex['lantern'].inputs['Strength'].keyframe_insert('default_value', frame=L.F(tt))

    def over(t):
        return add(ex_pos(t), (0.0, 0.0, 2.0 - 0.25 * ex_gait(t)[2]))

    L.bake(gold, lambda t: {'loc': (GN[0], GN[1] - 0.1, 0.22) if t < 8.4 else
                            H.lerp((GN[0], GN[1] - 0.1, 0.22), over(8.55), H.span(t, 8.4, 8.55)) if t < 8.55 else over(t)},
           7.0, 10.1)
    vis(gold, True, [10.05])

    # ---- the hook: what's inside? ...a Common.
    he = hatch_egg((HS[0], HS[1], 0.62), '#fff3dc', 0.3, 1.4, 1.75, s=0.8, crack='#6a8a3a', spots='#9fd36b', ink=0.025)
    bun = deep_creature('bunbun', (HS[0], HS[1], 0.62), s=1.25)
    L.pop(bun, 1.78, 0.35, 1.0, out=3.72, out_dur=0.06)
    L.bob(bun, 0.08, 0.35, base=0.62)
    star_burst(1.78, (HS[0], HS[1] - 0.4, 1.5), n=8, r=1.6, size=0.25,
               colors=('#c9d4de', '#ffffff', '#ffe066', '#ffb3c8'))

    # ---- the hatches further down
    hatches = (
        (TOAD, 12.2, 'toadstool', '#8b7cb8', '#5a4c8a', '#5c9c88', '#78b88c', '#6c5c7c', '#ff9ae6', '#ffd6e6', '#e0405a',
         'sporepup', 'RARE!', 'SPOREPUP', DR['rare'], 'Toadstool Hollow'),
        (GROT, 13.65, 'grotto', '#1f5868', '#0e2a36', '#2f6c64', '#3c8a74', '#3a4c5c', '#5ff2e6', '#bff4ff', '#2fb8d0',
         'jellybell', 'EPIC!', 'JELLYBELL', DR['epic'], 'Glowpool Grotto'),
        (CRYS, 15.1, 'crystal', '#3c2c6c', '#1c1240', '#5a4a8c', '#6c5ca6', '#3c2c5c', '#c08aff', '#e6d6ff', '#9a5aff',
         'shardcorn', 'LEGENDARY!', 'SHARDCORN', DR['legendary'], 'Crystal Caverns'),
        (EMB, 16.55, 'ember', '#4c1c1a', '#200808', '#3e2c2c', '#4c3232', '#2c1c1c', '#ff7a2a', '#3a2626', '#ff7a2a',
         'phoenixling', 'MYTHIC!!', 'PHOENIXLING', DR['mythic'], 'Ember Deep'),
    )
    for (c, t0, kind, fog, top, g1, g2, cliff, gl, eb, es, cr, word, name, col, realm) in hatches:
        deep_realm(c, fog, top, g1, g2, kind, int(t0 * 10), n=22, keep_out=[(-5.5, 8.5, 3.5), (0, 0.4, 7.5)])
        hatching_stone(c, cliff, gl)
        lantern_ring(add(c, (0, 0.4, 0)), 6.5, gaps=(-PI / 2,), gap_w=0.9)
        L.lamp(add(c, (0, -1.5, 3.5)), energy=500, color=gl, radius=1.0)
        hatch_egg(add(c, (0, 0, 0.62)), eb, t0 + 0.12, t0 + 0.42, t0 + 0.58, s=0.8, crack=shade(es, -0.3), spots=es,
                  spot_emit=2.0 if kind in ('grotto', 'ember') else 0.0, ink=0.025)
        cre = deep_creature(cr, add(c, (0, 0, 0.62)), s=1.2 if cr != 'shardcorn' else 1.0)
        L.pop(cre, t0 + 0.6, 0.35, 1.0)
        L.key(cre, 0.0, scale=0.0001)
        L.bob(cre, 0.08, 0.35, base=c[2] + 0.62)
        star_burst(t0 + 0.6, add(c, (0, -0.5, 1.6)), n=10, r=2.0, size=0.3, colors=(col, '#ffffff', shade(col, 0.4), col))
        still_giant(DLOOK[kind], add(c, (-5.5, 8.5, 0)), heading(1.0, -0.9), 1.3 + 0.05 * (t0 - 12), t0 - 0.2, t0 + 1.6)
        H.sfx(t0, 'whoosh')
        H.sfx(t0 + 0.12, 'drumroll', dur=0.42)
        H.sfx(t0 + 0.58, 'pop', vol=0.5)
        H.sfx(t0 + 0.6, 'sparkle')
        H.flash(t0 + 0.58, shade(col, 0.6), 2, 1.2)
        H.punch(t0 + 0.6, 1.1, 0.25)
        H.slam(word, t0 + 0.6, t0 + 1.4, y=1.95, size=2.0 if len(word) < 8 else 1.8, color=col, sound='hit',
               spoken=word.rstrip('!').capitalize() + '!', tilt=0.06 if int(t0) % 2 else -0.06)
        hud_tag(name, t0 + 0.62, t0 + 1.42, 0.0, -3.0, plate=shade(col, -0.35), size=0.75)
        hud_tag(realm.upper(), t0 + 0.04, t0 + 1.42, 0.8, 3.45, plate=shade(fog, -0.2), size=0.6)

    # ---- the Starcore: the very bottom
    srnd = random.Random(77)
    for i in range(90):
        a, e = srnd.uniform(0, 2 * PI), srnd.uniform(-0.2, 1.3)
        L.sphere(srnd.uniform(0.12, 0.3), (CORE[0] + 56 * math.cos(a) * math.cos(e), CORE[1] + 56 * math.sin(a) * math.cos(e),
                                           CORE[2] + 56 * math.sin(e)), L.glow(srnd.choice(['#ffffff', '#ffd6ff', '#b4e6ff']), 3), seg=6)
    deep_realm(CORE, '#140c2e', '#0a0620', '#3a2c6c', '#4a3a88', 'core', 79, n=26, keep_out=[(0.5, 3.0, 4.5), (-4, -4, 3.5)])
    L.lamp(add(CORE, (0, 1.0, 4.0)), energy=900, color='#b49aff', radius=1.5)
    NC = add(CORE, (0.4, 2.6, 0.0))
    nest(NC, 1.1, color='#d8a838')
    gx = egg((NC[0], NC[1] - 0.1, NC[2] + 0.22), '#2a2060', '#ffffff', s=1.25, emit=0.4, seed=81, n_spots=9)
    ink_outline(gx, 0.03)
    orbit = L.empty((NC[0], NC[1] - 0.1, NC[2] + 0.75), name='RainbowRing')
    for j, colr in enumerate(('#ff5a5a', '#ffa03a', '#ffe03a', '#5ad85a', '#4aa8ff', '#9a6aff')):
        a = 2 * PI * j / 6
        L.sphere(0.11, (0.95 * math.cos(a), 0.95 * math.sin(a), 0.15 * math.sin(3 * a)), L.glow(colr, 4.0), orbit, seg=10)
    L.spin(orbit, 0.12, axis=2)
    no_shadow(orbit)
    SC = 1.55
    still_giant(DLOOK['core'], add(CORE, (2.9, 4.6, 0)), heading(-1.0, -0.8), SC, 19.0, END)
    snore(deep_head(lambda t: add(CORE, (2.9, 4.6, 0)), lambda t: heading(-1.0, -0.8), lambda t: 1.0, SC, above=0.3),
          19.9, END, every=0.8)

    # ---- the Hollow, in small
    hollow_model(HOL)

    # ---- camera
    def excam(off, look):
        return lambda t: (add(ex_pos(t), off), add(ex_pos(t), look))

    def fixed(c, g):
        return lambda t: (c, g)

    def spiral(sv, r, up):
        a = math.radians(-201.6 + 45 * sv)
        return (HOL[0] + r * math.cos(a), HOL[1] + r * math.sin(a), HOL[2] - 9 * sv + up)

    def dive(t):
        # fly down the spiral, shelf after shelf
        k = H.span(t, 18.0, 19.8, smooth=False)
        sv = 1.6 + 5.6 * (k * k * (1.5 - 0.5 * k))
        return (spiral(sv, 30, 8.0), spiral(sv + 1.8, 26, -2.0))

    H.shots(
        (0.0, H.dolly(add(HS, (1.2, -5.6, 1.9)), add(HS, (0.7, -4.2, 1.6)), add(HS, (0.1, 0.5, 1.5)), add(HS, (0.1, 0.5, 1.45)), 0.0, 1.75)),
        (1.75, fixed(add(HS, (1.6, -5.0, 1.9)), add(HS, (0.3, 0.5, 1.45)))),
        (4.9, H.dolly(add(HOL, (-30.0, -38.0, 30.0)), add(HOL, (-21.0, -45.0, 8.0)), add(HOL, (0.0, 0.0, -20.0)),
                      add(HOL, (0.0, 0.0, -42.0)), 4.9, 7.0)),
        (7.0, excam((2.8, -6.4, 3.0), (0.9, 4.0, 1.8))),
        (8.3, fixed((-3.0, -1.6, 2.4), (4.8, 2.4, 2.8))),
        (8.8, excam((1.8, -5.2, 1.9), (-0.4, 2.6, 2.3))),
        (9.55, fixed((-2.6, -13.6, 2.2), (2.2, -3.5, 2.7))),
        (10.05, H.dolly(add(GATE, (3.0, -21.0, 3.2)), add(GATE, (2.0, -16.0, 3.1)), add(GATE, (0.0, 0.0, 4.9)), add(GATE, (0.0, 0.0, 4.4)), 10.05, 12.2)),
        (12.2, fixed(add(TOAD, (2.6, -5.9, 2.2)), add(TOAD, (0.0, 0.6, 1.8)))),
        (13.65, fixed(add(GROT, (-2.6, -5.9, 2.2)), add(GROT, (0.0, 0.6, 1.8)))),
        (15.1, fixed(add(CRYS, (2.6, -6.1, 2.4)), add(CRYS, (0.0, 0.6, 2.2)))),
        (16.55, fixed(add(EMB, (-2.6, -5.9, 2.2)), add(EMB, (0.0, 0.6, 1.8)))),
        (18.0, dive),
        (19.8, H.dolly(add(CORE, (-7.6, -9.4, 2.6)), add(CORE, (-6.2, -7.8, 2.3)), add(CORE, (0.2, 2.4, 1.6)),
                       add(CORE, (0.3, 2.4, 1.5)), 19.8, 21.05)),
        (21.05, fixed(add(CORE, (0.8, -3.6, 1.5)), add(CORE, (1.0, 2.8, 0.95)))),
        (22.4, H.dolly(add(CORE, (-3.0, -4.2, 1.7)), add(CORE, (-1.6, -4.8, 1.8)), add(CORE, (0.9, 2.6, 1.4)),
                       add(CORE, (0.9, 2.6, 1.5)), 22.4, END)),
    )

    # ---- the hook
    H.sfx(0.0, 'drumroll', dur=1.7)
    H.slam("WHAT'S\nINSIDE?!", 0.1, 1.72, x=-2.6, y=1.9, size=1.7, sound='swoosh', hit=False, spoken="What's inside?")
    H.sfx(1.4, 'scratch')
    H.sfx(1.75, 'pop')
    H.sfx(1.78, 'sparkle')
    H.flash(1.75, '#ffffff', 2, 1.0)
    H.punch(1.76, 1.12, 0.25)
    hud_tag('BUNBUN', 1.85, 3.75, -2.0, -3.15, plate='#7b8794', size=0.75)
    hud_tag('COMMON', 2.0, 3.75, 2.3, -3.15, color='#2b2140', plate=DR['common'], size=0.7)
    H.hush(2.55, 3.8, drop=False)
    H.overlay(2.6, 3.8)
    H.sfx(2.6, 'sad')
    H.slam('ONLY\nCOMMON?!', 2.62, 3.78, x=-2.4, y=1.7, size=1.8, sound=None, spoken='Only common?')
    H.card('GO DEEPER!', 3.8, 4.9, sub='The deeper, the rarer!', sound='drop', spoken='Go deeper!')

    # ---- nine realms, spiralling down
    H.sfx(4.95, 'riser', dur=1.6)
    H.slam('NINE REALMS\nDEEP!', 5.4, 6.95, y=-1.6, size=1.9, sound='boom', spoken='Nine realms deep!')

    def depth(t):
        d = 1 + 2 * H.span(t, 12.2, 12.45, smooth=False) + 2 * H.span(t, 13.65, 13.9, smooth=False)
        d += H.span(t, 15.1, 15.25, smooth=False) + 2 * H.span(t, 16.55, 16.8, smooth=False) + H.span(t, 19.4, 19.6, smooth=False)
        return d
    depth_gauge(5.0, 22.0, depth)
    H.counter('DEPTH %d', lambda t: int(round(depth(t))), 5.0, 22.0, x=-5.2, y=3.45, size=0.8, width=4.6, sound='tick')

    # ---- tiptoe up, steal the golden egg, run for the lanterns
    sh_root, sh_face = hud_shh(-5.4, -2.3, 7.0, 8.4)
    hand = H.hand(scale=0.75)
    L.pop(hand, 7.1, 0.2, 0.75, out=8.3, out_dur=0.12)
    for tt, x, y in ((7.1, -4.6, -3.2), (7.3, -5.4, -2.3), (8.2, -5.4, -2.3)):
        L.key(hand, tt, loc=(x, y, 1.2))
    H.tap(hand, 7.32, -5.4, -2.3, hold=0.9, ring=False)
    L.key(sh_face, 7.25, scale=1.0)
    L.key(sh_face, 7.32, scale=0.88)
    L.key(sh_face, 8.2, scale=0.88)
    L.key(sh_face, 8.3, scale=1.0)
    L.caption('Hold to tiptoe', 7.1, 8.3, x=-3.4, y=0.4, size=1.05, spoken='Hold to tiptoe.')
    btn, face = hud_button('E', 5.3, -2.2, 8.2, 8.75, r=0.85, color='#ffd23f')
    h2 = H.hand(scale=0.75)
    L.pop(h2, 8.2, 0.12, 0.75, out=8.65, out_dur=0.1)
    for tt, x, y in ((8.2, 6.3, -3.0), (8.28, 5.35, -2.15)):
        L.key(h2, tt, loc=(x, y, 1.2))
    H.tap(h2, 8.36, 5.35, -2.15)
    press(face, 8.36)
    H.slam('GOLDEN EGG!', 8.4, 8.85, x=-2.6, y=-2.3, size=1.8, color='#ffe066', sound='hit', spoken='Golden egg!')
    H.sfx(8.42, 'alarm')
    for tt in (8.9, 9.15, 9.4):
        H.sfx(tt, 'thud', vol=0.8)
        H.shake(tt, 0.2, 0.012)
    for tt in (9.7, 9.95):
        H.sfx(tt, 'thud', vol=1.0)
        H.shake(tt, 0.3, 0.02)
    H.slam('MADE IT!', 9.6, 10.05, x=-3.8, y=1.0, size=2.0, sound='hit', spoken='Made it!')

    # ---- three answers open the Deep Gate
    for (q, a, t0, ta, t1) in (('3 × 4', '12', 10.1, 10.42, 10.66), ('5 × 6', '30', 10.66, 10.97, 11.2),
                               ('8 × 7', '56', 11.2, 11.5, 11.75)):
        ask(q, a, t0, ta, t1, plate='#4a2fb0')
    pip_row(10.1, 12.1, (10.42, 10.97, 11.5), y=3.05, x0=5.2)
    L.caption('Answer to open!', 10.15, 11.5, x=2.0, size=1.0)
    H.sfx(11.52, 'zap')
    H.sfx(11.55, 'levelup')
    H.slam('DOWN WE GO!', 11.6, 12.15, x=2.2, y=-2.4, size=1.8, color='#d9ff7a', sound='hit', spoken='Down we go!')

    # ---- the dive
    H.sfx(18.0, 'whoosh')
    H.sfx(18.3, 'riser', dur=1.4)
    H.slam('DEEPER!!', 18.3, 19.75, y=-2.0, size=2.6, color='#d8c8ff', sound='boom', spoken='Deeper!')
    H.shake(18.2, 1.5, 0.01)

    # ---- the cliffhanger: the Starcore, and something secret
    H.hush(19.8, 22.4, drop=True)
    L.caption("Wait... what's down here?", 19.85, 21.0, spoken="What's down here?")
    H.sfx(20.6, 'sparkle')
    H.sfx(21.03, 'boom')
    H.flash(21.05, '#e8e0ff', 2, 1.0)
    H.punch(21.05, 1.12, 0.3)
    H.slam('A SECRET\nCREATURE?!', 21.07, 22.38, x=-1.2, y=2.0, size=1.7, sound=None, spoken='A secret creature?!')

    # ---- the challenge
    H.slam('CAN YOU FIND\nTHE SECRET?', 22.45, END - 0.15, x=-0.8, y=2.0, size=1.6, sound=None, max_w=11.0,
           spoken='Can YOU find the secret?')
    eb, eface = hud_button('E', 5.3, -2.2, 22.9, END - 0.1, r=0.85, color='#ffd23f')
    h5 = H.hand(scale=0.75)
    L.pop(h5, 23.0, 0.25, 0.75, out=END - 0.2, out_dur=0.15)
    for tt, x, y in ((23.0, 6.3, -3.0), (23.4, 5.35, -2.15), (24.6, 5.35, -2.15)):
        L.key(h5, tt, loc=(x, y, 1.2))
    H.tap(h5, 23.55, 5.35, -2.15)
    H.tap(h5, 24.35, 5.35, -2.15)
    press(eface, 23.55)
    press(eface, 24.35)
