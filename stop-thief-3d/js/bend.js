// ---------- The curving world ----------
// All the game logic runs on a dead-straight road: `s` is distance travelled (world z = -s)
// and `x` is how far you are from the middle. The winding streets and hills are added here,
// inside every vertex shader, by patching three's shared shader chunks. Because the shadow
// and depth materials use the same chunks, shadows bend with everything else.
//
//   sideways:  C(s) = a1·sin(k1·s + p1) + a2·sin(k2·s + p2)      minus its tangent at the camera
//   up/down:   H(s) = h·sin(hk·s + hp)                           minus the height at the camera
//
// The same maths is mirrored in JS (bendPoint) for anything that needs a screen position.

import * as THREE from 'three';

// Typed arrays on purpose: three clones vectors in uniforms but keeps typed arrays by
// reference, so changing these numbers reaches every material at once.
const uBa = new Float32Array(4);   // s0, C(s0), C'(s0), H(s0)
const uBc = new Float32Array(4);   // a1, k1, a2, k2
const uBp = new Float32Array(4);   // p1, p2, h, hk
const uBq = new Float32Array(4);   // hp, planet drop, unused, unused
export const uSunDir = new Float32Array([0.3, 0.6, -0.7, 0]);
export const uSunGlow = new Float32Array([1, 0.8, 0.6, 0.6]);   // rgb + strength

export const bendUniforms = {
  uBa:{ value:uBa }, uBc:{ value:uBc }, uBp:{ value:uBp }, uBq:{ value:uBq },
  uSunDir:{ value:uSunDir }, uSunGlow:{ value:uSunGlow },
};

export const bendPars = /* glsl */`
uniform highp vec4 uBa; uniform highp vec4 uBc; uniform highp vec4 uBp; uniform highp vec4 uBq;
uniform highp vec4 uSunDir; uniform highp vec4 uSunGlow;
vec3 bendWorld(vec3 p){
  float s = -p.z, d = s - uBa.x;
  p.x += uBc.x*sin(s*uBc.y + uBp.x) + uBc.z*sin(s*uBc.w + uBp.y) - uBa.y - uBa.z*d;
  p.y += uBp.z*sin(s*uBp.w + uBq.x) - uBa.w - uBq.y*d*d;
  return p;
}
`;

const C = THREE.ShaderChunk;
C.common += `\n#ifndef BEND_PARS\n#define BEND_PARS\n${bendPars}\n#endif\n`;

C.project_vertex = /* glsl */`
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
  mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
vec4 flatWorld = modelMatrix * mvPosition;
vec4 bentWorld = flatWorld;
#ifndef NO_BEND
  bentWorld.xyz = bendWorld( flatWorld.xyz );
#endif
mvPosition = viewMatrix * bentWorld;
gl_Position = projectionMatrix * mvPosition;
`;

C.worldpos_vertex = C.worldpos_vertex.replace(
  'worldPosition = modelMatrix * worldPosition;',
  'worldPosition = modelMatrix * worldPosition;\n#ifndef NO_BEND\n worldPosition.xyz = bendWorld( worldPosition.xyz );\n#endif');

// Fog that warms up when you look towards the sun.
C.fog_pars_vertex = `#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogDir;\n#endif`;
C.fog_vertex = `#ifdef USE_FOG\n vFogDepth = - mvPosition.z; vFogDir = mvPosition.xyz * mat3( viewMatrix );\n#endif`;
C.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogDir;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear; uniform float fogFar;
  #endif
#endif`;
C.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  float sunAmt = pow( max( dot( normalize( vFogDir ), uSunDir.xyz ), 0.0 ), 5.0 ) * uSunGlow.w;
  gl_FragColor.rgb = mix( gl_FragColor.rgb, mix( fogColor, uSunGlow.rgb, sunAmt ), fogFactor );
#endif`;

for (const k of Object.keys(THREE.ShaderLib)) Object.assign(THREE.ShaderLib[k].uniforms, bendUniforms);

// ---------- JS side ----------
export const shape = { a1:0, k1:0.02, p1:0, a2:0, k2:0.05, p2:0, h:0, hk:0.03, hp:0, drop:0.0002 };

export function setBendShape(o){ Object.assign(shape, o); upload(); }
function upload(){
  uBc.set([shape.a1, shape.k1, shape.a2, shape.k2]);
  uBp.set([shape.p1, shape.p2, shape.h, shape.hk]);
  uBq[0] = shape.hp; uBq[1] = shape.drop;
}
const curveC  = s => shape.a1*Math.sin(s*shape.k1+shape.p1) + shape.a2*Math.sin(s*shape.k2+shape.p2);
const curveDC = s => shape.a1*shape.k1*Math.cos(s*shape.k1+shape.p1) + shape.a2*shape.k2*Math.cos(s*shape.k2+shape.p2);
const curveH  = s => shape.h*Math.sin(s*shape.hk+shape.hp);

/** Put the un-bent spot at distance s. Call once per frame. */
export function setBendOrigin(s){ uBa[0] = s; uBa[1] = curveC(s); uBa[2] = curveDC(s); uBa[3] = curveH(s); }

/** Compass heading of the road at s, for turning the sky and the far skyline. */
export const heading = s => Math.atan(curveDC(s));
export const slopeAt = s => shape.h*shape.hk*Math.cos(s*shape.hk+shape.hp);

export function bendPoint(v, out = v){
  const s = -v.z, d = s - uBa[0];
  out.set(v.x + curveC(s) - uBa[1] - uBa[2]*d, v.y + curveH(s) - uBa[3] - shape.drop*d*d, v.z);
  return out;
}
upload(); setBendOrigin(0);
