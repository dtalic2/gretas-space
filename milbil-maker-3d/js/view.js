// ---------- Turning a milbil round ----------

import * as THREE from '../vendor/three.module.js';

const CREASE = Math.cos(38 * Math.PI / 180);

/** A lit mesh for one colour: smooth over the curves, sharp at the corners. */
function coat({ positions: P, indices: I, hex }){
  const faces = I.length / 3, N = new Float32Array(faces * 3), at = Array.from({ length: P.length / 3 }, () => []);
  const key = new Map(), same = new Uint32Array(P.length / 3);
  for (let v = 0; v < same.length; v++){     // corners that share a spot light as one
    const k = `${P[v * 3].toFixed(3)},${P[v * 3 + 1].toFixed(3)},${P[v * 3 + 2].toFixed(3)}`;
    if (!key.has(k)) key.set(k, v);
    same[v] = key.get(k);
  }
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let f = 0; f < faces; f++){
    a.fromArray(P, I[f * 3] * 3); b.fromArray(P, I[f * 3 + 1] * 3).sub(a); c.fromArray(P, I[f * 3 + 2] * 3).sub(a);
    b.cross(c).toArray(N, f * 3);            // longer for a bigger face, so it counts for more
    for (let k = 0; k < 3; k++) at[same[I[f * 3 + k]]].push(f);
  }
  const pos = new Float32Array(faces * 9), nor = new Float32Array(faces * 9);
  for (let f = 0; f < faces; f++){
    a.fromArray(N, f * 3).normalize();
    for (let k = 0; k < 3; k++){
      const v = I[f * 3 + k];
      c.set(0, 0, 0);
      for (const g of at[same[v]]){ b.fromArray(N, g * 3); if (b.dot(a) >= CREASE * b.length()) c.add(b); }
      c.normalize().toArray(nor, (f * 3 + k) * 3);
      for (let i = 0; i < 3; i++) pos[(f * 3 + k) * 3 + i] = P[v * 3 + i];
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: hex, roughness: .62 }));
}

export function stage(canvas){
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 1, 3000), holder = new THREE.Group();
  scene.add(holder, new THREE.HemisphereLight('#ffffff', '#d9cdea', 2));
  const sun = new THREE.DirectionalLight('#ffffff', 2.1); sun.position.set(-60, 120, 130);
  const back = new THREE.DirectionalLight('#dfe8ff', 1); back.position.set(80, 60, -120);
  scene.add(sun, back);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2b2140', transparent: true, opacity: .1 }));
  holder.add(shadow);

  let turn = -.45, tip = .12, auto = !matchMedia('(prefers-reduced-motion: reduce)').matches, held = null, size = [80, 80, 20], shown = [], dirty = true;
  const el = canvas.parentElement;
  el.addEventListener('pointerdown', e => { held = [e.clientX, e.clientY]; auto = false; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => {
    if (!held) return;
    turn += (e.clientX - held[0]) * .011;
    tip = Math.max(-.3, Math.min(1.2, tip + (e.clientY - held[1]) * .007));
    held = [e.clientX, e.clientY]; dirty = true;
  });
  for (const ev of ['pointerup', 'pointercancel']) el.addEventListener(ev, () => { held = null; });
  el.addEventListener('keydown', e => {
    const d = { ArrowLeft: [-.2, 0], ArrowRight: [.2, 0], ArrowUp: [0, -.12], ArrowDown: [0, .12] }[e.key];
    if (!d) return;
    e.preventDefault(); auto = false; turn += d[0]; tip = Math.max(-.3, Math.min(1.2, tip + d[1])); dirty = true;
  });
  new ResizeObserver(() => { dirty = true; }).observe(el);

  let last = 0, clock = 0;
  requestAnimationFrame(function frame(t){
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (t - last) / 1000); last = t;
    if (auto && shown.length){ clock += dt; turn = -.45 + Math.sin(clock * .7) * .75; dirty = true; }
    if (!dirty) return;
    dirty = false;
    const w = el.clientWidth, h = el.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Near enough to fill the stage, far enough to fit whichever way it's turned.
    const half = Math.tan(camera.fov * Math.PI / 360), wide = Math.hypot(size[0], size[2]);
    const far = Math.max(size[1] / half, wide / half / camera.aspect) * .5 * 1.16 + size[2];
    camera.position.set(0, size[1] * .5 + Math.sin(tip) * far, Math.cos(tip) * far);
    camera.lookAt(0, size[1] * .49, 0);
    camera.updateProjectionMatrix();
    holder.rotation.y = turn;
    renderer.render(scene, camera);
  });

  return {
    show(made){
      for (const m of shown){ holder.remove(m); m.geometry.dispose(); m.material.dispose(); }
      size = made.size;
      // It was made lying down, with its feet at y = 0: that's already standing up here.
      shown = made.parts.map(coat);
      for (const m of shown){ m.position.z = -size[2] / 2; holder.add(m); }
      shadow.scale.set(size[0] * .4, 1, size[2] * 1.1);
      shadow.position.y = -.4;
      dirty = true;
    },
  };
}
