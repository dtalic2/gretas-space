"""30-second story ads for the maths games: 3x3 Runner 3D, Snake Runner 3D,
Times Table Farm and 3x3 Garden 3D. Each replaces the game's 15 s ad in
scenes_maths.py (make_ad.py loads story_*.py after scenes_*.py).

They follow the Milbil Clash recipe (scenes_snakes.py): a shock in the first
two seconds, a fail, a turn, the real controls shown by a cartoon hand,
numbers that climb, a payoff, a held breath with something new, and a
challenge, then hooklib's end card. The maths is part of each story: a sum
that saves the day, a gate you must pick, numbers that climb to a googol.

Made on 2026-12-20.
"""
import math
import random

import bpy
from mathutils import Vector

import adlib as L
import hooklib as H
import scenes_maths as M
from adlib import ad

PI = math.pi
END = 25.5          # every story runs to here, then the end card to 30 s
V3 = Vector


# ------------------------------------------------------------------ shared helpers

def integrate(v, t0=-2.0, t1=END + 0.5, dt=1 / 240):
    """Distance travelled at speed v(t), as a function of time (0 at t=0)."""
    ts, ys = [t0], [0.0]
    t, y = t0, 0.0
    while t < t1:
        y += v(t + dt / 2) * dt
        t += dt
        ts.append(t)
        ys.append(y)
    i0 = int(round((0 - t0) / dt))
    off = ys[i0]

    def Y(tt):
        if tt <= t0:
            return ys[0] - off + v(t0) * (tt - t0)
        if tt >= ts[-1]:
            return ys[-1] - off + v(t1) * (tt - ts[-1])
        i = min(len(ts) - 2, int((tt - t0) / dt))
        k = (tt - ts[i]) / dt
        return ys[i] + (ys[i + 1] - ys[i]) * k - off
    return Y


def ramp(t, t0, t1, a, b):
    """a before t0, b after t1, eased between."""
    return a + (b - a) * H.span(t, t0, t1)


def hud(x, y, z=0.9, name='HudBit'):
    return L.empty((x, y, z), L.Ctx.hud, name=name)


def hud_plate(parent, w, h, color, loc=(0, 0, 0), ink=True, side=0.8):
    x, y, z = loc
    p = L.pill(w, h, (x, y, z), L.toon(color, side), parent, 0.1)
    if ink:
        L.pill(w + 0.22, h + 0.22, (x + 0.08, y - 0.12, z - 0.08), L.toon(L.INK, 1.0), parent, 0.08)
    return p


def hud_txt(parent, body, size, loc=(0, 0, 0.12), color='#ffffff', outline=True, max_w=None, ink_w=0.08):
    return L.text(body, size, loc, L.toon(color, 0.6), 'chewy', extrude=0.1, rot=(0, 0, 0), parent=parent,
                  outline=L.INK if outline else None, outline_w=ink_w, max_w=max_w)


def cut(o, t0, t1=None, size=None):
    """Hard cut in at t0 (and out at t1)."""
    H._show(o, t0, t1, o.scale.x if size is None else size)
    return o


def swipe(h, t, x0, y0, x1, y1, dur=0.22, arrow=True, z=1.2):
    """The hand presses at (x0, y0) and flicks to (x1, y1), with an arrow that
    flashes along the swipe (the game flashes one under your finger too)."""
    L.key(h, t - 0.14, loc=(x0, y0, z))
    L.key(h, t, loc=(x0, y0, z))
    L.key(h, t + dur, loc=(x1, y1, z))
    H.tap(h, t, x0, y0, hold=dur, ring=False, sound=False)
    H.sfx(t, 'swoosh')
    if arrow:
        ang = math.atan2(y1 - y0, x1 - x0) - PI / 2
        e = L.empty(((x0 + x1) / 2, (y0 + y1) / 2, z - 0.3), L.Ctx.hud, rot=(0, 0, ang), name='SwipeArrow')
        wm, ink = L.toon('#ffffff', 0.9), L.toon(L.INK, 1.0)
        L.pill(0.42, 1.3, (0, -0.35, 0.05), wm, e, 0.06)
        L.pill(0.62, 1.5, (0, -0.35, 0.0), ink, e, 0.05)
        for m, k, z_ in ((wm, 1.0, 0.05), (ink, 1.35, 0.0)):
            L.mesh_from([(0, 0.85 * k - 0.1 * (k - 1), z_), (-0.62 * k, 0.05 - 0.2 * (k - 1), z_),
                         (0.62 * k, 0.05 - 0.2 * (k - 1), z_)], [(0, 1, 2)], m=m, parent=e, name='ArrowHead')
        L.hud_obj(e)
        L.pop(e, t + 0.04, 0.12, 1.0, out=t + 0.36, out_dur=0.14)


def heart(parent, loc, color='#ff4d6d', s=1.0):
    """A flat heart for the HUD (facing +Z)."""
    h = L.empty(loc, parent, name='Heart')
    for m, g, z in ((L.toon(color, 0.75), 0.0, 0.06), (L.toon(L.INK, 1.0), 0.09, 0.0)):
        for sx in (-1, 1):
            L.cyl((0.3 + g) * s, 0.1, (sx * 0.21 * s, 0.08 * s, z), m, rot=(0, 0, 0), parent=h, seg=24)
        L.box(((0.45 + g * 1.4) * s, (0.45 + g * 1.4) * s, 0.1), (0, -0.14 * s, z), m, bevel=0.02,
              rot=(0, 0, PI / 4), parent=h)
    return h


def label3d(txt, loc, t0, t1=None, plate='#ffffff', ink='#2b2140', size=0.45):
    return M._label(txt, loc, t0, t1, plate=plate, ink=ink, size=size)


def sparkle_ring(center, t0, n=10, r=1.6, colors=('#ffd43b', '#ff8fd0', '#74c0fc', '#b2f2bb'), size=0.3, dur=0.8):
    M._burst(t0, center, n=n, r=r, colors=colors, size=size, dur=dur)


def anim_mat(color, rough=0.3, emit=0.0):
    """A material of its own whose colour can be keyed (set_col)."""
    m, nt, out = L._new_mat('Anim')
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    b.inputs['Base Color'].default_value = L.rgb(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = 0.5
    if emit:
        b.inputs['Emission Color'].default_value = L.rgb(color)
        b.inputs['Emission Strength'].default_value = emit
    nt.links.new(b.outputs[0], out.inputs[0])
    m['bsdf'] = b.name
    return m


def set_col(m, t, color, emit=None):
    b = m.node_tree.nodes[m['bsdf']]
    b.inputs['Base Color'].default_value = L.rgb(color)
    b.inputs['Base Color'].keyframe_insert('default_value', frame=L.F(t))
    if emit is not None:
        b.inputs['Emission Color'].default_value = L.rgb(color)
        b.inputs['Emission Color'].keyframe_insert('default_value', frame=L.F(t))


def hsv_hex(h, s=0.75, v=1.0):
    import colorsys
    r, g, b = colorsys.hsv_to_rgb(h % 1.0, s, v)
    return '#%02x%02x%02x' % (int(r * 255), int(g * 255), int(b * 255))


def commas(n):
    return '{:,}'.format(int(n))


# ------------------------------------------------------------------ 3x3 Runner 3D
# Story: Milo runs into a bus - BONK, game over?! - a BONUS QUESTION: 6 x 8,
# tap 48, keep running! - swipe to dodge, jump and slide - run through the
# right answers, x2 x3 x5 - grab a rocket, fly over the traffic - the music
# stops: a rival runs up beside you, Professor Paws in his top hat - can YOU
# beat him?

R_LANE = 3.2


def _dog_coat(fur='#c47a3a', dark='#7a4a22', tan='#f1c48b', collar='#e03131', hat=False):
    """A dog like scenes_maths' Milo, in any coat (and a top hat for the top
    rivals). Facing +Y."""
    root = L.empty((0, 0, 0), name='Dog')
    body = L.empty((0, 0, 0), root, name='DogBody')
    fm, dm, tm = L.mat(fur, rough=0.7), L.mat(dark, rough=0.7), L.mat(tan, rough=0.7)
    L.box((0.7, 1.3, 0.6), (0, 0, 0.85), fm, bevel=0.2, parent=body)
    L.box((0.5, 0.9, 0.2), (0, -0.05, 0.6), tm, bevel=0.08, parent=body)
    L.box((0.72, 0.66, 0.62), (0, 0.82, 1.38), fm, bevel=0.22, parent=body)
    L.box((0.4, 0.36, 0.3), (0, 1.22, 1.24), tm, bevel=0.12, parent=body)
    L.sphere(0.09, (0, 1.42, 1.33), L.mat('#14161c', rough=0.2), body, seg=12)
    for sx in (-1, 1):
        L.sphere(0.1, (sx * 0.17, 1.15, 1.52), L.mat('#ffffff', rough=0.2), body, seg=12)
        L.sphere(0.06, (sx * 0.17, 1.23, 1.53), L.mat('#14161c', rough=0.2), body, seg=10)
        ear = L.box((0.14, 0.26, 0.42), (sx * 0.4, 0.8, 1.42), dm, bevel=0.06, parent=body)
        ear.rotation_euler = (0.1, sx * 0.35, 0)
    L.torus(0.33, 0.06, (0, 0.55, 1.12), L.mat(collar, rough=0.4), (1.2, 0, 0), body)
    tail = L.tube([(0, -0.62, 1.0), (0, -0.85, 1.25), (0, -0.9, 1.5)], 0.07, fm, body)
    L.drive(tail, 'rotation_euler', 1, '0.5*sin(frame*0.9)')
    for i, (sx, sy) in enumerate([(-0.22, 0.42), (0.22, 0.42), (-0.22, -0.42), (0.22, -0.42)]):
        hip = L.empty((sx, sy, 0.62), body, name='Hip')
        L.cyl(0.11, 0.55, (0, 0, -0.27), fm, parent=hip, seg=12)
        L.sphere(0.13, (0, 0.04, -0.55), tm, hip, seg=10)
        M._legs_drive(hip, 0.9, 0.75, 0 if i in (0, 3) else PI)
    L.drive(body, 'location', 2, '0.12*abs(sin(frame*0.9))')
    if hat:
        hm = L.mat('#1f1f24', rough=0.4)
        L.cyl(0.52, 0.06, (0, 0.8, 1.72), hm, parent=body)
        L.cyl(0.33, 0.72, (0, 0.8, 2.08), hm, parent=body)
        L.cyl(0.34, 0.13, (0, 0.8, 1.84), L.mat('#d62828', rough=0.4), parent=body)
    return root


def _bus(loc, color='#fab005'):
    """A bus driving towards -Y (its front)."""
    root = L.empty(loc, name='Bus')
    L.box((2.5, 10.0, 2.7), (0, 0, 1.8), L.mat(color, rough=0.35), bevel=0.32, parent=root)
    L.box((2.54, 9.6, 0.28), (0, 0, 1.05), L.mat('#ffffff', rough=0.4), bevel=0.05, parent=root)
    glass = L.mat('#a5d8ff', rough=0.1, emit=0.15)
    for sx in (-1, 1):
        for i in range(6):
            L.box((0.06, 1.2, 0.85), (sx * 1.26, -3.6 + i * 1.5, 2.45), glass, bevel=0.05, parent=root)
    L.box((2.1, 0.06, 1.1), (0, -5.02, 2.35), glass, bevel=0.05, parent=root)
    for sx in (-0.8, 0.8):
        L.sphere(0.17, (sx, -5.03, 1.05), L.glow('#ffe066', 2.5), root, seg=10)
    for sx in (-1.18, 1.18):
        for sy in (-3.4, 3.4):
            L.cyl(0.55, 0.36, (sx, sy, 0.55), L.mat('#212529', rough=0.6), (0, PI / 2, 0), root, seg=16)
    return root


def _bar_high(loc):
    """A high striped bar to slide under."""
    root = L.empty(loc, name='BarHigh')
    for sx in (-1.35, 1.35):
        L.box((0.22, 0.22, 2.1), (sx, 0, 1.05), '#f1f3f5', bevel=0.04, parent=root)
    for k in range(5):
        L.box((0.54, 0.3, 0.45), (-1.08 + k * 0.54, 0, 1.85), '#fa5252' if k % 2 == 0 else '#ffffff',
              bevel=0.03, parent=root)
    return root


def runner_world(length=320.0):
    L.sky('#3d8bfd', '#cfe8ff')
    L.sun((0.85, 0.25, 0.4), energy=3.4)
    rnd = random.Random(33)
    L.plane((240, length + 60), (0, length / 2, -0.02), L.mat('#69b34c', rough=0.95))
    L.plane((R_LANE * 3 + 0.4, length + 40), (0, length / 2, 0.0), L.mat('#4a4e57', rough=0.85))
    for sx in (-1, 1):
        L.box((1.6, length + 40, 0.25), (sx * (R_LANE * 1.5 + 1.0), length / 2, 0.12), '#ced4da', bevel=0.05)
        L.box((0.25, length + 40, 0.05), (sx * R_LANE * 1.5, length / 2, 0.02), L.mat('#ffffff', rough=0.5), bevel=0)
        for i in range(int(length / 7.5)):
            y = -8 + i * 7.5 + rnd.uniform(-1, 1)
            if rnd.random() < 0.62:
                w = rnd.uniform(3, 5)
                hgt = rnd.uniform(3, 9)
                L.box((w, w, hgt), (sx * (R_LANE * 1.5 + 4.5 + w / 2), y, hgt / 2),
                      rnd.choice(['#ffd8a8', '#ffc9c9', '#d0bfff', '#a5d8ff', '#c3fae8', '#fff3bf']), bevel=0.1)
                for wz in range(int(hgt // 1.6)):
                    L.box((0.08, w * 0.7, 0.5), (sx * (R_LANE * 1.5 + 4.45), y, 1.2 + wz * 1.6),
                          L.mat('#74c0fc', emit=0.2), bevel=0)
            else:
                L.tree((sx * (R_LANE * 1.5 + 3.2), y, 0), rnd.uniform(2.2, 3.2))
    for lx in (-R_LANE / 2, R_LANE / 2):
        for i in range(int(length / 4.0)):
            L.box((0.14, 1.6, 0.02), (lx, -8 + i * 4.0, 0.015), L.mat('#ffffff', rough=0.5), bevel=0)
    for i in range(7):
        L.cloud((rnd.uniform(-60, 60), rnd.uniform(60, 300), rnd.uniform(18, 30)), rnd.uniform(2.5, 4.0))


@ad('3x3-runner-3d', title='3x3 Runner 3D', url='3x3-runner-3d/', icon='3x3-runner-3d', tint='#1c7ed6',
    tint2='#74c0fc', seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook='Can you beat all seven rivals?',
    end_voice="Play Three by three Runner now. It's free!",
    music=dict(bpm=144, root=62, seed=7, lead='square'),
    poster=16.2)
def runner_story():
    runner_world(330)
    rnd = random.Random(8)
    VR = 10.0
    T_HIT, T_UP, T_GO = 2.45, 6.75, 7.0
    T_ROCK, T_LAND = 15.05, 18.3

    def speed(t):
        if t < T_HIT:
            return VR
        if t < T_GO:
            return 0.0
        if t < T_ROCK:
            return VR * H.span(t, T_GO, T_GO + 0.35)
        if t < T_LAND:
            return VR * ramp(t, T_ROCK, T_ROCK + 0.5, 1.0, 1.35)
        return VR * ramp(t, T_LAND, T_LAND + 0.4, 1.35, 1.0)
    Y0 = integrate(speed)
    Y_HIT = Y0(T_HIT)
    Y_LIE = Y_HIT - 3.2

    def Y(t):
        if t < T_HIT:
            return Y0(t)
        if t < T_GO:
            return Y_HIT - 3.2 * H.span(t, T_HIT, T_HIT + 0.6)
        return Y_LIE + (Y0(t) - Y0(T_GO))

    # lanes: -1 left, 0 middle, 1 right
    T_Q = [11.7, 13.1, 14.5]
    lane_pts = [(0, 0), (7.95, -1), (10.5, 0), (10.8, 1), (12.0, 0), (12.25, -1), (13.45, 0), (18.45, 1)]

    def lane(t):
        return M._steps(t, lane_pts, 0.24)

    def jump(t):
        if 8.95 < t < 9.75:
            return 2.7 * math.sin(PI * (t - 8.95) / 0.8)
        return 0.0

    def fly(t):
        if t < T_ROCK + 0.05 or t > T_LAND:
            return 0.0
        return 4.3 * H.span(t, T_ROCK + 0.05, T_ROCK + 0.6) * (1 - H.span(t, T_LAND - 0.55, T_LAND)) \
            + 0.25 * math.sin((t - T_ROCK) * 5) * H.span(t, T_ROCK + 0.6, T_ROCK + 0.8) * (1 - H.span(t, T_LAND - 0.6, T_LAND - 0.4))

    def slide(t):
        return 1.0 - 0.52 * H.span(t, 9.8, 9.9) * (1 - H.span(t, 10.35, 10.45))

    def milo_x(t):
        return lane(t) * R_LANE

    def milo(t):
        x, y = milo_x(t), Y(t)
        steer = -0.25 * (lane(t + 0.05) - lane(t - 0.05)) * 5
        if t < T_HIT:
            return {'loc': (x, y, 0), 'rot': (0, 0, steer), 'scale': (1, 1, 1)}
        if t < T_GO:
            k = H.span(t, T_HIT, T_HIT + 0.6, smooth=False)
            z = 1.9 * math.sin(PI * k) if k < 1 else 0.0
            up = H.span(t, T_UP, T_UP + 0.2)
            hop = 0.8 * math.sin(PI * H.span(t, T_UP, T_UP + 0.3, smooth=False))
            lie = (1 - up)
            return {'loc': (x + 0.55 * lie * (k >= 1), y, z + 0.34 * lie * (k >= 1) + hop),
                    'rot': (-2 * PI * H.ease(k), -(PI / 2) * H.ease(k) * lie, 0), 'scale': (1, 1, 1)}
        jz = jump(t) + fly(t)
        pitch = -0.25 * (jump(t) > 0) * math.cos(PI * (t - 8.95) / 0.8)
        return {'loc': (x, y, jz), 'rot': (-2 * PI + pitch, 0, steer), 'scale': (1, 1.08 if slide(t) < 1 else 1, slide(t))}
    dog = M._dog()
    L.bake(dog, milo, 0.0, END, rot=True, scale=True)

    # dazed stars round Milo's head while he lies there
    daze = L.empty((0, 0, 0), name='Daze')
    L.bake(daze, lambda t: {'loc': (milo_x(t) - 1.45, Y(t) + 1.0, 0.75)}, 2.9, T_UP)
    ring = L.empty((0, 0, 0), daze, rot=(0, PI / 2, 0))
    for i in range(3):
        a = 2 * PI * i / 3
        L.star_mesh(loc=(0.7 * math.cos(a), 0.7 * math.sin(a), 0), m=L.toon('#ffd43b', 0.7), parent=ring, scale=0.22,
                    rot=(0, 0, 0))
    L.spin(ring, 0.25, axis=2)
    L.pop(daze, 3.0, 0.25, 1.0, out=T_UP - 0.1, out_dur=0.15)

    # ---- the bus that Milo runs into, driving towards him in the middle lane
    VB = 5.0
    BUS_C = Y_HIT + 1.45 + 5.0          # where its middle is when they meet
    bus = _bus((0, 0, 0), '#fab005')

    def bus_at(t):
        if t < T_HIT:
            return {'loc': (0, BUS_C + VB * (T_HIT - t), 0)}
        return {'loc': (0, BUS_C, -3.2 * H.span(t, 6.7, 7.2))}
    L.bake(bus, bus_at, 0.0, 7.4)
    L.key(bus, 7.25, scale=1.0)
    L.key(bus, 7.3, scale=0.0001)
    M._burst(6.7, (0, BUS_C - 5.3, 1.6), n=12, r=2.6, colors=('#ff4fa3', '#ffd43b', '#ffffff'), size=0.38, dur=0.9)

    # traffic: cars that drive along (and never into Milo)
    def car(lx, y0, v, color, t0=0.0, t1=END):
        c = M._car((lx * R_LANE, y0, 0), color)
        L.bake(c, lambda t: {'loc': (lx * R_LANE, y0 + v * t, 0)}, t0, t1, step=2)
        return c
    car(1, 70, 3.0, '#fa5252')
    car(-1, 120, 2.0, '#4c6ef5')
    # the car to jump over (left lane) and the bar to slide under
    YJ = Y(9.35)
    car(-1, YJ - 2.0 * 9.35, 2.0, '#12b886')
    _bar_high((-R_LANE, Y(10.1) + 0.6, 0))
    for y in (Y(8.6), Y(8.6) + 1.2):
        L.cone(0.35, 0.8, (0, y, 0.4), L.mat('#ff922b', rough=0.5), seg=12)
    # traffic under the rocket
    for lx, tt, c in [(0, 15.9, '#e64980'), (1, 16.4, '#7950f2'), (-1, 16.9, '#fab005'), (0, 17.4, '#fd7e14')]:
        car(lx, Y(tt) - 2.5 * tt, 2.5, c)
    b2 = _bus((-R_LANE, Y(17.2) + 6, 0), '#e03131')
    b2.rotation_euler = (0, 0, PI)

    # coins along the run, and sky coins over the traffic
    for i, tc in enumerate([7.6 + 0.2 * k for k in range(4)] + [10.9 + 0.18 * k for k in range(4)]):
        c = L.coin((milo_x(tc), Y(tc) + 0.9, 0.9), 0.32)
        L.spin(c, 0.15, axis=2, base=i)
        L.pop(c, 0.0, 0.01, 1.0, out=tc - 0.02, out_dur=0.1)
        H.sfx(tc, 'coin', vol=0.08)
    for i in range(16):
        tc = T_ROCK + 0.7 + 0.15 * i
        c = L.coin((milo_x(tc), Y(tc) + 0.9, 5.0), 0.36)
        L.spin(c, 0.18, axis=2, base=i)
        L.pop(c, 0.0, 0.01, 1.0, out=tc - 0.02, out_dur=0.1)
        if i % 2 == 0:
            H.sfx(tc, 'coin', vol=0.09)

    # ---- gates: 7 x 8, 9 x 6, 12 x 4
    gate_rows = [('7 × 8', 56, [54, 63, 56]), ('9 × 6', 54, [54, 45, 56]), ('12 × 4', 48, [44, 48, 52])]
    cols = ['#fa5252', '#4c6ef5', '#40c057']
    for (q, a, nums), tg in zip(gate_rows, T_Q):
        gy = Y(tg) + 0.9
        M._ask(q, str(a), tg - 1.25, tg + 0.02, tg + 0.5, plate='#1864ab')
        gates = []
        for k, n in enumerate(nums):
            g = M._gate(((k - 1) * R_LANE, gy, 0), n, cols[k])
            gates.append((g, n))
        right = nums.index(a)
        M._burst(tg + 0.03, ((right - 1) * R_LANE, gy - 0.3, 2.0), n=10, r=2.4, size=0.38)
        H.sfx(tg + 0.03, 'ding')
        for g, n in gates:
            if n != a:
                L.key(g, tg + 0.05, scale=1.0)
                L.key(g, tg + 0.3, scale=0.0001)
            else:                         # through it: out of the camera's way
                L.key(g, tg + 0.32, scale=1.0)
                L.key(g, tg + 0.5, scale=0.0001)

    # ---- the rocket power-up and Milo's rocket
    pick = L.empty((0, Y(T_ROCK) + 0.8, 1.2), name='RocketPickup')
    L.sphere(0.62, (0, 0, 0), L.mat('#ff7b00', rough=0.3, emit=0.6), pick, seg=24)
    L.torus(0.75, 0.07, (0, 0, 0), L.glow('#ffd43b', 2.0), (PI / 2, 0, 0), pick)
    L.pop(pick, 0.0, 0.01, 1.0, out=T_ROCK, out_dur=0.12)
    L.spin(pick, 0.1, axis=2)
    rk = L.empty((0, -0.35, 1.45), dog, name='Rocket')
    L.cyl(0.2, 1.0, (0, 0, 0), L.mat('#dee2e6', rough=0.3, metal=0.3), (PI / 2, 0, 0), rk, seg=16)
    L.cone(0.2, 0.4, (0, 0.7, 0), L.mat('#ff7b00', rough=0.4), (-PI / 2, 0, 0), rk, seg=16)
    for a in (0, 2 * PI / 3, 4 * PI / 3):
        f = L.box((0.05, 0.3, 0.3), (0.22 * math.cos(a), -0.38, 0.22 * math.sin(a)), L.mat('#e03131'), bevel=0.02,
                  parent=rk)
        f.rotation_euler = (0, -a, 0)
    flame = L.empty((0, -0.55, 0), rk, name='Flame')
    L.cone(0.2, 0.9, (0, -0.45, 0), L.glow('#ffd43b', 3.0), (PI / 2, 0, 0), flame, seg=12)
    L.cone(0.12, 0.6, (0, -0.3, 0), L.glow('#ffffff', 4.0), (PI / 2, 0, 0), flame, seg=12)
    L.drive(flame, 'scale', 1, '1+0.25*sin(frame*2.1)')
    L.pop(rk, T_ROCK + 0.02, 0.25, 1.0, out=T_LAND - 0.1, out_dur=0.15)
    H.sfx(T_ROCK, 'levelup')
    H.sfx(T_ROCK + 0.15, 'whoosh', dur=1.0)

    # ---- Professor Paws runs up on the pavement
    PX = R_LANE * 1.5 + 1.0

    def paws_rel(t):
        return ramp(t, 18.45, 20.3, -16.0, 0.6)
    paws = _dog_coat('#f0c987', '#c8913f', '#fff1d6', collar='#4c6ef5', hat=True)
    L.bake(paws, lambda t: {'loc': (PX, Y(t) + paws_rel(t), 0.25)}, 18.0, END)
    L.key(paws, 0.0, scale=0.0001)
    L.key(paws, 18.4, scale=0.0001)
    L.key(paws, 18.45, scale=1.0)
    L.set_interp(paws, 'CONSTANT', 'scale')

    # ---- camera
    def chase(t, back=7.5, up=2.4, ahead=8.0, look_z=1.0, xs=0.5):
        x, y, z = milo_x(t), Y(t), fly(t)
        return ((x * xs, y - back, up + z * 0.8), (x * 0.6, y + ahead, look_z + z * 0.8))

    def shot_hit(t):
        k = H.span(t, T_HIT, 3.8)
        return ((6.8 - 0.8 * k, Y_HIT - 3.4, 2.0), (0, Y_HIT - 1.2, 1.4))

    def shot_lie(t):
        k = H.span(t, 4.9, 7.4)
        return ((3.6 - 0.6 * k, Y_LIE - 5.2 + 0.8 * k, 1.9), (-0.4, Y_LIE + 0.6, 0.9 + 0.3 * k))

    def shot_go(t):
        k = H.span(t, 7.0, 7.6)
        a, b = shot_lie(7.4), chase(t, 8.5, 3.2, 7.0, 0.6, 0.6)
        return (H.lerp(a[0], b[0], k), H.lerp(a[1], b[1], k))

    def shot_gates(t):
        return chase(t, 8.0, 6.8, 5.0, 0.3, 0.35)

    def shot_rocket(t):
        x, y, z = milo_x(t), Y(t), fly(t)
        return ((x + 6.5, y - 6.5, 2.2 + z), (x, y + 2.5, 0.8 + z * 0.9))

    def shot_rival(t):
        x, y = milo_x(t), Y(t)
        mid = (x + PX) / 2
        k = H.span(t, 18.45, 20.4)
        return ((mid - 1.2, y + 9.5 - 1.5 * k, 2.6 - 0.6 * k), (mid + 0.9, y - 8.0 + 4.0 * k, 0.9))

    def shot_front(t):
        x, y = milo_x(t), Y(t)
        mid = (x + PX) / 2
        k = H.span(t, 20.4, END)
        return ((mid - 0.6, y + 7.2 + 1.2 * k, 1.7 + 0.5 * k), (mid + 0.1, y + 0.4, 1.05 + 0.15 * k))

    H.shots((0.0, lambda t: chase(t)), (T_HIT, shot_hit), (4.9, shot_lie), (7.0, shot_go),
            (7.6, lambda t: chase(t, 8.5, 3.2, 7.0, 0.6, 0.6)), (10.5, shot_gates), (T_ROCK, shot_rocket),
            (18.45, shot_rival), (20.4, shot_front))

    # ---- the hook: a bus, BONK
    H.sfx(0.75, 'alarm')
    H.slam('UH OH...', 0.75, 2.3, y=2.6, size=2.0, sound='scratch', hit=False, spoken='Uh oh.')
    H.sfx(T_HIT, 'hit', vol=0.9)
    H.sfx(T_HIT, 'thud')
    H.flash(T_HIT)
    H.punch(T_HIT, 1.18, 0.35)
    H.shake(T_HIT, 0.55, 0.03)
    H.hush(T_HIT, 3.8, drop=False)
    H.overlay(T_HIT + 0.04, 3.8)
    H.sfx(2.7, 'sad')
    H.slam('GAME OVER?!', 2.75, 3.78, y=0.6, size=2.2, sound='hit', spoken='Game over?')
    H.card('BONUS QUESTION!', 3.8, 4.9, sound='drop', spoken='Bonus question!', size=1.9,
           sub='Answer it to keep running!')

    # ---- the bonus question: 6 x 8, tap 48
    qp = hud(0, 0.25, 0.9, 'Quiz')
    hud_plate(qp, 9.0, 5.4, '#fff8f0', side=0.9)
    hud_plate(qp, 9.0, 1.3, '#ff4fa3', loc=(0, 2.05, 0.06), ink=False)
    hud_txt(qp, 'BONK!  KEEP RUNNING?', 0.75, (0, 2.05, 0.2), max_w=8.0)
    q_ask = hud_txt(qp, '6 × 8 = ?', 1.35, (0, 0.55, 0.2), color='#ffd43b', max_w=8)
    q_ok = hud_txt(qp, '6 × 8 = 48', 1.35, (0, 0.55, 0.2), color='#8ce99a', max_w=8)
    cut(q_ask, 0.0, 6.02)
    cut(q_ok, 6.02, None)
    for k, n in enumerate((42, 48, 54)):
        bx = (k - 1) * 2.8
        b = L.empty((bx, -1.25, 0.1), qp, name='QButton')
        hud_plate(b, 2.3, 1.35, '#4c6ef5')
        hud_txt(b, str(n), 0.85, (0, 0, 0.12))
        if n == 48:
            g = L.empty((0, 0, 0.02), b, name='QRight')
            hud_plate(g, 2.3, 1.35, '#2f9e44')
            hud_txt(g, '48', 0.85, (0, 0, 0.12))
            cut(g, 6.0, None)
    L.hud_obj(qp)
    L.pop(qp, 4.95, 0.3, 1.0, out=6.75, out_dur=0.2)
    L.Ctx.pops.append(4.95)
    L.Ctx.voice.append((5.05, 'Six times eight?'))
    h1 = H.hand(scale=0.75, z=1.5)
    L.pop(h1, 5.25, 0.25, 0.75, out=6.6, out_dur=0.15)
    L.key(h1, 5.25, loc=(5.2, -3.0, 1.5))
    L.key(h1, 5.85, loc=(0.25, -1.15, 1.5))
    L.key(h1, 6.3, loc=(0.35, -1.25, 1.5))
    L.key(h1, 6.6, loc=(3.0, -2.6, 1.5))
    H.tap(h1, 6.0, 0.25, -1.15)
    H.sfx(6.02, 'levelup')
    H.sfx(6.72, 'sparkle')
    H.slam('KEEP RUNNING!', 7.0, 8.0, y=1.2, size=2.1, sound='boom', spoken='Keep running!')

    # ---- swipe to dodge, jump and slide
    h2 = H.hand(scale=0.75)
    L.pop(h2, 8.0, 0.2, 0.75, out=10.35, out_dur=0.15)
    swipe(h2, 8.05, 4.8, 1.2, 2.4, 1.2)
    L.key(h2, 8.6, loc=(3.8, 0.3, 1.2))
    swipe(h2, 8.85, 3.8, 0.3, 3.8, 2.6)
    L.key(h2, 9.45, loc=(3.8, 2.6, 1.2))
    swipe(h2, 9.72, 3.8, 2.6, 3.8, 0.3)
    L.caption('Swipe to dodge, jump and slide!', 8.1, 10.4, spoken='Swipe to dodge, jump, and slide!')
    H.sfx(8.95, 'whoosh', dur=0.4)
    H.sfx(9.8, 'swoosh')

    # ---- right answers, the multiplier climbs
    L.caption('Run through the right answer!', 10.55, 12.55, spoken='Run through the right answer!')

    def score(t):
        s = 15240 + 160 * max(0.0, t - 10.4)
        for tg, add in zip(T_Q, (900, 1350, 2250)):
            s += add * H.span(t, tg, tg + 0.4)
        s += 420 * H.span(t, T_ROCK + 0.7, T_LAND - 0.5)
        return commas(round(s / 10) * 10)
    H.counter('SCORE %s', score, 10.45, 18.4, x=-5.3, y=3.6, size=0.7, width=5.0)
    H.slam('x2!', T_Q[0] + 0.05, T_Q[0] + 0.9, x=4.8, y=0.9, size=1.9, sound='hit', hit=False, tilt=0.12)
    H.slam('x3!', T_Q[1] + 0.05, T_Q[1] + 0.9, x=-4.8, y=0.9, size=2.0, sound='hit', hit=False, tilt=-0.12)
    H.slam('x5!', T_Q[2] + 0.05, T_Q[2] + 0.95, x=4.4, y=1.0, size=2.5, sound='boom', spoken='Times five!')
    H.punch(T_Q[2] + 0.05, 1.1, 0.25)

    # ---- rocket!
    H.slam('ROCKET!', T_ROCK + 0.25, 16.45, y=2.2, size=2.4, sound='boom', spoken='Rocket!')
    H.flash(T_ROCK, '#ffd43b')
    L.caption('Fly over the traffic!', 16.55, 18.3, spoken='Fly over the traffic!')
    H.sfx(T_LAND, 'thud')

    # ---- the cliffhanger: a rival runs up beside you
    H.hush(18.5, 22.0, drop=True)
    for tt in (19.0, 19.4, 19.8, 20.2):
        H.sfx(tt, 'tick', vol=0.25)
    L.caption("Wait... who's that?", 18.7, 20.3, spoken="Wait. Who's that?")
    H.sfx(20.6, 'riser', dur=1.4)
    H.slam('PROFESSOR PAWS?!', 20.45, 21.95, y=2.9, size=1.7, sound='scratch', hit=False, spoken='Professor Paws?!')

    # ---- the challenge
    H.slam('CAN YOU BEAT\nPROFESSOR PAWS?', 22.05, END - 0.15, y=-2.2, size=1.55, sound=None,
           spoken='Can YOU beat Professor Paws?')
    bub = hud(-0.5, 3.05, 0.7, 'Bubble')
    hud_plate(bub, 5.6, 2.0, '#ffffff')
    L.mesh_from([(-1.3, -0.85, 0.06), (-2.5, -1.75, 0.06), (-0.4, -0.85, 0.06)], [(0, 1, 2)], m=L.toon('#ffffff', 0.9),
                parent=bub, name='BubbleTail')
    hud_txt(bub, '12 × 12 = 144!\nCan you keep up?', 0.6, (0, 0, 0.12), color='#2b2140', outline=False, max_w=5.2)
    L.hud_obj(bub)
    L.pop(bub, 22.3, 0.3, 1.0, out=END - 0.25, out_dur=0.2)
    h3 = H.hand(scale=0.75)
    L.pop(h3, 22.9, 0.25, 0.75, out=END - 0.2, out_dur=0.15)
    for tt, x, y in ((22.9, 4.6, 2.4), (23.4, 3.0, 1.9), (24.6, 3.0, 1.9)):
        L.key(h3, tt, loc=(x, y, 1.2))
    H.tap(h3, 23.55, 3.0, 1.9)
    H.tap(h3, 24.35, 3.0, 1.9)


# ------------------------------------------------------------------ Snake Runner 3D
# Story: a roadblock smashes your tail off, then a wrong gate - ONE HEART
# LEFT! - think fast: swipe between lanes and eat coins to grow, take the gates
# with the right answers, 3 in a row, unstoppable - super long and faster -
# the music stops, 12 x 12 looms over three gates - can YOU pick the right one?

S_LANE = 3.4
S_ROAD = 11.4


def snake_world(length=420.0):
    L.sky('#3aa9f5', '#eaf7ff', ambient='#cfe9ff')
    L.sun((0.8, -0.2, 0.6), energy=3.4)
    rnd = random.Random(77)
    L.plane((300, length + 80), (0, length / 2, -0.08), L.mat('#69c45a', rough=0.95))
    L.box((S_ROAD, length + 40, 0.5), (0, length / 2, -0.25), L.mat('#e3c489', rough=0.9), bevel=0)
    dash = L.mat('#fff6e2', rough=0.7)
    for lx in (-S_LANE / 2, S_LANE / 2):
        for i in range(int(length / 5)):
            L.box((0.26, 2.4, 0.06), (lx, -10 + i * 5, 0.02), dash, bevel=0)
    ka, kb = L.mat('#ff6b6b', rough=0.6), L.mat('#fdfdfd', rough=0.6)
    for sx in (-1, 1):
        for i in range(int(length / 3.4)):
            L.box((0.7, 3.4, 0.42), (sx * (S_ROAD / 2 + 0.35), -10 + i * 3.4, 0.21), ka if i % 2 else kb, bevel=0.06)
    trunk = L.mat('#8a5a34', rough=0.9)
    leaves = [L.mat(c, rough=0.85) for c in ('#3fa34d', '#2f8f43', '#59bb5c')]
    rock = L.mat('#9aa3ad', rough=0.95)
    bush = L.mat('#4bb35a', rough=0.9)
    cap, stem = L.mat('#ff5d73', rough=0.6), L.mat('#fdf0dd', rough=0.8)
    for sx in (-1, 1):
        y = -10.0
        while y < length:
            y += rnd.uniform(4.5, 9.0)
            x = sx * rnd.uniform(S_ROAD / 2 + 2.2, S_ROAD / 2 + 14)
            kind = rnd.random()
            if kind < 0.5:
                s = rnd.uniform(1.0, 1.6)
                L.cyl(0.3 * s, 1.6 * s, (x, y, 0.8 * s), trunk, seg=7)
                L.cone(1.35 * s, 2.6 * s, (x, y, 2.5 * s), rnd.choice(leaves), seg=8)
            elif kind < 0.68:
                L.sphere(0.9, (x, y, 0.5), rock, seg=6, scale=(0.9, 0.8, 0.7))
            elif kind < 0.86:
                L.sphere(0.8, (x, y, 0.5), bush, seg=10, scale=(0.9, 0.9, 0.7))
            else:
                L.cyl(0.25, 1.0, (x, y, 0.5), stem, seg=8)
                L.sphere(0.85, (x, y, 1.0), cap, seg=12, scale=(0.85, 0.85, 0.5))
    for i in range(8):
        L.cloud((rnd.uniform(-70, 70), rnd.uniform(60, length), rnd.uniform(16, 28)), rnd.uniform(2.4, 4.0))


def anim_alpha_mat(color, alpha=0.32):
    """See-through, unlit, its colour can be keyed (set_col)."""
    m, nt, out = L._new_mat('Pane')
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = L.rgb(color)
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    mx = nt.nodes.new('ShaderNodeMixShader')
    mx.inputs[0].default_value = alpha
    nt.links.new(tr.outputs[0], mx.inputs[1])
    nt.links.new(e.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs[0])
    m.surface_render_method = 'BLENDED'
    m['emit'] = e.name
    return m


def set_pane(m, t, color):
    e = m.node_tree.nodes[m['emit']]
    e.inputs['Color'].default_value = L.rgb(color)
    e.inputs['Color'].keyframe_insert('default_value', frame=L.F(t))


def _sr_gate(loc, number):
    """Snake Runner's answer gate: white posts and bar, a blue see-through pane
    and a number plate facing the oncoming snake (-Y). Returns (root, frame
    material, pane material)."""
    root = L.empty(loc, name='SRGate')
    fm = anim_mat('#ffffff', rough=0.45)
    pm = anim_alpha_mat('#59c7ff', 0.3)
    for sx in (-1.45, 1.45):
        L.box((0.28, 0.28, 3.4), (sx, 0, 1.7), fm, bevel=0.04, parent=root)
    L.box((3.18, 0.3, 0.3), (0, 0, 3.3), fm, bevel=0.04, parent=root)
    pane = L.plane((2.9, 3.3), (0, 0.02, 1.7), pm, rot=(PI / 2, 0, 0), parent=root)
    pane.visible_shadow = False
    pl = L.empty((0, -0.05, 2.15), root, name='Plate')
    L.box((2.4, 0.08, 1.45), (0, 0, 0), L.toon('#ffffff', 0.85), bevel=0.3, parent=pl)
    L.text(str(number), 1.0, (0, -0.07, 0), L.toon('#1b2233', 1.0), parent=pl, extrude=0.04, max_w=2.1)
    for o in pl.children_recursive:
        o.visible_shadow = False
    set_col(fm, 0.0, '#ffffff')
    set_pane(pm, 0.0, '#59c7ff')
    return root, fm, pm


def _roadblock(loc):
    root = L.empty(loc, name='Roadblock')
    L.box((2.5, 0.55, 1.05), (0, 0, 1.15), L.mat('#e23c3c', rough=0.55), bevel=0.06, parent=root)
    for sx in (-1.05, 1.05):
        L.box((0.26, 0.26, 1.15), (sx, 0, 0.58), L.mat('#3a3f52', rough=0.7), bevel=0.03, parent=root)
    for i in (-1, 0, 1):
        L.box((0.42, 0.58, 1.07), (i * 0.82, 0, 1.15), L.mat('#fff1d6', rough=0.55), bevel=0.04, parent=root)
    return root


@ad('snake-runner-3d', title='Snake Runner 3D', url='snake-runner-3d/', icon='snake-runner-3d', tint='#c2255c',
    tint2='#f783ac', seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook='How long can YOUR snake grow?',
    end_voice="Play Snake Runner now. It's free!",
    music=dict(bpm=138, root=65, seed=10, lead='saw'),
    poster=16.6)
def snake_runner_story():
    snake_world(440)
    rnd = random.Random(12)
    T_RB, T_G0 = 1.25, 2.7                       # the roadblock, the wrong gate
    T_Q = [10.3, 11.75, 13.2, 14.6]              # right answers
    T_BIG = 20.75                                # 12 x 12 (never reached: the ad ends at 20.35)
    w = H.warp((19.6, 19.6), (20.6, 20.05), (END, 20.35))   # slow motion as 12 x 12 looms

    def speed(s):
        v = 11.0
        for tq in T_Q:
            v += 0.9 * H.span(s, tq, tq + 0.5)
        return v * (1 - 0.9 * H.span(s, T_RB, T_RB + 0.06) * (1 - H.span(s, T_RB + 0.1, T_RB + 0.6)))
    Ys = integrate(speed, t1=END + 2)

    lane_pts = [(0, 0), (5.2, -1), (6.3, 0), (7.2, 1), (8.2, 0), (9.55, 1), (10.85, 0), (11.05, -1), (12.3, 0),
                (12.5, 1), (13.7, 0), (13.9, -1), (15.4, 0), (16.6, 1), (17.6, 0), (18.6, 0)]

    def lane(s):
        return M._steps(s, lane_pts, 0.28)

    def X(s):
        return lane(s) * S_LANE + 0.22 * math.sin(s * 4.2)

    def path(s):
        return (X(s), Ys(s), 0.0)

    # ---- how long the snake is: (time, change)
    events = [(T_RB, -4), (T_G0, -6)]
    coin_t = [5.0 + 0.24 * i for i in range(16)] + [9.0 + 0.22 * i for i in range(5)] \
        + [10.55 + 0.2 * i for i in range(4)] + [12.0 + 0.2 * i for i in range(4)] \
        + [15.0 + 0.13 * i for i in range(24)]
    events += [(tc, 1) for tc in coin_t]
    for tq in T_Q:
        events += [(tq + 0.05 + 0.06 * j, 1) for j in range(4)]
    START = 24

    def length(s):
        return START + sum(d for te, d in events if s >= te)
    N = max(length(s / 24.0) for s in range(0, int(END * 24) + 1)) + 1

    # ---- the snake: glossy beads that pour along behind the head
    R = 0.5
    GAP = 0.72
    cols = ('#63d13a', '#55bf30')
    for i in range(1, N):
        lag = i * GAP / 11.0
        k = 1 - 0.3 * i / N
        holder = L.empty(name='SBead')
        # its own on/off story: attached while i < length
        trans = []
        prev = None
        for f in range(0, int(END * 24) + 2):
            s_ = w(f / 24.0)
            on = i < length(s_)
            if on != prev:
                trans.append((f / 24.0, on))
                prev = on
        flights = []
        for tt, on in trans:
            if not on and tt > 0:
                p0 = path(w(tt) - lag)
                vx = rnd.uniform(-5, 5)
                vy = rnd.uniform(-2, 4)
                vz = rnd.uniform(4, 7)
                flights.append((tt, p0, (vx, vy, vz)))

        def bead(t, lag=lag, k=k, flights=flights):
            for td, p0, v in flights:
                if td <= t < td + 0.75:
                    d = t - td
                    return {'loc': (p0[0] + v[0] * d, p0[1] + v[1] * d, max(R * k, R * k + v[2] * d - 9.8 * d * d))}
            p = path(w(t) - lag)
            return {'loc': (p[0], p[1], R * k)}
        L.bake(holder, bead, 0.0, END)
        L.sphere(R * k, (0, 0, 0), L.mat(cols[i % 2], rough=0.25, spec=0.6), holder, seg=18)
        L.key(holder, 0.0, scale=1.0 if trans and trans[0][1] else 0.0001)
        for tt, on in trans:
            if tt <= 0:
                continue
            if on:
                L.key(holder, tt - 1 / 24, scale=0.0001)
                L.key(holder, tt + 0.08, scale=1.25)
                L.key(holder, tt + 0.16, scale=1.0)
            else:
                L.key(holder, tt + 0.45, scale=1.0)
                L.key(holder, tt + 0.7, scale=0.0001)
    head = L.empty(name='SHead')
    L.bake(head, lambda t: {'loc': (X(w(t)), Ys(w(t)), R * 1.05),
                            'rot': (0, 0, math.atan2(Ys(w(t) + 0.02) - Ys(w(t) - 0.02), X(w(t) + 0.02) - X(w(t) - 0.02)) - PI / 2)},
           0.0, END, rot=True)
    L.sphere(1, (0, 0, 0), L.mat(cols[0], rough=0.22, spec=0.6), head, seg=28, scale=(R * 1.35, R * 1.5, R * 1.1))
    for sx in (-1, 1):
        L.sphere(0.24, (sx * 0.32, 0.38, 0.36), L.mat('#ffffff', rough=0.2), head, seg=14)
        L.sphere(0.12, (sx * 0.33, 0.55, 0.4), L.mat('#14161c', rough=0.2), head, seg=10)
    tongue = L.empty((0, 0.7, -0.08), head)
    L.tube([(0, 0, 0), (0, 0.35, 0), (-0.09, 0.48, 0)], 0.04, L.mat('#e03131'), tongue)
    L.tube([(0, 0.35, 0), (0.09, 0.48, 0)], 0.04, L.mat('#e03131'), tongue)
    L.drive(tongue, 'scale', 1, 'max(0.0001,sin(frame*0.5))')

    def head_at(t):
        s_ = w(t)
        return (X(s_), Ys(s_))

    # ---- coins, standing on edge along the snake's line
    for i, tc in enumerate(coin_t):
        c = L.coin((X(tc) - 0.22 * math.sin(tc * 4.2) * 0.5, Ys(tc) + 0.7, 0.85), 0.5)
        L.spin(c, 0.12, axis=2, base=i * 0.7)
        L.pop(c, 0.0, 0.01, 1.0, out=tc - 0.02, out_dur=0.08)
        if i % 2 == 0:
            H.sfx(tc, 'coin', vol=0.07)
    # more coin trails in the other lanes, for show
    for j in range(40):
        tc = 4.6 + 0.35 * j
        ln = rnd.choice([-1, 0, 1])
        if abs(ln - lane(tc)) < 0.6:
            continue
        c = L.coin((ln * S_LANE, Ys(tc) + 0.7, 0.85), 0.5)
        L.spin(c, 0.12, axis=2, base=j)

    # ---- the roadblock that bites your tail off
    rb = _roadblock((0, Ys(T_RB) + 1.2, 0))
    L.key(rb, T_RB, loc=(0, Ys(T_RB) + 1.2, 0), rot=(0, 0, 0))
    L.key(rb, T_RB + 0.6, loc=(1.5, Ys(T_RB) + 7.0, 2.6), rot=(-1.6, 0.8, 0.4))
    L.key(rb, T_RB + 0.45, scale=1.0)
    L.key(rb, T_RB + 0.6, scale=0.0001)

    # ---- gates: the wrong one, four right ones, and 12 x 12
    def gate_row(tq, nums, chosen, right, q, a, ask_t0, wrong=False, resolve=True):
        gy = Ys(tq) + 1.3
        out = []
        for k, n in enumerate(nums):
            g, fm, pm = _sr_gate(((k - 1) * S_LANE, gy, 0), n)
            if resolve:
                col = '#3ddc84' if k == right else ('#ff4d5e' if k == chosen else '#9fb0c2')
                set_col(fm, tq - 0.02, '#ffffff')
                set_pane(pm, tq - 0.02, '#59c7ff')
                set_col(fm, tq + 0.02, col)
                set_pane(pm, tq + 0.02, col)
            out.append(g)
        if q:
            if wrong:
                M._hud_question('%s = ?' % q, ask_t0, tq + 0.02, plate='#a61e4d')
                M._hud_question('%s = %s' % (q, a), tq + 0.02, 3.75, color='#ffc9c9', plate='#e03131')
            else:
                M._ask(q, a, ask_t0, tq + 0.02, tq + 0.55, plate='#a61e4d')
        return gy, out
    gate_row(T_G0, [54, 45, 56], 1, 0, '6 × 9', '54', 1.45, wrong=True)
    rows = [('7 × 8', '56', [48, 63, 56], 2), ('9 × 4', '36', [36, 32, 45], 0), ('8 × 6', '48', [42, 54, 48], 2),
            ('6 × 7', '42', [42, 36, 48], 0)]
    for (q, a, nums, right), tq in zip(rows, T_Q):
        gy, gs = gate_row(tq, nums, right, right, q, a, tq - 0.85)
        for g in gs:                      # passed: out of the camera's way
            L.key(g, tq + 0.3, scale=1.0)
            L.key(g, tq + 0.42, scale=0.0001)
        M._burst(tq + 0.03, ((right - 1) * S_LANE, gy - 0.3, 2.2), n=10, r=2.4, size=0.38)
        H.sfx(tq + 0.03, 'ding')
        label3d('+4', ((right - 1) * S_LANE, gy, 4.3), tq + 0.05, tq + 0.9, plate='#b2f2bb', size=0.6)
    GY_BIG, _ = gate_row(T_BIG, [156, 144, 132], None, None, None, None, None, resolve=False)

    # ---- camera
    def chase(t, back=9.0, up=5.0, ahead=5.0, look_z=0.5, xs=0.5):
        x, y = head_at(t)
        return ((x * xs, y - back, up), (x * 0.55, y + ahead, look_z))

    def shot_gate0(t):
        k = H.span(t, T_G0, 3.8)
        gy = Ys(T_G0) + 1.3
        return ((3.4 - 0.6 * k, gy + 7.5, 2.6 + 0.3 * k), (-0.6, gy - 2.5, 1.3))

    def shot_long(t):
        # ahead of the snake, looking back down its whole long body
        x, y = head_at(t)
        k = H.span(t, 15.05, 17.1)
        return ((x * 0.5 + 2.4, y + 7.5 + 1.0 * k, 3.0 + 0.8 * k), (x * 0.6 - 0.2, y - 6.0, 0.0))

    def shot_loom(t):
        x, y = head_at(t)
        k = H.span(t, 18.5, END)
        return ((x * 0.5 + 1.0, y - 12.0 + 2.0 * k, 2.5), (0.2, GY_BIG, 0.6))

    H.shots((0.0, lambda t: chase(t, 8.0, 6.5, 2.0, 0.0, 0.5)), (T_RB, lambda t: chase(t, 7.0, 4.5, 3.0, 0.6, 0.4)),
            (T_G0, shot_gate0), (4.9, lambda t: chase(t, 8.0, 6.5, 2.5, 0.0, 0.4)),
            (8.85, lambda t: chase(t, 8.0, 7.0, 3.0, 0.0, 0.35)), (15.05, shot_long),
            (17.1, lambda t: chase(t, 6.5, 3.0, 3.0, 0.5, 0.5)), (18.5, shot_loom))

    # ---- the hook: a roadblock, then a wrong gate
    hearts = hud(5.7, 3.45, 0.5, 'Hearts')
    hs = [heart(hearts, ((i - 1) * 0.95, 0, 0), s=0.75) for i in range(3)]
    L.hud_obj(hearts)
    L.pop(hearts, 0.2, 0.3, 1.0, out=3.6, out_dur=0.18)
    for hh, tt in ((hs[2], T_RB), (hs[1], T_G0)):
        L.key(hh, tt, scale=1.0)
        L.key(hh, tt + 0.08, scale=1.4)
        L.key(hh, tt + 0.22, scale=0.0001)
    for tt in (2.9, 3.2, 3.5):
        L.key(hs[0], tt, scale=1.0)
        L.key(hs[0], tt + 0.08, scale=1.3)
    H.slam('UH OH...', 0.3, 1.2, y=1.0, size=2.0, sound='scratch', hit=False, spoken='Uh oh.')
    for tt in (T_RB, T_G0):
        H.sfx(tt, 'hit', vol=0.85)
        H.sfx(tt + 0.05, 'zap')
        H.flash(tt, '#ffffff' if tt == T_RB else '#ff4d5e')
        H.shake(tt, 0.5, 0.03)
        H.punch(tt, 1.14, 0.3)
    H.hush(T_G0, 3.8, drop=False)
    H.overlay(T_G0 + 0.04, 3.8)
    H.sfx(2.85, 'alarm')
    H.slam('ONE HEART LEFT!', 2.85, 3.78, y=0.4, size=2.0, sound='hit', spoken='One heart left!')
    H.card('THINK FAST!', 3.8, 4.9, sound='drop', spoken='Think fast!', sub='Right answers make you grow!')

    # ---- swipe between lanes, eat coins, grow
    h1 = H.hand(scale=0.75)
    L.pop(h1, 5.0, 0.2, 0.75, out=8.65, out_dur=0.15)
    L.key(h1, 4.9, loc=(4.0, 0.9, 1.2))
    for tt, x0, x1 in ((5.15, 4.6, 2.4), (6.25, 2.6, 4.8), (7.15, 2.6, 4.8), (8.15, 4.6, 2.4)):
        swipe(h1, tt, x0, 0.9, x1, 0.9)
    L.caption('Swipe to switch lanes!', 5.0, 6.95, spoken='Swipe to switch lanes!')
    L.caption('Eat coins to grow!', 7.05, 8.8, spoken='Eat the coins, and grow!')
    H.counter('LENGTH %d', lambda t: length(w(t)), 4.9, 18.4, x=-5.4, y=3.6, size=0.75, width=4.6)

    # ---- right answers
    L.caption('Take the right gate!', 8.9, 10.4, spoken='Take the gate with the right answer!')
    H.slam('3 IN A ROW!', T_Q[2] + 0.1, T_Q[2] + 1.15, y=1.0, size=2.1, sound='boom', spoken='Three in a row!')
    H.slam('UNSTOPPABLE!', T_Q[3] + 0.08, 15.7, y=1.0, size=2.2, sound='boom', spoken='Unstoppable!')
    H.punch(T_Q[3] + 0.08, 1.12, 0.3)

    # ---- the payoff: super long, and faster
    H.slam('SUPER LONG!', 15.85, 17.05, y=2.3, size=2.3, sound='hit', spoken='Super long!')
    H.slam('AND FASTER!', 17.15, 18.35, y=2.3, size=2.3, sound='hit', spoken='And faster!')
    H.sfx(15.0, 'riser', dur=0.9)

    # ---- the cliffhanger: 12 x 12 looms
    H.hush(18.5, 22.0, drop=True)
    L.caption("Wait... what's coming?", 18.7, 20.3, spoken="Wait. What's coming?")
    M._hud_question('12 × 12 = ?', 22.0, END - 0.1, plate='#a61e4d', size=1.3)
    H.sfx(19.2, 'drumroll', dur=1.2)
    H.sfx(20.6, 'riser', dur=1.4)
    H.slam('12 × 12?!', 20.45, 21.95, y=2.3, size=2.6, sound='scratch', hit=False, spoken='Twelve times twelve?!')

    # ---- the challenge
    H.slam('CAN YOU PICK\nTHE RIGHT GATE?', 22.05, END - 0.15, y=-2.2, size=1.6, sound=None,
           spoken='Can YOU pick the right gate?')
    h2 = H.hand(scale=0.75)
    L.pop(h2, 22.8, 0.25, 0.75, out=END - 0.2, out_dur=0.15)
    L.key(h2, 22.8, loc=(3.6, 1.9, 1.2))
    swipe(h2, 23.35, 3.6, 1.9, 1.4, 1.9)
    L.key(h2, 23.9, loc=(1.6, 1.9, 1.2))
    swipe(h2, 24.3, 1.6, 1.9, 3.8, 1.9)


# ------------------------------------------------------------------ Times Table Farm
# Story: 7 x 8 crashes onto a bare farm - you type 54 - NOT QUITE! - try
# again: 56, a seed is planted - slither to a plot, answer, plant - sprouts pop
# all over, they grow, harvest, sell it all, $1,000 - a rainbow snake! buy
# animals - the music stops, something glows behind the barn: mythic seeds -
# can YOU master all 12 tables?

class Curve:
    """A smooth path through points on the ground, walked by distance."""

    def __init__(self, pts, res=14):
        P = [V3((p[0], p[1], 0.0)) for p in pts]
        dense, marks = [], []
        for i in range(len(P) - 1):
            p0 = P[i - 1] if i > 0 else P[i] - (P[i + 1] - P[i])
            p1, p2 = P[i], P[i + 1]
            p3 = P[i + 2] if i + 2 < len(P) else P[i + 1] + (P[i + 1] - P[i])
            marks.append(len(dense))
            for k in range(res):
                u = k / res
                u2, u3 = u * u, u * u * u
                dense.append(0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2
                                    + (-p0 + 3 * p1 - 3 * p2 + p3) * u3))
        marks.append(len(dense))
        dense.append(P[-1])
        self.pts = dense
        self.cum = [0.0]
        for a, b in zip(dense, dense[1:]):
            self.cum.append(self.cum[-1] + (b - a).length)
        self.length = self.cum[-1]
        self.marks = [self.cum[m] for m in marks]     # distance at each point given

    def at(self, s):
        """(position, unit heading) at distance s (straight on past either end)."""
        pts, cum = self.pts, self.cum
        if s <= 0:
            d = (pts[1] - pts[0]).normalized()
            return pts[0] + d * s, d
        if s >= self.length:
            d = (pts[-1] - pts[-2]).normalized()
            return pts[-1] + d * (s - self.length), d
        lo, hi = 0, len(cum) - 1
        while hi - lo > 1:
            mid = (lo + hi) // 2
            if cum[mid] <= s:
                lo = mid
            else:
                hi = mid
        seg = cum[hi] - cum[lo]
        k = (s - cum[lo]) / seg if seg > 1e-9 else 0.0
        d = pts[hi] - pts[lo]
        return pts[lo] + d * k, d.normalized() if d.length > 1e-9 else V3((0, 1, 0))


def curve_snake(curve, s_head, n=16, gap=0.42, r=0.32, colors=('#4ea83a', '#3d9130'), t0=0.0, t1=END,
                wiggle=0.12, cheeks=True):
    """A cute bead snake (Times Table Farm's player) whose head walks curve to
    s_head(t); the body follows the same track, so it lies still when the head
    stops. Returns (head empty, list of bead materials, head material)."""
    def spot(s):
        p, d = curve.at(s)
        nrm = V3((-d.y, d.x, 0))
        return p + nrm * (wiggle * math.sin(s * 2.6)), d
    mats = []
    for i in range(1, n):
        k = 1 - 0.38 * i / n
        holder = L.empty(name='FBead')
        L.bake(holder, lambda t, i=i, k=k: {'loc': tuple(spot(s_head(t) - i * gap)[0] + V3((0, 0, r * k)))}, t0, t1)
        m = anim_mat(colors[i % 2], rough=0.35)
        set_col(m, 0.0, colors[i % 2])
        mats.append(m)
        L.sphere(r * k, (0, 0, 0), m, holder, seg=18)
    head = L.empty(name='FHead')

    def hd(t):
        p, d = spot(s_head(t))
        return {'loc': tuple(p + V3((0, 0, r * 1.1))), 'rot': (0, 0, math.atan2(d.y, d.x) - PI / 2)}
    L.bake(head, hd, t0, t1, rot=True)
    hm = anim_mat(colors[0], rough=0.3)
    set_col(hm, 0.0, colors[0])
    L.sphere(1, (0, 0.08, 0.05), hm, head, seg=28, scale=(r * 1.45, r * 1.5, r * 1.2))
    for sx in (-1, 1):
        L.sphere(r * 0.42, (sx * r * 0.55, r * 1.4, r * 0.55), L.mat('#ffffff', rough=0.2), head, seg=16)
        L.sphere(r * 0.22, (sx * r * 0.58, r * 1.72, r * 0.62), L.mat('#14161c', rough=0.2), head, seg=12)
        if cheeks:
            L.sphere(r * 0.18, (sx * r * 1.0, r * 1.05, r * 0.05), L.mat('#ff8fab', rough=0.6), head, seg=10)
    tongue = L.empty((0, r * 1.55, -r * 0.2), head)
    L.tube([(0, 0, 0), (0, 0.22, 0), (-0.06, 0.3, 0)], 0.03, L.mat('#e03131'), tongue)
    L.tube([(0, 0.22, 0), (0.06, 0.3, 0)], 0.03, L.mat('#e03131'), tongue)
    L.drive(tongue, 'scale', 1, 'max(0.0001,sin(frame*0.45))')
    return head, mats, hm


HAND_Z = 0.85


def hud_mag(z):
    """How much nearer the lens a HUD object at height z sits (it looks bigger)."""
    s = (L.HUD_DIST * 36.0 / L.LENS) / 16.0
    return L.HUD_DIST / (L.HUD_DIST - z * s)


def numpad(x, y, t0, t1, q, typed, t_ok, right, z=0.5):
    """Times Table Farm's question box: the sum, what you've typed, and the
    number pad (7 8 9 / 4 5 6 / 1 2 3 / DEL 0 OK). typed: [(time, text)].
    Returns key(label) -> where a hand at HAND_Z must be to touch that key."""
    root = hud(x, y, z, 'Numpad')
    L.pill(6.0, 7.7, (0, 0, 0), L.toon('#2b8a3e', 0.85), root, 0.1, r=0.7)
    L.pill(6.22, 7.92, (0.08, -0.12, -0.08), L.toon(L.INK, 1.0), root, 0.08, r=0.78)
    hud_txt(root, q, 1.15, (0, 2.95, 0.15), color='#fff6a8', max_w=5.4)
    box_ = L.empty((0, 1.75, 0.08), root, name='Input')
    hud_plate(box_, 3.8, 1.05, '#ffffff', ink=False)
    res = L.empty((0, 0, 0.03), box_, name='InputResult')
    hud_plate(res, 3.8, 1.05, '#40c057' if right else '#fa5252', ink=False)
    cut(res, t_ok, None)
    times = [tt for tt, _ in typed] + [t1]
    for (tt, txt), tn in zip(typed, times[1:]):
        if not txt:
            continue
        o = hud_txt(box_, txt, 0.8, (0, 0, 0.12), color='#2b2140', outline=False)
        cut(o, max(0.0, tt), min(tn, t_ok))
    last = typed[-1][1] if typed else ''
    o = hud_txt(box_, last + (' !' if right else ' ?'), 0.8, (0, 0, 0.14), color='#ffffff')
    cut(o, t_ok, None)
    keys = {}
    labels = [['7', '8', '9'], ['4', '5', '6'], ['1', '2', '3'], ['DEL', '0', 'OK']]
    for r_, row in enumerate(labels):
        for c_, lab in enumerate(row):
            kx, ky = (c_ - 1) * 1.65, 0.45 - r_ * 1.08
            k = L.empty((kx, ky, 0.08), root, name='Key')
            col = '#ffffff' if lab not in ('OK', 'DEL') else ('#ffd43b' if lab == 'OK' else '#ffc9c9')
            L.pill(1.42, 0.9, (0, 0, 0), L.toon(col, 0.85), k, 0.1)
            L.pill(1.42, 0.9, (0.05, -0.09, -0.05), L.toon(L.mix_hex(col, '#000000', 0.35), 1.0), k, 0.08)
            hud_txt(k, lab, 0.55 if len(lab) > 1 else 0.62, (0, 0.02, 0.1), color='#2b2140', outline=False)
            f = hud_mag(z) / hud_mag(HAND_Z)
            keys[lab] = ((x + kx) * f, (y + ky) * f)
    L.hud_obj(root)
    L.pop(root, t0, 0.28, 1.0, out=t1 - 0.18, out_dur=0.18)
    L.Ctx.pops.append(t0)
    if not right:
        for i, tt in enumerate((t_ok + 0.02, t_ok + 0.08, t_ok + 0.14, t_ok + 0.2, t_ok + 0.26)):
            L.key(root, tt, loc=(x + (0.25 if i % 2 == 0 else -0.25) * (1 - i / 5), y, z))
        L.key(root, t_ok + 0.32, loc=(x, y, z))
    return keys


def glow_bush(loc, fruit, t0, leaf='#2f9e44'):
    """A mythic bush: glowing fruit and a ring of sparkles. Pops up at t0."""
    root = L.empty(loc, name='MythicBush')
    L.cyl(0.07, 0.5, (0, 0, 0.25), L.mat('#8a5a3b', rough=0.8), parent=root)
    lm = L.mat(leaf, rough=0.7)
    for x, y, z, r in [(0, 0, 0.75, 0.48), (0.3, 0.05, 0.62, 0.32), (-0.3, -0.05, 0.62, 0.32), (0, 0, 1.08, 0.3)]:
        L.sphere(r, (x, y, z), lm, root, seg=16)
    fm = L.glow(fruit, 5.0)
    for x, z in [(-0.28, 0.82), (0.32, 0.76), (0.05, 1.2), (-0.12, 0.55), (0.22, 1.02)]:
        L.sphere(0.15, (x, -0.42, z), fm, root, seg=14)
    ring = L.empty((0, 0, 0.9), root, name='Sparkles')
    for i in range(5):
        a = 2 * PI * i / 5
        L.star_mesh(loc=(0.95 * math.cos(a), 0.95 * math.sin(a), 0.25 * math.sin(3 * a)),
                    m=L.glow(L.mix_hex(fruit, '#ffffff', 0.5), 2.5), parent=ring, scale=0.12)
    L.spin(ring, 0.05, axis=2, base=t0)
    L.pop(root, t0, 0.45, 1.0)
    return root


def dim_world(sun_obj, times, levels):
    """Key the sun and the sky's brightness: levels (0..1) at times."""
    nt = bpy.context.scene.world.node_tree
    bgs = [n for n in nt.nodes if n.type == 'BACKGROUND']
    base = [b.inputs[1].default_value for b in bgs]
    e0 = sun_obj.data.energy
    for t, k in zip(times, levels):
        for b, b0 in zip(bgs, base):
            b.inputs[1].default_value = b0 * k
            b.inputs[1].keyframe_insert('default_value', frame=L.F(t))
        sun_obj.data.energy = e0 * k
        sun_obj.data.keyframe_insert('energy', frame=L.F(t))


@ad('times-table-farm', title='Times Table Farm', url='Multiplication%20Game/',
    tint='#2b8a3e', tint2='#8ce99a', seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_prop=M._sprout_pot,
    end_hook='Grow your way to Grand Master!',
    end_voice="Play Times Table Farm now. It's free!",
    music=dict(bpm=116, root=64, seed=6, lead='tri'),
    poster=16.1)
def farm_story():
    L.sky('#5aa9e6', '#ffe8c2', ambient='#cfe3d4')
    sun = L.sun((0.95, 0.1, 2.3), energy=3.6, color='#ffe2b8')
    rnd = random.Random(21)
    L.disc(90, (0, 0, 0), L.mat('#7cb342', rough=0.95))
    rows = [-1.0, 1.6, 4.2]
    cols = [-5.2, -2.6, 0.0, 2.6, 5.2]
    soil = L.mat('#7a4f2e', rough=1)
    for y in rows:
        L.box((14.0, 1.6, 0.25), (0, y, 0.1), L.mat('#6b4423', rough=1), bevel=0.08)
        for x in cols:
            L.sphere(1, (x, y, 0.22), soil, seg=16, scale=(0.75, 0.6, 0.18))
    # the mythic patch behind the field
    MY = 8.2
    L.box((13.0, 1.6, 0.25), (-1.5, MY, 0.1), L.mat('#5a3a20', rough=1), bevel=0.08)
    L.house((-9, 13.5, 0), 5.0, wall='#c92a2a', roof='#f1f3f5')
    L.box((1.6, 0.1, 1.6), (-9, 11.2, 1.6), '#ffffff', bevel=0.05)
    M._fence((-12, -4.2), (-1.4, -4.2), 7)
    M._fence((1.4, -4.2), (12, -4.2), 7)
    M._fence((-12, -4.2), (-12, 10), 10)
    M._fence((12, -4.2), (12, 10), 10)
    for x, y in [(9, 13), (13, 11), (5, 16), (-15, 6), (16, 4), (2, 18), (-4, 17)]:
        L.tree((x, y, 0), rnd.uniform(2.6, 3.6))
    for i in range(5):
        L.cloud((rnd.uniform(-25, 25), 45, rnd.uniform(10, 16)), rnd.uniform(1.6, 2.6))
    M._flowers(30, (-14, 14), (-9, -5), seed=5)

    # ---- the snake's route: plot A, plot B, then round to the basket
    route = Curve([(-9, -3.2), (-6.5, -2.6), (-4, -3.3), (-1.8, -2.8), (0, -2.35), (1.3, -3.05), (2.6, -2.35),
                   (3.8, -3.2), (5.3, -3.3), (6.7, -2.5), (7.3, -0.7), (6.9, 1.3), (6.6, 3.3), (5.4, 5.4)])
    sA, sB = route.marks[4], route.marks[6]
    sC, sD = route.marks[10], route.marks[12]

    def s_head(t):
        if t < 7.0:
            return sA
        if t < 8.0:
            return ramp(t, 7.0, 8.0, sA, sB)
        if t < 9.2:
            return sB
        if t < 14.6:
            return ramp(t, 9.2, 14.6, sB, sC)
        return ramp(t, 14.6, 18.4, sC, sD)
    head, bead_mats, head_mat = curve_snake(route, s_head)

    def head_pos(t):
        p, _ = route.at(s_head(t))
        return p

    # ---- the basket
    B = (9.6, -1.2, 0.0)
    bk = L.empty(B, name='Basket')
    L.cone(0.9, 0.8, (0, 0, 0.4), L.mat('#c08a52', rough=0.85), parent=bk, r2=1.25, seg=24)
    L.torus(1.25, 0.1, (0, 0, 0.8), L.mat('#a0703c', rough=0.8), parent=bk)
    pile = L.empty((B[0], B[1], 0.9), name='Pile')
    fruit_cols = ['#e03131', '#fd7e14', '#e64980', '#ae3ec9', '#fab005']
    for i in range(14):
        a = i * 2.4
        L.sphere(0.3, (0.9 * math.cos(a) * (i % 3) / 2, 0.9 * math.sin(a) * (i % 3) / 2, 0.15 + 0.12 * (i // 5)),
                 L.mat(fruit_cols[i % 5], rough=0.3), pile, seg=12)
    L.key(pile, 0.0, scale=(1, 1, 0.0001))
    L.key(pile, 12.4, scale=(1, 1, 0.0001))
    L.key(pile, 13.4, scale=(1, 1, 1.0))

    # ---- plants: the first seed, the second, then the whole field
    plots = [(c, r) for r in range(3) for c in range(5)]
    first = [(2, 0), (3, 0)]
    order = first + [p for p in plots if p not in first]
    sprout_t = {(2, 0): 6.75, (3, 0): 8.45}
    for k, p in enumerate(order[2:]):
        sprout_t[p] = 9.15 + 0.13 * k
    bushes = []
    for k, (c, r) in enumerate(order):
        b, fruits = M._bush((cols[c], rows[r], 0.2), fruit_cols[(c + r) % 5])
        tp = sprout_t[(c, r)]
        tg = 11.0 + 0.05 * k
        L.key(b, 0.0, scale=0.0001)
        L.key(b, tp - 0.04, scale=0.0001)
        L.key(b, tp + 0.15, scale=0.5)
        L.key(b, tp + 0.3, scale=0.4)
        L.key(b, tg, scale=0.4)
        L.key(b, tg + 0.7, scale=1.08)
        L.key(b, tg + 0.85, scale=1.0)
        for j, f in enumerate(fruits):
            L.key(f, 0.0, scale=0.0001)
            L.pop(f, tg + 0.6 + 0.06 * j, 0.22, 1.0)
        bushes.append((b, fruits, cols[c], rows[r], k))
        if k >= 2 and k % 3 == 0:
            H.sfx(tp, 'pop', vol=0.25)
    # the seed for plot A falls from the sky
    seed = L.empty((0, rows[0], 3.0), name='Seed')
    L.sphere(1, (0, 0, 0), L.toon('#f2c46d', 0.5), seed, seg=12, scale=(0.2, 0.2, 0.27))
    L.bake(seed, lambda t: {'loc': (0, rows[0], max(0.3, 3.0 - 14 * max(0, t - 6.45) ** 2))}, 6.4, 6.9)
    L.key(seed, 0.0, scale=0.0001)
    L.pop(seed, 6.45, 0.08, 1.0, out=6.68, out_dur=0.06)
    M._burst(6.72, (0, rows[0] - 0.6, 0.5), n=8, r=1.1, size=0.2, colors=('#b2f2bb', '#ffd43b'))
    M._burst(8.42, (2.6, rows[0] - 0.6, 0.5), n=8, r=1.1, size=0.2, colors=('#b2f2bb', '#ffd43b'))
    label3d('3 × 4 = 12', (2.6, rows[0], 1.7), 8.1, 9.2, plate='#fff3bf', size=0.42)
    for k, q in enumerate(['9 × 9 = 81', '6 × 7 = 42', '8 × 8 = 64', '5 × 12 = 60', '7 × 9 = 63']):
        c, r = order[3 + k * 2]
        tl = sprout_t[(c, r)] - 0.05
        label3d(q, (cols[c], rows[r], 2.0), tl, tl + 1.4, plate='#fff3bf', size=0.42)
    # harvest: fruit flies into the basket
    for b, fruits, x, y, k in bushes:
        for j, f in enumerate(fruits):
            t0 = 12.4 + 0.06 * k + 0.03 * j
            L.key(f, t0 - 0.02, scale=1.0)
            L.key(f, t0, scale=0.0001)
            if j < 2:
                fly = L.empty((x, y - 0.4, 1.0), name='Fly')
                L.sphere(0.16, (0, 0, 0), L.mat(fruit_cols[k % 5], rough=0.3), fly, seg=12)
                sx, sy = x + f.location.x, y - 0.4

                def arc(t, t0=t0, sx=sx, sy=sy):
                    u = H.span(t, t0, t0 + 0.6)
                    return {'loc': (sx + (B[0] - sx) * u, sy + (B[1] - sy) * u, 1.0 + 3.2 * math.sin(PI * u))}
                L.bake(fly, arc, t0, t0 + 0.6, step=2)
                L.key(fly, 0.0, scale=0.0001)
                L.pop(fly, t0, 0.08, 1.0, out=t0 + 0.55, out_dur=0.06)
    # selling: coins burst out of the basket
    for i in range(14):
        a = 2 * PI * i / 14
        cn = L.coin((B[0], B[1], 1.6), 0.28)
        t0 = 13.65 + 0.03 * i
        L.bake(cn, lambda t, a=a, t0=t0: {'loc': (B[0] + 2.4 * H.span(t, t0, t0 + 0.7) * math.cos(a),
                                                  B[1] + 1.2 * H.span(t, t0, t0 + 0.7) * math.sin(a),
                                                  1.6 + 3.0 * math.sin(PI * H.span(t, t0, t0 + 0.8, False)))},
               t0, t0 + 0.8, step=2)
        L.key(cn, 0.0, scale=0.0001)
        L.pop(cn, t0, 0.1, 1.0, out=t0 + 0.7, out_dur=0.15)
        L.spin(cn, 0.3, axis=2, base=i)

    # ---- the rainbow skin rolls down the snake from head to tail
    T_SKIN = 14.85
    set_col(head_mat, T_SKIN - 0.02, '#4ea83a')
    set_col(head_mat, T_SKIN + 0.06, hsv_hex(0.0, 0.7))
    for i, m in enumerate(bead_mats):
        ts = T_SKIN + 0.04 * (i + 1)
        set_col(m, ts - 0.06, ('#4ea83a', '#3d9130')[(i + 1) % 2])
        set_col(m, ts + 0.04, hsv_hex((i + 1) / 15.0, 0.72))
    sparkle_ring(tuple(head_pos(T_SKIN) + V3((0, -0.3, 1.0))), T_SKIN, n=12, r=2.0, size=0.3)

    # ---- animals arrive
    for kind, start, end_, t0 in (('pig', (11.5, -3.4), (8.0, -3.0), 16.3), ('chick', (-2.5, -3.8), (1.2, -3.2), 16.6),
                                  ('bunny', (10.5, 3.5), (8.8, 1.9), 16.9)):
        an = M._animal(kind, (0, 0, 0))

        def walk(t, start=start, end_=end_, t0=t0):
            u = H.span(t, t0, t0 + 1.2)
            hop = 0.25 * abs(math.sin((t - t0) * 9)) * (1 - H.span(t, t0 + 1.1, t0 + 1.3))
            ang = math.atan2(end_[1] - start[1], end_[0] - start[0]) - PI / 2 + PI
            return {'loc': (start[0] + (end_[0] - start[0]) * u, start[1] + (end_[1] - start[1]) * u, hop),
                    'rot': (0, 0, ang if u < 1 else ang * (1 - H.span(t, t0 + 1.3, t0 + 1.6)))}
        L.bake(an, walk, 0.0, END, rot=True, step=2)
        L.key(an, 0.0, scale=0.0001)
        L.pop(an, t0, 0.3, 1.3)

    # ---- the mythic seeds glow behind the field
    myth = [('#ff4fa3', -6.4), ('#ff7a2b', -3.9), ('#ffd54a', -1.4), ('#b06bff', 1.1), ('#4fe0c0', 3.6)]
    for k, (c, x) in enumerate(myth):
        glow_bush((x, MY, 0.2), c, 19.05 + 0.32 * k)
        H.sfx(19.05 + 0.32 * k, 'sparkle')
    dim_world(sun, [18.45, 19.0, 21.9, 22.3], [1.0, 0.22, 0.22, 1.0])

    # ---- camera
    def shot_a(t):
        k = H.span(t, 0.0, 3.8)
        return ((1.4 - 0.4 * k, -8.6 + 0.6 * k, 2.7), (0.9, 0.6, 0.7))

    def shot_b(t):
        k = H.span(t, 4.9, 6.45)
        return ((-1.6, -7.2 + 0.4 * k, 2.4), (2.0, 0.2, 0.6))

    def shot_c(t):
        k = H.span(t, 6.45, 7.0)
        return ((2.7 - 0.3 * k, -6.0 + 0.3 * k, 2.1), (0.1, -1.3, 0.5))

    def shot_d(t):
        k = H.span(t, 7.0, 9.0)
        return ((4.6 + 0.8 * k, -7.4, 2.8), (1.2 + 1.4 * k, -1.6, 0.5))

    def shot_e(t):
        a = -1.75 + 0.12 * (t - 9.0)
        return ((14.0 * math.cos(a), 1.0 + 14.0 * math.sin(a), 9.0), (0, 1.8, 0))

    def shot_f(t):
        k = H.span(t, 11.0, 12.35, False)
        return ((-8.5 + 2.0 * k, -6.2, 2.3), (0.5, 1.8, 0.9))

    def shot_g(t):
        k = H.span(t, 12.35, 14.85)
        return ((3.0 + 0.6 * k, -8.6 + 0.6 * k, 3.6), (7.4, -0.6, 1.4))

    def shot_i(t):
        p = head_pos(t)
        k = H.span(t, 14.85, 16.3)
        return (tuple(p + V3((2.4 + 0.9 * k, 2.9 - 0.9 * k, 2.3 - 0.2 * k))), tuple(p + V3((-0.3, -1.5, 0.3))))

    def shot_j(t):
        k = H.span(t, 16.3, 18.45)
        return ((1.5 + 0.8 * k, -9.0 - 0.6 * k, 4.4), (6.2, -0.2, 0.6))

    def shot_k(t):
        k = H.span(t, 18.45, 22.0)
        return ((2.4 - 1.4 * k, 0.6 + 1.6 * k, 3.4 - 0.5 * k), (-1.4, MY + 0.4, 1.0))

    def shot_l(t):
        k = H.span(t, 22.0, END)
        return ((3.5 + 2.5 * k, -10.0 - 4.5 * k, 6.0 + 3.0 * k), (0.0, 3.0, 0.4))

    H.shots((0.0, shot_a), (4.9, shot_b), (6.45, shot_c), (7.0, shot_d), (9.0, shot_e), (11.0, shot_f),
            (12.35, shot_g), (14.85, shot_i), (16.3, shot_j), (18.45, shot_k), (22.0, shot_l))

    # ---- the hook: 7 x 8 crashes onto the farm... 54?
    H.slam('7 × 8 = ?', 0.45, 1.3, y=1.3, size=2.7, sound='boom', spoken='Seven times eight?')
    H.punch(0.45, 1.12, 0.3)
    keysA = numpad(3.6, 0.3, 1.2, 2.5, '7 × 8 = ?', [(1.2, ''), (1.5, '5'), (1.8, '54')], 2.1, False)
    h1 = H.hand(scale=0.72, z=HAND_Z)
    L.pop(h1, 1.25, 0.15, 0.72, out=2.4, out_dur=0.12)
    L.key(h1, 1.25, loc=(6.6, -2.8, HAND_Z))
    for tt, kk in ((1.5, '5'), (1.8, '4'), (2.1, 'OK')):
        kx, ky = keysA[kk]
        L.key(h1, tt - 0.1, loc=(kx, ky, HAND_Z))
        L.key(h1, tt + 0.06, loc=(kx, ky, HAND_Z))
        H.tap(h1, tt, kx, ky)
    H.sfx(2.12, 'zap')
    H.shake(2.12, 0.4, 0.02)
    H.overlay(2.16, 3.8)
    H.hush(2.16, 3.8, drop=False)
    H.sfx(2.3, 'sad')
    H.slam('NOT QUITE!', 2.52, 3.78, y=0.5, size=2.4, sound='hit', spoken='Not quite!')
    H.card('TRY AGAIN!', 3.8, 4.9, sound='drop', spoken='Try again!', sub='7 × 8 = ?')

    # ---- 56! a seed is planted
    keysB = numpad(3.6, 0.3, 4.9, 6.45, '7 × 8 = ?', [(4.9, ''), (5.3, '5'), (5.6, '56')], 5.95, True)
    h2 = H.hand(scale=0.72, z=HAND_Z)
    L.pop(h2, 4.95, 0.15, 0.72, out=6.35, out_dur=0.12)
    L.key(h2, 4.95, loc=(6.6, -2.8, HAND_Z))
    for tt, kk in ((5.3, '5'), (5.6, '6'), (5.95, 'OK')):
        kx, ky = keysB[kk]
        L.key(h2, tt - 0.12, loc=(kx, ky, HAND_Z))
        L.key(h2, tt + 0.06, loc=(kx, ky, HAND_Z))
        H.tap(h2, tt, kx, ky)
    L.key(h2, 6.3, loc=(6.0, -2.4, HAND_Z))
    H.sfx(5.97, 'levelup')
    L.Ctx.voice.append((6.0, 'Fifty six!'))
    H.sfx(6.45, 'whoosh', dur=0.3)
    H.slam('PLANTED!', 6.78, 7.75, y=2.3, size=2.2, sound='hit', hit=False)
    H.sfx(6.75, 'pop')

    # ---- slither (the joystick) to the next plot, answer, plant
    joy = hud(-5.3, -0.7, 0.8, 'Joystick')
    L.torus(1.05, 0.09, (0, 0, 0), L.toon('#ffffff', 0.9), parent=joy)
    L.cyl(1.0, 0.05, (0, 0, -0.05), L.toon('#2b2140', 1.0), parent=joy)
    knob = L.empty((0, 0, 0.1), joy, name='Knob')
    L.cyl(0.5, 0.12, (0, 0, 0), L.toon('#8ce99a', 0.8), parent=knob)
    L.cyl(0.58, 0.08, (0.04, -0.06, -0.05), L.toon(L.INK, 1.0), parent=knob)
    L.hud_obj(joy)
    L.pop(joy, 7.0, 0.25, 1.0, out=8.2, out_dur=0.2)
    L.key(knob, 7.25, loc=(0, 0, 0.1))
    L.key(knob, 7.45, loc=(0.6, 0.15, 0.1))
    L.key(knob, 7.85, loc=(0.6, 0.15, 0.1))
    L.key(knob, 8.0, loc=(0, 0, 0.1))
    h3 = H.hand(scale=0.7)
    L.pop(h3, 7.05, 0.2, 0.7, out=8.1, out_dur=0.12)
    L.key(h3, 7.05, loc=(-4.0, -2.0, 1.2))
    L.key(h3, 7.25, loc=(-5.3, -0.7, 1.2))
    L.key(h3, 7.45, loc=(-4.7, -0.55, 1.2))
    L.key(h3, 7.85, loc=(-4.7, -0.55, 1.2))
    L.key(h3, 8.0, loc=(-5.3, -0.7, 1.2))
    H.tap(h3, 7.25, -5.3, -0.7, hold=0.7, ring=False)
    L.caption('Every right answer plants a seed!', 8.15, 10.2, spoken='Every right answer plants a seed!', size=1.1)

    # ---- the field fills up, grows, is harvested and sold
    H.counter('STARS %d', lambda t: 6 + 3 * sum(1 for p in order[2:] if t >= sprout_t[p]), 9.1, 13.45,
              x=-5.3, y=3.6, size=0.75, width=4.6, sound=None)
    H.slam('GROW!', 11.0, 12.2, y=2.3, size=2.6, sound='boom', spoken='Grow!')
    H.sfx(11.1, 'riser', dur=0.9)
    H.slam('HARVEST!', 12.35, 13.5, y=2.3, size=2.4, sound='hit', spoken='Harvest!')
    for i in range(8):
        H.sfx(12.45 + 0.11 * i, 'pop', vol=0.2)
    H.slam('SELL IT ALL!', 13.62, 14.75, y=2.3, size=2.3, sound='hit', spoken='Sell it all!')
    for i in range(6):
        H.sfx(13.65 + 0.08 * i, 'coin', vol=0.12)

    def dollars(t):
        v = 1000.0 * H.span(t, 13.65, 14.8, False)
        return '%s.00' % commas(v)
    H.counter('$%s', dollars, 13.55, 17.0, x=-5.3, y=3.6, size=0.8, width=4.6)
    H.flash(T_SKIN, '#fff6a8')
    H.sfx(T_SKIN, 'levelup')
    H.sfx(T_SKIN + 0.1, 'sparkle')
    H.slam('RAINBOW\nSNAKE!', T_SKIN + 0.12, 16.25, y=1.6, size=2.2, sound='boom', spoken='A rainbow snake!')
    L.caption('Buy animals for your farm!', 16.45, 18.4, spoken='Buy animals for your farm!')

    # ---- the cliffhanger: something glows behind the field
    H.hush(18.45, 22.0, drop=True)
    L.caption("Wait... what's glowing?", 18.7, 20.3, spoken="Wait. What's glowing?")
    H.sfx(20.6, 'riser', dur=1.4)
    H.slam('MYTHIC FRUITS?!', 20.45, 21.95, y=2.9, size=2.0, sound='scratch', hit=False, spoken='Mythic fruits?!')

    # ---- the challenge
    H.slam('CAN YOU MASTER\nALL 12 TABLES?', 22.05, END - 0.15, y=-2.2, size=1.6, sound=None,
           spoken='Can YOU master all twelve tables?')
    h4 = H.hand(scale=0.75)
    L.pop(h4, 22.9, 0.25, 0.75, out=END - 0.2, out_dur=0.15)
    for tt, x, y in ((22.9, 3.8, 2.6), (23.4, 1.6, 2.2), (24.6, 1.6, 2.2)):
        L.key(h4, tt, loc=(x, y, 1.2))
    H.tap(h4, 23.55, 1.6, 2.2)
    H.tap(h4, 24.35, 1.6, 2.2)


# ------------------------------------------------------------------ 3x3 Garden 3D
# Story: up in the sky, one fruit costs a googol googol (a 1 and 200 zeros!) -
# you have 10 coins - start small: tap to plant a carrot, water it, harvest -
# thousands, millions, decillions, vigintillions as the farm and the realms
# grow (Magic Tree, Dragon Cave, Candy Kingdom, Planet Orchard) - search for
# anything: the Googol Fruit at the Cloud Castle, A GOOGOL! - the music stops,
# the view tips up: fifteen sky realms - can YOU reach the top of the sky?

G_UNITS = [(1e99, 'Dtg'), (1e96, 'Utg'), (1e93, 'Tg'), (1e90, 'Nv'), (1e87, 'Ov'), (1e84, 'Spv'), (1e81, 'Sv'),
           (1e78, 'Qiv'), (1e75, 'Qav'), (1e72, 'Tv'), (1e69, 'Dv'), (1e66, 'Uv'), (1e63, 'V'), (1e60, 'Nd'),
           (1e57, 'Od'), (1e54, 'Spd'), (1e51, 'Sd'), (1e48, 'Qid'), (1e45, 'Qad'), (1e42, 'Td'), (1e39, 'Dd'),
           (1e36, 'Ud'), (1e33, 'D'), (1e30, 'N'), (1e27, 'O'), (1e24, 'Se'), (1e21, 'S'), (1e18, 'Qu'),
           (1e15, 'Q'), (1e12, 'T'), (1e9, 'B'), (1e6, 'M'), (1e3, 'K')]


def fmt_coins(n):
    """The game's short-scale coin figures: 940, 1.5K, 2.4M, 19D, 5V, 1 googol."""
    def trim(v):
        s = '%.2f' % v if v < 10 else ('%.1f' % v if v < 100 else '%d' % v)
        return s.rstrip('0').rstrip('.') if '.' in s else s
    if n >= 1e100 * 0.9995:
        return trim(n / 1e100) + ' googol'
    for u, name in G_UNITS:
        if n >= u * 0.9995:
            return trim(n / u) + name
    return '%d' % n


def _semi(r, m, parent, loc=(0, 0, 0), seg=16, rot=(PI / 2, 0, 0)):
    """A flat half disc (the top half), standing up facing -Y."""
    verts = [(0, 0, 0)] + [(r * math.cos(PI * i / seg), r * math.sin(PI * i / seg), 0) for i in range(seg + 1)]
    faces = [(0, i, i + 1) for i in range(1, seg + 1)]
    return L.mesh_from(verts, faces, loc, m, rot=rot, parent=parent, name='Semi')


def _arc_tube(center, R, a0, a1, r, m, parent=None, n=24, axis='xz'):
    pts = []
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n
        if axis == 'xz':
            pts.append((center[0] + R * math.cos(a), center[1], center[2] + R * math.sin(a)))
        else:
            pts.append((center[0] + R * math.cos(a), center[1] + R * math.sin(a), center[2]))
    return L.tube(pts, r, m, parent)


RAINBOW = ['#ff4f4f', '#ff9a2e', '#ffe14a', '#6fd16f', '#4f8fff', '#a77bff']


def _crop_any(kind, loc, parent=None):
    if kind == 'melon':
        root = L.empty(loc, parent, name='Melon')
        L.sphere(1, (0, 0, 0.3), L.mat('#2f9e44', rough=0.4), root, seg=18, scale=(0.42, 0.34, 0.3))
        for i in range(4):
            s = L.sphere(1, (0, 0, 0.3), L.mat('#8ce99a', rough=0.4), root, seg=18, scale=(0.43, 0.06, 0.31))
            s.rotation_euler = (0, 0, i * PI / 4)
        return root
    if kind in ('moonbloom', 'glowcap', 'crystal'):
        root = L.empty(loc, parent, name='Rare')
        if kind == 'glowcap':
            L.cyl(0.08, 0.5, (0, 0, 0.25), L.mat('#fff4e6'), parent=root, seg=8)
            L.sphere(1, (0, 0, 0.55), L.glow('#63e6be', 2.5), root, seg=14, scale=(0.36, 0.36, 0.22))
        elif kind == 'crystal':
            for a in range(3):
                c = L.cone(0.16, 0.8, (0.15 * math.cos(a * 2.1), 0.15 * math.sin(a * 2.1), 0.4), L.glow('#99e9f2', 2.2),
                           parent=root, seg=6)
                c.rotation_euler = (0.25 * math.cos(a * 2.1), 0.25 * math.sin(a * 2.1), 0)
        else:
            L.cyl(0.04, 0.8, (0, 0, 0.4), L.mat('#40c057'), parent=root, seg=6)
            for a in range(6):
                L.sphere(1, (0.2 * math.cos(a * PI / 3), 0.2 * math.sin(a * PI / 3), 0.85), L.glow('#d0bfff', 2.5),
                         root, seg=10, scale=(0.16, 0.16, 0.07))
            L.sphere(0.1, (0, 0, 0.87), L.glow('#fff3bf', 3), root, seg=10)
        return root
    return M._crop(kind, loc, parent)


def _crown(parent, loc, s=1.0):
    c = L.empty(loc, parent, name='Crown')
    gold = L.mat('#ffd43b', rough=0.25, metal=0.6, emit=0.3)
    L.cyl(0.45 * s, 0.25 * s, (0, 0, 0.12 * s), gold, parent=c, seg=16)
    for j in range(5):
        a = j * 2 * PI / 5
        L.cone(0.12 * s, 0.35 * s, (0.4 * s * math.cos(a), 0.4 * s * math.sin(a), 0.4 * s), gold, parent=c, seg=6)
        L.sphere(0.06 * s, (0.4 * s * math.cos(a), 0.4 * s * math.sin(a), 0.6 * s), L.glow('#ff4d6d', 2), c, seg=8)
    return c


def _cloud_puff(parent, loc, s=1.0, n=7, seed=1):
    rnd = random.Random(seed)
    m = L.mat('#ffffff', rough=0.9, emit=0.08)
    for i in range(n):
        a = 2 * PI * i / n
        L.sphere(1, (loc[0] + 0.9 * s * math.cos(a), loc[1] + 0.6 * s * math.sin(a), loc[2] + rnd.uniform(-0.1, 0.2) * s),
                 m, parent, seg=12, scale=(0.75 * s, 0.7 * s, 0.5 * s))
    L.sphere(1, loc, m, parent, seg=14, scale=(1.0 * s, 0.9 * s, 0.6 * s))


def _magic_tree(loc):
    root = L.empty(loc, name='MagicTree')
    L.cyl(0.45, 3.0, (0, 0, 1.5), L.mat('#6b4c8a', rough=0.8), parent=root, seg=10)
    for x, y, z, r, c in [(0, 0, 3.8, 2.0, '#c77dff'), (1.3, 0.3, 3.2, 1.3, '#f783ac'), (-1.3, -0.2, 3.3, 1.3, '#9775fa'),
                          (0.3, -0.4, 5.0, 1.3, '#e599f7')]:
        L.sphere(r, (x, y, z), L.mat(c, rough=0.6, emit=0.6), root, seg=16)
    sp = L.empty((0, 0, 4.0), root)
    for i in range(8):
        a = 2 * PI * i / 8
        L.star_mesh(loc=(2.6 * math.cos(a), 2.6 * math.sin(a), 0.6 * math.sin(2 * a)), m=L.glow('#fff3bf', 3),
                    parent=sp, scale=0.2)
    L.spin(sp, 0.03, axis=2)
    return root


def _dragon_cave(loc):
    root = L.empty(loc, name='DragonCave')
    rock = L.mat('#5c5750', rough=0.95)
    for x, y, z, r in [(0, 1.2, 1.9, 3.0), (-2.4, 0.3, 1.4, 2.0), (2.5, 0.4, 1.5, 2.1), (-1.3, 1.6, 3.0, 1.7),
                       (1.4, 1.5, 3.1, 1.6), (0, 2.0, 3.9, 1.4)]:
        o = L.sphere(r, (x, y, z), rock, root, seg=6)
        o.rotation_euler = (x * 0.7, y, z * 0.3)
    _semi(1.45, L.mat('#140a06', rough=1), root, (0, -1.55, 0.02))
    fire = _semi(1.1, L.glow('#ff6a2b', 3.5), root, (0, -1.58, 0.02))
    L.drive(fire, 'scale', 0, '1+0.06*sin(frame*0.7)')
    rnd = random.Random(4)
    for i in range(16):
        L.coin((rnd.uniform(-1.6, 1.6), -1.9 - rnd.uniform(0, 1.6), 0.06 + 0.04 * (i % 3)), 0.22, root, rot=(0, 0, 0))
    for i in range(5):
        L.cone(0.16, 0.36, (rnd.uniform(-1.4, 1.4), -2.2 - rnd.uniform(0, 1.0), 0.18),
               L.glow(rnd.choice(['#ff6b6b', '#74c0fc', '#69db7c', '#e599f7']), 2.0), parent=root, seg=6)
    return root


def _candy_kingdom(loc):
    root = L.empty(loc, name='CandyKingdom')
    L.box((2.8, 2.4, 1.9), (0, 0, 0.95), L.mat('#b5651d', rough=0.7), bevel=0.1, parent=root)
    for sx in (-1, 1):
        r = L.box((1.75, 2.8, 0.22), (sx * 0.72, 0, 2.45), L.mat('#ff8fc8', rough=0.5), bevel=0.06, parent=root)
        r.rotation_euler = (0, sx * 0.62, 0)
        ic = L.box((0.16, 2.84, 0.32), (sx * 1.45, 0, 1.96), L.mat('#ffffff', rough=0.4), bevel=0.06, parent=root)
        ic.rotation_euler = (0, sx * 0.62, 0)
    for i in range(7):
        L.sphere(0.16, (0, -1.2 + 0.4 * i, 3.05), L.mat(['#ff6b6b', '#ffd43b', '#69db7c', '#74c0fc'][i % 4], rough=0.3),
                 root, seg=10)
    L.box((0.7, 0.1, 1.1), (0, -1.22, 0.55), L.mat('#ff8fc8', rough=0.5), bevel=0.12, parent=root)
    for sx in (-0.9, 0.9):
        L.box((0.5, 0.1, 0.5), (sx, -1.22, 1.15), L.mat('#fff3bf', emit=0.4), bevel=0.08, parent=root)
    for sx in (-1, 1):
        lp = L.empty((sx * 3.1, -0.3, 0), root, name='Lollipop')
        L.cyl(0.09, 3.6, (0, 0, 1.8), L.mat('#ffffff', rough=0.4), parent=lp, seg=8)
        disc = L.empty((0, 0, 3.9), lp, rot=(PI / 2, 0, 0))
        for k, rr in enumerate((1.25, 1.0, 0.75, 0.5, 0.25)):
            L.cyl(rr, 0.22 + 0.01 * k, (0, 0, 0), L.mat(['#ff4d6d', '#ffffff', '#ffd43b', '#ffffff', '#ff4d6d'][k] if sx < 0
                                                         else ['#845ef7', '#ffffff', '#63e6be', '#ffffff', '#845ef7'][k],
                                                         rough=0.3), parent=disc, seg=28)
        L.spin(disc, 0.05 * sx, axis=1)
    rnd = random.Random(9)
    for i in range(7):
        L.sphere(1, (rnd.uniform(-4, 4), rnd.uniform(-4.5, -2.2), 0), L.mat(rnd.choice(['#ff8787', '#ffd43b', '#69db7c',
                                                                                         '#74c0fc', '#e599f7']), rough=0.3),
                 root, seg=14, scale=(0.4, 0.4, 0.35))
    return root


def _planet_orchard(loc):
    root = L.empty(loc, name='PlanetOrchard')
    L.cyl(3.0, 0.4, (0, 0, 0.2), L.mat('#a8a29e', rough=0.9), parent=root, seg=24)
    L.cyl(2.4, 0.3, (0, 0, 0.55), L.mat('#ced4da', rough=0.9), parent=root, seg=24)
    pl = L.empty((0, 0, 4.4), root, name='Planet')
    L.sphere(1.5, (0, 0, 0), L.mat('#7a9dff', rough=0.5, emit=0.3), pl, seg=24)
    L.sphere(1.52, (0, 0, 0), L.mat('#b197fc', rough=0.5, emit=0.3), pl, seg=24, scale=(1.52, 1.52, 0.35))
    rg = L.torus(2.5, 0.16, (0, 0, 0), L.mat('#ffd8a8', rough=0.4, emit=0.4), (0.45, 0.25, 0), pl)
    rg.scale = (2.5, 2.5, 0.3 * 2.5)
    moons = L.empty((0, 0, 0), pl, rot=(0.3, 0, 0), name='Moons')
    for i, c in enumerate(('#f1f3f5', '#ffe066', '#ffc9c9')):
        a = 2 * PI * i / 3
        L.sphere(0.3, (3.3 * math.cos(a), 3.3 * math.sin(a), 0), L.mat(c, rough=0.6, emit=0.3), moons, seg=14)
    L.spin(moons, 0.04, axis=2)
    for sx in (-1, 1):
        tr = L.empty((sx * 1.6, -0.6, 0.7), root)
        L.cyl(0.1, 1.0, (0, 0, 0.5), L.mat('#8a5a3b'), parent=tr, seg=8)
        L.sphere(0.6, (0, 0, 1.3), L.mat('#51cf66', rough=0.7), tr, seg=14)
        for j in range(4):
            a = j * PI / 2 + 0.4
            f = L.empty((0.5 * math.cos(a), 0.5 * math.sin(a) - 0.1, 1.2), tr)
            L.sphere(0.14, (0, 0, 0), L.glow(['#ffd43b', '#74c0fc', '#ff8787', '#b197fc'][j], 2.0), f, seg=10)
            L.torus(0.22, 0.03, (0, 0, 0), L.glow('#ffffff', 1.5), (0.4, 0, 0), f)
    return root


def _cloud_castle(loc):
    root = L.empty(loc, name='CloudCastle')
    _cloud_puff(root, (0, 0, 0), 3.2, n=9, seed=3)
    stone, roof = L.mat('#f8f9fa', rough=0.6), L.mat('#748ffc', rough=0.5)
    L.box((2.6, 2.6, 2.8), (0, 0.4, 2.6), stone, bevel=0.08, parent=root)
    for sx in (-1, 1):
        for sy in (-1, 1):
            L.cyl(0.6, 3.6, (sx * 1.5, 0.4 + sy * 1.5, 3.0), stone, parent=root, seg=16)
            L.cone(0.78, 1.5, (sx * 1.5, 0.4 + sy * 1.5, 5.55), roof, parent=root, seg=16)
            L.box((0.04, 0.5, 0.3), (sx * 1.5 + 0.25, 0.4 + sy * 1.5, 6.55), L.mat('#ff6b6b'), bevel=0.02, parent=root)
    for x, z in [(-0.5, 2.6), (0.5, 2.6), (0, 3.4)]:
        L.box((0.35, 0.06, 0.5), (x, -0.93, z), L.glow('#ffe066', 1.8), bevel=0.05, parent=root)
    return root


def _sky_island(loc, grass, rock, s=1.6):
    root = L.empty(loc, scale=s, name='SkyIsland')
    L.cyl(2.5, 0.45, (0, 0, -0.22), L.mat(grass, rough=0.8), parent=root, seg=16)
    L.cone(2.25, 3.25, (0, 0, -0.45 - 1.62), L.mat(rock, rough=0.9), rot=(PI, 0, 0), parent=root, seg=12)
    for i in range(3):
        a = i * 2.1 + 0.4
        L.sphere(0.4, (1.4 * math.cos(a), 1.4 * math.sin(a), -0.9 - 0.3 * i), L.mat(rock, rough=0.9), root, seg=6)
    return root


def _landmark(k, root):
    """A small take on each sky realm's landmark, in order up the spiral."""
    g = lambda c, s=2.0: L.glow(c, s)
    m = lambda c: L.mat(c, rough=0.5)
    if k == 0:      # Balloon Isle: a cottage carried up by balloons
        L.box((1.3, 1.1, 1.0), (0, 0, 0.5), m('#fff0d8'), parent=root)
        L.cone(1.1, 0.8, (0, 0, 1.4), m('#e8433a'), parent=root, seg=4)
        for i, c in enumerate(['#ff4f6a', '#ffd93d', '#4fd8ff', '#b06cff', '#7ed957', '#ff9a2e']):
            a = i * 2.4
            p = (0.6 * math.cos(a) * (i % 3) / 2, 0.6 * math.sin(a) * (i % 3) / 2, 3.6 + 0.4 * (i % 3))
            L.sphere(1, p, m(c), root, seg=12, scale=(0.42, 0.42, 0.5))
            L.tube([(0, 0, 1.7), (p[0], p[1], p[2] - 0.5)], 0.015, m('#ffffff'), root)
    elif k == 1:    # Kite Meadow
        L.cone(1.8, 1.3, (0, 0, 0.65), m('#6fc24a'), parent=root, seg=12)
        for c, a, h in (('#ff4f6a', 0.3, 3.2), ('#ffd93d', 2.4, 2.6), ('#4fd8ff', 4.4, 3.8)):
            p = (2.3 * math.cos(a), 2.3 * math.sin(a), h)
            L.box((0.7, 0.06, 0.9), p, m(c), bevel=0.02, rot=(0, 0.78, a), parent=root)
            L.tube([(0, 0, 1.3), p], 0.015, m('#ffffff'), root)
    elif k == 2:    # Butterfly Gardens
        for x, c in ((-0.9, '#ff8fd0'), (0.4, '#ffd43b'), (1.2, '#b197fc')):
            L.tube([(x, 0, 0), (x, 0, 2.2)], 0.07, m('#40c057'), root)
            for a in range(5):
                L.sphere(1, (x + 0.45 * math.cos(a * 1.26), 0.45 * math.sin(a * 1.26), 2.3), m(c), root, seg=10,
                         scale=(0.35, 0.35, 0.1))
        for i in range(3):
            L.box((0.5, 0.04, 0.35), (-0.5 + i, -1.2, 3.0 + 0.3 * i), m('#4dabf7'), bevel=0.02, rot=(0, 0, 0.3), parent=root)
    elif k == 3:    # Bubble Isle
        L.sphere(2.6, (0, 0, 0.6), L.mat('#a5d8ff', rough=0.05, alpha=0.25, emit=0.2), root, seg=24)
        L.cyl(0.05, 1.2, (0.5, -0.5, 0.6), m('#ff8fd0'), parent=root, seg=6)
        L.torus(0.3, 0.05, (0.5, -0.5, 1.3), m('#ff8fd0'), (PI / 2, 0, 0), root)
    elif k == 4:    # Rainbow Falls
        for i, c in enumerate(RAINBOW):
            _arc_tube((0, 0.2, 0), 2.3 - i * 0.17, 0, PI, 0.08, g(c, 1.6), root)
            L.box((0.17, 0.08, 4.0), (-0.45 + i * 0.18, -2.45, -2.0), g(c, 1.4), bevel=0, parent=root)
    elif k == 5:    # Sky Carnival: a carousel
        L.cyl(1.6, 0.25, (0, 0, 0.12), m('#ffe066'), parent=root, seg=20)
        L.cyl(0.35, 2.4, (0, 0, 1.4), m('#ff6b6b'), parent=root, seg=12)
        L.cone(1.9, 1.0, (0, 0, 2.9), m('#e64980'), parent=root, seg=16)
        for i in range(6):
            a = i * PI / 3
            L.cyl(0.04, 1.9, (1.2 * math.cos(a), 1.2 * math.sin(a), 1.2), m('#ffd43b'), parent=root, seg=6)
            L.box((0.3, 0.6, 0.4), (1.2 * math.cos(a), 1.2 * math.sin(a), 0.9 + 0.3 * (i % 2)), m('#ffffff'),
                  bevel=0.1, rot=(0, 0, a + PI / 2), parent=root)
    elif k == 6:    # Sky Nest
        L.torus(1.2, 0.45, (0, 0, 0.4), m('#8d5a2b'), parent=root)
        for i in range(3):
            L.sphere(1, (0.4 * math.cos(i * 2.1), 0.4 * math.sin(i * 2.1), 0.45), m('#fff4e0'), root, seg=12,
                     scale=(0.3, 0.3, 0.4))
        L.sphere(1, (2.0, -0.5, 3.0), m('#4dabf7'), root, seg=12, scale=(0.5, 0.35, 0.3))
    elif k == 7:    # Snow Cloud: a snowman
        for z, r in ((0.5, 0.6), (1.3, 0.42), (1.9, 0.3)):
            L.sphere(r, (0, 0, z), m('#ffffff'), root, seg=14)
        L.cone(0.07, 0.4, (0, -0.4, 1.9), m('#ff922b'), (PI / 2, 0, 0), root, seg=8)
        for x in (-1.4, 1.5):
            L.cone(0.6, 1.8, (x, 0.6, 0.9), m('#2f9e44'), parent=root, seg=8)
            L.cone(0.35, 0.6, (x, 0.6, 1.6), m('#ffffff'), parent=root, seg=8)
    elif k == 8:    # Thunder Peak
        L.cone(0.9, 1.6, (-0.8, 0.2, 0.8), m('#868e96'), parent=root, seg=6)
        L.cyl(0.05, 2.6, (0.6, 0, 1.3), m('#adb5bd'), parent=root, seg=6)
        for i in range(5):
            L.sphere(1, (-1.0 + 0.5 * i, 0.3, 4.2 + 0.2 * (i % 2)), L.mat('#495057', rough=0.9), root, seg=10,
                     scale=(0.7, 0.6, 0.45))
        L.tube([(0.2, 0.3, 3.9), (0.7, 0.3, 3.4), (0.3, 0.3, 3.2), (0.6, 0.0, 2.6)], 0.07, g('#ffe066', 3), root)
    elif k == 9:    # Sunset Isle
        _semi(1.8, g('#ff922b', 1.6), root, (0.4, 0.6, 0.0))
        L.tube([(-0.9, -0.2, 0), (-1.0, -0.2, 1.5), (-0.7, -0.2, 2.7)], 0.13, m('#8a5a3b'), root)
        for a in range(5):
            L.box((1.1, 0.3, 0.06), (-0.7 + 0.55 * math.cos(a * 1.26), -0.2 + 0.55 * math.sin(a * 1.26), 2.75),
                  m('#2f9e44'), bevel=0.02, rot=(0, -0.3, a * 1.26), parent=root)
    elif k == 10:   # Moon Garden: a crescent with a swing
        _arc_tube((0, 0, 2.4), 1.3, -PI / 2 - 0.9, PI / 2 + 0.2, 0.3, g('#fff3a0', 1.6), root, axis='xz')
        for x in (-0.35, 0.35):
            L.tube([(x, 0, 1.1), (x, 0, 0.4)], 0.015, m('#ffffff'), root)
        L.box((0.9, 0.3, 0.08), (0, 0, 0.4), m('#8a5a3b'), bevel=0.02, parent=root)
        for i in range(4):
            L.sphere(0.1, (-1.5 + i, -1.2, 0.2), g('#ffd43b', 2.5), root, seg=8)
    elif k == 11:   # Star Isle
        L.cyl(0.6, 0.5, (0, 0, 0.25), m('#e8e0ff'), parent=root, seg=8)
        st = L.star_mesh(loc=(0, 0, 2.6), m=g('#ffd13a', 2.0), parent=root, scale=1.3)
        L.spin(st, 0.04, axis=2)
    elif k == 12:   # Comet Harbour: an observatory and a comet
        L.cyl(0.9, 1.0, (0, 0, 0.5), m('#e9ecef'), parent=root, seg=16)
        L.sphere(0.9, (0, 0, 1.0), m('#adb5bd'), root, seg=16, scale=(0.9, 0.9, 0.75))
        L.cyl(0.14, 1.2, (0.5, -0.4, 1.6), m('#495057'), (0.7, 0.4, 0), root, seg=8)
        L.sphere(0.25, (1.8, -0.8, 3.2), g('#99e9f2', 3), root, seg=10)
        L.cone(0.22, 1.6, (2.6, -0.3, 3.6), g('#d0ebff', 1.5), (0, -1.2, 0.5), root, seg=8)
    elif k == 13:   # Aurora Peaks
        for x, h in ((-0.9, 2.0), (0.4, 2.6), (1.3, 1.6)):
            L.cone(0.9, h, (x, 0.3, h / 2), m('#dee2e6'), parent=root, seg=6)
            L.cone(0.4, h * 0.35, (x, 0.3, h * 0.83), m('#ffffff'), parent=root, seg=6)
        for i, c in enumerate(('#69db7c', '#63e6be', '#9775fa')):
            L.tube([(-2.0 + 0.8 * j, 0.8 + 0.2 * i, 3.4 + 0.5 * math.sin(j * 1.3 + i) + 0.35 * i) for j in range(6)],
                   0.08, g(c, 2.0), root)
    else:           # Top of the Sky: a white and gold temple, its gem in a halo
        gold = L.mat('#ffd166', rough=0.3, metal=0.4, emit=0.25)
        L.cyl(2.0, 0.3, (0, 0, 0.15), m('#ffffff'), parent=root, seg=20)
        L.cyl(1.7, 0.3, (0, 0, 0.45), m('#f4f0ff'), parent=root, seg=20)
        for i in range(8):
            a = 2 * PI * i / 8
            L.cyl(0.14, 1.8, (1.3 * math.cos(a), 1.3 * math.sin(a), 1.5), m('#ffffff'), parent=root, seg=8)
        L.cyl(1.6, 0.25, (0, 0, 2.5), gold, parent=root, seg=20)
        L.sphere(1.25, (0, 0, 2.6), gold, root, seg=20, scale=(1.25, 1.25, 1.0))
        L.cone(0.25, 1.6, (0, 0, 4.4), gold, parent=root, seg=8)
        gem = L.empty((0, 0, 6.0), root)
        L.sphere(1, (0, 0, 0), g('#ff9ef0', 2.5), gem, seg=4, scale=(0.4, 0.4, 0.56))
        L.spin(gem, 0.05, axis=2)
        L.torus(0.85, 0.06, (0, 0, 6.0), g('#fff3a0', 2.5), (1.3, 0, 0), root)


SKY_LOOK = [('#8fd14f', '#b08a68'), ('#7ed957', '#9a7a58'), ('#7ed957', '#a08060'), ('#9fe7c9', '#8aa0b8'),
            ('#7ed957', '#9a8a78'), ('#ffe3ec', '#b08a98'), ('#a9d86e', '#8a6a48'), ('#ffffff', '#c8d4e0'),
            ('#868e96', '#5c636a'), ('#ffd8a8', '#b07a58'), ('#3b5bdb', '#4c4f78'), ('#fff3c8', '#b8a8d8'),
            ('#cfd8ff', '#7a82a8'), ('#e7f5ff', '#8ea8c8'), ('#fff6e0', '#d8c8a8')]


@ad('3x3-garden-3d', title='3x3 Garden 3D', url='3x3-garden-3d/', icon='3x3-garden-3d', tint='#e67700',
    tint2='#ffd43b', seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook='Can you grow a googol googol?',
    end_voice="Play Three by three Garden now. It's free!",
    music=dict(bpm=108, root=67, seed=8, lead='bell'),
    poster=21.0)
def garden_story():
    L.sky('#4dabf7', '#e7f5ff')
    L.sun((0.7, 0.2, 0.5), energy=3.8)
    rnd = random.Random(44)
    L.disc(160, (0, 0, 0), L.mat('#74b816', rough=0.95))
    # the 7 x 7 bed: the middle nine are soil, the rest turf with a for-sale peg
    wood = L.mat('#a0703c', rough=0.8)
    E = 5.95
    for sx, sy, w_, d_ in [(0, E, 2 * E + 0.3, 0.3), (0, -E, 2 * E + 0.3, 0.3), (E, 0, 0.3, 2 * E + 0.3),
                           (-E, 0, 0.3, 2 * E + 0.3)]:
        L.box((w_, d_, 0.55), (sx, sy, 0.27), wood, bevel=0.05)
    L.box((2 * E - 0.3, 2 * E - 0.3, 0.4), (0, 0, 0.2), L.mat('#5c3a20', rough=1), bevel=0.02)
    soil_m, turf_m = L.mat('#7a4f2e', rough=1), L.mat('#8bc34a', rough=0.95)
    plots = [(i, j) for j in range(-3, 4) for i in range(-3, 4)]
    T_EXPAND = 8.95
    rank = sorted(plots, key=lambda p: (max(abs(p[0]), abs(p[1])), p))
    for i, j in plots:
        x, y = i * 1.65, j * 1.65
        L.box((1.45, 1.45, 0.1), (x, y, 0.42), soil_m, bevel=0.04)
        if max(abs(i), abs(j)) > 1:
            turf = L.empty((x, y, 0.47), name='Turf')
            L.box((1.45, 1.45, 0.08), (0, 0, 0), turf_m, bevel=0.03, parent=turf)
            L.cyl(0.04, 0.5, (0.4, -0.4, 0.25), L.mat('#ffffff'), parent=turf, seg=6)
            L.box((0.3, 0.04, 0.2), (0.4, -0.42, 0.45), L.mat('#ff6b6b'), bevel=0.02, parent=turf)
            te = T_EXPAND + 0.015 * rank.index((i, j))
            L.key(turf, te, scale=1.0)
            L.key(turf, te + 0.15, scale=0.0001)
    # farmer, trees, flowers, clouds
    fm = M._farmer()
    for o in [fm] + list(fm.children_recursive):
        if o.animation_data:
            o.animation_data_clear()
    fm.location = (-1.2, -7.4, 0)
    fm.rotation_euler = (0, 0, -0.25)
    L.key(fm, 0.0, scale=1.0)
    L.key(fm, 8.75, scale=1.0)
    L.key(fm, 8.8, scale=0.0001)
    L.set_interp(fm, 'CONSTANT', 'scale')
    for x, y in [(-12, 9), (11, 12), (-15, -3), (15, 3), (2, 22), (-8, 18), (18, -10), (-19, 8)]:
        L.tree((x, y, 0), rnd.uniform(2.6, 3.8))
    M._flowers(50, (-14, 14), (-12, -7), seed=4)
    for i in range(6):
        L.cloud((rnd.uniform(-40, 40), rnd.uniform(40, 70), rnd.uniform(9, 16)), rnd.uniform(1.5, 2.6))

    # ---- the carrot: planted, watered, harvested
    car = _crop_any('carrot', (0, 0, 0.47))
    L.key(car, 0.0, scale=0.0001)
    L.key(car, 5.22, scale=0.0001)
    L.key(car, 5.4, scale=0.4)
    L.key(car, 5.55, scale=0.32)
    L.key(car, 6.5, scale=0.4)
    L.key(car, 7.35, scale=1.15)
    L.key(car, 7.5, scale=1.05)
    L.key(car, 7.75, loc=(0, 0, 0.47), scale=1.05)
    L.key(car, 8.05, loc=(0, 0, 2.2))
    L.key(car, 8.15, scale=1.1)
    L.key(car, 8.3, scale=0.0001)
    M._burst(5.25, (0, -0.4, 0.8), n=8, r=1.0, size=0.18, colors=('#b2f2bb', '#ffd43b'))
    label3d('40%', (0, 0.2, 1.5), 5.7, 6.75, plate='#a5d8ff', size=0.32)
    drop = L.empty((0.62, 0.2, 1.5), name='Thirsty')
    L.sphere(0.17, (0, 0, 0), L.mat('#4dabf7', rough=0.2, emit=0.4), drop, seg=12)
    L.cone(0.15, 0.26, (0, 0, 0.17), L.mat('#4dabf7', rough=0.2, emit=0.4), parent=drop, seg=12)
    L.key(drop, 0.0, scale=0.0001)
    L.pop(drop, 5.75, 0.25, 1.0, out=6.4, out_dur=0.15)
    label3d('70%', (0, 0.2, 1.5), 6.8, 7.3, plate='#d0ebff', size=0.32)
    label3d('100%', (0, 0.2, 1.6), 7.35, 7.8, plate='#b2f2bb', size=0.32)
    M._burst(7.38, (0, -0.4, 1.2), n=8, r=1.2, size=0.22, colors=('#fff3bf', '#ffd43b'))
    can = L.empty((0, 0, 0), name='Can')
    canm = L.mat('#4dabf7', rough=0.3, metal=0.3)
    L.cyl(0.38, 0.6, (0, 0, 0), canm, parent=can)
    L.tube([(0.3, 0, 0.0), (0.85, 0, 0.35)], 0.07, canm, can)
    L.torus(0.28, 0.05, (-0.2, 0, 0.32), canm, (PI / 2, 0, 0), can)
    L.bake(can, lambda t: {'loc': (-0.75 + 0.15 * math.sin(t * 3), -0.3, 1.45), 'rot': (0, 0.65, 0)}, 6.3, 7.2, rot=True)
    L.key(can, 0.0, scale=0.0001)
    L.pop(can, 6.38, 0.2, 1.0, out=7.0, out_dur=0.15)
    dm = L.mat('#a5d8ff', rough=0.1, emit=0.4)
    for i in range(14):
        t0 = 6.45 + i * 0.04
        hd = L.empty((0, 0, 0), name='Drop')
        L.sphere(1, (0, 0, 0), dm, hd, seg=8, scale=(0.06, 0.06, 0.1))
        ox = (i % 3 - 1) * 0.12
        L.bake(hd, lambda t, t0=t0, ox=ox: {'loc': (0.1 + ox, -0.3 + ox, max(0.5, 1.2 - 6 * (t - t0) ** 2 - 1.5 * (t - t0)))},
               t0, t0 + 0.5, step=1)
        L.key(hd, 0.0, scale=0.0001)
        L.pop(hd, t0, 0.04, 1.0, out=t0 + 0.42, out_dur=0.05)
    for i in range(6):
        cn = L.coin((0, 0, 1.0), 0.26)
        a = i * PI / 3
        t0 = 7.8 + 0.03 * i
        L.bake(cn, lambda t, a=a, t0=t0: {'loc': (0.9 * H.span(t, t0, t0 + 0.6) * math.cos(a), -0.3,
                                                  1.0 + 1.6 * H.span(t, t0, t0 + 0.6) + 0.5 * math.sin(a))},
               t0, t0 + 0.7, step=2)
        L.key(cn, 0.0, scale=0.0001)
        L.pop(cn, t0, 0.1, 1.0, out=t0 + 0.6, out_dur=0.15)
        L.spin(cn, 0.3, axis=2, base=i)

    # ---- the whole bed fills up (thousands)
    kinds = ['pumpkin', 'sunflower', 'cabbage', 'melon', 'carrot', 'pumpkin', 'cabbage', 'sunflower', 'melon']
    for n_, (i, j) in enumerate(rank):
        if (i, j) == (0, 0):
            continue
        c = _crop_any(kinds[n_ % len(kinds)], (i * 1.65, j * 1.65, 0.47))
        tp = 9.15 + 0.016 * n_
        L.key(c, 0.0, scale=0.0001)
        L.key(c, tp, scale=0.0001)
        L.key(c, tp + 0.18, scale=1.12)
        L.key(c, tp + 0.28, scale=1.0)
    for kind, loc_, t0 in (('bunny', (7.2, -2.0, 0), 9.4), ('chick', (7.0, 1.2, 0), 9.55), ('pig', (-7.3, -1.0, 0), 9.7)):
        an = M._animal(kind, loc_)
        an.rotation_euler = (0, 0, 0.5 if loc_[0] > 0 else -0.5)
        L.key(an, 0.0, scale=0.0001)
        L.pop(an, t0, 0.3, 1.4)

    # ---- the realms: Magic Tree (millions), Dragon Cave (decillions),
    # Candy Kingdom and Planet Orchard (vigintillions), Cloud Castle (a googol)
    MT = (-30.0, 6.0, 0.0)
    _magic_tree(MT)
    for k_, kind in enumerate(['moonbloom', 'glowcap', 'crystal', 'moonbloom', 'glowcap', 'crystal', 'glowcap']):
        c = _crop_any(kind, (MT[0] - 3.0 + k_, MT[1] - 3.4 - 0.5 * (k_ % 2), 0.0))
        L.key(c, 0.0, scale=0.0001)
        L.pop(c, 10.25 + 0.08 * k_, 0.25, 1.6)
    DC = (30.0, 10.0, 0.0)
    _dragon_cave(DC)
    CK = (-30.0, 34.0, 0.0)
    _candy_kingdom(CK)
    PO = (30.0, 36.0, 0.0)
    _planet_orchard(PO)
    CC = (6.0, 30.0, 12.0)
    _cloud_castle(CC)
    for i, c in enumerate(RAINBOW):
        _arc_tube((CC[0] - 2.0, CC[1] + 0.5, 0), 11.0 - i * 0.32, 0.02, PI / 2, 0.17, L.glow(c, 1.3))
    gf = L.empty((CC[0] - 5.0, CC[1] - 1.5, CC[2] + 1.5), name='GoogolFruit')
    _cloud_puff(gf, (0, 0, 0), 0.9, n=6, seed=8)
    L.sphere(0.75, (0, 0, 1.1), L.mat('#ffd43b', rough=0.2, emit=0.35), gf, seg=24)
    _crown(gf, (0, 0, 1.78), 0.9)
    for i, c in enumerate(RAINBOW):
        _arc_tube((0, 0.4, 0.2), 1.9 - i * 0.12, 0, PI, 0.05, L.glow(c, 1.4), gf)
    L.key(gf, 0.0, scale=0.0001)
    L.key(gf, 16.15, scale=0.0001)
    L.key(gf, 16.4, scale=1.25)
    L.key(gf, 16.55, scale=1.0)

    # ---- the fifteen sky realms, spiralling up round the garden
    xs = [-20, 0, 20, -10, 10, -20, 0, 20, -10, 10, -20, 20, -10, 10, 0]
    isles = []
    for k_ in range(15):
        p = (xs[k_], 35.0 + 3.0 * (-1) ** k_, 38.0 + 3.4 * k_)
        isl = _sky_island(p, *SKY_LOOK[k_], s=1.6)
        isl.rotation_euler = (0, 0, math.atan2(-30 - p[1], 0 - p[0]) + PI / 2)
        _landmark(k_, isl)
        isles.append(p)
    TOP = V3(isles[-1])
    # the Googol Googol Fruit, on a little cloud beside the temple
    ggf = L.empty(tuple(TOP + V3((-2.2, -4.6, 1.8))), name='GoogolGoogolFruit')
    _cloud_puff(ggf, (0, 0, 0), 1.0, n=6, seed=2)
    L.sphere(0.85, (0, 0, 1.2), L.mat('#ffc93c', rough=0.15, emit=0.4), ggf, seg=24)
    _crown(ggf, (0, 0, 2.0), 1.0)
    L.torus(1.3, 0.06, (0, 0, 1.2), L.glow('#ffe066', 1.6), (1.2, 0.2, 0), ggf)
    sp = L.empty((0, 0, 1.2), ggf)
    for i in range(6):
        a = 2 * PI * i / 6
        L.star_mesh(loc=(1.6 * math.cos(a), 1.6 * math.sin(a), 0.3 * math.sin(2 * a)), m=L.glow('#fff3bf', 3),
                    parent=sp, scale=0.18)
    L.spin(sp, 0.04, axis=2)

    # ---- camera
    def shot_top(t):
        k = H.span(t, 0.0, 2.6)
        f = TOP + V3((-2.2, -4.6, 3.0))
        return (tuple(f + V3((2.6 - 1.0 * k, -7.5 + 1.2 * k, 0.6 + 0.3 * k))), tuple(f + V3((1.3, 0, 1.4))))

    def shot_farm(t):
        k = H.span(t, 2.6, 3.8)
        return ((1.4, -12.6 + 0.6 * k, 3.4), (-0.6, -4.0, 1.4))

    def shot_plot(t):
        k = H.span(t, 4.9, 8.8)
        return ((1.6 + 0.3 * k, -4.6, 2.6), (0.0, 0.3, 0.8))

    def shot_bed(t):
        a = -1.9 + 0.2 * (t - 8.8)
        return ((15.0 * math.cos(a), 15.0 * math.sin(a), 9.5), (0, 0, 0.3))

    def rel(c, off, look_off=(0, 0, 1.5)):
        return (tuple(V3(c) + V3(off)), tuple(V3(c) + V3(look_off)))

    def shot_tree(t):
        k = H.span(t, 10.15, 11.45)
        return rel(MT, (3.5 - 1.5 * k, -10.0 + 1.0 * k, 2.6), (-0.4, 0, 2.4))

    def shot_cave(t):
        k = H.span(t, 11.45, 12.75)
        return rel(DC, (-4.0 + 1.5 * k, -10.5 + 1.5 * k, 2.4 + 0.4 * k), (0, 0, 1.6))

    def shot_candy(t):
        k = H.span(t, 12.75, 13.6)
        return rel(CK, (3.0 - 1.0 * k, -10.0 + 1.0 * k, 2.8), (0, 0, 2.0))

    def shot_planet(t):
        k = H.span(t, 13.6, 14.45)
        return rel(PO, (-3.5 + 1.0 * k, -12.5 + 1.0 * k, 3.4), (0, 0, 3.4))

    def shot_castle(t):
        k = H.span(t, 14.45, 16.3)
        return ((1.0, 8.0 + 2.0 * k, 9.0), (CC[0] - 1.5, CC[1], CC[2] + 7.0))

    def shot_fruit(t):
        k = H.span(t, 16.3, 18.45)
        f = V3((CC[0] - 5.0, CC[1] - 1.5, CC[2] + 2.6))
        return (tuple(f + V3((2.6 - 0.8 * k, -6.5 + 0.8 * k, 0.6))), tuple(f + V3((0.3, 0, 0.0))))

    def shot_up(t):
        k = H.span(t, 18.6, 20.6)
        return ((0.0, -60.0, 10.0), tuple(H.lerp(V3((CC[0], CC[1], CC[2])), V3((0.0, 35.0, 62.0)), k)))

    def shot_rise(t):
        k = H.span(t, 22.0, END)
        return (tuple(H.lerp(V3((0.0, -60.0, 10.0)), TOP + V3((5.0, -18.0, 3.5)), k)),
                tuple(H.lerp(V3((0.0, 35.0, 62.0)), TOP + V3((-0.8, 0, 3.0)), k)))

    H.shots((0.0, shot_top), (2.6, shot_farm), (4.9, shot_plot), (8.8, shot_bed), (10.15, shot_tree),
            (11.45, shot_cave), (12.75, shot_candy), (13.6, shot_planet), (14.45, shot_castle), (16.3, shot_fruit),
            (18.45, shot_up), (22.0, shot_rise))

    # ---- the hook: a googol googol... you have 10
    H.slam('THIS FRUIT COSTS\n1 GOOGOL GOOGOL!', 0.35, 1.6, y=1.4, size=1.6, sound='boom',
           spoken='This fruit costs a googol googol!')
    strip = hud(0, -1.7, 0.5, 'Zeros')
    hud_plate(strip, 17.5, 1.9, '#2b2140', ink=False)
    zeros = '100 ' + ' '.join(['000'] * 66)
    roll = L.empty((0, 0, 0.1), strip, name='Roll')
    zt = L.text(zeros, 1.25, (0, 0, 0.1), L.toon('#ffd43b', 0.6), 'chewy', extrude=0.1, rot=(0, 0, 0), parent=roll,
                align='LEFT')
    zw = L.local_width(zt)
    L.hud_obj(strip)
    L.key(roll, 1.55, loc=(7.6, 0, 0.1))
    L.key(roll, 2.6, loc=(7.6 - min(zw, 90.0), 0, 0.1))
    L.set_interp(roll, 'LINEAR', 'location')
    L.pop(strip, 1.5, 0.15, 1.0, out=2.5, out_dur=0.1)
    tag = hud(0, -3.3, 0.55, 'ZeroTag')
    hud_txt(tag, "That's 200 zeros!", 0.9, (0, 0, 0.1), color='#ffffff')
    L.hud_obj(tag)
    L.pop(tag, 1.65, 0.2, 1.0, out=2.45, out_dur=0.12)
    H.sfx(1.55, 'riser', dur=1.0)
    for i in range(12):
        H.sfx(1.6 + 0.08 * i, 'tick', vol=0.15)
    H.sfx(2.65, 'scratch')
    H.sfx(2.75, 'sad')
    H.slam('YOU HAVE...\n10 COINS.', 2.68, 3.78, y=1.6, size=1.9, sound='thud', hit=False, spoken='You have ten.')
    H.card('START SMALL!', 3.8, 4.9, sound='drop', spoken='Start small!', sub='Plant a carrot!')

    # ---- tap to plant, water, harvest
    h1 = H.hand(scale=0.72)
    L.pop(h1, 4.95, 0.2, 0.72, out=8.0, out_dur=0.15)
    TX, TY = 0.3, -0.2
    L.key(h1, 4.95, loc=(3.5, -1.0, 1.2))
    for tt in (5.2, 6.35, 7.7):
        L.key(h1, tt - 0.25, loc=(TX + 0.3, TY + 0.2, 1.2))
        L.key(h1, tt, loc=(TX, TY, 1.2))
        L.key(h1, tt + 0.3, loc=(TX + 0.5, TY + 0.3, 1.2))
        H.tap(h1, tt, TX, TY)
    H.sfx(5.22, 'pop')
    H.sfx(6.4, 'splash')
    H.slam('x2 SPEED!', 6.45, 7.3, x=4.2, y=1.6, size=1.6, sound='hit', hit=False, tilt=0.1)
    H.sfx(7.38, 'sparkle')
    H.sfx(7.75, 'coin')
    H.slam('+20!', 7.8, 8.75, x=-4.2, y=1.6, size=2.0, sound='coin', hit=False, tilt=-0.1)
    L.caption('Tap to plant, water and harvest!', 5.0, 7.5, spoken='Tap to plant, water, and harvest!', y=-3.2,
              size=1.05)

    # ---- the numbers climb
    knots = [(2.6, 1.0), (7.78, 1.0), (7.9, math.log10(30)), (8.85, math.log10(30)), (9.4, 3.3), (10.15, 4.6),
             (10.6, 6.3), (11.45, 8.2), (11.9, 33.3), (12.75, 35.2), (13.2, 63.3), (14.3, 90.5), (14.5, 100.0)]

    def coins(t):
        if t <= knots[0][0]:
            return 10.0
        for (a, la), (b, lb) in zip(knots, knots[1:]):
            if t <= b:
                return 10 ** (la + (lb - la) * (t - a) / (b - a))
        return 10 ** knots[-1][1]
    H.counter('COINS %s', lambda t: fmt_coins(min(coins(t), 1e100)), 2.65, 16.1, x=-5.0, y=3.6, size=0.75, width=5.6,
              sound=None)
    for t0, word, spoken in ((8.85, 'THOUSANDS!', 'Thousands!'), (10.15, 'MILLIONS!', 'Millions!'),
                             (11.45, 'DECILLIONS!', 'Decillions!'), (12.75, 'VIGINTILLIONS!', 'Vigintillions!')):
        H.slam(word, t0 + 0.05, t0 + 1.25 if t0 < 12 else 14.35, y=1.4, size=2.2, sound='boom', spoken=spoken)
        H.flash(t0, '#fff6a8')
    for i in range(30):
        H.sfx(8.9 + 0.18 * i, 'coin', vol=0.06)

    # ---- search for anything: the Googol Fruit
    sb = hud(0, 2.3, 0.8, 'Search')
    hud_plate(sb, 10.4, 1.15, '#ffffff')
    mg = L.empty((-4.6, 0.02, 0.1), sb)
    L.torus(0.22, 0.06, (0, 0.06, 0), L.toon('#495057', 1.0), parent=mg)
    L.box((0.1, 0.3, 0.06), (0.2, -0.2, 0), L.toon('#495057', 1.0), bevel=0, rot=(0, 0, 0.7), parent=mg)
    ph = L.text('Search for anything to buy...', 0.5, (-4.1, 0, 0.12), L.toon('#adb5bd', 1.0), 'chewy', extrude=0.05,
                rot=(0, 0, 0), parent=sb, align='LEFT')
    cut(ph, 0.0, 14.85)
    word = 'googol fruit'
    for n_ in range(1, len(word) + 1):
        tt = 14.85 + 0.07 * n_
        o = L.text(word[:n_], 0.62, (-4.1, 0, 0.12), L.toon('#2b2140', 1.0), 'chewy', extrude=0.05, rot=(0, 0, 0),
                   parent=sb, align='LEFT')
        cut(o, tt, 14.85 + 0.07 * (n_ + 1) if n_ < len(word) else None)
        if n_ % 2:
            H.sfx(tt, 'tap', vol=0.2)
    row = L.empty((0, -1.45, 0.0), sb, name='Result')
    hud_plate(row, 10.4, 1.4, '#fff9db')
    L.text('Googol Fruit', 0.62, (-4.6, 0.22, 0.12), L.toon('#2b2140', 1.0), 'chewy', extrude=0.05, rot=(0, 0, 0),
           parent=row, align='LEFT')
    L.text('Cloud Castle  ·  1 googol', 0.4, (-4.6, -0.35, 0.12), L.toon('#868e96', 1.0), 'chewy', extrude=0.05,
           rot=(0, 0, 0), parent=row, align='LEFT')
    buy = L.empty((3.8, 0, 0.1), row, name='Buy')
    hud_plate(buy, 2.0, 0.95, '#40c057')
    hud_txt(buy, 'BUY', 0.6, (0, 0, 0.12))
    cut(row, 15.75, None)
    L.key(buy, 16.05, scale=1.0)
    L.key(buy, 16.1, scale=0.85)
    L.key(buy, 16.25, scale=1.0)
    L.hud_obj(sb)
    L.pop(sb, 14.5, 0.28, 1.0, out=16.3, out_dur=0.15)
    L.Ctx.pops.append(14.5)
    h2 = H.hand(scale=0.72)
    L.pop(h2, 15.4, 0.2, 0.72, out=16.3, out_dur=0.1)
    L.key(h2, 15.4, loc=(6.0, -1.5, 1.2))
    L.key(h2, 15.9, loc=(3.9, 0.95, 1.2))
    H.tap(h2, 16.05, 3.9, 0.85)
    L.caption('Search for anything!', 14.55, 16.3, spoken='Search for anything!')
    H.sfx(16.1, 'levelup')
    H.flash(16.3, '#fff6a8')
    H.slam('A GOOGOL!', 16.4, 17.7, y=-1.9, size=2.6, sound='boom', spoken='A googol!')
    sub = hud(0, 3.4, 0.55, 'GoogolSub')
    hud_txt(sub, 'That\'s a 1 and 100 zeros!', 0.85, (0, 0, 0.1), color='#fff6a8', max_w=13)
    L.hud_obj(sub)
    L.pop(sub, 16.9, 0.25, 1.0, out=18.3, out_dur=0.15)
    H.sfx(16.45, 'sparkle')

    # ---- the cliffhanger: the view tips up to the sky realms
    H.hush(18.45, 22.0, drop=True)
    L.caption("Wait... what's up there?", 18.7, 20.3, spoken="Wait. What's up there?")
    H.sfx(19.0, 'whoosh', dur=1.2)
    H.sfx(20.6, 'riser', dur=1.4)
    H.slam('15 SKY REALMS?!', 20.45, 21.95, y=2.9, size=2.0, sound='scratch', hit=False, spoken='Fifteen sky realms?!')

    # ---- the challenge
    H.slam('CAN YOU REACH\nTHE TOP OF THE SKY?', 22.05, END - 0.15, y=-2.2, size=1.5, sound=None,
           spoken='Can YOU reach the top of the sky?')
    h3 = H.hand(scale=0.75)
    L.pop(h3, 22.9, 0.25, 0.75, out=END - 0.2, out_dur=0.15)
    for tt, x, y in ((22.9, 4.6, 2.6), (23.4, 3.0, 2.2), (24.6, 3.0, 2.2)):
        L.key(h3, tt, loc=(x, y, 1.2))
    H.tap(h3, 23.55, 3.0, 2.2)
    H.tap(h3, 24.35, 3.0, 2.2)
