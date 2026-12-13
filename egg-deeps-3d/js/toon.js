// The look of the game: cel shading in three bands, dark ink outlines round
// every character, and soft additive glows for anything that gives off light.
// Also the shared geometry, and a merge that bakes colours into vertices so a
// whole realm's scenery draws in a handful of calls.

import * as THREE from '../vendor/three.module.js';

// ── Cel shading ────────────────────────────────────────────────────────────

let gradient = null;
export function gradientMap() {
  if (gradient) return gradient;
  const data = new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 235, 235, 235, 255, 255, 255, 255, 255]);
  gradient = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  gradient.minFilter = THREE.NearestFilter;
  gradient.magFilter = THREE.NearestFilter;
  gradient.generateMipmaps = false;
  gradient.needsUpdate = true;
  return gradient;
}

const toonCache = new Map();
export function toon(color, opts = {}) {
  const key = `${color}|${opts.emissive || ''}|${opts.ei || 0}|${opts.opacity || 1}|${opts.flat ? 1 : 0}|${opts.side || 0}`;
  let m = toonCache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, gradientMap: gradientMap() });
    if (opts.emissive) { m.emissive = new THREE.Color(opts.emissive); m.emissiveIntensity = opts.ei ?? 0.6; }
    if (opts.opacity && opts.opacity < 1) { m.transparent = true; m.opacity = opts.opacity; m.depthWrite = false; }
    if (opts.side) m.side = opts.side;
    toonCache.set(key, m);
  }
  return m;
}

// Unlit: reads as glowing, and stays bright in the darkest realms.
const glowCache = new Map();
export function glow(color, opacity = 1) {
  const key = `${color}|${opacity}`;
  let m = glowCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color });
    if (opacity < 1) { m.transparent = true; m.opacity = opacity; m.depthWrite = false; }
    glowCache.set(key, m);
  }
  return m;
}

export const vertexToon = () => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradientMap() });
// Flat look comes from the merged geometry itself: non-indexed triangles with
// face normals (MeshToonMaterial has no flatShading switch in r160).
export const vertexToonFlat = () => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradientMap() });
export const vertexGlow = () => new THREE.MeshBasicMaterial({ vertexColors: true });

// ── Ink outlines ───────────────────────────────────────────────────────────
// The back faces of each mesh, pushed out along their normals in world units
// and drawn flat dark. Works on any mesh, follows every animation, and keeps
// the same thickness however a part is scaled.

const outlineCache = new Map();
export function outlineMaterial(thick = 0.03, color = '#1c1426') {
  const key = `${thick}|${color}`;
  let m = outlineCache.get(key);
  if (m) return m;
  m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      { thick: { value: thick }, ink: { value: new THREE.Color(color) } },
    ]),
    vertexShader: /* glsl */`
      uniform float thick;
      #include <common>
      #include <fog_pars_vertex>
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec3 wn = normalize(mat3(modelMatrix) * normal);
        wp.xyz += wn * thick;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 ink;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        gl_FragColor = vec4(ink, 1.0);
        #include <fog_fragment>
      }`,
    side: THREE.BackSide,
    fog: true,
  });
  outlineCache.set(key, m);
  return m;
}

// Give every mesh under root an outline twin. Skips glows, sprites and
// anything marked userData.noOutline.
export function outline(root, thick = 0.03, color) {
  const mat = outlineMaterial(thick, color);
  const meshes = [];
  root.traverse((o) => {
    if (!o.isMesh || o.userData.noOutline || o.userData.isOutline) return;
    if (o.material && (o.material.isMeshBasicMaterial || o.material.transparent)) return;
    meshes.push(o);
  });
  for (const o of meshes) {
    const ol = new THREE.Mesh(o.geometry, mat);
    ol.userData.isOutline = true;
    ol.castShadow = false;
    ol.receiveShadow = false;
    ol.raycast = () => {};
    o.add(ol);
  }
  return root;
}

// ── Shared geometry ────────────────────────────────────────────────────────

const geoCache = new Map();
function cached(key, make) {
  let g = geoCache.get(key);
  if (!g) { g = make(); geoCache.set(key, g); }
  return g;
}
export const G = {
  sphere: (w = 24, h = 16) => cached(`s${w}${h}`, () => new THREE.SphereGeometry(1, w, h)),
  hemi: () => cached('hemi', () => new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2)),
  cone: (s = 16) => cached(`c${s}`, () => new THREE.ConeGeometry(1, 1, s).translate(0, 0.5, 0)),
  cyl: (s = 16) => cached(`y${s}`, () => new THREE.CylinderGeometry(1, 1, 1, s).translate(0, 0.5, 0)),
  taper: (top = 0.6, s = 12) => cached(`t${top}${s}`, () => new THREE.CylinderGeometry(top, 1, 1, s).translate(0, 0.5, 0)),
  box: () => cached('box', () => new THREE.BoxGeometry(1, 1, 1)),
  rbox: () => cached('rbox', () => roundedBox(1, 1, 1, 0.18, 3)),
  torus: (arc = Math.PI * 2, tube = 0.25) => cached(`o${arc.toFixed(2)}${tube}`, () => new THREE.TorusGeometry(1, tube, 10, 28, arc)),
  oct: () => cached('oct', () => new THREE.OctahedronGeometry(1, 0)),
  ico: (d = 0) => cached(`i${d}`, () => new THREE.IcosahedronGeometry(1, d)),
  dodec: () => cached('dod', () => new THREE.DodecahedronGeometry(1, 0)),
  capsule: () => cached('cap', () => new THREE.CapsuleGeometry(0.5, 1, 6, 14)),
  // A crystal: a hexagonal prism with a pointed top.
  crystal: () => cached('crys', () => {
    const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(0.5, 0.08), new THREE.Vector2(0.5, 0.72), new THREE.Vector2(0, 1)];
    const g = new THREE.LatheGeometry(pts, 6);
    return g.toNonIndexed();
  }),
  star: () => cached('star', () => {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.42 : 1;
      const a = Math.PI / 2 + (i * Math.PI) / 5;
      if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r); else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 2 }).translate(0, 0, -0.15);
  }),
};

function roundedBox(w, h, d, r, seg) {
  const shape = new THREE.Shape();
  const x = -w / 2 + r, y = -h / 2 + r, ww = w - 2 * r, hh = h - 2 * r;
  shape.moveTo(x, y - r);
  shape.lineTo(x + ww, y - r);
  shape.quadraticCurveTo(x + ww + r, y - r, x + ww + r, y);
  shape.lineTo(x + ww + r, y + hh);
  shape.quadraticCurveTo(x + ww + r, y + hh + r, x + ww, y + hh + r);
  shape.lineTo(x, y + hh + r);
  shape.quadraticCurveTo(x - r, y + hh + r, x - r, y + hh);
  shape.lineTo(x - r, y);
  shape.quadraticCurveTo(x - r, y - r, x, y - r);
  const g = new THREE.ExtrudeGeometry(shape, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: seg, curveSegments: seg });
  g.translate(0, 0, -(d - 2 * r) / 2);
  g.computeVertexNormals();
  return g;
}

// A mesh, added to parent, placed and scaled. The workhorse of every model.
export function part(parent, geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  parent.add(m);
  return m;
}

// ── Baked scenery ──────────────────────────────────────────────────────────
// A Baker collects coloured, transformed copies of geometry and spits out one
// merged mesh per material kind: lit toon, flat-shaded toon (rock), and glow.

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

export class Baker {
  constructor() {
    this.lists = { toon: [], flat: [], glow: [] };
  }

  // kind: 'toon' | 'flat' | 'glow'. jitter varies the colour per vertex a touch.
  add(geo, color, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, kind = 'toon', jitter = 0) {
    _e.set(rx, ry, rz);
    _q.setFromEuler(_e);
    _m.compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz));
    this.addMatrix(geo, color, _m, kind, jitter);
  }

  addMatrix(geo, color, matrix, kind = 'toon', jitter = 0) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(matrix);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    _c.set(color);
    if (jitter) {
      for (let i = 0; i < n; i += 3) {
        const j = 1 + (Math.random() - 0.5) * jitter;
        for (let k = 0; k < 3 && i + k < n; k++) {
          col[(i + k) * 3] = _c.r * j; col[(i + k) * 3 + 1] = _c.g * j; col[(i + k) * 3 + 2] = _c.b * j;
        }
      }
    } else {
      for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // Only position, normal and colour survive the merge.
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(name)) g.deleteAttribute(name);
    this.lists[kind].push(g);
  }

  // A pre-coloured geometry (it already has a colour attribute).
  addColored(g, kind = 'toon') {
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(name)) g.deleteAttribute(name);
    this.lists[kind].push(g.index ? g.toNonIndexed() : g);
  }

  build(group, { shadows = true } = {}) {
    const mats = { toon: vertexToon(), flat: vertexToonFlat(), glow: vertexGlow() };
    const out = [];
    for (const kind of Object.keys(this.lists)) {
      const list = this.lists[kind];
      if (!list.length) continue;
      const merged = mergeList(list, kind === 'flat');
      const mesh = new THREE.Mesh(merged, mats[kind]);
      mesh.castShadow = shadows && kind !== 'glow';
      mesh.receiveShadow = kind !== 'glow';
      mesh.userData.kind = kind;
      group.add(mesh);
      out.push(mesh);
    }
    this.lists = { toon: [], flat: [], glow: [] };
    return out;
  }
}

function mergeList(list, flat) {
  let total = 0;
  for (const g of list) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const col = new Float32Array(total * 3);
  let off = 0;
  for (const g of list) {
    if (flat || !g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, off * 3);
    nor.set(g.attributes.normal.array, off * 3);
    col.set(g.attributes.color.array, off * 3);
    off += g.attributes.position.count;
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  return geo;
}

// ── Glow points ────────────────────────────────────────────────────────────
// Soft round glows drawn as one Points object: lanterns, crystal light,
// mushroom caps. Each point has its own colour, size and twinkle phase.

let glowTex = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  grd.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

export const glowUniforms = { time: { value: 0 }, pixel: { value: 1 } };

export function glowPointsMaterial({ additive = true } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: glowTexture() }, time: glowUniforms.time, pixel: glowUniforms.pixel },
    vertexShader: /* glsl */`
      attribute float size;
      attribute float phase;
      attribute vec3 color;
      uniform float time;
      uniform float pixel;
      varying vec3 vColor;
      varying float vA;
      void main() {
        vColor = color;
        float tw = 0.75 + 0.25 * sin(time * 2.2 + phase * 6.2831);
        vA = tw;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * pixel * tw * (300.0 / max(1.0, -mv.z));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D map;
      varying vec3 vColor;
      varying float vA;
      void main() {
        vec4 t = texture2D(map, gl_PointCoord);
        gl_FragColor = vec4(vColor * t.rgb, t.a * vA);
      }`,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

export class GlowSet {
  constructor() { this.p = []; this.c = []; this.s = []; this.ph = []; }
  add(x, y, z, color, size) {
    _c.set(color);
    this.p.push(x, y, z);
    this.c.push(_c.r, _c.g, _c.b);
    this.s.push(size);
    this.ph.push(Math.random());
  }
  build(group) {
    if (!this.p.length) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    geo.setAttribute('size', new THREE.Float32BufferAttribute(this.s, 1));
    geo.setAttribute('phase', new THREE.Float32BufferAttribute(this.ph, 1));
    const pts = new THREE.Points(geo, glowPointsMaterial());
    pts.frustumCulled = false;
    pts.renderOrder = 5;
    group.add(pts);
    return pts;
  }
}

// One glowing sprite, for things that move (eggs, gems, the lift).
export function glowSprite(color, size = 1, opacity = 1) {
  const m = new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  s.renderOrder = 6;
  return s;
}

// Text drawn onto a canvas, for signs.
export function textTexture(lines, { w = 512, h = 256, bg = '#fff4dc', fg = '#3a2616', border = '#7a4a2a', size = 70, radius = 36 } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = border;
  roundRect(g, 0, 0, w, h, radius); g.fill();
  g.fillStyle = bg;
  roundRect(g, 12, 12, w - 24, h - 24, radius - 10); g.fill();
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach((ln, i) => {
    const s = i === 0 ? size : size * 0.6;
    g.font = `800 ${s}px system-ui, -apple-system, "Segoe UI", "Apple Color Emoji", sans-serif`;
    g.fillText(ln, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 0.95);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export function dampAngle(a, b, k, dt) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * (1 - Math.exp(-k * dt));
}
