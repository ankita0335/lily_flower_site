import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const { lerp, clamp } = THREE.MathUtils;
const sm = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

function petalBump(rand) {
  return canvasTexture(256, 512, (g, w, h) => {
    g.fillStyle = '#6c6c6c';
    g.fillRect(0, 0, w, h);
    g.lineCap = 'round';
    for (let i = -20; i <= 20; i++) {
      g.strokeStyle = `rgba(255,255,255,${0.2 + rand() * 0.35})`;
      g.lineWidth = 1 + rand() * 1.6;
      g.beginPath();
      g.moveTo(w / 2 + i * 1.5, h);
      g.quadraticCurveTo(w / 2 + i * 4.5, h * 0.55, w / 2 + i * 5.8, h * 0.03);
      g.stroke();
    }
    for (let k = 0; k < 2500; k++) {
      g.fillStyle = `rgba(${rand() < 0.5 ? 255 : 0},${rand() < 0.5 ? 255 : 0},255,0.05)`;
      g.fillRect(rand() * w, rand() * h, 2, 2);
    }
  });
}

function leafBump(rand) {
  return canvasTexture(256, 512, (g, w, h) => {
    g.fillStyle = '#707070';
    g.fillRect(0, 0, w, h);
    g.lineCap = 'round';
    g.strokeStyle = '#fff';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(w / 2, h);
    g.lineTo(w / 2, h * 0.02);
    g.stroke();
    g.lineWidth = 2.5;
    for (let j = 1; j < 13; j++) {
      const y = h - (j / 13) * h * 0.95;
      for (const s of [-1, 1]) {
        g.strokeStyle = `rgba(255,255,255,${0.55 + rand() * 0.3})`;
        g.beginPath();
        g.moveTo(w / 2, y);
        g.quadraticCurveTo(w / 2 + s * 50, y - 22, w / 2 + s * 115, y - 75);
        g.stroke();
      }
    }
  });
}

const NU = 12;
const NV = 20;
const UV = new Float32Array((NU + 1) * (NV + 1) * 2);
const INDEX = [];
for (let j = 0; j <= NV; j++) {
  for (let i = 0; i <= NU; i++) {
    UV[(j * (NU + 1) + i) * 2] = i / NU;
    UV[(j * (NU + 1) + i) * 2 + 1] = j / NV;
  }
}
for (let j = 0; j < NV; j++) {
  for (let i = 0; i < NU; i++) {
    const a = j * (NU + 1) + i;
    const b = a + 1;
    const c = a + NU + 1;
    const d = c + 1;
    INDEX.push(a, b, c, b, d, c);
  }
}

function petalPositions(p) {
  const { L, W, curv, tipCurl = 0, cup = 0, ruffle = 0, fold = 0, tipPow = 0.55, shape = 0.72, seed = 0 } = p;
  const out = new Float32Array((NU + 1) * (NV + 1) * 3);
  let cy = 0;
  let cz = 0;
  let k = 0;
  for (let j = 0; j <= NV; j++) {
    const v = j / NV;
    if (j > 0) {
      const vm = (j - 0.5) / NV;
      const am = curv * vm + tipCurl * vm * vm * vm;
      cy += (Math.cos(am) * L) / NV;
      cz += (Math.sin(am) * L) / NV;
    }
    const a = curv * v + tipCurl * v * v * v;
    const w = Math.max(0.03, Math.pow(Math.sin(Math.PI * Math.pow(v, shape)), tipPow));
    const ny = -Math.sin(a);
    const nz = Math.cos(a);
    for (let i = 0; i <= NU; i++) {
      const u = (i / NU) * 2 - 1;
      const e = Math.abs(u);
      let off = -cup * u * u * Math.min(1, v * 3) * W - fold * e * Math.min(1, v * 4) * W;
      off += ruffle * Math.sin(u * 5 + seed) * Math.sin(v * 9 + seed * 2) * e * e * v;
      out[k++] = u * w * W;
      out[k++] = cy + ny * off;
      out[k++] = cz + nz * off;
    }
  }
  return out;
}

function surface(p) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(petalPositions(p), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
  g.setIndex(INDEX);
  g.computeVertexNormals();
  return g;
}

const tmp = new THREE.Color();
function colorize(g, [c0, c1, c2]) {
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let n2 = 0; n2 < n; n2++) {
    const row = Math.floor(n2 / (NU + 1));
    const i = n2 % (NU + 1);
    const v = row / NV;
    const e = Math.abs((i / NU) * 2 - 1);
    if (v < 0.38) tmp.lerpColors(c0, c1, sm(v / 0.38));
    else tmp.lerpColors(c1, c2, sm((v - 0.38) / 0.62));
    tmp.multiplyScalar(1 - 0.07 * e);
    col[n2 * 3] = tmp.r;
    col[n2 * 3 + 1] = tmp.g;
    col[n2 * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

// Closed-bud shape as the base, open shape as a morph target
function morphSurface(closed, open, stops) {
  const g = surface(closed);
  const o = surface(open);
  const pa = g.attributes.position.array;
  const na = g.attributes.normal.array;
  const dp = new Float32Array(pa.length);
  const dn = new Float32Array(na.length);
  for (let i = 0; i < pa.length; i++) {
    dp[i] = o.attributes.position.array[i] - pa[i];
    dn[i] = o.attributes.normal.array[i] - na[i];
  }
  g.morphAttributes.position = [new THREE.BufferAttribute(dp, 3)];
  g.morphAttributes.normal = [new THREE.BufferAttribute(dn, 3)];
  g.morphTargetsRelative = true;
  colorize(g, stops);
  o.dispose();
  return g;
}

const C = (h) => new THREE.Color(h);

export function createFlower({ mobile = false } = {}) {
  const rand = rng(11);
  const jit = (v, a) => v * (1 + (rand() - 0.5) * 2 * a);

  const root = new THREE.Group();
  const plant = new THREE.Group();
  plant.position.y = -2.7;
  root.add(plant);

  const petalMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.52,
    metalness: 0,
    sheen: 1,
    sheenRoughness: 0.35,
    sheenColor: C('#ffd0e2'),
    clearcoat: 0.12,
    clearcoatRoughness: 0.5,
    bumpMap: petalBump(rand),
    bumpScale: 1.4,
    emissive: C('#ff4f8f'),
    emissiveIntensity: 0.06,
  });
  const leafMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.42,
    sheen: 0.7,
    sheenColor: C('#c8ffd0'),
    sheenRoughness: 0.5,
    clearcoat: 0.2,
    clearcoatRoughness: 0.4,
    bumpMap: leafBump(rand),
    bumpScale: 1.2,
  });
  const stemMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.45,
    sheen: 0.6,
    sheenColor: C('#b9ffc9'),
    sheenRoughness: 0.5,
  });

  // Stem
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.12, 1.1, 0.02),
    new THREE.Vector3(-0.08, 2.3, 0.12),
    new THREE.Vector3(0.06, 3.5, 0.4),
    new THREE.Vector3(0, 4.3, 0.95),
  ]);
  const SEG = 220;
  const RAD = 8;
  const stemGeo = new THREE.TubeGeometry(curve, SEG, 0.05, RAD, false);
  {
    const p = stemGeo.attributes.position;
    const col = new Float32Array(p.count * 3);
    const v = new THREE.Vector3();
    const cBase = C('#3d4a22');
    const cTop = C('#4f9a52');
    for (let i = 0; i < p.count; i++) {
      const t = Math.floor(i / (RAD + 1)) / SEG;
      const c = curve.getPointAt(t);
      v.fromBufferAttribute(p, i).sub(c).multiplyScalar(1.55 - 0.75 * t).add(c);
      p.setXYZ(i, v.x, v.y, v.z);
      tmp.lerpColors(cBase, cTop, sm(t * 1.4));
      col[i * 3] = tmp.r;
      col[i * 3 + 1] = tmp.g;
      col[i * 3 + 2] = tmp.b;
    }
    stemGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    stemGeo.computeVertexNormals();
  }
  const stem = new THREE.Mesh(stemGeo, stemMat);
  stem.frustumCulled = false;
  stem.castShadow = stem.receiveShadow = true;
  plant.add(stem);

  const tip = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), stemMat);
  tip.material = new THREE.MeshStandardMaterial({ color: '#6fcf7a', roughness: 0.4, emissive: '#3aa05a', emissiveIntensity: 0.5 });
  plant.add(tip);

  // Leaves
  const leafDefs = [
    { t: 0.1, L: 1.55, W: 0.62, ph: 0.3, open: 1.15 },
    { t: 0.2, L: 1.45, W: 0.58, ph: 2.7, open: 1.05 },
    { t: 0.34, L: 1.2, W: 0.5, ph: 5.0, open: 0.95 },
    { t: 0.48, L: 0.98, W: 0.42, ph: 1.6, open: 0.85 },
    { t: 0.62, L: 0.78, W: 0.34, ph: 4.1, open: 0.75 },
  ];
  const leafStops = [C('#1c4a2c'), C('#2f7d44'), C('#5cb36a')];
  const leaves = leafDefs.map((d) => {
    const geo = morphSurface(
      { L: d.L, W: d.W, curv: -0.35, fold: 0.55, tipPow: 0.95, shape: 0.82, seed: d.ph },
      { L: d.L, W: d.W, curv: 0.45, tipCurl: 0.9, fold: 0.16, ruffle: 0.03, tipPow: 0.95, shape: 0.82, seed: d.ph },
      leafStops
    );
    const mesh = new THREE.Mesh(geo, leafMat);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    const grp = new THREE.Group();
    grp.position.copy(curve.getPointAt(d.t));
    grp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), curve.getTangentAt(d.t));
    const pivot = new THREE.Group();
    pivot.rotation.y = d.ph;
    const tilt = new THREE.Group();
    tilt.position.z = 0.05;
    tilt.add(mesh);
    pivot.add(tilt);
    grp.add(pivot);
    plant.add(grp);
    return { ...d, grp, tilt, mesh };
  });

  // Head
  const head = new THREE.Group();
  head.position.copy(curve.getPointAt(1));
  head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), curve.getTangentAt(1));
  head.rotateX(0.28);
  plant.add(head);
  const inner = new THREE.Group();
  head.add(inner);

  const petals = [];
  function addPetal(geo, mat, o) {
    const pivot = new THREE.Group();
    pivot.rotation.y = o.phi;
    const tilt = new THREE.Group();
    tilt.position.z = o.r0;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    tilt.add(mesh);
    pivot.add(tilt);
    inner.add(pivot);
    petals.push({ mesh, tilt, closedA: o.closedA, openA: o.openA, delay: o.delay, span: o.span ?? 0.5, phase: rand() * TAU });
  }

  const layers = [
    { n: 6, L: 1.55, W: 0.64, r0: 0.2, open: 1.35, curv: 0.35, curl: 0.55, cup: 0.38 },
    { n: 7, L: 1.4, W: 0.6, r0: 0.16, open: 1.1, curv: 0.28, curl: 0.5, cup: 0.4 },
    { n: 8, L: 1.2, W: 0.52, r0: 0.12, open: 0.88, curv: 0.12, curl: 0.4, cup: 0.42 },
    { n: 7, L: 1.0, W: 0.46, r0: 0.08, open: 0.66, curv: -0.02, curl: 0.3, cup: 0.45 },
    { n: 6, L: 0.8, W: 0.4, r0: 0.05, open: 0.46, curv: -0.1, curl: 0.2, cup: 0.45 },
  ];
  layers.forEach((ly, li) => {
    const t = li / (layers.length - 1);
    const stops = [
      C('#fff1c0').lerp(C('#fff0d8'), t),
      C('#ff8fba').lerp(C('#ffd2e2'), t),
      C('#ec4f8a').lerp(C('#ffbcd6'), t),
    ];
    for (let i = 0; i < ly.n; i++) {
      const seed = rand() * 10;
      const geo = morphSurface(
        { L: jit(ly.L, 0.05), W: jit(ly.W, 0.06), curv: -0.55 - li * 0.08, cup: 0.7, tipPow: 0.5, seed },
        {
          L: jit(ly.L, 0.05),
          W: jit(ly.W, 0.06),
          curv: ly.curv + (rand() - 0.5) * 0.12,
          tipCurl: ly.curl,
          cup: ly.cup,
          ruffle: 0.07,
          tipPow: 0.5,
          seed,
        },
        stops
      );
      addPetal(geo, petalMat, {
        phi: (i / ly.n) * TAU + li * 0.55 + (rand() - 0.5) * 0.2,
        r0: ly.r0,
        closedA: 0.06 + li * 0.015,
        openA: ly.open + (rand() - 0.5) * 0.14,
        delay: li * 0.08 + (i % 2) * 0.04 + rand() * 0.04,
      });
    }
  });

  // Sepals
  const sepalStops = [C('#2d6a3a'), C('#4a9a52'), C('#7acb7c')];
  for (let i = 0; i < 5; i++) {
    const geo = morphSurface(
      { L: 0.62, W: 0.2, curv: -0.2, fold: 0.3, tipPow: 0.9, shape: 0.8 },
      { L: 0.62, W: 0.2, curv: 0.35, tipCurl: 0.3, fold: 0.15, tipPow: 0.9, shape: 0.8 },
      sepalStops
    );
    addPetal(geo, leafMat, { phi: (i / 5) * TAU + 0.3, r0: 0.06, closedA: 0.12, openA: 2.1, delay: 0, span: 0.4 });
  }
  const receptacle = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 16, 12),
    new THREE.MeshStandardMaterial({ color: '#4a9a52', roughness: 0.5 })
  );
  receptacle.scale.y = 0.7;
  receptacle.position.y = -0.02;
  inner.add(receptacle);

  // Stamens and pistil
  const stam = new THREE.Group();
  inner.add(stam);
  const filaments = [];
  const anthers = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 8, 6),
    new THREE.MeshStandardMaterial({ color: '#ffcc55', emissive: '#ff9a1f', emissiveIntensity: 0.55, roughness: 0.6 }),
    34
  );
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * TAU + rand() * 0.3;
    const R = 0.1 + rand() * 0.16;
    const H = 0.42 + rand() * 0.26;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ca * 0.03, 0.02, sa * 0.03),
      new THREE.Vector3(ca * R * 0.4, H * 0.5, sa * R * 0.4),
      new THREE.Vector3(ca * R, H, sa * R),
    ]);
    filaments.push(new THREE.TubeGeometry(c, 8, 0.006, 4, false));
    e.set(rand() * 0.8, rand() * TAU, rand() * 0.8);
    q.setFromEuler(e);
    m4.compose(new THREE.Vector3(ca * R, H, sa * R), q, new THREE.Vector3(0.022, 0.05, 0.022));
    anthers.setMatrixAt(i, m4);
  }
  const filMesh = new THREE.Mesh(
    mergeGeometries(filaments),
    new THREE.MeshStandardMaterial({ color: '#ffeef4', roughness: 0.5, emissive: '#ffb3cc', emissiveIntensity: 0.2 })
  );
  stam.add(filMesh, anthers);
  const stigmaMat = new THREE.MeshStandardMaterial({ color: '#ffe9a8', emissive: '#ffb347', emissiveIntensity: 0.6, roughness: 0.5 });
  const style = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.016, 0.5, 6), stigmaMat);
  style.position.y = 0.25;
  stam.add(style);
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), stigmaMat);
    s.position.set(Math.cos((i / 3) * TAU) * 0.03, 0.52, Math.sin((i / 3) * TAU) * 0.03);
    stam.add(s);
  }

  const light = new THREE.PointLight(0xff7aa8, 0, 7, 2);
  light.position.set(0, 0.55, 0.15);
  inner.add(light);

  function update(S, t, pulse, motion = 1) {
    const g = clamp(S.stem, 0, 1);
    stemGeo.setDrawRange(0, Math.floor(g * SEG) * RAD * 6);
    const grow = sm(S.bud);
    const op = sm(S.bloom * 1.25);
    const headScale = grow * (0.6 + 0.4 * op) * (1 + pulse * 0.04);

    tip.visible = g > 0.001 && grow < 0.35;
    if (tip.visible) {
      curve.getPointAt(clamp(g, 0.0005, 1), tip.position);
      tip.scale.setScalar(0.058 * (1.55 - 0.75 * g));
    }

    plant.rotation.z = Math.sin(t * 0.5) * 0.012 * motion;
    plant.rotation.x = Math.sin(t * 0.37) * 0.008 * motion;

    for (const L of leaves) {
      const s = sm((g - L.t) / 0.2);
      L.grp.visible = s > 0.001;
      L.grp.scale.setScalar(Math.max(0.0001, s));
      const k = sm((g + S.bud * 0.5 - L.t) / 0.55);
      L.mesh.morphTargetInfluences[0] = k;
      L.tilt.rotation.x = lerp(0.12, L.open, k) + Math.sin(t * 0.8 + L.ph) * 0.04 * motion * k;
      L.tilt.rotation.z = Math.sin(t * 0.6 + L.ph * 2) * 0.03 * motion * k;
    }

    inner.visible = grow > 0.001;
    inner.scale.setScalar(Math.max(0.0001, headScale));
    inner.rotation.x = Math.sin(t * 0.45) * 0.03 * motion;
    inner.rotation.z = Math.sin(t * 0.37 + 1) * 0.03 * motion;

    for (const p of petals) {
      const k = sm((S.bloom - p.delay) / p.span);
      p.mesh.morphTargetInfluences[0] = k;
      p.tilt.rotation.x = lerp(p.closedA, p.openA, k) + pulse * 0.12 * k + Math.sin(t * 0.9 + p.phase) * 0.025 * k * motion;
      p.tilt.rotation.z = Math.sin(t * 0.7 + p.phase * 1.7) * 0.02 * k * motion;
    }

    stam.visible = S.bloom > 0.4;
    stam.scale.setScalar(Math.max(0.0001, sm((S.bloom - 0.4) / 0.4)));
    stam.rotation.x = Math.sin(t * 1.1) * 0.02 * motion;

    petalMat.emissiveIntensity = 0.05 + 0.08 * S.bloom + 0.25 * pulse;
    light.intensity = S.bloom * 2.4 + pulse * 2;
  }

  const headWorld = new THREE.Vector3();
  return {
    root,
    update,
    getHeadWorld() {
      return head.getWorldPosition(headWorld);
    },
    headLocal: head.position.clone().add(plant.position),
  };
}
