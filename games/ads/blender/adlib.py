"""adlib: a small toolkit for making Greta's Space video ads in Blender 5.2.

Most ads are 15 seconds at 24 fps:
  0.0 - 9.75 s  the game's own scene, with three big captions and a narrator
  9.75 - 15 s   the end card: icon, title, "Play free in Greta's Space!"
An ad can be longer: give @ad seconds=30 and scene_end=25.5 (say), and pass
explicit times to bake() and cam_follow(), whose defaults are the 15 s ones.

A scene file registers a builder with @ad(...). The builder makes the 3D world
and moves the camera; this file adds the captions, end card, music, narration
and renders. See make_ad.py for how it is run.
"""
import bpy
import bmesh
import math
import os
import random
import subprocess
import wave

import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
FONT_DIR = os.path.join(REPO, 'milbil-books', 'fonts')
ART_DIR = os.path.join(REPO, 'milbil-town-3d', 'art')
BUILD = os.environ.get('ADS_BUILD', '/tmp/gretas-space-ads')
ICONS = os.path.join(BUILD, 'icons')

FPS = 24
SECONDS = 15
SCENE_END = 9.75          # seconds of game scene before the end card
_STANDARD = (SECONDS, SCENE_END)
W, H = 1280, 720
LENS = 35
HUD_DIST = 0.6
DRAWINGS = ['chomp', 'hattie', 'petal', 'scoop', 'sunny']
INK = '#2b2140'

REGISTRY = {}


def ad(game_id, **spec):
    """Register a scene builder for a game. spec keys:
    title, url (folder path after /gretas-space/), icon (folder for icon png or None),
    tint, tint2, captions [(text, spoken)], end_voice, music dict(bpm, root, minor, seed),
    font (title font), poster (seconds).
    Longer ads: seconds, scene_end. Hook-style extras: music_cut (t0, t1) to drop
    the music for a cliffhanger, play_now (a PLAY NOW button and a tapping hand
    on the end card). end_card: a function (spec, t0) to use instead of this
    file's end card, e.g. hooklib.end_card (which also shows end_hook)."""
    def wrap(fn):
        spec['build'] = fn
        spec['id'] = game_id
        REGISTRY[game_id] = spec
        return fn
    return wrap


def F(t):
    """Seconds to frame number."""
    return 1 + int(round(t * FPS))


# ---------------------------------------------------------------- colour

def _lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgb(h, a=1.0):
    if isinstance(h, (tuple, list)):
        return tuple(h) if len(h) == 4 else (h[0], h[1], h[2], a)
    h = h.lstrip('#')
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    return (_lin(r), _lin(g), _lin(b), a)


def mix_hex(a, b, t):
    a = a.lstrip('#'); b = b.lstrip('#')
    out = ''
    for i in (0, 2, 4):
        x = int(a[i:i + 2], 16) * (1 - t) + int(b[i:i + 2], 16) * t
        out += '%02x' % int(round(x))
    return '#' + out


# ---------------------------------------------------------------- materials

_MATS = {}


def _new_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    return m, nt, out


def mat(color, rough=0.45, metal=0.0, emit=0.0, alpha=1.0, spec=0.35):
    """Plain lit material. emit adds a self-glow of the same colour."""
    key = ('mat', color, rough, metal, emit, alpha, spec)
    if key in _MATS:
        return _MATS[key]
    m, nt, out = _new_mat('M%s' % (color if isinstance(color, str) else ''))
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    c = rgb(color)
    b.inputs['Base Color'].default_value = c
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Specular IOR Level'].default_value = spec
    if emit:
        b.inputs['Emission Color'].default_value = c
        b.inputs['Emission Strength'].default_value = emit
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        m.surface_render_method = 'BLENDED'
    nt.links.new(b.outputs[0], out.inputs[0])
    _MATS[key] = m
    return m


def glow(color, strength=3.0):
    """Pure light: neon lines, lamps, magic."""
    key = ('glow', color, strength)
    if key in _MATS:
        return _MATS[key]
    m, nt, out = _new_mat('G')
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = rgb(color)
    e.inputs['Strength'].default_value = strength
    nt.links.new(e.outputs[0], out.inputs[0])
    _MATS[key] = m
    return m


def toon(color, side=0.55, strength=1.0):
    """Unlit, cartoon-shaded: faces towards the camera get the colour, sides a
    darker one. Looks the same whatever the scene's lights are."""
    key = ('toon', color, side, strength)
    if key in _MATS:
        return _MATS[key]
    m, nt, out = _new_mat('T')
    lw = nt.nodes.new('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.35
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.interpolation = 'CONSTANT'
    c = rgb(color)
    d = tuple(x * side for x in c[:3]) + (1,)
    ramp.color_ramp.elements[0].color = c
    ramp.color_ramp.elements[1].position = 0.5
    ramp.color_ramp.elements[1].color = d
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Strength'].default_value = strength
    nt.links.new(lw.outputs['Facing'], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], e.inputs['Color'])
    nt.links.new(e.outputs[0], out.inputs[0])
    _MATS[key] = m
    return m


def image_mat(path, strength=1.0, glow_img=False, lit=False):
    """A picture with its own transparency (Greta's drawings, icons)."""
    key = ('img', path, strength, glow_img, lit)
    if key in _MATS:
        return _MATS[key]
    img = bpy.data.images.load(path, check_existing=True)
    m, nt, out = _new_mat('I')
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = img
    tex.interpolation = 'Cubic'
    if lit:
        sh = nt.nodes.new('ShaderNodeBsdfPrincipled')
        nt.links.new(tex.outputs['Color'], sh.inputs['Base Color'])
        sh.inputs['Roughness'].default_value = 0.8
    else:
        sh = nt.nodes.new('ShaderNodeEmission')
        nt.links.new(tex.outputs['Color'], sh.inputs['Color'])
        sh.inputs['Strength'].default_value = strength * (2.2 if glow_img else 1.0)
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(tex.outputs['Alpha'], mx.inputs[0])
    nt.links.new(tr.outputs[0], mx.inputs[1])
    nt.links.new(sh.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs[0])
    m.surface_render_method = 'BLENDED'
    m.use_transparency_overlap = True
    _MATS[key] = m
    return m


def _set_mat(obj, m):
    if m is None:
        return
    if isinstance(m, str):
        m = mat(m)
    data = obj.data
    if len(data.materials) == 0:
        data.materials.append(None)
    for slot in obj.material_slots:
        slot.link = 'OBJECT'
        slot.material = m


# ---------------------------------------------------------------- objects

_MESHES = {}


def link(obj, parent=None):
    bpy.context.scene.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def empty(loc=(0, 0, 0), parent=None, rot=(0, 0, 0), scale=1.0, name='E'):
    o = bpy.data.objects.new(name, None)
    o.location = loc
    o.rotation_euler = rot
    o.scale = (scale, scale, scale) if not isinstance(scale, (tuple, list)) else scale
    return link(o, parent)


def _obj(mesh, loc, rot, scale, m, parent, name='O'):
    o = bpy.data.objects.new(name, mesh)
    o.location = loc
    o.rotation_euler = rot
    o.scale = (scale, scale, scale) if not isinstance(scale, (tuple, list)) else scale
    link(o, parent)
    _set_mat(o, m)
    return o


def _cached(key, make):
    if key not in _MESHES:
        bm = bmesh.new()
        make(bm)
        me = bpy.data.meshes.new(str(key[0]))
        bm.to_mesh(me)
        bm.free()
        me.materials.append(None)
        if key[0] in ('sphere', 'cyl', 'cone', 'torus', 'capsule'):
            me.shade_smooth()
            if key[0] in ('cyl', 'cone'):
                me.set_sharp_from_angle(angle=math.radians(40))
        _MESHES[key] = me
    return _MESHES[key]


def box(size=(1, 1, 1), loc=(0, 0, 0), m='#ffffff', bevel=0.06, rot=(0, 0, 0), parent=None, scale=1.0):
    """A box with rounded edges. size is the full width/depth/height; the box sits
    centred on loc."""
    sx, sy, sz = (size, size, size) if not isinstance(size, (tuple, list)) else size
    key = ('box', round(sx, 4), round(sy, 4), round(sz, 4), round(bevel, 4))

    def make(bm):
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co.x *= sx; v.co.y *= sy; v.co.z *= sz
    me = _cached(key, make)
    o = _obj(me, loc, rot, scale, m, parent, 'Box')
    if bevel > 0:
        me.shade_smooth()
        b = o.modifiers.new('bevel', 'BEVEL')
        b.width = min(bevel, min(sx, sy, sz) * 0.49)
        b.segments = 3
        b.limit_method = 'NONE'
        b.harden_normals = True
    return o


def sphere(r=0.5, loc=(0, 0, 0), m='#ffffff', parent=None, seg=32, scale=None, rot=(0, 0, 0)):
    key = ('sphere', seg)

    def make(bm):
        bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(8, seg // 2), radius=1.0)
    me = _cached(key, make)
    s = scale if scale is not None else r
    return _obj(me, loc, rot, s, m, parent, 'Sphere')


def cyl(r=0.5, depth=1.0, loc=(0, 0, 0), m='#ffffff', rot=(0, 0, 0), parent=None, seg=32):
    """Cylinder standing on the z axis, centred on loc."""
    key = ('cyl', seg)

    def make(bm):
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=1.0, radius2=1.0, depth=1.0)
    me = _cached(key, make)
    return _obj(me, loc, rot, (r, r, depth), m, parent, 'Cyl')


def cone(r=0.5, depth=1.0, loc=(0, 0, 0), m='#ffffff', rot=(0, 0, 0), parent=None, seg=24, r2=0.0):
    key = ('cone', seg, round(r2, 3))

    def make(bm):
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=True, segments=seg, radius1=1.0, radius2=r2, depth=1.0)
    me = _cached(key, make)
    return _obj(me, loc, rot, (r, r, depth), m, parent, 'Cone')


def torus(r=1.0, thick=0.25, loc=(0, 0, 0), m='#ffffff', rot=(0, 0, 0), parent=None, seg=48):
    key = ('torus', round(thick / r, 3), seg)
    ratio = thick / r

    def make(bm):
        rings = max(12, seg // 3)
        verts = []
        for i in range(seg):
            a = 2 * math.pi * i / seg
            row = []
            for j in range(rings):
                b = 2 * math.pi * j / rings
                x = (1 + ratio * math.cos(b)) * math.cos(a)
                y = (1 + ratio * math.cos(b)) * math.sin(a)
                z = ratio * math.sin(b)
                row.append(bm.verts.new((x, y, z)))
            verts.append(row)
        for i in range(seg):
            for j in range(rings):
                bm.faces.new((verts[i][j], verts[(i + 1) % seg][j], verts[(i + 1) % seg][(j + 1) % rings], verts[i][(j + 1) % rings]))
    me = _cached(key, make)
    return _obj(me, loc, rot, r, m, parent, 'Torus')


def plane(size=(10, 10), loc=(0, 0, 0), m='#ffffff', rot=(0, 0, 0), parent=None):
    """Flat rectangle in the XY plane (a floor). Rotate to stand it up."""
    sx, sy = (size, size) if not isinstance(size, (tuple, list)) else size
    key = ('plane',)

    def make(bm):
        bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
    me = _cached(key, make)
    return _obj(me, loc, rot, (sx, sy, 1), m, parent, 'Plane')


def disc(r=1.0, loc=(0, 0, 0), m='#ffffff', rot=(0, 0, 0), parent=None, seg=64):
    key = ('disc', seg)

    def make(bm):
        bmesh.ops.create_circle(bm, cap_ends=True, segments=seg, radius=1.0)
    me = _cached(key, make)
    return _obj(me, loc, rot, (r, r, 1), m, parent, 'Disc')


def mesh_from(verts, faces, loc=(0, 0, 0), m='#ffffff', rot=(0, 0, 0), parent=None, smooth=False, name='Mesh'):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.materials.append(None)
    if smooth:
        me.shade_smooth()
    return _obj(me, loc, rot, 1.0, m, parent, name)


def tube(points, r=0.05, m='#ffffff', parent=None, loc=(0, 0, 0), bevel_res=4):
    """A round line through points (arms, legs, wires, trails)."""
    cu = bpy.data.curves.new('tube', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = r
    cu.bevel_resolution = bevel_res
    cu.use_fill_caps = True
    sp = cu.splines.new('POLY')
    sp.points.add(len(points) - 1)
    for p, co in zip(sp.points, points):
        p.co = (co[0], co[1], co[2], 1)
    o = bpy.data.objects.new('Tube', cu)
    o.location = loc
    link(o, parent)
    cu.materials.append(mat(m) if isinstance(m, str) else m)
    return o


def star_mesh(points=5, r1=1.0, r2=0.45, depth=0.25, loc=(0, 0, 0), m='#ffd43b', rot=(math.pi / 2, 0, 0), parent=None, scale=1.0):
    """A puffy 3D star, lying in XY (stood up by default to face -Y)."""
    key = ('star', points, r1, r2, depth)

    def make(bm):
        ring = []
        for i in range(points * 2):
            a = math.pi / 2 + math.pi * i / points
            rr = r1 if i % 2 == 0 else r2
            ring.append((rr * math.cos(a), rr * math.sin(a)))
        top = bm.verts.new((0, 0, depth / 2))
        bot = bm.verts.new((0, 0, -depth / 2))
        vs = [bm.verts.new((x, y, 0)) for x, y in ring]
        n = len(vs)
        for i in range(n):
            bm.faces.new((top, vs[i], vs[(i + 1) % n]))
            bm.faces.new((bot, vs[(i + 1) % n], vs[i]))
    me = _cached(key, make)
    return _obj(me, loc, rot, scale, m, parent, 'Star')


# ---------------------------------------------------------------- text

_FONTS = {}


def font(name='chewy'):
    if name not in _FONTS:
        p = name if os.path.isabs(name) else os.path.join(FONT_DIR, name + '.woff2')
        _FONTS[name] = bpy.data.fonts.load(p, check_existing=True)
    return _FONTS[name]


def text(body, size=1.0, loc=(0, 0, 0), m='#ffffff', fnt='chewy', extrude=0.12, bevel=0.0,
         rot=(math.pi / 2, 0, 0), parent=None, outline=None, outline_w=0.06, align='CENTER', max_w=None):
    """3D text. By default it stands up facing -Y. With outline (a colour) a
    fatter dark copy sits behind it, like a sticker."""
    cu = bpy.data.curves.new('txt', 'FONT')
    cu.body = body
    cu.size = size
    cu.align_x = align
    cu.align_y = 'CENTER'
    cu.font = font(fnt)
    cu.extrude = extrude * size
    cu.bevel_depth = bevel * size
    cu.bevel_resolution = 2
    cu.space_line = 0.85
    o = bpy.data.objects.new('Text', cu)
    o.location = loc
    o.rotation_euler = rot
    link(o, parent)
    cu.materials.append(mat(m) if isinstance(m, str) else m)
    if outline:
        # a sticker outline: dark copies nudged all the way round, plus a drop shadow
        cu2 = cu.copy()
        cu2.extrude = extrude * size * 0.5
        cu2.materials.clear()
        cu2.materials.append(mat(outline) if isinstance(outline, str) else outline)
        w = outline_w * size
        z = -extrude * size * 0.6
        offs = [(w * math.cos(a), w * math.sin(a), z) for a in [k * math.pi / 6 for k in range(12)]]
        offs.append((w * 0.6, -w * 1.7, z * 1.05))
        for ox, oy, oz in offs:
            o2 = bpy.data.objects.new('TextOutline', cu2)
            o2.location = (ox, oy, oz)
            link(o2, o)
    if max_w:
        w = local_width(o)
        if w > max_w:
            k = max_w / w
            o.scale = (k, k, k)
    return o


def local_width(o):
    """Width of an object in its own units (ignores parents' scale)."""
    bpy.context.view_layer.update()
    bb = o.bound_box
    return (max(v[0] for v in bb) - min(v[0] for v in bb)) * o.scale.x


# ---------------------------------------------------------------- pictures

def picture(path, height=1.0, loc=(0, 0, 0), rot=(math.pi / 2, 0, 0), parent=None, strength=1.0,
            glow_img=False, lit=False, anchor='bottom'):
    """An image on a card, standing up and facing -Y. anchor 'bottom' puts loc at
    the bottom middle (feet on the ground), 'center' in the middle."""
    img = bpy.data.images.load(path, check_existing=True)
    aspect = img.size[0] / max(1, img.size[1])
    w = height * aspect
    z0 = 0 if anchor == 'bottom' else -height / 2
    me = bpy.data.meshes.new('pic')
    me.from_pydata([(-w / 2, z0, 0), (w / 2, z0, 0), (w / 2, z0 + height, 0), (-w / 2, z0 + height, 0)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new()
    for i, c in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
        uv.data[i].uv = c
    me.materials.append(image_mat(path, strength, glow_img, lit))
    o = bpy.data.objects.new('Pic', me)
    o.location = loc
    o.rotation_euler = rot
    o.visible_shadow = False
    return link(o, parent)


def drawing(name, height=1.0, loc=(0, 0, 0), rot=(math.pi / 2, 0, 0), parent=None, glow_img=True, strength=1.0, anchor='bottom'):
    """One of Greta's five neon Milbil drawings: chomp, hattie, petal, scoop, sunny."""
    return picture(os.path.join(ART_DIR, name + '.png'), height, loc, rot, parent, strength, glow_img, False, anchor)


def icon(game_folder, height=3.0, loc=(0, 0, 0), rot=(math.pi / 2, 0, 0), parent=None):
    p = os.path.join(ICONS, game_folder + '.png')
    if not os.path.exists(p):
        return None
    img = bpy.data.images.load(p, check_existing=True)
    if not img.get('masked'):
        # Quick Look draws the icons on white: cut the corners round again
        w_, h_ = img.size
        px = np.array(img.pixels[:], dtype=np.float32).reshape(h_, w_, 4)
        yy, xx = np.mgrid[0:h_, 0:w_]
        r = 0.215 * w_
        cx = np.clip(xx + 0.5, r, w_ - r)
        cy = np.clip(yy + 0.5, r, h_ - r)
        d = np.sqrt((xx + 0.5 - cx) ** 2 + (yy + 0.5 - cy) ** 2) - r
        px[..., 3] *= np.clip(0.5 - d, 0, 1)
        img.pixels = px.ravel()
        img.pack()
        img['masked'] = True
    return picture(p, height, loc, rot, parent, anchor='center')


# ---------------------------------------------------------------- characters

def milbil(body='#ffffff', line='#7b5cff', height=1.0, loc=(0, 0, 0), rot=(0, 0, 0), parent=None,
           cheeks='#ff8fb1', mood='happy', arms='up', hat=None):
    """A 3D Milbil in the newer games' style: a tall, slightly wonky box with a
    line across its middle, dot eyes, a smile, rosy cheeks and stick arms and
    legs. It faces -Y. Returns the root empty (its feet are at loc)."""
    root = empty(loc, parent, rot, name='Milbil')
    s = height
    bw, bd, bh = 0.62 * s, 0.34 * s, 0.78 * s
    leg = 0.22 * s
    body_o = box((bw, bd, bh), (0, 0, leg + bh / 2), mat(body, rough=0.5), bevel=0.07 * s, parent=root)
    body_o.rotation_euler = (0, math.radians(2.5), 0)
    lm = mat(line, rough=0.4, emit=0.25)
    # the line across the middle
    box((bw * 1.01, bd * 1.02, 0.03 * s), (0, 0, leg + bh * 0.46), lm, bevel=0.01 * s, parent=root)
    face_y = -bd / 2 - 0.005 * s
    ez = leg + bh * 0.72
    ink = mat(INK, rough=0.3)
    sphere(0.055 * s, (-0.13 * s, face_y, ez), ink, root, scale=(0.05 * s, 0.03 * s, 0.065 * s))
    sphere(0.055 * s, (0.13 * s, face_y, ez + 0.01 * s), ink, root, scale=(0.06 * s, 0.03 * s, 0.075 * s))
    # eye shine
    sphere(0.02 * s, (-0.115 * s, face_y - 0.02 * s, ez + 0.025 * s), glow('#ffffff', 2), root, scale=0.018 * s)
    sphere(0.02 * s, (0.15 * s, face_y - 0.02 * s, ez + 0.035 * s), glow('#ffffff', 2), root, scale=0.02 * s)
    # cheeks
    cm = mat(cheeks, rough=0.6)
    sphere(0.05, (-0.22 * s, face_y + 0.01 * s, ez - 0.09 * s), cm, root, scale=(0.055 * s, 0.015 * s, 0.035 * s))
    sphere(0.05, (0.22 * s, face_y + 0.01 * s, ez - 0.09 * s), cm, root, scale=(0.055 * s, 0.015 * s, 0.035 * s))
    # smile
    pts = []
    for i in range(9):
        a = math.pi * (0.15 + 0.7 * i / 8)
        if mood == 'happy':
            pts.append((-math.cos(a) * 0.09 * s, face_y - 0.01 * s, ez - 0.07 * s - math.sin(a) * 0.05 * s))
        else:  # 'o' surprised mouth handled below
            pass
    if mood == 'happy':
        tube(pts, 0.014 * s, ink, root)
    else:
        torus(0.035 * s, 0.012 * s, (0, face_y, ez - 0.1 * s), ink, (math.pi / 2, 0, 0), root)
    # arms and legs
    am = mat(line, rough=0.4, emit=0.25)
    ay = leg + bh * 0.42
    if arms == 'up':
        la = [(-bw / 2, 0, ay), (-bw / 2 - 0.16 * s, 0, ay + 0.2 * s), (-bw / 2 - 0.2 * s, 0, ay + 0.38 * s)]
        ra = [(bw / 2, 0, ay), (bw / 2 + 0.16 * s, 0, ay + 0.2 * s), (bw / 2 + 0.2 * s, 0, ay + 0.38 * s)]
    elif arms == 'out':
        la = [(-bw / 2, 0, ay), (-bw / 2 - 0.3 * s, 0, ay + 0.05 * s)]
        ra = [(bw / 2, 0, ay), (bw / 2 + 0.3 * s, 0, ay + 0.05 * s)]
    else:  # down
        la = [(-bw / 2, 0, ay), (-bw / 2 - 0.12 * s, 0, ay - 0.25 * s)]
        ra = [(bw / 2, 0, ay), (bw / 2 + 0.12 * s, 0, ay - 0.25 * s)]
    root['arm_l'] = tube(la, 0.022 * s, am, root).name
    root['arm_r'] = tube(ra, 0.022 * s, am, root).name
    tube([(-0.12 * s, 0, leg + 0.02 * s), (-0.14 * s, 0, 0.02 * s), (-0.2 * s, -0.04 * s, 0.01 * s)], 0.024 * s, am, root)
    tube([(0.12 * s, 0, leg + 0.02 * s), (0.14 * s, 0, 0.02 * s), (0.2 * s, -0.04 * s, 0.01 * s)], 0.024 * s, am, root)
    if hat == 'chef':
        cyl(0.2 * s, 0.18 * s, (0, 0, leg + bh + 0.1 * s), '#ffffff', parent=root)
        sphere(0.2 * s, (0, 0, leg + bh + 0.24 * s), '#ffffff', root, scale=(0.26 * s, 0.22 * s, 0.16 * s))
    elif hat == 'straw':
        cyl(0.42 * s, 0.03 * s, (0, 0, leg + bh + 0.02 * s), '#e9c46a', parent=root)
        sphere(0.2 * s, (0, 0, leg + bh + 0.03 * s), '#e9c46a', root, scale=(0.22 * s, 0.22 * s, 0.14 * s))
    return root


def tree(loc=(0, 0, 0), h=2.0, leaf='#5cc85a', trunk='#8a5a3b', parent=None, kind='round'):
    root = empty(loc, parent, name='Tree')
    cyl(0.12 * h, 0.5 * h, (0, 0, 0.25 * h), mat(trunk, rough=0.8), parent=root)
    if kind == 'pine':
        cone(0.45 * h, 0.55 * h, (0, 0, 0.62 * h), mat(leaf, rough=0.7), parent=root)
        cone(0.35 * h, 0.45 * h, (0, 0, 0.9 * h), mat(leaf, rough=0.7), parent=root)
    else:
        sphere(0.4 * h, (0, 0, 0.75 * h), mat(leaf, rough=0.7), root, seg=16)
        sphere(0.28 * h, (0.2 * h, 0.05 * h, 0.95 * h), mat(leaf, rough=0.7), root, seg=16)
        sphere(0.25 * h, (-0.2 * h, -0.05 * h, 0.9 * h), mat(leaf, rough=0.7), root, seg=16)
    return root


def cloud(loc=(0, 0, 0), s=1.0, parent=None, color='#ffffff'):
    root = empty(loc, parent, name='Cloud')
    m = mat(color, rough=0.9, emit=0.15)
    for x, z, r in [(-0.9, 0, 0.55), (0, 0.15, 0.8), (0.85, 0, 0.6), (0.4, -0.1, 0.5), (-0.4, -0.1, 0.5)]:
        sphere(r * s, (x * s, 0, z * s), m, root, seg=16)
    return root


def coin(loc=(0, 0, 0), r=0.3, parent=None, rot=(math.pi / 2, 0, 0)):
    root = empty(loc, parent, rot, name='Coin')
    cyl(r, r * 0.22, (0, 0, 0), mat('#ffc531', rough=0.25, metal=0.6, emit=0.15), parent=root)
    cyl(r * 0.72, r * 0.24, (0, 0, 0), mat('#ffdf6b', rough=0.25, metal=0.6, emit=0.2), parent=root)
    return root


def house(loc=(0, 0, 0), w=2.0, wall='#fff3e0', roof='#e5533d', parent=None, rot=(0, 0, 0)):
    root = empty(loc, parent, rot, name='House')
    box((w, w * 0.9, w * 0.75), (0, 0, w * 0.375), wall, bevel=0.04 * w, parent=root)
    me_v = [(-w * 0.6, -w * 0.52, w * 0.75), (w * 0.6, -w * 0.52, w * 0.75), (w * 0.6, w * 0.52, w * 0.75),
            (-w * 0.6, w * 0.52, w * 0.75), (0, -w * 0.52, w * 1.25), (0, w * 0.52, w * 1.25)]
    mesh_from(me_v, [(0, 1, 4), (3, 5, 2), (0, 4, 5, 3), (1, 2, 5, 4), (0, 3, 2, 1)], m=mat(roof, rough=0.6), parent=root)
    box((w * 0.25, 0.04, w * 0.4), (0, -w * 0.46, w * 0.2), '#8a5a3b', bevel=0.01, parent=root)
    box((w * 0.22, 0.04, w * 0.2), (w * 0.28, -w * 0.46, w * 0.48), mat('#bfe6ff', emit=0.3), bevel=0.01, parent=root)
    box((w * 0.22, 0.04, w * 0.2), (-w * 0.28, -w * 0.46, w * 0.48), mat('#bfe6ff', emit=0.3), bevel=0.01, parent=root)
    return root


# ---------------------------------------------------------------- animation

def key(obj, t, loc=None, rot=None, scale=None, interp=None):
    """Keyframe obj at time t (seconds). Values not given are left alone."""
    f = F(t)
    if loc is not None:
        obj.location = loc
        obj.keyframe_insert('location', frame=f)
    if rot is not None:
        obj.rotation_euler = rot
        obj.keyframe_insert('rotation_euler', frame=f)
    if scale is not None:
        obj.scale = (scale, scale, scale) if not isinstance(scale, (tuple, list)) else scale
        obj.keyframe_insert('scale', frame=f)
    if interp:
        set_interp(obj, interp)


def fcurves(id_):
    from bpy_extras import anim_utils
    ad_ = id_.animation_data
    if not ad_ or not ad_.action:
        return []
    cb = anim_utils.action_get_channelbag_for_slot(ad_.action, ad_.action_slot)
    return list(cb.fcurves) if cb else []


def set_interp(obj, interp='LINEAR', path=None):
    for fc in fcurves(obj):
        if path and fc.data_path != path:
            continue
        for kp in fc.keyframe_points:
            kp.interpolation = interp


def bake(obj, fn, t0=0.0, t1=SCENE_END, step=1, loc=True, rot=False, scale=False):
    """Call fn(t) every frame from t0 to t1; it returns a dict with any of
    loc, rot, scale. Keys are written straight into the f-curves (fast)."""
    from bpy_extras import anim_utils
    f0, f1 = F(t0), F(t1)
    frames = list(range(f0, f1 + 1, step))
    vals = {'location': [], 'rotation_euler': [], 'scale': []}
    for f in frames:
        r = fn((f - 1) / FPS)
        for k, p in (('loc', 'location'), ('rot', 'rotation_euler'), ('scale', 'scale')):
            if k in r:
                v = r[k]
                if not isinstance(v, (tuple, list, Vector)):
                    v = (v, v, v)
                vals[p].append(tuple(v))
    adt = obj.animation_data_create()
    if adt.action is None:
        adt.action = bpy.data.actions.new(obj.name + 'Action')
    act = adt.action
    if adt.action_slot is None:
        slot = act.slots.new(id_type='OBJECT', name=obj.name)
        adt.action_slot = slot
    cb = anim_utils.action_ensure_channelbag_for_slot(act, adt.action_slot)
    for p, rows in vals.items():
        if not rows:
            continue
        for i in range(3):
            fc = cb.fcurves.find(p, index=i)
            if fc is not None:
                cb.fcurves.remove(fc)
            fc = cb.fcurves.new(p, index=i)
            fc.keyframe_points.add(len(rows))
            co = []
            for f, row in zip(frames, rows):
                co += [f, row[i]]
            fc.keyframe_points.foreach_set('co', co)
            fc.keyframe_points.foreach_set('interpolation', [1] * len(rows))  # LINEAR
            fc.update()


def pop(obj, t, dur=0.35, size=1.0, out=None, out_dur=0.25, spin=0.0):
    """Grow from nothing with a little overshoot at time t; shrink away at out."""
    s = size
    key(obj, max(0, t - 1 / FPS), scale=0.0001)
    key(obj, t, scale=0.0001)
    key(obj, t + dur * 0.6, scale=s * 1.18)
    key(obj, t + dur, scale=s)
    if spin:
        r = obj.rotation_euler.copy()
        key(obj, t, rot=(r.x, r.y, r.z - spin))
        key(obj, t + dur, rot=(r.x, r.y, r.z))
    if out is not None:
        key(obj, out, scale=s)
        key(obj, out + out_dur * 0.4, scale=s * 1.12)
        key(obj, out + out_dur, scale=0.0001)


def appear(obj, t, size=1.0):
    """Hidden until t, then just there."""
    key(obj, max(0, t - 1 / FPS), scale=0.0001)
    key(obj, t, scale=size)
    set_interp(obj, 'CONSTANT', 'scale')


def drive(obj, path, index, expr):
    """A driver with a simple expression in 'frame', e.g. 'sin(frame*0.2)*0.3'.
    Simple expressions run without Python, so they work in background renders."""
    d = obj.driver_add(path, index)
    d.driver.type = 'SCRIPTED'
    d.driver.expression = expr
    for m_ in list(d.modifiers):
        d.modifiers.remove(m_)
    return d


def wobble(obj, amount=0.08, speed=0.25, axis=1, phase=0.0, path='rotation_euler', base=0.0):
    return drive(obj, path, axis, '%f+%f*sin(frame*%f+%f)' % (base, amount, speed, phase))


def bob(obj, amount=0.1, speed=0.3, phase=0.0, base=None):
    b = obj.location.z if base is None else base
    return drive(obj, 'location', 2, '%f+%f*abs(sin(frame*%f+%f))' % (b, amount, speed, phase))


def spin(obj, speed=0.05, axis=2, base=0.0):
    return drive(obj, 'rotation_euler', axis, '%f+frame*%f' % (base, speed))


# ---------------------------------------------------------------- world, lights, camera

class Ctx:
    cam = None
    target = None
    hud = None
    spec = None
    voice = []      # (time, text)
    pops = []       # times of caption pops (sound)
    sounds = []     # (time, name): extra effects, see sound()
    sfx = []        # (time, synth, kwargs): hooklib's sound effects
    breaks = []     # (t0, t1): hooklib.hush, the music stops


def look_rot(frm, to):
    d = Vector(to) - Vector(frm)
    return d.to_track_quat('-Z', 'Y').to_euler()


def sky(top='#7cc8ff', bottom='#e8f6ff', ambient=None, strength=1.0):
    """Gradient sky the camera sees. ambient sets the colour that lights the scene
    (default: a mix of the two)."""
    w = bpy.context.scene.world
    nt = w.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputWorld')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.45
    ramp.color_ramp.elements[0].color = rgb(bottom)
    ramp.color_ramp.elements[1].position = 0.8
    ramp.color_ramp.elements[1].color = rgb(top)
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = -1
    mr.inputs['From Max'].default_value = 1
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
    nt.links.new(mr.outputs['Result'], ramp.inputs[0])
    bg_cam = nt.nodes.new('ShaderNodeBackground')
    nt.links.new(ramp.outputs[0], bg_cam.inputs[0])
    bg_amb = nt.nodes.new('ShaderNodeBackground')
    bg_amb.inputs[0].default_value = rgb(ambient or mix_hex(top, bottom, 0.5))
    bg_amb.inputs[1].default_value = strength
    lp = nt.nodes.new('ShaderNodeLightPath')
    mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(lp.outputs['Is Camera Ray'], mx.inputs[0])
    nt.links.new(bg_amb.outputs[0], mx.inputs[1])
    nt.links.new(bg_cam.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs[0])


def sun(rot=(0.75, 0.15, 0.6), energy=3.5, color='#fff6e8', soft=0.08):
    l = bpy.data.lights.new('Sun', 'SUN')
    l.energy = energy
    l.color = rgb(color)[:3]
    l.angle = soft
    o = bpy.data.objects.new('Sun', l)
    o.rotation_euler = rot
    return link(o)


def lamp(loc, energy=200, color='#ffffff', radius=0.3, kind='POINT'):
    l = bpy.data.lights.new('Lamp', kind)
    l.energy = energy
    l.color = rgb(color)[:3]
    l.shadow_soft_size = radius
    o = bpy.data.objects.new('Lamp', l)
    o.location = loc
    return link(o)


def cam_at(loc, target, t=None, lens=None):
    """Put the camera at loc looking at target (key it if t is given)."""
    Ctx.cam.location = loc
    Ctx.target.location = target
    if t is not None:
        Ctx.cam.keyframe_insert('location', frame=F(t))
        Ctx.target.keyframe_insert('location', frame=F(t))


def cam_path(points):
    """points: [(t, cam_loc, target_loc), ...]. Smooth moves between them."""
    for t, loc, tgt in points:
        cam_at(loc, tgt, t)


def cam_follow(fn, t0=0.0, t1=SCENE_END):
    """fn(t) -> (cam_loc, target_loc), baked every frame."""
    bake(Ctx.cam, lambda t: {'loc': fn(t)[0]}, t0, t1)
    bake(Ctx.target, lambda t: {'loc': fn(t)[1]}, t0, t1)


def billboard(obj, target=None):
    """Keep a flat card (picture, drawing) turned towards the camera."""
    c = obj.constraints.new('TRACK_TO')
    c.target = target or Ctx.cam
    c.track_axis = 'TRACK_Z'
    c.up_axis = 'UP_Y'
    return c


def path_dir(fn, t, dt=0.02):
    """Heading (radians about z) of a moving point fn(t) -> (x, y, z)."""
    a = fn(t - dt)
    b = fn(t + dt)
    return math.atan2(b[1] - a[1], b[0] - a[0])


# ---------------------------------------------------------------- HUD captions

def hud_obj(o):
    """Make an object part of the HUD (no shadows, no reflections)."""
    o.visible_shadow = False
    try:
        o.visible_glossy = False
    except Exception:
        pass
    for c in o.children:
        hud_obj(c)
    return o


def pill(w, h, loc, m, parent=None, depth=0.1, r=None):
    """A flat rounded rectangle (in XY, facing +Z), like a button or label."""
    r = min(h / 2, w / 2) if r is None else r
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(7):
            a = math.radians(a0 + 90 * i / 6)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    n = len(pts)
    verts = [(x, y, depth / 2) for x, y in pts] + [(x, y, -depth / 2) for x, y in pts]
    faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i)[::-1] for i in range(n)]
    return mesh_from(verts, faces, loc, m, parent=parent, name='Pill')


def caption(body, t0, t1, y=-3.05, size=1.2, color='#ffffff', plate=None, spoken=None, x=0.0):
    """A big sticker caption on screen from t0 to t1. Screen units: 16 wide, 9
    tall, (0, 0) in the middle. spoken is what the narrator says."""
    plate = plate or Ctx.spec.get('tint', '#7b5cff')
    root = empty((x, y, 0), Ctx.hud, name='Caption')
    t = text(body, size, (0, 0, 0.3), toon(color, 0.6), Ctx.spec.get('caption_font', 'chewy'), extrude=0.12,
             rot=(0, 0, 0), parent=root, outline=INK, outline_w=0.07, max_w=14.0)
    w = local_width(t) + size * 1.1
    h = size * 1.35
    pill(w, h, (0, 0.02, 0), toon(plate, 0.75), root, 0.1)
    pill(w + 0.2, h + 0.2, (0.08, -0.12, -0.08), toon(INK, 1.0), root, 0.08)
    hud_obj(root)
    pop(root, t0, 0.3, 1.0, out=t1 - 0.25, out_dur=0.25)
    tilt = random.uniform(-0.06, 0.06)
    key(root, t0, rot=(0, 0, tilt - 0.25))
    key(root, t0 + 0.3, rot=(0, 0, tilt))
    Ctx.pops.append(t0)
    if spoken:
        Ctx.voice.append((t0 + 0.12, spoken))
    return root


# ---------------------------------------------------------------- tapping hand

def tap_hand(parent=None, size=1.0, rot=(0, 0, 0)):
    """A white cartoon hand pointing up-left with its index finger, outlined in
    ink, for showing where to tap. Its fingertip is at the origin; with no
    rotation it lies in the XY plane facing +Z (the HUD). Returns the root."""
    root = empty((0, 0, 0), parent, rot, name='TapHand')
    k = 0.9 * size
    skin = toon('#ffffff', 0.8)
    ink = toon(INK, 1.0)
    body = empty((0, 0, 0), root, rot=(0, 0, 0.5), name='HandBody')
    # finger, palm, thumb and three folded fingers; the tip at (0, 0)
    parts = [(cyl, dict(r=0.16 * k, depth=0.9 * k, loc=(0, -0.45 * k, 0))),
             (sphere, dict(r=0.16 * k, loc=(0, -0.02 * k, 0))),
             (sphere, dict(r=1, loc=(0.12 * k, -1.15 * k, 0), scale=(0.5 * k, 0.48 * k, 0.16 * k))),
             (sphere, dict(r=1, loc=(-0.42 * k, -1.05 * k, 0), scale=(0.15 * k, 0.32 * k, 0.15 * k)))]
    for i in range(3):
        parts.append((sphere, dict(r=1, loc=((0.3 + 0.18 * i) * k, (-0.78 - 0.02 * i) * k, 0), scale=(0.13 * k, 0.2 * k, 0.15 * k))))
    for fn, kw in parts:
        o = fn(m=skin, parent=body, **kw)
        if fn is cyl:
            o.rotation_euler = (math.pi / 2, 0, 0)
    # the ink outline: the same shapes, a bit fatter, behind
    for fn, kw in parts:
        kw = dict(kw)
        kw['loc'] = (kw['loc'][0], kw['loc'][1], -0.06 * k)
        if 'scale' in kw:
            sx, sy, sz = kw['scale']
            kw['scale'] = (sx + 0.06 * k, sy + 0.06 * k, sz)
        elif fn is cyl:
            kw['r'] = kw['r'] + 0.06 * k
            kw['depth'] = kw['depth'] + 0.06 * k
        else:
            kw['r'] = kw['r'] + 0.06 * k
        o = fn(m=ink, parent=body, **kw)
        if fn is cyl:
            o.rotation_euler = (math.pi / 2, 0, 0)
    # a ring that ripples out from the fingertip on each tap
    ring = torus(0.35 * k, 0.06 * k, (0, 0, -0.05 * k), toon('#ffffff', 0.9), (0, 0, 0), root)
    root['ring'] = ring.name
    root['body'] = body.name
    hud_obj(root)
    for o in root.children_recursive:
        o.visible_shadow = False
    return root


def tap_path(hand, points, taps=()):
    """Move a tap_hand: points [(t, (x, y, z)), ...] in its parent's space,
    gliding between them; at each time in taps it presses down and a ring
    ripples out. Hidden before the first point."""
    t_first = points[0][0]
    key(hand, max(0, t_first - 1 / FPS), scale=0.0001)
    key(hand, t_first, loc=points[0][1], scale=1.0)
    for t, p in points[1:]:
        key(hand, t, loc=p)
    ring = bpy.data.objects[hand['ring']]
    key(ring, 0, scale=0.0001)
    body = bpy.data.objects[hand['body']]
    for tt in taps:
        key(body, tt - 0.12, scale=1.0)
        key(body, tt, scale=0.82)
        key(body, tt + 0.16, scale=1.0)
        key(ring, tt - 0.01, scale=0.0001)
        key(ring, tt, scale=0.4)
        key(ring, tt + 0.3, scale=1.6)
        key(ring, tt + 0.31, scale=0.0001)
    set_interp(ring, 'LINEAR', 'scale')


# ---------------------------------------------------------------- end card

END_AT = Vector((10000, 0, 0))


def end_card(spec, t0=SCENE_END):
    """Sunburst, icon, title and the line to play it. Its own camera, far away."""
    root = empty(END_AT, name='EndCard')
    cam = bpy.data.objects.new('EndCam', bpy.data.cameras.new('EndCam'))
    cam.data.lens = LENS
    cam.data.clip_start = 0.05
    link(cam)
    d = 16 * LENS / 36.0
    cam.location = END_AT + Vector((0, -d, 0))
    cam.rotation_euler = (math.pi / 2, 0, 0)
    mk = bpy.context.scene.timeline_markers.new('end', frame=F(t0))
    mk.camera = cam
    mk0 = bpy.context.scene.timeline_markers.new('start', frame=1)
    mk0.camera = Ctx.cam

    tint = spec.get('tint', '#7b5cff')
    tint2 = spec.get('tint2', mix_hex(tint, '#ffffff', 0.35))
    # sunburst behind everything
    rays = 18
    verts = [(0, 0, 0)]
    faces_a, faces_b = [], []
    R = 25
    for i in range(rays * 2):
        a0 = 2 * math.pi * i / (rays * 2)
        a1 = 2 * math.pi * (i + 1) / (rays * 2)
        verts += [(R * math.cos(a0), 0, R * math.sin(a0)), (R * math.cos(a1), 0, R * math.sin(a1))]
        f = (0, len(verts) - 2, len(verts) - 1)
        (faces_a if i % 2 == 0 else faces_b).append(f)
    me = bpy.data.meshes.new('burst')
    me.from_pydata(verts, [], faces_a + faces_b)
    me.materials.append(glow(tint, 1.0))
    me.materials.append(glow(tint2, 1.0))
    for i, p in enumerate(me.polygons):
        p.material_index = 0 if i < len(faces_a) else 1
    burst = bpy.data.objects.new('Burst', me)
    burst.location = (0, 6, 0)
    link(burst, root)
    drive(burst, 'rotation_euler', 1, 'frame*0.006')

    has_icon = os.path.exists(os.path.join(ICONS, spec.get('icon', '') + '.png')) if spec.get('icon') else False
    has_prop = has_icon or bool(spec.get('end_prop'))
    title_y = -1.15 if has_prop else 0.6
    if has_icon:
        ic = icon(spec['icon'], 3.3, (0, 0, 1.75), parent=root)
        pop(ic, t0 + 0.15, 0.4, 1.0, spin=0.6)
        wobble(ic, 0.05, 0.12, axis=1)
    else:
        prop = spec.get('end_prop')
        if prop:
            # end_prop(parent) builds a ~3 unit tall model centred on (0, 0, 1.75)
            # of the end card (facing -Y) and returns its root empty
            p = prop(root)
            pop(p, t0 + 0.15, 0.4, 1.0)
            spin(p, 0.02, axis=2)
    tt = text(spec['title'], 1.55 if has_prop else 2.0, (0, -0.4, title_y), toon('#ffffff', 0.62),
              spec.get('font', 'chewy'), extrude=0.16, parent=root, outline=INK, outline_w=0.075, max_w=14.5)
    k = tt.scale.x
    pop(tt, t0 + 0.45, 0.4, k)
    sub = text('Play free in Greta\'s Space!', 0.62, (0, -0.4, title_y - 1.45), toon('#fff6a8', 0.6), 'chewy',
               extrude=0.1, parent=root, outline=INK, outline_w=0.08)
    pop(sub, t0 + 1.0, 0.35)
    url = text('dtalic2.github.io/gretas-space', 0.36, (0, -0.4, title_y - 2.35), toon('#ffffff', 0.7), 'chewy',
               extrude=0.06, parent=root, outline=INK, outline_w=0.09)
    pop(url, t0 + 1.35, 0.3)
    if spec.get('play_now'):
        # a big PLAY NOW button that a hand comes and taps
        bx, bz = 5.3, -2.45
        btn = empty((bx, -0.7, bz), root, rot=(math.pi / 2, 0, 0), name='PlayNow')
        inner = empty((0, 0, 0), btn, name='PlayNowPulse')
        label = text('PLAY NOW', 0.55, (0, 0, 0.12), toon('#ffffff', 0.6), 'chewy', extrude=0.1, rot=(0, 0, 0),
                     parent=inner, outline=INK, outline_w=0.07)
        bw = local_width(label) + 0.9
        pill(bw, 1.0, (0, 0, 0), toon('#2fb344', 0.75), inner, 0.16)
        pill(bw + 0.18, 1.18, (0.06, -0.1, -0.1), toon(INK, 1.0), inner, 0.1)
        pop(btn, t0 + 1.6, 0.35, 1.0)
        drive(inner, 'scale', 0, '1+0.05*sin(frame*0.35)')
        drive(inner, 'scale', 1, '1+0.05*sin(frame*0.35)')
        hand = tap_hand(root, rot=(math.pi / 2, 0, 0))
        taps = [t0 + 2.6, t0 + 3.6]
        tip = (bx + 0.95, -1.4, bz - 0.2)
        tap_path(hand, [(t0 + 2.0, (bx + 3.2, -1.4, bz - 2.6)), (t0 + 2.45, tip)] +
                 [(tt, tip) for tt in taps] + [(SECONDS, (tip[0] + 0.15, -1.4, tip[2] - 0.1))], taps)
        for tt in taps:
            sound(tt, 'tap')
    # sparkles
    rnd = random.Random(7)
    for i in range(9):
        a = rnd.uniform(0, 2 * math.pi)
        r = rnd.uniform(5.2, 7.2)
        st = star_mesh(loc=(r * math.cos(a), -0.2, r * math.sin(a) * 0.55), m=toon('#fff1a8', 0.7), parent=root,
                       scale=rnd.uniform(0.22, 0.42))
        pop(st, t0 + 0.3 + i * 0.12, 0.3, st.scale.x)
        spin(st, rnd.uniform(-0.06, 0.06), axis=1)
    for o in root.children_recursive:
        o.visible_shadow = False
    Ctx.pops += [t0 + 0.45, t0 + 1.0]
    Ctx.voice.append((t0 + 0.35, spec.get('end_voice', 'Play %s, free, in Greta\'s Space!' % spec['title'])))
    return root


# ---------------------------------------------------------------- audio

SR = 44100
NOTE_NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def _osc(kind, f, n, phase=0.0):
    t = np.arange(n) / SR
    if kind == 'sine':
        return np.sin(2 * np.pi * f * t + phase)
    if kind == 'square':
        w = np.zeros(n)
        for k in (1, 3, 5, 7, 9):
            if f * k < SR / 2.5:
                w += np.sin(2 * np.pi * f * k * t) / k
        return w * 0.9
    if kind == 'tri':
        w = np.zeros(n)
        for i, k in enumerate((1, 3, 5, 7)):
            w += ((-1) ** i) * np.sin(2 * np.pi * f * k * t) / (k * k)
        return w * 0.8
    if kind == 'saw':
        w = np.zeros(n)
        for k in range(1, 8):
            if f * k < SR / 2.5:
                w += np.sin(2 * np.pi * f * k * t) / k
        return w * 0.6
    if kind == 'bell':
        return np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 6)
    raise ValueError(kind)


def _env(n, attack=0.005, decay=0.25, release=0.02):
    t = np.arange(n) / SR
    e = np.exp(-t / max(decay, 1e-3))
    a = int(attack * SR)
    if a > 0:
        e[:a] *= np.linspace(0, 1, a)
    r = int(release * SR)
    if r > 0 and r < n:
        e[-r:] *= np.linspace(1, 0, r)
    return e


def _add(buf, t, sig, pan=0.0):
    i = int(t * SR)
    if i >= buf.shape[1] or i < 0:
        return
    s = sig[: buf.shape[1] - i]
    buf[0, i:i + len(s)] += s * (1 - max(0, pan))
    buf[1, i:i + len(s)] += s * (1 + min(0, pan))


def note(buf, t, midi, dur, kind='square', vol=0.2, decay=None, attack=0.005, pan=0.0):
    n = int(dur * SR)
    sig = _osc(kind, hz(midi), n) * _env(n, attack, decay or dur * 0.6, 0.02) * vol
    _add(buf, t, sig, pan)


def kick(buf, t, vol=0.9):
    n = int(0.25 * SR)
    tt = np.arange(n) / SR
    f = 45 + 110 * np.exp(-tt * 25)
    ph = 2 * np.pi * np.cumsum(f) / SR
    _add(buf, t, np.sin(ph) * np.exp(-tt * 12) * vol)


def snare(buf, t, vol=0.35, rng=None):
    n = int(0.18 * SR)
    tt = np.arange(n) / SR
    noise = (rng or np.random).uniform(-1, 1, n)
    _add(buf, t, (noise * np.exp(-tt * 22) + 0.5 * np.sin(2 * np.pi * 190 * tt) * np.exp(-tt * 30)) * vol)


def hat(buf, t, vol=0.12, rng=None, open_=False):
    n = int((0.12 if open_ else 0.04) * SR)
    tt = np.arange(n) / SR
    noise = (rng or np.random).uniform(-1, 1, n)
    noise = np.diff(noise, prepend=0)
    _add(buf, t, noise * np.exp(-tt * (18 if open_ else 70)) * vol, pan=0.2)


def whoosh(buf, t, dur=0.6, vol=0.25, rng=None):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    noise = (rng or np.random).uniform(-1, 1, n)
    # crude band sweep: mix of smoothed noise getting brighter
    k = np.linspace(40, 2, n).astype(int)
    out = np.convolve(noise, np.ones(8) / 8, mode='same')
    env = np.sin(np.pi * np.linspace(0, 1, n)) ** 2
    _add(buf, t, out * env * vol)


def pop_sfx(buf, t, vol=0.35):
    n = int(0.12 * SR)
    tt = np.arange(n) / SR
    f = 420 + 900 * tt / 0.12
    ph = 2 * np.pi * np.cumsum(f) / SR
    _add(buf, t, np.sin(ph) * np.exp(-tt * 28) * vol)


def crash(buf, t, vol=0.25, rng=None):
    n = int(1.6 * SR)
    tt = np.arange(n) / SR
    noise = (rng or np.random).uniform(-1, 1, n)
    noise = np.diff(noise, prepend=0)
    _add(buf, t, noise * np.exp(-tt * 2.5) * vol)


MAJOR_PROGS = [[0, 7, 9, 5], [0, 5, 7, 5], [0, 9, 5, 7], [0, 5, 9, 7], [0, 4, 5, 7]]
MINOR_PROGS = [[0, 8, 3, 10], [0, 5, 8, 7], [0, 10, 8, 7], [0, 3, 8, 7]]


def music(seconds=SECONDS, bpm=120, root=60, minor=False, seed=0, end_t=SCENE_END, lead='square', swing=0.0,
          drums=True, energy=1.0):
    """A cheerful little tune: bass, chords, a made-up melody and drums. It hits
    a big chord when the end card arrives and rings out."""
    rng = np.random.default_rng(seed)
    buf = np.zeros((2, int(seconds * SR) + SR))
    beat = 60.0 / bpm
    prog = (MINOR_PROGS if minor else MAJOR_PROGS)[seed % (4 if minor else 5)]
    scale = [0, 2, 3, 5, 7, 8, 10] if minor else [0, 2, 4, 5, 7, 9, 11]

    def triad(r):
        deg = r % 12
        if minor:
            third = 4 if deg in (8, 3, 10, 7) else 3
        else:
            third = 3 if deg in (9, 4, 2) else 4
        return [r, r + third, r + 7]

    t = 0.0
    bar = 0
    motif = None
    while t < end_t - beat * 0.5:
        r = root + prog[bar % 4]
        ch = triad(r)
        # bass: eighths
        for i in range(8):
            bt = t + i * beat / 2
            if bt >= end_t:
                break
            m = ch[0] - 24 + (7 if i in (3, 7) else 0) + (12 if i == 6 else 0)
            note(buf, bt, m, beat * 0.45, 'tri', 0.32 * energy, decay=0.18)
        # chord stabs on the off-beats
        for i in (1, 3, 5, 7):
            bt = t + i * beat / 2
            if bt >= end_t:
                break
            for j, m in enumerate(ch):
                note(buf, bt, m, beat * 0.35, 'saw', 0.045, decay=0.1, pan=(j - 1) * 0.3)
        # melody: a motif that repeats with a twist every other bar
        if motif is None or bar % 2 == 0:
            motif = []
            for i in range(8):
                if rng.random() < 0.22 and i not in (0,):
                    motif.append(None)
                else:
                    motif.append(int(rng.integers(0, 7)))
        for i, deg in enumerate(motif):
            bt = t + i * beat / 2 + (swing * beat / 2 if i % 2 else 0)
            if deg is None or bt >= end_t:
                continue
            octave = 12 if deg < 3 else 0
            m = root + scale[deg] + octave
            # pull towards chord tones on strong beats
            if i % 2 == 0:
                m = min(ch, key=lambda c: abs((c + 12) - m)) + 12
            note(buf, bt, m, beat * 0.42, lead, 0.11 * energy, decay=0.16, pan=0.15)
        if drums:
            for b_ in range(4):
                bt = t + b_ * beat
                if bt >= end_t:
                    break
                if b_ in (0, 2):
                    kick(buf, bt)
                else:
                    snare(buf, bt, rng=rng)
                hat(buf, bt, rng=rng)
                hat(buf, bt + beat / 2, rng=rng, vol=0.08)
            if bar % 4 == 3:
                kick(buf, t + 3.5 * beat, 0.7)
        t += 4 * beat
        bar += 1
    # ta-da on the end card
    whoosh(buf, end_t - 0.55, 0.6, 0.18, rng)
    for j, m in enumerate([root - 12, root, root + (3 if minor else 4), root + 7, root + 12]):
        note(buf, end_t, m, 3.5, 'saw', 0.07, decay=1.2, attack=0.01, pan=(j - 2) * 0.2)
        note(buf, end_t, m + 12, 2.5, 'bell', 0.05, decay=0.9)
    kick(buf, end_t)
    crash(buf, end_t, 0.22, rng)
    # sparkly arpeggio under the title
    arp = [root + 12, root + 16 - (1 if minor else 0), root + 19, root + 24]
    for i in range(8):
        note(buf, end_t + 1.0 + i * 0.12, arp[i % 4] + (12 if i >= 4 else 0), 0.3, 'bell', 0.05, decay=0.3)
    return buf


def sound(t, name):
    """Queue an extra sound effect at time t: tap, coin, ding, whoosh, dig,
    uhoh, sparkle, boom."""
    Ctx.sounds.append((t, name))


def _sound(buf, t, name, rng):
    if name == 'tap':
        pop_sfx(buf, t, 0.22)
        note(buf, t, 96, 0.06, 'sine', 0.12, decay=0.03)
    elif name == 'coin':
        note(buf, t, 88, 0.09, 'square', 0.07, decay=0.06)
        note(buf, t + 0.07, 95, 0.35, 'square', 0.07, decay=0.2)
    elif name == 'ding':
        note(buf, t, 84, 0.8, 'bell', 0.12, decay=0.5)
        note(buf, t, 91, 0.8, 'bell', 0.06, decay=0.5)
    elif name == 'whoosh':
        whoosh(buf, t, 0.45, 0.3, rng)
    elif name == 'dig':
        n = int(0.16 * SR)
        tt = np.arange(n) / SR
        noise = rng.uniform(-1, 1, n)
        noise = np.convolve(noise, np.ones(6) / 6, mode='same')
        _add(buf, t, noise * np.exp(-tt * 20) * 0.5)
        kick(buf, t, 0.35)
    elif name == 'uhoh':
        note(buf, t, 67, 0.22, 'square', 0.1, decay=0.2)
        note(buf, t + 0.24, 62, 0.5, 'square', 0.1, decay=0.4)
    elif name == 'sparkle':
        for i, m in enumerate([84, 88, 91, 96, 100]):
            note(buf, t + i * 0.05, m, 0.3, 'bell', 0.045, decay=0.2)
    elif name == 'boom':
        kick(buf, t, 1.0)
        crash(buf, t, 0.2, rng)
    else:
        raise ValueError(name)


def tts(textline, path, voice='Karen', rate=180):
    if not os.path.exists(path):
        subprocess.run(['say', '-v', voice, '-r', str(rate), '-o', path, '--data-format=LEI16@44100', textline], check=True)
    with wave.open(path, 'rb') as w:
        n = w.getnframes()
        data = np.frombuffer(w.readframes(n), dtype='<i2').astype(np.float32) / 32768.0
        if w.getnchannels() == 2:
            data = data.reshape(-1, 2).mean(axis=1)
    return data


def soundtrack(spec, path):
    """Music + caption pops + narrator, with the music ducked under the voice."""
    mspec = dict(seconds=SECONDS, end_t=SCENE_END)
    mspec.update(spec.get('music', {}))
    mus = music(**mspec)
    n = mus.shape[1]
    cut = spec.get('music_cut')
    if cut:
        # the music stops dead for the cliffhanger, then comes back
        g = np.ones(n)
        a, b = int(cut[0] * SR), int(cut[1] * SR)
        f = int(0.04 * SR)
        g[a:b] = 0
        g[a - f:a] = np.linspace(1, 0, f)
        g[b:b + f] = np.linspace(0, 1, f)
        mus = mus * g[None, :]
    if Ctx.breaks:
        # hooklib.hush: held breaths, the music stops and comes back
        gate = np.ones(n)
        for a, b in Ctx.breaks:
            gate[int(a * SR):int(b * SR)] = 0.0
        k = int(0.03 * SR)
        gate = np.convolve(gate, np.ones(k) / k, mode='same')
        mus = mus * gate[None, :]
    fx = np.zeros_like(mus)
    for t in Ctx.pops:
        pop_sfx(fx, t)
    srng = np.random.default_rng(3)
    for t, name in Ctx.sounds:
        _sound(fx, t, name, srng)
    hrng = np.random.default_rng(11)
    for t, synth, kw in sorted(Ctx.sfx, key=lambda e: e[0]):
        synth(fx, t, rng=hrng, **kw)
    vo = np.zeros(n)
    duck = np.ones(n)
    vdir = os.path.join(BUILD, 'voice')
    os.makedirs(vdir, exist_ok=True)
    for t, line in Ctx.voice:
        safe = ''.join(c if c.isalnum() else '_' for c in line)[:60]
        v = tts(line, os.path.join(vdir, '%s_%s.wav' % (spec['id'], safe)), spec.get('voice', 'Karen'), spec.get('rate', 180))
        i = int(t * SR)
        e = min(n, i + len(v))
        vo[i:e] += v[: e - i] * 1.15
        a = max(0, i - int(0.08 * SR))
        b = min(n, e + int(0.15 * SR))
        duck[a:b] = np.minimum(duck[a:b], 0.42)
    # smooth the ducking
    k = int(0.08 * SR)
    duck = np.convolve(duck, np.ones(k) / k, mode='same')
    mix = mus * duck * 0.8 + fx + vo[None, :]
    # fade the very end
    end = int(SECONDS * SR)
    mix = mix[:, :end]
    f = int(0.6 * SR)
    mix[:, -f:] *= np.linspace(1, 0, f)
    if Ctx.sfx:
        # hooklib's booms: a soft limiter, so one big hit doesn't make everything else quiet
        mix = 0.97 * np.tanh(mix / 0.97)
    peak = np.abs(mix).max()
    if peak > 0.98:
        mix *= 0.98 / peak
    data = (mix.T * 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())
    return path


# ---------------------------------------------------------------- scene + render

def setup_scene():
    sc = bpy.context.scene
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    sc.render.engine = 'BLENDER_EEVEE'
    sc.eevee.taa_render_samples = 16
    sc.eevee.use_raytracing = False
    sc.eevee.shadow_resolution_scale = 1.0
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    sc.render.resolution_x = W
    sc.render.resolution_y = H
    sc.render.resolution_percentage = 100
    sc.render.fps = FPS
    sc.frame_start = 1
    sc.frame_end = F(SECONDS) - 1
    sc.render.film_transparent = False
    try:
        sc.render.compositor_device = 'GPU'
    except Exception:
        pass
    if sc.world is None:
        sc.world = bpy.data.worlds.new('World')
    sc.world.use_nodes = True
    sky()
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam'))
    cam.data.lens = LENS
    cam.data.clip_start = 0.05
    cam.data.clip_end = 2000
    link(cam)
    sc.camera = cam
    tgt = empty((0, 0, 0), name='CamTarget')
    c = cam.constraints.new('TRACK_TO')
    c.target = tgt
    c.track_axis = 'TRACK_NEGATIVE_Z'
    c.up_axis = 'UP_Y'
    cam.location = (0, -10, 4)
    Ctx.cam, Ctx.target = cam, tgt
    # HUD: a sheet 16 x 9 units, just in front of the lens
    s = (HUD_DIST * 36.0 / LENS) / 16.0
    Ctx.hud = empty((0, 0, -HUD_DIST), cam, scale=s, name='HUD')
    Ctx.voice = []
    Ctx.pops = []
    Ctx.sounds = []
    Ctx.sfx = []
    Ctx.breaks = []
    for h_ in [h_ for h_ in bpy.app.handlers.frame_change_pre if getattr(h_, 'ad_counter', False)]:
        bpy.app.handlers.frame_change_pre.remove(h_)   # hooklib counters from an earlier build
    # bloom
    ng = bpy.data.node_groups.new('Comp', 'CompositorNodeTree')
    sc.compositing_node_group = ng
    rl = ng.nodes.new('CompositorNodeRLayers')
    gl = ng.nodes.new('CompositorNodeGlare')
    gl.inputs['Type'].default_value = 'Bloom'
    bl = Ctx.spec.get('bloom', {}) if Ctx.spec else {}
    gl.inputs['Threshold'].default_value = bl.get('threshold', 1.05)
    gl.inputs['Strength'].default_value = bl.get('strength', 0.45)
    gl.inputs['Size'].default_value = bl.get('size', 0.6)
    go = ng.nodes.new('NodeGroupOutput')
    ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    ng.links.new(rl.outputs['Image'], gl.inputs['Image'])
    ng.links.new(gl.outputs['Image'], go.inputs[0])
    return sc


def build(game_id):
    global SECONDS, SCENE_END
    spec = REGISTRY[game_id]
    Ctx.spec = spec
    SECONDS = spec.get('seconds', _STANDARD[0])
    SCENE_END = spec.get('scene_end', _STANDARD[1])
    random.seed(hash(game_id) & 0xffff)
    sc = setup_scene()
    spec['build']()
    caps = spec.get('captions', [])
    times = spec.get('caption_times') or [(0.45, 3.4), (3.5, 6.45), (6.55, SCENE_END - 0.05)][:len(caps)]
    for (body, spoken), (t0, t1) in zip(caps, times):
        caption(body, t0, t1, spoken=spoken)
    (spec.get('end_card') or end_card)(spec, SCENE_END)
    return sc


def render(game_id, out_dir, mode='video', frames=None, samples=None):
    sc = build(game_id)
    spec = REGISTRY[game_id]
    os.makedirs(out_dir, exist_ok=True)
    if samples:
        sc.eevee.taa_render_samples = samples
    if mode == 'stills':
        sc.render.image_settings.media_type = 'IMAGE'
        sc.render.image_settings.file_format = 'PNG'
        for t in frames or [1.0, 4.0, 7.5, 12.5]:
            sc.frame_set(F(t))
            sc.render.filepath = os.path.join(out_dir, '%s_%05.2f.png' % (game_id, t))
            bpy.ops.render.render(write_still=True)
        return
    # sound
    wav = os.path.join(BUILD, 'audio', game_id + '.wav')
    os.makedirs(os.path.dirname(wav), exist_ok=True)
    soundtrack(spec, wav)
    se = sc.sequence_editor_create()
    se.strips.new_sound('track', wav, 1, 1)
    # poster first (a still), then the video
    sc.render.image_settings.media_type = 'IMAGE'
    sc.render.image_settings.file_format = 'JPEG'
    sc.render.image_settings.quality = 82
    sc.render.image_settings.color_mode = 'RGB'
    sc.frame_set(F(spec.get('poster', 2.0)))
    sc.render.filepath = os.path.join(out_dir, game_id + '.jpg')
    bpy.ops.render.render(write_still=True)
    im = sc.render.image_settings
    im.media_type = 'VIDEO'
    im.file_format = 'FFMPEG'
    ff = sc.render.ffmpeg
    ff.format = 'MPEG4'
    ff.codec = 'H264'
    ff.constant_rate_factor = 'LOW'
    ff.ffmpeg_preset = 'GOOD'
    ff.gopsize = 48
    ff.audio_codec = 'AAC'
    ff.audio_bitrate = 128
    ff.audio_mixrate = 44100
    ff.audio_channels = 'STEREO'
    sc.render.filepath = os.path.join(out_dir, game_id + '.mp4')
    sc.render.use_file_extension = False
    bpy.ops.render.render(animation=True)
