// ---------- The valley the township sits in ----------
//
// Everything outside the build grid: the headland, the water it stands over, the
// hills, the woods, the road and the windmill on the ridge.
//
// The build plot itself is dead flat and stays that way — placement maths gets
// horrible the moment the ground has an opinion — so `land()` is clamped to zero
// inside the plot and only starts sculpting once you are past the fence.
import * as THREE from 'three';
import { CELL, GRID, HALF } from './econ.js';

export const PLOT = (GRID * CELL) / 2;          // half-width of the buildable square
const EDGE = PLOT + 1.5;                        // where the ground is allowed to move
const SEA_Y = -3.2;

const smooth = (a, b, x) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Deterministic RNG — the valley must look identical on every load. */
function rng(seed){
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (x, z) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Cheap value noise — smooth enough for hills, and it never needs to tile. */
function noise(x, z){
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

/** Ground height anywhere in the valley. Zero over the whole build plot. */
export function land(x, z){
  const d = Math.max(Math.abs(x), Math.abs(z));
  const out = smooth(EDGE, EDGE + 26, d);
  const hills = noise(x * 0.021, z * 0.021) * 9 + noise(x * 0.055, z * 0.055) * 2.6;
  const ridge = smooth(70, 130, Math.hypot(x, z)) * 22;
  // The land falls away to open water on the south-east diagonal.
  const toWater = smooth(40, 96, (x + z) * 0.7071);
  return out * (2 + hills) + ridge - toWater * 22;
}

// ---------------------------------------------------------------- shared props
const lam = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });

const TRUNK = lam(0x6b4a2c);
const LEAF = [lam(0x3f7f3a), lam(0x4d8f42), lam(0x35743a), lam(0x5a9a45)];
const STONE = lam(0x8a8d92);

/** A flat-shaded cone tree. Used by the decor building and by the woods. */
export function makeTree(scale = 1, seed = 0){
  const r = rng(seed * 977 + 13);
  const g = new THREE.Group();
  const h = (1.6 + r() * 0.7) * scale;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.2 * scale, h, 6), TRUNK);
  trunk.position.y = h / 2;
  g.add(trunk);
  const leaf = LEAF[Math.floor(r() * LEAF.length)];
  const tiers = 2 + Math.floor(r() * 2);
  for (let i = 0; i < tiers; i++){
    const rad = (1.15 - i * 0.26) * scale * (0.9 + r() * 0.2);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(rad, 1.5 * scale, 7), leaf);
    cone.position.y = h + i * 0.72 * scale;
    cone.rotation.y = r() * 3;
    g.add(cone);
  }
  g.traverse((m) => { m.castShadow = true; m.receiveShadow = true; });
  return g;
}

export function makeBush(scale = 1, seed = 0){
  const r = rng(seed * 331 + 7);
  const g = new THREE.Group();
  const leaf = LEAF[Math.floor(r() * LEAF.length)];
  for (let i = 0; i < 3; i++){
    const s = (0.4 + r() * 0.35) * scale;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), leaf);
    m.position.set((r() - 0.5) * scale, s * 0.75, (r() - 0.5) * scale);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

export function makeRock(scale = 1, seed = 0){
  const r = rng(seed * 613 + 3);
  const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5 * scale, 0), STONE);
  m.rotation.set(r() * 3, r() * 3, r() * 3);
  m.scale.set(1, 0.7 + r() * 0.4, 1);
  m.position.y = 0.22 * scale;
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------- the world
export class World {
  constructor(scene){
    this.scene = scene;
    this.time = 0;

    scene.add(this.buildTerrain());
    scene.add(this.buildWater());
    this.plot = this.buildPlot();
    scene.add(this.plot);
    this.fence = new THREE.Group();
    scene.add(this.fence);
    scene.add(this.buildScenery());
    this.windmill = this.buildWindmill();
    scene.add(this.windmill);

    this.radius = null;
  }

  // -------------------------------------------------------------- terrain
  buildTerrain(){
    const size = 330, seg = 150;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++){
      const x = pos.getX(i), z = pos.getZ(i);
      const y = land(x, z);
      pos.setY(i, y);

      // Colour by altitude: sand at the waterline, meadow, then bare rock up top.
      if (y < -2.2) c.setHex(0xc9b784);
      else if (y < -0.4) c.setHex(0xd6c692);
      else if (y > 19) c.setHex(0x8f959c);
      else if (y > 11) c.setHex(0x5d8340);
      else c.setHex(0x6aa246);
      // A little mottling so a 150-segment plane doesn't read as a plastic sheet.
      const n = noise(x * 0.3, z * 0.3) * 0.12 - 0.06;
      col[i * 3] = c.r + n; col[i * 3 + 1] = c.g + n * 1.2; col[i * 3 + 2] = c.b + n * 0.6;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    mesh.receiveShadow = true;
    mesh.position.y = -0.02;      // duck under the plot tiles
    return mesh;
  }

  buildWater(){
    const geo = new THREE.PlaneGeometry(420, 420, 48, 48);
    geo.rotateX(-Math.PI / 2);
    this.waterGeo = geo;
    this.waterBase = Float32Array.from(geo.attributes.position.array);
    const mat = new THREE.MeshLambertMaterial({
      color: 0x2f86b8, flatShading: true, transparent: true, opacity: 0.9,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.y = SEA_Y;
    this.water = m;
    return m;
  }

  // -------------------------------------------------------------- build plot
  /**
   * The buildable square, painted once into a canvas: mown checker inside the
   * fence, rough meadow outside it. Repainting on a land unlock is one texture
   * upload, which beats juggling 225 tile meshes.
   */
  buildPlot(){
    const px = 48;
    const c = document.createElement('canvas');
    c.width = c.height = GRID * px;
    this.plotCtx = c.getContext('2d');
    this.plotPx = px;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    this.plotTex = tex;

    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(GRID * CELL, GRID * CELL),
      new THREE.MeshLambertMaterial({ map: tex }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0;
    m.receiveShadow = true;
    return m;
  }

  paintPlot(radius){
    const g = this.plotCtx, px = this.plotPx;
    for (let j = 0; j < GRID; j++){
      for (let i = 0; i < GRID; i++){
        const cx = i - HALF, cz = j - HALF;
        const open = Math.abs(cx) <= radius && Math.abs(cz) <= radius;
        const alt = (i + j) % 2 === 0;
        // Land you own reads as a mown checker. Land you don't is painted the
        // same green as the surrounding meadow, so the plot has no hard edge
        // out in the grass — only the fence tells you where the town stops.
        g.fillStyle = open ? (alt ? '#77b14e' : '#6ba646') : (alt ? '#6aa246' : '#679e44');
        g.fillRect(i * px, j * px, px, px);

        // Tufts. Random but seeded off the cell, so a repaint doesn't reshuffle
        // the grass and make the whole field shimmer.
        const r = rng(i * 73 + j * 131);
        g.fillStyle = open ? 'rgba(255,255,255,.07)' : 'rgba(30,50,20,.14)';
        for (let k = 0; k < (open ? 5 : 9); k++){
          const x = i * px + r() * px, y = j * px + r() * px;
          g.fillRect(x, y, 2 + r() * 3, 1 + r() * 2);
        }
        if (open){
          g.strokeStyle = 'rgba(255,255,255,.10)';
          g.lineWidth = 1;
          g.strokeRect(i * px + 0.5, j * px + 0.5, px - 1, px - 1);
        }
      }
    }
    this.plotTex.needsUpdate = true;
  }

  /**
   * A square fence is the same run of posts and rails four times, so build one
   * side in local space and rotate it into each quarter. The north side leaves a
   * gap for the gate onto the lane.
   */
  buildFence(radius){
    this.fence.clear();
    const post = lam(0x8a6a42);
    const rail = lam(0x9c7c50);
    const edge = (radius + 0.5) * CELL;
    const bays = radius * 2 + 1;
    const gate = [Math.floor(bays / 2)];        // bay index left open
    const postGeo = new THREE.BoxGeometry(0.17, 1.05, 0.17);
    const railGeo = new THREE.BoxGeometry(CELL, 0.1, 0.09);

    for (let s = 0; s < 4; s++){
      const side = new THREE.Group();
      const open = s === 2;                     // the side facing the lane
      for (let i = 0; i <= bays; i++){
        const x = -edge + i * CELL;
        if (!(open && gate.includes(i) )){
          const p = new THREE.Mesh(postGeo, post);
          p.position.set(x, 0.52, 0);
          p.castShadow = true;
          side.add(p);
        }
        if (i < bays && !(open && gate.includes(i))){
          for (const h of [0.74, 0.44]){
            const r = new THREE.Mesh(railGeo, rail);
            r.position.set(x + CELL / 2, h, 0);
            r.castShadow = true;
            side.add(r);
          }
        }
      }
      side.position.z = edge;
      const quarter = new THREE.Group();
      quarter.add(side);
      quarter.rotation.y = (s * Math.PI) / 2;
      this.fence.add(quarter);
    }
  }

  /** Called whenever the town's land unlock changes. */
  setRadius(radius){
    if (radius === this.radius) return;
    this.radius = radius;
    this.paintPlot(radius);
    this.buildFence(radius);
  }

  // -------------------------------------------------------------- scenery
  buildScenery(){
    const g = new THREE.Group();
    const r = rng(20240815);

    // Woods, thickest on the high ground and thinning toward the shore.
    for (let i = 0; i < 420; i++){
      const x = (r() - 0.5) * 300, z = (r() - 0.5) * 300;
      if (Math.max(Math.abs(x), Math.abs(z)) < PLOT + 4) continue;
      const y = land(x, z);
      if (y < 0.6 || y > 20) continue;
      const dense = noise(x * 0.02 + 40, z * 0.02) ;
      if (r() > dense * 1.15) continue;
      const t = makeTree(0.9 + r() * 0.8, i);
      t.position.set(x, y - 0.1, z);
      g.add(t);
    }

    for (let i = 0; i < 130; i++){
      const x = (r() - 0.5) * 280, z = (r() - 0.5) * 280;
      if (Math.max(Math.abs(x), Math.abs(z)) < PLOT + 3) continue;
      const y = land(x, z);
      if (y < -1.4) continue;
      const p = r() < 0.55 ? makeBush(0.8 + r(), i) : makeRock(0.7 + r() * 1.4, i);
      p.position.set(x, y, z);
      g.add(p);
    }

    // The lane past the front gate. It has to ride the terrain — laid flat it
    // vanishes into the first rise and reads as a stray beam of light.
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(300, 4.4, 150, 2),
      new THREE.MeshLambertMaterial({ color: 0xbda476 }),
    );
    road.rotation.x = -Math.PI / 2;
    // The mesh is rotated -90° about X after this, which sends local +Z to world
    // up and local +Y to world -Z. So height goes in Z, and the lane's wander
    // goes in Y with the sign flipped.
    const rpos = road.geometry.attributes.position;
    const zBase = -(PLOT + 6);
    for (let i = 0; i < rpos.count; i++){
      const x = rpos.getX(i);
      const y0 = rpos.getY(i);
      const wander = Math.sin(x * 0.03) * 2.2;
      const wz = zBase - y0 + wander;
      rpos.setY(i, y0 - wander);
      rpos.setZ(i, land(x, wz) + 0.07);
    }
    road.geometry.computeVertexNormals();
    road.position.set(0, 0, zBase);
    road.receiveShadow = true;
    g.add(road);

    return g;
  }

  buildWindmill(){
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.4, 6.5, 10), lam(0xe6dcc4));
    body.position.y = 3.25;
    g.add(body);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.0, 1.8, 10), lam(0x8f4a3a));
    cap.position.y = 7.2;
    g.add(cap);

    const sails = new THREE.Group();
    const spoke = new THREE.BoxGeometry(0.22, 6.4, 0.16);
    const cloth = new THREE.BoxGeometry(0.9, 2.6, 0.08);
    for (let i = 0; i < 4; i++){
      const arm = new THREE.Group();
      const s = new THREE.Mesh(spoke, lam(0x6b4a2c));
      s.position.y = 3.2;
      const c = new THREE.Mesh(cloth, lam(0xf2ead6));
      c.position.set(0.55, 4.4, 0.1);
      arm.add(s, c);
      arm.rotation.z = (i * Math.PI) / 2;
      sails.add(arm);
    }
    sails.position.set(0, 6.2, 2.1);
    g.add(sails);
    this.sails = sails;

    g.traverse((m) => { m.castShadow = true; m.receiveShadow = true; });
    const x = -46, z = -46;
    g.position.set(x, land(x, z) - 0.2, z);
    g.rotation.y = 0.7;
    return g;
  }

  // -------------------------------------------------------------- update
  update(dt){
    this.time += dt;
    this.sails.rotation.z += dt * 0.55;

    // Water: two crossing swells on the shared plane. Cheap, and the flat
    // shading turns the ripple into facets that catch the sun.
    const pos = this.waterGeo.attributes.position;
    const base = this.waterBase;
    for (let i = 0; i < pos.count; i++){
      const x = base[i * 3], z = base[i * 3 + 2];
      pos.setY(i, Math.sin(x * 0.09 + this.time * 0.9) * 0.28 + Math.sin(z * 0.13 - this.time * 0.7) * 0.22);
    }
    pos.needsUpdate = true;
    this.waterGeo.computeVertexNormals();
  }
}
