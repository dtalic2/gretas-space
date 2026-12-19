"""Ads for the snake games: Snake Clash, Milbil Clash and Snake."""
import math
import random

import adlib as L
import hooklib as H
from adlib import ad, F, SCENE_END
from mathutils import Vector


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
# A 30 s hook ad, first made on 2026-12-13 and remade from its own code on
# 2026-12-20 after the video was lost.
# Story: a giant gulps you (GAME OVER?!) - NOT SO FAST! - swipe to escape and
# eat berries - gobble little Milbils, x2 x5 x10 MEGA - rematch and revenge -
# the music stops, the ground shakes, the Milbil King rises - can YOU beat him?

END = 25.5      # the story runs to here, then the end card to 30 s

@ad('millbill', title='Milbil Clash', url='millbill/', icon='millbill', tint='#15803d', tint2='#22c55e',
    seconds=30, scene_end=END, end_card=H.end_card,
    end_hook='Only ONE Milbil can be King.',
    end_voice="Play Milbil Clash now. It's free!",
    music=dict(bpm=128, root=62, minor=True, seed=2, lead='square'),
    bloom=dict(threshold=0.7, strength=0.9, size=0.75), poster=23.2)
def milbil_clash():
    L.sky('#050508', '#0b0b16', ambient='#1a1a30', strength=0.5)
    L.sun(energy=1.2)
    grid_floor(30, 1.5, '#1e1b4b', 1.5)
    L.torus(12, 0.12, (0, 0, 0.1), L.glow('#4ade80', 3))
    rnd = random.Random(5)
    V = Vector

    T_GULP, B0, C0, D0, E0, F0 = 2.62, 4.9, 9.0, 14.5, 18.5, 22.0
    T_EAT = 16.75

    def p_b(t):
        u = max(0.0, t - B0)
        return V((2.0 * u, 0.9 * u + 1.4 * math.sin(0.9 * u), 0))
    pc = p_b(C0)
    r0, th0 = pc.length, math.atan2(pc.y, pc.x)

    def p_c(t):
        th = th0 + 0.36 * (t - C0)
        return V((r0 * math.cos(th), r0 * math.sin(th), 0))
    Q0 = p_c(D0)
    D = (-Q0).normalized()                 # from Chomp towards the middle
    N = V((-D.y, D.x, 0))                  # sideways
    GP = Q0 + D * 9.0                       # where the giant waits for the rematch
    Q1 = GP - D * 0.6                       # where Chomp ends up
    KP = Q1 + D * 24.0 + N * 8.0            # the King

    berry_t = [5.25 + i * 0.33 for i in range(11)]
    gob_t = [9.6, 10.5, 11.3, 12.0, 12.6, 13.15, 13.65]

    def steps(t, times, inc, dur=0.15):
        return sum(inc * H.ease((t - te) / dur) for te in times)

    def P(t):
        if t < B0:
            return V((0, 0, 0))
        if t < C0:
            return p_b(t)
        if t < D0:
            return p_c(t)
        if t < 16.0:
            return Q0 + V((0, 0, 0.6 * abs(math.sin((t - D0) * 5.0))))
        if t < 16.2:
            return Q0 - D * 0.8 * H.span(t, 16.0, 16.2)
        if t < T_EAT:
            return H.lerp(Q0 - D * 0.8, Q1, H.span(t, 16.2, T_EAT))
        if t < E0:
            return Q1
        jit = 0.07 * math.sin(t * 37.0) if t < F0 else 0.0
        return Q1 + N * jit

    def S(t):
        if t < T_GULP:
            return 1.0
        if t < 4.8:
            return max(0.0001, 1 - (t - T_GULP) / 0.08)
        s_ = 1.0 + steps(t, berry_t, 0.1) + steps(t, gob_t, 0.56) + 1.5 * H.ease((t - T_EAT) / 0.25)
        return s_ + 0.7 * math.sin(math.pi * H.clamp01((t - T_EAT) / 0.35))

    chomp_h = L.empty(name='Chomp')
    L.bake(chomp_h, lambda t: {'loc': P(t), 'scale': S(t)}, 0.0, END, scale=True)
    L.billboard(L.drawing('chomp', 1.0, (0, 0, 0), parent=chomp_h, strength=1.2))

    # the giant: hattie, 4.5 tall
    d0 = p_b(B0 + 0.02).normalized() if p_b(B0 + 0.02).length else V((1, 1, 0)).normalized()
    d0 = (p_b(B0 + 0.05) - p_b(B0)).normalized()

    def G(t):
        if t < B0 - 0.1:
            k = H.span(t, 0.3, 2.5)
            return H.lerp(V((9.0, 3.5, 0)), V((0.0, 0.8, 0)), k)
        if t < C0:
            return p_b(B0 + 0.8 * max(0.0, t - B0)) - d0 * 4.0
        return GP

    def Gs(t):
        if t < T_GULP:
            return 4.5
        if t < 2.95:
            return 4.5 + 0.6 * math.sin(math.pi * (t - T_GULP) / 0.33)
        if C0 <= t < D0 - 0.05:
            return 0.0001
        if t < 15.4:
            return 4.5
        if t < T_EAT:
            return 4.5 - 0.5 * H.span(t, 15.4, 15.8) + 0.12 * math.sin(t * 40)
        return max(0.0001, 4.0 * (1 - (t - T_EAT) / 0.08))

    giant = L.empty(name='Giant')
    L.bake(giant, lambda t: {'loc': G(t), 'scale': Gs(t)}, 0.0, END, scale=True)
    L.billboard(L.drawing('hattie', 1.0, (0, 0, 0), parent=giant, strength=1.25))

    # berries along the escape
    for tb in berry_t:
        p = p_b(tb)
        b = L.sphere(0.24, (p.x, p.y, 0.24), L.mat('#dc2626', rough=0.25, emit=1.2))
        L.sphere(0.05, (0, 0, 1.05), L.mat('#22c55e', emit=1), b, scale=(0.5, 0.2, 0.3))
        L.pop(b, 4.8, 0.01, 0.24, out=tb, out_dur=0.1)
        H.sfx(tb, 'pop', vol=0.3)
    for i in range(40):
        a, r = rnd.uniform(0, 2 * math.pi), rnd.uniform(2, 11)
        L.sphere(0.2, (r * math.cos(a), r * math.sin(a), 0.2), L.mat('#ef4444', rough=0.3, emit=1.0))

    # little Milbils to gobble, each a bit smaller than Chomp
    for i, te in enumerate(gob_t):
        home = p_c(te + 0.05)
        out = V((home.x, home.y, 0)).normalized()
        size = 0.5 * S(te - 0.2)
        start = home + out * (1.0 + S(te - 0.2) * 0.5)

        def little(t, te=te, start=start, ph=i * 1.3):
            if t < te - 0.3:
                return {'loc': start + V((0.25 * math.sin(t * 3 + ph), 0.25 * math.cos(t * 2.3 + ph), 0))}
            return {'loc': H.lerp(start, P(te), H.span(t, te - 0.3, te))}
        h = L.empty(name='Little')
        L.bake(h, little, C0 - 0.1, te + 0.1)
        L.billboard(L.drawing(['petal', 'scoop'][i % 2], 1.0, (0, 0, 0), parent=h, strength=1.1))
        L.key(h, C0 - 0.1, scale=0.0001)
        L.key(h, C0, scale=size)
        L.key(h, te - 0.02, scale=size)
        L.key(h, te + 0.06, scale=0.0001)
        L.set_interp(h, 'CONSTANT', 'scale')
        H.sfx(te, 'gulp')
        H.punch(te, 1.07, 0.22)

    # the Milbil King rises from beyond the arena, with a crown
    def kz(t):
        return -20.0 + 20.0 * H.span(t, 19.0, 21.2)
    king = L.empty(name='King')
    L.bake(king, lambda t: {'loc': KP + V((0, 0, kz(t)))}, E0, END)
    L.key(king, 0.0, scale=18.0)
    L.billboard(L.drawing('sunny', 1.0, (0, 0, 0), parent=king, strength=2.3))
    crown = L.empty(name='Crown')
    L.bake(crown, lambda t: {'loc': KP + V((0, 0, kz(t) + 18.3))}, E0, END)
    gold = L.glow('#ffd43b', 2.2)
    L.cyl(3.0, 1.6, (0, 0, 0.8), gold, parent=crown)
    for j in range(6):
        a = j * math.pi / 3
        L.cone(0.75, 2.6, (2.6 * math.cos(a), 2.6 * math.sin(a), 2.9), gold, parent=crown)
        L.sphere(0.4, (2.6 * math.cos(a), 2.6 * math.sin(a), 4.3), L.glow('#ff4d6d', 2.5), parent=crown)
    L.key(crown, 0.0, scale=0.0001)
    L.key(crown, 20.45, scale=1.0)
    L.set_interp(crown, 'CONSTANT', 'scale')

    # ---- camera: hard cuts between moves
    def tangent(fn, t):
        a, b = fn(t - 0.05), fn(t + 0.05)
        d = b - a
        return d.normalized() if d.length > 1e-6 else V((1, 0, 0))

    def shot_a(t):
        k = H.span(t, 0.4, 2.4)
        return (H.lerp(V((0, -4.6, 1.1)), V((0.2, -4.1, 1.0)), k), H.lerp(V((0, 0, 0.8)), V((0.5, 1.0, 1.9)), k))

    def shot_b(t):
        p, s_, d = P(t), S(t), tangent(p_b, t)
        return (p + d * (5.5 + 1.6 * s_) + V((0, 0, 2.2 + 0.9 * s_)), p - d * 1.5 + V((0, 0, 0.9 * s_)))

    def shot_c1(t):
        p, s_ = P(t), S(t)
        return (p + V((0, -(7 + s_), 9 + 1.2 * s_)), p + V((0, 0, 0.4 * s_)))

    def shot_c2(t):
        p, s_, d = P(t), S(t), tangent(p_c, t)
        n = V((-d.y, d.x, 0))
        return (p - n * (6 + 1.4 * s_) + V((0, 0, 1.4 + 0.5 * s_)), p + V((0, 0, 0.5 * s_)))

    def shot_c3(t):
        p, s_, d = P(t), S(t), tangent(p_c, t)
        return (p + d * (6.5 + 1.4 * s_) + V((0, 0, 1.2 + 0.45 * s_)), p + V((0, 0, 0.5 * s_)))

    mid = (Q0 + GP) * 0.5

    def shot_d1(t):
        k = H.span(t, D0, 16.0)
        return (mid - N * (17 - 2 * k) + V((0, 0, 4.5)), mid + V((0, 0, 3.0)))

    def shot_d2(t):
        k = H.span(t, 16.0, T_EAT, smooth=False)
        return (GP - D * 1.5 - N * (12 - 1.5 * k) + V((0, 0, 3.5)), GP - D * 1.5 + V((0, 0, 2.8)))

    def shot_d3(t):
        k = H.span(t, T_EAT, E0)
        return (Q1 - N * (14 + 3 * k) - D * 3 + V((0, 0, 5.5 + k)), Q1 + V((0, 0, 3.8)))

    CAM_E = Q1 - D * 14 + N * 4 + V((0, 0, 2.5))

    def shot_e(t):
        k = H.span(t, 19.0, 21.2)
        return (CAM_E, H.lerp(Q1 + V((0, 0, 4.0)), H.lerp(Q1, KP, 0.5) + V((0, 0, 8.0)), k))

    def shot_f(t):
        k = H.span(t, F0, END)
        return (H.lerp(CAM_E, CAM_E + D * 4 + V((0, 0, 0.6)), k), H.lerp(Q1, KP, 0.5) + V((0, 0, 8.5)))

    H.shots((0.0, shot_a), (B0, shot_b), (C0, shot_c1), (11.0, shot_c2), (12.8, shot_c3),
            (D0, shot_d1), (16.0, shot_d2), (T_EAT, shot_d3), (E0, shot_e), (F0, shot_f))

    # ---- the hook: a giant stomps in, and gulps you
    for tt in (0.5, 1.1, 1.7, 2.2):
        H.sfx(tt, 'thud')
        H.shake(tt, 0.25, 0.01)
    H.slam('UH OH...', 0.75, 2.45, y=2.7, size=2.0, sound='scratch', hit=False, spoken='Uh oh.')
    H.sfx(T_GULP, 'gulp', vol=0.8)
    H.punch(T_GULP, 1.18, 0.35)
    H.shake(T_GULP, 0.5, 0.028)
    H.hush(T_GULP, 3.8, drop=False)
    H.overlay(T_GULP + 0.04, 3.8)
    H.sfx(2.75, 'sad')
    H.slam('GAME OVER?!', 2.85, 3.78, y=0.4, size=2.2, sound='hit', spoken='Game over?')
    H.card('NOT SO FAST!', 3.8, B0, sound='drop', spoken='Not so fast!')

    # ---- swipe to steer, eat berries
    hand = H.hand(scale=0.8)
    L.pop(hand, 4.95, 0.25, 0.8, out=8.7, out_dur=0.2)
    for tt, x, y in ((4.95, 3.4, -2.2), (5.25, 3.4, -2.2), (6.7, 5.2, -1.0), (8.0, 4.2, -2.7), (8.7, 4.6, -2.0)):
        L.key(hand, tt, loc=(x, y, 1.2))
    H.tap(hand, 5.25, 3.4, -2.2, hold=3.2)
    H.counter('SIZE %d', lambda t: int(round(10 * max(1.0, S(t)) ** 2)), 5.0, 18.4)
    L.caption('Swipe to steer!', 5.15, 8.75, spoken='Swipe to steer, and eat the berries!')

    # ---- gobble, combos
    L.caption('Gobble the little ones!', 9.1, 11.2, spoken='Gobble up the little ones!')
    H.slam('x2!', 9.62, 10.45, x=4.6, y=2.3, size=1.8, sound='hit', hit=False, tilt=0.12)
    H.slam('x5!', 11.32, 12.0, x=-4.6, y=2.1, size=2.0, sound='hit', hit=False, tilt=-0.12)
    L.caption('Bigger and BIGGER!', 11.85, 14.4, spoken='Bigger, and bigger!')
    H.slam('x10!', 12.62, 13.4, x=4.2, y=2.4, size=2.2, sound='hit', hit=False, tilt=0.1)
    H.slam('MEGA!', 13.67, 14.45, y=2.3, size=2.5, sound='boom')

    # ---- rematch and revenge
    H.slam('REMATCH!', 14.6, 15.95, x=1.2, y=2.2, size=2.2, sound='boom', spoken='Rematch!')
    H.sfx(16.0, 'riser', dur=0.75)
    H.sfx(T_EAT, 'boom')
    H.sfx(T_EAT, 'gulp', vol=0.9)
    H.flash(T_EAT)
    H.shake(T_EAT, 0.7, 0.035)
    H.punch(T_EAT, 1.22, 0.45)
    H.slam('REVENGE!!', 16.95, 18.4, x=1.2, y=2.2, size=2.4, sound='hit', spoken='Revenge!')

    # ---- the cliffhanger: silence, footsteps, the King
    H.hush(E0, F0, drop=True)
    for tt in (18.9, 19.6, 20.3, 21.0):
        H.sfx(tt, 'thud', vol=1.0)
        H.shake(tt, 0.3, 0.014)
    L.caption("Wait... what's that?", 18.7, 20.3, spoken="Wait. What's that?")
    H.sfx(20.6, 'riser', dur=1.4)
    H.slam('THE MILBIL KING?!', 20.45, 21.95, y=2.9, size=1.7, sound='scratch', hit=False, spoken='The Milbil King?!')

    # ---- the challenge
    H.slam('CAN YOU BEAT\nTHE KING?', F0 + 0.05, END - 0.15, y=-2.2, size=1.75, sound=None,
           spoken='Can YOU beat the King?')
    h2 = H.hand(scale=0.75)
    L.pop(h2, 22.9, 0.25, 0.75, out=END - 0.2, out_dur=0.15)
    # the tap point sits high enough that the hand's cuff stays clear of the words
    for tt, x, y in ((22.9, 3.8, 2.6), (23.4, 1.6, 2.2), (24.6, 1.6, 2.2)):
        L.key(h2, tt, loc=(x, y, 1.2))
    H.tap(h2, 23.55, 1.6, 2.2)
    H.tap(h2, 24.35, 1.6, 2.2)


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
