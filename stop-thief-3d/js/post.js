// ---------- Picture finishing ----------
// The street is drawn into a high-dynamic-range buffer, then: contact shadows (ambient
// occlusion), bloom, sun shafts, film tone curve, colour grade, speed streaks, vignette.

import * as THREE from 'three';

const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const vs = `varying vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy, 0., 1.); }`;
const pass = (fragmentShader, uniforms, defines = {}) =>
  new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, fog: false });
const V2 = () => ({ value: new THREE.Vector2() }),
  T = () => ({ value: null }),
  F = v => ({ value: v });

export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.q = new THREE.Mesh(tri, null);
    this.q.frustumCulled = false;
    this.qs = new THREE.Scene();
    this.qs.add(this.q);
    this.opts = { msaa: 4, ao: true, shafts: true, bloom: true };
    this.ao = pass(
      `
      uniform sampler2D tD; uniform vec2 px; uniform mat4 iP; uniform mat4 P; uniform float near, far, rad; varying vec2 vUv;
      vec3 vp(vec2 u){ float d = texture2D(tD,u).x; vec4 c = iP*vec4(vec3(u,d)*2.-1.,1.); return c.xyz/c.w; }
      float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      void main(){
        float d0 = texture2D(tD,vUv).x; if(d0>=.99999){ gl_FragColor=vec4(1.); return; }
        vec3 p = vp(vUv); vec3 r=vp(vUv+vec2(px.x,0.))-p, l=p-vp(vUv-vec2(px.x,0.)), t=vp(vUv+vec2(0.,px.y))-p, b=p-vp(vUv-vec2(0.,px.y));
        vec3 dx = abs(r.z)<abs(l.z)?r:l, dy = abs(t.z)<abs(b.z)?t:b; vec3 n = normalize(cross(dx,dy));
        float a0 = ign(gl_FragCoord.xy)*6.2831; float sr = rad*P[1][1]*.5/(-p.z); sr = min(sr,.16); float occ=0.;
        for(int i=0;i<SAMPLES;i++){ float f=(float(i)+.5)/float(SAMPLES); float a=a0+float(i)*2.39996; vec2 o=vec2(cos(a),sin(a))*sqrt(f)*sr; o.x*=P[0][0]/P[1][1];
          vec3 q = vp(vUv+o)-p; float dd=dot(q,q); float v = max(dot(q,n)-.02-.002*(-p.z),0.); occ += v/(dd+.012)*smoothstep(rad*rad,0.,dd)*.9; }
        float ao = clamp(1.-occ*2.1*rad/float(SAMPLES),0.,1.); ao = mix(ao,1.,smoothstep(45.,95.,-p.z)); gl_FragColor=vec4(ao,-p.z/200.,0.,1.); }`,
      { tD: T(), px: V2(), iP: { value: new THREE.Matrix4() }, P: { value: new THREE.Matrix4() }, near: F(0.1), far: F(400), rad: F(0.85) },
      { SAMPLES: 12 },
    );
    this.aoBlur = pass(
      `uniform sampler2D t; uniform vec2 dir; varying vec2 vUv;
      void main(){ vec2 c=texture2D(t,vUv).xy; float s=c.x,w=1.; for(int i=1;i<=3;i++){ for(int k=-1;k<=1;k+=2){ vec2 q=texture2D(t,vUv+dir*float(i*k)).xy; float g=exp(-abs(q.y-c.y)*700.); s+=q.x*g; w+=g; } } gl_FragColor=vec4(s/w,c.y,0.,1.); }`,
      { t: T(), dir: V2() },
    );
    this.down = pass(
      `uniform sampler2D t; uniform vec2 px; uniform float th; varying vec2 vUv;
      vec3 s(vec2 o){ return min(texture2D(t,vUv+o*px).rgb,vec3(24.)); } vec3 k(vec3 c){ return c/(1.+max(c.r,max(c.g,c.b))*KAR); }
      void main(){ vec3 c = k(s(vec2(0.)))*4.+k(s(vec2(-1.,-1.)))*2.+k(s(vec2(1.,-1.)))*2.+k(s(vec2(-1.,1.)))*2.+k(s(vec2(1.,1.)))*2.+k(s(vec2(-2.,0.)))+k(s(vec2(2.,0.)))+k(s(vec2(0.,-2.)))+k(s(vec2(0.,2.))); c/=16.;
        if(th>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(th*.6,th*1.7,l); } gl_FragColor=vec4(c,1.); }`,
      { t: T(), px: V2(), th: F(0) },
      { KAR: '0.12' },
    );
    this.up = pass(
      `uniform sampler2D t; uniform vec2 px; uniform float k; varying vec2 vUv;
      void main(){ vec3 c=texture2D(t,vUv).rgb*4.; c+=(texture2D(t,vUv+vec2(1,0)*px).rgb+texture2D(t,vUv-vec2(1,0)*px).rgb+texture2D(t,vUv+vec2(0,1)*px).rgb+texture2D(t,vUv-vec2(0,1)*px).rgb)*2.;
        c+=texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb; gl_FragColor=vec4(c/16.*k,1.); }`,
      { t: T(), px: V2(), k: F(1) },
    );
    this.up.blending = THREE.AdditiveBlending;
    this.up.transparent = true;
    this.shaftMask = pass(
      `uniform sampler2D t, tD; varying vec2 vUv; void main(){ float d=texture2D(tD,vUv).x; vec3 c=min(texture2D(t,vUv).rgb,vec3(5.)); gl_FragColor=vec4(d>=.99999?c:vec3(0.),1.); }`,
      { t: T(), tD: T() },
    );
    this.shaft = pass(
      `uniform sampler2D t; uniform vec2 sun; uniform float len; varying vec2 vUv; void main(){ vec2 d=(sun-vUv)*len/14.; vec2 u=vUv; vec3 c=vec3(0.); float w=1.,tw=0.; for(int i=0;i<14;i++){ c+=texture2D(t,u).rgb*w; tw+=w; w*=.93; u+=d; } gl_FragColor=vec4(c/tw,1.); }`,
      { t: T(), sun: V2(), len: F(0.4) },
    );
    this.final = pass(
      `
      uniform sampler2D t, tA, tB, tS; uniform vec2 px, sun; uniform float aoK, bloomK, shaftK, expo, sat, con, vig, speed, time, fade, asp; uniform vec3 lift, gain, tint, sirenL, sirenR, shaftC; varying vec2 vUv;
      vec3 aces(vec3 x){ mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777); mat3 b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.); }
      float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      void main(){
        vec2 c=vUv-.5; float r=length(c*vec2(asp,1.))/max(asp,1.)*2.; vec3 col;
        if(speed>.01){ col=vec3(0.); vec2 st=-c*speed*.028*smoothstep(.25,1.1,r); for(int i=0;i<6;i++) col+=texture2D(t,vUv+st*float(i)).rgb; col/=6.; } else col=texture2D(t,vUv).rgb;
        float ao=texture2D(tA,vUv).x; col*=mix(vec3(1.),mix(vec3(.10,.08,.16),vec3(1.),ao),aoK);
        col+=texture2D(tB,vUv).rgb*bloomK; col+=texture2D(tS,vUv).rgb*shaftK*shaftC;
        col*=expo; col=aces(col*gain+lift*.02);
        float l=dot(col,vec3(.2126,.7152,.0722)); col=mix(vec3(l),col,sat); col=mix(col,col*col*(3.-2.*col),con); col+=lift*(1.-l)*.10; col*=tint;
        if(speed>.01){ float a=atan(c.y,c.x*asp); float s=h(vec2(floor(a*46.),floor(time*22.))); float ln=step(.80,s)*smoothstep(.55+.35*h(vec2(floor(a*46.),7.)),1.25,r)*speed; col+=ln*.42; }
        col+=sirenL*smoothstep(.9,.0,vUv.x*1.9)*smoothstep(.2,1.1,r)+sirenR*smoothstep(.9,.0,(1.-vUv.x)*1.9)*smoothstep(.2,1.1,r);
        col*=1.-vig*smoothstep(.55,1.55,r); col*=fade;
        col=mix(col*12.92,1.055*pow(max(col,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,col)); col+=(h(gl_FragCoord.xy+time)-.5)/255.;
        gl_FragColor=vec4(col,1.); }`,
      {
        t: T(),
        tA: T(),
        tB: T(),
        tS: T(),
        px: V2(),
        sun: V2(),
        aoK: F(1),
        bloomK: F(0.6),
        shaftK: F(0),
        expo: F(1),
        sat: F(1.1),
        con: F(0.25),
        vig: F(0.4),
        speed: F(0),
        time: F(0),
        fade: F(1),
        asp: F(1),
        lift: { value: new THREE.Color(0, 0, 0) },
        gain: { value: new THREE.Color(1, 1, 1) },
        tint: { value: new THREE.Color(1, 1, 1) },
        sirenL: { value: new THREE.Color(0, 0, 0) },
        sirenR: { value: new THREE.Color(0, 0, 0) },
        shaftC: { value: new THREE.Color(1, 0.9, 0.7) },
      },
    );
    const d = new Uint8Array([255, 255, 255, 255]);
    this.white = new THREE.DataTexture(d, 1, 1);
    this.white.needsUpdate = true;
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    this.black.needsUpdate = true;
    this.sv = new THREE.Vector3();
  }
  get g() {
    return this.final.uniforms;
  }

  size(w, h) {
    if (this.w === w && this.h === h && this.key === JSON.stringify(this.opts)) return;
    this.w = w;
    this.h = h;
    this.key = JSON.stringify(this.opts);
    for (const t of this.all || []) t.dispose();
    this.depth?.dispose();
    const HF = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const mk = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { ...HF, ...o });
    this.depth = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.main = mk(w, h, { depthBuffer: true, samples: this.opts.msaa, depthTexture: this.depth });
    this.a1 = mk(w / 2, h / 2, { type: THREE.UnsignedByteType });
    this.a2 = mk(w / 2, h / 2, { type: THREE.UnsignedByteType });
    this.mips = [];
    let a = w / 2,
      b = h / 2;
    for (let i = 0; i < 6 && b > 6; i++) {
      this.mips.push(mk(a, b));
      a /= 2;
      b /= 2;
    }
    this.s1 = mk(w / 4, h / 4);
    this.s2 = mk(w / 4, h / 4);
    this.all = [this.main, this.a1, this.a2, ...this.mips, this.s1, this.s2];
  }
  blit(mat, target) {
    this.q.material = mat;
    this.r.setRenderTarget(target);
    this.r.render(this.qs, quadCam);
  }

  render(scene, camera, sunDir, target = null) {
    const r = this.r,
      g = this.g,
      auto = r.autoClear;
    r.setRenderTarget(this.main);
    r.clear();
    r.render(scene, camera);
    r.autoClear = false;
    if (this.opts.ao) {
      const u = this.ao.uniforms;
      u.tD.value = this.depth;
      u.px.value.set(2 / this.w, 2 / this.h);
      u.P.value.copy(camera.projectionMatrix);
      u.iP.value.copy(camera.projectionMatrixInverse);
      this.blit(this.ao, this.a1);
      const b = this.aoBlur.uniforms;
      b.t.value = this.a1.texture;
      b.dir.value.set(2 / this.w, 0);
      this.blit(this.aoBlur, this.a2);
      b.t.value = this.a2.texture;
      b.dir.value.set(0, 2 / this.h);
      this.blit(this.aoBlur, this.a1);
      g.tA.value = this.a1.texture;
    } else g.tA.value = this.white;
    if (this.opts.bloom) {
      let src = this.main;
      const d = this.down.uniforms;
      this.mips.forEach((m, i) => {
        d.t.value = src.texture;
        d.px.value.set(1 / src.width, 1 / src.height);
        d.th.value = i ? 0 : 0.9;
        this.blit(this.down, m);
        src = m;
      });
      const u = this.up.uniforms;
      for (let i = this.mips.length - 1; i > 0; i--) {
        u.t.value = this.mips[i].texture;
        u.px.value.set(1 / this.mips[i].width, 1 / this.mips[i].height);
        u.k.value = 0.82;
        this.blit(this.up, this.mips[i - 1]);
      }
      g.tB.value = this.mips[0].texture;
    } else g.tB.value = this.black;
    this.sv.copy(sunDir).multiplyScalar(100).add(camera.position);
    const facing = sunDir.dot(camera.getWorldDirection(new THREE.Vector3()));
    this.sv.project(camera);
    const sx = this.sv.x * 0.5 + 0.5,
      sy = this.sv.y * 0.5 + 0.5;
    const vis = facing > 0.1 ? THREE.MathUtils.smoothstep(1.4 - Math.max(Math.abs(sx - 0.5), Math.abs(sy - 0.5)), 0, 0.7) : 0;
    if (this.opts.shafts && this.shaftAmt > 0 && vis > 0) {
      this.shaftMask.uniforms.t.value = this.main.texture;
      this.shaftMask.uniforms.tD.value = this.depth;
      this.blit(this.shaftMask, this.s1);
      const s = this.shaft.uniforms;
      s.sun.value.set(sx, sy);
      s.t.value = this.s1.texture;
      s.len.value = 0.75;
      this.blit(this.shaft, this.s2);
      s.t.value = this.s2.texture;
      s.len.value = 0.12;
      this.blit(this.shaft, this.s1);
      g.tS.value = this.s1.texture;
      g.shaftK.value = this.shaftAmt * vis;
    } else {
      g.tS.value = this.black;
      g.shaftK.value = 0;
    }
    g.t.value = this.main.texture;
    g.px.value.set(1 / this.w, 1 / this.h);
    g.asp.value = this.w / this.h;
    this.blit(this.final, target);
    r.autoClear = auto;
  }
}
