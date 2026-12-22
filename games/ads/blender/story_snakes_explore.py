"""30-second story ads for Snake Clash, Snake, Alien, High Water and Meadowvale.

Each one replaces that game's 15 s ad (make_ad.py loads story_*.py after
scenes_*.py, and a later @ad with the same id wins). They follow the Milbil
Clash recipe in scenes_snakes.py: a shock in the first two seconds, a fail, a
turn, a finger showing the real controls, numbers that climb, a payoff, a
hush and a cliffhanger, a challenge, then hooklib's end card.

Every ad's story runs 0 to END, then the end card to 30 s.
"""
import bisect
import math
import random

import bpy
from mathutils import Matrix, Vector

import adlib as L
import hooklib as H
from adlib import ad
import scenes_explore as EX

V = Vector
END = 25.5      # the story runs to here, then the end card to 30 s


# ================================================================ shared tools

def v3(p, z=None):
    """(x, y) or (x, y, z) -> Vector, optionally with a new z."""
    q = V((p[0], p[1], p[2] if len(p) > 2 else 0.0))
    if z is not None:
        q.z = z
    return q


def catmull(pts, closed=False, res=10):
    """Points on a smooth Catmull-Rom curve through pts (Vectors)."""
    n = len(pts)
    out = []
    for i in (range(n) if closed else range(n - 1)):
        p0 = pts[(i - 1) % n] if closed else pts[max(i - 1, 0)]
        p1, p2 = pts[i % n], pts[(i + 1) % n]
        p3 = pts[(i + 2) % n] if closed else pts[min(i + 2, n - 1)]
        for j in range(res):
            u = j / res
            out.append(0.5 * ((2 * p1) + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u
                              + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u))
    out.append(pts[0].copy() if closed else pts[-1].copy())
    return out


class Track:
    """A path to walk along by distance. points: (x, y) or (x, y, z); a None
    between two points is a jump (a portal): no distance at all. smooth: a
    curve through the points, else straight lines (a grid snake's turns).
    Before its start and after its end it carries straight on."""

    def __init__(self, points, smooth=False, closed=False, res=10):
        runs, cur = [], []
        for p in points:
            if p is None:
                runs.append(cur)
                cur = []
            else:
                cur.append(v3(p))
        runs.append(cur)
        pts, jumps = [], set()
        for k, run in enumerate(runs):
            if smooth and len(run) > 2:
                run = catmull(run, closed and len(runs) == 1, res)
            elif closed and len(runs) == 1:
                run = run + [run[0].copy()]
            if k > 0:
                jumps.add(len(pts) - 1)
            for q in run:
                if pts and (q - pts[-1]).length < 1e-9 and (len(pts) - 1) not in jumps:
                    continue
                pts.append(q)
        self.pts = pts
        self.jumps = jumps          # segment i (pts[i] -> pts[i+1]) is a jump
        self.cum = [0.0]
        for i, (a, b) in enumerate(zip(pts, pts[1:])):
            self.cum.append(self.cum[-1] + (0.0 if i in jumps else (b - a).length))
        self.length = self.cum[-1]
        self.closed = closed

    def _seg(self, s):
        i = bisect.bisect_right(self.cum, s) - 1
        i = max(0, min(i, len(self.pts) - 2))
        while i in self.jumps and i < len(self.pts) - 2:
            i += 1
        return i

    def at(self, s):
        if self.closed:
            s %= self.length
        if s <= 0:
            d = (self.pts[1] - self.pts[0]).normalized()
            return self.pts[0] + d * s
        if s >= self.length:
            d = (self.pts[-1] - self.pts[-2]).normalized()
            return self.pts[-1] + d * (s - self.length)
        i = self._seg(s)
        seg = self.cum[i + 1] - self.cum[i]
        k = (s - self.cum[i]) / seg if seg > 1e-9 else 0.0
        return self.pts[i].lerp(self.pts[i + 1], k)

    def dir(self, s):
        if self.closed:
            s %= self.length
        s = max(1e-4, min(self.length - 1e-4, s))
        i = self._seg(s)
        d = self.pts[i + 1] - self.pts[i]
        return d.normalized() if d.length > 1e-9 else V((1, 0, 0))


def dist_fn(segs, s0=0.0):
    """How far something has travelled by time t. segs: [(t_start, speed),
    ...] in order; s0 is the distance at the first t_start."""
    ts = [a for a, _ in segs]
    acc = [s0]
    for (ta, va), (tb, _) in zip(segs, segs[1:]):
        acc.append(acc[-1] + va * (tb - ta))

    def f(t):
        i = max(0, bisect.bisect_right(ts, t) - 1)
        return acc[i] + segs[i][1] * (t - ts[i])
    return f


def when(f, s, t0=0.0, t1=END):
    """The time at which a rising f(t) reaches s."""
    for _ in range(50):
        m = 0.5 * (t0 + t1)
        if f(m) < s:
            t0 = m
        else:
            t1 = m
    return 0.5 * (t0 + t1)


def yaw_of(d):
    """Rotation about z that turns local +Y towards direction d."""
    return math.atan2(d.y, d.x) - math.pi / 2


def frange(a, b, step):
    out, x = [], a
    while x <= b + 1e-9:
        out.append(x)
        x += step
    return out


def smooth(fn, t, win=0.5, n=6):
    """fn(t) averaged over the last win seconds: a camera that eases round corners."""
    acc = V((0, 0, 0))
    for k in range(n):
        acc += V(fn(t - win * k / (n - 1)))
    return acc / n


def show(o, t0, t1=None, size=1.0):
    """Hard cut in at t0 (and out at t1)."""
    L.key(o, max(0.0, t0 - 1 / L.FPS), scale=0.0001)
    L.key(o, t0, scale=size)
    if t1 is not None:
        L.key(o, t1, scale=0.0001)
    L.set_interp(o, 'CONSTANT', 'scale')


def anim_glow(color, strength):
    """An emission material of its own, whose strength can be keyed."""
    m, nt, out = L._new_mat('GA')
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = L.rgb(color)
    e.inputs['Strength'].default_value = strength
    nt.links.new(e.outputs[0], out.inputs[0])
    return m, e.inputs['Strength']


def key_value(sock, t, v):
    sock.default_value = v
    sock.keyframe_insert('default_value', frame=L.F(t))


def snake(track, s_fn, n_fn, size_fn, mats, t0, t1, gap=1.0, taper=0.35, head_mat=None, shape='sphere',
          head_k=1.25, eyes=True, scatter=None, seed=1, z0=0.0, nmax=None, root=None, float_z=None, rev=False,
          head_extra=None):
    """A bead snake on a Track. s_fn(t): how far along it the head is;
    n_fn(t): how many beads long (it grows, or loses its tail); size_fn(t):
    bead radius; gap: bead spacing along the track (a number or fn(t)).
    shape 'sphere' or 'box' (a grid snake's rounded squares). It is seen from
    t0 to t1 only. scatter: a time it bursts apart (a crash). rev: it goes
    backwards along the track. head_extra(head): adds things to the head
    (its +Y is forward, +Z up, one unit is its radius).
    Returns (head_holder, [bead_holders])."""
    rnd = random.Random(seed)
    gap_fn = gap if callable(gap) else (lambda t, g=gap: g)
    if nmax is None:
        nmax = int(math.ceil(max(n_fn(t) for t in frange(t0, t1, 0.1)))) + 1
    ta, tb = max(0.0, t0 - 0.1), min(END, t1 + 0.1)
    if scatter is not None:
        tb = min(tb, scatter + 1.0)
    kick = [V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(0.6, 1.6))) for _ in range(nmax + 1)]

    sg = -1.0 if rev else 1.0

    def base(i, t):
        s = s_fn(t) - sg * i * gap_fn(t)
        return track.at(s)

    def lift_z(t, r):
        return z0 + (float_z(t) if float_z else 0.0) + r

    def gone(t):
        return t < t0 or t > t1

    holders = []
    unit = 0.5 if shape == 'box' else 1.0     # the bead meshes' own radius
    for i in range(1, nmax):
        def bead(t, i=i):
            n = n_fn(t)
            vis = max(0.0, min(1.0, n - i))
            if gone(t) or vis <= 0:
                return {'loc': base(i, t) + V((0, 0, -5)), 'scale': 0.0001}
            f = i / max(1.0, n - 1)
            r = size_fn(t) * (1 - taper * f ** 1.6) * (0.35 + 0.65 * vis)
            p = base(i, t)
            p.z = lift_z(t, r)
            if scatter is not None and t > scatter:
                u = t - scatter
                q = base(i, scatter)
                q.z = lift_z(scatter, r)
                p = q + kick[i] * (6.0 * u) + V((0, 0, -9.0 * u * u))
                r *= max(0.0001, 1 - u / 0.8)
            return {'loc': p, 'scale': max(0.0001, r / unit)}
        h = L.empty(name='Bead', parent=root)
        L.bake(h, bead, ta, tb, scale=True)
        m = mats[i % len(mats)]
        if shape == 'box':
            L.box((1, 1, 1), (0, 0, 0), m, bevel=0.22, parent=h)
        else:
            L.sphere(1.0, (0, 0, 0), m, h, seg=20)
        holders.append(h)

    def head(t):
        if gone(t):
            return {'loc': base(0, t) + V((0, 0, -5)), 'rot': (0, 0, 0), 'scale': 0.0001}
        r = size_fn(t) * head_k
        p = base(0, t)
        p.z = lift_z(t, r * 0.85)
        yaw = yaw_of(track.dir(s_fn(t)) * sg)
        if scatter is not None and t > scatter:
            u = t - scatter
            q = base(0, scatter)
            q.z = lift_z(scatter, r * 0.85)
            p = q + V((0, 0, 3.0 * u - 6 * u * u))
            r *= max(0.0001, 1 - u / 0.6)
            yaw += u * 9
        return {'loc': p, 'rot': (0, 0, yaw), 'scale': max(0.0001, r)}
    hh = L.empty(name='Head', parent=root)
    L.bake(hh, head, ta, tb, rot=True, scale=True)
    hm = head_mat or mats[0]
    if shape == 'box':
        L.box((2.1, 2.2, 1.9), (0, 0, 0), hm, bevel=0.45, parent=hh)
        eye = ((0.45, 0.72, 0.98, 0.34), (0.48, 0.92, 1.12, 0.17))
    else:
        L.sphere(1.0, (0, 0, 0), hm, hh, seg=28, scale=(1.0, 1.1, 0.88))
        eye = ((0.42, 0.66, 0.38, 0.27), (0.45, 0.88, 0.43, 0.14))
    if eyes:
        (ex, ey, ez, er), (px, py, pz, pr) = eye
        for sx in (-1, 1):
            L.sphere(1, (sx * ex, ey, ez), L.mat('#ffffff', rough=0.2, emit=0.35 if shape == 'box' else 0.0), hh,
                     seg=16, scale=er)
            L.sphere(1, (sx * px, py, pz), L.mat('#14161c', rough=0.2), hh, seg=12, scale=pr)
    if head_extra:
        head_extra(hh)
    return hh, holders


def burst(loc, t, color, n=7, r=0.12, speed=3.0, seed=0, up=1.5, glow=3.0, life=0.45):
    """A little puff of glowing bits flying out from loc at t."""
    rnd = random.Random(seed)
    m = L.glow(color, glow)
    loc = V(loc)
    for i in range(n):
        a = 2 * math.pi * (i + rnd.uniform(0, 0.6)) / n
        d = V((math.cos(a), math.sin(a), rnd.uniform(0.2, up)))
        b = L.sphere(r, (0, 0, 0), m, seg=10)

        def fn(tt, d=d):
            u = max(0.0, tt - t)
            return {'loc': loc + d * (speed * u) + V((0, 0, -4 * u * u)),
                    'scale': r * max(0.0001, 1 - u / life) if tt >= t else 0.0001}
        L.bake(b, fn, max(0.0, t - 0.05), min(END, t + life + 0.05), scale=True)


def tag(parent, txt, bg, fg, size=0.42, z=1.6, cam_facing=True, t0=None, t1=None, pad=0.5):
    """A rounded label (like the games' name and level tags) that floats over
    parent and always faces the camera."""
    root = L.empty((0, 0, z), parent, name='Tag')
    face = L.empty((0, 0, 0), root, rot=(math.pi / 2, 0, 0), name='TagFace')
    tx = L.text(txt, size, (0, 0, 0.04), L.toon(fg, 0.9), 'chewy', extrude=0.04, rot=(0, 0, 0), parent=face)
    w = L.local_width(tx) + size * 1.2
    L.pill(w, size * 1.55, (0, 0, -0.04), L.toon(bg, 0.85), face, 0.05)
    if cam_facing:
        c = root.constraints.new('TRACK_TO')
        c.target = L.Ctx.cam
        c.track_axis = 'TRACK_NEGATIVE_Y'
        c.up_axis = 'UP_Z'
    for o in [root] + list(root.children_recursive):
        o.visible_shadow = False
    if t0 is not None:
        show(root, t0, t1)
    return root


def hud_arrow(parent, loc, rot, size, m):
    """A flat triangle pointing up (rot turns it), on the HUD."""
    s = size
    return L.mesh_from([(0, 0.55 * s, 0), (-0.5 * s, -0.35 * s, 0), (0.5 * s, -0.35 * s, 0)], [(0, 1, 2)], loc,
                       m, (0, 0, rot), parent)


def dpad(center, t0, t1, size=0.95, gap=1.05, color='#4ade80', bg='#0d0d1a'):
    """The game's on-screen arrow buttons, on the HUD. Returns {name: (x, y,
    button_root)}."""
    root = L.empty((center[0], center[1], 0.3), L.Ctx.hud, name='DPad')
    out = {}
    for name, (dx, dy, rot) in {'up': (0, 1, 0), 'down': (0, -1, math.pi), 'left': (-1, 0, math.pi / 2),
                                'right': (1, 0, -math.pi / 2)}.items():
        b = L.empty((dx * gap, dy * gap, 0), root, name='Btn')
        L.pill(size, size, (0, 0, 0), L.toon(bg, 0.9), b, 0.08, r=0.22)
        L.pill(size + 0.14, size + 0.14, (0, 0, -0.05), L.toon(color, 0.9), b, 0.06, r=0.26)
        L.pill(size + 0.3, size + 0.3, (0.06, -0.08, -0.09), L.toon(L.INK, 1.0), b, 0.05, r=0.3)
        hud_arrow(b, (0, 0, 0.07), rot, size * 0.5, L.toon(color, 0.9))
        out[name] = (center[0] + dx * gap, center[1] + dy * gap, b)
    L.hud_obj(root)
    L.pop(root, t0, 0.3, 1.0, out=t1 - 0.2, out_dur=0.2)
    return out


def press(btn, t):
    """A HUD button squashes when it is tapped."""
    L.key(btn, t - 0.05, scale=1.0)
    L.key(btn, t + 0.03, scale=0.82)
    L.key(btn, t + 0.2, scale=1.0)


# ================================================================ Snake Clash
# Story: a wall pops up and you CRASH - one more go! - tap the arrows to turn
# and eat - combos, a portal, faster and faster - NEW BEST, a golden snake -
# the lights go down, three rival snakes slither in and the walls close:
# BATTLE ROYALE?! - can you be the last snake standing?

def clash_prop(parent):
    """For the end card: a neon snake standing on its tail, about 3 tall."""
    root = L.empty((0, 0, 0), parent, name='ClashProp')
    g1, g2 = L.glow('#4ade80', 2.6), L.glow('#16a34a', 2.4)
    n = 12
    for i in range(n):
        z = 0.35 + i * 0.235
        x = 0.75 * math.sin(z * 2.1)
        k = 0.3 + 0.12 * i / n
        L.box((k, k, k), (x, 0, z), g1 if i % 2 else g2, bevel=0.07, parent=root)
    hz = 0.35 + n * 0.235 + 0.15
    hx = 0.75 * math.sin(hz * 2.1)
    L.box((0.62, 0.5, 0.52), (hx, 0, hz), L.glow('#22c55e', 2.8), bevel=0.14, parent=root)
    for sx in (-1, 1):
        L.sphere(0.12, (hx + sx * 0.15, -0.26, hz + 0.06), L.mat('#ffffff', rough=0.2), root, seg=12)
        L.sphere(0.065, (hx + sx * 0.16, -0.35, hz + 0.07), L.mat('#14161c', rough=0.2), root, seg=10)
    return root


@ad('snake-clash', title='Snake Clash', url='', icon=None, tint='#16a34a', tint2='#4ade80',
    seconds=30, scene_end=END, end_card=H.end_card, end_prop=clash_prop, captions=[],
    end_hook='Last snake standing wins!',
    end_voice="Play Snake Clash now. It's free!",
    music=dict(bpm=136, root=57, minor=True, seed=1, lead='square'),
    bloom=dict(threshold=0.8, strength=0.8, size=0.7), poster=20.9)
def snake_clash():
    L.sky('#050508', '#0a0a18', ambient='#202040', strength=0.6)
    L.sun(energy=1.0)
    rnd = random.Random(3)

    # ---- the neon grid; its glow dims for the cliffhanger
    L.plane((80, 80), (0, 0, 0), L.mat('#06060c', rough=0.6))
    gm, gs = anim_glow('#14532d', 1.1)
    for i in range(-30, 31):
        L.box((60, 0.035, 0.01), (0, i, 0.005), gm, bevel=0)
        L.box((0.035, 60, 0.01), (i, 0, 0.005), gm, bevel=0)
    key_value(gs, 0.0, 1.1)
    key_value(gs, 18.45, 1.1)
    key_value(gs, 18.75, 0.22)
    key_value(gs, 21.95, 0.22)
    key_value(gs, 22.1, 1.3)

    green = [L.glow('#4ade80', 2.3), L.glow('#22c55e', 2.3)]
    head_g = L.glow('#22c55e', 2.6)
    food_m = L.glow('#ef4444', 3.2)

    # ---- the shock: walls pop up, and the snake crashes into them
    T_WALL, T_CRASH = 0.25, 1.6
    tr_a = Track([(-20.5, -8.5), (2.5, -8.5)])
    s_a = dist_fn([(0.0, 7.0)], s0=23.0 - 7.0 * T_CRASH)       # the head reaches x = 2.5 at T_CRASH
    snake(tr_a, s_a, lambda t: 8, lambda t: 0.42, green, 0.0, 3.0, gap=1.0, taper=0.25, head_mat=head_g,
          shape='box', head_k=1.0, scatter=T_CRASH, seed=4)
    wall_m = L.mat('#6b7280', rough=0.5, emit=0.5)
    x_m = L.mat('#374151', rough=0.6)
    for k, y in enumerate((-9.5, -8.5, -7.5)):
        w = L.empty((3.5, y, 0), name='Wall')
        L.box((0.92, 0.92, 0.92), (0, 0, 0.46), wall_m, bevel=0.06, parent=w)
        for a in (0.785, -0.785):
            L.box((1.1, 0.1, 0.06), (0, 0, 0.95), x_m, bevel=0.02, rot=(0, 0, a), parent=w)
        L.pop(w, T_WALL + 0.06 * k, 0.3, 1.0)
    burst((3.0, -8.5, 0.5), T_CRASH, '#4ade80', n=12, r=0.14, speed=5.0, seed=2, life=0.6)
    burst((3.0, -8.5, 0.5), T_CRASH, '#ffffff', n=7, r=0.1, speed=3.5, seed=5, life=0.5)
    for i in range(3):
        f = L.sphere(0.28, (-14.5 + 3 * i, -8.5 + (2 if i == 1 else -2), 0.3), food_m, seg=16)

    # ---- the game: one snake from 4.9 s to the end
    A = [(-12.5, -4.5), (-3.5, -4.5), (-3.5, -0.5), (-7.5, -0.5), (-7.5, 3.5), (8.5, 3.5), None,
         (-10.5, 7.5), (10.5, 7.5), (10.5, -6.5), (-10.5, -6.5), (-10.5, -2.5)]
    LOOP = [(3.5, -2.5), (3.5, 4.5), (-3.5, 4.5), (-3.5, -2.5)]
    tr_b = Track(A + LOOP * 3 + [(3.5, -2.5)])
    T_FAST = 13.1
    s_b = dist_fn([(4.9, 5.0), (9.0, 6.5), (T_FAST, 8.5), (17.6, 6.5)], s0=6.0)
    T0B = 4.9

    def head_b(t):
        return tr_b.at(s_b(t))

    # the turns the finger makes: times the head reaches A[1]..A[4]
    turn_t = [when(s_b, tr_b.cum[i], 4.0, 12.0) for i in (1, 2, 3, 4)]
    T_PORTAL = when(s_b, tr_b.cum[5], 8.0, 14.0)

    # food: wanted eat times, snapped to whole cells along the track
    want = [5.95, 7.5, 9.25, 9.8, 11.5, 12.0, 12.5, 13.6, 13.95, 14.3, 14.6, 14.9, 15.4]
    eats = []
    for tw in want:
        s = round(s_b(tw))
        eats.append((when(s_b, s, 4.0, 20.0), tr_b.at(s)))
    combos, last, c = [], -9.0, 0
    for te, _ in eats:
        c = c + 1 if te - last <= 1.7 else 1
        combos.append(c)
        last = te
    pts_at = []
    for (te, _), cb in zip(eats, combos):
        pts_at.append((te, 10 + (cb * 2 if cb > 1 else 0)))

    def score(t):
        return sum(p for te, p in pts_at if te <= t)

    def length_b(t):
        return 3 + sum(1 for te, _ in eats if te <= t) + 0.0

    def grow(t):
        # a new bead slides in over a fifth of a second
        return 3 + sum(min(1.0, max(0.0, (t - te) / 0.2)) for te, _ in eats)

    T_GOLD = 17.3
    snake(tr_b, s_b, grow, lambda t: 0.42, green, T0B, T_GOLD, gap=1.0, taper=0.25, head_mat=head_g,
          shape='box', head_k=1.0, seed=6)
    gold = [L.glow('#fbbf24', 2.4), L.glow('#f59e0b', 2.2)]
    snake(tr_b, s_b, grow, lambda t: 0.42, gold, T_GOLD, END, gap=1.0, taper=0.25,
          head_mat=L.glow('#f59e0b', 2.8), shape='box', head_k=1.0, seed=7)
    for k, (te, p) in enumerate(eats):
        f = L.sphere(0.3, (p.x, p.y, 0.32), food_m, seg=16)
        L.pop(f, max(0.05, te - 2.2), 0.25, 0.3, out=te - 0.04, out_dur=0.08)
        burst((p.x, p.y, 0.4), te, '#ef4444', n=6, r=0.1, speed=2.6, seed=10 + k)
        H.sfx(te, 'pop', vol=0.32)
    # a few more bits of food lying about for the battle
    for x, y in ((-5.5, 6.5), (5.5, -4.5), (0.5, 0.5), (-1.5, 2.5)):
        f = L.sphere(0.3, (x, y, 0.32), food_m, seg=16)
        L.pop(f, 18.2 + rnd.uniform(0, 0.5), 0.25, 0.3)

    # the portal pair (a pair shares a colour in the game)
    pm = L.glow('#a855f7', 3.2)
    p1, p2 = tr_b.pts[5], tr_b.pts[6]
    for p in (p1, p2):
        ring = L.empty((p.x, p.y, 0.55), name='Portal')
        L.torus(0.62, 0.11, (0, 0, 0), pm, (math.pi / 2, 0, math.pi / 2), ring)
        L.cyl(0.5, 0.02, (0, 0, 0), L.glow('#c084fc', 1.4), (0, math.pi / 2, 0), ring)
        L.pop(ring, 8.6, 0.35, 1.0, out=13.4, out_dur=0.25)
        L.wobble(ring, 0.06, 0.25, axis=0)
        burst((p.x, p.y, 0.6), T_PORTAL, '#c084fc', n=10, r=0.12, speed=3.5, seed=31)
    H.sfx(T_PORTAL, 'zap', vol=0.3)
    H.sfx(T_PORTAL, 'whoosh', vol=0.25)

    # ---- the cliffhanger: three rivals slither in, and the walls close
    RLOOP = [(7.5, 8.5), (7.5, -6.5), (-7.5, -6.5), (-7.5, 8.5)]

    def loop_from(start, join, k):
        pts = [start, join]
        i = k
        for _ in range(9):
            i = (i + 1) % 4
            pts.append(RLOOP[i])
        return pts
    rivals = [('BLAZE', '#f97316', '#ef4444', (19.5, 0.5), (7.5, 0.5), 0),
              ('PHANTOM', '#a855f7', '#7c3aed', (0.5, 20.5), (0.5, 8.5), 3),
              ('FROST', '#38bdf8', '#0284c7', (0.5, -18.5), (0.5, -6.5), 1)]
    s_r = dist_fn([(18.6, 7.0), (20.3, 5.0)], s0=0.0)
    for name, c1, c2, st, jn, k in rivals:
        tr = Track(loop_from(st, jn, k))
        hh, _ = snake(tr, s_r, lambda t: 6, lambda t: 0.42, [L.glow(c1, 2.4), L.glow(L.mix_hex(c1, '#000000', 0.2), 2.2)],
                      18.6, END, gap=1.0, taper=0.25, head_mat=L.glow(c2, 2.8), shape='box', head_k=1.0, seed=len(name))
        tg = tag(None, name, c2, '#ffffff', size=0.5, z=0)
        L.bake(tg, lambda t, tr=tr: {'loc': tr.at(s_r(t)) + V((0, 0, 1.6))}, 18.6, END)
        show(tg, 19.6)

    # the battle royale boundary: four red walls that step inwards
    def edge(t):
        return 14.0 - min(4, max(0, int(t - 20.4)))
    bm = L.glow('#ef4444', 2.6)
    for ax, sg in ((0, 1), (0, -1), (1, 1), (1, -1)):
        bar = L.empty(name='Edge')
        if ax == 0:
            L.box((0.4, 30, 0.8), (0, 0, 0.4), bm, bevel=0.1, parent=bar)
        else:
            L.box((30, 0.4, 0.8), (0, 0, 0.4), bm, bevel=0.1, parent=bar)

        def efn(t, ax=ax, sg=sg):
            e = sg * edge(t)
            k = 2 * edge(t) / 30.0
            if t < 20.45:
                k = 0.0001
            return {'loc': (e, 0.5, 0) if ax == 0 else (0.5, e, 0), 'scale': (1, k, 1) if ax == 0 else (k, 1, 1)}
        L.bake(bar, efn, 20.3, END, scale=True)
    for tt in (21.45, 22.45, 23.45, 24.45):
        H.sfx(tt, 'thud', vol=0.55)

    # ---- camera
    def shot_crash(t):
        k = H.span(t, 0.0, 3.8)
        return (H.lerp(V((6.8, -13.2, 2.3)), V((6.2, -12.6, 2.9)), k), H.lerp(V((-2.0, -8.0, 0.5)), V((1.5, -8.2, 0.6)), k))

    def shot_play(t):
        c = smooth(head_b, t, 0.6, 7)
        return (c + V((0, -8.5, 11.0)), c + V((0, 0.6, 0)))

    def shot_portal(t):
        k = H.span(t, 9.9, 11.6)
        c = H.lerp(V((-0.5, 4.8, 0)), V((-1.0, 5.5, 0)), k)
        return (c + V((0, -12.5, 16.0)), c)

    def chase_dir(t):
        d = V((0, 0, 0))
        for k in range(7):
            d += tr_b.dir(s_b(t - 0.08 * k))
        return d.normalized() if d.length > 1e-6 else V((1, 0, 0))

    def shot_fast(t):
        p, d = head_b(t), chase_dir(t)
        return (p - d * 7.0 + V((0, 0, 4.4)), p + d * 3.0 + V((0, 0, 0.3)))

    def shot_best(t):
        c = smooth(head_b, t, 1.0, 8)
        a = -1.9 + 0.25 * (t - 15.2)
        return (c + V((9 * math.cos(a), 9 * math.sin(a), 7.5)), c + V((0, 0, 0.3)))

    def shot_arena(t):
        k = H.span(t, 18.5, 21.9)
        return (H.lerp(V((0.5, -11.0, 20.5)), V((0.5, -13.5, 24.0)), k), V((0.5, 1.2, 0)))

    def shot_final(t):
        k = H.span(t, 22.0, END)
        return (H.lerp(V((0.5, -15.5, 21.0)), V((0.5, -12.0, 16.0)), k), V((0.5, 1.4, 0)))

    H.shots((0.0, shot_crash), (T0B, shot_play), (9.9, shot_portal), (11.7, shot_play), (T_FAST, shot_fast),
            (15.2, shot_best), (18.5, shot_arena), (22.0, shot_final))

    # ---- the hook: a wall, and a crash
    H.sfx(T_WALL, 'boom', vol=0.6)
    H.shake(T_WALL, 0.3, 0.012)
    H.slam('WATCH OUT!', 0.45, 1.55, y=2.5, size=2.0, sound='alarm', hit=False, spoken='Watch out!')
    H.sfx(T_CRASH, 'boom')
    H.sfx(T_CRASH, 'hit')
    H.flash(T_CRASH)
    H.shake(T_CRASH, 0.6, 0.03)
    H.punch(T_CRASH, 1.2, 0.4)
    H.hush(T_CRASH + 0.05, 3.8, drop=False)
    H.overlay(T_CRASH + 0.05, 3.8)
    H.sfx(2.0, 'sad')
    H.slam('CRASH!', 1.8, 3.75, y=0.6, size=2.8, sound=None, spoken='Crash!')
    H.card('ONE MORE GO!', 3.8, T0B, sound='drop', spoken='One more go!')

    # ---- how to play: tap the arrows
    pad = dpad((5.7, 0.35), T0B, 9.0)
    hand = H.hand(scale=0.72)
    names = ['up', 'left', 'up', 'right']
    L.pop(hand, T0B + 0.05, 0.25, 0.72, out=8.75, out_dur=0.2)
    L.key(hand, T0B + 0.05, loc=(7.6, -1.2, 1.2))
    for tt, nm in zip(turn_t, names):
        x, y, b = pad[nm]
        L.key(hand, tt - 0.32, loc=(x + 0.15, y - 0.1, 1.2))
        L.key(hand, tt - 0.12, loc=(x, y, 1.2))
        H.tap(hand, tt - 0.04, x, y)
        press(b, tt - 0.04)
    L.caption('Tap to turn!', 5.0, 7.0, spoken='Tap the arrows to turn!')
    L.caption('Eat to grow!', 7.05, 8.9, spoken='Eat the food, and grow!')
    H.counter('SCORE %d', score, T0B, 18.4)
    best0 = None
    i_best = len(eats) - 1
    best0 = score(eats[i_best][0] - 0.01) + 6
    H.counter('BEST %d', lambda t: max(best0, score(t)) if t >= eats[i_best][0] else best0, T0B, 18.4,
              x=5.2, plate='#a16207')

    # ---- combos, a portal, faster
    L.caption('Eat fast for combos!', 9.0, 10.55, spoken='Eat fast, for combos!')
    te = [e[0] for e in eats]
    H.slam('%dx COMBO!' % combos[3], te[3] + 0.02, te[3] + 0.6, x=-3.6, y=1.1, size=1.4, sound='hit', hit=False,
           tilt=0.1)
    H.flash(T_PORTAL, '#c084fc', strength=0.9)
    H.slam('PORTAL!', T_PORTAL + 0.04, T_PORTAL + 0.75, y=1.3, size=2.2, sound='hit', spoken='Portal!')
    H.slam('%dx COMBO!' % combos[4], te[4] + 0.02, te[4] + 0.45, x=3.6, y=1.1, size=1.4, sound='hit', hit=False,
           tilt=-0.1)
    H.slam('%dx COMBO!' % combos[6], te[6] + 0.02, te[6] + 0.55, x=-3.6, y=1.2, size=1.6, sound='hit', hit=False,
           tilt=0.12)
    H.sfx(T_FAST - 0.1, 'whoosh', vol=0.35)
    H.slam('FASTER!', T_FAST + 0.02, T_FAST + 0.8, y=1.3, size=2.3, sound='boom', spoken='Faster!')
    for k in (9, 10):
        H.slam('%dx!' % combos[k], te[k] + 0.02, te[k] + 0.4, x=(-4.6, 4.6)[k == 10], y=1.0, size=1.4,
               sound='hit', hit=False, tilt=(0.12, -0.12)[k == 10])
    H.slam('%dx COMBO!' % combos[11], te[11] + 0.02, te[11] + 0.45, y=1.2, size=2.0, sound='boom', tilt=0.06)

    # ---- the payoff: a new best, coins, a golden snake
    tb = te[i_best]
    H.sfx(tb, 'levelup')
    H.flash(tb, '#fbbf24', strength=1.0)
    H.punch(tb, 1.15, 0.35)
    H.slam('NEW BEST!', tb + 0.04, tb + 1.35, y=1.3, size=2.5, sound='boom', spoken='New best!')
    for i in range(6):
        H.sfx(16.3 + i * 0.09, 'coin')
    L.caption('Win coins for cool skins!', 16.6, 18.4, spoken='Win coins, for cool skins!')
    H.flash(T_GOLD, '#fde68a', strength=1.1)
    H.sfx(T_GOLD, 'sparkle')
    H.shake(T_GOLD, 0.3, 0.012)

    # ---- the cliffhanger: lights down, three rivals, the walls
    H.hush(18.5, 22.0, drop=True)
    for tt in (18.8, 19.3, 19.8):
        H.sfx(tt, 'thud', vol=0.8)
    L.caption("Wait... who's that?", 18.65, 20.3, spoken="Wait. Who's that?")
    H.sfx(20.45, 'boom')
    H.shake(20.45, 0.4, 0.02)
    H.sfx(20.6, 'riser', dur=1.3)
    H.slam('BATTLE ROYALE?!', 20.45, 21.95, y=2.6, size=1.9, sound='scratch', hit=False, spoken='Battle royale?!')

    # ---- the challenge
    H.slam('CAN YOU BE THE\nLAST SNAKE?', 22.05, END - 0.15, y=1.95, size=1.45, sound=None,
           spoken='Can you be the last snake?')
    pad2 = dpad((5.7, -1.45), 22.3, END)
    h2 = H.hand(scale=0.7)
    x, y, b = pad2['up']
    L.pop(h2, 22.6, 0.25, 0.7, out=END - 0.2, out_dur=0.15)
    L.key(h2, 22.6, loc=(7.4, -2.6, 1.2))
    L.key(h2, 23.2, loc=(x, y, 1.2))
    for tt in (23.4, 24.3):
        H.tap(h2, tt, x, y)
        press(b, tt)
    L.key(h2, 23.85, loc=(x + 0.25, y - 0.25, 1.2))
    L.key(h2, 24.15, loc=(x, y, 1.2))


# ================================================================ Snake (3D)
# Story: a big snake bites your tail (Lv 5 -> Lv 3) - everyone is bigger -
# BITE BACK! drag to steer and bite their tails - every gold coin is a level,
# a red label turns green, eat its head and slurp up its snake balls - the
# snake that bit you is smaller than you now - achievements pay star coins -
# the music stops: a beam of light, A GEM! - gems buy skins: can you be a
# unicorn?

LV_STYLE = {'you': ('#ffffff', '#16202e'), 'food': ('#2fbf6b', '#ffffff'), 'even': ('#f2a516', '#ffffff'),
            'danger': ('#e8364a', '#ffffff')}


def lv_r(lv):
    """The game's snake radius for a level."""
    return 0.6 + 0.022 * min(lv, 60)


def lv_n(lv):
    """How many beads long, for a level (fewer than the game, which has up to 180)."""
    return 6 + 0.6 * lv


def lv_tags(follow, plan, z_fn, size=0.5):
    """Level labels over a moving head: follow(t) -> position; plan: [(t0,
    t1, text, style)], one label for each stretch."""
    for t0, t1, txt, style in plan:
        bg, fg = LV_STYLE[style]
        tg = tag(None, txt, bg, fg, size=size, z=0)
        L.bake(tg, lambda t: {'loc': follow(t) + V((0, 0, z_fn(t)))}, max(0.0, t0 - 0.05), min(END, (t1 or END) + 0.05))
        show(tg, max(0.02, t0), t1)


def float_word(txt, loc, t, color='#ffe066', size=1.3, rise=1.6):
    """A word that pops up over loc at t and floats away (+1, +2...)."""
    root = L.empty(V(loc), name='Float')
    face = L.empty((0, 0, 0), root, rot=(math.pi / 2, 0, 0))
    L.text(txt, size, (0, 0, 0), L.toon(color, 0.8), 'chewy', extrude=0.08, rot=(0, 0, 0), parent=face,
           outline=L.INK, outline_w=0.08)
    c = root.constraints.new('TRACK_TO')
    c.target = L.Ctx.cam
    c.track_axis = 'TRACK_NEGATIVE_Y'
    c.up_axis = 'UP_Z'
    for o in [root] + list(root.children_recursive):
        o.visible_shadow = False
    L.key(root, t, loc=V(loc))
    L.key(root, t + 0.8, loc=V(loc) + V((0, 0, rise)))
    L.pop(root, t, 0.2, 1.0, out=t + 0.6, out_dur=0.2)


def fly(m, r, a_fn, b_fn, t0, t1):
    """A glowing orb that flies from a_fn(t) to b_fn(t) between t0 and t1."""
    o = L.sphere(r, (0, 0, 0), m, seg=12)

    def fn(t):
        k = H.span(t, t0, t1)
        p = H.lerp(V(a_fn(t)), V(b_fn(t)), k) + V((0, 0, 1.2 * math.sin(math.pi * k)))
        return {'loc': p, 'scale': r if t0 <= t <= t1 else 0.0001}
    L.bake(o, fn, max(0.0, t0 - 0.05), min(END, t1 + 0.05), scale=True)
    return o


def checker_mat(c1, c2, scale):
    """A two-tone grass checker, in object coordinates."""
    m, nt, out = L._new_mat('Checker')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    ck = nt.nodes.new('ShaderNodeTexChecker')
    ck.inputs['Color1'].default_value = L.rgb(c1)
    ck.inputs['Color2'].default_value = L.rgb(c2)
    ck.inputs['Scale'].default_value = scale
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    b.inputs['Roughness'].default_value = 0.95
    nt.links.new(tc.outputs['Object'], ck.inputs['Vector'])
    nt.links.new(ck.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(b.outputs[0], out.inputs[0])
    return m


def rival_mats(k):
    """The game's plain rival colours (two shades, alternating)."""
    cols = [('#ff6b6b', '#c23b3b'), ('#ffa94d', '#d9480f'), ('#ffd43b', '#e67700'), ('#38d9a9', '#0ca678'),
            ('#4dabf7', '#1864ab'), ('#b197fc', '#6741d9'), ('#f783ac', '#c2255c'), ('#748ffc', '#364fc7')]
    a, b = cols[k % len(cols)]
    return [L.mat(a, rough=0.35), L.mat(b, rough=0.35)], a


def unicorn_head(hh):
    """The Unicorn skin's head: a pink nose, ears, a golden horn and a rainbow mane."""
    L.sphere(1, (0, 0.92, -0.22), L.mat('#ffb3d4', rough=0.6, emit=0.1), hh, seg=16, scale=(0.55, 0.45, 0.42))
    for sx in (-1, 1):
        L.sphere(1, (sx * 0.62, 0.62, 0.05), L.mat('#ff9fcf', rough=0.5), hh, seg=12, scale=(0.18, 0.1, 0.1))
        L.cone(0.17, 0.45, (sx * 0.5, -0.12, 0.85), L.mat('#ffffff', rough=0.4), (0.2, sx * 0.3, 0), hh)
    gold = L.mat('#ffcf3f', rough=0.25, metal=0.6, emit=0.3)
    horn = L.empty((0, 0.42, 0.78), hh, rot=(-0.55, 0, 0), name='Horn')
    L.cone(0.2, 1.35, (0, 0, 0.67), gold, parent=horn)
    for i in range(4):
        L.torus(0.17 - i * 0.035, 0.035, (0, 0, 0.18 + i * 0.27), gold, (0, 0.35, 0), horn, seg=16)
    for i, col in enumerate(['#ff6fb5', '#ff9f43', '#ffe14d', '#6be37a', '#4dd6ff', '#7c8cff', '#c77dff']):
        f = i / 6
        L.sphere(0.3 - f * 0.06, (0, 0.05 - f * 1.15, 0.9 - f * 0.55), L.mat(col, rough=0.6), hh, seg=14)


def hsl_hex(h, s, l):
    import colorsys
    r, g, b = colorsys.hls_to_rgb(h % 1.0, l, s)
    return '#%02x%02x%02x' % (int(r * 255), int(g * 255), int(b * 255))


@ad('snake-3d', title='Snake', url='snake-3d/', icon='snake-3d', tint='#2f9e44', tint2='#69db7c',
    seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook='Bite tails. Grab gems. Be a unicorn!',
    end_voice="Play Snake now. It's free!",
    music=dict(bpm=132, root=60, seed=2, lead='square'),
    poster=23.3)
def snake_3d():
    L.sky('#74c0fc', '#d8f0ff')
    L.sun((0.8, 0.2, 0.9), energy=3.2)
    rnd = random.Random(11)

    # ---- the arena: a checker of grass, a striped rope rim, trees outside
    L.disc(140, (0, 0, -0.06), L.mat('#5fae4a', rough=1.0))
    L.disc(46, (0, 0, 0), checker_mat('#8fd667', '#82cc5b', 23.0), seg=128)
    for i in range(80):
        a = 2 * math.pi * (i + 0.5) / 80
        L.cyl(1.1, 2 * math.pi * 46.8 / 80 + 0.05, (46.8 * math.cos(a), 46.8 * math.sin(a), 0.6),
              L.mat('#ff6b5e' if i % 2 else '#fff6e6', rough=0.5), (math.pi / 2, 0, a), seg=16)
    for i in range(46):
        a = rnd.uniform(0, 2 * math.pi)
        d = rnd.uniform(52, 80)
        L.tree((d * math.cos(a), d * math.sin(a), 0), rnd.uniform(5, 8), leaf=rnd.choice(['#3f9a4a', '#2f8a3f', '#4fae52']),
               kind='pine')

    me_m = [L.mat('#5ccf3c', rough=0.35), L.mat('#4fb634', rough=0.35)]
    me_head = L.mat('#5ccf3c', rough=0.3)
    orb_m = L.glow('#ffe066', 3.0)

    def lv_steps(steps, t_ease=0.2):
        """steps: [(time, level)] -> level(t), easing over t_ease after each step."""
        def f(t):
            lv = steps[0][1]
            for k in range(1, len(steps)):
                tb, b = steps[k]
                if t < tb:
                    break
                a = steps[k - 1][1]
                lv = a + (b - a) * min(1.0, (t - tb) / t_ease)
            return lv
        return f

    def lv_at(steps):
        """The whole level at t (for the counter)."""
        def f(t):
            lv = steps[0][1]
            for tb, b in steps[1:]:
                if t >= tb:
                    lv = b
            return lv
        return f

    # ================= take 1 (0 - 3.8): your tail gets bitten
    TA = Track([(-36, 20), (-28, 24), (-20, 23), (-12, 26), (-4, 24), (4, 26)], smooth=True)
    s_a = dist_fn([(0.0, 4.5)], s0=11.0)
    T_BITE = 1.2
    lv_a = lv_steps([(0.0, 5), (T_BITE + 0.1, 3)], 0.12)
    snake(TA, s_a, lambda t: lv_n(lv_a(t)), lambda t: lv_r(lv_a(t)), me_m, 0.0, 3.8,
          gap=lambda t: 0.75 * lv_r(lv_a(t)), taper=0.4, head_mat=me_head, seed=1)

    def me_a(t):
        return TA.at(s_a(t))
    lv_tags(me_a, [(0.0, T_BITE + 0.1, 'Lv 5', 'you'), (T_BITE + 0.1, 3.8, 'Lv 3', 'you')],
            lambda t: 2.0, size=0.6)
    # where my tail tip is when the bite comes
    tail_s = s_a(T_BITE) - (lv_n(5) - 1.6) * 0.75 * lv_r(5)
    XB = TA.at(tail_s)
    fw = TA.dir(tail_s)
    sd = V((fw.y, -fw.x, 0))       # my right-hand side
    bite_tr = Track([XB + sd * 17 + fw * 4, XB + sd * 6 + fw * 1.5, XB + sd * 1.3, XB + sd * 2.6 - fw * 3.5,
                     XB + sd * 8 - fw * 9, XB + sd * 16 - fw * 14], smooth=True)
    # the point on the biter's track nearest my tail
    best, sb0 = 1e9, 0.0
    for s in frange(0, bite_tr.length, 0.05):
        d = (bite_tr.at(s) - XB).length
        if d < best:
            best, sb0 = d, s
    s_bt = dist_fn([(0.0, 6.5)], s0=sb0 - 6.5 * T_BITE)
    lv_bt = lv_steps([(0.0, 24), (T_BITE + 0.1, 26)], 0.12)
    bt_m, _ = rival_mats(0)
    snake(bite_tr, s_bt, lambda t: lv_n(lv_bt(t)), lambda t: lv_r(lv_bt(t)), bt_m, 0.0, 3.8,
          gap=lambda t: 0.75 * lv_r(lv_bt(t)), taper=0.4, head_mat=L.mat('#ff6b6b', rough=0.3), seed=2)
    lv_tags(lambda t: bite_tr.at(s_bt(t)), [(0.0, T_BITE + 0.1, 'Lv 24', 'danger'), (T_BITE + 0.1, 3.8, 'Lv 26', 'danger')],
            lambda t: 2.6)
    for k in range(2):
        fly(orb_m, 0.22, lambda t, k=k: XB + V((0, 0, 0.6)), lambda t: bite_tr.at(s_bt(t)) + V((0, 0, 1.0)),
            T_BITE + 0.03 * k, T_BITE + 0.3 + 0.03 * k)
    burst(XB + V((0, 0, 0.5)), T_BITE, '#ffffff', n=8, r=0.13, speed=3.0, seed=4)

    # everybody else is bigger: big snakes circling round you
    C0 = V((-15, 24.5, 0))
    big = [(11.0, 18, 0.0, 5.5, 1), (14.0, 27, 2.2, -5.0, 2), (17.0, 21, 4.0, 6.0, 4)]
    for R, lv, a0, v, k in big:
        pts = [C0 + V((R * math.cos(a0 + j * math.pi / 4), R * math.sin(a0 + j * math.pi / 4), 0)) for j in range(8)]
        tr = Track(pts, smooth=True, closed=True)
        s_fn = dist_fn([(0.0, abs(v))], s0=40.0)
        mats, _ = rival_mats(k)
        snake(tr, s_fn, lambda t, lv=lv: lv_n(lv), lambda t, lv=lv: lv_r(lv), mats, 2.0, 3.8,
              gap=0.75 * lv_r(lv), taper=0.4, seed=k + 5, rev=v < 0)
        lv_tags(lambda t, tr=tr, s_fn=s_fn: tr.at(s_fn(t)), [(2.0, 3.8, 'Lv %d' % lv, 'danger')],
                lambda t, lv=lv: 2.0 + lv_r(lv))

    # ================= take 2 (4.9 - 14.0): bite back, coins, a head, snake balls
    TD = Track([(-44, 8), (-20, 8), (0, 8), (12, 10.5), (24, 8), (36, 10), (44, 7)], smooth=True, res=16)
    T0D = 4.9
    s_d = dist_fn([(T0D, 6.0)], s0=13.0)
    bites = [(5.9, 1), (6.8, 1), (7.7, 2), (8.6, 2)]
    coins_t = [9.3, 9.55, 9.8, 10.05, 10.3, 10.55]
    T_EAT = 11.6
    R5_LV = 13
    steps = [(0.0, 3)]
    lv = 3
    for tb, g in bites:
        lv += g
        steps.append((tb, lv))
    for tc in coins_t:
        lv += 1
        steps.append((tc, lv))
    # snake balls: R5's body, lying along my path, one level each
    gap5 = 0.75 * lv_r(R5_LV)
    s_head5 = s_d(T_EAT) + 0.6
    ball_s = [s_head5 + (j + 1) * gap5 for j in range(R5_LV)]
    ball_t = [when(s_d, s, T_EAT, 16.0) for s in ball_s]
    for tb in ball_t:
        lv += 1
        steps.append((tb, lv))
    lv_d = lv_steps(steps, 0.15)
    lv_count = lv_at(steps)
    LV_END_D = lv
    snake(TD, s_d, lambda t: lv_n(lv_d(t)), lambda t: lv_r(lv_d(t)), me_m, T0D, 14.0,
          gap=lambda t: 0.75 * lv_r(lv_d(t)), taper=0.4, head_mat=me_head, seed=3)

    def me_d(t):
        return TD.at(s_d(t))

    # rivals crossing in front: I bite their tail tips
    for k, (tb, g) in enumerate(bites):
        X = me_d(tb)
        fw = TD.dir(s_d(tb))
        sd = V((fw.y, -fw.x, 0)) * (1 if k % 2 == 0 else -1)
        lv_k = (16, 20, 22, 19)[k]
        trk = Track([X - sd * 30, X + sd * 30])
        Lk = (lv_n(lv_k) - 1) * 0.75 * lv_r(lv_k)
        s_k = dist_fn([(0.0, 5.0)], s0=30.0 + Lk - 5.0 * tb - 0.3)
        lvk = lv_steps([(0.0, lv_k), (tb, lv_k - g)], 0.1)
        mats, col = rival_mats(k + 1)
        snake(trk, s_k, lambda t, lvk=lvk: lv_n(lvk(t)), lambda t, lvk=lvk: lv_r(lvk(t)), mats, T0D, tb + 2.5,
              gap=lambda t, lvk=lvk: 0.75 * lv_r(lvk(t)), taper=0.4, seed=10 + k)
        lv_tags(lambda t, trk=trk, s_k=s_k: trk.at(s_k(t)),
                [(T0D, tb, 'Lv %d' % lv_k, 'danger'), (tb, tb + 2.5, 'Lv %d' % (lv_k - g), 'danger')],
                lambda t, lv_k=lv_k: 2.0 + lv_r(lv_k))
        for j in range(g):
            fly(orb_m, 0.22, lambda t, X=X: X + V((0, 0, 0.6)), lambda t: me_d(t) + V((0, 0, 1.2)),
                tb + 0.04 * j, tb + 0.28 + 0.04 * j)
        burst(X + V((0, 0, 0.6)), tb, '#ffffff', n=7, r=0.12, speed=3.0, seed=20 + k)
        float_word('+%d' % g, X + V((0, 0, 2.0)), tb + 0.05)
        H.sfx(tb, 'gulp', vol=0.5)

    # gold coins along my path: a level each
    for k, tc in enumerate(coins_t):
        p = me_d(tc)
        c = L.coin((p.x, p.y, 0.75), 0.5)
        L.spin(c, 0.12, axis=2, base=k)
        L.pop(c, T0D, 0.01, 1.0, out=tc - 0.02, out_dur=0.08)
        H.sfx(tc, 'coin')
        burst(p + V((0, 0, 0.8)), tc, '#ffd84d', n=6, r=0.1, speed=2.5, seed=40 + k)
    # a few more coins lying about
    for i in range(14):
        p = me_d(T0D + rnd.uniform(0.2, 9)) + V((rnd.uniform(-8, 8), rnd.choice((-1, 1)) * rnd.uniform(4, 9), 0))
        c = L.coin((p.x, p.y, 0.75), 0.5)
        L.spin(c, 0.1, axis=2, base=i)
        L.pop(c, T0D, 0.01, 1.0, out=14.0, out_dur=0.05)

    # R5 comes head-on. Its label goes red, orange, then green as I grow
    s_5 = dist_fn([(0.0, -5.0)], s0=s_head5 + 5.0 * T_EAT)
    mats5, col5 = rival_mats(6)
    snake(TD, s_5, lambda t: lv_n(R5_LV), lambda t: lv_r(R5_LV), mats5, 8.6, T_EAT, gap=gap5, taper=0.4,
          head_mat=L.mat(col5, rough=0.3), seed=30, rev=True)

    def r5_head(t):
        return TD.at(s_5(t))
    t_or, t_gr = coins_t[3], coins_t[4]        # my level 13, then 14
    lv_tags(r5_head, [(8.6, t_or, 'Lv 13', 'danger'), (t_or, t_gr, 'Lv 13', 'even'), (t_gr, T_EAT, 'Lv 13', 'food')],
            lambda t: 2.0 + lv_r(R5_LV), size=0.8)
    burst(r5_head(T_EAT) + V((0, 0, 0.8)), T_EAT, '#ffffff', n=10, r=0.16, speed=4.0, seed=50)
    for j, (s, tb) in enumerate(zip(ball_s, ball_t)):
        p = TD.at(s) + V((0, 0, 0.55))
        sd = TD.dir(s)
        p += V((sd.y, -sd.x, 0)) * (0.35 * math.sin(j * 2.3))
        b = L.sphere(0.5, p, L.mat([col5, '#ff9ec8'][j % 2], rough=0.22, emit=0.9), seg=20)
        L.pop(b, T_EAT + 0.02 + 0.015 * j, 0.25, 0.5, out=tb - 0.03, out_dur=0.07)
        H.sfx(tb, 'pop', vol=0.28)

    # ================= take 3 (14 - 25.5): big now, a gem, a unicorn
    TF = Track([(-34, -26), (-22, -20), (-10, -24), (2, -18), (14, -22), (24, -14), (28, -2), (24, 10), (14, 16)],
               smooth=True, res=16)
    T0F = 14.0
    LV_F = LV_END_D
    s_f = dist_fn([(T0F, 6.0)], s0=24.0)
    T_GEM = 21.4
    T_UNI = 22.0
    rF = lv_r(LV_F)

    def me_f(t):
        return TF.at(s_f(t))
    snake(TF, s_f, lambda t: lv_n(LV_F), lambda t: rF, me_m, T0F, T_UNI, gap=0.75 * rF, taper=0.4,
          head_mat=me_head, seed=60)
    uni = [L.mat(hsl_hex(i * 0.055, 0.95, 0.72), rough=0.3, emit=0.12) for i in range(40)]
    snake(TF, s_f, lambda t: lv_n(LV_F), lambda t: rF, uni, T_UNI, END, gap=0.75 * rF, taper=0.4,
          head_mat=L.mat('#fff6fb', rough=0.7, emit=0.18), seed=61, head_extra=unicorn_head)
    lv_tags(me_f, [(T0F, None, 'Lv %d' % LV_F, 'you')], lambda t: 2.6 + rF)
    # sparkles trail behind the unicorn
    st_m = L.glow('#fff1a8', 2.5)
    for i in range(16):
        ts = T_UNI + 0.1 + i * 0.2
        p = TF.at(s_f(ts) - lv_n(LV_F) * 0.75 * rF) + V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(0.5, 2.0)))
        st = L.star_mesh(loc=p, m=st_m, scale=0.3, rot=(0, 0, 0))
        L.billboard(st)
        L.pop(st, ts, 0.2, 0.3, out=ts + 0.6, out_dur=0.3)

    # the one that bit you: a green label now, and it runs away
    hf = me_f(14.9)
    fwf = TF.dir(s_f(14.9))
    sdf = V((-fwf.y, fwf.x, 0))           # my left
    run_tr = Track([hf + fwf * 7 + sdf * 18, hf + fwf * 7 + sdf * 7, hf + fwf * 9 + sdf * 3.5,
                    hf + fwf * 14 + sdf * 6, hf + fwf * 20 + sdf * 16, hf + fwf * 26 + sdf * 30], smooth=True)
    s_run = dist_fn([(T0F, 6.0), (14.9, 9.5)], s0=9.4)
    snake(run_tr, s_run, lambda t: lv_n(26), lambda t: lv_r(26), bt_m, T0F, 18.4, gap=0.75 * lv_r(26), taper=0.4,
          head_mat=L.mat('#ff6b6b', rough=0.3), seed=62)
    lv_tags(lambda t: run_tr.at(s_run(t)), [(T0F, 18.4, 'Lv 26', 'food')], lambda t: 2.0 + lv_r(26))
    for i, (lvx, off) in enumerate(((9, (10, -12)), (14, (-6, -14)))):
        o = hf + fwf * off[0] + V((-fwf.y, fwf.x, 0)) * off[1]
        tr = Track([o, o + fwf * 4 - sdf * 6, o + fwf * 10 - sdf * 14], smooth=True)
        s_fn = dist_fn([(T0F, 7.0)], s0=2.0)
        mats, _ = rival_mats(3 + i * 2)
        snake(tr, s_fn, lambda t, lvx=lvx: lv_n(lvx), lambda t, lvx=lvx: lv_r(lvx), mats, T0F, 18.4,
              gap=0.75 * lv_r(lvx), taper=0.4, seed=63 + i)
        lv_tags(lambda t, tr=tr, s_fn=s_fn: tr.at(s_fn(t)), [(T0F, 18.4, 'Lv %d' % lvx, 'food')],
                lambda t, lvx=lvx: 2.0 + lv_r(lvx))

    # a gem under a beam of light
    G = me_f(T_GEM)
    gem = L.empty((G.x, G.y, 1.9), name='Gem')
    a_, b_ = 1.05, 1.05 * 1.35
    L.mesh_from([(a_, 0, 0), (-a_, 0, 0), (0, a_, 0), (0, -a_, 0), (0, 0, b_), (0, 0, -b_)],
                [(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)],
                m=L.mat('#4fb8ff', rough=0.08, emit=0.9), parent=gem)
    L.spin(gem, 0.06, axis=2)
    L.pop(gem, 19.35, 0.35, 1.0, out=T_GEM - 0.03, out_dur=0.08)
    beam = L.empty((G.x, G.y, 17.0), name='Beam')
    L.cone(2.2, 17.0, (0, 0, -8.5), H.veil('#bfe6ff', 0.42), r2=0.8, parent=beam, seg=32)
    L.key(beam, 19.05, scale=(1, 1, 0.0001))
    L.key(beam, 19.3, scale=(1, 1, 1))
    L.key(beam, T_GEM + 0.2, scale=(1, 1, 1))
    L.key(beam, T_GEM + 0.5, scale=(0.0001, 0.0001, 1))
    beam.visible_shadow = False
    for o in beam.children:
        o.visible_shadow = False
    burst(G + V((0, 0, 1.6)), T_GEM, '#9fd8ff', n=12, r=0.15, speed=4.0, seed=70)
    burst(G + V((0, 0, 1.6)), T_GEM, '#ffffff', n=8, r=0.12, speed=3.0, seed=71)

    # ---- camera
    def shot_a(t):
        p, d = me_a(t), TA.dir(s_a(t))
        side = V((-d.y, d.x, 0))
        return (p - d * 2.4 + side * 10.0 + V((0, 0, 4.6)), p - d * 2.2 + V((0, 0, 0.9)))

    def shot_b(t):
        k = H.span(t, 2.0, 3.8)
        m = me_a(t)
        return (m + V((0, -13.5 - 2 * k, 11.5 + 2 * k)), m + V((0, 0.8, 0)))

    def shot_d(t):
        p = me_d(t)
        d = TD.dir(s_d(t))
        z = lv_r(lv_d(t))
        k = H.span(t, 9.4, 10.4) * (1 - H.span(t, 11.2, 11.7))     # look up the road at the head-on snake
        return (p - d * (8 + 2 * z) + V((0, 0, 4.5 + 2.5 * z)), p + d * (1.5 + 4.5 * k) + V((0, 0, 0.5 + 0.8 * k)))

    def shot_balls(t):
        k = H.span(t, 11.7, 14.0)
        p = TD.at(s_head5 + 4.5 + 2.5 * k)
        d = TD.dir(s_head5 + 4)
        side = V((d.y, -d.x, 0))
        return (p + side * 11 - d * 4 + V((0, 0, 7.5)), p + V((0, 0, 0.5)))

    def shot_f(t):
        p = smooth(me_f, t, 0.8, 6)
        d = smooth(lambda u: TF.dir(s_f(u)), t, 0.8, 6).normalized()
        a = math.atan2(d.y, d.x) + 2.4 - 0.15 * (t - T0F)
        return (p + V((15 * math.cos(a), 15 * math.sin(a), 11)), p + d * 4 + V((0, 0, 0.5)))

    def shot_g(t):
        p, d = me_f(t), TF.dir(s_f(t))
        side = V((-d.y, d.x, 0))
        k = H.span(t, 18.5, T_GEM)
        look = H.lerp(G + V((0, 0, 5.0)), G + V((0, 0, 1.2)), k)
        return (p - d * 9.5 + side * 4.0 + V((0, 0, 7.0 - 1.0 * k)), look)

    def shot_h(t):
        p, d = me_f(t), TF.dir(s_f(t))
        side = V((-d.y, d.x, 0))
        k = H.span(t, T_UNI, END)
        ang = 0.95 - 0.45 * k
        off = d * (10.5 * math.cos(ang)) + side * (10.5 * math.sin(ang)) + V((0, 0, 3.8))
        return (p + off, p + V((0, 0, 0.9)) - d * 3.0)

    H.shots((0.0, shot_a), (2.0, shot_b), (T0D, shot_d), (11.75, shot_balls), (T0F, shot_f), (18.5, shot_g),
            (T_UNI, shot_h))

    # ---- the hook: CHOMP, and everyone is bigger
    H.sfx(T_BITE, 'gulp', vol=0.8)
    H.punch(T_BITE, 1.15, 0.3)
    H.shake(T_BITE, 0.4, 0.022)
    H.slam('CHOMP!', T_BITE + 0.02, 2.0, x=-1.5, y=2.2, size=2.3, sound='hit', spoken='Chomp!')
    H.hush(2.05, 3.8, drop=False)
    H.overlay(2.05, 3.8)
    H.sfx(2.15, 'sad')
    H.slam("EVERYONE'S\nBIGGER!", 2.45, 3.75, y=2.3, size=1.5, sound='scratch', hit=False, spoken="Everyone's bigger!")
    H.card('BITE BACK!', 3.8, T0D, sound='drop', spoken='Bite back!')

    # ---- how to play: drag to steer, bite tails
    hand = H.hand(scale=0.72)
    L.pop(hand, T0D + 0.05, 0.25, 0.72, out=8.85, out_dur=0.2)
    path = [(5.05, 4.0, -0.7), (5.9, 5.1, 0.1), (6.8, 4.1, 0.9), (7.7, 5.3, 0.4), (8.6, 4.5, -0.4)]
    for tt, x, y in path:
        L.key(hand, tt, loc=(x, y, 1.2))
    H.tap(hand, 5.2, 4.0, -0.7, hold=3.4)
    L.caption('Drag to steer!', 5.0, 6.9, spoken='Drag to steer!')
    L.caption('Bite their tails!', 6.95, 8.9, spoken='And bite their tails!')
    H.counter('LEVEL %d', lambda t: lv_count(t) if t < T0F else LV_F, T0D, 18.4)

    # ---- coins, a label turns green, a head, snake balls
    L.caption('Every coin is a level!', 9.0, 10.45, spoken='Every coin is a level!')
    H.sfx(t_gr, 'ding')
    H.slam('GREEN MEANS GO!', 10.7, 11.55, y=-2.6, size=1.8, sound='hit', hit=False, spoken='Green means go!')
    H.sfx(T_EAT, 'gulp', vol=0.9)
    H.sfx(T_EAT, 'boom')
    H.flash(T_EAT)
    H.punch(T_EAT, 1.2, 0.4)
    H.shake(T_EAT, 0.5, 0.03)
    H.slam('SNAKE BALLS!', 11.95, 13.1, y=1.8, size=2.1, sound='hit', spoken='Snake balls!')
    H.slam('+%d!' % R5_LV, ball_t[-1] + 0.05, 13.95, x=3.2, y=1.4, size=2.4, sound='boom', tilt=-0.1)
    H.sfx(ball_t[-1] + 0.05, 'levelup')

    # ---- the payoff: the biter is smaller now; achievements pay stars
    H.slam("WHO'S BIG NOW?", 14.2, 15.6, y=2.0, size=2.0, sound='boom', spoken="Who's big now?")
    H.sfx(14.95, 'whoosh', vol=0.3)
    L.caption('Achievements pay star coins!', 15.75, 18.4, spoken='Achievements pay star coins!')
    for k, (tt, txt) in enumerate(((16.0, 'LEVEL 10!  +5 STARS'), (16.75, 'FIRST BITE!  +5 STARS'),
                                   (17.5, 'LEVEL 20!  +10 STARS'))):
        L.caption(txt, tt, tt + 0.78, y=2.3, size=0.75, plate='#f59f00')
        H.sfx(tt + 0.05, 'levelup')
    H.counter('STARS %d', lambda t: 0 + (5 if t >= 16.05 else 0) + (5 if t >= 16.8 else 0) + (10 if t >= 17.55 else 0),
              15.85, 18.4, x=5.4, plate='#f59f00')

    # ---- the cliffhanger: the music stops, a beam of light, a gem
    H.hush(18.5, T_UNI, drop=True)
    L.caption("Wait... what's that light?", 18.6, 20.35, spoken="Wait. What's that light?")
    H.sfx(19.05, 'zap', vol=0.35)
    H.sfx(19.1, 'riser', dur=1.4)
    H.shake(19.3, 0.3, 0.012)
    H.slam('A GEM!', 20.55, 21.4, y=2.2, size=2.6, sound='hit', spoken='A gem!')
    H.sfx(T_GEM, 'sparkle')
    H.flash(T_GEM, '#bfe6ff', strength=1.0)
    H.counter('GEMS %d', lambda t: 1 if t >= T_GEM else 0, 20.6, T_UNI + 0.2, x=5.4, plate='#1c7ed6')

    # ---- the challenge: a unicorn
    H.flash(T_UNI, '#ffd6ec', frames=3, strength=1.3)
    H.sfx(T_UNI, 'sparkle')
    H.shake(T_UNI, 0.3, 0.014)
    L.caption('Gems buy skins!', T_UNI + 0.25, END - 0.1, x=3.6, y=3.3, size=0.85, plate='#d6336c')
    H.slam('CAN YOU BE\nA UNICORN?', 22.1, END - 0.15, y=-2.05, size=1.6, sound=None, spoken='Can you be a unicorn?')
    h2 = H.hand(scale=0.7)
    L.pop(h2, 22.6, 0.25, 0.7, out=END - 0.2, out_dur=0.15)
    for tt, x, y in ((22.6, 7.0, 0.6), (23.1, 5.0, 1.0), (23.8, 6.0, 1.7), (24.5, 5.0, 2.0), (25.2, 5.8, 1.2)):
        L.key(h2, tt, loc=(x, y, 1.2))
    H.tap(h2, 23.15, 5.0, 1.0, hold=2.0)


# ================================================================ Alien
# Story: BLAST OFF! to Saturn - the Hopper reaches the edge of its teal range
# band: TOO FAR! - NEW PLAN: tap Mars, press launch, land and dig elements,
# sell them (prices go up) - a bigger rocket reaches the belt, an icy rock:
# WATER! water makes fuel, the range grows - an Orbital Outpost reaches
# Saturn: WE MADE IT! - the music stops: a warp saucer - can you reach the
# stars?

def annulus(r0, r1, loc=(0, 0, 0), m='#ffffff', rot=(0, 0, 0), parent=None, seg=96):
    """A flat ring (a disc when r0 is 0) in XY."""
    verts, faces = [], []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        verts.append((r0 * math.cos(a), r0 * math.sin(a), 0.0))
        verts.append((r1 * math.cos(a), r1 * math.sin(a), 0.0))
    for i in range(seg):
        j = (i + 1) % seg
        faces.append((2 * i, 2 * j, 2 * j + 1, 2 * i + 1))
    return L.mesh_from(verts, faces, loc, m, rot, parent)


def hud_of(P, cam, tgt):
    """Where a world point shows on the HUD (16 x 9, (0, 0) in the middle)
    for a camera at cam looking at tgt (no shake or punch)."""
    cam, tgt, P = V(cam), V(tgt), V(P)
    f = (tgt - cam).normalized()
    r = f.cross(V((0, 0, 1))).normalized()
    u = r.cross(f)
    d = P - cam
    z = d.dot(f)
    k = L.LENS / 36.0 * 16.0
    return (d.dot(r) / z * k, d.dot(u) / z * k)


def polar(R, deg, z=0.0):
    a = math.radians(deg)
    return V((R * math.cos(a), R * math.sin(a), z))


def patches(root, r, color, n, rc, seed, lift=1.015):
    """Flat-ish patches (land, clouds, dark rock) on a planet of radius r."""
    rnd = random.Random(seed)
    m = L.mat(color, rough=0.8)
    for _ in range(n):
        th = rnd.uniform(0, 2 * math.pi)
        ph = rnd.uniform(-1.1, 1.1)
        d = V((math.cos(ph) * math.cos(th), math.cos(ph) * math.sin(th), math.sin(ph)))
        k = rc * rnd.uniform(0.7, 1.2)
        L.sphere(k * r, d * (lift - k) * r, m, root, seg=16)


def bands(root, r, colors, k=0.055):
    """Coloured stripes round a gas giant."""
    for i, col in enumerate(colors):
        lat = -1.0 + 2.0 * (i + 0.5) / len(colors)
        lat *= 0.95
        L.torus(r * math.cos(lat) * 0.995, r * k, (0, 0, r * math.sin(lat)), L.mat(col, rough=0.7), parent=root, seg=48)


def el_tile(sym, color, loc, s=1.0):
    """An element tile (like the game's), turned to the camera."""
    root = L.empty(V(loc), name='Tile')
    face = L.empty((0, 0, 0), root, rot=(math.pi / 2, 0, 0))
    L.box((0.9 * s, 0.9 * s, 0.16 * s), (0, 0, 0), L.mat(color, rough=0.4, emit=0.45), bevel=0.1 * s, parent=face)
    L.text(sym, 0.5 * s, (0, -0.05 * s, 0.09 * s), L.toon(L.INK, 1.0), 'chewy', extrude=0.05, rot=(0, 0, 0), parent=face)
    c = root.constraints.new('TRACK_TO')
    c.target = L.Ctx.cam
    c.track_axis = 'TRACK_NEGATIVE_Y'
    c.up_axis = 'UP_Z'
    return root


def station(parent=None, s=1.0):
    """The game's Orbital Outpost: a drum, two blue solar wings and a dish."""
    r = L.empty((0, 0, 0), parent, name='Station')
    L.cyl(0.3 * s, 0.66 * s, (0, 0, 0), L.mat('#e8edf5', rough=0.35, metal=0.5, emit=0.08), parent=r)
    pm = L.mat('#2a5bd7', rough=0.4, emit=0.3)
    for sx in (-1, 1):
        L.box((1.5 * s, 0.36 * s, 0.05 * s), (sx * 1.05 * s, 0, 0), pm, bevel=0.01, parent=r)
        L.cyl(0.03 * s, 0.3 * s, (sx * 0.38 * s, 0, 0), '#adb5bd', (0, math.pi / 2, 0), r)
    L.cone(0.17 * s, 0.13 * s, (0, 0, 0.42 * s), L.mat('#ffffff', rough=0.3), (math.pi, 0, 0), r)
    return r


def saucer(parent=None, s=1.0):
    """The game's warp saucer: a silver disc, a teal dome, a ring of lights."""
    r = L.empty((0, 0, 0), parent, name='Saucer')
    L.sphere(0.5, (0, 0, 0), L.mat('#c9d3e0', rough=0.3, metal=0.45, emit=0.12), r, seg=40,
             scale=(0.5 * s, 0.5 * s, 0.12 * s))
    L.sphere(0.2 * s, (0, 0, 0.06 * s), L.mat('#7dffe0', rough=0.15, emit=0.9), r, seg=24)
    for i in range(10):
        a = 2 * math.pi * i / 10
        L.sphere(0.04 * s, (0.44 * s * math.cos(a), 0.44 * s * math.sin(a), -0.005 * s),
                 L.glow('#ffd23a' if i % 2 else '#ff5fd2', 5), r, seg=8)
    return r


def flyer(rk_s, trim, name='Ship'):
    """A rocket lying along a holder's +Y (for flying across the plane).
    Returns (holder, flame)."""
    hd = L.empty((0, 0, -50), name=name)
    rk, flame = EX.rocket((0, -1.6 * rk_s, 0), rk_s, body='#f2f4f8', trim=trim, parent=hd)
    rk.rotation_euler = (-math.pi / 2, 0, 0)
    return hd, flame


@ad('alien-3d', title='Alien', url='alien-3d/', icon='alien-3d', tint='#4c2a9e', tint2='#7048e8',
    seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook='Find all 118 elements!',
    end_voice="Play Alien now. It's free!",
    music=dict(bpm=110, root=57, minor=True, seed=2, lead='saw'),
    bloom=dict(threshold=0.8, strength=0.7, size=0.7), poster=15.6)
def alien_story():
    L.sky('#05061a', '#140f3a', ambient='#3b3a6a', strength=0.8)
    L.sun((0.7, 0.1, 0.5), energy=3.6, color='#fff4e0')
    rnd = random.Random(21)
    sm = L.glow('#ffffff', 3)
    for i in range(420):
        th = rnd.uniform(0, 2 * math.pi)
        ph = rnd.uniform(-1.2, 1.3)
        R = 320
        L.sphere(rnd.uniform(0.6, 1.5), (R * math.cos(th) * math.cos(ph), R * math.sin(th) * math.cos(ph), R * math.sin(ph)),
                 sm, seg=8)

    # ---- the Solar System on a plane (distances squeezed, like a map)
    E, M, W, S, J = polar(10, -100), polar(14, -72), polar(20, -52), polar(36, -30), polar(28, 205)
    L.sphere(3.0, (0, 0, 0), L.glow('#ffd43b', 6), seg=40)
    L.sphere(3.5, (0, 0, 0), H.veil('#ffa94d', 0.25), seg=40)
    om = L.glow('#6c6fa8', 0.9)
    for R in (10, 14, 28, 36):
        L.torus(R, 0.035, (0, 0, 0), om, seg=192)
    rE = 1.4
    earth = L.empty(E, name='Earth')
    L.sphere(rE, (0, 0, 0), L.mat('#2f74d0', rough=0.5, emit=0.1), earth, seg=48)
    patches(earth, rE, '#4caf50', 8, 0.36, 3)
    patches(earth, rE, '#ffffff', 6, 0.22, 4, lift=1.03)
    L.spin(earth, 0.01)
    mars = L.empty(M, name='Mars')
    L.sphere(0.95, (0, 0, 0), L.mat('#d9653b', rough=0.7, emit=0.06), mars, seg=40)
    patches(mars, 0.95, '#a9442c', 7, 0.3, 5)
    sat = L.empty(S, rot=(0.47, 0.1, 0), name='Saturn')
    rS = 2.6
    L.sphere(rS, (0, 0, 0), L.mat('#e8d29f', rough=0.6, emit=0.06), sat, seg=48)
    bands(sat, rS, ['#d8bd88', '#efdcae', '#c7a46e', '#e8d29f', '#c7a46e', '#efdcae', '#d8bd88'])
    annulus(rS * 1.25, rS * 2.3, (0, 0, 0), L.mat('#e6d3a3', rough=0.6, emit=0.15), parent=sat, seg=128)
    jup = L.empty(J, rot=(0.1, 0, 0), name='Jupiter')
    L.sphere(3.2, (0, 0, 0), L.mat('#e2c8a0', rough=0.6, emit=0.05), jup, seg=48)
    bands(jup, 3.2, ['#a8774f', '#f3e6cc', '#c99a6b', '#e9d9bd', '#8c5b3d', '#e2c8a0', '#c99a6b'])
    L.sphere(0.6, (0.8, -2.9, -0.9), L.mat('#c0573a', rough=0.6), jup, seg=16, scale=(0.75, 0.3, 0.45))
    # the asteroid belt
    rock_c = ['#5a534c', '#b59b77', '#a8b8cc', '#6a4234']
    for i in range(240):
        a = rnd.uniform(0, 2 * math.pi)
        R = rnd.uniform(18, 22.5)
        p = V((R * math.cos(a), R * math.sin(a), rnd.uniform(-0.4, 0.4)))
        if (p - W).length < 2.2:
            continue
        k = rnd.uniform(0.12, 0.38)
        L.sphere(1, p, L.mat(rnd.choice(rock_c), rough=0.9, emit=0.05), seg=8,
                 scale=(k * rnd.uniform(0.8, 1.4), k * rnd.uniform(0.8, 1.3), k * rnd.uniform(0.6, 1.0)))
    # the icy rock
    wr = L.empty(W, name='IcyRock')
    L.sphere(1, (0, 0, 0), L.mat('#5a534c', rough=0.9, emit=0.05), wr, seg=20, scale=(1.0, 0.85, 0.7))
    for q in ((0.55, -0.5, 0.3), (-0.4, -0.55, 0.25), (0.1, -0.3, 0.6)):
        L.sphere(0.32, q, L.mat('#bde8ff', rough=0.2, emit=0.35), wr, seg=12)
    L.spin(wr, 0.012)

    # the teal range band: how far the chosen vessel flies from your bases
    reach = L.empty((0, 0, 0), name='Reach')
    annulus(0.0, 1.0, (0, 0, -0.06), H.veil('#3cf0c8', 0.1), parent=reach, seg=128)
    L.torus(1.0, 0.009, (0, 0, 0), L.glow('#3cf0c8', 2.6), parent=reach, seg=192)
    reach_steps = [(0.0, 16.5), (11.1, 22.3), (12.85, 28.0), (14.3, 40.0)]

    def reach_r(t):
        r = reach_steps[0][1]
        for (ta, a), (tb, b) in zip(reach_steps, reach_steps[1:]):
            if t >= tb:
                r = a + (b - a) * H.ease(H.clamp01((t - tb) / 0.55))
        return r
    L.bake(reach, lambda t: {'loc': (0, 0, 0), 'scale': reach_r(t) if 1.5 <= t < 18.5 else 0.0001}, 0.0, END,
           scale=True)

    # ================= the hook: BLAST OFF, then TOO FAR
    T_GO, T_BONK, T0 = 0.3, 2.75, 4.9
    rk0, fl0 = EX.rocket((0, 0, 0), 0.2, body='#f2f4f8', trim='#ff4d5e')
    top = E + V((0, 0, rE - 0.02))

    def rise(t):
        return 0.5 * 7.0 * max(0.0, t - T_GO) ** 2
    L.bake(rk0, lambda t: {'loc': top + V((0, 0, rise(t))), 'scale': 1.0 if t < 1.55 else 0.0001}, 0.0, 1.7,
           scale=True)
    L.pop(fl0, 0.12, 0.2, 1.0)
    L.wobble(fl0, 0.08, 1.4, axis=0)
    for i in range(9):
        a = i * 2 * math.pi / 9
        pf = L.sphere(0.13, top + V((0.25 * math.cos(a), 0.25 * math.sin(a), 0.05)), L.mat('#dee2e6', rough=1), seg=12)
        L.pop(pf, T_GO + 0.02 * i, 0.5, 0.13 * rnd.uniform(0.9, 1.5), out=1.4, out_dur=0.3)

    d = (S - E).normalized()
    side = V((-d.y, d.x, 0))
    Eb = E.dot(d)
    u_edge = -Eb + math.sqrt(Eb * Eb - (E.length ** 2 - 16.5 ** 2))
    X = E + d * u_edge + V((0, 0, 0.6))
    hb, flb = flyer(0.2, '#ff4d5e', 'Hopper')

    def hop(t):
        if t < T_BONK:
            return X - d * 5.0 * (T_BONK - t)
        if t < 3.45:
            return X - d * 0.45 * H.ease(H.clamp01((t - T_BONK) / 0.25))
        return X - d * (0.45 + 2.2 * (t - 3.45))

    def hop_rot(t):
        yaw = yaw_of(d) + math.pi * H.ease(H.span(t, 3.05, 3.45))
        wob = 0.35 * math.sin(28 * (t - T_BONK)) * math.exp(-4 * (t - T_BONK)) if t > T_BONK else 0.0
        return (wob, 0, yaw)
    L.bake(hb, lambda t: {'loc': hop(t) if 1.5 <= t < 3.85 else V((0, 0, -50)), 'rot': hop_rot(t)}, 1.4, 3.9,
           rot=True)
    L.key(flb, T_BONK, scale=1.0)
    L.key(flb, T_BONK + 0.06, scale=0.3)
    L.key(flb, T_BONK + 0.1, scale=0.8)
    L.key(flb, T_BONK + 0.16, scale=0.0001)
    L.key(flb, 3.4, scale=0.0001)
    L.key(flb, 3.5, scale=0.8)
    # the edge of the band flashes red, and a red X over Saturn
    edge = L.torus(16.5, 0.16, (0, 0, 0.05), L.glow('#ff3b4e', 3.0), seg=192)
    L.pop(edge, T_BONK, 0.15, 16.5, out=3.75, out_dur=0.1)
    xs = L.empty(S - d * 4.5 + V((0, 0, 0.8)), name='RedX')
    for a in (0.785, -0.785):
        L.box((3.6, 0.6, 0.1), (0, 0, 0), L.glow('#ff3b4e', 3.0), bevel=0.05, rot=(0, 0, a), parent=xs)
    L.billboard(xs)
    L.pop(xs, T_BONK + 0.1, 0.25, 1.0, out=3.75, out_dur=0.1)

    # ================= how to play: tap Mars, press launch
    Tc = M + V((-1.6, -3.4, 0))
    camC = Tc + V((0, -10.5, 13.5))
    T_MARS, T_LAUNCH, T_LAND = 5.35, 6.05, 6.95
    sel = L.torus(1.5, 0.07, (M.x, M.y, 0), L.glow('#3cf0c8', 3.0), seg=64)
    L.pop(sel, T_MARS, 0.25, 1.5, out=7.0, out_dur=0.05)
    dEM = (M - E).normalized()
    hm, flm = flyer(0.2, '#ff4d5e', 'HopperMars')
    a0, a1 = E + dEM * (rE + 0.4), M - dEM * 1.25

    def to_mars(t):
        k = H.ease(H.span(t, T_LAUNCH + 0.05, T_LAND))
        return a0.lerp(a1, k) + V((0, 0, 0.5 + 1.6 * math.sin(math.pi * k)))
    L.bake(hm, lambda t: {'loc': to_mars(t) if T_LAUNCH <= t < 7.0 else V((0, 0, -50)),
                          'rot': (0, 0, yaw_of(dEM))}, T_LAUNCH - 0.1, 7.05, rot=True)
    mx, my = hud_of(M, camC, Tc)
    pad = L.empty((4.6, -0.7, 0.3), L.Ctx.hud, name='LaunchBtn')
    L.pill(3.6, 1.15, (0, 0, -0.05), L.toon('#1f9d55', 0.9), pad, 0.12)
    L.text('LAUNCH', 0.62, (0, -0.02, 0.06), L.toon('#ffffff', 0.9), 'chewy', extrude=0.05, rot=(0, 0, 0), parent=pad,
           outline=L.INK, outline_w=0.06)
    L.hud_obj(pad)
    L.pop(pad, 5.55, 0.25, 1.0, out=6.6, out_dur=0.15)
    L.key(pad, T_LAUNCH - 0.05, scale=1.0)
    L.key(pad, T_LAUNCH + 0.03, scale=0.88)
    L.key(pad, T_LAUNCH + 0.15, scale=1.0)
    hand = H.hand(scale=0.72)
    L.pop(hand, 4.95, 0.25, 0.72, out=6.75, out_dur=0.2)
    L.key(hand, 4.95, loc=(mx + 2.2, my - 0.8, 1.2))
    L.key(hand, T_MARS - 0.15, loc=(mx, my, 1.2))
    H.tap(hand, T_MARS, mx, my)
    L.key(hand, T_MARS + 0.25, loc=(mx, my, 1.2))
    L.key(hand, T_LAUNCH - 0.15, loc=(4.6, -0.7, 1.2))
    H.tap(hand, T_LAUNCH, 4.6, -0.7)

    # ---- the landing site on Mars, far away (only shown while we are there)
    MS = V((0, 600, 0))
    before_ms = set(bpy.data.objects)
    L.disc(90, MS, L.mat('#c0573a', rough=0.95))
    for i in range(16):
        a = rnd.uniform(0, 2 * math.pi)
        dd = rnd.uniform(4, 30)
        L.sphere(1, MS + V((dd * math.cos(a), dd * math.sin(a), -0.2)), L.mat('#a9442c', rough=1), seg=12,
                 scale=(rnd.uniform(0.6, 2.0), rnd.uniform(0.6, 2.0), rnd.uniform(0.3, 0.8)))
    L.sphere(5.0, MS + V((-18, 75, 14)), L.mat('#2f74d0', rough=0.5, emit=0.25), seg=32)
    for i in range(140):
        th = rnd.uniform(0.2, math.pi - 0.2)
        ph = rnd.uniform(0.02, 1.2)
        L.sphere(rnd.uniform(0.3, 0.8), MS + V((160 * math.cos(th) * math.cos(ph), 160 * math.sin(th) * math.cos(ph),
                                                 160 * math.sin(ph))), sm, seg=8)
    lr, lfl = EX.rocket((0, 0, 0), 0.9, body='#f2f4f8', trim='#ff4d5e')
    LZ = MS + V((2.8, 1.6, 0))
    L.bake(lr, lambda t: {'loc': LZ + V((0, 0, 6.0 * (1 - H.ease(H.span(t, 7.0, 7.4)))))}, 6.95, 7.5)
    L.key(lfl, 7.38, scale=1.0)
    L.key(lfl, 7.5, scale=0.0001)
    for i in range(8):
        a = i * 2 * math.pi / 8
        pf = L.sphere(0.4, LZ + V((0.9 * math.cos(a), 0.9 * math.sin(a), 0.2)), L.mat('#e8b4a0', rough=1), seg=10)
        L.pop(pf, 7.38 + 0.02 * i, 0.4, 0.4 * rnd.uniform(0.8, 1.3), out=8.4, out_dur=0.4)
    for i, (x, y) in enumerate(((-1.5, -0.8), (0.8, -1.2))):
        a = EX.astronaut(MS + V((x, y, 0)), 0.9)
        L.sphere(1, (0, -0.25, 1.19), L.mat('#ffc947', rough=0.15, emit=0.6), a, seg=16, scale=(0.2, 0.1, 0.15))
        L.pop(a, 7.5 + 0.2 * i, 0.3, 1.0)
        L.bob(a, 0.12, 0.35, phase=i)
    L.disc(0.9, MS + V((-0.3, 0.6, 0.03)), L.mat('#2b1a14', rough=1), seg=24)
    T1 = {1: '#a3b1c4', 2: '#5fd38d', 3: '#3cc7d6', 5: '#a77bff'}
    mars_els = [('Fe', 1), ('O', 1), ('Si', 1), ('Mg', 1), ('Ca', 1)]
    el_times = []
    for i, (sym, tier) in enumerate(mars_els):
        t0 = 7.85 + 0.25 * i
        el_times.append(t0)
        tl = el_tile(sym, T1[tier], MS, 1.0)
        tgt = MS + V((-2.4 + 1.2 * i, -0.6, 2.7))
        hole = MS + V((-0.3, 0.6, 0.3))
        L.bake(tl, lambda t, t0=t0, tgt=tgt, hole=hole, i=i: {
            'loc': hole.lerp(tgt, H.ease(H.span(t, t0, t0 + 0.4))) + V((0, 0, 0.12 * math.sin(3 * t + i)))},
            t0 - 0.05, 9.4)
        t_sell = 9.2 + 0.12 * i
        L.pop(tl, t0, 0.3, 1.0, out=t_sell, out_dur=0.12)
        burst(tgt, t_sell + 0.05, '#ffd84d', n=6, r=0.1, speed=2.5, seed=80 + i)
        H.sfx(t0, 'ding', vol=0.12)
        H.sfx(t_sell + 0.05, 'coin')
    ms_root = L.empty(MS, name='MarsSet')
    for o in set(bpy.data.objects) - before_ms:
        if o.parent is None and o is not ms_root:
            o.parent = ms_root
            o.matrix_parent_inverse = Matrix.Translation(-MS)
    show(ms_root, 7.0, 11.0)
    # a price that is rising: a sticker with a green arrow
    tag_p = L.empty((4.7, 1.3, 0.4), L.Ctx.hud, name='PriceUp')
    L.pill(3.2, 1.4, (0, 0, -0.05), L.toon('#ffffff', 0.95), tag_p, 0.1)
    L.box((1.0, 1.0, 0.1), (-0.65, 0, 0.05), L.toon('#a3b1c4', 0.9), bevel=0.12, parent=tag_p)
    L.text('Fe', 0.55, (-0.65, -0.03, 0.12), L.toon(L.INK, 1.0), 'chewy', extrude=0.04, rot=(0, 0, 0), parent=tag_p)
    hud_arrow(tag_p, (0.75, 0.0, 0.1), 0.0, 1.0, L.toon('#2fbf6b', 0.9))
    L.hud_obj(tag_p)
    L.pop(tag_p, 10.0, 0.3, 1.0, out=10.85, out_dur=0.15)

    # ================= the belt: a bigger rocket, an icy rock, water
    dEW = (W - E).normalized()
    hk, flk = flyer(0.22, '#ffa94d', 'Kestrel')
    k0, k1 = W - dEW * 9.0 + V((0, 0, 0.6)), W - dEW * 1.05 + V((0, 0, 0.35))
    T_KL = 11.85
    L.bake(hk, lambda t: {'loc': k0.lerp(k1, H.ease(H.span(t, 11.0, T_KL))) if t >= 10.95 else V((0, 0, -50)),
                          'rot': (0, 0, yaw_of(dEW))}, 10.9, 14.05, rot=True)
    L.key(flk, T_KL, scale=1.0)
    L.key(flk, T_KL + 0.15, scale=0.0001)
    T_WATER = 12.0
    burst(W + V((0, 0, 0.8)), T_WATER, '#5ad1ff', n=16, r=0.16, speed=4.0, seed=90, life=0.7)
    burst(W + V((0, 0, 0.8)), T_WATER + 0.1, '#ffffff', n=8, r=0.1, speed=3.0, seed=91)
    for i, (sym, tier) in enumerate((('C', 1), ('Ni', 2))):
        t0 = 12.35 + 0.2 * i
        el_times.append(t0)
        tl = el_tile(sym, T1[tier], W + V((-0.8 + 1.6 * i, -0.3, 2.0)), 1.0)
        L.pop(tl, t0, 0.3, 1.0, out=14.0, out_dur=0.05)
        H.sfx(t0, 'ding', vol=0.12)

    # ================= Saturn: an Orbital Outpost
    st = station(None, 1.6)
    T_ARR = 15.2
    s0 = W + V((3.0, 0.5, 1.5))

    def orbit_p(t):
        a = math.radians(-170) + 0.42 * (t - T_ARR)
        return S + V((7.6 * math.cos(a), 7.6 * math.sin(a), 1.1))

    def st_loc(t):
        if t < 14.0:
            return V((0, 0, -50))
        if t < T_ARR:
            return s0.lerp(orbit_p(T_ARR), H.ease(H.span(t, 14.0, T_ARR)))
        return orbit_p(t)
    L.bake(st, lambda t: {'loc': st_loc(t), 'rot': (0.25, 0.0, 0.3 * t)}, 13.9, END, rot=True)
    for i, (sym, tier) in enumerate((('H', 1), ('He', 2), ('Ne', 3), ('Ar', 3), ('Kr', 5))):
        t0 = 16.0 + 0.3 * i
        el_times.append(t0)
        a = math.radians(-150 + 22 * i)
        tl = el_tile(sym, T1[tier], S + V((5.0 * math.cos(a) - 1.0, 5.0 * math.sin(a) - 2.5, 4.2 + 0.4 * (i % 2))), 1.2)
        L.pop(tl, t0, 0.3, 1.0, out=18.45, out_dur=0.05)
        H.sfx(t0, 'ding', vol=0.12)

    # ================= the cliffhanger: a warp saucer
    camG0 = S + polar(16.5, -128, 6.0)

    def camG(t):
        a = -128 + 26 * H.span(t, 14.0, 18.5, smooth=False)
        return S + polar(16.5, a, 6.0), S + V((-1.5, 0, 0.3))

    def camH(t):
        k = H.ease(H.span(t, 18.5, 20.2))
        c0, g0 = camG(18.5)
        return c0.lerp(V((6, -92, 64)), k), g0.lerp(V((6, -6, 0)), k)
    ch, gh = camH(20.3)
    fH = (gh - ch).normalized()
    rH = fH.cross(V((0, 0, 1))).normalized()
    uH = rH.cross(fH)
    Q = ch + fH * 15.0 - uH * 0.9
    STAR = V((150, 280, 120))
    camI0 = V((-12, -80, 24))
    fs = (STAR - camI0).normalized()
    rs = fs.cross(V((0, 0, 1))).normalized()
    us = rs.cross(fs)
    tgtI = camI0 + (fs - rs * 0.245 - us * 0.13) * 100

    def camI(t):
        k = H.span(t, 22.0, END, smooth=False)
        return camI0 + fs * 2.5 * k, tgtI + fs * 2.5 * k
    fI = (tgtI - camI0).normalized()
    rI = fI.cross(V((0, 0, 1))).normalized()
    uI = rI.cross(fI)
    PI0 = camI0 + fI * 10 - rI * 1.6 - uI * 0.9

    sc = saucer(None, 3.6)

    def sc_loc(t):
        if t < 19.4:
            return V((0, 0, -80))
        if t < 20.3:
            k = H.ease(H.span(t, 19.4, 20.3))
            return (Q - rH * 24 + uH * 7).lerp(Q, k)
        if t < 21.3:
            return Q + uH * 0.25 * math.sin(4 * (t - 20.3))
        if t < 22.0:
            k = H.span(t, 21.3, 21.95, smooth=False)
            return Q + (rH * 30 + uH * 18 + fH * 40) * k * k
        k = H.span(t, 22.0, END, smooth=False)
        return PI0.lerp(STAR, k ** 2.6)
    L.bake(sc, lambda t: {'loc': sc_loc(t), 'rot': (0.12, 0, 0.9 * t)}, 19.3, END, rot=True)
    # the far star
    L.sphere(14, STAR, L.glow('#fff6d8', 7), seg=24)
    sp = L.empty(STAR, name='StarRays')
    for a in (0.0, math.pi / 2):
        L.box((70, 2.2, 0.2), (0, 0, 0), L.glow('#fff1c4', 4), bevel=0.0, rot=(0, 0, a), parent=sp)
    L.billboard(sp)
    L.drive(sp, 'scale', 0, '1+0.12*sin(frame*0.35)')
    L.drive(sp, 'scale', 1, '1+0.12*sin(frame*0.35)')

    # ---- camera
    def shotA(t):
        z = rise(t)
        return (E + V((2.8, -3.8, 1.9 + 0.5 * z)), E + V((0, 0, rE + 0.1 + 0.7 * z)))

    def shotB(t):
        p = hop(min(t, T_BONK))
        return (p - d * 7.0 + side * 2.2 + V((0, 0, 2.4)), p + d * 9.0 + V((0, 0, 0.3)))

    def shotC(t):
        return (camC, Tc)

    def shotD(t):
        k = H.span(t, 7.0, 11.0, smooth=False)
        return (MS + V((1.4 - 0.8 * k, -9.2 + 1.2 * k, 3.0)), MS + V((0, 0, 1.6)))

    def shotF(t):
        k = H.span(t, 11.0, 14.0, smooth=False)
        return (W + V((-7.5 + 1.5 * k, -8.5, 6.5)), W + V((-1.5, 1.5, 0)))

    H.shots((0.0, shotA), (1.55, shotB), (T0, shotC), (7.0, shotD), (11.0, shotF), (14.0, camG),
            (18.5, camH), (22.0, camI))

    # ---- the hook
    H.sfx(T_GO, 'boom')
    H.sfx(T_GO + 0.1, 'riser', dur=1.0)
    H.shake(T_GO, 1.2, 0.02)
    H.slam('BLAST OFF!', T_GO, 1.5, y=2.4, size=2.4, sound='hit', spoken='Blast off!')
    H.sfx(1.55, 'whoosh', vol=0.4)
    H.slam('TO SATURN!', 1.6, 2.55, y=2.4, size=2.0, sound='hit', hit=False, spoken='To Saturn!')
    H.sfx(T_BONK, 'thud')
    H.sfx(T_BONK + 0.05, 'alarm')
    H.shake(T_BONK, 0.5, 0.03)
    H.flash(T_BONK, '#ff8a8a', strength=0.9)
    H.hush(T_BONK + 0.05, 3.8, drop=False)
    H.overlay(T_BONK + 0.05, 3.8)
    H.sfx(3.05, 'sad')
    H.slam('TOO FAR!', T_BONK + 0.1, 3.75, y=1.6, size=2.8, sound=None, spoken='Too far!')
    H.card('NEW PLAN!', 3.8, T0, sound='drop', spoken='New plan!')

    # ---- how to play
    L.caption('Tap a world, then launch!', 5.0, 6.9, spoken='Tap a world, then launch!')
    H.sfx(T_LAUNCH + 0.05, 'whoosh', vol=0.35)
    H.sfx(7.38, 'thud', vol=0.6)
    L.caption('Land and dig!', 7.05, 8.95, spoken='Land your astronauts, and dig!')
    H.counter('ELEMENTS %d', lambda t: sum(1 for te in el_times if te <= t), 7.7, 18.4, x=4.9, plate='#0ca678')

    # ---- things that climb
    def coins(t):
        v = 50 + 3 * (t - 9.0)
        v += 330 * H.span(t, 9.2, 9.8, smooth=False)
        v += 260 * H.span(t, 10.05, 10.8)
        v += 180 * H.span(t, 12.3, 12.9)
        v += 520 * H.span(t, 16.0, 17.6)
        return int(v)
    H.counter('COINS %d', coins, 9.0, 18.4, plate='#e0a800')
    H.slam('SOLD!', 9.25, 9.95, y=1.4, size=2.4, sound='boom', spoken='Sold!')
    L.caption('Sell when prices go up!', 10.0, 10.95, spoken='Sell when prices go up!')
    H.sfx(10.05, 'levelup')
    L.caption('Bigger rockets fly further!', 11.05, 12.0, spoken='Bigger rockets fly further!')
    H.sfx(11.1, 'swoosh', vol=0.3)
    H.sfx(T_KL, 'thud', vol=0.6)
    H.sfx(T_WATER, 'splash')
    H.flash(T_WATER, '#bfe9ff', strength=0.8)
    H.shake(T_WATER, 0.35, 0.016)
    H.slam('WATER!', T_WATER + 0.02, 12.75, y=1.5, size=2.6, sound='hit', spoken='Water!')
    L.caption('Water makes fuel!', 12.8, 13.95, spoken='Water makes fuel. Fly further!')
    H.sfx(12.85, 'whoosh', vol=0.4)

    # ---- the payoff
    H.sfx(14.3, 'whoosh', vol=0.35)
    H.sfx(T_ARR, 'boom')
    H.flash(T_ARR, '#fff3bf', strength=1.0)
    H.punch(T_ARR, 1.12, 0.35)
    H.shake(T_ARR, 0.5, 0.02)
    H.slam('WE MADE IT!', T_ARR + 0.05, 16.45, y=2.1, size=2.4, sound='hit', spoken='We made it!')
    L.caption('Stations let you live at Saturn!', 16.55, 18.4, spoken='Stations let you live at Saturn!')

    # ---- the cliffhanger
    H.hush(18.5, 22.0, drop=True)
    L.caption("Wait... what's that?", 18.6, 20.3, spoken="Wait. What's that?")
    H.sfx(19.35, 'riser', dur=1.1)
    H.sfx(19.4, 'zap', vol=0.3)
    H.slam('A WARP SAUCER?!', 20.45, 21.5, y=2.6, size=1.9, sound='scratch', hit=False, spoken='A warp saucer?!')
    H.sfx(20.45, 'boom')
    H.shake(20.45, 0.35, 0.018)
    H.sfx(21.3, 'whoosh')
    H.flash(21.35, '#c9fff2', strength=0.9)

    # ---- the challenge: reach the stars
    sx, sy = hud_of(STAR, *camI(23.3))
    lab = L.empty((sx, sy + 1.25, 0.4), L.Ctx.hud, name='StarName')
    tx = L.text('ALPHA CENTAURI', 0.5, (0, -0.02, 0.06), L.toon('#0b1030', 0.95), 'chewy', extrude=0.04, rot=(0, 0, 0),
                parent=lab)
    L.pill(L.local_width(tx) + 0.8, 0.85, (0, 0, -0.05), L.toon('#3cf0c8', 0.9), lab, 0.08)
    L.hud_obj(lab)
    L.pop(lab, 22.4, 0.25, 1.0, out=END - 0.15, out_dur=0.1)
    H.slam('CAN YOU REACH\nTHE STARS?', 22.1, END - 0.15, y=-2.0, size=1.55, sound=None,
           spoken='Can you reach the stars?')
    h2 = H.hand(scale=0.7)
    L.pop(h2, 22.6, 0.25, 0.7, out=END - 0.2, out_dur=0.15)
    L.key(h2, 22.6, loc=(sx + 2.2, sy - 1.6, 1.2))
    L.key(h2, 23.1, loc=(sx, sy, 1.2))
    L.key(h2, 24.6, loc=(sx, sy, 1.2))
    H.tap(h2, 23.3, sx, sy)
    H.tap(h2, 24.2, sx, sy)
    H.sfx(23.3, 'sparkle')


# ================================================================ High Water
# Story: lightning, the river comes over its banks: FLOOD! - you have only
# $10 - GET TO WORK: drag the stick to run, hold E to gather reeds - sell
# at your stall: a handcart, a workshop, the money climbs while the low
# ground floods - raise the house: stilts, deck, walls, roof: HIGH AND DRY -
# the music stops, night, SURGE IN 10s: THE SURGE! - can you beat it?

def blocky_person(coat='#c8b14b', hat='#e0c341', legs='#3a4a63', skin='#e0b083', satchel=True, name='Hero'):
    """The game's blocky person in an oilskin coat and sou'wester. Faces +Y.
    Returns (root, parts) with the legs' and arms' pivots."""
    root = L.empty((0, 0, -50), name=name)
    body = L.empty((0, 0, 0), root, name=name + 'Body')
    parts = {'body': body}
    for sx, nm in ((-1, 'legL'), (1, 'legR')):
        pv = L.empty((sx * 0.13, 0, 0.72), body, name=nm)
        L.box((0.22, 0.24, 0.62), (0, 0, -0.33), L.mat(legs, rough=0.7), bevel=0.03, parent=pv)
        L.box((0.25, 0.32, 0.14), (0, 0.03, -0.66), L.mat('#2b2b30', rough=0.6), bevel=0.03, parent=pv)
        parts[nm] = pv
    cm = L.mat(coat, rough=0.35, emit=0.05)
    L.box((0.62, 0.4, 0.74), (0, 0, 1.08), cm, bevel=0.06, parent=body)
    L.box((0.68, 0.46, 0.26), (0, 0, 0.74), cm, bevel=0.05, parent=body)
    for sx, nm in ((-1, 'armL'), (1, 'armR')):
        pv = L.empty((sx * 0.41, 0, 1.38), body, name=nm)
        L.box((0.18, 0.2, 0.6), (0, 0, -0.28), cm, bevel=0.04, parent=pv)
        L.box((0.15, 0.17, 0.14), (0, 0, -0.62), L.mat(skin, rough=0.6), bevel=0.03, parent=pv)
        parts[nm] = pv
    L.box((0.42, 0.4, 0.42), (0, 0, 1.66), L.mat(skin, rough=0.6), bevel=0.06, parent=body)
    for sx in (-1, 1):
        L.sphere(1, (sx * 0.1, 0.215, 1.7), L.mat('#1e1e24', rough=0.3), body, seg=10, scale=(0.05, 0.03, 0.07))
    hm = L.mat(hat, rough=0.35, emit=0.05)
    L.cyl(0.36, 0.05, (0, 0, 1.9), hm, parent=body)
    L.cyl(0.23, 0.2, (0, 0, 2.0), hm, parent=body)
    L.box((0.42, 0.3, 0.05), (0, -0.3, 1.86), hm, bevel=0.02, rot=(-0.35, 0, 0), parent=body)
    if satchel:
        L.box((0.12, 0.3, 0.3), (0.38, 0.0, 0.92), L.mat('#7a5230', rough=0.7), bevel=0.03, parent=body)
    return root, parts


def animate_person(root, parts, pos, yaw, t0, t1, pose=None):
    """Bake a person walking along pos(t) facing yaw(t). The legs and arms swing
    with the speed. pose(t) -> None or 'gather', 'wave', 'climb', 'cheer'."""
    def speed(t):
        a, b = pos(t - 0.04), pos(t + 0.04)
        return (V(b) - V(a)).xy.length / 0.08
    L.bake(root, lambda t: {'loc': V(pos(t)), 'rot': (0, 0, yaw(t))}, t0, t1, rot=True)
    rows = {}
    f0, f1 = L.F(t0), L.F(t1)
    acc = 0.0
    for f in range(f0, f1 + 1):
        t = (f - 1) / L.FPS
        v = min(1.0, speed(t) / 5.0)
        acc += (0.3 + 1.1 * v) * 2 * math.pi * 2.2 / L.FPS
        p = pose(t) if pose else None
        sw = 0.75 * v * math.sin(acc)
        bob = 0.07 * v * abs(math.sin(acc))
        legL, legR, armL, armR = sw, -sw, -0.8 * sw, 0.8 * sw
        if p == 'gather':
            g = math.sin(t * 9)
            armL, armR = 1.2 + 0.3 * g, 1.2 - 0.3 * g
            bob = 0.04 * abs(g)
        elif p == 'wave':
            armL, armR = 0.0, 2.7 + 0.35 * math.sin(t * 12)
        elif p == 'climb':
            c = math.sin(t * 14)
            armL, armR, legL, legR = 2.6 + 0.4 * c, 2.6 - 0.4 * c, 0.6 * c, -0.6 * c
        elif p == 'cheer':
            c = abs(math.sin(t * 10))
            armL, armR = 2.8, 2.8
            bob = 0.25 * c
        rows[f] = (legL, legR, armL, armR, bob)

    def row(t):
        return rows[max(f0, min(f1, L.F(t)))]
    for nm, i in (('legL', 0), ('legR', 1), ('armL', 2), ('armR', 3)):
        L.bake(parts[nm], lambda t, i=i: {'rot': (row(t)[i], 0, 0)}, t0, t1, rot=True)
    L.bake(parts['body'], lambda t: {'loc': (0, 0, row(t)[4])}, t0, t1)


def dim_world(t0, t1, k_cam=1.0, k_amb=1.0, sun=None, sun_e=None):
    """Turn the sky (and the sun) down from t0 to t1: night falls."""
    nt = bpy.context.scene.world.node_tree
    bgs = [n for n in nt.nodes if n.type == 'BACKGROUND']
    for n, k in zip(bgs, (k_cam, k_amb)):
        s = n.inputs[1]
        v0 = s.default_value
        key_value(s, t0, v0)
        key_value(s, t1, v0 * k)
    if sun is not None:
        e0 = sun.data.energy
        sun.data.keyframe_insert('energy', frame=L.F(t0))
        sun.data.energy = sun_e
        sun.data.keyframe_insert('energy', frame=L.F(t1))


@ad('flood-survival-3d', title='High Water', url='flood-survival-3d/', icon='flood-survival-3d', tint='#1c4e80',
    tint2='#3b82c4', seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook='House or boat? Choose fast!',
    end_voice="Play High Water now. It's free!",
    music=dict(bpm=104, root=55, minor=True, seed=1, lead='tri'),
    poster=17.5)
def high_water_story():
    L.sky('#4f5f72', '#9fb0c2', ambient='#8a99a8', strength=1.0)
    sun = L.sun((0.85, 0.25, 0.5), energy=2.4, color='#e9eef5')
    rnd = random.Random(14)

    # ---- the valley: a shelf of high ground, the low floor, the river beyond
    SC, SR = V((0, -3, -2.8)), (16.0, 13.0, 3.2)

    def ground(x, y):
        dx, dy = (x - SC.x) / SR[0], (y - SC.y) / SR[1]
        q = 1 - dx * dx - dy * dy
        h = SC.z + SR[2] * math.sqrt(q) if q > 0 else -9
        return max(-1.0, h)

    def gp(x, y, dz=0.0):
        return V((x, y, ground(x, y) + dz))
    L.plane((120, 44), (0, -9, -1.0), L.mat('#5f7d4a', rough=0.95))
    L.sphere(1, SC, L.mat('#6a994e', rough=0.95), seg=48, scale=SR)
    for x, y, r, h in [(-34, 30, 16, 8), (0, 40, 22, 10), (34, 30, 16, 8), (-40, -2, 12, 6), (40, -4, 12, 6)]:
        L.sphere(1, (x, y, -2.5), L.mat('#55804f', rough=0.95), seg=24, scale=(r, r * 0.7, h))
    for i in range(26):
        x = rnd.uniform(-40, 40)
        y = rnd.uniform(24, 40)
        L.tree((x, y, rnd.uniform(0.5, 3.0)), rnd.uniform(2.5, 4), leaf='#2f6b3a', kind='pine')
    for i in range(8):
        x, y = rnd.choice((-1, 1)) * rnd.uniform(9, 15), rnd.uniform(-12, -4)
        L.tree((x, y, ground(x, y) - 0.1), rnd.uniform(2.2, 3.2), leaf='#3d7a44', kind='pine')
    # the reed marsh and the clay pit, down on the low floor
    reed_m = L.mat('#c4b072', rough=0.7)
    MARSH = V((-10.5, 7.8, -1.0))
    for i in range(46):
        p = MARSH + V((rnd.uniform(-2.6, 2.6), rnd.uniform(-1.8, 1.8), 0))
        h = rnd.uniform(1.2, 1.9)
        L.cyl(0.04, h, p + V((0, 0, h / 2)), reed_m, (rnd.uniform(-0.15, 0.15), rnd.uniform(-0.15, 0.15), 0), seg=6)
        L.sphere(0.07, p + V((0, 0, h)), L.mat('#8a6d3b', rough=0.8), seg=8, scale=(0.07, 0.07, 0.18))
    L.sphere(1, (-4.5, 10.5, -1.0), L.mat('#a4643c', rough=0.9), seg=24, scale=(2.2, 1.6, 0.6))
    # the tent you start in
    TENT = gp(-5.0, -4.0)
    tent = L.empty(TENT, rot=(0, 0, 0.3), name='Tent')
    for sx in (-1, 1):
        L.box((1.6, 0.06, 2.2), (sx * 0.5, 0, 0.75), L.mat('#e8590c', rough=0.6), bevel=0.02, rot=(0, sx * 0.62, 0),
              parent=tent)
    # the stall
    S0 = gp(-1.5, 0.5)
    stall = L.empty(S0, name='Stall')
    wood = L.mat('#8b6a43', rough=0.75)
    L.box((2.6, 0.9, 0.9), (0, 0, 0.45), wood, bevel=0.05, parent=stall)
    for sx in (-1.2, 1.2):
        for sy in (-0.4, 0.4):
            L.box((0.1, 0.1, 2.1), (sx, sy, 1.05), wood, bevel=0.02, parent=stall)
    for k in range(6):
        L.box((0.46, 1.4, 0.08), (-1.15 + 0.46 * k, 0.1, 2.15), L.mat('#e03131' if k % 2 else '#f8f9fa', rough=0.6),
              bevel=0.01, rot=(0.25, 0, 0), parent=stall)
    goods = []
    sack_m, buck_m = L.mat('#b08d57', rough=0.85), L.mat('#8d949c', rough=0.4, metal=0.4)
    for k, x in enumerate((-0.8, -0.25, 0.3, 0.85)):
        g = L.empty((x, 0.05, 0.9), stall, name='Good')
        if k % 3 == 0:
            L.sphere(1, (0, 0, 0.18), sack_m, g, seg=12, scale=(0.24, 0.2, 0.18))
        elif k % 3 == 1:
            L.cyl(0.17, 0.32, (0, 0, 0.16), buck_m, parent=g)
        else:
            L.box((0.08, 0.08, 0.7), (0, 0, 0.35), wood, bevel=0.01, parent=g)
            L.box((0.24, 0.05, 0.3), (0, 0, 0.6), wood, bevel=0.02, parent=g)
        goods.append(g)
    # the handcart and the workshop you buy
    cart = L.empty(S0 + V((2.5, -0.4, 0)), rot=(0, 0, -0.4), name='Cart')
    L.box((1.4, 0.9, 0.35), (0, 0, 0.6), wood, bevel=0.05, parent=cart)
    for sx in (-1, 1):
        L.cyl(0.36, 0.08, (sx * 0.75, 0, 0.36), L.mat('#5c3d2e', rough=0.7), (0, math.pi / 2, 0), cart)
        L.box((0.06, 1.2, 0.06), (sx * 0.35, -0.9, 0.7), wood, bevel=0.01, parent=cart)
    shop = L.house(gp(-5.2, -0.4, -0.1), 2.4, wall='#a47148', roof='#5c3d2e', rot=(0, 0, 0.15))

    # ---- the raised house: stilts, deck, walls, roof platform
    H0 = gp(3.2, -1.6)
    hz = H0.z
    posts = L.empty(H0, name='Stilts')
    for x in (-2.0, 0.0, 2.0):
        for y in (-2.0, 2.0):
            L.box((0.3, 0.3, 7.0), (x, y, 3.3), L.mat('#7a5230', rough=0.8), bevel=0.04, parent=posts)
    deck = L.empty(H0, name='Deck')
    L.box((4.8, 4.8, 0.25), (0, 0, 2.0), L.mat('#b07a48', rough=0.8), bevel=0.04, parent=deck)
    for z0 in (0.3, 2.3):
        lad = L.empty((-2.45, -2.45, z0), deck if z0 < 1 else None, name='Ladder')
        if z0 > 1:
            lad.location = H0 + V((-2.45, -2.45, z0))
        for sx in (-0.25, 0.25):
            L.box((0.07, 0.07, 4.6 if z0 > 1 else 1.9), (sx, 0, 2.3 if z0 > 1 else 0.95), wood, bevel=0.01, parent=lad)
        for k in range(10 if z0 > 1 else 4):
            L.box((0.5, 0.06, 0.06), (0, 0, 0.4 + 0.45 * k), wood, bevel=0.01, parent=lad)
        if z0 > 1:
            lad2 = lad
    walls = L.empty(H0, name='Walls')
    L.box((3.4, 2.8, 3.4), (0, 0.8, 3.85), L.mat('#a47148', rough=0.75), bevel=0.05, parent=walls)
    L.box((3.6, 3.0, 0.12), (0, 0.8, 5.6), L.mat('#2f9e44', rough=0.6), bevel=0.02, parent=walls)
    L.box((0.8, 0.05, 1.5), (-0.6, -0.62, 2.9), L.mat('#4a3020', rough=0.7), bevel=0.01, parent=walls)
    L.box((0.8, 0.05, 0.7), (0.9, -0.62, 3.9), L.mat('#ffd98a', emit=0.8), bevel=0.01, parent=walls)
    roof = L.empty(H0, name='RoofDeck')
    L.box((4.8, 4.8, 0.25), (0, 0, 6.6), L.mat('#b07a48', rough=0.8), bevel=0.04, parent=roof)
    for k in range(4):
        a = k * math.pi / 2
        L.box((4.8, 0.08, 0.08), (2.35 * math.cos(a + math.pi / 2), 2.35 * math.sin(a + math.pi / 2), 7.5),
              wood, bevel=0.01, rot=(0, 0, a), parent=roof)
    T_ST = [14.3, 14.95, 15.6, 16.2]
    for o, t in zip((posts, deck, walls, roof), T_ST):
        L.pop(o, t, 0.35, 1.0)
    L.pop(lad2, T_ST[3], 0.3, 1.0)

    # ---- water: the river comes over its banks, then rises day by day
    def level(t):
        w = -1.15 + 0.4 * H.ease(H.span(t, 0.4, 1.4))
        w += 0.85 * H.span(t, 9.0, 14.0, smooth=False)
        w += 1.25 * H.span(t, 14.0, 18.5, smooth=False)
        w += 0.2 * H.span(t, 18.5, 21.0, smooth=False)
        w += 2.6 * H.ease(H.span(t, 21.0, END))
        return w
    water_m = L.mat('#3b6e8f', rough=0.08, spec=0.6)
    water = L.plane((260, 260), (0, 0, -1.15), water_m)
    L.bake(water, lambda t: {'loc': (0, 0, level(t) + 0.03 * math.sin(t * 2.0))}, 0.0, END)
    # the wave that comes over the bank, and the big surge at the end
    for (t0, t1, y0, y1, sx, sz, z0) in ((0.3, 1.7, 15.0, 4.5, 30, 1.0, -1.4), (19.3, END, 70.0, 6.0, 60, 3.6, -2.2)):
        sw = L.empty((0, y0, z0), name='Swell')
        wm = water_m if sz < 2 else L.mat('#5f95b8', rough=0.1, spec=0.6, emit=0.08)   # the surge stands out
        L.sphere(1, (0, 0, 0), wm, sw, seg=40, scale=(sx, 2.8 + sz * 0.6, sz))
        for i in range(int(sx * 0.9)):
            x = -sx * 0.9 + 2 * i * 0.9 * sx / int(sx * 0.9) + rnd.uniform(-0.4, 0.4)
            k = math.sqrt(max(0.0, 1 - (x / sx) ** 2))
            r = rnd.uniform(0.3, 0.6) * (1 + sz * 0.15)
            L.sphere(1, (x, -0.4, sz * k * 0.97), L.mat('#dcecf4', rough=0.5), sw, seg=10, scale=(r * 1.7, r, r * 0.45))

        def swf(t, t0=t0, t1=t1, y0=y0, y1=y1, z0=z0, sz=sz):
            k = H.span(t, t0, t1, smooth=False)
            if t1 > 5:      # the surge: in from far away, then on towards the house
                if t < 20.45:
                    y = y0 + (20.0 - y0) * H.ease(H.span(t, t0, 20.45))
                else:
                    y = 20.0 + (y1 - 20.0) * H.span(t, 20.45, t1, smooth=False)
                z = level(t) - 0.9
            else:
                y = y0 + (y1 - y0) * k
                z = z0 + 0.9 * math.sin(math.pi * k)
            return {'loc': (0, y, z), 'scale': 1.0 if t0 <= t <= t1 else 0.0001}
        L.bake(sw, swf, max(0.0, t0 - 0.05), min(END, t1 + 0.05), scale=True)

    # rain
    rain = L.glow('#c5d3ea', 0.8)
    for i in range(220):
        x, y = rnd.uniform(-16, 16), rnd.uniform(-12, 16)
        dr = L.box((0.03, 0.03, 0.6), (x, y, 0), rain, bevel=0)
        L.drive(dr, 'location', 2, '12-fmod(frame*0.7+%f,15)' % rnd.uniform(0, 15))
    # lightning
    bolt = L.empty((10, 34, 6), name='Bolt')
    pts = [(0, 0, 16), (1.2, 0, 12.5), (-0.6, 0, 9), (1.0, 0, 5.5), (-0.4, 0, 2), (0.6, 0, -1)]
    for a, b in zip(pts, pts[1:]):
        a, b = V(a), V(b)
        c = (a + b) / 2
        dv = b - a
        L.box((0.35, 0.35, dv.length), c, L.glow('#f4f8ff', 8), bevel=0, rot=(0, math.atan2(dv.x, dv.z), 0),
              parent=bolt)
    for t0, t1 in ((0.12, 0.3), (0.4, 0.48)):
        L.key(bolt, max(0, t0 - 1 / L.FPS), scale=0.0001)
        L.key(bolt, t0, scale=1.0)
        L.key(bolt, t1, scale=0.0001)
    L.set_interp(bolt, 'CONSTANT', 'scale')

    # ---- you, in your yellow coat
    hero, hp = blocky_person()
    P0 = gp(0.4, 2.6)
    M1 = gp(-8.2, 6.4)
    SH = S0 + V((0, -1.0, 0))
    HG = gp(0.4, -4.4)
    LAD = H0 + V((-2.45, -2.75, 0))
    PORCH = H0 + V((-1.0, -1.6, 2.13))
    TOP = H0 + V((-0.8, -1.2, 6.73))
    T_CLIMB = 23.35

    def h_pos(t):
        if t < 4.9:
            return P0
        if t < 6.4:
            k = H.ease(H.span(t, 4.95, 6.4))
            p = P0.lerp(M1, k)
            return gp(p.x, p.y)
        if t < 9.0:
            return M1
        if t < 14.0:
            return SH
        if t < 16.3:
            return HG.lerp(gp(LAD.x, LAD.y), H.ease(H.span(t, 15.4, 16.1)))
        if t < 16.9:
            base = gp(LAD.x, LAD.y)
            return base + V((0, 0, (TOP.z - base.z) * H.span(t, 16.3, 16.85)))
        if t < 18.5:
            lt = gp(LAD.x, LAD.y)
            return V((lt.x, lt.y, TOP.z)).lerp(TOP, H.ease(H.span(t, 16.85, 17.15)))
        LD = V((LAD.x, LAD.y, PORCH.z))
        if t < T_CLIMB:
            return PORCH.lerp(LD, H.ease(H.span(t, 22.5, 23.25)))
        if t < 24.0:
            return LD + V((0, 0, (TOP.z - PORCH.z) * H.span(t, T_CLIMB, 23.95)))
        return V((LAD.x, LAD.y, TOP.z)).lerp(TOP, H.ease(H.span(t, 23.95, 24.2)))

    def h_yaw(t):
        if t < 4.9:
            return 0.0
        if t < 6.4:
            return yaw_of(M1 - P0)
        if t < 9.0:
            return yaw_of(MARSH - M1)
        if t < 14.0:
            return 0.0
        if t < 16.3:
            return yaw_of(H0 - HG) if t < 15.4 else yaw_of(gp(LAD.x, LAD.y) - HG)
        if t < 16.9 or T_CLIMB <= t < 24.0:
            return 0.0
        if 18.5 <= t < 22.5:
            return 0.0
        if 22.5 <= t < T_CLIMB:
            return yaw_of(V((LAD.x, LAD.y, 0)) - V((PORCH.x, PORCH.y, 0)))
        return math.pi + 0.3

    def h_pose(t):
        if 6.55 <= t < 8.75:
            return 'gather'
        if 16.3 <= t < 16.9 or T_CLIMB <= t < 24.0:
            return 'climb'
        if 16.9 <= t < 18.5:
            return 'wave'
        if t >= 24.2:
            return 'cheer'
        return None
    animate_person(hero, hp, h_pos, h_yaw, 0.0, END, h_pose)
    # gathering: reeds fly into the satchel
    gath = [6.8, 7.1, 7.4, 7.7, 8.0, 8.3]
    for i, tg in enumerate(gath):
        b = L.empty((0, 0, -50), name='Bundle')
        L.cyl(0.08, 0.6, (0, 0, 0), reed_m, (0.4, 0.3, 0), b, seg=8)
        a0 = MARSH + V((rnd.uniform(-0.6, 0.6), rnd.uniform(-1.0, -0.2), 0.9))
        L.bake(b, lambda t, a0=a0, tg=tg: {'loc': a0.lerp(M1 + V((0.3, 0, 1.0)), H.span(t, tg - 0.3, tg))
                                           + V((0, 0, 0.8 * math.sin(math.pi * H.span(t, tg - 0.3, tg))))},
               tg - 0.35, tg + 0.05)
        L.pop(b, tg - 0.3, 0.1, 1.0, out=tg - 0.05, out_dur=0.05)
        H.sfx(tg, 'pop', vol=0.3)

    # neighbours come to the stall and buy
    buys = [9.4, 10.0, 10.9, 11.5, 12.6, 13.2]
    for k, tb in enumerate(buys):
        nb, np_ = blocky_person(coat=('#5b8def', '#e8590c', '#7950f2')[k % 3], hat=('#364fc7', '#a61e4d', '#2b8a3e')[k % 3],
                                satchel=False, name='Neighbour')
        come = S0 + V((7.5, 2.6, 0))
        at = S0 + V((-0.6 + 0.6 * (k % 3), 1.35, 0))
        go = S0 + V((-7.0, 3.2, 0))

        def n_pos(t, come=come, at=at, go=go, tb=tb):
            if t < tb:
                p = come.lerp(at, H.ease(H.span(t, tb - 1.1, tb - 0.1)))
            else:
                p = at.lerp(go, H.ease(H.span(t, tb + 0.25, tb + 1.6)))
            return gp(p.x, p.y)

        def n_yaw(t, come=come, at=at, go=go, tb=tb):
            if t < tb - 0.1:
                return yaw_of(at - come)
            if t < tb + 0.25:
                return math.pi
            return yaw_of(go - at)
        animate_person(nb, np_, n_pos, n_yaw, max(0.0, tb - 1.2), min(END, tb + 1.7))
        L.key(nb, tb - 1.15, scale=0.0001)
        L.key(nb, tb - 1.1, scale=1.0)
        L.key(nb, tb + 1.6, scale=1.0)
        L.key(nb, tb + 1.65, scale=0.0001)
        L.set_interp(nb, 'CONSTANT', 'scale')
        g = goods[k % 4]
        L.key(g, tb - 0.02, scale=1.0)
        L.key(g, tb + 0.08, scale=0.0001)
        L.key(g, tb + 0.6, scale=0.0001)
        L.key(g, tb + 0.8, scale=1.0)
        burst(S0 + V((0, 0.8, 1.6)), tb + 0.05, '#ffd84d', n=6, r=0.09, speed=2.4, seed=100 + k)
        H.sfx(tb + 0.05, 'coin')
    T_CART, T_SHOP = 10.6, 12.2
    L.pop(cart, T_CART, 0.35, 1.0)
    L.pop(shop, T_SHOP, 0.35, 1.0)

    # ---- the HUD controls: a stick on the left, E on the right
    JX, JY, EX_, EY = -5.0, 0.4, 5.0, 0.4
    joy = L.empty((JX, JY, 0.3), L.Ctx.hud, name='Stick')
    L.disc(1.15, (0, 0, -0.02), L.toon('#1c2833', 0.9), parent=joy)
    L.torus(1.15, 0.07, (0, 0, 0), L.toon('#e9ecef', 0.9), parent=joy)
    knob = L.empty((0, 0, 0.05), joy, name='Knob')
    L.disc(0.5, (0, 0, 0), L.toon('#e9ecef', 0.9), parent=knob)
    L.hud_obj(joy)
    L.pop(joy, 4.95, 0.25, 1.0, out=8.9, out_dur=0.15)
    L.key(knob, 5.15, loc=(0, 0, 0.05))
    L.key(knob, 5.35, loc=(-0.45, 0.5, 0.05))
    L.key(knob, 6.35, loc=(-0.45, 0.5, 0.05))
    L.key(knob, 6.5, loc=(0, 0, 0.05))
    eb = L.empty((EX_, EY, 0.3), L.Ctx.hud, name='EButton')
    L.disc(0.8, (0, 0, -0.02), L.toon('#f2c94c', 0.9), parent=eb)
    L.text('E', 0.8, (0, -0.05, 0.03), L.toon(L.INK, 1.0), 'chewy', extrude=0.04, rot=(0, 0, 0), parent=eb)
    ring = L.torus(0.95, 0.07, (0, 0, 0.02), L.toon('#ffffff', 0.9), parent=eb)
    L.hud_obj(eb)
    L.pop(eb, 4.95, 0.25, 1.0, out=8.9, out_dur=0.15)
    for k in range(6):
        L.key(ring, 6.6 + 0.35 * k, scale=0.95)
        L.key(ring, 6.75 + 0.35 * k, scale=1.15)
    hand = H.hand(scale=0.72)
    L.pop(hand, 4.98, 0.2, 0.72, out=8.85, out_dur=0.2)
    L.key(hand, 4.98, loc=(JX, JY, 1.2))
    H.tap(hand, 5.12, JX, JY, hold=1.2)
    L.key(hand, 5.15, loc=(JX, JY, 1.2))
    L.key(hand, 5.35, loc=(JX - 0.45, JY + 0.5, 1.2))
    L.key(hand, 6.35, loc=(JX - 0.45, JY + 0.5, 1.2))
    L.key(hand, 6.5, loc=(EX_ - 0.3, EY - 0.4, 1.2))
    L.key(hand, 6.6, loc=(EX_, EY, 1.2))
    H.tap(hand, 6.65, EX_, EY, hold=2.0)
    L.key(hand, 8.6, loc=(EX_, EY, 1.2))

    # ---- the climb button for the end
    up = L.empty((5.2, 1.4, 0.3), L.Ctx.hud, name='UpButton')
    L.disc(0.8, (0, 0, -0.02), L.toon('#f2c94c', 0.9), parent=up)
    hud_arrow(up, (0, 0, 0.03), 0.0, 0.9, L.toon(L.INK, 1.0))
    L.hud_obj(up)
    L.pop(up, 22.3, 0.25, 1.0, out=END - 0.1, out_dur=0.1)
    for tt in (T_CLIMB, 24.3):
        L.key(up, tt - 0.04, scale=1.0)
        L.key(up, tt + 0.04, scale=0.85)
        L.key(up, tt + 0.16, scale=1.0)

    # ---- the surge warning at the top of the screen
    for k, (t0, t1) in enumerate(((18.6, 19.6), (19.6, 20.6), (20.6, 21.6), (21.6, 22.0))):
        w = L.empty((0, 3.4, 0.4), L.Ctx.hud, name='SurgeIn')
        tx = L.text('SURGE IN %ds!' % (10 - k), 0.62, (0, -0.02, 0.06), L.toon('#2b2140', 0.95), 'chewy', extrude=0.04,
                    rot=(0, 0, 0), parent=w)
        L.pill(L.local_width(tx) + 1.0, 1.0, (0, 0, -0.05), L.toon('#ffb020', 0.9), w, 0.08)
        L.hud_obj(w)
        show(w, t0, t1)
        H.sfx(t0, 'tick', vol=0.3)

    # ---- camera
    def shotA(t):
        k = H.span(t, 0.0, 2.0, smooth=False)
        return (P0 + V((2.6 - 0.6 * k, -4.6 + 0.8 * k, 1.5)), P0 + V((-0.5, 6.0, 1.0)))

    def shotB(t):
        k = H.span(t, 2.0, 3.8, smooth=False)
        return (P0 + V((0.35, 3.0 - 0.6 * k, 1.75)), P0 + V((0, 0, 1.45)))

    def shotC(t):
        p = smooth(h_pos, t, 0.5, 5)
        if t < 6.45:
            return (p + V((2.0, -5.0, 2.7)), p + V((-1.2, 3.0, 0.8)))
        return (M1 + V((2.6, -3.6, 2.2)), M1 + V((-1.2, 1.2, 0.9)))

    def shotD(t):
        k = H.span(t, 9.0, 12.4, smooth=False)
        return (S0 + V((3.6 - 1.2 * k, 6.8, 2.7)), S0 + V((0.2, 0, 1.1)))

    def shotE(t):
        k = H.span(t, 12.4, 14.0, smooth=False)
        return (V((7.0 + k, -11.0, 8.5)), V((-4.5, 5.5, -1.0)))

    def shotF(t):
        a = math.radians(-120 + 40 * H.span(t, 14.0, 18.5, smooth=False))
        look = H0 + V((-0.5, 0, 3.4 + 2.0 * H.span(t, 16.0, 17.0)))
        return (H0 + V((15.0 * math.cos(a), 15.0 * math.sin(a), 5.0)), look)

    def shotG(t):
        k = H.span(t, 18.5, 22.0)
        return (H0 + V((-4.0 + 1.0 * k, -10.5, 5.0)), H0 + V((-2.0, 18.0, 3.5 + 1.0 * k)))

    def shotI(t):
        k = H.span(t, 22.0, END, smooth=False)
        c = H0 + V((6.5 - 0.8 * k, -9.5 + 0.8 * k, 0))
        c.z = max(H0.z + 2.4, level(t) + 1.3)
        return (c, H0 + V((-0.5, 0.0, 3.4 + 2.4 * H.ease(H.span(t, 23.35, 24.2)))))

    H.shots((0.0, shotA), (2.0, shotB), (4.9, shotC), (9.0, shotD), (12.4, shotE), (14.0, shotF), (18.5, shotG),
            (22.0, shotI))

    # ---- the hook
    H.flash(0.12, '#ffffff', frames=3, strength=1.8)
    H.flash(0.42, '#ffffff', frames=2, strength=1.4)
    H.sfx(0.12, 'boom')
    H.sfx(0.35, 'splash')
    H.sfx(0.4, 'riser', dur=1.0)
    H.shake(0.15, 1.5, 0.026)
    H.slam('FLOOD!', 0.4, 1.95, y=2.4, size=3.0, sound='hit', spoken='Flood!')
    H.sfx(1.4, 'splash')
    H.hush(2.05, 3.8, drop=False)
    H.overlay(2.05, 3.8)
    H.sfx(2.3, 'sad')
    cash = L.empty((-3.6, 0.6, 0.5), L.Ctx.hud, name='Cash')
    tx = L.text('$10', 1.2, (0, -0.02, 0.06), L.toon('#1f6f3a', 0.95), 'chewy', extrude=0.06, rot=(0, 0, 0), parent=cash)
    L.pill(L.local_width(tx) + 1.2, 1.9, (0, 0, -0.05), L.toon('#b2f2bb', 0.9), cash, 0.1)
    L.hud_obj(cash)
    L.pop(cash, 2.1, 0.3, 1.0, out=3.6, out_dur=0.15)
    H.slam('ONLY $10?!', 2.3, 3.75, x=0.8, y=-2.4, size=2.2, sound='scratch', hit=False, spoken='Only ten dollars?!')
    H.card('GET TO WORK!', 3.8, 4.9, sound='drop', spoken='Get to work!')

    # ---- how to play
    L.caption('Drag the stick to run!', 5.0, 6.45, spoken='Drag the stick to run!')
    L.caption('Hold E to gather!', 6.5, 8.95, spoken='Hold E, to gather!')
    H.counter('SATCHEL %d/16', lambda t: sum(1 for tg in gath if tg <= t), 6.6, 8.95)

    def day(t):
        if t < 9.0:
            return 1
        if t < 14.0:
            return 2 + int((t - 9.0) / 1.0)
        if t < 18.5:
            return 7 + int((t - 14.0) / 0.75)
        return 14
    H.counter('DAY %d', day, 4.9, 22.0, x=5.3, plate='#1c4e80')

    # ---- things that climb: sales, a handcart, a workshop
    def cash_at(t):
        v = 10 + 45 * H.span(t, 9.2, T_CART - 0.05, smooth=False)
        if t >= T_CART:
            v = 150 * H.span(t, T_CART + 0.1, T_SHOP - 0.05, smooth=False)
        if t >= T_SHOP:
            v = 520 * H.span(t, T_SHOP + 0.1, 14.0, smooth=False)
        if t >= 14.0:
            v = 520 - 125 * sum(1 for ts in T_ST if ts <= t)
        return int(v)
    H.counter('$%d', cash_at, 9.0, 18.4, plate='#2b8a3e')
    L.caption('Make things. Sell them!', 9.05, 10.5, spoken='Make things, and sell them!')
    H.sfx(T_CART, 'levelup')
    H.slam('HANDCART!', T_CART + 0.03, 11.4, y=1.6, size=2.0, sound='boom', spoken='Handcart!')
    H.sfx(T_SHOP, 'levelup')
    H.slam('WORKSHOP!', T_SHOP + 0.03, 12.95, y=1.6, size=2.0, sound='boom', spoken='Workshop!')
    L.caption('Low ground floods first!', 13.0, 13.95, spoken='The low ground floods first!')

    # ---- the payoff: raise the house
    L.caption('Raise your house!', 14.05, 16.1, spoken='Raise your house, above the water!')
    for k, (t, w) in enumerate(zip(T_ST, ('STILTS!', 'DECK!', 'WALLS!', 'ROOF!'))):
        H.slam(w, t + 0.02, t + 0.55, x=(-3.0, 3.0)[k % 2], y=1.8, size=1.5, sound='hit', hit=False,
               tilt=(0.1, -0.1)[k % 2])
        H.sfx(t, 'thud', vol=0.6)
        H.shake(t, 0.25, 0.012)
        burst(H0 + V((0, 0, 2.0 + 1.5 * k)), t, '#e3c08a', n=8, r=0.1, speed=3.0, seed=120 + k)
    H.sfx(16.9, 'levelup')
    H.flash(16.9, '#fff3bf', strength=0.9)
    H.punch(16.9, 1.12, 0.35)
    H.slam('HIGH AND DRY!', 16.95, 18.4, y=-2.4, size=2.3, sound='boom', spoken='High and dry!')

    # ---- the cliffhanger: night, a warning, the surge
    dim_world(18.4, 19.4, k_cam=0.35, k_amb=0.45, sun=sun, sun_e=0.5)
    H.hush(18.5, 22.0, drop=True)
    for tt in (18.8, 19.3, 19.8):
        H.sfx(tt, 'thud', vol=0.7)
    L.caption("Wait... what's that?", 18.65, 20.35, spoken="Wait. What's that?")
    H.sfx(19.5, 'riser', dur=1.0)
    H.sfx(20.45, 'boom')
    H.sfx(20.5, 'splash')
    H.shake(20.45, 0.8, 0.02)
    H.slam('THE SURGE!', 20.45, 21.95, y=-2.3, size=2.6, sound='scratch', hit=False, spoken='The surge!')
    H.flash(20.42, '#ffffff', frames=2, strength=1.4)

    # ---- the challenge
    H.slam('CAN YOU BEAT\nTHE SURGE?', 22.1, END - 0.15, y=-2.05, size=1.6, sound=None, spoken='Can you beat the surge?')
    h2 = H.hand(scale=0.7)
    L.pop(h2, 22.6, 0.25, 0.7, out=END - 0.2, out_dur=0.15)
    L.key(h2, 22.6, loc=(6.8, 0.2, 1.2))
    L.key(h2, 23.15, loc=(5.2, 1.4, 1.2))
    L.key(h2, 24.6, loc=(5.2, 1.4, 1.2))
    H.tap(h2, T_CLIMB, 5.2, 1.4)
    H.tap(h2, 24.3, 5.2, 1.4)
    H.sfx(24.0, 'levelup')


# ================================================================ Meadowvale
# Story: the barn bursts: BARN'S FULL! - no room - TIME TO BAKE: tap the
# bakery (making things makes room), tap a field to sow, tap the bubble to
# reap - the helicopter pays more, eggs, a cake: +800 - the train brings
# planks and bricks, houses go up: A WHOLE TOWN! - the music stops, the
# fence moves out: MORE LAND! - can you build the Manor?

def gable_prism(w, h, d, loc, m, parent=None):
    """A gable roof: a triangular prism along Y, w wide, h high, d deep."""
    v = [(-w / 2, -d / 2, 0), (w / 2, -d / 2, 0), (0, -d / 2, h), (-w / 2, d / 2, 0), (w / 2, d / 2, 0), (0, d / 2, h)]
    f = [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (0, 2, 5, 3)]
    return L.mesh_from(v, f, loc, m, parent=parent)


def mv_barn(loc, parent=None):
    r = L.empty(loc, parent, name='Barn')
    red, dark, white = L.mat('#b0453a', rough=0.7), L.mat('#5d4327', rough=0.7), L.mat('#faf6ec', rough=0.6)
    L.box((4.6, 4.2, 2.6), (0, 0, 1.3), red, bevel=0.05, parent=r)
    gable_prism(5.0, 1.9, 4.5, (0, 0, 2.6), dark, r)
    for x in (-2.3, 2.3):
        for y in (-2.1, 2.1):
            L.box((0.22, 0.22, 2.6), (x, y, 1.3), white, bevel=0.02, parent=r)
    door = L.empty((0, -2.12, 0), r, name='BarnDoor')
    L.box((2.2, 0.12, 2.1), (0, 0, 1.05), white, bevel=0.02, parent=door)
    for a in (0.75, -0.75):
        L.box((2.6, 0.14, 0.14), (0, -0.08, 1.05), red, bevel=0.01, rot=(0, a, 0), parent=door)
    L.box((0.8, 0.1, 0.7), (0, -2.28, 3.2), L.mat('#33404e', rough=0.4), bevel=0.02, parent=r)
    return r, door


def mv_bakery(loc, parent=None):
    r = L.empty(loc, parent, name='Bakery')
    L.box((4.4, 3.8, 2.5), (0, 0, 1.25), L.mat('#f2e6cd', rough=0.7), bevel=0.05, parent=r)
    gable_prism(4.8, 1.4, 4.0, (0, 0, 2.5), L.mat('#a9543f', rough=0.7), r)
    L.box((0.7, 0.7, 1.4), (-1.5, 1.0, 3.2), L.mat('#a9543f', rough=0.7), bevel=0.03, parent=r)
    L.box((3.0, 0.2, 1.4), (0, -1.92, 1.25), L.mat('#33404e', rough=0.4, emit=0.15), bevel=0.02, parent=r)
    for i in range(5):
        L.box((0.68, 1.1, 0.12), (-1.36 + 0.68 * i, -2.3, 2.2), L.mat('#c0503f' if i % 2 == 0 else '#faf6ec', rough=0.6),
              bevel=0.01, rot=(-0.32, 0, 0), parent=r)
    L.sphere(1, (0, -2.08, 3.05), L.mat('#e8b33c', rough=0.5, emit=0.1), r, seg=16, scale=(0.7, 0.25, 0.38))
    return r


def mv_home(loc, w, d, h, wall, roof, storeys=1, parent=None):
    r = L.empty(loc, parent, name='Home')
    L.box((w, d, h * storeys), (0, 0, h * storeys / 2), L.mat(wall, rough=0.7), bevel=0.05, parent=r)
    gable_prism(w + 0.4, 1.2, d + 0.3, (0, 0, h * storeys), L.mat(roof, rough=0.7), r)
    L.box((0.6, 0.08, 1.1), (0, -d / 2 - 0.02, 0.55), L.mat('#8a5f33', rough=0.7), bevel=0.01, parent=r)
    for s in range(storeys):
        for x in (-w * 0.3, w * 0.3):
            L.box((0.5, 0.08, 0.45), (x, -d / 2 - 0.02, h * s + h * 0.6), L.mat('#33404e', rough=0.4, emit=0.1),
                  bevel=0.01, parent=r)
    return r


def mv_field(loc, parent=None):
    r = L.empty(loc, parent, name='Field')
    L.box((2.7, 2.7, 0.16), (0, 0, 0.08), L.mat('#6d4c33', rough=0.95), bevel=0.04, parent=r)
    for k in range(4):
        L.box((2.4, 0.16, 0.06), (0, -0.9 + 0.6 * k, 0.17), L.mat('#5c3f29', rough=0.95), bevel=0.02, parent=r)
    return r


def wheat_tufts(loc, grow, rnd):
    """Nine wheat tufts on a field; grow(t) is their height 0..1."""
    root = L.empty(V(loc) + V((0, 0, 0.16)), name='Wheat')
    for i in range(3):
        for j in range(3):
            tf = L.empty((-0.8 + 0.8 * i + rnd.uniform(-0.1, 0.1), -0.8 + 0.8 * j + rnd.uniform(-0.1, 0.1), 0), root)
            L.cyl(0.05, 0.9, (0, 0, 0.45), L.mat('#86bf46', rough=0.7), parent=tf, seg=6)
            L.sphere(1, (0, 0, 0.95), L.mat('#e2b449', rough=0.6, emit=0.05), tf, seg=10, scale=(0.13, 0.13, 0.3))
    def sc(t):
        g = grow(t)
        s = 1.0 if g > 0.01 else 0.0001
        return {'scale': (s, s, max(0.0001, g))}
    L.bake(root, sc, 0.0, END, loc=False, scale=True)
    return root


def good(kind, loc, s=1.0):
    """One of the goods: wheat, a sack, an egg, bread."""
    r = L.empty(loc, name='Good')
    if kind == 'wheat':
        for a in (-0.25, 0.0, 0.25):
            L.cyl(0.05 * s, 0.7 * s, (0, 0, 0), L.mat('#e2b449', rough=0.6), (0, a, 0), r, seg=6)
        L.cyl(0.09 * s, 0.08 * s, (0, 0, 0), L.mat('#c0503f', rough=0.6), parent=r, seg=10)
    elif kind == 'sack':
        L.sphere(1, (0, 0, 0), L.mat('#d9b166', rough=0.85), r, seg=12, scale=(0.32 * s, 0.26 * s, 0.3 * s))
    elif kind == 'egg':
        L.sphere(1, (0, 0, 0), L.mat('#fff4e0', rough=0.4), r, seg=12, scale=(0.17 * s, 0.17 * s, 0.22 * s))
    else:
        L.sphere(1, (0, 0, 0), L.mat('#e8b33c', rough=0.5), r, seg=12, scale=(0.36 * s, 0.22 * s, 0.18 * s))
    return r


@ad('meadowvale-3d', title='Meadowvale', url='meadowvale-3d/', icon='meadowvale-3d', tint='#2b8a3e', tint2='#8ce99a',
    seconds=30, scene_end=END, end_card=H.end_card, captions=[],
    end_hook='Leave room for the Manor!',
    end_voice="Play Meadowvale now. It's free!",
    music=dict(bpm=112, root=65, seed=4, lead='tri'),
    poster=17.6)
def meadowvale_story():
    L.sky('#74c0fc', '#e3f4ff')
    L.sun((0.8, 0.15, 0.7), energy=3.4)
    rnd = random.Random(31)
    L.disc(160, (0, 0, -0.8), L.mat('#49a5cf', rough=0.15, spec=0.6))
    L.cyl(46, 1.0, (0, 0, -0.5), L.mat('#6aa246', rough=0.95), seg=96)
    for i in range(40):
        a = rnd.uniform(0, 2 * math.pi)
        dd = rnd.uniform(24, 42)
        L.tree((dd * math.cos(a), dd * math.sin(a), 0), rnd.uniform(2.2, 3.4), leaf=rnd.choice(['#4e8a56', '#5cae5a', '#3f7d48']))

    # ---- the fence round your land (it moves out when you level up)
    T_FENCE = 19.6
    fw = L.mat('#8a5f33', rough=0.7)

    def fence_side(k):
        side = L.empty((0, 0, 0), name='Fence')
        for i in range(-9, 10):
            L.box((0.18, 0.18, 0.75), (2.0 * i, 0, 0.37), fw, bevel=0.02, parent=side)
        for z in (0.3, 0.6):
            L.box((38.0, 0.08, 0.1), (0, 0, z), fw, bevel=0.01, parent=side)
        a = k * math.pi / 2

        def f(t, a=a):
            R = 12.5 + 6.0 * H.ease(H.span(t, T_FENCE, T_FENCE + 0.8))
            return {'loc': (R * math.sin(a), -R * math.cos(a), 0), 'rot': (0, 0, a),
                    'scale': (0.66 + 0.34 * H.ease(H.span(t, T_FENCE, T_FENCE + 0.8)), 1, 1)}
        L.bake(side, f, 0.0, END, rot=True, scale=True)
    for k in range(4):
        fence_side(k)

    # ---- the farm
    BR = V((6.5, -5.5, 0))
    barn, door = mv_barn(BR)
    BK = V((-2.0, -3.8, 0))
    mv_bakery(BK)
    fields = [V((-9.4, -8.6, 0)), V((-6.4, -8.6, 0)), V((-3.4, -8.6, 0)), V((-9.4, -5.6, 0)), V((-6.4, -5.6, 0))]
    for f in fields:
        mv_field(f)
    FS = fields[1]
    T_SOW, T_RIPE, T_REAP = 6.6, 7.75, 8.15
    for k, f in enumerate(fields):
        if f is FS:
            wheat_tufts(f, lambda t: 0.0001 if t < T_SOW else (0.15 + 0.85 * H.span(t, T_SOW + 0.1, T_RIPE)
                                                                  if t < T_REAP else 0.0001), rnd)
        else:
            wheat_tufts(f, lambda t, k=k: 0.55 + 0.4 * ((k * 0.37) % 1), rnd)
    # the ripe bubble over the sown field
    bub = L.empty(FS + V((0, 0, 2.3)), name='Bubble')
    L.sphere(0.62, (0, 0, 0), L.mat('#ffffff', rough=0.3, emit=0.3), bub, seg=20)
    L.sphere(1, (0, 0, 0.5), L.mat('#e2b449', rough=0.5), bub, seg=12, scale=(0.2, 0.38, 0.2))
    L.billboard(bub)
    L.pop(bub, T_RIPE, 0.3, 1.0, out=T_REAP, out_dur=0.12)
    L.bob(bub, 0.15, 0.25)
    # helipad and helicopter
    HP = V((8.5, 3.5, 0))
    L.cyl(2.3, 0.14, HP + V((0, 0, 0.07)), L.mat('#4a5560', rough=0.6), seg=32)
    L.box((0.4, 1.6, 0.06), HP + V((-0.5, 0, 0.16)), L.mat('#faf6ec'), bevel=0.0)
    L.box((0.4, 1.6, 0.06), HP + V((0.5, 0, 0.16)), L.mat('#faf6ec'), bevel=0.0)
    L.box((1.0, 0.36, 0.06), HP + V((0, 0, 0.16)), L.mat('#faf6ec'), bevel=0.0)
    heli = L.empty(HP, name='Heli')
    L.sphere(1, (0, 0, 1.1), L.mat('#e03131', rough=0.4), heli, seg=20, scale=(0.9, 1.3, 0.85))
    L.sphere(1, (0, -0.75, 1.25), L.mat('#a5d8ff', rough=0.1, emit=0.3), heli, seg=16, scale=(0.6, 0.55, 0.5))
    L.box((0.18, 1.8, 0.18), (0, 1.9, 1.3), L.mat('#e03131', rough=0.4), bevel=0.05, parent=heli)
    for sx in (-0.6, 0.6):
        L.box((0.08, 2.0, 0.08), (sx, 0, 0.15), L.mat('#2e3238'), bevel=0.02, parent=heli)
    rotor = L.empty((0, 0, 2.05), heli, name='Rotor')
    for a in (0, math.pi / 2):
        L.box((4.4, 0.18, 0.05), (0, 0, 0), L.mat('#2e3238'), bevel=0.01, rot=(0, 0, a), parent=rotor)
    L.spin(rotor, 0.9)
    def heli_h(t):
        return (9.0 * (1 - H.ease(H.span(t, 9.0, 9.7))) + 9.0 * H.span(t, 10.0, 10.45) ** 2
                * (1 - H.ease(H.span(t, 12.4, 13.4))))
    L.bake(heli, lambda t: {'loc': HP + V((0, 0, heli_h(t))),
                            'rot': (0, 0, 0.6 * H.span(t, 9.0, 9.7) + 0.6 * H.span(t, 12.4, 13.4))}, 8.9, 13.5, rot=True)
    crates = []
    for i in range(3):
        c = L.box((0.6, 0.6, 0.6), HP + V((-1.4 + 1.4 * i, -2.0, 0.3)), L.mat('#c99a6b', rough=0.7), bevel=0.05)
        L.pop(c, 0.05, 0.01, 1.0, out=9.75 + 0.08 * i, out_dur=0.1)
        crates.append(c)
    # the chicken coop
    CP = V((2.4, -9.0, 0))
    coop = L.empty(CP, name='Coop')
    L.box((2.2, 1.6, 1.3), (0, 0.4, 0.65), L.mat('#c0503f', rough=0.7), bevel=0.05, parent=coop)
    gable_prism(2.5, 0.8, 1.8, (0, 0.4, 1.3), L.mat('#faf6ec', rough=0.7), coop)
    hens = []
    for i, (x, y) in enumerate(((-0.9, -1.0), (0.2, -1.4), (1.1, -0.8))):
        hn = L.empty(CP + V((x, y, 0)), name='Hen')
        L.sphere(1, (0, 0, 0.3), L.mat('#faf6ec', rough=0.6), hn, seg=14, scale=(0.26, 0.32, 0.26))
        L.sphere(0.16, (0, -0.22, 0.55), L.mat('#faf6ec', rough=0.6), hn, seg=12)
        L.box((0.05, 0.14, 0.12), (0, -0.24, 0.72), L.mat('#e03131'), bevel=0.01, parent=hn)
        L.cone(0.05, 0.12, (0, -0.4, 0.55), L.mat('#e8b33c'), (math.pi / 2, 0, 0), hn, seg=8)
        L.wobble(hn, 0.25, 0.2 + 0.05 * i, axis=2, phase=i)
        hens.append(hn)
    T_EGG = 10.6
    for i in range(3):
        e = good('egg', CP + V((-0.9 + 0.9 * i, -1.65, 0.16)), 0.7)
        L.pop(e, T_EGG + 0.12 * i, 0.3, 1.0)
    # the cake
    T_CAKE = 11.7
    cake = L.empty(BK + V((0, -3.0, 0.0)), name='Cake')
    L.cyl(0.9, 0.5, (0, 0, 0.25), L.mat('#ff9fbf', rough=0.5), parent=cake)
    L.cyl(0.7, 0.4, (0, 0, 0.7), L.mat('#fff0f6', rough=0.5), parent=cake)
    L.sphere(0.18, (0, 0, 1.02), L.mat('#e03131', rough=0.3), cake, seg=12)
    L.pop(cake, T_CAKE, 0.4, 1.0)
    L.spin(cake, 0.03)

    # ---- the goods that burst out of the barn
    T_BURST = 0.75

    def barn_scale(t):
        if t < 0.1:
            return (1, 1, 1)
        if t < T_BURST:
            k = (t - 0.1) / (T_BURST - 0.1)
            w = 0.06 * math.sin(k * 26) * k
            return (1 + 0.06 * k + w, 1 + 0.06 * k + w, 1 - 0.04 * k - w)
        u = t - T_BURST
        return (1 + 0.1 * math.exp(-u * 6) * math.cos(u * 30),) * 2 + (1 - 0.1 * math.exp(-u * 6) * math.cos(u * 30),)
    L.bake(barn, lambda t: {'scale': barn_scale(t)}, 0.0, 2.0, loc=False, scale=True)
    L.bake(door, lambda t: {'loc': (0, -2.12 - 6.0 * max(0.0, t - T_BURST), 3.5 * max(0.0, t - T_BURST) - 6 * max(0.0, t - T_BURST) ** 2),
                            'rot': (-3.0 * max(0.0, t - T_BURST), 0, 0)}, 0.0, 2.0, rot=True)
    kinds = ['wheat', 'sack', 'egg', 'bread']
    pile = []
    for i in range(34):
        kd = kinds[i % 4]
        g = good(kd, BR, 1.3)
        a = rnd.uniform(-1.0, 1.0)
        v = V((rnd.uniform(-3.0, 3.0), -rnd.uniform(3.0, 7.0), rnd.uniform(4.0, 8.0)))
        start = BR + V((rnd.uniform(-0.8, 0.8), -2.0, rnd.uniform(0.6, 1.8)))
        tl = T_BURST + rnd.uniform(0.0, 0.25)
        # where it lands
        flight = (v.z + math.sqrt(v.z ** 2 + 2 * 14 * start.z)) / 14
        land = start + V((v.x * flight, v.y * flight, 0))
        land.z = 0.25 + 0.3 * rnd.random()
        spin = V((rnd.uniform(-6, 6), rnd.uniform(-6, 6), rnd.uniform(-6, 6)))

        def gf(t, start=start, v=v, tl=tl, flight=flight, land=land, spin=spin):
            u = t - tl
            if u <= 0:
                return {'loc': start, 'rot': (0, 0, 0), 'scale': 0.0001}
            if u < flight:
                p = start + v * u + V((0, 0, -7 * u * u))
                return {'loc': p, 'rot': tuple(spin * u), 'scale': 1.0}
            return {'loc': land, 'rot': tuple(spin * flight), 'scale': 1.0 if t < 4.9 else 0.0001}
        L.bake(g, gf, 0.0, 5.0, rot=True, scale=True)
        pile.append(g)

    # ---- the train, the planks and bricks, the houses
    TY = 10.8
    L.box((90, 0.25, 0.12), (0, TY - 0.6, 0.06), L.mat('#8d949c', metal=0.5), bevel=0)
    L.box((90, 0.25, 0.12), (0, TY + 0.6, 0.06), L.mat('#8d949c', metal=0.5), bevel=0)
    train = L.empty((0, TY, 0), name='Train')
    L.box((3.0, 1.8, 1.8), (0, 0, 1.2), L.mat('#2b8a3e', rough=0.5), bevel=0.1, parent=train)
    L.cyl(0.75, 2.2, (2.0, 0, 1.4), L.mat('#2e3238', rough=0.5), (0, math.pi / 2, 0), train)
    L.cyl(0.25, 0.9, (2.6, 0, 2.4), L.mat('#2e3238', rough=0.5), parent=train)
    L.box((1.6, 1.9, 0.9), (-0.6, 0, 2.5), L.mat('#c0503f', rough=0.5), bevel=0.1, parent=train)
    for k, col in enumerate(('#8a5f33', '#a9543f')):
        wg = L.empty((-3.6 - 3.6 * k, 0, 0), train)
        L.box((3.2, 1.8, 0.8), (0, 0, 0.8), L.mat('#5d4327', rough=0.6), bevel=0.06, parent=wg)
        for j in range(3):
            L.box((2.8, 1.4, 0.25), (0, 0, 1.33 + 0.27 * j), L.mat(col, rough=0.7), bevel=0.04, parent=wg)
    L.bake(train, lambda t: {'loc': (-40 + 40 * H.ease(H.span(t, 13.9, 14.9)), TY, 0)}, 13.8, 15.0)
    homes = [(V((-8.5, 1.2, 0)), 'cottage', 15.0), (V((-4.6, 1.4, 0)), 'cottage', 15.35), (V((-8.4, 5.6, 0)), 'house', 15.7),
             (V((-0.6, 5.2, 0)), 'school', 16.05), (V((-4.6, 5.8, 0)), 'house', 16.4)]
    pop_at = []
    for p, kind, t in homes:
        if kind == 'cottage':
            o = mv_home(p, 2.8, 2.6, 2.0, '#e8dcc0', '#d9b166')
            pop_at.append((t, 4))
        elif kind == 'house':
            o = mv_home(p, 3.2, 2.8, 1.9, '#f2e6cd', '#c0503f', storeys=2)
            pop_at.append((t, 9))
        else:
            o = mv_home(p, 4.6, 2.8, 2.3, '#e8dcc0', '#4c7ca8')
            L.box((0.9, 0.9, 0.9), (0, 0, 3.6), L.mat('#e8b33c', rough=0.5), bevel=0.05, parent=o)
        L.pop(o, t, 0.4, 1.0)
        burst(p + V((0, 0, 1.0)), t, '#ffe066', n=8, r=0.12, speed=3.0, seed=int(t * 10))
        # a plank and a brick hop over from the train
        for j, col in enumerate(('#8a5f33', '#a9543f')):
            b = L.box((0.8, 0.3, 0.2), (0, 0, 0), L.mat(col, rough=0.7), bevel=0.03)
            a0 = V((-3.6 - 3.6 * j, TY, 1.8))
            L.bake(b, lambda u, a0=a0, p=p, t=t: {'loc': a0.lerp(p + V((0, 0, 1.0)), H.span(u, t - 0.45, t - 0.05))
                                                   + V((0, 0, 2.5 * math.sin(math.pi * H.span(u, t - 0.45, t - 0.05))))},
                   t - 0.5, t)
            L.pop(b, t - 0.45, 0.08, 1.0, out=t - 0.06, out_dur=0.05)
    # villagers strolling in
    for i in range(5):
        vg = L.empty((0, 0, 0), name='Villager')
        L.cyl(0.22, 0.75, (0, 0, 0.4), L.mat(rnd.choice(['#4c7ca8', '#e07a8c', '#8a6bb0', '#e8b33c']), rough=0.6),
              parent=vg, seg=12)
        L.sphere(0.2, (0, 0, 0.95), L.mat('#e0b083', rough=0.6), vg, seg=12)
        a0 = V((rnd.uniform(-10, 0), rnd.uniform(-1.5, 8.5), 0))
        a1 = a0 + V((rnd.uniform(-3, 3), rnd.uniform(-2, 2), 0))
        L.bake(vg, lambda t, a0=a0, a1=a1: {'loc': a0.lerp(a1, H.span(t, 15.0, 18.5, smooth=False))}, 14.9, 18.6)
        L.pop(vg, 15.2 + 0.25 * i, 0.3, 1.0)

    # ---- the Manor: a blueprint on the new land
    MN = V((14.6, -2.0, 0))
    manor = L.empty(MN, name='Manor')
    bp = H.veil('#74c0fc', 0.45)
    edge = L.glow('#d0ebff', 2.0)
    L.box((6.0, 4.6, 4.0), (0, 0.4, 2.0), bp, bevel=0.0, parent=manor)
    gable_prism(6.4, 1.8, 4.8, (0, 0.4, 4.0), bp, manor)
    for x in (-2.4, 2.4):
        L.box((2.0, 2.0, 4.8), (x, -1.4, 2.4), bp, bevel=0.0, parent=manor)
        L.cone(1.5, 1.8, (x, -1.4, 5.7), bp, parent=manor, seg=4)
    for x, y, w, d in ((0, -4.2, 8.4, 0.1), (0, 4.2, 8.4, 0.1), (-4.2, 0, 0.1, 8.4), (4.2, 0, 0.1, 8.4)):
        L.box((w, d, 0.06), (x, y, 0.05), edge, bevel=0.0, parent=manor)
    for o in manor.children:
        o.visible_shadow = False
    L.pop(manor, 22.05, 0.45, 0.85)

    # ---- camera
    def shotA(t):
        k = H.span(t, 0.0, 2.0, smooth=False)
        return (BR + V((-4.8 + 0.6 * k, -10.5 + 1.0 * k, 2.8)), BR + V((0, -1.0, 2.0)))

    def shotB(t):
        k = H.span(t, 2.0, 3.8, smooth=False)
        return (BR + V((3.2 - 0.8 * k, -12.5, 3.4)), BR + V((0, -5.5, 0.8)))

    camC = V((-2.5, -16.9, 9.6))
    TC = V((-4.6, -7.6, -0.4))

    def shotC(t):
        return (camC, TC)

    def shotD(t):
        k = H.span(t, 9.0, 10.45, smooth=False)
        return (HP + V((3.5 - 0.5 * k, -8.5 + k, 4.0 + 0.8 * k)), HP + V((0, 0, 1.6 + 0.5 * heli_h(t))))

    def shotE(t):
        return (CP + V((2.5, -5.2, 2.2)), CP + V((0, -0.8, 0.6)))

    def shotF(t):
        k = H.span(t, 11.55, 13.0, smooth=False)
        return (BK + V((2.4 - 0.6 * k, -8.5 + 0.8 * k, 2.6)), BK + V((0, -2.5, 1.0)))

    def shotG(t):
        a = math.radians(-110 + 35 * H.span(t, 13.0, 18.5, smooth=False))
        return (V((-4.0 + 20.0 * math.cos(a), 4.0 + 20.0 * math.sin(a), 14.0)), V((-3.5, 8.0, 0.0)))

    def shotI(t):
        k = H.ease(H.span(t, 18.5, 20.5))
        return (V((3.0, -30.0 - 6 * k, 22.0 + 6 * k)), V((2.0, 0.0, 0.0)))

    def shotJ(t):
        k = H.span(t, 22.0, END, smooth=False)
        return (MN + V((2.4 - 0.8 * k, -15.0 + 1.0 * k, 7.8 - 0.3 * k)), V((14.2, -2.0, 2.6)))

    H.shots((0.0, shotA), (2.0, shotB), (4.9, shotC), (9.0, shotD), (10.45, shotE), (11.55, shotF), (13.0, shotG),
            (18.5, shotI), (22.0, shotJ))

    # ---- the hook: the barn bursts
    for tt in (0.15, 0.35, 0.55):
        H.sfx(tt, 'thud', vol=0.7)
    H.shake(0.1, 0.65, 0.01)
    H.sfx(T_BURST, 'boom')
    H.sfx(T_BURST + 0.05, 'pop')
    H.flash(T_BURST)
    H.shake(T_BURST, 0.6, 0.03)
    H.punch(T_BURST, 1.15, 0.35)
    H.slam("BARN'S FULL!", T_BURST + 0.05, 1.95, y=2.4, size=2.4, sound='hit', spoken="The barn's full!")
    H.hush(2.05, 3.8, drop=False)
    H.overlay(2.05, 3.8)
    H.sfx(2.25, 'sad')
    H.counter('BARN %d/70', lambda t: 70, 2.05, 3.8, x=0.0, y=0.2, size=1.2, plate='#e03131')
    H.slam('NO ROOM?!', 2.3, 3.75, y=2.4, size=2.4, sound='scratch', hit=False, spoken='No room?!')
    H.card('TIME TO BAKE!', 3.8, 4.9, sound='drop', spoken='Time to bake!')

    # ---- how to play: tap the bakery, tap a field, tap the bubble
    T_BAKE = 5.25
    bx, by = hud_of(BK + V((0, -1.92, 1.25)), camC, TC)
    fx, fy = hud_of(FS + V((0, 0, 0.3)), camC, TC)
    ux, uy = hud_of(FS + V((0, 0, 2.3)), camC, TC)
    hand = H.hand(scale=0.72)
    L.pop(hand, 4.95, 0.25, 0.72, out=8.85, out_dur=0.2)
    L.key(hand, 4.95, loc=(bx + 1.8, by - 1.0, 1.2))
    L.key(hand, T_BAKE - 0.15, loc=(bx, by, 1.2))
    H.tap(hand, T_BAKE, bx, by)
    L.key(hand, T_BAKE + 0.4, loc=(bx, by, 1.2))
    L.key(hand, T_SOW - 0.2, loc=(fx, fy, 1.2))
    H.tap(hand, T_SOW, fx, fy)
    L.key(hand, T_SOW + 0.4, loc=(fx, fy, 1.2))
    L.key(hand, T_REAP - 0.25, loc=(ux, uy, 1.2))
    H.tap(hand, T_REAP, ux, uy)
    # wheat goes into the bakery, bread comes out
    for i in range(6):
        t0 = T_BAKE + 0.1 + 0.1 * i
        w = good('wheat', BR, 1.2)
        a0 = BK + V((3.5, -2.5, 0.4))
        L.bake(w, lambda t, a0=a0, t0=t0: {'loc': a0.lerp(BK + V((0, -1.6, 1.5)), H.span(t, t0, t0 + 0.35))
                                           + V((0, 0, 1.6 * math.sin(math.pi * H.span(t, t0, t0 + 0.35))))}, t0 - 0.05, t0 + 0.4)
        L.pop(w, t0, 0.08, 1.0, out=t0 + 0.33, out_dur=0.05)
    for i in range(3):
        b = good('bread', BK + V((-0.9 + 0.9 * i, -2.6, 0.3)), 1.5)
        L.pop(b, 5.9 + 0.12 * i, 0.3, 1.0, out=8.9, out_dur=0.1)
        H.sfx(5.9 + 0.12 * i, 'pop', vol=0.3)
    burst(FS + V((0, 0, 0.5)), T_SOW, '#a47148', n=8, r=0.08, speed=2.0, seed=140)
    for i in range(5):
        w = good('wheat', FS, 1.2)
        L.bake(w, lambda t, i=i: {'loc': FS + V((-0.6 + 0.3 * i, 0, 0.6 + 3.5 * H.span(t, T_REAP, T_REAP + 0.6)))},
               T_REAP - 0.05, T_REAP + 0.65)
        L.pop(w, T_REAP + 0.02 * i, 0.15, 1.0, out=T_REAP + 0.55, out_dur=0.1)
    H.sfx(T_REAP, 'pop')
    H.sfx(T_REAP + 0.05, 'swoosh', vol=0.3)
    L.caption('Make things to make room!', 5.0, 6.45, spoken='Make things, to make room!')
    L.caption('Tap to sow. Tap to reap!', 6.5, 8.95, spoken='Tap to sow. Tap to reap!')
    H.counter('BARN %d/70', lambda t: 70 if t < 5.6 else (70 - int(6 * H.span(t, 5.6, 6.2, smooth=False))
                                                         if t < T_REAP else 64 + 3), 4.9, 8.95, x=5.0, plate='#e03131')

    # ---- things that climb
    def coins(t):
        v = 120
        v += 140 * H.span(t, 9.7, 10.2, smooth=False)       # the helicopter pays more
        v += 285 * H.span(t, T_EGG, T_EGG + 0.5, smooth=False)
        v += 800 * H.span(t, T_CAKE + 0.1, T_CAKE + 0.7, smooth=False)
        v += 600 * H.span(t, 12.9, 13.9, smooth=False)
        return int(v)
    H.counter('COINS %d', coins, 9.0, 18.4, plate='#e0a800')
    L.caption('The helicopter pays more!', 9.05, 10.4, spoken='The helicopter pays more!')
    for i in range(3):
        H.sfx(9.75 + 0.08 * i, 'coin')
    H.sfx(10.0, 'whoosh', vol=0.3)
    H.slam('EGGS!', T_EGG + 0.02, 11.5, y=2.0, size=2.4, sound='hit', spoken='Eggs!')
    for i in range(3):
        H.sfx(T_EGG + 0.12 * i, 'pop', vol=0.35)
    H.sfx(T_CAKE, 'levelup')
    H.flash(T_CAKE, '#ffe3ef', strength=1.0)
    H.punch(T_CAKE, 1.12, 0.3)
    H.slam('CAKE!', T_CAKE + 0.03, 12.5, x=-2.0, y=2.1, size=2.6, sound='boom', spoken='Cake!')
    H.slam('+800!', T_CAKE + 0.35, 12.95, x=3.2, y=0.9, size=2.0, sound='hit', hit=False, tilt=-0.12)
    for i in range(6):
        H.sfx(T_CAKE + 0.35 + 0.06 * i, 'coin')
    H.sfx(13.05, 'levelup')
    H.slam('LEVEL UP!', 13.05, 13.95, y=2.1, size=2.2, sound='hit', spoken='Level up!')

    # ---- the payoff: a whole town
    H.sfx(13.95, 'whoosh', vol=0.4)
    H.sfx(14.9, 'thud', vol=0.5)
    L.caption('The train brings planks and bricks!', 14.05, 16.5, size=1.05, spoken='The train brings planks and bricks!')
    for p, kind, t in homes:
        H.sfx(t, 'pop')
        H.shake(t, 0.2, 0.008)
    H.counter('PEOPLE %d', lambda t: sum(n for tt, n in pop_at if tt <= t), 14.9, 18.4, x=5.0, plate='#4c7ca8')
    H.flash(16.85, '#fff3bf', strength=0.8)
    H.slam('A WHOLE TOWN!', 16.9, 18.4, y=-2.2, size=2.3, sound='boom', spoken='A whole town!')

    # ---- the cliffhanger: the fence moves
    H.hush(18.5, 22.0, drop=True)
    L.caption("Wait... what's that?", 18.6, 20.3, spoken="Wait. What's that?")
    for i in range(4):
        H.sfx(T_FENCE + 0.2 * i, 'thud', vol=0.6)
    H.sfx(T_FENCE, 'riser', dur=0.8)
    H.shake(T_FENCE, 0.8, 0.01)
    H.slam('MORE LAND!', 20.45, 21.95, y=2.2, size=2.4, sound='scratch', hit=False, spoken='More land!')
    H.sfx(20.45, 'boom')

    # ---- the challenge: the Manor
    H.sfx(22.05, 'sparkle')
    H.slam('CAN YOU BUILD\nTHE MANOR?', 22.1, END - 0.15, y=-2.05, size=1.6, sound=None, spoken='Can you build the Manor?')
    mx, my = hud_of(MN + V((-1.0, -1.0, 3.6)), *shotJ(23.3))
    my += 1.0   # tap higher up the blueprint, so the hand's cuff stays off the words
    h2 = H.hand(scale=0.7)
    L.pop(h2, 22.6, 0.25, 0.7, out=END - 0.2, out_dur=0.15)
    L.key(h2, 22.6, loc=(mx + 2.0, my - 1.2, 1.2))
    L.key(h2, 23.1, loc=(mx, my, 1.2))
    L.key(h2, 24.6, loc=(mx, my, 1.2))
    H.tap(h2, 23.3, mx, my)
    H.tap(h2, 24.2, mx, my)
