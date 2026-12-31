// ---------- Materials ----------
// `uber` is a physically based material that reads everything it needs from the vertices
// (see kit.js) and one texture array (see textures.js). The world, the road, the props and
// the characters all use a version of it.

import * as THREE from 'three';
import { layerTexture } from './textures.js';
import { bendUniforms } from './bend.js';

// Shared dials, changed per place and per frame.
export const fx = {
  uSnow:  { value:0 },                       // snow lying on anything that faces up
  uWet:   { value:0 },                       // rain-darkened, shiny upward surfaces
  uGlow:  { value:1 },                       // how strongly painted lights shine
  uTime:  { value:0 },
  uRefl:  { value:null },                    // mirrored picture of the street, for wet roads
  uReflOn:{ value:0 },
  uRes:   { value:new THREE.Vector2(1, 1) },
  uRim:   { value:new THREE.Color(0xffffff) },
  uRimK:  { value:0.22 },
  uFill:  { value:0.1 },                     // keeps people and props readable in dark places
  uSiren: { value:new THREE.Color(0, 0, 0) },  // police lights sweeping over the street
};

export function uber(o = {}){
  const m = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:1, metalness:1, side:o.side ?? THREE.FrontSide });
  if (o.transparent){ m.transparent = true; m.opacity = o.opacity ?? 0.5; m.depthWrite = false; }
  m.envMapIntensity = o.env ?? 1;
  m.defines = { ...m.defines, ...(o.hero && { HERO:1 }), ...(o.ground && { GROUND:1 }), ...(o.noweather && { NOWEATHER:1 }), ...(o.sway && { SWAY:1 }) };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, fx, { uLayers:{ value:layerTexture() } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aMat; varying vec4 vMat; varying vec2 vTu; varying vec3 vWP; uniform float uTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vMat = aMat; vTu = uv;
        #ifdef SWAY
          { float sw = uv.y; vec3 w0 = (modelMatrix*vec4(position,1.)).xyz;
            transformed.z += sin(uTime*2.6 + w0.x*0.9 + w0.z*.3)*0.10*sw + sin(uTime*4.1+w0.x*2.)*0.03*sw; }
        #endif`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vWP = flatWorld.xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        precision highp sampler2DArray;
        uniform sampler2DArray uLayers; uniform float uSnow, uWet, uGlow, uTime, uReflOn, uRimK, uFill; uniform sampler2D uRefl; uniform vec2 uRes; uniform vec3 uRim, uSiren;
        varying vec4 vMat; varying vec2 vTu; varying vec3 vWP;
        float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
        float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
        float puddle = 0.; float snowAmt = 0.; float upness = 0.;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 tx = texture( uLayers, vec3( vTu, floor(vMat.w+.5) ) );
        diffuseColor.rgb *= tx.b*2.;
        #ifndef HERO
          diffuseColor.rgb *= mix( .62, 1., smoothstep( -.05, 1.1, vWP.y ) );          // soft dirt towards the ground
          diffuseColor.rgb *= .93 + .14*vn( vWP.xz*.35 + vWP.y*.3 );
        #endif`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = clamp( vMat.x * tx.a*2., .05, 1. );`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = vMat.y;`)
      .replace('#include <normal_fragment_maps>', `
        vec3 geoN = normal; vec3 upV = normalize( ( viewMatrix*vec4(0.,1.,0.,0.) ).xyz ); upness = dot( normal, upV );
        if ( vMat.w > .5 ) {
          vec3 q0 = dFdx( -vViewPosition ), q1 = dFdy( -vViewPosition ); vec2 st0 = dFdx( vTu ), st1 = dFdy( vTu );
          vec3 q1p = cross( q1, normal ), q0p = cross( normal, q0 );
          vec3 T = q1p*st0.x + q0p*st1.x, B = q1p*st0.y + q0p*st1.y; float det = max( dot(T,T), dot(B,B) ); float sc = det == 0. ? 0. : inversesqrt( det );
          vec2 nn = tx.rg*2.-1.; nn *= smoothstep( 90., 20., length(vViewPosition) );
          normal = normalize( T*nn.x*sc + B*nn.y*sc + normal*sqrt( max( .05, 1.-dot(nn,nn) ) ) );
        }
        #ifndef NOWEATHER
        if ( uSnow > 0. ) {
          snowAmt = smoothstep( .45, .72, upness + ( vn( vWP.xz*2.3+vWP.y )-.5 )*.35 ) * uSnow;
          #ifdef GROUND
            float path = smoothstep( 5.2, 2.2, abs(vWP.x) ); snowAmt *= mix( 1., .42 + .5*vn( vWP.xz*vec2(1.3,.22) ), path );
          #endif
          vec3 sn = vec3(.86,.92,1.);
          diffuseColor.rgb = mix( diffuseColor.rgb, sn, snowAmt ); roughnessFactor = mix( roughnessFactor, .62, snowAmt ); metalnessFactor *= 1.-snowAmt;
          normal = normalize( mix( normal, geoN, snowAmt*.8 ) );
          float gl = h21( floor( vWP.xz*42. ) + floor( vWP.y*42. ) ); roughnessFactor = mix( roughnessFactor, .12, snowAmt*step( .985, gl ) );
        }
        if ( uWet > 0. ) {
          float up = smoothstep( .3, .9, upness )*uWet;
          diffuseColor.rgb *= mix( 1., .55, up );
          #ifdef GROUND
            float pn = vn( vWP.xz*vec2(.55,.28) ) * .7 + vn( vWP.xz*1.7 )*.3; puddle = smoothstep( .46, .62, pn )*up;
            float rp = sin( length( fract(vWP.xz*1.3)-.5 )*34. - uTime*9. + h21( floor(vWP.xz*1.3) )*40. )*smoothstep( .5, .1, length( fract(vWP.xz*1.3)-.5 ) );
            normal = normalize( mix( normal, geoN + ( viewMatrix*vec4( rp*.035, 0., rp*.035, 0. ) ).xyz, puddle ) );
          #endif
          roughnessFactor = mix( roughnessFactor, mix( .3, .04, puddle ), up );
        }
        #endif`)
      .replace('#include <emissivemap_fragment>', `
        totalEmissiveRadiance += vColor.rgb * vMat.z * uGlow;
        #ifdef HERO
          { float fr = pow( 1.-saturate( dot( normal, normalize( vViewPosition ) ) ), 2.6 ); totalEmissiveRadiance += uRim * fr * uRimK * ( .35+.65*saturate( upness*.6+.5 ) ); totalEmissiveRadiance += diffuseColor.rgb*uFill*( .55+.45*saturate( upness*.5+.6 ) ); }
        #endif`)
      .replace('#include <opaque_fragment>', `
        outgoingLight += diffuseColor.rgb * uSiren;
        #ifdef GROUND
        if ( uWet > 0. && uReflOn > .5 ) {
          vec2 suv = gl_FragCoord.xy/uRes; vec2 wob = ( normal.xy-geoN.xy )*vec2(.018,.05)*( 1.-puddle*.45 );
          float bl = mix( .050, .005, puddle ); vec3 rf = vec3(0.);
          float jt = h21( gl_FragCoord.xy )-.5; for ( int i = 0; i < 9; i++ ) { float t = ( float(i)+jt )/8.*2.-1.; vec2 o = vec2( t*bl*.22*( mod(float(i),2.)*2.-1. ), t*bl ); vec3 c = texture2D( uRefl, suv+wob+o ).rgb; rf += min( c, vec3(6.) ); }
          rf /= 9.; float ndv = saturate( dot( geoN, normalize( vViewPosition ) ) ); float fr = mix( .10, .95, pow( 1.-ndv, 3.2 ) );
          outgoingLight = mix( outgoingLight, rf, clamp( fr*mix( .75, 1.05, puddle )*uWet, 0., .92 ) );
        }
        #endif
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'uber' + JSON.stringify(m.defines) + (o.transparent ? 't' : '');
  return m;
}

/** Painted boards. `glow` makes neon tubes of them. */
export function signMaterial(map, glow = 0){
  const m = new THREE.MeshStandardMaterial({ map, roughness:0.55, metalness:0 });
  if (glow){ m.emissive = new THREE.Color(0xffffff); m.emissiveMap = map; m.emissiveIntensity = glow; m.color.set(0x222222); }
  return m;
}

/** Sea for the harbour: scrolling ripples that catch the low sun. */
export function waterMaterial(colors){
  return new THREE.ShaderMaterial({
    fog:false, uniforms:{ ...bendUniforms, uTime:fx.uTime, deep:{ value:new THREE.Color(colors.deep) }, sky:{ value:new THREE.Color(colors.sky) }, zen:{ value:new THREE.Color(colors.zen) }, sun:{ value:new THREE.Color(colors.sun) }, fogC:{ value:new THREE.Color(colors.fog) }, far:{ value:colors.far || 240 }},
    vertexShader:`#include <common>
      varying vec3 vW; varying vec3 vB;
      void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; w.xyz = bendWorld(w.xyz); vB = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader:`#include <common>
      uniform float uTime, far; uniform vec3 deep, sky, zen, sun, fogC; varying vec3 vW; varying vec3 vB;
      float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float wv(vec2 p){ return n(p*.55+vec2(uTime*.5,uTime*.2))*.6+n(p*1.5-vec2(uTime*.6,-uTime*.4))*.3+n(p*3.7+vec2(uTime*.9,0.))*.14; }
      void main(){
        vec3 v = vB-cameraPosition; float d = length(v); v/=d; vec2 p = vW.xz; float e=.14;
        float a=wv(p), b=wv(p+vec2(e,0.)), c=wv(p+vec2(0.,e)); float k = mix(.62,.2,smoothstep(20.,160.,d));
        vec3 N = normalize(vec3((a-b)/e*k,1.,(a-c)/e*k)); vec3 R = reflect(v,N); R.y=abs(R.y);
        float f = .04+.96*pow(1.-max(dot(-v,N),0.),5.);
        vec3 s = mix(sky,zen,smoothstep(0.,.7,R.y)); s = mix(s, uSunGlow.rgb, pow(max(dot(R,uSunDir.xyz),0.),6.)*.55);
        vec3 col = mix(deep*(.7+.5*a), s, f); col += sun*pow(max(dot(R,uSunDir.xyz),0.),220.)*7.;
        col += smoothstep(.72,.9,a)*.10;
        col = mix(col, mix(fogC,uSunGlow.rgb,pow(max(dot(v,uSunDir.xyz),0.),5.)*uSunGlow.w), smoothstep(60.,far,d));
        gl_FragColor = vec4(col,1.);
      }` });
}
