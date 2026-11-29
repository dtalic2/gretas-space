// ---------- Sky, sun and weather-that-isn't ----------
//
// The clock is cosmetic: nothing in the economy cares what time it is. It exists
// because a township you look at for an hour needs to *change* while you look at
// it — long shadows at breakfast, warm light at six, lit windows after dark.
//
// One value drives all of it: `t`, the fraction of a day. Everything else —
// sun angle, light colour, fog, sky gradient, star opacity — is a lookup into
// KEYS and a lerp, so there is exactly one place to retune the mood.
import * as THREE from 'three';

// Dawn → morning → noon → afternoon → dusk → night, wrapping back to dawn.
//
// Night is deliberately a *blue evening* rather than real darkness. A township
// you cannot read is a township you stop playing, so the moon does far more work
// here than it does in the sky.
const KEYS = [
  { t: 0.00, sky: [0x2a3d68, 0x54608f], sun: 0xd8c4b4, amb: 0x8b9ac6, str: 0.62, fog: 0x5b6690, haze: 0.62 },
  { t: 0.12, sky: [0x4d76b8, 0xf0a86a], sun: 0xffb078, amb: 0x7d8cb0, str: 1.05, fog: 0xd9b295, haze: 0.85 },
  { t: 0.26, sky: [0x4f93d8, 0xbfe0f0], sun: 0xfff3d6, amb: 0x8fb6d8, str: 1.55, fog: 0xc9e2f0, haze: 1.0 },
  { t: 0.50, sky: [0x3e86d6, 0xa9dcf2], sun: 0xffffff, amb: 0x9ec6e4, str: 1.85, fog: 0xbfe0f2, haze: 1.0 },
  { t: 0.72, sky: [0x4a7fc4, 0xf2cf9a], sun: 0xffd9a0, amb: 0x93a6c0, str: 1.35, fog: 0xe3cba8, haze: 0.95 },
  { t: 0.84, sky: [0x3a5686, 0xe8845c], sun: 0xff9a5c, amb: 0x8290b2, str: 0.95, fog: 0xc98f74, haze: 0.78 },
  { t: 0.93, sky: [0x293a63, 0x5d6598], sun: 0xc9d4f2, amb: 0x8b9ac6, str: 0.62, fog: 0x5b6690, haze: 0.62 },
  { t: 1.00, sky: [0x2a3d68, 0x54608f], sun: 0xd8c4b4, amb: 0x8b9ac6, str: 0.62, fog: 0x5b6690, haze: 0.62 },
];

const cA = new THREE.Color(), cB = new THREE.Color();

/** Interpolate the keyframe table at time t (0..1). */
function sample(t){
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].t <= t) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const f = (t - a.t) / (b.t - a.t || 1);
  const mix = (x, y) => cA.setHex(x).lerp(cB.setHex(y), f).getHex();
  return {
    top: mix(a.sky[0], b.sky[0]),
    bottom: mix(a.sky[1], b.sky[1]),
    sun: mix(a.sun, b.sun),
    amb: mix(a.amb, b.amb),
    fog: mix(a.fog, b.fog),
    str: a.str + (b.str - a.str) * f,
    haze: a.haze + (b.haze - a.haze) * f,
  };
}

const SKY_VERT = `
  varying vec3 vDir;
  void main(){
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const SKY_FRAG = `
  uniform vec3 top; uniform vec3 bottom; uniform vec3 sunColor; uniform vec3 sunDir;
  varying vec3 vDir;
  void main(){
    vec3 d = normalize(vDir);
    // Curve the horizon blend so the gradient stacks near the ground the way a
    // real sky does, instead of splitting the dome in half.
    float h = pow(clamp(d.y * 0.5 + 0.5, 0.0, 1.0), 0.62);
    vec3 col = mix(bottom, top, h);
    // A soft bloom around the sun, strongest when it is low.
    float s = max(dot(d, normalize(sunDir)), 0.0);
    col += sunColor * pow(s, 26.0) * 0.9;
    col += sunColor * pow(s, 4.0) * 0.10;
    gl_FragColor = vec4(col, 1.0);
  }`;

export class Sky {
  constructor(scene){
    this.scene = scene;

    // ------------------------------------------------------------ dome
    this.uniforms = {
      top: { value: new THREE.Color(0x3e86d6) },
      bottom: { value: new THREE.Color(0xa9dcf2) },
      sunColor: { value: new THREE.Color(0xffffff) },
      sunDir: { value: new THREE.Vector3(0, 1, 0) },
    };
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(400, 32, 20),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
        side: THREE.BackSide, depthWrite: false, fog: false,
      }),
    );
    this.dome.renderOrder = -1;
    scene.add(this.dome);

    // ------------------------------------------------------------ lights
    this.sun = new THREE.DirectionalLight(0xffffff, 1.8);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const s = this.sun.shadow.camera;
    s.left = -40; s.right = 40; s.top = 40; s.bottom = -40; s.near = 1; s.far = 200;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.02;
    scene.add(this.sun);
    scene.add(this.sun.target);

    this.hemi = new THREE.HemisphereLight(0xbfe0f2, 0x5a7a42, 0.75);
    scene.add(this.hemi);
    this.amb = new THREE.AmbientLight(0x9ec6e4, 0.5);
    scene.add(this.amb);

    // The sun's own disc, so dawn has something to look at.
    this.disc = new THREE.Mesh(
      new THREE.SphereGeometry(9, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff2c8, fog: false }),
    );
    scene.add(this.disc);

    this.moon = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xdfe6f5, fog: false, transparent: true }),
    );
    scene.add(this.moon);

    this.stars = this.makeStars();
    scene.add(this.stars);
    this.clouds = this.makeClouds();
    scene.add(this.clouds);
    this.birds = this.makeBirds();
    scene.add(this.birds);

    this.night = 0;     // 0 day, 1 night — read by the window lights
  }

  // ---------------------------------------------------------------- props
  makeStars(){
    const n = 420;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++){
      // Upper hemisphere only; stars below the horizon are wasted vertices.
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(Math.random() * 0.92 + 0.05);
      const r = 340;
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = r * Math.cos(ph);
      pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xffffff, size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false,
    }));
    m.renderOrder = -1;
    return m;
  }

  makeClouds(){
    const g = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, fog: false });
    const puff = new THREE.SphereGeometry(1, 10, 8);
    for (let i = 0; i < 16; i++){
      const c = new THREE.Group();
      const lumps = 3 + Math.floor(Math.random() * 4);
      for (let j = 0; j < lumps; j++){
        const m = new THREE.Mesh(puff, mat);
        m.position.set((j - lumps / 2) * 5 + Math.random() * 3, Math.random() * 2.4, Math.random() * 5 - 2.5);
        const r = 4 + Math.random() * 4.5;
        m.scale.set(r, r * 0.62, r * 0.9);
        c.add(m);
      }
      const a = Math.random() * Math.PI * 2;
      const d = 60 + Math.random() * 130;
      c.position.set(Math.cos(a) * d, 52 + Math.random() * 34, Math.sin(a) * d);
      c.userData.drift = 0.5 + Math.random() * 0.9;
      g.add(c);
    }
    return g;
  }

  makeBirds(){
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: 0x2a2f3a, side: THREE.DoubleSide, fog: false });
    for (let f = 0; f < 3; f++){
      const flock = new THREE.Group();
      for (let i = 0; i < 5 + Math.floor(Math.random() * 4); i++){
        const shape = new THREE.Shape();
        shape.moveTo(-1, 0); shape.quadraticCurveTo(-0.5, 0.42, 0, 0.05);
        shape.quadraticCurveTo(0.5, 0.42, 1, 0); shape.quadraticCurveTo(0.5, 0.12, 0, -0.1);
        shape.quadraticCurveTo(-0.5, 0.12, -1, 0);
        const b = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat);
        b.rotation.x = -Math.PI / 2;
        b.position.set((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 9);
        b.userData.phase = Math.random() * Math.PI * 2;
        flock.add(b);
      }
      flock.userData = { r: 40 + f * 22, y: 26 + f * 9, sp: 0.055 + Math.random() * 0.04, off: Math.random() * 7 };
      g.add(flock);
    }
    return g;
  }

  // ---------------------------------------------------------------- update
  /**
   * @param {number} t fraction of a day, 0..1
   * @param {number} dt real seconds
   * @param {THREE.Camera} camera the dome and the stars ride along with it
   * @param {THREE.Vector3} focus what the shadow map should be spent on
   */
  update(t, dt, camera, focus){
    const k = sample(t);

    this.uniforms.top.value.setHex(k.top);
    this.uniforms.bottom.value.setHex(k.bottom);
    this.uniforms.sunColor.value.setHex(k.sun);

    // Sun rises in the east at t=0 and sets at t≈0.85, tilted so shadows sweep
    // across the town rather than straight down it.
    const ang = (t - 0.06) * Math.PI * 2 / 0.88;
    const sx = Math.cos(ang), sy = Math.sin(ang);
    const dir = new THREE.Vector3(sx * 0.8, Math.max(sy, -0.35), sx * 0.25 + 0.42).normalize();
    this.uniforms.sunDir.value.copy(dir);

    // Anchor the sun on whatever the camera is looking at, so the shadow map
    // is spent on the town rather than on empty hillside.
    this.sun.position.copy(dir).multiplyScalar(90);
    if (focus){
      this.sun.position.add(focus);
      this.sun.target.position.copy(focus);
      this.sun.target.updateMatrixWorld();
    }
    this.sun.color.setHex(k.sun);
    this.sun.intensity = k.str;
    this.hemi.color.setHex(k.top);
    this.hemi.groundColor.setHex(0x5a7a42);
    this.hemi.intensity = 0.62 + k.str * 0.24;
    this.amb.color.setHex(k.amb);
    this.amb.intensity = 0.62 + k.haze * 0.3;

    if (this.scene.fog){
      this.scene.fog.color.setHex(k.fog);
      this.scene.fog.near = 70;
      this.scene.fog.far = 260;
    }

    this.disc.position.copy(dir).multiplyScalar(300);
    this.disc.material.color.setHex(k.sun);
    this.disc.visible = sy > -0.05;

    this.moon.position.copy(dir).multiplyScalar(-300);
    this.moon.visible = sy < 0.12;
    this.moon.material.opacity = THREE.MathUtils.clamp(-sy * 2.2 + 0.3, 0, 1);

    this.night = THREE.MathUtils.clamp((0.1 - sy) * 3.2, 0, 1);
    this.stars.material.opacity = this.night * 0.95;
    this.stars.rotation.y += dt * 0.004;

    // Keep the dome and everything painted on it centred on the camera, so the
    // player can pan across the valley without ever reaching the edge of the sky.
    if (camera){
      this.dome.position.copy(camera.position);
      this.disc.position.add(camera.position);
      this.moon.position.add(camera.position);
      this.stars.position.copy(camera.position);
    }

    for (const c of this.clouds.children){
      c.position.x += c.userData.drift * dt;
      if (c.position.x > 210) c.position.x = -210;
    }
    this.clouds.visible = this.night < 0.85;

    this.time = (this.time ?? 0) + dt;
    for (const flock of this.birds.children){
      const u = flock.userData;
      const a = this.time * u.sp + u.off;
      flock.position.set(Math.cos(a) * u.r, u.y + Math.sin(a * 2.3) * 2.5, Math.sin(a) * u.r);
      flock.rotation.y = -a + Math.PI / 2;
      for (const b of flock.children){
        b.scale.y = 1 + Math.sin(this.time * 7 + b.userData.phase) * 0.55;
      }
    }
    this.birds.visible = this.night < 0.4;
  }
}
