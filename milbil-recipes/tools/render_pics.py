"""
Render a photo-style picture of every recipe in data/*.json, with Blender.

    blender -b -P tools/render_pics.py                    # only pictures that are new or changed
    blender -b -P tools/render_pics.py -- --force         # every picture again
    blender -b -P tools/render_pics.py -- --only a,b      # just these recipe ids
    blender -b -P tools/render_pics.py -- --data x.json --out /tmp/pics   # try a test file

Each recipe's `pic` (see tools/FORMAT.md) says which kind of dish to build and
its colours. The dish is built from simple shapes on a plate or in a bowl,
put on a table and photographed with a soft window light and a shallow depth
of field. Pictures go to pics/<id>.jpg; pics/index.json remembers which `pic`
made each one, so changing a recipe's picture re-renders just that one.
"""
import bpy
import bmesh
import glob
import hashlib
import json
import math
import os
import random
import sys
import time
from mathutils import Vector, Matrix, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from check_recipes import expand   # noqa: E402

W, H = 512, 384
TAU = math.tau
rng = random.Random(1)

# ---------------------------------------------------------------- colours + materials

def srgb(h):
    h = h.lstrip('#')
    return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]


def lin(h):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in srgb(h)) + (1.0,)


def shade(h, f):
    c = [min(1, max(0, x * f)) for x in srgb(h)]
    return '#%02x%02x%02x' % tuple(int(x * 255) for x in c)


def mix(a, b, t):
    ca, cb = srgb(a), srgb(b)
    return '#%02x%02x%02x' % tuple(int((x + (y - x) * t) * 255) for x, y in zip(ca, cb))


MATS = {}


def mat(h, rough=0.55, sss=0.0, bump=0.0, mottle=0.18, scale=14.0, spec=0.5, alpha=1.0, coat=0.0, metal=0.0):
    """A food material: the colour `h`, a little mottled (baked things more), with optional bumps."""
    if not h:
        h = '#cccccc'
    key = (h, rough, sss, bump, mottle, scale, spec, alpha, coat, metal)
    if key in MATS:
        return MATS[key]
    m = bpy.data.materials.new('m%d' % len(MATS))
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get('Principled BSDF')
    b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = spec
    b.inputs['Metallic'].default_value = metal
    if sss:
        b.inputs['Subsurface Weight'].default_value = sss
        b.inputs['Subsurface Radius'].default_value = (1.0, 0.45, 0.25)
        b.inputs['Subsurface Scale'].default_value = 0.08
    if coat:
        b.inputs['Coat Weight'].default_value = coat
        b.inputs['Coat Roughness'].default_value = 0.08
    if mottle or bump:
        tc = nt.nodes.new('ShaderNodeTexCoord')
        nz = nt.nodes.new('ShaderNodeTexNoise')
        nz.inputs['Scale'].default_value = scale
        nz.inputs['Detail'].default_value = 8.0
        nz.inputs['Roughness'].default_value = 0.62
        nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    if mottle:
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        e0, e1 = ramp.color_ramp.elements
        e0.position, e1.position = 0.3, 0.72
        e0.color = lin(shade(h, 1 - mottle))
        e1.color = lin(shade(h, 1 + mottle * 0.35))
        nt.links.new(nz.outputs['Fac'], ramp.inputs['Fac'])
        nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    else:
        b.inputs['Base Color'].default_value = lin(h)
    if bump:
        bp = nt.nodes.new('ShaderNodeBump')
        bp.inputs['Strength'].default_value = bump
        bp.inputs['Distance'].default_value = 0.03
        nt.links.new(nz.outputs['Fac'], bp.inputs['Height'])
        nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        try:
            m.surface_render_method = 'BLENDED'
        except Exception:
            m.blend_method = 'BLEND'
    MATS[key] = m
    return m


# Material presets for kinds of food surface.
def baked(h, bump=0.35):  return mat(h, rough=0.62, bump=bump, mottle=0.28, scale=18)
def crumb(h):             return mat(h, rough=0.8, bump=0.6, mottle=0.22, scale=40)
def creamy(h):            return mat(h, rough=0.42, sss=0.25, mottle=0.06, scale=6)
def glossy(h):            return mat(h, rough=0.16, mottle=0.05, scale=5, coat=0.4)
def fruit(h):             return mat(h, rough=0.3, sss=0.2, mottle=0.12, scale=10, coat=0.3)
def matte(h):             return mat(h, rough=0.7, mottle=0.12, scale=12)
def ceramic(h='#f7f5f0'): return mat(h, rough=0.18, mottle=0.0, spec=0.6, coat=0.6)
def glassm():             return mat('#e8f0f2', rough=0.04, mottle=0.0, alpha=0.18, spec=0.9, coat=1.0)
def liquid(h):            return mat(h, rough=0.12, sss=0.2, mottle=0.03, scale=4, coat=0.5)


# ---------------------------------------------------------------- building meshes

COLL = None


def M(loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    if not isinstance(scale, (tuple, list)):
        scale = (scale, scale, scale)
    return Matrix.LocRotScale(Vector(loc), Euler(rot).to_quaternion(), Vector(scale))


class Batch:
    """Many primitives in one mesh (one object), each with its own material."""

    def __init__(self, name='part'):
        self.bm = bmesh.new()
        self.mats = []
        self.name = name

    def _tag(self, n0, m):
        if m not in self.mats:
            self.mats.append(m)
        mi = self.mats.index(m)
        self.bm.faces.ensure_lookup_table()
        for i in range(n0, len(self.bm.faces)):
            self.bm.faces[i].material_index = mi

    def sphere(self, m, loc, r=1.0, scale=(1, 1, 1), rot=(0, 0, 0), seg=16):
        n0 = len(self.bm.faces)
        s = scale if isinstance(scale, (tuple, list)) else (scale,) * 3
        bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=max(6, seg // 2), radius=r,
                                  matrix=M(loc, rot, s))
        self._tag(n0, m)

    def ico(self, m, loc, r=1.0, scale=(1, 1, 1), rot=(0, 0, 0), sub=1):
        n0 = len(self.bm.faces)
        s = scale if isinstance(scale, (tuple, list)) else (scale,) * 3
        bmesh.ops.create_icosphere(self.bm, subdivisions=sub, radius=r, matrix=M(loc, rot, s))
        self._tag(n0, m)

    def cyl(self, m, loc, r=1.0, h=1.0, r2=None, rot=(0, 0, 0), seg=32, scale=(1, 1, 1)):
        """A cylinder (or cone, with r2) standing on `loc`."""
        n0 = len(self.bm.faces)
        mm = M(loc, rot, scale) @ Matrix.Translation((0, 0, h / 2))
        bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=seg,
                              radius1=r, radius2=r if r2 is None else r2, depth=h, matrix=mm)
        self._tag(n0, m)

    def box(self, m, loc, size=(1, 1, 1), rot=(0, 0, 0)):
        n0 = len(self.bm.faces)
        bmesh.ops.create_cube(self.bm, size=1.0, matrix=M(loc, rot, size))
        self._tag(n0, m)

    def lathe(self, m, prof, seg=48, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), angle=TAU, a0=0.0):
        """Spin a (radius, z) profile around the z axis."""
        n0 = len(self.bm.faces)
        bm2 = bmesh.new()
        vs = [bm2.verts.new((max(r, 0.0), 0, z)) for r, z in prof]
        es = [bm2.edges.new((vs[i], vs[i + 1])) for i in range(len(vs) - 1)]
        full = abs(angle - TAU) < 1e-6
        bmesh.ops.spin(bm2, geom=vs + es, cent=(0, 0, 0), axis=(0, 0, 1), angle=angle,
                       steps=seg, use_merge=full, use_duplicate=False)
        bmesh.ops.remove_doubles(bm2, verts=bm2.verts, dist=1e-5)
        bmesh.ops.rotate(bm2, verts=bm2.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(a0, 3, 'Z'))
        if not full:   # close the cut ends
            pass
        mm = M(loc, rot, scale)
        bmesh.ops.transform(bm2, matrix=mm, verts=bm2.verts)
        me = bpy.data.meshes.new('tmp')
        bm2.to_mesh(me)
        bm2.free()
        self.bm.from_mesh(me)
        bpy.data.meshes.remove(me)
        self._tag(n0, m)

    def sector(self, m, r0, r1, z0, z1, a0, a1, seg=24, loc=(0, 0, 0), rot=(0, 0, 0)):
        """A closed solid: the ring r0..r1, z0..z1, between angles a0 and a1 (a cake wedge when r0 = 0)."""
        n0 = len(self.bm.faces)
        bm2 = bmesh.new()
        steps = max(2, int(seg * (a1 - a0) / TAU) + 2)
        rings = []
        for i in range(steps + 1):
            a = a0 + (a1 - a0) * i / steps
            c, s = math.cos(a), math.sin(a)
            rings.append([bm2.verts.new((r * c, r * s, z)) for r, z in ((r0, z0), (r1, z0), (r1, z1), (r0, z1))])
        for i in range(steps):
            A, B = rings[i], rings[i + 1]
            for k in range(4):
                bm2.faces.new((A[k], B[k], B[(k + 1) % 4], A[(k + 1) % 4]))
        bm2.faces.new(list(reversed(rings[0])))
        bm2.faces.new(rings[-1])
        bmesh.ops.remove_doubles(bm2, verts=bm2.verts, dist=1e-6)
        bmesh.ops.recalc_face_normals(bm2, faces=bm2.faces)
        bmesh.ops.transform(bm2, matrix=M(loc, rot), verts=bm2.verts)
        me = bpy.data.meshes.new('tmp')
        bm2.to_mesh(me)
        bm2.free()
        self.bm.from_mesh(me)
        bpy.data.meshes.remove(me)
        self._tag(n0, m)

    def prism(self, m, pts, z0, z1, loc=(0, 0, 0), rot=(0, 0, 0)):
        """A 2D outline (x, y) pushed up from z0 to z1."""
        n0 = len(self.bm.faces)
        bm2 = bmesh.new()
        bot = [bm2.verts.new((x, y, z0)) for x, y in pts]
        top = [bm2.verts.new((x, y, z1)) for x, y in pts]
        n = len(pts)
        bm2.faces.new(list(reversed(bot)))
        bm2.faces.new(top)
        for i in range(n):
            bm2.faces.new((bot[i], bot[(i + 1) % n], top[(i + 1) % n], top[i]))
        bmesh.ops.recalc_face_normals(bm2, faces=bm2.faces)
        bmesh.ops.transform(bm2, matrix=M(loc, rot), verts=bm2.verts)
        me = bpy.data.meshes.new('tmp')
        bm2.to_mesh(me)
        bm2.free()
        self.bm.from_mesh(me)
        bpy.data.meshes.remove(me)
        self._tag(n0, m)

    def torus(self, m, loc, R, r, rot=(0, 0, 0), seg=40, rseg=14, scale=(1, 1, 1), arc=TAU, a0=0.0):
        prof = [(R + r * math.cos(t), r * math.sin(t)) for t in [TAU * i / rseg for i in range(rseg + 1)]]
        self.lathe(m, prof, seg=seg, loc=loc, rot=rot, scale=scale, angle=arc, a0=a0)

    def done(self, smooth=True, bevel=0.0, bevel_seg=3, subsurf=0, displace=0.0, dscale=0.35, sharp=40):
        if not self.bm.verts:
            self.bm.free()
            return None
        me = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(me)
        self.bm.free()
        for mm in self.mats:
            me.materials.append(mm)
        o = bpy.data.objects.new(self.name, me)
        COLL.objects.link(o)
        if smooth:
            me.shade_smooth()
            if sharp:
                try:
                    me.set_sharp_from_angle(angle=math.radians(sharp))
                except Exception:
                    pass
        if bevel:
            md = o.modifiers.new('bevel', 'BEVEL')
            md.width = bevel
            md.segments = bevel_seg
            md.limit_method = 'ANGLE'
            md.harden_normals = False
        if subsurf:
            md = o.modifiers.new('sub', 'SUBSURF')
            md.levels = md.render_levels = subsurf
        if displace:
            tex = bpy.data.textures.new('lumps', 'CLOUDS')
            tex.noise_scale = dscale
            md = o.modifiers.new('disp', 'DISPLACE')
            md.texture = tex
            md.strength = displace
            md.texture_coords = 'GLOBAL'
            md.mid_level = 0.5
        return o


def tube(m, pts, r, name='tube', order=4):
    """A smooth tube along points: noodles, drizzles, stems."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = r
    cu.bevel_resolution = 3
    cu.use_fill_caps = True
    sp = cu.splines.new('NURBS')
    sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        sp.points[i].co = (p[0], p[1], p[2], 1)
    sp.order_u = min(order, len(pts))
    sp.use_endpoint_u = True
    sp.resolution_u = 6
    o = bpy.data.objects.new(name, cu)
    cu.materials.append(m)
    COLL.objects.link(o)
    return o


# ---------------------------------------------------------------- garnish (deco)

def pick(tops, n):
    if not tops:
        return []
    return [tops[rng.randrange(len(tops))] for _ in range(n)]


def disc_slice(b, m_flesh, m_rim, p, r, h=0.035, tilt=0.25):
    rot = (rng.uniform(-tilt, tilt), rng.uniform(-tilt, tilt), rng.uniform(0, TAU))
    b.cyl(m_rim, p, r, h, rot=rot, seg=20)
    b.cyl(m_flesh, Vector(p) + Vector((0, 0, 0.004)), r * 0.86, h, rot=rot, seg=20)


def deco(kind, tops, s=1.0, n=None):
    """Scatter garnish over the points `tops` (on top of the food). `s` scales the pieces."""
    if not kind or kind == 'none' or not tops:
        return
    b = Batch('deco')
    count = lambda d: n if n else d
    if kind in ('strawberries', 'berries'):
        k = count(5 if kind == 'strawberries' else 3)
        for p in pick(tops, k):
            rot = (rng.uniform(-0.6, 0.6), rng.uniform(-0.6, 0.6), rng.uniform(0, TAU))
            b.sphere(fruit('#d42a32'), p + Vector((0, 0, 0.07 * s)), 0.09 * s, scale=(1, 1, 1.25), rot=rot, seg=14)
            b.sphere(matte('#4e9a2f'), p + Vector((0, 0, 0.17 * s)), 0.05 * s, scale=(1, 1, 0.3), seg=8)
    if kind in ('blueberries', 'berries'):
        for p in pick(tops, count(12 if kind == 'blueberries' else 5)):
            b.sphere(mat('#2f3a66', rough=0.45, mottle=0.25, scale=30), p + Vector((0, 0, 0.04 * s)), 0.05 * s, seg=12)
    if kind in ('raspberries', 'berries'):
        for p in pick(tops, count(7 if kind == 'raspberries' else 3)):
            b.ico(mat('#c8264a', rough=0.5, bump=0.8, mottle=0.2, scale=60), p + Vector((0, 0, 0.06 * s)),
                  0.065 * s, scale=(1, 1, 1.15), sub=2)
    if kind == 'cherries':
        for p in pick(tops, count(4)):
            b.sphere(glossy('#a3101f'), p + Vector((0, 0, 0.08 * s)), 0.085 * s, seg=16)
            tube(matte('#5a7a2a'), [p + Vector((0, 0, 0.15 * s)), p + Vector((0.03, 0.02, 0.26 * s)),
                                   p + Vector((0.08, 0.05, 0.34 * s))], 0.008 * s)
    if kind == 'banana':
        for p in pick(tops, count(7)):
            disc_slice(b, fruit('#f4e7b3'), fruit('#f0dc93'), p, 0.1 * s, 0.035 * s)
    if kind in ('lemon', 'orange', 'lime'):
        rim, flesh = {'lemon': ('#f2d21c', '#f6e47a'), 'orange': ('#f08a16', '#f6a83c'),
                      'lime': ('#5aa52a', '#a9d46a')}[kind]
        for p in pick(tops, count(3)):
            disc_slice(b, fruit(flesh), fruit(rim), p, 0.14 * s, 0.03 * s, tilt=0.5)
    if kind == 'kiwi':
        for p in pick(tops, count(5)):
            disc_slice(b, fruit('#8cbf3a'), matte('#7a5a35'), p, 0.12 * s, 0.03 * s)
    if kind == 'tomato':
        for p in pick(tops, count(6)):
            b.sphere(fruit('#d8301e'), p + Vector((0, 0, 0.03 * s)), 0.08 * s, scale=(1, 1, 0.55), seg=14)
    if kind in ('mint', 'herbs'):
        col = '#3f8f3a' if kind == 'mint' else '#2f7a2a'
        for p in pick(tops, count(6 if kind == 'mint' else 12)):
            b.sphere(mat(col, rough=0.45, mottle=0.2, scale=20), p + Vector((0, 0, 0.02 * s)),
                     0.07 * s * (1 if kind == 'mint' else 0.6), scale=(1, 0.55, 0.12),
                     rot=(rng.uniform(-0.4, 0.4), rng.uniform(-0.3, 0.3), rng.uniform(0, TAU)), seg=10)
    if kind == 'chocolate':
        for p in pick(tops, count(14)):
            b.box(glossy('#3b2112'), p + Vector((0, 0, 0.02 * s)), (0.09 * s, 0.04 * s, 0.02 * s),
                  rot=(rng.uniform(-0.5, 0.5), rng.uniform(-0.5, 0.5), rng.uniform(0, TAU)))
    if kind == 'chips':
        for p in pick(tops, count(14)):
            b.cyl(glossy('#3a2010'), p, 0.035 * s, 0.05 * s, r2=0.004, seg=10)
    if kind == 'sprinkles':
        cols = ['#ff4d6d', '#ffd23f', '#3ec1d3', '#7ad151', '#a06cd5', '#ffffff', '#ff8c42']
        for p in pick(tops, count(70)):
            b.cyl(glossy(rng.choice(cols)), p + Vector((0, 0, 0.012 * s)), 0.012 * s, 0.07 * s,
                  rot=(math.pi / 2, 0, rng.uniform(0, TAU)), seg=6)
    if kind == 'candy':
        cols = ['#e63946', '#ffb703', '#2a9d8f', '#3a86ff', '#8338ec', '#fb5607']
        for p in pick(tops, count(10)):
            b.sphere(glossy(rng.choice(cols)), p + Vector((0, 0, 0.025 * s)), 0.06 * s, scale=(1, 1, 0.42),
                     rot=(rng.uniform(-0.4, 0.4), 0, 0), seg=14)
    if kind == 'nuts':
        for p in pick(tops, count(12)):
            b.sphere(baked('#b9824c', 0.5), p + Vector((0, 0, 0.025 * s)), 0.05 * s, scale=(1.4, 0.9, 0.6),
                     rot=(0, 0, rng.uniform(0, TAU)), seg=10)
    if kind in ('seeds', 'sesame'):
        col = '#efe2bf' if kind == 'sesame' else '#6d5a3a'
        for p in pick(tops, count(60)):
            b.sphere(matte(col), p + Vector((0, 0, 0.006 * s)), 0.014 * s, scale=(1.6, 0.9, 0.5),
                     rot=(0, 0, rng.uniform(0, TAU)), seg=6)
    if kind == 'cream':
        for p in pick(tops, count(3)):
            whip(b, creamy('#fbf6ea'), p, 0.14 * s)
    if kind in ('caramel', 'sauce'):
        col = '#b8661e' if kind == 'caramel' else '#4a2414'
        drizzle(glossy(col), tops, 0.016 * s)
    if kind == 'cookie':
        for p in pick(tops, count(14)):
            b.box(crumb('#2b1d18'), p + Vector((0, 0, 0.015 * s)), (0.07 * s, 0.05 * s, 0.03 * s),
                  rot=(rng.uniform(-0.5, 0.5), rng.uniform(-0.5, 0.5), rng.uniform(0, TAU)))
    if kind == 'oreo':
        for p in pick(tops, count(4)):
            rot = (rng.uniform(-0.5, 0.5), rng.uniform(-0.5, 0.5), 0)
            b.cyl(matte('#211a18'), p, 0.12 * s, 0.03 * s, rot=rot, seg=24)
            b.cyl(matte('#f5f1e8'), p + Vector((0, 0, 0.03 * s)), 0.105 * s, 0.022 * s, rot=rot, seg=24)
            b.cyl(matte('#211a18'), p + Vector((0, 0, 0.052 * s)), 0.12 * s, 0.03 * s, rot=rot, seg=24)
    if kind == 'coconut':
        for p in pick(tops, count(40)):
            b.box(matte('#fbf8f1'), p + Vector((0, 0, 0.008 * s)), (0.05 * s, 0.015 * s, 0.006 * s),
                  rot=(rng.uniform(-0.6, 0.6), rng.uniform(-0.6, 0.6), rng.uniform(0, TAU)))
    if kind == 'cheese':
        for p in pick(tops, count(40)):
            b.box(mat('#f2c94c', rough=0.5, sss=0.2), p + Vector((0, 0, 0.01 * s)), (0.1 * s, 0.018 * s, 0.012 * s),
                  rot=(rng.uniform(-0.6, 0.6), rng.uniform(-0.6, 0.6), rng.uniform(0, TAU)))
    if kind == 'chilli':
        for p in pick(tops, count(8)):
            b.torus(glossy('#d62a1e'), p + Vector((0, 0, 0.01 * s)), 0.035 * s, 0.012 * s, seg=12, rseg=6,
                    rot=(rng.uniform(-0.4, 0.4), rng.uniform(-0.4, 0.4), 0))
    if kind == 'spring-onion':
        for p in pick(tops, count(14)):
            b.torus(mat('#5fae3c', rough=0.4), p + Vector((0, 0, 0.01 * s)), 0.03 * s, 0.01 * s, seg=12, rseg=6,
                    rot=(rng.uniform(-0.4, 0.4), rng.uniform(-0.4, 0.4), 0))
    if kind == 'olives':
        for p in pick(tops, count(8)):
            b.torus(glossy('#2b2622'), p + Vector((0, 0, 0.015 * s)), 0.04 * s, 0.022 * s, seg=14, rseg=8)
    if kind == 'marshmallows':
        for p in pick(tops, count(7)):
            b.cyl(mat(rng.choice(['#fdfbf7', '#ffd6e5']), rough=0.75, sss=0.3), p, 0.07 * s, 0.09 * s,
                  rot=(rng.uniform(-0.6, 0.6), rng.uniform(-0.6, 0.6), 0), seg=16)
    if kind == 'icing-sugar':
        for p in pick(tops, count(160)):
            b.sphere(matte('#ffffff'), p + Vector((0, 0, 0.005)), 0.012 * s, scale=(1, 1, 0.4), seg=6)
    if kind in ('mango', 'pineapple', 'watermelon', 'apple', 'peach', 'avocado'):
        col = {'mango': '#f6a623', 'pineapple': '#f5d547', 'watermelon': '#e8404f', 'apple': '#f3ecc8',
               'peach': '#f4a259', 'avocado': '#9cc256'}[kind]
        for p in pick(tops, count(7)):
            rot = (rng.uniform(-0.4, 0.4), rng.uniform(-0.4, 0.4), rng.uniform(0, TAU))
            if kind in ('apple', 'peach', 'avocado'):
                b.sphere(fruit(col), p + Vector((0, 0, 0.025 * s)), 0.13 * s, scale=(1, 0.3, 0.25), rot=rot, seg=14)
            else:
                b.box(fruit(col), p + Vector((0, 0, 0.04 * s)), (0.09 * s, 0.09 * s, 0.08 * s), rot=rot)
    if kind == 'passionfruit':
        for p in pick(tops, count(10)):
            b.sphere(glossy('#f2a81d'), p + Vector((0, 0, 0.01 * s)), 0.05 * s, scale=(1, 1, 0.35), seg=10)
            b.sphere(glossy('#1b1410'), p + Vector((0, 0, 0.025 * s)), 0.018 * s, seg=8)
    if kind == 'grapes':
        for p in pick(tops, count(8)):
            b.sphere(fruit(rng.choice(['#8bbf4a', '#6e2f5c'])), p + Vector((0, 0, 0.06 * s)), 0.07 * s,
                     scale=(1, 1, 1.15), seg=14)
    if kind == 'mushroom':
        for p in pick(tops, count(7)):
            b.sphere(matte('#c9b59a'), p + Vector((0, 0, 0.02 * s)), 0.08 * s, scale=(1, 0.25, 0.8),
                     rot=(math.pi / 2, 0, rng.uniform(0, TAU)), seg=12)
    if kind == 'corn':
        for p in pick(tops, count(20)):
            b.sphere(glossy('#f4c430'), p + Vector((0, 0, 0.02 * s)), 0.03 * s, scale=(1, 0.8, 0.8), seg=8)
    if kind == 'peas':
        for p in pick(tops, count(18)):
            b.sphere(glossy('#5aa531'), p + Vector((0, 0, 0.025 * s)), 0.032 * s, seg=10)
    if kind == 'egg':
        for p in pick(tops, count(2)):
            rot = (0, 0, rng.uniform(0, TAU))
            b.sphere(creamy('#fbfaf5'), p + Vector((0, 0, 0.0)), 0.15 * s, scale=(1, 0.75, 0.5), rot=rot, seg=18)
            b.sphere(creamy('#f4b223'), p + Vector((0, 0, 0.05 * s)), 0.075 * s, scale=(1, 1, 0.45), seg=14)
    o = b.done(bevel=0.0)
    return o


def whip(b, m, p, r):
    """A piped swirl of cream: stacked rings getting smaller, with a peak."""
    p = Vector(p)
    for i, (rr, zz) in enumerate(((1.0, 0.0), (0.82, 0.55), (0.6, 1.0), (0.36, 1.35))):
        b.torus(m, p + Vector((0, 0, zz * r)), rr * r * 0.75, r * 0.36 * (1 - i * 0.12), seg=24, rseg=10,
                rot=(0, 0, i))
    b.cyl(m, p + Vector((0, 0, 1.45 * r)), r * 0.25, r * 0.55, r2=0.002, seg=16)


def drizzle(m, tops, r):
    if len(tops) < 4:
        return
    xs = [t.x for t in tops]
    ys = [t.y for t in tops]
    zt = max(t.z for t in tops)
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    for k in range(3):
        pts = []
        for i in range(9):
            t = i / 8
            x = x0 + (x1 - x0) * t
            y = y0 + (y1 - y0) * (0.2 + 0.6 * ((i % 2) * 0.8 + 0.1) + rng.uniform(-0.08, 0.08)) + (k - 1) * 0.05
            near = min(tops, key=lambda q: (q.x - x) ** 2 + (q.y - y) ** 2)
            if (near.x - x) ** 2 + (near.y - y) ** 2 > 0.04:
                continue
            pts.append((x, y, near.z + r))
        if len(pts) >= 3:
            tube(m, pts, r)


# ---------------------------------------------------------------- tableware

def plate(r=1.3, col=None):
    col = col or '#f7f5f0'
    b = Batch('plate')
    prof = [(0, 0.05), (0.62 * r, 0.05), (0.78 * r, 0.065), (0.93 * r, 0.12), (r, 0.145), (r * 1.01, 0.135),
            (0.94 * r, 0.1), (0.78 * r, 0.035), (0.52 * r, 0.0), (0.5 * r, 0.0), (0, 0.012)]
    b.lathe(ceramic(col), prof, seg=72)
    b.done()
    return 0.05


def board(r=1.4, round_=True):
    b = Batch('board')
    wood = mat('#b8875a', rough=0.6, mottle=0.25, scale=6, bump=0.08)
    if round_:
        b.cyl(wood, (0, 0, 0), r, 0.1, seg=64)
    else:
        b.box(wood, (0, 0, 0.05), (2 * r, 1.4 * r, 0.1))
    b.done(bevel=0.02)
    return 0.1


def bowl_ware(r=1.05, h=0.62, col=None):
    col = col or rng.choice(['#f7f5f0', '#f7f5f0', '#dfe9f2', '#f4e3d3', '#2f5d7c', '#e9dccf'])
    b = Batch('bowl')
    prof = [(0, 0.06), (0.55 * r, 0.075), (0.82 * r, 0.22), (0.95 * r, 0.45), (r * 0.985, h),
            (r * 1.02, h), (r * 1.0, 0.45), (0.86 * r, 0.2), (0.52 * r, 0.02), (0.48 * r, 0.0), (0, 0.0)]
    b.lathe(ceramic(col), prof, seg=72)
    b.done()
    return h


def bowl_radius_at(z, r=1.05, h=0.62):
    pts = [(0.06, 0.55 * r), (0.22, 0.82 * r), (0.45, 0.95 * r), (h, r * 0.985)]
    for (z0, r0), (z1, r1) in zip(pts, pts[1:]):
        if z0 <= z <= z1:
            return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
    return 0.95 * r


def glass_ware(r=0.46, h=1.55, loc=(0, 0, 0), alpha=True):
    b = Batch('glass')
    prof = [(0, 0.0), (r * 0.92, 0.0), (r, 0.06), (r * 1.03, h), (r * 0.98, h), (r * 0.95, 0.1), (0, 0.1)]
    b.lathe(glassm(), prof, seg=56, loc=loc)
    b.done()


def tops_disc(cx, cy, z, r, n=90, ring=False):
    out = []
    for _ in range(n):
        a = rng.uniform(0, TAU)
        d = r * (rng.uniform(0.75, 1.0) if ring else math.sqrt(rng.random()))
        out.append(Vector((cx + d * math.cos(a), cy + d * math.sin(a), z)))
    return out


def tops_dome(c, rx, rz, n=90, cap=0.75, ry=None):
    """Points on the upper part of an ellipsoid centred at c."""
    ry = ry or rx
    out = []
    for _ in range(n):
        a = rng.uniform(0, TAU)
        t = math.acos(rng.uniform(1 - cap, 1.0))     # angle from the top
        out.append(Vector((c[0] + rx * math.sin(t) * math.cos(a), c[1] + ry * math.sin(t) * math.sin(a),
                           c[2] + rz * math.cos(t))))
    return out


# ---------------------------------------------------------------- the dishes

def g(p, k, d):
    v = p.get(k, d)
    return d if v in (None, '') and d not in (None, '') and k not in ('crust', 'top', 'base', 'coat', 'syrup',
                                                                    'sauce', 'side', 'side2', 'liquid2', 'dip') else v


def k_slice(p):
    z = plate(1.25)
    crust, body, top = p.get('crust') or '', p.get('body') or '#f2e6c9', p.get('top') or ''
    R, ang = 1.2, math.radians(58)
    a0 = math.pi / 2 - ang / 2 + math.radians(32)
    cx = 0.62 * R * math.cos(a0 + ang / 2)
    cy = 0.62 * R * math.sin(a0 + ang / 2)
    loc = (-cx, -cy + 0.05, 0)
    b = Batch('slice')
    zz = z
    if crust:
        b.sector(crumb(crust), 0, R, zz, zz + 0.13, a0, a0 + ang, loc=loc)
        zz += 0.13
    b.sector(creamy(body), 0, R, zz, zz + 0.5, a0, a0 + ang, loc=loc)
    zz += 0.5
    if top and top != body:
        b.sector(glossy(top), 0, R + 0.005, zz, zz + 0.07, a0, a0 + ang, loc=loc)
        zz += 0.07
    b.done(bevel=0.025)
    tops = []
    for _ in range(80):
        a = rng.uniform(a0 + 0.08, a0 + ang - 0.08)
        d = math.sqrt(rng.uniform(0.15, 0.85)) * R
        tops.append(Vector((d * math.cos(a) + loc[0], d * math.sin(a) + loc[1], zz)))
    deco(p.get('deco'), tops, 0.85)


def k_cake(p):
    # a cake stand, then a round cake with one slice cut out so the layers show
    st = Batch('stand')
    prof = [(0, 0.0), (0.55, 0.0), (0.5, 0.05), (0.16, 0.12), (0.12, 0.42), (1.25, 0.44), (1.28, 0.5),
            (1.2, 0.5), (0, 0.49)]
    st.lathe(ceramic(rng.choice(['#f7f5f0', '#e8f1ec', '#f6e6ea'])), prof, seg=72)
    st.done()
    z = 0.49
    body, icing = p.get('body') or '#e9c98f', p.get('icing') or '#fbf3e6'
    layers = max(1, min(3, int(p.get('layers') or 2)))
    R, Hc = 0.95, 0.78
    a0, a1 = -math.pi / 2 + 0.35, -math.pi / 2 + 0.35 + math.radians(305)
    b = Batch('cake')
    ice = creamy(icing)
    lh = (Hc - 0.07 - 0.05 * (layers - 1)) / layers
    zz = z
    for i in range(layers):
        b.sector(baked(body, 0.15), 0, R - 0.04, zz, zz + lh, a0, a1, seg=72)
        zz += lh
        if i < layers - 1:
            b.sector(ice, 0, R - 0.04, zz, zz + 0.05, a0, a1, seg=72)
            zz += 0.05
    b.sector(ice, 0, R, zz, zz + 0.07, a0, a1, seg=72)
    b.sector(ice, R - 0.04, R, z, zz, a0, a1, seg=72)
    zz += 0.07
    b.done(bevel=0.02)
    tops = [t for t in tops_disc(0, 0, zz, R * 0.88, 200)
            if not (a1 - TAU < math.atan2(t.y, t.x) < a0)]
    deco(p.get('deco'), tops, 1.0)


def paper_case(b, m, loc, r0, r1, h, pleats=28):
    prof = []
    bm_prof = [(r0, 0), (r1, h)]
    seg = pleats * 2
    for i in range(seg):
        pass
    # pleated cone: alternate the radius around the rim
    n0 = len(b.bm.faces)
    bm2 = bmesh.new()
    rows = []
    for zi, (r, zz) in enumerate(((r0, 0.0), (r1, h))):
        row = []
        for i in range(seg):
            a = TAU * i / seg
            rr = r * (1.0 if i % 2 == 0 else 0.94)
            row.append(bm2.verts.new((loc[0] + rr * math.cos(a), loc[1] + rr * math.sin(a), loc[2] + zz)))
        rows.append(row)
    for i in range(seg):
        bm2.faces.new((rows[0][i], rows[0][(i + 1) % seg], rows[1][(i + 1) % seg], rows[1][i]))
    bm2.faces.new(list(reversed(rows[0])))
    me = bpy.data.meshes.new('tmp')
    bm2.to_mesh(me)
    bm2.free()
    b.bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    b._tag(n0, m)


def k_cupcakes(p):
    z = plate()
    case, body, icing = p.get('case') or '#f29bb5', p.get('body') or '#e7c08a', p.get('icing') or '#fbe3ec'
    spots = [(-0.45, 0.25), (0.45, 0.3), (0.0, -0.4)]
    tops = []
    for (x, y) in spots:
        b = Batch('cup')
        paper_case(b, matte(case), (x, y, z), 0.28, 0.36, 0.34)
        b.sphere(baked(body), (x, y, z + 0.34), 0.37, scale=(1, 1, 0.45), seg=24)
        whip(b, creamy(icing), (x, y, z + 0.4), 0.27)
        b.done()
        tops += tops_dome((x, y, z + 0.55), 0.24, 0.25, 30, cap=0.8)
    deco(p.get('deco'), tops, 0.7)


def k_muffins(p):
    z = plate()
    case, body = p.get('case') or '#f3efe6', p.get('body') or '#d9a35a'
    spots = [(-0.48, 0.28), (0.48, 0.3), (0.0, -0.38)]
    tops = []
    for (x, y) in spots:
        b = Batch('muffin')
        paper_case(b, matte(case), (x, y, z), 0.3, 0.38, 0.38)
        b.sphere(baked(body, 0.7), (x, y, z + 0.38), 0.47, scale=(1, 1, 0.62), seg=28)
        b.done(displace=0.04, subsurf=1, dscale=0.12)
        tops += tops_dome((x, y, z + 0.38), 0.46, 0.29, 30, cap=0.7)
    deco(p.get('deco'), tops, 0.75)


def k_cookies(p):
    z = plate()
    body = p.get('body') or '#c98b4a'
    spots = [(-0.5, 0.35, 0), (0.45, 0.4, 0), (0.0, -0.1, 0.09), (-0.4, -0.45, 0.0), (0.5, -0.35, 0.0),
             (0.05, 0.55, 0.06), (0.1, -0.15, 0.2)]
    tops = []
    b = Batch('cookies')
    for (x, y, zz) in spots:
        rot = (rng.uniform(-0.12, 0.12), rng.uniform(-0.12, 0.12), rng.uniform(0, TAU))
        b.cyl(baked(body, 0.9), (x, y, z + zz), 0.36, 0.085, rot=rot, seg=36)
        tops += [Vector((x + q.x, y + q.y, z + zz + 0.09)) for q in tops_disc(0, 0, 0, 0.28, 12)]
    b.done(bevel=0.035, displace=0.03, subsurf=1, dscale=0.1)
    deco(p.get('deco'), tops, 0.75, n=None)


def k_bars(p):
    z = plate()
    body, top, base = p.get('body') or '#5a3220', p.get('top') or '', p.get('base') or ''
    tops = []
    b = Batch('bars')
    spots = [(-0.5, 0.3, 0.1), (0.1, 0.35, -0.1), (0.62, 0.25, 0.2), (-0.35, -0.35, 0.05), (0.32, -0.38, -0.15)]
    for (x, y, a) in spots:
        zz = z
        for col, hh, mm in ((base, 0.1, crumb), (body, 0.28, baked), (top, 0.07, glossy)):
            if not col:
                continue
            b.box(mm(col), (x, y, zz + hh / 2), (0.52, 0.52, hh), rot=(0, 0, a))
            zz += hh
        tops += [Vector((x + q.x, y + q.y, zz)) for q in tops_disc(0, 0, 0, 0.2, 14)]
    b.done(bevel=0.02)
    deco(p.get('deco'), tops, 0.7)


def k_balls(p):
    z = plate()
    body, coat = p.get('body') or '#4a2a18', p.get('coat') or ''
    m = mat(coat, rough=0.8, bump=0.9, mottle=0.2, scale=55) if coat else glossy(body)
    b = Batch('balls')
    spots = [(-0.5, 0.3, 0), (0.0, 0.45, 0), (0.5, 0.3, 0), (-0.28, -0.15, 0), (0.28, -0.12, 0),
             (0.0, 0.12, 0.3), (-0.05, -0.55, 0)]
    tops = []
    for (x, y, zz) in spots:
        b.sphere(m, (x, y, z + 0.22 + zz), 0.23, seg=24)
        tops += tops_dome((x, y, z + 0.22 + zz), 0.23, 0.23, 6, cap=0.4)
    b.done()
    deco(p.get('deco'), tops, 0.6)


def k_donuts(p):
    z = plate()
    body, icing = p.get('body') or '#d9a05a', p.get('icing') or '#f5a3c0'
    tops = []
    for (x, y, zz, a) in ((-0.42, 0.3, 0, 0), (0.45, 0.35, 0, 0.2), (0.0, -0.3, 0.05, -0.1)):
        b = Batch('donut')
        b.torus(baked(body, 0.3), (x, y, z + 0.17 + zz), 0.36, 0.17, rot=(a, 0, 0), seg=48, rseg=18)
        b.torus(glossy(icing), (x, y, z + 0.215 + zz), 0.36, 0.172, rot=(a, 0, 0), seg=48, rseg=18,
                scale=(1.02, 1.02, 0.78))
        b.done()
        tops += [Vector((x, y, z + 0.33 + zz)) + q for q in tops_disc(0, 0, 0, 0.5, 40, ring=True)
                 if 0.24 < q.length < 0.48]
    deco(p.get('deco'), tops, 0.7)


def k_pancakes(p):
    z = plate()
    body, syrup = p.get('body') or '#d9a35a', p.get('syrup') or ''
    b = Batch('pancakes')
    zz = z
    for i in range(5):
        off = (rng.uniform(-0.04, 0.04), rng.uniform(-0.04, 0.04))
        b.cyl(baked(shade(body, 0.92), 0.25), (off[0], off[1], zz), 0.8, 0.12, seg=48)
        zz += 0.115
    b.done(bevel=0.05)
    if syrup:
        s = Batch('syrup')
        s.cyl(glossy(syrup), (0, 0, zz), 0.62, 0.025, seg=48)
        for i in range(5):
            a = rng.uniform(0, TAU)
            tube(glossy(syrup), [(0.6 * math.cos(a), 0.6 * math.sin(a), zz + 0.01),
                                 (0.82 * math.cos(a), 0.82 * math.sin(a), zz - 0.05),
                                 (0.84 * math.cos(a), 0.84 * math.sin(a), zz - 0.25 - rng.uniform(0, 0.2))], 0.035)
        s.box(mat('#f7e08a', rough=0.35, sss=0.2), (0.05, -0.05, zz + 0.07), (0.22, 0.22, 0.1), rot=(0, 0, 0.5))
        s.done(bevel=0.02)
        zz += 0.025
    deco(p.get('deco'), tops_disc(0, 0, zz, 0.6, 90), 1.0)


def k_waffles(p):
    z = plate()
    body, syrup = p.get('body') or '#d9a35a', p.get('syrup') or ''
    tops = []
    for (x, y, a, zz) in ((-0.25, 0.15, 0.3, 0.0), (0.22, -0.18, -0.25, 0.16)):
        b = Batch('waffle')
        m = baked(body, 0.2)
        rot = (0.04 if zz else 0, 0, a)
        b.box(m, (x, y, z + zz + 0.05), (1.0, 1.0, 0.1), rot=rot)
        for i in range(6):
            t = -0.5 + 0.2 * i
            for along in (0, 1):
                ca, sa = math.cos(a), math.sin(a)
                lx, ly = (t, 0) if along == 0 else (0, t)
                b.box(m, (x + lx * ca - ly * sa, y + lx * sa + ly * ca, z + zz + 0.13),
                      (0.06, 1.0, 0.07) if along == 0 else (1.0, 0.06, 0.07), rot=(0, 0, a))
        b.done(bevel=0.015)
        tops += [Vector((x + q.x, y + q.y, z + zz + 0.17)) for q in tops_disc(0, 0, 0, 0.42, 40)]
    if syrup:
        drizzle(glossy(syrup), [t for t in tops if t.z > z + 0.25], 0.03)
    deco(p.get('deco'), [t for t in tops if t.z > z + 0.25] or tops, 0.9)


def k_crepes(p):
    z = plate()
    body, filling = p.get('body') or '#ecc58a', p.get('filling') or '#5a3220'
    tops = []
    for i, a in enumerate((-0.6, 0.15, 0.9)):
        b = Batch('crepe')
        zz = z + i * 0.02
        b.sector(glossy(filling), 0, 0.82, zz + 0.03, zz + 0.07, a, a + 1.35, seg=24, loc=(0, -0.2, 0))
        b.sector(baked(body, 0.15), 0, 0.85, zz, zz + 0.03, a - 0.03, a + 1.32, seg=24, loc=(0, -0.2, 0))
        b.sector(baked(body, 0.15), 0, 0.8, zz + 0.07, zz + 0.1, a + 0.05, a + 1.4, seg=24, loc=(0, -0.2, 0))
        b.done(bevel=0.02, subsurf=1)
        tops += [Vector((0.5 * math.cos(a + 0.7), -0.2 + 0.5 * math.sin(a + 0.7), zz + 0.1)) + q
                 for q in tops_disc(0, 0, 0, 0.25, 20)]
    deco(p.get('deco'), tops, 0.85)


def k_pie(p):
    z = 0.0
    crust, filling = p.get('crust') or '#d9a35a', p.get('filling') or '#b03a2e'
    b = Batch('pie')
    dish = ceramic(rng.choice(['#f7f5f0', '#d9e4ec', '#efe1d1']))
    b.lathe(dish, [(0, 0.0), (0.95, 0.0), (1.08, 0.3), (1.22, 0.33), (1.22, 0.36), (1.05, 0.34), (0.92, 0.05),
                   (0, 0.05)], seg=72)
    b.done()
    c = Batch('crust')
    c.cyl(glossy(filling) if not p.get('lattice') else baked(filling, 0.2), (0, 0, 0.05), 1.02, 0.3, seg=64)
    c.torus(baked(crust, 0.4), (0, 0, 0.37), 1.06, 0.09, seg=72, rseg=12)
    for i in range(36):
        a = TAU * i / 36
        c.sphere(baked(crust, 0.4), (1.1 * math.cos(a), 1.1 * math.sin(a), 0.4), 0.08, seg=10)
    if p.get('lattice'):
        for i in range(-3, 4):
            L = 2 * math.sqrt(max(0.01, 1.02 ** 2 - (i * 0.27) ** 2))
            c.box(baked(crust, 0.3), (i * 0.27, 0, 0.38), (0.13, L, 0.05))
            c.box(baked(crust, 0.3), (0, i * 0.27, 0.42), (L, 0.13, 0.05))
    c.done(bevel=0.02)
    deco(p.get('deco'), tops_disc(0, 0, 0.36, 0.85, 120), 1.0)


def k_dish(p):
    fill, top = p.get('fill') or '#c8402a', p.get('top') or '#e9c46a'
    col = rng.choice(['#f7f5f0', '#c43c2c', '#2f5d7c', '#e8e0d0'])
    b = Batch('dish')
    m = ceramic(col)
    L, Wd, Hd, t = 2.0, 1.45, 0.45, 0.07
    b.box(m, (0, 0, 0.035), (L, Wd, 0.07))
    b.box(m, (0, Wd / 2 - t / 2, Hd / 2), (L, t, Hd))
    b.box(m, (0, -Wd / 2 + t / 2, Hd / 2), (L, t, Hd))
    b.box(m, (L / 2 - t / 2, 0, Hd / 2), (t, Wd, Hd))
    b.box(m, (-L / 2 + t / 2, 0, Hd / 2), (t, Wd, Hd))
    b.done(bevel=0.03)
    f = Batch('fill')
    f.box(glossy(fill), (0, 0, 0.22), (L - 2 * t, Wd - 2 * t, 0.3))
    f.box(baked(top, 0.6), (0, 0, 0.4), (L - 2 * t, Wd - 2 * t, 0.09))
    f.done(displace=0.03, subsurf=2, dscale=0.15, bevel=0.01)
    tops = [Vector((rng.uniform(-0.85, 0.85), rng.uniform(-0.6, 0.6), 0.45)) for _ in range(120)]
    deco(p.get('deco'), tops, 1.0)


def k_bowl(p):
    h = bowl_ware()
    fill = p.get('fill') or '#d9a35a'
    style = p.get('style') or 'smooth'
    chunks = p.get('chunks') or []
    zs = h - 0.12
    rs = bowl_radius_at(zs) - 0.03
    b = Batch('food')
    tops = []
    if style == 'smooth':
        b.cyl(liquid(fill), (0, 0, zs - 0.1), rs, 0.1, seg=64)
        b.done()
        c = Batch('bits')
        for col in chunks:
            for _ in range(5):
                a, d = rng.uniform(0, TAU), rng.uniform(0, rs * 0.75)
                c.sphere(matte(col), (d * math.cos(a), d * math.sin(a), zs), 0.07, scale=(1, 1, 0.5), seg=10)
        c.done()
        tops = tops_disc(0, 0, zs, rs * 0.7, 100)
    elif style == 'chunky':
        b.cyl(glossy(fill), (0, 0, zs - 0.12), rs, 0.12, seg=64)
        cols = chunks or [shade(fill, 0.85), shade(fill, 1.1)]
        for i in range(70):
            a, d = rng.uniform(0, TAU), math.sqrt(rng.random()) * rs * 0.85
            hh = zs + 0.1 * (1 - (d / rs) ** 2)
            col = cols[i % len(cols)]
            b.ico(fruit(col), (d * math.cos(a), d * math.sin(a), hh), rng.uniform(0.08, 0.12),
                  scale=(1, rng.uniform(0.7, 1.1), 0.8), rot=(rng.uniform(0, 3), rng.uniform(0, 3), 0), sub=1)
        b.done(subsurf=1)
        tops = tops_disc(0, 0, zs + 0.12, rs * 0.6, 100)
    elif style == 'noodles':
        b.cyl(liquid(fill), (0, 0, zs - 0.12), rs, 0.1, seg=64)
        b.done()
        ncol = rng.choice(['#f3dfa2', '#f0d58c'])
        for k in range(22):
            a0 = rng.uniform(0, TAU)
            pts = []
            for i in range(8):
                a = a0 + i * 0.35
                d = rs * (0.2 + 0.6 * abs(math.sin(i * 0.7 + k)))
                pts.append((d * math.cos(a), d * math.sin(a), zs - 0.02 + 0.04 * math.sin(i + k)))
            tube(mat(ncol, rough=0.35, sss=0.3), pts, 0.028)
        c = Batch('bits')
        for i, col in enumerate(chunks):
            a = TAU * i / max(1, len(chunks)) + 0.4
            for j in range(4):
                c.box(fruit(col), (rs * 0.55 * math.cos(a) + rng.uniform(-0.1, 0.1),
                                    rs * 0.55 * math.sin(a) + rng.uniform(-0.1, 0.1), zs + 0.03),
                      (0.16, 0.12, 0.05), rot=(0, 0, rng.uniform(0, 3)))
        c.done(bevel=0.02)
        tops = tops_disc(0, 0, zs + 0.03, rs * 0.6, 80)
    elif style == 'grains':
        b.sphere(mat(fill, rough=0.6, bump=0.6, mottle=0.12, scale=70), (0, 0, zs - 0.05), rs,
                 scale=(1, 1, 0.3), seg=48)
        b.done()
        c = Batch('bits')
        for i in range(40 * len(chunks)):
            col = chunks[i % len(chunks)]
            a, d = rng.uniform(0, TAU), math.sqrt(rng.random()) * rs * 0.85
            hh = zs - 0.05 + 0.3 * rs * math.sqrt(max(0, 1 - (d / rs) ** 2))
            c.sphere(fruit(col), (d * math.cos(a), d * math.sin(a), hh), 0.05, scale=(1.2, 1, 0.8), seg=10)
        c.done()
        tops = tops_dome((0, 0, zs - 0.05), rs * 0.8, 0.3 * rs, 100, cap=0.6)
    else:   # leafy
        greens = ['#5a9e3a', '#7cbf4a', '#3f7f2a', '#a9d46a']
        for i in range(60):
            a, d = rng.uniform(0, TAU), math.sqrt(rng.random()) * rs * 0.8
            hh = zs - 0.05 + 0.18 * (1 - (d / rs) ** 2)
            b.sphere(mat(rng.choice(greens), rough=0.4, sss=0.2, mottle=0.2, scale=8),
                     (d * math.cos(a), d * math.sin(a), hh), 0.2, scale=(1, 0.6, 0.12),
                     rot=(rng.uniform(-0.8, 0.8), rng.uniform(-0.8, 0.8), rng.uniform(0, TAU)), seg=12)
        for i in range(10 * len(chunks)):
            col = chunks[i % len(chunks)]
            a, d = rng.uniform(0, TAU), math.sqrt(rng.random()) * rs * 0.7
            b.ico(fruit(col), (d * math.cos(a), d * math.sin(a), zs + 0.12), 0.08, sub=1)
        b.done(subsurf=1)
        tops = tops_disc(0, 0, zs + 0.15, rs * 0.6, 80)
    deco(p.get('deco'), tops, 0.9)


def k_pasta(p):
    z = plate()
    pcol, sauce, style = p.get('pasta') or '#f2d38a', p.get('sauce') or '', p.get('style') or 'spaghetti'
    pm = mat(pcol, rough=0.4, sss=0.25, mottle=0.08, scale=8)
    if style == 'spaghetti':
        for k in range(60):
            a0, rad = rng.uniform(0, TAU), rng.uniform(0.15, 0.62)
            pts = []
            for i in range(10):
                a = a0 + i * 0.45
                rr = rad * (1 + 0.15 * math.sin(i))
                hh = z + 0.35 * math.sqrt(max(0, 1 - (rr / 0.72) ** 2)) + rng.uniform(-0.02, 0.02)
                pts.append((rr * math.cos(a), rr * math.sin(a), hh))
            tube(pm, pts, 0.018)
    else:
        b = Batch('pasta')
        for i in range(70):
            a, d = rng.uniform(0, TAU), math.sqrt(rng.random()) * 0.65
            hh = z + 0.06 + 0.3 * (1 - (d / 0.7) ** 2)
            loc = (d * math.cos(a), d * math.sin(a), hh)
            rot = (rng.uniform(0, 3), rng.uniform(0, 3), rng.uniform(0, 3))
            if style == 'tubes':
                b.cyl(pm, loc, 0.05, 0.2, rot=rot, seg=12)
            elif style == 'shells':
                b.sphere(pm, loc, 0.08, scale=(1, 0.8, 0.45), rot=rot, seg=12)
            else:
                b.sphere(pm, loc, 0.07, scale=(1.3, 0.5, 0.18), rot=rot, seg=10)
                b.sphere(pm, loc, 0.07, scale=(0.5, 1.3, 0.18), rot=rot, seg=10)
        b.done()
    zt = z + 0.36
    if sauce:
        s = Batch('sauce')
        s.sphere(mat(sauce, rough=0.3, sss=0.15, bump=0.4, mottle=0.15, scale=20), (0.05, -0.05, z + 0.3), 0.38,
                 scale=(1, 0.9, 0.32), seg=32)
        s.done(displace=0.05, subsurf=1, dscale=0.2)
        zt = z + 0.42
    deco(p.get('deco'), tops_dome((0.05, -0.05, z + 0.3), 0.4, 0.12, 80, cap=0.6), 0.9)


def k_plate(p):
    z = plate()
    main, shape = p.get('main') or '#b5652f', p.get('shape') or 'slab'
    side, side2, sauce = p.get('side') or '', p.get('side2') or '', p.get('sauce') or ''
    tops = []
    if sauce:
        s = Batch('sauce')
        s.cyl(glossy(sauce), (0.1, -0.05, z), 0.55, 0.02, seg=48)
        s.done()
    b = Batch('main')
    mm = baked(main, 0.5)
    mx, my = 0.15, -0.1
    zz = z + 0.02
    if shape == 'slab':
        b.sphere(mm, (mx, my, zz + 0.06), 0.55, scale=(1.0, 0.7, 0.14), rot=(0, 0, 0.3), seg=32)
        tops = tops_dome((mx, my, zz + 0.06), 0.45, 0.07, 60)
    elif shape == 'drumsticks':
        for i, a in enumerate((-0.4, 0.1, 0.6)):
            x, y = mx + 0.25 * i - 0.25, my + 0.15 * (i % 2)
            b.sphere(mm, (x, y, zz + 0.13), 0.22, scale=(1.4, 0.95, 0.8), rot=(0, 0, a + 1.2), seg=24)
            b.cyl(matte('#efe6d6'), (x + 0.35 * math.cos(a + 1.2), y + 0.35 * math.sin(a + 1.2), zz + 0.12), 0.045,
                  0.25, rot=(math.pi / 2, 0, a + 1.2 - math.pi / 2), seg=12)
            tops += tops_dome((x, y, zz + 0.13), 0.25, 0.16, 10)
    elif shape == 'pieces':
        for i in range(12):
            a, d = rng.uniform(0, TAU), math.sqrt(rng.random()) * 0.45
            b.ico(mm, (mx + d * math.cos(a), my + d * math.sin(a), zz + 0.09 + rng.uniform(0, 0.08)), 0.13,
                  scale=(1.2, 1, 0.8), rot=(rng.uniform(0, 3), rng.uniform(0, 3), 0), sub=2)
        tops = tops_disc(mx, my, zz + 0.2, 0.4, 60)
    elif shape == 'balls':
        for i in range(7):
            a = TAU * i / 7
            d = 0.0 if i == 0 else 0.3
            b.sphere(mm, (mx + d * math.cos(a), my + d * math.sin(a), zz + 0.15 + (0.08 if i == 0 else 0)), 0.17,
                     seg=20)
            tops += tops_dome((mx + d * math.cos(a), my + d * math.sin(a), zz + 0.15), 0.17, 0.17, 6, cap=0.4)
    elif shape == 'mound':
        b.sphere(mat(main, rough=0.55, bump=0.5, mottle=0.15, scale=25), (mx, my, zz), 0.5, scale=(1, 1, 0.5), seg=32)
        tops = tops_dome((mx, my, zz), 0.45, 0.25, 60)
    else:   # roll
        for i in range(3):
            b.sphere(mm, (mx - 0.05 + 0.06 * i, my - 0.3 + 0.3 * i, zz + 0.1), 0.5, scale=(1, 0.2, 0.2),
                     rot=(0, 0, 0.25), seg=24)
        tops = tops_disc(mx, my, zz + 0.2, 0.35, 40)
    b.done(subsurf=1 if shape in ('slab', 'pieces') else 0, displace=0.02, dscale=0.12)
    if side:
        s = Batch('side')
        s.sphere(mat(side, rough=0.6, bump=0.5, mottle=0.15, scale=25), (-0.55, 0.35, z), 0.36, scale=(1, 1, 0.55),
                 seg=28)
        s.done(displace=0.03, subsurf=1, dscale=0.12)
    if side2:
        s2 = Batch('side2')
        for i in range(16):
            a, d = rng.uniform(0, TAU), math.sqrt(rng.random()) * 0.28
            s2.ico(fruit(side2), (0.55 + d * math.cos(a), 0.5 + d * math.sin(a), z + 0.06), 0.07,
                   scale=(1.3, 1, 0.8), rot=(0, 0, rng.uniform(0, 3)), sub=2)
        s2.done()
    deco(p.get('deco'), tops, 0.9)


def k_pizza(p):
    z = board(1.45)
    sauce, cheese = p.get('sauce') or '#c8402a', p.get('cheese') or '#f2d16b'
    b = Batch('pizza')
    b.cyl(baked('#e3b46e', 0.3), (0, 0, z), 1.2, 0.06, seg=72)
    b.torus(baked('#d79a4c', 0.5), (0, 0, z + 0.08), 1.16, 0.09, seg=72, rseg=14)
    b.cyl(glossy(sauce), (0, 0, z + 0.06), 1.08, 0.02, seg=72)
    b.done()
    c = Batch('cheese')
    for i in range(40):
        a, d = rng.uniform(0, TAU), math.sqrt(rng.random()) * 0.95
        c.sphere(mat(cheese, rough=0.35, sss=0.3, bump=0.3, mottle=0.25, scale=30),
                 (d * math.cos(a), d * math.sin(a), z + 0.085), rng.uniform(0.12, 0.2), scale=(1, 1, 0.12), seg=16)
    c.done()
    t = Batch('toppings')
    tops = tops_disc(0, 0, z + 0.11, 0.95, 120)
    for i, col in enumerate(p.get('toppings') or []):
        for q in pick(tops, 9):
            if i == 0:
                t.cyl(baked(col, 0.4), q, 0.11, 0.025, seg=20)
            else:
                t.ico(fruit(col), q + Vector((0, 0, 0.02)), 0.06, scale=(1.3, 1, 0.6),
                      rot=(0, 0, rng.uniform(0, 3)), sub=1)
    t.done()
    deco(p.get('deco'), tops, 1.0)


def k_burger(p):
    z = plate()
    bun, patty = p.get('bun') or '#d08a3c', p.get('patty') or '#5a3020'
    b = Batch('burger')
    zz = z
    b.lathe(baked(shade(bun, 1.08), 0.2), [(0, zz), (0.58, zz), (0.63, zz + 0.06), (0.62, zz + 0.16), (0, zz + 0.18)],
            seg=48)
    zz += 0.18
    if p.get('salad'):
        b.cyl(mat('#7cbf4a', rough=0.4, sss=0.2, mottle=0.2), (0, 0, zz), 0.7, 0.03, seg=40)
        zz += 0.03
    b.cyl(mat(patty, rough=0.7, bump=0.9, mottle=0.3, scale=30), (0, 0, zz), 0.64, 0.2, seg=40)
    zz += 0.2
    if p.get('cheese'):
        b.box(mat('#f4b63c', rough=0.3, sss=0.3), (0, 0, zz + 0.012), (1.0, 1.0, 0.025), rot=(0, 0, 0.6))
        zz += 0.025
    if p.get('salad'):
        b.cyl(fruit('#d8301e'), (0.05, 0, zz), 0.55, 0.05, seg=32)
        zz += 0.05
    b.lathe(baked(bun, 0.15), [(0, zz)] + [(0.66 * math.sin(t), zz + 0.02 + 0.42 * math.cos(t))
                                         for t in [math.pi / 2 * (1 - i / 12) for i in range(13)]] + [(0.6, zz)],
            seg=48)
    b.done(bevel=0.02)
    deco('sesame' if p.get('deco') in (None, 'none') else p.get('deco'), tops_dome((0, 0, zz + 0.02), 0.66, 0.42, 80,
                                                                                   cap=0.6), 0.9)


def k_sandwich(p):
    z = plate()
    bread = p.get('bread') or '#f2e2c2'
    fills = p.get('fillings') or ['#f2c94c']
    tri = [(-0.7, -0.45), (0.7, -0.45), (0.0, 0.55)]
    for (x, y, a, lean) in ((-0.35, 0.15, 0.35, 0.0), (0.4, -0.05, -0.5, 0.0)):
        b = Batch('sandwich')
        zz = z
        rot = (0, 0, a)
        b.prism(matte(bread), tri, zz, zz + 0.12, loc=(x, y, 0), rot=rot)
        zz += 0.12
        for col in fills:
            b.prism(mat(col, rough=0.45, sss=0.2, bump=0.4, mottle=0.2, scale=12),
                    [(px * 1.03, py * 1.03) for px, py in tri], zz, zz + 0.08, loc=(x, y, 0), rot=rot)
            zz += 0.08
        b.prism(matte(bread), tri, zz, zz + 0.12, loc=(x, y, 0), rot=rot)
        b.done(bevel=0.025)
    deco(p.get('deco'), tops_disc(0, 0, zz + 0.12, 0.5, 40), 0.8)


def k_wraps(p):
    z = plate()
    wrap = p.get('wrap') or '#ecd3a0'
    fills = p.get('fillings') or ['#7cbf4a', '#f2c94c']
    for i, (x, y, a) in enumerate(((-0.35, 0.2, 0.25), (0.35, -0.1, -0.2), (0.0, 0.55, 0.05))):
        b = Batch('wrap')
        rot = (math.pi / 2, 0, a)
        b.cyl(baked(wrap, 0.15), (x, y, z + 0.3), 0.3, 0.75, rot=rot, seg=32)
        b.done(bevel=0.02)
        f = Batch('fill')
        face = Vector((x, y, z + 0.3)) + Vector((math.sin(a), -math.cos(a), 0)) * 0.002
        for k, col in enumerate(fills * 4):
            ang, d = rng.uniform(0, TAU), rng.uniform(0, 0.2)
            f.sphere(fruit(col), face + Vector((d * math.cos(ang) * math.cos(a), d * math.cos(ang) * math.sin(a),
                                                d * math.sin(ang))),
                     0.08, scale=(1, 0.2, 1), rot=(0, 0, a), seg=10)
        f.done()
    deco(p.get('deco'), [], 0.8)


def k_tacos(p):
    z = plate()
    shell = p.get('shell') or '#e8b65a'
    fills = p.get('fillings') or ['#6b3a22', '#7cbf4a', '#f2c94c']
    tops = []
    for (x, y, a) in ((-0.45, 0.2, 0.2), (0.0, -0.05, 0.2), (0.45, -0.3, 0.2)):
        b = Batch('taco')
        prof = []
        bm_pts = []
        # a U-shaped shell: a half-tube along the taco's length
        L, R = 0.9, 0.34
        for k in range(9):
            t = math.pi * (1.05 + 0.9 * k / 8)
            bm_pts.append((R * math.cos(t), R * math.sin(t)))
        ca, sa = math.cos(a), math.sin(a)
        for j in range(len(bm_pts) - 1):
            (u0, v0), (u1, v1) = bm_pts[j], bm_pts[j + 1]
            mid = ((u0 + u1) / 2, (v0 + v1) / 2)
            ang = math.atan2(v1 - v0, u1 - u0)
            b.box(baked(shell, 0.4), (x + mid[0] * ca, y + mid[0] * sa, z + R + 0.02 + mid[1]),
                  (math.hypot(u1 - u0, v1 - v0) + 0.01, L, 0.04), rot=(0, -ang, a))
        for k in range(18):
            col = fills[k % len(fills)]
            u = rng.uniform(-0.2, 0.2)
            v = rng.uniform(-0.38, 0.38)
            b.ico(fruit(col), (x + u * ca - v * sa, y + u * sa + v * ca, z + R + rng.uniform(-0.12, 0.02)), 0.09,
                  scale=(1, 1, 0.8), sub=1)
        b.done(subsurf=0)
        tops += [Vector((x, y, z + R + 0.05)) + Vector((rng.uniform(-0.15, 0.15), rng.uniform(-0.3, 0.3), 0))
                 for _ in range(20)]
    deco(p.get('deco'), tops, 0.7)


def k_toast(p):
    z = board(1.35, round_=False)
    bread, topping = p.get('bread') or '#d9a35a', p.get('topping') or ''
    shape = [(-0.42, -0.45), (0.42, -0.45), (0.45, 0.2)] + \
        [(0.45 * math.cos(t), 0.2 + 0.35 * math.sin(t)) for t in [math.pi * i / 10 for i in range(1, 10)]] + \
        [(-0.45, 0.2)]
    tops = []
    for (x, y, a) in ((-0.5, 0.05, 0.15), (0.5, -0.05, -0.2)):
        b = Batch('toast')
        b.prism(baked(bread, 0.5), shape, z, z + 0.12, loc=(x, y, 0), rot=(0, 0, a))
        if topping:
            b.prism(mat(topping, rough=0.45, sss=0.15, bump=0.5, mottle=0.2, scale=14),
                    [(px * 0.88, py * 0.88) for px, py in shape], z + 0.12, z + 0.17, loc=(x, y, 0), rot=(0, 0, a))
        b.done(bevel=0.03)
        tops += [Vector((x + q.x, y + q.y, z + 0.18)) for q in tops_disc(0, 0, 0, 0.3, 40)]
    deco(p.get('deco'), tops, 0.8)


def k_eggs(p):
    z = plate()
    style = p.get('style') or 'fried'
    tops = []
    b = Batch('eggs')
    white, yolk = creamy('#fbfaf5'), glossy('#f3a51c')
    if style == 'fried':
        for (x, y) in ((-0.35, 0.15), (0.38, -0.12)):
            b.sphere(white, (x, y, z), 0.5, scale=(1.0, 0.85, 0.06), rot=(0, 0, rng.uniform(0, 3)), seg=32)
            b.sphere(yolk, (x + 0.05, y, z + 0.03), 0.17, scale=(1, 1, 0.6), seg=24)
            tops += tops_disc(x, y, z + 0.04, 0.35, 20)
    elif style == 'scrambled':
        for i in range(60):
            a, d = rng.uniform(0, TAU), math.sqrt(rng.random()) * 0.55
            b.ico(mat('#f6d466', rough=0.55, sss=0.2, mottle=0.15), (d * math.cos(a), d * math.sin(a),
                                                                    z + 0.08 + 0.15 * (1 - d / 0.6)),
                  0.12, scale=(1.3, 1, 0.7), rot=(0, 0, rng.uniform(0, 3)), sub=2)
        tops = tops_disc(0, 0, z + 0.22, 0.45, 60)
    elif style == 'omelette':
        b.sector(mat('#f4cf5c', rough=0.45, sss=0.2, mottle=0.25, scale=10), 0, 0.85, z, z + 0.16, 0, math.pi,
                 seg=48, loc=(0, -0.25, 0), rot=(0, 0, 0.2))
        tops = [Vector((rng.uniform(-0.6, 0.6), rng.uniform(-0.05, 0.4), z + 0.17)) for _ in range(40)]
    else:   # boiled, in cups
        for (x, y, cut) in ((-0.35, 0.1, True), (0.4, -0.1, False)):
            b.lathe(ceramic('#f2c14e'), [(0, 0), (0.22, 0), (0.12, 0.12), (0.18, 0.3), (0.26, 0.42), (0.22, 0.43),
                                         (0, 0.2)], seg=32, loc=(x, y, z))
            b.sphere(mat('#f1e3cc' if not cut else '#fbfaf5', rough=0.35), (x, y, z + 0.52), 0.2,
                     scale=(1, 1, 1.3 if not cut else 0.9), seg=24)
            if cut:
                b.cyl(glossy('#f3a51c'), (x, y, z + 0.66), 0.12, 0.02, seg=24)
        tops = []
    b.done()
    deco(p.get('deco'), tops, 0.8)


def k_glass(p):
    z = 0.0
    liq, liq2 = p.get('liquid') or '#f2a0b5', p.get('liquid2') or ''
    r, h = 0.48, 1.6
    glass_ware(r, h)
    b = Batch('drink')
    lm = mat(liq, rough=0.25, sss=0.35, mottle=0.05)
    top = h - 0.18
    if liq2:
        b.cyl(mat(liq2, rough=0.25, sss=0.35, mottle=0.05), (0, 0, 0.1), r * 0.94, (top - 0.1) * 0.45, seg=48)
        b.cyl(lm, (0, 0, 0.1 + (top - 0.1) * 0.45), r * 0.95, (top - 0.1) * 0.55, seg=48)
    else:
        b.cyl(lm, (0, 0, 0.1), r * 0.95, top - 0.1, seg=48)
    b.done()
    tops = tops_disc(0, 0, top, r * 0.7, 40)
    if p.get('cream'):
        c = Batch('cream')
        whip(c, creamy('#fbf6ea'), (0, 0, top), 0.36)
        c.done()
        tops = tops_dome((0, 0, top + 0.25), 0.3, 0.3, 40, cap=0.7)
    if p.get('straw'):
        s = Batch('straw')
        col = rng.choice(['#e63946', '#3a86ff', '#ffb703', '#2a9d8f'])
        for i in range(6):
            s.cyl(matte(col if i % 2 == 0 else '#ffffff'), (0.12 + 0.025 * i, 0.05, top - 0.3 + 0.15 * i), 0.04,
                  0.15, rot=(0, 0.2, 0), seg=16)
        s.done()
    d = p.get('deco')
    if d in ('lemon', 'orange', 'lime', 'kiwi', 'watermelon', 'pineapple'):
        b2 = Batch('rim')
        rim, flesh = {'lemon': ('#f2d21c', '#f6e47a'), 'orange': ('#f08a16', '#f6a83c'),
                      'lime': ('#5aa52a', '#a9d46a'), 'kiwi': ('#7a5a35', '#8cbf3a'),
                      'watermelon': ('#3f8f3a', '#e8404f'), 'pineapple': ('#c9a227', '#f5d547')}[d]
        b2.cyl(fruit(rim), (r * 0.95, -0.05, h - 0.2), 0.24, 0.04, rot=(math.pi / 2, 0, 0.3), seg=32)
        b2.cyl(fruit(flesh), (r * 0.95, -0.052, h - 0.2), 0.21, 0.045, rot=(math.pi / 2, 0, 0.3), seg=32)
        b2.done()
    else:
        deco(d, tops, 0.7)
    # a second, smaller glass behind
    glass_ware(0.36, 1.15, loc=(0.95, 0.85, 0))
    b3 = Batch('drink2')
    b3.cyl(lm, (0.95, 0.85, 0.1), 0.34, 0.9, seg=40)
    b3.done()


def k_mug(p):
    liq = p.get('liquid') or '#6b3a22'
    col = rng.choice(['#f7f5f0', '#e63946', '#2f5d7c', '#f2c14e', '#9ad1d4'])
    b = Batch('mug')
    r, h = 0.55, 1.0
    b.lathe(ceramic(col), [(0, 0), (r, 0), (r * 1.02, h), (r * 0.92, h), (r * 0.9, 0.08), (0, 0.08)], seg=64)
    b.torus(ceramic(col), (r + 0.12, 0, h * 0.52), 0.24, 0.05, rot=(math.pi / 2, 0, 0), seg=32, rseg=10,
            scale=(0.8, 1, 1.1))
    b.done()
    s = Batch('drink')
    s.cyl(mat(liq, rough=0.2, sss=0.2, mottle=0.08, scale=6), (0, 0, h - 0.2), r * 0.9, 0.12, seg=48)
    s.done()
    tops = tops_disc(0, 0, h - 0.08, r * 0.6, 40)
    if p.get('cream'):
        c = Batch('cream')
        whip(c, creamy('#fbf6ea'), (0, 0, h - 0.1), 0.38)
        c.done()
        tops = tops_dome((0, 0, h + 0.15), 0.3, 0.3, 40, cap=0.7)
    deco(p.get('deco'), tops, 0.75)
    plate(0.95)


def k_jar(p):
    layers = p.get('layers') or ['#f7f0e1', '#e2394a']
    tops = []
    for (x, y, r, h) in ((0.0, 0.0, 0.48, 1.25), (0.95, 0.75, 0.36, 0.95)):
        glass_ware(r, h, loc=(x, y, 0))
        b = Batch('layers')
        top = h - 0.15
        lh = (top - 0.1) / len(layers)
        for i, col in enumerate(layers):
            b.cyl(mat(col, rough=0.4, sss=0.25, bump=0.15, mottle=0.12, scale=12), (x, y, 0.1 + lh * i), r * 0.93,
                  lh, seg=40)
        b.done()
        tops += tops_disc(x, y, top, r * 0.75, 30)
    deco(p.get('deco'), tops[:30], 0.8)


def k_icecream(p):
    scoops = p.get('scoops') or ['#f7e7c6']
    tops = []
    if p.get('cone'):
        for (x, y, a) in ((0.0, 0.0, 0.0),):
            b = Batch('cone')
            b.cyl(baked('#d9a35a', 0.6), (x, y, 1.25), 0.38, 1.25, r2=0.03, rot=(math.pi, 0, 0), seg=40)
            b.torus(baked('#c98f45', 0.4), (x, y, 1.25), 0.37, 0.05, seg=40, rseg=8)
            b.done()
            zz = 1.38
            for i, col in enumerate(scoops[:3]):
                s = Batch('scoop')
                s.ico(mat(col, rough=0.6, sss=0.3, bump=0.4, mottle=0.12, scale=12), (x, y, zz), 0.38,
                      scale=(1, 1, 0.85), sub=3)
                s.done(displace=0.04, dscale=0.15)
                zz += 0.48
            tops = tops_dome((x, y, zz - 0.48), 0.34, 0.32, 60, cap=0.6)
        # a little plate under the cone so it isn't floating
        stand = Batch('holder')
        stand.cyl(ceramic('#f7f5f0'), (0, 0, 0), 0.5, 0.05, seg=40)
        stand.done()
    else:
        b = Batch('dish')
        b.lathe(glassm(), [(0, 0), (0.35, 0), (0.08, 0.1), (0.08, 0.35), (0.9, 0.75), (0.95, 0.8), (0.88, 0.8),
                           (0.0, 0.42)], seg=56)
        b.done()
        spots = [(-0.25, 0.1, 0.75), (0.28, 0.12, 0.75), (0.0, -0.2, 0.75), (0.02, 0.05, 1.05)]
        for i, (x, y, zz) in enumerate(spots[:max(3, len(scoops) + 1)]):
            col = scoops[i % len(scoops)]
            s = Batch('scoop')
            s.ico(mat(col, rough=0.6, sss=0.3, bump=0.4, mottle=0.12, scale=12), (x, y, zz), 0.32, sub=3,
                  scale=(1, 1, 0.85))
            s.done(displace=0.04, dscale=0.15)
            tops += tops_dome((x, y, zz), 0.3, 0.27, 20, cap=0.6)
    deco(p.get('deco'), tops, 0.8)


def k_popsicles(p):
    z = plate()
    cols = p.get('colors') or ['#e2394a']
    tops = []
    for i, (x, y, a) in enumerate(((-0.45, 0.0, 0.35), (0.0, 0.05, 0.1), (0.45, 0.0, -0.15))):
        b = Batch('pop')
        ca, sa = math.cos(a), math.sin(a)
        b.box(matte('#e0c08f'), (x - 0.6 * sa, y - 0.6 * ca + 0.0, z + 0.04), (0.1, 0.5, 0.03), rot=(0, 0, -a))
        bands = cols if len(cols) > 1 else [cols[i % len(cols)]]
        n = len(bands)
        for k, col in enumerate(bands):
            d = -0.32 + 0.64 * (k + 0.5) / n
            b.box(mat(col, rough=0.3, sss=0.3, mottle=0.1, scale=10), (x + d * sa, y + d * ca, z + 0.1),
                  (0.38, 0.64 / n + 0.005, 0.15), rot=(0, 0, -a))
        b.done(bevel=0.06, bevel_seg=4)
        tops += [Vector((x + rng.uniform(-0.12, 0.12), y + rng.uniform(-0.25, 0.25), z + 0.18)) for _ in range(8)]
    deco(p.get('deco'), tops, 0.6)


def k_skewers(p):
    z = plate()
    chunks = p.get('chunks') or ['#d8301e', '#7cbf4a', '#f2c94c']
    for i, y in enumerate((-0.35, 0.0, 0.35)):
        b = Batch('skewer')
        a = 0.25
        ca, sa = math.cos(a), math.sin(a)
        b.cyl(matte('#e0c08f'), (-1.0 * ca, y - 1.0 * sa, z + 0.13), 0.02, 2.0, rot=(0, math.pi / 2, a), seg=10)
        for k in range(7):
            col = chunks[(k + i) % len(chunks)]
            d = -0.62 + 0.2 * k
            b.ico(mat(col, rough=0.45, sss=0.2, bump=0.3, mottle=0.25, scale=14), (d * ca, y + d * sa, z + 0.13),
                  0.1, scale=(0.9, 1, 1), rot=(rng.uniform(0, 3), 0, 0), sub=2)
        b.done(subsurf=1)


def k_sushi(p):
    z = plate()
    style, fill = p.get('style') or 'rolls', p.get('fill') or ['#f08a5d']
    b = Batch('sushi')
    rice = mat('#fbf8f1', rough=0.6, bump=0.9, mottle=0.06, scale=70)
    tops = []
    if style == 'rolls':
        for i in range(7):
            a = TAU * i / 7
            x, y = 0.5 * math.cos(a), 0.45 * math.sin(a)
            if i == 6:
                x, y = 0.0, 0.0
            b.cyl(matte('#1f2a1e'), (x, y, z), 0.22, 0.24, seg=32)
            b.cyl(rice, (x, y, z + 0.005), 0.2, 0.245, seg=32)
            for k, col in enumerate(fill[:3]):
                aa = TAU * k / max(1, len(fill))
                d = 0.0 if len(fill) == 1 else 0.06
                b.cyl(fruit(col), (x + d * math.cos(aa), y + d * math.sin(aa), z + 0.01), 0.075, 0.245, seg=16)
    else:
        for i in range(5):
            x, y = -0.6 + 0.3 * i, 0.1 * math.sin(i)
            col = fill[i % len(fill)]
            b.sphere(rice, (x, y, z + 0.1), 0.25, scale=(0.5, 1, 0.45), rot=(0, 0, 0.3), seg=20)
            b.sphere(mat(col, rough=0.3, sss=0.4, mottle=0.2, scale=6), (x, y, z + 0.2), 0.3, scale=(0.5, 1.1, 0.16),
                     rot=(0, 0, 0.3), seg=24)
    b.done()


def k_dumplings(p):
    body, style, sauce = p.get('body') or '#f3ead8', p.get('style') or 'steamed', p.get('sauce') or ''
    if style == 'steamed':
        st = Batch('steamer')
        bam = mat('#d8b47a', rough=0.7, mottle=0.25, scale=30, bump=0.2)
        st.lathe(bam, [(0, 0), (1.2, 0), (1.2, 0.4), (1.12, 0.4), (1.12, 0.08), (0, 0.08)], seg=64)
        st.done()
        z = 0.08
    else:
        z = plate()
    b = Batch('dumplings')
    m = mat(body, rough=0.4, sss=0.35, mottle=0.1, scale=10)
    mb = baked(shade(body, 0.75), 0.3) if style == 'fried' else m
    for i in range(6):
        a = TAU * i / 6 + 0.3
        d = 0.0 if i == 5 else 0.55
        x, y = d * math.cos(a), d * math.sin(a)
        rot = (0, 0, a + 1.0)
        b.sphere(m, (x, y, z + 0.14), 0.3, scale=(1.2, 0.7, 0.55), rot=rot, seg=24)
        b.torus(m, (x, y, z + 0.2), 0.1, 0.05, rot=(math.pi / 2, 0, a + 1.0), scale=(3.2, 1, 1), seg=24,
                arc=math.pi, a0=0)
        if style == 'fried':
            b.sphere(mb, (x, y, z + 0.08), 0.29, scale=(1.18, 0.68, 0.22), rot=rot, seg=24)
    b.done()
    if sauce:
        s = Batch('saucedish')
        s.lathe(ceramic('#f7f5f0'), [(0, 0), (0.25, 0), (0.33, 0.12), (0.3, 0.12), (0.22, 0.03), (0, 0.03)],
                seg=40, loc=(1.15, 0.75, 0))
        s.cyl(glossy(sauce), (1.15, 0.75, 0.03), 0.28, 0.06, seg=32)
        s.done()


def k_pieces(p):
    z = plate()
    body, shape, dip = p.get('body') or '#e3b04b', p.get('shape') or 'sticks', p.get('dip') or ''
    b = Batch('pieces')
    m = baked(body, 0.5)
    tops = []
    if shape == 'sticks':
        for i in range(34):
            a, d = rng.uniform(0, TAU), math.sqrt(rng.random()) * 0.5
            b.box(m, (d * math.cos(a) - 0.15, d * math.sin(a), z + 0.06 + rng.uniform(0, 0.2)), (0.07, 0.07, 0.6),
                  rot=(math.pi / 2 + rng.uniform(-0.3, 0.3), 0, rng.uniform(0, TAU)))
        tops = tops_disc(-0.15, 0, z + 0.25, 0.4, 50)
    elif shape in ('nuggets', 'rounds'):
        n = 9 if shape == 'nuggets' else 6
        for i in range(n):
            a, d = TAU * i / n, 0.45 if i else 0.0
            if shape == 'nuggets':
                b.ico(m, (d * math.cos(a) - 0.15, d * math.sin(a), z + 0.1), 0.17, scale=(1.3, 1, 0.65),
                      rot=(0, 0, rng.uniform(0, 3)), sub=2)
            else:
                b.cyl(m, (d * math.cos(a) - 0.15, d * math.sin(a), z), 0.22, 0.1, seg=28)
            tops += tops_disc(d * math.cos(a) - 0.15, d * math.sin(a), z + 0.12, 0.12, 6)
    elif shape == 'rolls':
        for i in range(5):
            x, y = -0.5 + 0.25 * i, -0.3 + 0.15 * i
            b.cyl(m, (x, y, z + 0.15), 0.15, 0.45, rot=(math.pi / 2, 0, 0.6), seg=24)
            tops += tops_disc(x, y, z + 0.3, 0.1, 6)
    elif shape == 'wedges':
        for i in range(9):
            a = TAU * i / 9
            b.sector(m, 0.0, 0.32, 0, 0.14, 0, math.radians(70), seg=10,
                     loc=(0.4 * math.cos(a) - 0.15, 0.4 * math.sin(a), z + 0.14), rot=(math.pi / 2, 0, a + 1.2))
        tops = tops_disc(-0.15, 0, z + 0.2, 0.45, 40)
    else:   # triangles
        for i in range(26):
            a, d = rng.uniform(0, TAU), math.sqrt(rng.random()) * 0.55
            hh = z + 0.04 + 0.25 * (1 - d / 0.6)
            b.prism(m, [(-0.16, -0.12), (0.16, -0.12), (0, 0.16)], 0, 0.025,
                    loc=(d * math.cos(a) - 0.15, d * math.sin(a), hh),
                    rot=(rng.uniform(-0.6, 0.6), rng.uniform(-0.6, 0.6), rng.uniform(0, TAU)))
        tops = tops_disc(-0.15, 0, z + 0.25, 0.4, 60)
    b.done(bevel=0.02 if shape in ('sticks', 'triangles', 'wedges') else 0, subsurf=1 if shape == 'nuggets' else 0)
    if dip:
        d = Batch('dip')
        d.lathe(ceramic('#f7f5f0'), [(0, 0), (0.25, 0), (0.33, 0.2), (0.3, 0.2), (0.22, 0.04), (0, 0.04)],
                seg=40, loc=(0.7, 0.45, z))
        d.cyl(glossy(dip), (0.7, 0.45, z + 0.04), 0.29, 0.13, seg=32)
        d.done()
    deco(p.get('deco'), tops, 0.8)


def k_bread(p):
    crust, crumbc, shape = p.get('crust') or '#c98a45', p.get('crumb') or '#f2e2c2', p.get('shape') or 'loaf'
    z = board(1.4, round_=False)
    b = Batch('bread')
    cm = mat(crust, rough=0.5, bump=0.5, mottle=0.3, scale=10, coat=0.2)
    tops = []
    if shape == 'loaf':
        b.box(cm, (-0.15, 0.1, z + 0.28), (1.3, 0.7, 0.5))
        b.sphere(cm, (-0.15, 0.1, z + 0.5), 0.65, scale=(1, 0.55, 0.3), seg=32)
        for i in range(3):
            x = 0.62 + i * 0.13
            b.box(crumb(crumbc), (x, -0.05 - 0.05 * i, z + 0.3), (0.1, 0.66, 0.55), rot=(0.0, -0.25 - 0.15 * i, 0))
        tops = tops_dome((-0.15, 0.1, z + 0.5), 0.55, 0.18, 60)
    elif shape == 'round':
        b.sphere(cm, (0, 0.05, z + 0.05), 0.75, scale=(1, 1, 0.62), seg=40)
        tops = tops_dome((0, 0.05, z + 0.05), 0.7, 0.45, 60)
    elif shape in ('rolls', 'scones'):
        for i in range(6):
            a, d = TAU * i / 6, 0.5 if i else 0.0
            if shape == 'rolls':
                b.sphere(cm, (d * math.cos(a), d * math.sin(a), z + 0.12), 0.27, scale=(1, 1, 0.78), seg=24)
                tops += tops_dome((d * math.cos(a), d * math.sin(a), z + 0.12), 0.25, 0.2, 8)
            else:
                b.cyl(crumb(crumbc), (d * math.cos(a), d * math.sin(a), z), 0.24, 0.2, seg=28)
                b.cyl(cm, (d * math.cos(a), d * math.sin(a), z + 0.2), 0.235, 0.09, seg=28)
                tops += tops_disc(d * math.cos(a), d * math.sin(a), z + 0.3, 0.15, 6)
    elif shape == 'baguette':
        for i in range(2):
            b.sphere(cm, (0, -0.25 + 0.5 * i, z + 0.16), 1.25, scale=(1, 0.17, 0.14), rot=(0, 0, 0.2), seg=32)
        tops = tops_disc(0, 0, z + 0.3, 0.6, 40)
    elif shape == 'croissants':
        for (x, y, a) in ((-0.45, 0.2, 0.2), (0.45, -0.15, -0.4)):
            for k in range(7):
                t = (k - 3) / 3
                rr = 0.17 * (1 - 0.55 * abs(t))
                ang = a + t * 1.1
                b.sphere(cm, (x + 0.45 * math.sin(t * 1.1), y - 0.45 * math.cos(t * 1.1) + 0.45, z + rr),
                         rr * 1.4, scale=(0.75, 1, 0.9), rot=(0, 0, ang), seg=20)
        tops = []
    elif shape == 'pretzels':
        for (x, y) in ((-0.45, 0.1), (0.45, -0.1)):
            pts = [(0, -0.35, 0), (0.3, -0.05, 0), (0.25, 0.3, 0), (0, 0.15, 0.04), (-0.25, 0.3, 0), (-0.3, -0.05, 0),
                   (0, -0.35, 0.02)]
            tube(cm, [(x + px, y + py, z + 0.08 + pz) for px, py, pz in pts], 0.075)
            tops += tops_disc(x, y, z + 0.15, 0.3, 20)
    else:   # plait
        for k in range(3):
            pts = [(-0.9 + 0.15 * i, 0.12 * math.sin(i * 1.3 + k * 2.1), z + 0.18 + 0.05 * math.cos(i * 1.3 + k * 2.1))
                   for i in range(13)]
            tube(cm, pts, 0.16)
        tops = tops_disc(0, 0, z + 0.33, 0.5, 40)
    b.done(subsurf=1 if shape in ('loaf',) else 0, bevel=0.05 if shape == 'loaf' else 0)
    deco(p.get('deco'), tops, 0.8)


def k_pudding(p):
    z = plate()
    body, sauce = p.get('body') or '#6b3a22', p.get('sauce') or ''
    b = Batch('pudding')
    jelly = body.lower() not in ('#ffffff',) and srgb(body)[0] > 0.6 and srgb(body)[2] < 0.6 and False
    b.lathe(mat(body, rough=0.25, sss=0.4, mottle=0.06, scale=6, coat=0.4),
            [(0, z), (0.62, z), (0.6, z + 0.1), (0.5, z + 0.55), (0.38, z + 0.62), (0, z + 0.64)], seg=56)
    b.done()
    tops = tops_disc(0, 0, z + 0.64, 0.3, 40)
    if sauce:
        s = Batch('sauce')
        s.cyl(glossy(sauce), (0, 0, z), 0.85, 0.025, seg=56)
        s.sphere(glossy(sauce), (0, 0, z + 0.6), 0.4, scale=(1, 1, 0.12), seg=32)
        s.done()
        for i in range(5):
            a = rng.uniform(0, TAU)
            tube(glossy(sauce), [(0.38 * math.cos(a), 0.38 * math.sin(a), z + 0.62),
                                 (0.5 * math.cos(a), 0.5 * math.sin(a), z + 0.45),
                                 (0.58 * math.cos(a), 0.58 * math.sin(a), z + rng.uniform(0.15, 0.35))], 0.035)
        tops = tops_disc(0, 0, z + 0.66, 0.25, 40)
    deco(p.get('deco'), tops, 0.8)


def k_meringue(p):
    z = plate()
    style, cream = p.get('style') or 'pavlova', p.get('cream') or '#fbf6ea'
    mm = mat('#fbf3e3', rough=0.7, bump=0.5, mottle=0.12, scale=8)
    if style == 'pavlova':
        b = Batch('pav')
        b.cyl(mm, (0, 0, z), 0.95, 0.45, r2=0.88, seg=64)
        b.done(displace=0.06, subsurf=2, dscale=0.25, bevel=0.08)
        c = Batch('cream')
        for i in range(14):
            a, d = rng.uniform(0, TAU), math.sqrt(rng.random()) * 0.6
            c.sphere(creamy(cream), (d * math.cos(a), d * math.sin(a), z + 0.5), 0.25, scale=(1, 1, 0.45), seg=20)
        c.done()
        deco(p.get('deco'), tops_disc(0, 0, z + 0.6, 0.65, 100), 1.0)
    else:
        b = Batch('kisses')
        tops = []
        for i in range(9):
            a, d = TAU * i / 8, 0.55 if i < 8 else 0.0
            x, y = d * math.cos(a), d * math.sin(a)
            whip(b, mat(cream, rough=0.65, bump=0.3, mottle=0.08, scale=8), (x, y, z), 0.19)
            tops.append(Vector((x, y, z + 0.3)))
        b.done()
        deco(p.get('deco'), tops, 0.6)


KINDS = {k[2:]: f for k, f in globals().items() if k.startswith('k_')}


# ---------------------------------------------------------------- scene, light, camera

def surface(seed):
    r = random.Random(seed)
    choice = r.choice(['wood', 'wood', 'marble', 'cloth', 'cloth', 'wood_light'])
    m = bpy.data.materials.new('table')
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    e0, e1 = ramp.color_ramp.elements
    if choice.startswith('wood'):
        wave = nt.nodes.new('ShaderNodeTexWave')
        wave.bands_direction = 'Y'
        wave.inputs['Scale'].default_value = 1.4
        wave.inputs['Distortion'].default_value = 5.0
        wave.inputs['Detail'].default_value = 4.0
        wave.inputs['Detail Scale'].default_value = 2.0
        mapping = nt.nodes.new('ShaderNodeMapping')
        mapping.inputs['Scale'].default_value = (0.12, 1.0, 1.0)
        nt.links.new(tc.outputs['Object'], mapping.inputs['Vector'])
        nt.links.new(mapping.outputs['Vector'], wave.inputs['Vector'])
        nt.links.new(wave.outputs['Fac'], ramp.inputs['Fac'])
        if choice == 'wood':
            e0.color, e1.color = lin('#6e4428'), lin('#9c6a40')
        else:
            e0.color, e1.color = lin('#c7a27a'), lin('#e2c59f')
        bsdf.inputs['Roughness'].default_value = 0.55
    elif choice == 'marble':
        nz = nt.nodes.new('ShaderNodeTexNoise')
        nz.inputs['Scale'].default_value = 0.7
        nz.inputs['Detail'].default_value = 12
        nz.inputs['Distortion'].default_value = 2.0
        nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
        nt.links.new(nz.outputs['Fac'], ramp.inputs['Fac'])
        e0.position, e1.position = 0.5, 0.53
        ramp.color_ramp.elements.new(0.56).color = lin('#f1eeea')
        e0.color, e1.color = lin('#f1eeea'), lin('#d6d1ca')
        bsdf.inputs['Roughness'].default_value = 0.22
    else:
        col = r.choice(['#f2d9d9', '#d8ebdf', '#d9e4f2', '#f4ead2', '#e9ddf2'])
        chk = nt.nodes.new('ShaderNodeTexChecker')
        chk.inputs['Scale'].default_value = 2.2
        chk.inputs['Color1'].default_value = lin(col)
        chk.inputs['Color2'].default_value = lin('#fbf8f2')
        nt.links.new(tc.outputs['Object'], chk.inputs['Vector'])
        nt.links.new(chk.outputs['Fac'], ramp.inputs['Fac'])
        e0.color, e1.color = lin(shade(col, 0.97)), lin('#f7f3ec')
        bsdf.inputs['Roughness'].default_value = 0.85
        bsdf.inputs['Sheen Weight'].default_value = 0.4
    nt.links.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
    return m


def reset():
    global COLL, MATS
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.textures, bpy.data.lights,
                 bpy.data.cameras):
        for x in list(coll):
            coll.remove(x)
    MATS = {}
    COLL = bpy.context.scene.collection


def setup(sc):
    sc.render.engine = 'BLENDER_EEVEE'
    ee = sc.eevee
    ee.taa_render_samples = 24
    for k, v in (('use_raytracing', True), ('use_shadows', True), ('shadow_ray_count', 2),
                 ('shadow_step_count', 8)):
        try:
            setattr(ee, k, v)
        except Exception:
            pass
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    sc.view_settings.exposure = 0.0
    sc.render.resolution_x, sc.render.resolution_y = W, H
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = False
    sc.render.image_settings.media_type = 'IMAGE'
    sc.render.image_settings.file_format = 'JPEG'
    sc.render.image_settings.quality = 80
    sc.render.image_settings.color_mode = 'RGB'
    if sc.world is None:
        sc.world = bpy.data.worlds.new('World')
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = lin('#f3ece2')
    bg.inputs['Strength'].default_value = 0.28


def light_and_camera(sc, seed):
    r = random.Random(seed)
    key = bpy.data.lights.new('key', 'AREA')
    key.energy = 520
    key.size = 5.0
    key.color = (1.0, 0.95, 0.88)
    ko = bpy.data.objects.new('key', key)
    COLL.objects.link(ko)
    side = r.choice((-1, 1))
    ko.location = (side * 4.5, 3.5, 6.0)
    fill = bpy.data.lights.new('fill', 'AREA')
    fill.energy = 160
    fill.size = 8.0
    fill.color = (0.92, 0.95, 1.0)
    fo = bpy.data.objects.new('fill', fill)
    COLL.objects.link(fo)
    fo.location = (-side * 5.0, -5.0, 3.5)
    for o in (ko, fo):
        c = o.constraints.new('TRACK_TO')
        c.target = None
        d = Vector((0, 0, 0.3)) - o.location
        o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    # table
    tb = Batch('table')
    tb.box(surface(seed), (0, 0, -0.05), (40, 40, 0.1))
    tb.done(smooth=False)
    # camera: looks at the food's middle from above-front and backs off until it all fits
    dish = [o for o in COLL.objects if o.type in ('MESH', 'CURVE') and o.name not in ('table',)]
    mins = Vector((1e9, 1e9, 1e9))
    maxs = Vector((-1e9, -1e9, -1e9))
    bpy.context.view_layer.update()
    for o in dish:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            mins = Vector(map(min, mins, w))
            maxs = Vector(map(max, maxs, w))
    centre = (mins + maxs) / 2
    size = maxs - mins
    cam = bpy.data.cameras.new('cam')
    cam.lens = 60
    cam.sensor_fit = 'HORIZONTAL'
    cam.sensor_width = 36
    co = bpy.data.objects.new('cam', cam)
    COLL.objects.link(co)
    tall = size.z > 1.3
    elev = math.radians(26 if tall else r.uniform(32, 40))
    az = math.radians(-90 + r.uniform(-14, 14))
    rad = max(size.x, size.y) * 0.5
    fit = max(rad * 1.05, size.z * 0.62, 0.9)
    dist = fit / math.tan(math.atan(18 / 60) * 0.84) * 1.08
    aim = Vector((centre.x, centre.y, mins.z + size.z * (0.42 if tall else 0.3)))
    co.location = aim + Vector((math.cos(elev) * math.cos(az), math.cos(elev) * math.sin(az), math.sin(elev))) * dist
    co.rotation_euler = (aim - co.location).to_track_quat('-Z', 'Y').to_euler()
    cam.dof.use_dof = True
    cam.dof.focus_distance = (aim - co.location).length
    cam.dof.aperture_fstop = 0.9
    cam.clip_end = 200
    sc.camera = co


def render_one(recipe, out_path):
    reset()
    sc = bpy.context.scene
    setup(sc)
    seed = int(hashlib.md5(recipe['id'].encode()).hexdigest()[:8], 16)
    rng.seed(seed)
    pic = recipe['pic']
    fn = KINDS.get(pic.get('kind'))
    if fn is None:
        print('no such kind', pic.get('kind'), recipe['id'])
        return False
    fn(pic)
    light_and_camera(sc, seed)
    sc.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    return True


# ---------------------------------------------------------------- main

def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    force = '--force' in argv
    only = set()
    data_files = sorted(glob.glob(os.path.join(ROOT, 'data', '*.json')))
    out_dir = os.path.join(ROOT, 'pics')
    part = None
    for i, a in enumerate(argv):
        if a == '--part':      # --part 0/2: every second picture, starting with the first
            part = tuple(int(x) for x in argv[i + 1].split('/'))
        if a == '--only':
            only = set(argv[i + 1].split(','))
        if a == '--data':
            data_files = argv[i + 1].split(',')
        if a == '--out':
            out_dir = argv[i + 1]
    os.makedirs(out_dir, exist_ok=True)
    index_path = os.path.join(out_dir, 'index.json')
    index = json.load(open(index_path)) if os.path.exists(index_path) else {}
    recipes = []
    for f in data_files:
        for r in json.load(open(f, encoding='utf-8')):
            recipes += expand(r)
    todo = []
    for r in recipes:
        if only and r['id'] not in only:
            continue
        key = hashlib.md5(json.dumps(r['pic'], sort_keys=True).encode()).hexdigest()[:10]
        path = os.path.join(out_dir, r['id'] + '.jpg')
        if force or only or index.get(r['id']) != key or not os.path.exists(path):
            todo.append((r, path, key))
    if '--reindex' in argv:    # remember the pictures already made (after renders split into parts)
        for r in recipes:
            if os.path.exists(os.path.join(out_dir, r['id'] + '.jpg')):
                index[r['id']] = hashlib.md5(json.dumps(r['pic'], sort_keys=True).encode()).hexdigest()[:10]
        json.dump(index, open(index_path, 'w'), indent=0, sort_keys=True)
        print('indexed', len(index))
        return
    if part:
        todo = todo[part[0]::part[1]]
    print('%d pictures to render' % len(todo))
    t0 = time.time()
    for n, (r, path, key) in enumerate(todo):
        try:
            if render_one(r, path):
                index[r['id']] = key
        except Exception as e:     # one broken picture shouldn't stop the rest
            import traceback
            traceback.print_exc()
            print('FAILED', r['id'], e)
        if n % 10 == 9:
            if not part:
                json.dump(index, open(index_path, 'w'), indent=0, sort_keys=True)
            el = time.time() - t0
            print('%d/%d  %.1fs each' % (n + 1, len(todo), el / (n + 1)))
    if not part:
        json.dump(index, open(index_path, 'w'), indent=0, sort_keys=True)
    print('done in %.0fs' % (time.time() - t0))


main()
