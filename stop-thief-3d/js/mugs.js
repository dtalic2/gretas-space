// ---------- Wanted-poster photographs ----------
// Each crook is posed in front of a height chart and photographed once at start-up. The
// officers ('cop:' and a name) have theirs taken when they are needed.

import * as THREE from 'three';
import { makeCrook, makeCop, CROOKS } from './characters.js';
import { uber } from './materials.js';
import { Kit } from './kit.js';
import { setBendOrigin } from './bend.js';

const W = 300,
  H = 300;
export async function takeMugshots(renderer, post, env, gear, onStep = async () => {}, who = [...Object.keys(CROOKS), 'cop:bobby']) {
  const scene = new THREE.Scene();
  scene.environment = env;
  setBendOrigin(0);
  const k = new Kit();
  k.box(8, 6, 0.1, { c: 0xcfd9e6, r: 0.9, pos: [0, 1.5, -0.75] });
  for (let i = 0; i < 9; i++) k.box(8, i % 2 ? 0.012 : 0.028, 0.02, { c: 0x6a7c96, r: 0.9, pos: [0, 0.55 + i * 0.16, -0.69] });
  const back = new THREE.Mesh(k.build(), uber({ noweather: true }));
  back.receiveShadow = true;
  back.frustumCulled = false;
  scene.add(back);
  const key = new THREE.DirectionalLight(0xfff0dc, 3.4);
  key.position.set(1.8, 3.4, 4);
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0xa8c8ff, 1.5);
  fill.position.set(-3, 1.5, 2);
  scene.add(fill, new THREE.HemisphereLight(0xffffff, 0xb0a090, 1.0));
  const cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 50);
  const rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
  const g = post.g,
    keep = {};
  for (const [n, v] of Object.entries({ expo: 1, sat: 1.12, con: 0.22, bloomK: 0.12, vig: 0.12, speed: 0, fade: 1 })) {
    keep[n] = g[n].value;
    g[n].value = v;
  }
  const lift = g.lift.value.clone(),
    gain = g.gain.value.clone();
  g.lift.value.set(0);
  g.gain.value.set(0xffffff);
  post.size(W, H);
  const px = new Uint8Array(W * H * 4),
    cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c2 = cv.getContext('2d');
  const out = {};
  for (const id of who) {
    const cop = id.startsWith('cop:'),
      t = cop ? makeCop(gear, id.slice(4)) : makeCrook(id, true);
    scene.add(t.root);
    t.idle();
    t.snap();
    t.time = 0;
    t.blink = 9;
    t.update(0.001);
    t.eyes.scale.y = 1;
    t.mouth('smile');
    t.root.rotation.y = cop ? 0.1 : 0.26;
    if (t.cuffs) t.cuffs.visible = false;
    t.root.updateMatrixWorld(true);
    const y = 1.4 * (t.o.size || 1) + (t.legLen - 0.56);
    cam.position.set(0, y + 0.1, 3.95);
    cam.lookAt(0, y + 0.03, 0);
    cam.updateMatrixWorld();
    post.render(scene, cam, new THREE.Vector3(0, 1, 0), rt);
    renderer.readRenderTargetPixels(rt, 0, 0, W, H, px);
    const im = c2.createImageData(W, H);
    for (let y2 = 0; y2 < H; y2++) im.data.set(px.subarray((H - 1 - y2) * W * 4, (H - y2) * W * 4), y2 * W * 4);
    for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
    c2.putImageData(im, 0, 0);
    out[id] = cv.toDataURL('image/jpeg', 0.9);
    scene.remove(t.root);
    t.root.traverse(o => o.geometry?.dispose());
    await onStep();
  }
  rt.dispose();
  renderer.setRenderTarget(null);
  for (const n in keep) g[n].value = keep[n];
  g.lift.value.copy(lift);
  g.gain.value.copy(gain);
  return out;
}
