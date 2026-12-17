import * as THREE from 'three';

const ambientVS = /* glsl */ `
uniform float uTime, uReveal, uPx, uMotion;
attribute vec4 aSeed;
varying vec3 vCol;
varying float vA;
void main() {
  vec3 p = position;
  p.y = mod(p.y + 4.5 + uTime * (0.04 + aSeed.x * 0.10) * uMotion, 9.0) - 4.5;
  p.x += sin(uTime * 0.25 * uMotion + aSeed.y * 6.2831) * 0.35;
  p.z += cos(uTime * 0.2 * uMotion + aSeed.z * 6.2831) * 0.35;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float tw = 0.55 + 0.45 * sin(uTime * (0.8 + aSeed.z * 2.0) + aSeed.w * 6.2831);
  float edge = smoothstep(-4.5, -3.5, p.y) * (1.0 - smoothstep(3.5, 4.5, p.y));
  float rv = smoothstep(aSeed.y * 0.85, aSeed.y * 0.85 + 0.15, uReveal);
  vA = tw * edge * rv;
  vCol = aSeed.w < 0.55 ? vec3(1.0, 0.62, 0.82) : (aSeed.w < 0.8 ? vec3(1.0, 0.96, 0.96) : vec3(0.62, 1.0, 0.78));
  gl_PointSize = 28.0 / -mv.z * (0.6 + aSeed.x * aSeed.x * 2.2) * uPx;
  gl_Position = projectionMatrix * mv;
}`;

const ambientFS = /* glsl */ `
varying vec3 vCol;
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(vCol * 1.4, a * a * vA * 0.9);
}`;

const burstVS = /* glsl */ `
uniform float uTime, uPx;
attribute vec3 aVel;
attribute vec3 aCol;
attribute vec3 aMeta; // start, life, size
varying vec3 vCol;
varying float vA;
void main() {
  float t = uTime - aMeta.x;
  float k = t / aMeta.y;
  vec3 p = position + aVel * (1.0 - exp(-t * 1.8)) / 1.8;
  p.y -= 0.18 * t * t;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vA = (t < 0.0 || k > 1.0) ? 0.0 : pow(1.0 - k, 1.5) * (0.65 + 0.35 * sin(t * 28.0 + aMeta.y * 9.0));
  vCol = aCol;
  gl_PointSize = 60.0 / -mv.z * aMeta.z * (1.0 - k * 0.5) * uPx;
  gl_Position = projectionMatrix * mv;
}`;

const burstFS = /* glsl */ `
varying vec3 vCol;
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(vCol * 1.6, a * a * vA);
}`;

const common = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

export function createAmbient(count) {
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 11;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 9;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 7 - 0.5;
    for (let k = 0; k < 4; k++) seed[i * 4 + k] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uReveal: { value: 0 }, uPx: { value: 1 }, uMotion: { value: 1 } },
    vertexShader: ambientVS,
    fragmentShader: ambientFS,
    ...common,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, uniforms: mat.uniforms };
}

const PALETTE = [
  [1, 0.55, 0.78],
  [1, 0.9, 0.95],
  [1, 0.85, 0.5],
  [0.65, 1, 0.8],
];

export function createBurst(capacity = 900) {
  const pos = new Float32Array(capacity * 3);
  const vel = new Float32Array(capacity * 3);
  const col = new Float32Array(capacity * 3);
  const meta = new Float32Array(capacity * 3);
  for (let i = 0; i < capacity; i++) meta[i * 3] = -1000;
  const geo = new THREE.BufferGeometry();
  const attrs = {
    position: new THREE.BufferAttribute(pos, 3),
    aVel: new THREE.BufferAttribute(vel, 3),
    aCol: new THREE.BufferAttribute(col, 3),
    aMeta: new THREE.BufferAttribute(meta, 3),
  };
  for (const k in attrs) geo.setAttribute(k, attrs[k]);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPx: { value: 1 } },
    vertexShader: burstVS,
    fragmentShader: burstFS,
    ...common,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  let head = 0;

  function emit(origin, n, time, power = 1) {
    for (let j = 0; j < n; j++) {
      const i = head;
      head = (head + 1) % capacity;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const sp = (0.8 + Math.random() * 2.4) * power;
      pos.set([origin.x, origin.y, origin.z], i * 3);
      vel.set([Math.sin(ph) * Math.cos(th) * sp, Math.cos(ph) * sp + 0.4, Math.sin(ph) * Math.sin(th) * sp], i * 3);
      col.set(PALETTE[(Math.random() * PALETTE.length) | 0], i * 3);
      meta.set([time, 1.8 + Math.random() * 1.8, 0.5 + Math.random() * 1.1], i * 3);
    }
    for (const k in attrs) attrs[k].needsUpdate = true;
  }

  return { points, uniforms: mat.uniforms, emit };
}
