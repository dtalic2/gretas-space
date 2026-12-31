// ---------- Sky, sun, skyline and the light they give off ----------

import * as THREE from 'three';
import { bendUniforms, uSunDir, uSunGlow } from './bend.js';
import { fx } from './materials.js';

const skyFrag = /* glsl */ `
  uniform vec3 top, mid, hor, sunCol, cloudLit, cloudDark; uniform vec3 sdir; uniform float cloud, stars, aurora, disc, uTime, glow, city; varying vec3 vD;
  float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+vec2(17.,9.); a*=.5; } return s; }
  void main(){
    vec3 d = normalize(vD); float y = max(d.y, 0.);
    vec3 c = mix( hor, mid, smoothstep(0., .22, y) ); c = mix( c, top, smoothstep(.12, .85, y) );
    float sd = max( dot(d, sdir), 0. );
    c += sunCol * ( pow(sd, 6.)*.16 + pow(sd, 40.)*.35 ) * glow;
    if ( stars > 0. ) { vec2 g = vec2( atan(d.x,d.z)*36., d.y*52. ); vec2 id = floor(g); float r = h(id); vec2 o = fract(g)-.5-vec2(h(id+3.)-.5,h(id+7.)-.5)*.7;
      c += vec3(.9,.95,1.)*smoothstep(.12,.0,length(o))*step(.80,r)*(.4+.6*sin(uTime*2.+r*90.)*.5+.4)*stars*smoothstep(.04,.3,y); }
    if ( aurora > 0. ) { float a = atan(d.x,-d.z); float w = fbm(vec2(a*2.4+uTime*.03, uTime*.05)); float band = smoothstep(.0,.12,y-.16-w*.22)*smoothstep(.62,.2,y-w*.2);
      float ray = .55+.45*n(vec2(a*42.+w*8., uTime*.35)); c += mix(vec3(.1,1.,.55),vec3(.55,.25,1.),smoothstep(.2,.6,y))*band*ray*aurora; }
    if ( cloud > 0. && d.y > .01 ) { vec2 p = d.xz/(d.y+.16)*1.15 + vec2(uTime*.006,0.); float f = fbm(p); float q = fbm(p*1.0+sdir.xz*.22);
      float m = smoothstep(.62-cloud*.30, .92-cloud*.22, f+.12)*smoothstep(.01,.16,d.y); float lit = clamp( (f-q)*3.4+.55, 0., 1. );
      vec3 cc = mix(cloudDark, cloudLit, lit) + sunCol*pow(sd,10.)*.5*glow; c = mix(c, cc, m*.92); }
    c += sunCol * smoothstep(.99925,.99965,sd)*disc;
    c = mix( c, hor*.9, smoothstep(.0,-.12,d.y) ) + city*vec3(.55,.2,.6)*pow(1.-y,14.);
    gl_FragColor = vec4( c, 1. );
  }`;

/** The far scenery is unlit, so paint a little sunlight and shade into its colours. */
function shadeFar(g, sun, k) {
  const n = g.attributes.normal,
    c = g.attributes.color;
  for (let i = 0; i < n.count; i++) {
    const f = 1 - k + k * 1.5 * Math.max(0, 0.35 + 0.65 * (n.getX(i) * sun.x + n.getY(i) * sun.y * 0.6 + n.getZ(i) * sun.z));
    c.setXYZ(i, c.getX(i) * f, c.getY(i) * f, c.getZ(i) * f);
  }
  return g;
}

export class Sky {
  constructor(renderer, scene) {
    this.renderer = renderer;
    this.scene = scene;
    this.uni = {
      top: { value: new THREE.Color() },
      mid: { value: new THREE.Color() },
      hor: { value: new THREE.Color() },
      sunCol: { value: new THREE.Color() },
      cloudLit: { value: new THREE.Color() },
      cloudDark: { value: new THREE.Color() },
      sdir: { value: new THREE.Vector3() },
      cloud: { value: 0 },
      stars: { value: 0 },
      aurora: { value: 0 },
      disc: { value: 1 },
      glow: { value: 1 },
      city: { value: 0 },
      uTime: fx.uTime,
    };
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false,
      uniforms: this.uni,
      vertexShader: `varying vec3 vD; void main(){ vD = (modelMatrix*vec4(position,0.)).xyz; vec4 p = projectionMatrix*viewMatrix*vec4(vD+cameraPosition,1.); gl_Position = p.xyww; }`,
      fragmentShader: skyFrag,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), this.mat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    scene.add(this.dome);

    // separate little scene used to bake the sky into reflections
    this.envScene = new THREE.Scene();
    this.envDome = new THREE.Mesh(
      new THREE.SphereGeometry(50, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        fog: false,
        uniforms: this.uni,
        vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: skyFrag,
      }),
    );
    this.envFloor = new THREE.Mesh(new THREE.CircleGeometry(48, 24), new THREE.MeshBasicMaterial({ color: 0x808080 }));
    this.envFloor.material.defines = { NO_BEND: 1 };
    this.envFloor.rotation.x = -Math.PI / 2;
    this.envFloor.position.y = -3;
    this.envScene.add(this.envDome, this.envFloor);
    this.pmrem = new THREE.PMREMGenerator(renderer);

    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.045;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 0.5);
    scene.add(this.sun, this.sun.target, this.hemi);
    this.dir = new THREE.Vector3();
    this.skyline = null;
    this.skyMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    this.skyMat.defines = { NO_BEND: 1 };
    this.setShadowSize(2048);
  }
  setShadowSize(n) {
    const s = this.sun.shadow;
    if (s.mapSize.x === n) return;
    s.mapSize.set(n, n);
    if (s.map) {
      s.map.dispose();
      s.map = null;
    }
  }

  apply(t) {
    const u = this.uni,
      k = t.sky;
    u.top.value.set(k.top);
    u.mid.value.set(k.mid);
    u.hor.value.set(k.hor);
    u.sunCol.value.set(k.sun);
    u.cloudLit.value.set(k.cloudLit || 0xffffff);
    u.cloudDark.value.set(k.cloudDark || 0x9fb4cc);
    u.cloud.value = k.cloud || 0;
    u.stars.value = k.stars || 0;
    u.aurora.value = k.aurora || 0;
    u.glow.value = k.glow ?? 1;
    u.city.value = k.city || 0;
    this.dir.set(...t.sunDir).normalize();
    u.sdir.value.copy(this.dir);
    this.disc = k.disc ?? 12;
    this.sun.color.set(t.sun);
    this.sun.intensity = t.sunI;
    this.hemi.color.set(t.hemi[0]);
    this.hemi.groundColor.set(t.hemi[1]);
    this.hemi.intensity = t.hemi[2];
    uSunGlow.set([...new THREE.Color(t.fogSun).toArray(), t.fogSunK ?? 0.7]);
    if (!this.scene.fog) this.scene.fog = new THREE.Fog(0xffffff, 1, 2);
    this.scene.fog.color.set(t.fog[0]);
    this.scene.fog.near = t.fog[1];
    this.scene.fog.far = t.fog[2];
    // bake reflections
    u.disc.value = 0;
    this.envFloor.material.color.set(t.bounce);
    const rt = this.pmrem.fromScene(this.envScene, 0.02, 0.1, 100);
    if (this.envRT) this.envRT.dispose();
    this.envRT = rt;
    this.scene.environment = rt.texture;
    u.disc.value = this.disc;
    if (this.skyline) {
      this.scene.remove(this.skyline);
      this.skyline.geometry.dispose();
    }
    this.skyline = new THREE.Mesh(shadeFar(t.skyline(), this.dir, t.dusk > 0.7 ? 0.12 : 0.3), this.skyMat);
    this.skyline.frustumCulled = false;
    this.skyline.renderOrder = -9;
    this.scene.add(this.skyline);
  }

  /** head = road heading, so the sun and skyline swing round as the street turns. */
  update(camPos, head, focus) {
    const r = head * 0.9;
    this.dome.rotation.y = -r;
    this.skyline.rotation.y = -r;
    this.skyline.position.set(camPos.x * 0.9, camPos.y * 0.4 - 2, camPos.z);
    const d = this.sdNow || (this.sdNow = new THREE.Vector3());
    d.copy(this.dir).applyAxisAngle(UP, -r);
    uSunDir.set([d.x, d.y, d.z, 0]);
    this.uni.sdir.value.copy(this.dir).applyAxisAngle(UP, 0);
    const S = this.shadowR || 34,
      cam = this.sun.shadow.camera;
    if (cam.right !== S) {
      cam.left = -S;
      cam.right = S;
      cam.top = S;
      cam.bottom = -S;
      cam.near = 1;
      cam.far = 190;
      cam.updateProjectionMatrix();
    }
    // snap to whole shadow pixels so edges don't shimmer
    const step = ((2 * S) / this.sun.shadow.mapSize.x) * 4;
    const fx_ = Math.round(focus.x / step) * step,
      fz = Math.round((focus.z - S * 0.62) / step) * step;
    this.sun.target.position.set(fx_, 0, fz);
    this.sun.position.copy(this.dir).multiplyScalar(90).add(this.sun.target.position);
    this.sun.target.updateMatrixWorld();
    this.sun.updateMatrixWorld();
  }
}
const UP = new THREE.Vector3(0, 1, 0);
